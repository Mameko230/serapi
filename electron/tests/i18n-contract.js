// i18n contract: catalogs are shared with Python, renderer gets data + t().
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { buildPayload, translate, translateError, formatText } = require('../i18n');

const root = path.join(__dirname, '..');
const repoCatalogs = path.join(root, '..', 'i18n');

const payload = buildPayload('electron', 'en', repoCatalogs);
assert.equal(payload.locale, 'en');
assert.equal(translate(payload, 'workspace.welcome.title'), 'Welcome to Serapi');
assert.equal(translate(payload, 'connection.connected', { host: 'demo' }), 'Connected to demo');
assert.equal(translate(payload, 'missing.key'), '', 'missing key must not leak the key name');

// Toast prefixes live in the catalog. A literal prefix concatenated with a
// translated tail leaks mixed-language output ("写回失败：This segment is read-only…").
assert.equal(translate(payload, 'workspace.toast.write_failed', { reason: 'Read-only' }),
  'Write-back failed: Read-only');
assert.equal(translate(payload, 'workspace.toast.write_blocked'), 'Writing is blocked by policy');
const zhPayload = buildPayload('electron', 'zh-CN', repoCatalogs);
assert.equal(translate(zhPayload, 'workspace.toast.write_failed', { reason: '只读' }), '写回失败：只读');
// The sandboxed preload cannot require ./i18n, so its copy of translateError is
// kept in sync by assertion: no raw sidecar code may reach the renderer.
const preloadJs = fs.readFileSync(path.join(root, 'preload.js'), 'utf8');
assert.doesNotMatch(preloadJs, /return generic \|\| info\.code/,
  'preload must not fall back to the raw sidecar code');
assert.match(preloadJs, /\[i18n\] no error text for code/, 'preload logs a missing generic key');
const workspaceJs = ['app.js', 'term-editor.js', 'update-center.js', 'asset-capture.js', 'assets-panel.js', 'jump-dialog.js', 'settings-actions.js', 'home-view.js', 'concordance-view.js', 'task-picker.js', 'engine-events.js', 'hit-menu.js', 'filter-run.js', 'dictionary-view.js']
  .map((name) => fs.readFileSync(path.join(root, 'workspace', name), 'utf8')).join('\n');
// Mixed-language debt: 2.0.x still builds status text as a Chinese prefix plus
// a raw error string. The workspace is not wired to serapiI18n yet, so those are
// recorded (tests/i18n-known-debt.json) rather than silently allowed. A new one
// fails this test; fixing one means deleting its entry.
const debt = JSON.parse(fs.readFileSync(path.join(__dirname, 'i18n-known-debt.json'), 'utf8'));
const knownDebt = new Set(debt.prefixes || []);
const literalPrefix = /("[^"\n]*[\u4e00-\u9fff][^"\n]*[：:]\s*")\s*\+/g;
const foundPrefixes = new Set([...workspaceJs.matchAll(literalPrefix)].map((m) => m[1].trim()));
const newDebt = [...foundPrefixes].filter((prefix) => !knownDebt.has(prefix));
assert.deepEqual(newDebt, [],
  `new mixed-language prefix not recorded in tests/i18n-known-debt.json: ${newDebt.join(', ')}`);
// The list has to shrink as well: an entry whose prefix no longer appears means
// the debt was fixed and the record is now lying. Only-shrink keeps it credible.
const staleDebt = [...knownDebt].filter((prefix) => !foundPrefixes.has(prefix));
assert.deepEqual(staleDebt, [],
  `these debts are gone, delete them from tests/i18n-known-debt.json: ${staleDebt.join(', ')}`);
for (const key of ['write_blocked', 'write_failed', 'write_error', 'open_engine_failed', 'connect_failed']) {
  assert.ok(translate(payload, `workspace.toast.${key}`, { reason: 'x' }).includes('x')
    || translate(payload, `workspace.toast.${key}`) !== '',
    `catalog has workspace.toast.${key}`);
}
const edgeCases = [
  ['Connected to {host}', { host: 'h1' }, 'Connected to h1'],
  ['Connected to {host}', {}, 'Connected to '],
  ['Connected to {hsot}', { host: 'h1' }, 'Connected to '],
  ['A {x} B', {}, 'A  B'],
  ['{n}+{n}={n}', { n: '2' }, '2+2=2'],
  ['a {not a name} b', {}, 'a {not a name} b'],
  ['row {0}', {}, 'row {0}'],
];
for (const [template, params, expected] of edgeCases) {
  assert.equal(formatText(template, params), expected, `${template} with ${JSON.stringify(params)}`);
}

const reported = [];
const withoutHost = translate(payload, 'connection.connected', undefined, (name) => reported.push(name));
assert.ok(!withoutHost.includes('{'), 'missing parameters must not leak a placeholder');
assert.ok(withoutHost.startsWith('Connected to'), 'text still renders around the missing value');
assert.deepEqual(reported, ['host'], 'a dropped parameter is reported, so typos stay diagnosable');

// A broken catalog must yield no text, never the raw sidecar code.
assert.equal(translateError({ locale: 'en', fallback: 'en', source: 'en', messages: {} }, { error: { code: 'E_INTERNAL_42' } }),
  '', 'a missing generic key must not leak the sidecar code');
const generic = translateError(payload, {});
assert.ok(generic.includes('unknown'), 'generic text always has a code value');
assert.ok(!generic.includes('{'), 'generic text never leaks a placeholder');
const coded = translateError(payload, { error: { code: 'auth.expired' } });
assert.ok(coded.length > 0, 'known codes still resolve');
assert.ok(!coded.includes('{') && !coded.includes('error.auth.expired'), 'known code renders text, not the key');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'serapi-i18n-'));
try {
  fs.mkdirSync(path.join(tmp, 'zh-CN'));
  fs.mkdirSync(path.join(tmp, 'en'));
  fs.writeFileSync(path.join(tmp, 'locales.json'), JSON.stringify({
    source: 'zh-CN', fallback: 'zh-CN', enabled: ['zh-CN', 'en'],
  }));
  fs.writeFileSync(path.join(tmp, 'zh-CN', 'electron.json'), JSON.stringify({
    status: { only_source: '原文 {n}' },
  }));
  fs.writeFileSync(path.join(tmp, 'en', 'electron.json'), JSON.stringify({
    status: { other: 'other' },
  }));
  const fallback = buildPayload('electron', 'en', tmp);
  assert.equal(translate(fallback, 'status.only_source', { n: 2 }), '原文 2',
    'en must fall back to zh-CN source text');
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}

const preload = fs.readFileSync(path.join(root, 'preload.js'), 'utf8');
const main = fs.readFileSync(path.join(root, 'main.js'), 'utf8');
const inject = fs.readFileSync(path.join(root, 'bridge-inject.js'), 'utf8');
assert.match(preload, /serapiI18n/, 'preload exposes renderer i18n');
assert.match(preload, /i18n:catalog/, 'preload requests the catalog');
assert.match(main, /getI18nPayload\('electron'\)|buildPayload\('electron'\)/,
  'main serves the electron catalog');
assert.match(inject, /__SERAPI_I18N/, 'injected pages receive a catalog');

const preloadSource = fs.readFileSync(path.join(root, 'preload.js'), 'utf8');
assert.match(preloadSource, /serapiI18n[\s\S]*error: \(input\)/,
  'preload exposes the sidecar error mapping');
assert.match(main, /error-codes/, 'main normalizes sidecar errors through the shared mapping');

console.log('I18N_CONTRACT: PASS');
