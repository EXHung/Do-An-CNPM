// Reusable local-only demo seed. Never resets passwords or removes existing records.
const fs = require('node:fs');
const path = require('node:path');
process.env.TS_NODE_PROJECT = path.resolve('apps/api/tsconfig.json');
require('ts-node/register/transpile-only');
require('reflect-metadata');
const { PrismaClient } = require('@prisma/client');
const { hashPassword, verifyPassword } = require('../apps/api/src/auth/password');
const { ProjectsService } = require('../apps/api/src/projects/projects.service');
const { WorkspacesService } = require('../apps/api/src/workspaces/workspaces.service');

async function main() {
  if (process.env.NODE_ENV === 'production') throw new Error('Local development only.');
  const password = process.env.DEMO_PASSWORD;
  if (!password || password.length < 10) throw new Error('Set DEMO_PASSWORD (10+ characters).');
  const config = JSON.parse(fs.readFileSync('.local/development/runtime.json', 'utf8'));
  const url = name => `postgresql://postgres:${config.password}@127.0.0.1:${config.port}/${name}?schema=public`;
  const probe = new PrismaClient({ datasourceUrl: url('orbit') });
  let database;
  try {
    const rows = await probe.$queryRaw`SELECT pg_encoding_to_char(encoding) AS encoding FROM pg_database WHERE datname = 'orbit'`;
    database = rows[0]?.encoding === 'UTF8' ? 'orbit' : 'orbit_utf8';
  } finally { await probe.$disconnect(); }
  const db = new PrismaClient({ datasourceUrl: url(database) });
  try {
    const projects = new ProjectsService(db);
    const workspaces = new WorkspacesService(db, null);
    const definitions = [
      ['hung@orbit.test', 'Phạm Minh Hùng', 'OWNER'],
      ['phu@orbit.test', 'Nguyễn Hoàng Phú', 'ADMIN'],
      ['hoang@orbit.test', 'Phạm Minh Hoàng', 'MANAGER'],
      ['member@orbit.test', 'Thành viên demo', 'MEMBER'],
      ['viewer@orbit.test', 'Người xem demo', 'VIEWER'],
    ];
    const users = [];
    for (const [email, displayName, role] of definitions) {
      let user = await db.userProfile.findUnique({ where: { email } });
      if (!user) user = await db.userProfile.create({ data: { email, displayName, passwordAccount: { create: { passwordHash: await hashPassword(password) } } } });
      users.push({ ...user, role });
    }
    const owner = users[0];
    let demo = await db.workspace.findUnique({ where: { slug: 'orbit-cnpm-demo' } });
    if (!demo) demo = await workspaces.create(owner, { name: 'Orbit CNPM — Dữ liệu mẫu', slug: 'orbit-cnpm-demo', description: 'Dữ liệu mẫu phục vụ học tập và trình bày SP1–SP3; không phải tiến độ thực tế của nhóm.' });
    // Only fill missing memberships; preserve any roles edited by the user on a later run.
    for (const user of users) await db.workspaceMember.upsert({ where: { workspaceId_userId: { workspaceId: demo.id, userId: user.id } }, create: { workspaceId: demo.id, userId: user.id, role: user.role }, update: {} });
    const today = new Date(new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }) + 'T00:00:00.000Z');
    const day = offset => new Date(today.getTime() + offset * 86400000);
    let createdProjects = 0, createdTasks = 0;
    const sampleProjects = [];
    for (const workspace of await db.workspace.findMany({ orderBy: { createdAt: 'asc' } })) {
      const members = await db.workspaceMember.findMany({ where: { workspaceId: workspace.id }, include: { user: true } });
      const actor = members.find(m => m.role === 'OWNER')?.user;
      if (!actor) continue;
      const demoWorkspace = workspace.id === demo.id;
      const names = demoWorkspace ? ['Orbit Workspace — Demo SP3', 'Website quản lý thư viện — Demo'] : ['Thực hành quản lý dự án — Dữ liệu mẫu'];
      for (const name of names) {
        let project = await db.project.findFirst({ where: { workspaceId: workspace.id, name } });
        if (!project) {
          project = await projects.createProject(actor, workspace.id, { name, description: 'DỮ LIỆU MẪU: các tình huống minh họa, không phản ánh đóng góp hoặc tiến độ thực tế.', status: 'ACTIVE', startAt: day(-10), targetAt: day(20) });
          createdProjects++;
        }
        const statuses = await projects.taskOptions(actor, workspace.id, project.id);
        const writable = members.filter(m => m.role !== 'VIEWER');
        const assignees = [...writable, ...members.filter(m => m.role === 'VIEWER')];
        const templates = [
          ['Khảo sát yêu cầu và xác định phạm vi', 'DONE', -7, 'HIGH', 'Phân tích', 180],
          ['Thiết kế cơ sở dữ liệu', 'DONE', -4, 'HIGH', 'Database', 240],
          ['Xây dựng giao diện chi tiết nhiệm vụ', 'IN_PROGRESS', 2, 'HIGH', 'Frontend', 240],
          ['Kiểm tra ngày bắt đầu và hạn hoàn thành', 'TODO', 4, 'MEDIUM', 'Validation', 120],
          ['Hiển thị nhiệm vụ trên lịch tháng', 'IN_PROGRESS', 6, 'HIGH', 'Calendar', 180],
          ['Xử lý kéo thả trên bảng Kanban', 'IN_PROGRESS', 3, 'URGENT', 'Kanban', 300],
          ['Kiểm thử phân quyền thành viên', 'TODO', -1, 'HIGH', 'Kiểm thử', 180],
          ['Chuẩn bị kịch bản trình bày và báo cáo', 'TODO', null, 'LOW', 'Tài liệu', 120],
        ];
        let parent;
        for (let index = 0; index < templates.length; index++) {
          const [title, type, offset, priority, label, estimateMinutes] = templates[index];
          let task = await db.task.findFirst({ where: { projectId: project.id, title, deletedAt: null } });
          if (!task) {
            task = await projects.createTask(actor, workspace.id, project.id, { title, description: `DỮ LIỆU MẪU.\nMục tiêu: ${title.toLowerCase()}.\nTiêu chí hoàn thành: thao tác đúng, lưu được dữ liệu và kiểm tra lại sau khi tải trang.`, statusId: statuses.find(s => s.type === type).id, priority, labelNames: ['Dữ liệu mẫu', label], startAt: day(-10), dueAt: offset === null ? null : day(offset), estimateMinutes, assigneeId: demoWorkspace ? users[[2, 1, 0, 3, 0, 2, 1, 4][index]].id : assignees[index % assignees.length].userId });
            createdTasks++;
          }
          if (index === 2) parent = task;
        }
        for (const [index, title] of ['Bổ sung trường nhãn và mức ưu tiên', 'Kiểm tra lưu thông tin sau khi tải lại'].entries()) {
          if (!await db.task.findFirst({ where: { projectId: project.id, title, deletedAt: null } })) {
            await projects.createTask(actor, workspace.id, project.id, { title, description: 'DỮ LIỆU MẪU: nhiệm vụ con một cấp của phần chi tiết nhiệm vụ.', parentTaskId: parent.id, assigneeId: demoWorkspace ? users[index ? 3 : 0].id : assignees[index % assignees.length].userId, statusId: statuses.find(s => s.type === (index ? 'TODO' : 'DONE')).id, priority: 'MEDIUM', labelNames: ['Dữ liệu mẫu', 'Nhiệm vụ con'], startAt: day(-3), dueAt: day(index + 1), estimateMinutes: 60 });
            createdTasks++;
          }
        }
        if (demoWorkspace && name === names[0]) {
          const note = 'DỮ LIỆU MẪU: kiểm tra nhãn, độ ưu tiên và hạn hoàn thành trước khi demo.';
          const fileName = 'Checklist-demo.txt';
          const discussion = await projects.discussion(actor, workspace.id, parent.id);
          if (!discussion.comments.some(comment => comment.body === note)) {
            await projects.addComment(users[1], workspace.id, parent.id, note);
          }
          if (!discussion.attachments.some(file => file.name === fileName)) {
            const checklist = Buffer.from('Orbit Workspace — Kịch bản demo\n1. Mở Chi tiết nhiệm vụ.\n2. Đối chiếu Danh sách, Kanban và Lịch.\n3. Kiểm tra báo cáo tiến độ và quyền Viewer.\n');
            await projects.attach(actor, workspace.id, parent.id, fileName, checklist);
          }
        }
        sampleProjects.push({ workspace: workspace.name, project: project.name, id: project.id });
      }
    }
    const inventory = [];
    for (const user of await db.userProfile.findMany({ include: { passwordAccount: true, members: { include: { workspace: true } } }, orderBy: { createdAt: 'asc' } })) {
      inventory.push({ email: user.email, name: user.displayName, passwordMatches: await verifyPassword(password, user.passwordAccount?.passwordHash), memberships: user.members.map(m => ({ workspace: m.workspace.name, role: m.role })), assignedSampleTasks: await db.task.count({ where: { assigneeId: user.id, deletedAt: null, labelNames: { has: 'Dữ liệu mẫu' } } }) });
    }
    console.log(JSON.stringify({ database, createdProjects, createdTasks, demoWorkspaceId: demo.id, sampleProjects, inventory }, null, 2));
  } finally { await db.$disconnect(); }
}
main().catch(() => { console.error('Seed failed; no credentials are printed. Check local database and seed inputs.'); process.exitCode = 1; });
