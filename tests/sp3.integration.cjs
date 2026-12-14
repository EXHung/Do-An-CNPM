const { test } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
require('ts-node').register({ project: 'apps/api/tsconfig.json' });

test('SP3 task details, isolation and ordering against isolated real PostgreSQL', { timeout: 240000 }, async t => {
  const { startDatabase, runNode } = await import('../scripts/local-db.mjs');
  const postgres = await startDatabase({ test: true });
  process.env.DATABASE_URL = postgres.databaseUrl;
  process.env.AUTH_MODE = 'local';
  process.env.NODE_ENV = 'test';
  process.env.WEB_ORIGIN = 'http://localhost:3000';
  let app;
  try {
    await runNode(['node_modules/prisma/build/index.js', 'migrate', 'deploy', '--schema', 'packages/db/prisma/schema.prisma']);
    const { createApp } = require('../apps/api/src/main.ts');
    const { PrismaService } = require('../apps/api/src/database/prisma.service.ts');
    app = await createApp();
    await app.listen(0, '127.0.0.1');
    const db = app.get(PrismaService);
    const base = `${await app.getUrl()}/api/v1`;
    async function request(path, method = 'GET', data, cookie) {
      const response = await fetch(base + path, { method, headers: { ...(data === undefined ? {} : { 'Content-Type': 'application/json' }), ...(cookie ? { Cookie: cookie } : {}) }, body: data === undefined ? undefined : JSON.stringify(data) });
      return { status: response.status, body: await response.json(), cookie: response.headers.get('set-cookie')?.split(';')[0] };
    }
    const password = 'Orbit-study-2026!';
    async function register(name) {
      const result = await request('/auth/register', 'POST', { displayName: name, email: `${name}@example.test`, password });
      assert.equal(result.status, 201);
      return { ...result.body.user, cookie: result.cookie };
    }
    const owner = await register('owner');
    const manager = await register('manager');
    const member = await register('member');
    const viewer = await register('viewer');
    const outsider = await register('outsider');
    const workspace = (await request('/workspaces', 'POST', { name: 'Nhóm SP3', slug: 'nhom-sp3' }, owner.cookie)).body;
    const other = (await request('/workspaces', 'POST', { name: 'Nhóm khác', slug: 'nhom-khac' }, outsider.cookie)).body;
    const join = async (person, role) => {
      const invite = await request(`/workspaces/${workspace.id}/invitations`, 'POST', { email: person.email, role }, owner.cookie);
      assert.equal(invite.status, 201);
      assert.equal((await request('/invitations/accept', 'POST', { token: invite.body.inviteToken }, person.cookie)).status, 201);
    };
    await join(manager, 'MANAGER'); await join(member, 'MEMBER'); await join(viewer, 'VIEWER');
    const projects = `/workspaces/${workspace.id}/projects`;
    const project = (await request(projects, 'POST', { name: 'Sản phẩm SP3' }, owner.cookie)).body;
    const another = (await request(projects, 'POST', { name: 'Dự án thứ hai' }, owner.cookie)).body;
    const otherProject = (await request(`/workspaces/${other.id}/projects`, 'POST', { name: 'Dự án ngoài' }, outsider.cookie)).body;
    const options = (await request(`${projects}/${project.id}/task-options`, 'GET', undefined, viewer.cookie)).body;
    const foreignOptions = (await request(`/workspaces/${other.id}/projects/${otherProject.id}/task-options`, 'GET', undefined, outsider.cookie)).body;
    const todo = options.find(s => s.type === 'TODO');
    const doing = options.find(s => s.type === 'IN_PROGRESS');
    const done = options.find(s => s.type === 'DONE');
    const taskUrl = id => `/workspaces/${workspace.id}/tasks/${id}`;
    const list = async () => (await request(`${projects}/${project.id}/tasks`, 'GET', undefined, owner.cookie)).body;
    const create = async input => request(`${projects}/${project.id}/tasks`, 'POST', input, member.cookie);
    let task = (await create({ title: 'Nhiệm vụ chính', assigneeId: member.id, dueAt: '2026-11-30' })).body;
    let child;
    await t.test('task options are scoped and accessible to viewers', async () => {
      assert.equal(options.length, 3);
      assert.equal((await request(`${projects}/${project.id}/task-options`, 'GET', undefined, outsider.cookie)).status, 404);
      assert.equal((await request(`${projects}/${otherProject.id}/task-options`, 'GET', undefined, owner.cookie)).status, 404);
    });
    await t.test('details, priority, labels and estimates persist and validate', async () => {
      const changed = await request(taskUrl(task.id), 'PATCH', { version: task.version, priority: 'URGENT', labelNames: ['API', 'API', 'Giao diện'], startAt: '2026-11-20', estimateMinutes: 90 }, member.cookie);
      assert.equal(changed.status, 200); task = changed.body;
      assert.equal(task.priority, 'URGENT'); assert.equal(task.estimateMinutes, 90); assert.deepEqual(task.labelNames, ['API', 'Giao diện']);
      for (const input of [{ priority: 'INVALID' }, { estimateMinutes: -1 }, { labelNames: Array(11).fill('X') }, { labelNames: ['x'.repeat(41)] }, { startAt: '2026-12-01' }]) {
        assert.equal((await request(taskUrl(task.id), 'PATCH', { version: task.version, ...input }, owner.cookie)).status, 400);
      }
      assert.equal((await request(taskUrl(task.id), 'PATCH', { version: task.version, priority: 'HIGH' }, viewer.cookie)).status, 403);
    });
    await t.test('status completion removes work from my tasks; reopening clears completedAt', async () => {
      task = (await request(taskUrl(task.id), 'PATCH', { version: task.version, statusId: done.id }, member.cookie)).body;
      assert.ok(task.completedAt);
      assert.equal((await request(`/workspaces/${workspace.id}/my-tasks`, 'GET', undefined, member.cookie)).body.length, 0);
      task = (await request(taskUrl(task.id), 'PATCH', { version: task.version, statusId: doing.id }, member.cookie)).body;
      assert.equal(task.completedAt, null);
      assert.equal((await request(`/workspaces/${workspace.id}/my-tasks`, 'GET', undefined, member.cookie)).body[0].id, task.id);
      assert.equal((await request(taskUrl(task.id), 'PATCH', { version: task.version, statusId: foreignOptions[0].id }, owner.cookie)).status, 400);
      assert.equal((await create({ title: 'Foreign status', statusId: foreignOptions[0].id })).status, 400);
    });
    await t.test('one-level subtasks cannot cross project/workspace or nest', async () => {
      child = (await create({ title: 'Nhiệm vụ con', parentTaskId: task.id })).body;
      assert.equal(child.parentTaskId, task.id);
      assert.equal((await create({ title: 'Cháu', parentTaskId: child.id })).status, 400);
      const second = (await request(`${projects}/${another.id}/tasks`, 'POST', { title: 'Ngoài dự án' }, owner.cookie)).body;
      assert.equal((await create({ title: 'Sai cha', parentTaskId: second.id })).status, 400);
      assert.equal((await request(taskUrl(task.id), 'PATCH', { version: task.version, parentTaskId: child.id }, owner.cookie)).status, 400);
    });
    let b, c;
    await t.test('Kanban moves and reorders using validated neighbors', async () => {
      b = (await create({ title: 'B' })).body; c = (await create({ title: 'C' })).body;
      const moved = await request(`${taskUrl(c.id)}/move`, 'POST', { version: c.version, statusId: todo.id, beforeTaskId: b.id }, member.cookie);
      assert.equal(moved.status, 201); c = moved.body;
      const ordered = (await list()).filter(item => item.status.id === todo.id);
      assert.ok(ordered.findIndex(item => item.id === c.id) < ordered.findIndex(item => item.id === b.id));
      const attempt = { version: c.version, statusId: doing.id, beforeTaskId: null };
      assert.equal((await request(`${taskUrl(c.id)}/move`, 'POST', attempt, viewer.cookie)).status, 403);
      assert.equal((await request(`/workspaces/${other.id}/tasks/${c.id}/move`, 'POST', attempt, outsider.cookie)).status, 404);
      assert.equal((await request(`${taskUrl(c.id)}/move`, 'POST', { ...attempt, statusId: foreignOptions[0].id }, owner.cookie)).status, 400);
      const foreignTask = (await request(`${projects}/${another.id}/tasks`, 'POST', { title: 'Đích sai' }, owner.cookie)).body;
      assert.equal((await request(`${taskUrl(c.id)}/move`, 'POST', { ...attempt, beforeTaskId: foreignTask.id }, owner.cookie)).status, 400);
    });
    await t.test('concurrent writers accept one and return 409 to the stale writer', async () => {
      c = (await request(taskUrl(c.id), 'GET', undefined, owner.cookie)).body;
      const payload = { version: c.version, statusId: done.id, beforeTaskId: null };
      const results = await Promise.all([request(`${taskUrl(c.id)}/move`, 'POST', payload, owner.cookie), request(`${taskUrl(c.id)}/move`, 'POST', payload, member.cookie)]);
      assert.deepEqual(results.map(result => result.status).sort(), [201, 409]);
      assert.ok((await request(taskUrl(c.id), 'GET', undefined, owner.cookie)).body.completedAt);
    });
    await t.test('outbox failure rolls back move, neighbor ranks, task version and audit', async () => {
      b = (await request(taskUrl(b.id), 'GET', undefined, owner.cookie)).body;
      const before = await list();
      const auditCount = await db.auditLog.count({ where: { workspaceId: workspace.id } });
      await db.$executeRawUnsafe(`CREATE FUNCTION fail_sp3_outbox() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'test outbox failure'; END; $$`);
      await db.$executeRawUnsafe(`CREATE TRIGGER fail_sp3 BEFORE INSERT ON "OutboxEvent" FOR EACH ROW EXECUTE FUNCTION fail_sp3_outbox()`);
      try {
        assert.equal((await request(`${taskUrl(b.id)}/move`, 'POST', { version: b.version, statusId: doing.id, beforeTaskId: null }, member.cookie)).status, 500);
        assert.deepEqual(await list(), before);
        assert.equal(await db.auditLog.count({ where: { workspaceId: workspace.id } }), auditCount);
      } finally {
        await db.$executeRawUnsafe('DROP TRIGGER fail_sp3 ON "OutboxEvent"');
        await db.$executeRawUnsafe('DROP FUNCTION fail_sp3_outbox()');
      }
    });
    await t.test('deleting a parent soft-deletes its children and rejects stale child edits', async () => {
      child = (await request(taskUrl(child.id), 'GET', undefined, owner.cookie)).body;
      task = (await request(taskUrl(task.id), 'GET', undefined, owner.cookie)).body;
      assert.equal((await request(`${taskUrl(task.id)}?version=${task.version}`, 'DELETE', undefined, owner.cookie)).status, 200);
      assert.equal((await request(taskUrl(child.id), 'GET', undefined, member.cookie)).status, 404);
      assert.equal((await request(taskUrl(child.id), 'PATCH', { version: child.version, title: 'Đã xóa' }, member.cookie)).status, 404);
      assert.equal((await create({ title: 'Cha đã xóa', parentTaskId: task.id })).status, 400);
      assert.equal((await db.task.findUniqueOrThrow({ where: { id: child.id } })).version, child.version + 1);
    });
    await t.test('only the deleting actor can restore the same version and its children once', async () => {
      const url = taskUrl(task.id) + '/restore';
      const version = task.version + 1;
      assert.equal((await request(url, 'POST', { version }, member.cookie)).status, 409);
      assert.equal((await request(url, 'POST', { version: task.version }, owner.cookie)).status, 409);
      assert.equal((await request(url, 'POST', { version }, owner.cookie)).status, 201);
      assert.equal((await request(taskUrl(child.id), 'GET', undefined, owner.cookie)).body.version, child.version + 2);
      assert.equal((await request(url, 'POST', { version }, owner.cookie)).status, 409);
    });
  } finally {
    if (app) await app.close();
    await postgres.stop();
  }
});
