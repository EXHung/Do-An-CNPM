import { BadRequestException, ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, ProjectStatus, TaskPriority } from '@prisma/client';
import { calculateProgress, type ProgressTask } from '../../../../packages/contracts/domain';
import type { AuthUser } from '../auth/auth.types';
import { PrismaService } from '../database/prisma.service';
import { uniqueProjectKey } from './project-key';
import { requireProjectWrite, requireTaskWrite } from './projects.policy';

type Tx = Prisma.TransactionClient;
type ProjectInput = { name: string; description?: string; ownerId?: string | null; status?: ProjectStatus; startAt?: Date | null; targetAt?: Date | null };
type TaskInput = { title: string; description?: string; assigneeId?: string | null; dueAt?: Date | null; startAt?: Date | null; statusId?: string; priority?: TaskPriority; labelNames?: string[]; estimateMinutes?: number | null; parentTaskId?: string | null };

const userFields = { id: true, email: true, displayName: true } as const;
const liveTask = { deletedAt: null } as const;
const commentSelect = { id: true, body: true, createdAt: true, author: { select: userFields } } as const;
const attachmentSelect = { id: true, name: true, size: true, createdAt: true, author: { select: userFields } } as const;
const projectSelect = {
  id: true, workspaceId: true, key: true, name: true, description: true, status: true, startAt: true, targetAt: true, version: true, createdAt: true, updatedAt: true,
  owner: { select: userFields }, _count: { select: { tasks: { where: liveTask } } },
} as const;
const taskSelect = {
  parentTaskId: true, startAt: true, priority: true, labelNames: true, estimateMinutes: true, completedAt: true, position: true,
  id: true, workspaceId: true, projectId: true, humanReadableKey: true, title: true, description: true, dueAt: true, version: true, createdAt: true, updatedAt: true,
  assignee: { select: userFields }, createdBy: { select: userFields }, status: { select: { id: true, name: true, type: true, color: true, position: true } }, project: { select: { id: true, key: true, name: true } },
} as const;
const closedStatuses: ProjectStatus[] = ['COMPLETED', 'CANCELLED'];
const defaultStatuses = [
  { name: 'Cần làm', type: 'TODO', position: 1024, color: '#5f5c72' },
  { name: 'Đang làm', type: 'IN_PROGRESS', position: 2048, color: '#5b3fd0' },
  { name: 'Hoàn thành', type: 'DONE', position: 3072, color: '#1f7a4d' },
] as const;

type ProjectRow = Prisma.ProjectGetPayload<{ select: typeof projectSelect }>;
function publicProject({ _count, ...project }: ProjectRow) { return { ...project, taskCount: _count.tasks }; }

