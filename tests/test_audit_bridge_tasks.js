// Audit (bridge/memoQ adapter): online task list response classification.
// Offline only, synthetic values. A missing `ongoingTaskInfos` envelope must be
// an explicit read failure, not a silent "0 online tasks" success.
const assert = require('assert');
const vm = require('vm');
const { readBridgeSource } = require('./_bridge_source');

function loadTaskApi(fetchImpl, cookie) {
  const ctx = {
    window: null,
    console,
    Promise,
    document: { cookie: cookie === undefined ? 'X-CSRF-TOKEN=csrf%2Btoken' : cookie },
    fetch: fetchImpl,
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(readBridgeSource('task_list_api.js'), ctx, { filename: 'task_list_api.js' });
  return ctx.__mdOnlineTasks;
}

(async () => {
  const calls = [];
  const response = (body, status) => Promise.resolve({
    ok: status === undefined ? true : status >= 200 && status < 300,
    status: status === undefined ? 200 : status,
    json: () => Promise.resolve(body),
  });

  // 1) Unexpected/missing envelope on HTTP 200 -> explicit error.
  for (const [label, body] of [
    ['empty object', {}],
    ['error envelope', { Success: false, ErrorMessage: 'synthetic denial' }],
    ['wrong field type', { ongoingTaskInfos: { synthetic: true } }],
    ['array body', []],
  ]) {
    const api = loadTaskApi((url, init) => { calls.push({ url, init }); return response(body); });
    const res = await api.fetch();
    assert.strictEqual(res.ok, false, label + ': must not be reported as zero tasks: ' + JSON.stringify(res));
    assert.ok(/ongoingTaskInfos/.test(String(res.error || '')), label + ': ' + String(res.error));
  }

  // 2) Explicit empty list is still a success.
  {
    const api = loadTaskApi(() => response({ ongoingTaskInfos: [], firstAcceptTasks: [] }));
    const res = await api.fetch();
    assert.strictEqual(res.ok, true, JSON.stringify(res));
    assert.deepStrictEqual(JSON.parse(JSON.stringify(res.tasks)), []);
  }

  // 3) Valid response is sanitized to the documented summary fields.
  {
    const api = loadTaskApi((url, init) => {
      calls.push({ url, init });
      return response({
        ongoingTaskInfos: [{
          projectGuid: 'synthetic-project', documentGuid: 'synthetic-document',
          projectName: 'Synthetic project', documentName: 'Synthetic doc',
          sourceLangCode: 'jpn', targetLangCode: 'zho', workflowStatus: 'trInProgress',
          workflowStatusDeadline: '2026-12-31T00:00:00Z', userRole: 'translator',
          userProgressInfo: {
            characters: { all: 10 }, words: { all: 4, translatorConfirmed: 50, reviewer1Confirmed: 25 },
            segments: { all: 2 }, isTranslator: true, isReviewer1: false, isReviewer2: false,
          },
        }, { projectGuid: 'synthetic-no-doc' }],
      });
    });
    const res = await api.fetch();
    assert.strictEqual(res.ok, true, JSON.stringify(res));
    assert.strictEqual(res.tasks.length, 1, 'tasks without both GUIDs stay filtered out');
    assert.strictEqual(res.tasks[0].projectGuid, 'synthetic-project');
    assert.strictEqual(res.tasks[0].deadline, '2026-12-31T00:00:00Z');
    assert.strictEqual(res.tasks[0].wordsTranslatorConfirmed, 50);
    assert.strictEqual(calls[0].url, '/memoqweb/webpm/api/webtrans/online-tasks/ongoing');
    assert.strictEqual(calls[0].init.body, 'null');
  }

  // 4) Existing failure branches stay intact.
  {
    const missingCookie = loadTaskApi(() => response({ ongoingTaskInfos: [] }), '');
    const res = await missingCookie.fetch();
    assert.deepStrictEqual(JSON.parse(JSON.stringify(res)), { ok: false, error: 'missing-csrf-token' });

    const httpFail = loadTaskApi(() => response({}, 500));
    const failed = await httpFail.fetch();
    assert.strictEqual(failed.ok, false);
    assert.ok(/HTTP 500/.test(failed.error), failed.error);
  }

  console.log('AUDIT_BRIDGE_TASKS_TEST: PASS');
})().catch((err) => { console.error(err.stack || err); process.exit(1); });
