const { test } = require('node:test');
const assert = require('node:assert/strict');
require('ts-node').register({ project: 'apps/api/tsconfig.json' });

test('SP4: collaboration, private downloads and server report', { timeout: 180000 }, async () => {
  const { startDatabase, runNode } = await import('../scripts/local-db.mjs');
  const postgres = await startDatabase({ test: true });
  Object.assign(process.env, { DATABASE_URL: postgres.databaseUrl, AUTH_MODE: 'local', NODE_ENV: 'test' });
  let app;
  try {
    await runNode(['node_modules/prisma/build/index.js', 'migrate', 'deploy', '--schema', 'packages/db/prisma/schema.prisma']);
    app = await require('../apps/api/src/main.ts').createApp();
    await app.listen(0, '127.0.0.1');
    const base = (await app.getUrl()) + '/api/v1';
    async function request(path, cookie, method = 'GET', body) {
      const headers = {};
      if (cookie) headers.Cookie = cookie;
      if (body !== undefined) headers['Content-Type'] = 'application/json';
      return fetch(base + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    }
    async function register(name) {
      const response = await request('/auth/register', null, 'POST', { displayName: name, email: name + '@example.test', password: 'Example-test-491!' });
      assert.equal(response.status, 201);
      return response.headers.get('set-cookie').split(';')[0];
    }
    const owner = await register('owner');
    const viewer = await register('viewer');
    const outsider = await register('outsider');
    async function post(path, body, cookie = owner) {
      const response = await request(path, cookie, 'POST', body);
      assert.equal(response.status, 201);
      return response.json();
    }
    const workspace = await post('/workspaces', { name: 'Nhóm SP4', slug: 'nhom-sp4' });
    const w = '/workspaces/' + workspace.id;
    const invite = await post(w + '/invitations', { email: 'viewer@example.test', role: 'VIEWER' });
    await post('/invitations/accept', { token: invite.inviteToken }, viewer);
    const project = await post(w + '/projects', { name: 'Kiểm thử SP4', status: 'ACTIVE' });
    const p = w + '/projects/' + project.id;
    const options = await (await request(p + '/task-options', owner)).json();
    const completed = options.find(status => status.type === 'DONE').id;
    const parent = await post(p + '/tasks', { title: 'Cha', estimateMinutes: 1000 });
    const done = await post(p + '/tasks', { title: 'Con đã xong', parentTaskId: parent.id, statusId: completed, estimateMinutes: 60 });
    await post(p + '/tasks', { title: 'Quá hạn', estimateMinutes: 30, dueAt: '2000-01-01' });
    const report = (await (await request(w + '/progress', viewer)).json())[0];
    assert.equal(report.progress, 67);
    assert.equal(report.overdue, 1);
    assert.equal(report.counts.DONE, 1);
    assert.equal((await request(w + '/progress', outsider)).status, 404);

    const task = w + '/tasks/' + parent.id;
    await post(task + '/comments', { body: ' Kiểm tra giao diện ' });
    assert.equal((await request(task + '/comments', owner, 'POST', { body: ' ' })).status, 400);
    assert.equal((await request(task + '/comments', viewer, 'POST', { body: 'Viewer' })).status, 403);
    const fileBytes = Buffer.alloc(160000, 0x61);
    const file = await post(task + '/attachments', { name: 'Tài liệu.txt', content: fileBytes.toString('base64') });
    const download = task + '/attachments/' + file.id;
    const view = await (await request(task + '/discussion', viewer)).json();
    assert.equal(view.comments[0].body, 'Kiểm tra giao diện');
    assert.equal(view.attachments[0].name, file.name);
    assert.equal(view.attachments[0].content, undefined);
    const result = await request(download, viewer);
    assert.equal(result.status, 200);
    assert.match(result.headers.get('content-disposition'), /^attachment/);
    assert.deepEqual(Buffer.from(await result.arrayBuffer()), fileBytes);
    assert.equal((await request(download)).status, 401);
    assert.equal((await request(download, outsider)).status, 404);
    assert.equal((await request(w + '/tasks/' + done.id + '/attachments/' + file.id, viewer)).status, 404);
    assert.equal((await request(task + '/attachments', viewer, 'POST', { name: 'file.txt', content: 'YQ==' })).status, 403);
    assert.equal((await request(task + '/attachments', owner, 'POST', { name: '../a', content: 'YQ==' })).status, 400);
    assert.equal((await request(task + '/attachments', owner, 'POST', { name: 'a.txt', content: 'bad' })).status, 400);
    assert.equal((await request(task + '?version=' + parent.version, owner, 'DELETE')).status, 200);
    assert.equal((await request(download, owner)).status, 404);
  } finally {
    if (app) await app.close();
    await postgres.stop();
  }
});