@Injectable()
export class ProjectsService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  private async member(db: Tx, workspaceId: string, userId: string) {
    const member = await db.workspaceMember.findUnique({ where: { workspaceId_userId: { workspaceId, userId } } });
    if (!member) throw new NotFoundException('Không tìm thấy không gian làm việc.');
    return member;
  }

  private async lock(db: Tx, workspaceId: string) {
    const rows = await db.$queryRaw<{ id: string }[]>`SELECT id FROM "Workspace" WHERE id = ${workspaceId} FOR UPDATE`;
    if (!rows.length) throw new NotFoundException('Không tìm thấy không gian làm việc.');
  }

  private async record(db: Tx, workspaceId: string, actorId: string, action: string, entityId: string, details: Prisma.InputJsonObject) {
    await db.auditLog.create({ data: { workspaceId, actorId, action, entityId, details } });
    await db.outboxEvent.create({ data: { workspaceId, eventType: action, payload: { actorId, entityId, ...details } } });
  }

  private async requireMember(db: Tx, workspaceId: string, userId: string | null | undefined, message: string) {
    if (!userId) return;
    const found = await db.workspaceMember.findUnique({ where: { workspaceId_userId: { workspaceId, userId } } });
    if (!found) throw new BadRequestException(message);
  }

  private requireDateOrder(startAt: Date | null | undefined, targetAt: Date | null | undefined) {
    if (startAt && targetAt && startAt > targetAt) throw new BadRequestException('Ngày kết thúc phải sau hoặc trùng ngày bắt đầu.');
  }

  private async loadProject(db: Tx, workspaceId: string, projectId: string) {
    const project = await db.project.findFirst({ where: { id: projectId, workspaceId }, select: projectSelect });
    if (!project) throw new NotFoundException('Không tìm thấy dự án.');
    return project;
  }

  private async loadTask(db: Tx, workspaceId: string, taskId: string) {
    const task = await db.task.findFirst({ where: { id: taskId, workspaceId, ...liveTask }, select: taskSelect });
    if (!task) throw new NotFoundException('Không tìm thấy nhiệm vụ.');
    return task;
  }

  /** Created on first use under the workspace lock, so concurrent tasks cannot create duplicates. */
  private async todoStatus(db: Tx, workspaceId: string) {
    const found = await db.workflowStatus.findFirst({ where: { workspaceId, type: 'TODO' }, orderBy: { position: 'asc' } });
    if (found) return found.id;
    await db.workflowStatus.createMany({ data: defaultStatuses.map(status => ({ ...status, workspaceId })) });
    return (await db.workflowStatus.findFirstOrThrow({ where: { workspaceId, type: 'TODO' } })).id;
  }

  private async status(db: Tx, workspaceId: string, id: string) {
    const status = await db.workflowStatus.findFirst({ where: { id, workspaceId } });
    if (!status) throw new BadRequestException('Trạng thái không thuộc không gian làm việc.');
    return status;
  }

  async taskOptions(user: AuthUser, workspaceId: string, projectId: string) {
    return this.prisma.$transaction(async db => {
      await this.lock(db, workspaceId);
      await this.member(db, workspaceId, user.id);
      await this.loadProject(db, workspaceId, projectId);
      await this.todoStatus(db, workspaceId);
      return db.workflowStatus.findMany({ where: { workspaceId }, orderBy: { position: 'asc' }, select: { id: true, name: true, type: true, color: true, position: true } });
    });
  }

  async moveTask(user: AuthUser, workspaceId: string, taskId: string, input: { version: number; statusId: string; beforeTaskId: string | null }) {
    return this.prisma.$transaction(async db => {
      await this.lock(db, workspaceId);
      requireTaskWrite((await this.member(db, workspaceId, user.id)).role);
      const current = await this.loadTask(db, workspaceId, taskId);
      const status = await this.status(db, workspaceId, input.statusId);
      const siblings = await db.task.findMany({ where: { workspaceId, projectId: current.projectId, statusId: status.id, ...liveTask, id: { not: taskId } }, orderBy: [{ position: 'asc' }, { id: 'asc' }], select: { id: true } });
      const index = input.beforeTaskId === null ? siblings.length : siblings.findIndex(task => task.id === input.beforeTaskId);
      if (index < 0) throw new BadRequestException('Vị trí đích không hợp lệ.');
      const done = status.type === 'DONE';
      const changed = await db.task.updateMany({ where: { id: taskId, workspaceId, version: input.version, ...liveTask }, data: { statusId: status.id, position: (index + 1) * 1024, completedAt: done ? current.completedAt ?? new Date() : null, version: { increment: 1 } } });
      if (!changed.count) throw new ConflictException('Nhiệm vụ đã thay đổi. Hãy tải lại dữ liệu rồi thử lại.');
      // Rebalance under the workspace lock, invalidating stale positions in other sessions.
      for (let i = 0; i < siblings.length; i++) {
        await db.task.update({ where: { id: siblings[i].id }, data: { position: (i < index ? i + 1 : i + 2) * 1024, version: { increment: 1 } } });
      }
      await this.record(db, workspaceId, user.id, 'task.moved', taskId, { statusId: status.id, beforeTaskId: input.beforeTaskId });
      return this.loadTask(db, workspaceId, taskId);
    });
  }

  async progress(user: AuthUser, workspaceId: string) {
    return this.prisma.$transaction(async db => {
      await this.member(db, workspaceId, user.id);
      const projects = await db.project.findMany({
        where: { workspaceId },
        select: { id: true, name: true, status: true, tasks: {
          where: liveTask,
          select: { id: true, parentTaskId: true, estimateMinutes: true, dueAt: true, status: { select: { type: true } } },
        } },
        orderBy: { name: 'asc' },
      });
      const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' });
      return projects.map(({ tasks, ...project }) => {
        const counts = { BACKLOG: 0, TODO: 0, IN_PROGRESS: 0, REVIEW: 0, DONE: 0, CANCELLED: 0 };
        let overdue = 0;
        for (const task of tasks) {
          const { type } = task.status;
          counts[type]++;
          if (!closedStatuses.includes(project.status) && type !== 'DONE' && type !== 'CANCELLED' &&
            task.dueAt && task.dueAt.toISOString().slice(0, 10) < today) overdue++;
        }
        const progress = calculateProgress(tasks.map(task => ({
          ...task, status: (task.status.type === 'BACKLOG' ? 'TODO' :
            task.status.type === 'REVIEW' ? 'IN_PROGRESS' : task.status.type) satisfies ProgressTask['status'],
        })));
        return { ...project, progress, counts, overdue };
      });
    });
  }

  private async withTask<T>(user: AuthUser, workspaceId: string, taskId: string, write: boolean, action: (db: Tx) => Promise<T>) {
    return this.prisma.$transaction(async db => {
      if (write) await this.lock(db, workspaceId);
      const member = await this.member(db, workspaceId, user.id);
      await this.loadTask(db, workspaceId, taskId);
      if (write) requireTaskWrite(member.role);
      return action(db);
    }, { isolationLevel: write ? 'ReadCommitted' : 'RepeatableRead' });
  }

  discussion(user: AuthUser, workspaceId: string, taskId: string) {
    return this.withTask(user, workspaceId, taskId, false, async db => ({
      comments: (await db.taskComment.findMany({ where: { taskId }, select: commentSelect, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: 100 })).reverse(),
      attachments: await db.taskAttachment.findMany({ where: { taskId }, select: attachmentSelect, orderBy: { createdAt: 'asc' } }),
    }));
  }

  addComment(user: AuthUser, workspaceId: string, taskId: string, body: string) {
    return this.withTask(user, workspaceId, taskId, true, async db => {
      const row = await db.taskComment.create({ data: { taskId, authorId: user.id, body }, select: commentSelect });
      await this.record(db, workspaceId, user.id, 'task.comment_added', taskId, { commentId: row.id });
      return row;
    });
  }

  attach(user: AuthUser, workspaceId: string, taskId: string, name: string, content: Buffer) {
    return this.withTask(user, workspaceId, taskId, true, async db => {
      if (await db.taskAttachment.count({ where: { taskId } }) >= 10) {
        throw new BadRequestException('Mỗi nhiệm vụ chỉ được đính kèm tối đa 10 tệp.');
      }
      const row = await db.taskAttachment.create({
        data: { taskId, authorId: user.id, name, size: content.length, content: new Uint8Array(content) },
        select: attachmentSelect,
      });
      await this.record(db, workspaceId, user.id, 'task.attachment_added', taskId, { attachmentId: row.id });
      return row;
    });
  }

  download(user: AuthUser, workspaceId: string, taskId: string, id: string) {
    return this.withTask(user, workspaceId, taskId, false, async db => {
      const file = await db.taskAttachment.findFirst({ where: { taskId, id }, select: { name: true, content: true } });
      if (!file) throw new NotFoundException('Không tìm thấy tệp.');
      return file;
    });
  }

  async listProjects(user: AuthUser, workspaceId: string) {
    return this.prisma.$transaction(async db => {
      await this.member(db, workspaceId, user.id);
      const projects = await db.project.findMany({ where: { workspaceId }, select: projectSelect, orderBy: { createdAt: 'desc' } });
      return projects.map(publicProject);
    });
  }

  async getProject(user: AuthUser, workspaceId: string, projectId: string) {
    return this.prisma.$transaction(async db => {
      await this.member(db, workspaceId, user.id);
      return publicProject(await this.loadProject(db, workspaceId, projectId));
    });
  }

  async createProject(user: AuthUser, workspaceId: string, input: ProjectInput) {
    return this.prisma.$transaction(async db => {
      await this.lock(db, workspaceId);
      const actor = await this.member(db, workspaceId, user.id);
      requireProjectWrite(actor.role);
      const ownerId = input.ownerId === undefined ? user.id : input.ownerId;
      await this.requireMember(db, workspaceId, ownerId, 'Người phụ trách phải là thành viên của không gian.');
      this.requireDateOrder(input.startAt, input.targetAt);
      const existing = await db.project.findMany({ where: { workspaceId }, select: { key: true } });
      const key = uniqueProjectKey(input.name, new Set(existing.map(project => project.key)));
      const project = await db.project.create({
        data: { workspaceId, key, name: input.name, description: input.description ?? '', ownerId, status: input.status ?? 'PLANNED', startAt: input.startAt ?? null, targetAt: input.targetAt ?? null },
        select: projectSelect,
      });
      await this.record(db, workspaceId, user.id, 'project.created', project.id, { name: project.name, key });
      return publicProject(project);
    });
  }

  async updateProject(user: AuthUser, workspaceId: string, projectId: string, input: Partial<ProjectInput> & { version: number }) {
    return this.prisma.$transaction(async db => {
      await this.lock(db, workspaceId);
      const actor = await this.member(db, workspaceId, user.id);
      requireProjectWrite(actor.role);
      const current = await this.loadProject(db, workspaceId, projectId);
      await this.requireMember(db, workspaceId, input.ownerId, 'Người phụ trách phải là thành viên của không gian.');
      this.requireDateOrder(input.startAt === undefined ? current.startAt : input.startAt, input.targetAt === undefined ? current.targetAt : input.targetAt);
      const { version, ...data } = input;
      const updated = await db.project.updateMany({ where: { id: projectId, workspaceId, version }, data: { ...data, version: { increment: 1 } } });
      if (!updated.count) throw new ConflictException('Dự án đã thay đổi. Hãy tải lại dữ liệu rồi thử lại.');
      await this.record(db, workspaceId, user.id, 'project.updated', projectId, { name: input.name ?? current.name, version: version + 1 });
      return publicProject(await this.loadProject(db, workspaceId, projectId));
    });
  }

  async listTasks(user: AuthUser, workspaceId: string, projectId: string) {
    return this.prisma.$transaction(async db => {
      await this.member(db, workspaceId, user.id);
      await this.loadProject(db, workspaceId, projectId);
      return db.task.findMany({ where: { workspaceId, projectId, ...liveTask }, select: taskSelect, orderBy: { position: 'asc' } });
    });
  }

  async taskIndex(user: AuthUser, workspaceId: string) {
    return this.prisma.$transaction(async db => {
      await this.member(db, workspaceId, user.id);
      return db.task.findMany({ where: { workspaceId, ...liveTask }, select: taskSelect, orderBy: { updatedAt: 'desc' } });
    });
  }

  async myTasks(user: AuthUser, workspaceId: string) {
    return this.prisma.$transaction(async db => {
      await this.member(db, workspaceId, user.id);
      return db.task.findMany({
        where: { workspaceId, assigneeId: user.id, ...liveTask, status: { type: { notIn: ['DONE', 'CANCELLED'] } }, project: { status: { notIn: closedStatuses } } },
        select: taskSelect, orderBy: [{ dueAt: { sort: 'asc', nulls: 'last' } }, { createdAt: 'asc' }], take: 200,
      });
    });
  }

  async getTask(user: AuthUser, workspaceId: string, taskId: string) {
    return this.prisma.$transaction(async db => {
      await this.member(db, workspaceId, user.id);
      return this.loadTask(db, workspaceId, taskId);
    });
  }

  async createTask(user: AuthUser, workspaceId: string, projectId: string, input: TaskInput) {
    return this.prisma.$transaction(async db => {
      await this.lock(db, workspaceId);
      const actor = await this.member(db, workspaceId, user.id);
      requireTaskWrite(actor.role);
      const project = await this.loadProject(db, workspaceId, projectId);
      if (closedStatuses.includes(project.status)) throw new ConflictException('Dự án đã đóng nên không thể thêm nhiệm vụ.');
      await this.requireMember(db, workspaceId, input.assigneeId, 'Người thực hiện phải là thành viên của không gian.');
      const statusId = input.statusId ?? await this.todoStatus(db, workspaceId);
      const status = await this.status(db, workspaceId, statusId);
      this.requireDateOrder(input.startAt, input.dueAt);
      if (input.parentTaskId) {
        const parent = await db.task.findFirst({ where: { id: input.parentTaskId, workspaceId, projectId, ...liveTask } });
        if (!parent || parent.parentTaskId) throw new BadRequestException('Nhiệm vụ cha phải còn tồn tại, cùng dự án và không phải nhiệm vụ con.');
      }
      const { taskCounter } = await db.project.update({ where: { id: projectId }, data: { taskCounter: { increment: 1 } }, select: { taskCounter: true } });
      const last = await db.task.aggregate({ where: { projectId }, _max: { position: true } });
      const task = await db.task.create({
        data: {
          parentTaskId: input.parentTaskId ?? null, startAt: input.startAt ?? null, priority: input.priority ?? 'MEDIUM', labelNames: input.labelNames ?? [], estimateMinutes: input.estimateMinutes ?? null, completedAt: status.type === 'DONE' ? new Date() : null,
          workspaceId, projectId, statusId, humanReadableKey: `${project.key}-${taskCounter}`, title: input.title, description: input.description ?? null,
          assigneeId: input.assigneeId ?? null, dueAt: input.dueAt ?? null, position: (last._max.position ?? 0) + 1024, createdById: user.id,
        },
        select: taskSelect,
      });
      await this.record(db, workspaceId, user.id, 'task.created', task.id, { key: task.humanReadableKey, title: task.title });
      return task;
    });
  }

  async updateTask(user: AuthUser, workspaceId: string, taskId: string, input: Partial<Omit<TaskInput, 'parentTaskId'>> & { version: number }) {
    return this.prisma.$transaction(async db => {
      await this.lock(db, workspaceId);
      const actor = await this.member(db, workspaceId, user.id);
      requireTaskWrite(actor.role);
      const current = await this.loadTask(db, workspaceId, taskId);
      await this.requireMember(db, workspaceId, input.assigneeId, 'Người thực hiện phải là thành viên của không gian.');
      this.requireDateOrder(input.startAt === undefined ? current.startAt : input.startAt, input.dueAt === undefined ? current.dueAt : input.dueAt);
      const status = input.statusId ? await this.status(db, workspaceId, input.statusId) : null;
      const { version, ...data } = input;
      const completedAt = status ? (status.type === 'DONE' ? current.completedAt ?? new Date() : null) : current.completedAt;
      const updated = await db.task.updateMany({ where: { id: taskId, workspaceId, version, ...liveTask }, data: { ...data, completedAt, version: { increment: 1 } } });
      if (!updated.count) throw new ConflictException('Nhiệm vụ đã thay đổi. Hãy tải lại dữ liệu rồi thử lại.');
      const task = await this.loadTask(db, workspaceId, taskId);
      const details: Prisma.InputJsonObject = { key: task.humanReadableKey, title: task.title };
      if (input.assigneeId !== undefined && input.assigneeId !== current.assignee?.id) {
        await this.record(db, workspaceId, user.id, 'task.assigned', taskId, { ...details, assignee: task.assignee?.displayName ?? null });
      } else {
        await this.record(db, workspaceId, user.id, 'task.updated', taskId, details);
      }
      return task;
    });
  }

  async restoreTask(user: AuthUser, workspaceId: string, taskId: string, version: number) {
    return this.prisma.$transaction(async db => {
      await this.lock(db, workspaceId);
      requireTaskWrite((await this.member(db, workspaceId, user.id)).role);
      const deleted = await db.task.findFirst({ where: { workspaceId, id: taskId, version, deletedAt: { gte: new Date(Date.now() - 30000) } } });
      const receipt = await db.auditLog.findFirst({ where: { workspaceId, actorId: user.id, action: 'task.deleted', entityId: taskId,
        details: { path: ['version'], equals: version } } });
      if (!deleted || !receipt) throw new ConflictException('Không thể hoàn tác lần xóa này.');
      if (deleted.parentTaskId) await this.loadTask(db, workspaceId, deleted.parentTaskId);
      const scope = { workspaceId, projectId: deleted.projectId, deletedAt: deleted.deletedAt };
      const data = { deletedAt: null, version: { increment: 1 } };
      const restored = await db.task.updateMany({ where: { ...scope, id: taskId, version }, data });
      if (!restored.count) throw new ConflictException('Nhiệm vụ đã thay đổi.');
      await db.task.updateMany({ where: { ...scope, parentTaskId: taskId }, data });
      await this.record(db, workspaceId, user.id, 'task.restored', taskId, { key: deleted.humanReadableKey });
      return this.loadTask(db, workspaceId, taskId);
    });
  }

  async deleteTask(user: AuthUser, workspaceId: string, taskId: string, version: number) {
    return this.prisma.$transaction(async db => {
      await this.lock(db, workspaceId);
      const actor = await this.member(db, workspaceId, user.id);
      requireTaskWrite(actor.role);
      const task = await this.loadTask(db, workspaceId, taskId);
      const deletedAt = new Date();
      const deleted = await db.task.updateMany({ where: { id: taskId, workspaceId, version, ...liveTask }, data: { deletedAt, version: { increment: 1 } } });
      if (!deleted.count) throw new ConflictException('Nhiệm vụ đã thay đổi. Hãy tải lại dữ liệu rồi thử lại.');
      await db.task.updateMany({ where: { workspaceId, parentTaskId: taskId, ...liveTask }, data: { deletedAt, version: { increment: 1 } } });
      await this.record(db, workspaceId, user.id, 'task.deleted', taskId, { version: version + 1, key: task.humanReadableKey, title: task.title });
      return { success: true };
    });
  }
}
