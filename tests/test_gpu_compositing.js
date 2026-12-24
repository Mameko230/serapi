// E382 / ADR-0029: Windows follows Electron's GPU default, and only an
// explicit opt-out (SERAPI_DISABLE_HW_ACCEL=1 or --disable-gpu) forces
// software rendering. No prompt / settings UI / auto override is added.
const assert = require('assert');
const fs = require('fs');
const path = require('path');

const { shouldDisableHardwareAcceleration } = require('../electron/gpu-policy');
const ROOT = path.join(__dirname, '..');

// 1. Pure policy: default must leave hardware acceleration to Electron/Chromium.
assert.equal(shouldDisableHardwareAcceleration({}, []), false, 'default must allow hardware acceleration');
assert.equal(shouldDisableHardwareAcceleration(undefined, undefined), false, 'missing inputs keep the default');
assert.equal(shouldDisableHardwareAcceleration({ SERAPI_DISABLE_HW_ACCEL: '0' }, ['electron', '.']), false);
assert.equal(shouldDisableHardwareAcceleration({ SERAPI_DISABLE_HW_ACCEL: 'false' }, []), false);
for (const raw of ['1', 'true', 'yes', 'on', ' TRUE ']) {
  assert.equal(shouldDisableHardwareAcceleration({ SERAPI_DISABLE_HW_ACCEL: raw }, []), true, `env ${JSON.stringify(raw)} opts out`);
}
assert.equal(shouldDisableHardwareAcceleration({}, ['electron', '.', '--disable-gpu']), true, '--disable-gpu opts out');
assert.equal(shouldDisableHardwareAcceleration({ SERAPI_DISABLE_HW_ACCEL: '0' }, ['--disable-gpu']), true, 'explicit CLI opt-out wins');
assert.equal(shouldDisableHardwareAcceleration({}, ['electron', '.', '--disable-gpu-compositing']), false, 'partial switch is left to Chromium');
assert.equal(shouldDisableHardwareAcceleration({}, ['electron', '.', '--disable-gpu-sandbox']), false);
assert.equal(shouldDisableHardwareAcceleration({}, ['electron', '.', '--no-sandbox']), false);

// 2. main.js must not force software rendering inside the win32 block, and the
//    only direct call must sit behind the explicit opt-out guard.
const main = fs.readFileSync(path.join(ROOT, 'electron', 'main.js'), 'utf8');
assert.ok(
  main.includes("const { shouldDisableHardwareAcceleration } = require('./gpu-policy');"),
  'main.js wires the pure GPU policy module'
);
assert.ok(
  !/if \(process\.platform === 'win32'\) \{\s*app\.commandLine\.appendSwitch\('disable-features', 'NetworkServiceSandbox,CalculateNativeWinOcclusion'\);\s*app\.disableHardwareAcceleration\(\);\s*\}/.test(main),
  'win32 must not unconditionally disable hardware acceleration'
);
const featurePos = main.indexOf("app.commandLine.appendSwitch('disable-features', 'NetworkServiceSandbox,CalculateNativeWinOcclusion');");
assert.ok(featurePos >= 0, 'win32 feature switches stay in place');
const win32Start = main.lastIndexOf("if (process.platform === 'win32')", featurePos);
assert.ok(win32Start >= 0 && featurePos - win32Start < 200, 'feature switches sit inside the win32 block');
const win32Block = main.slice(win32Start, main.indexOf('}', featurePos) + 1);
assert.ok(!win32Block.includes('disableHardwareAcceleration'), 'win32 block no longer forces software rendering');
const disableCalls = main.match(/app\.disableHardwareAcceleration\(\)/g) || [];
assert.equal(disableCalls.length, 1, 'exactly one explicit opt-out call site');
const guard = 'if (shouldDisableHardwareAcceleration(process.env, process.argv)) {';
const guardPos = main.indexOf(guard);
const callPos = main.indexOf('app.disableHardwareAcceleration()');
assert.ok(guardPos >= 0, 'explicit opt-out guard is present');
assert.ok(callPos > guardPos && callPos - guardPos < 160, 'disable call is inside the explicit opt-out guard');
assert.ok(
  main.indexOf('\n}', guardPos) > callPos,
  'disable call is inside the guarded block'
);

// 3. The new host module ships in the packaged asar.
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'electron', 'package.json'), 'utf8'));
assert.ok(pkg.build.files.includes('gpu-policy.js'), 'packaged files must include gpu-policy.js');

// 4. ADR + ledgers record the decision and the verification boundary.
const adr = fs.readFileSync(path.join(ROOT, 'docs', 'adr', '0029-windows-gpu-compositing.md'), 'utf8');
assert.match(adr, /^- Status: accepted$/m);
assert.match(adr, /^## Guards$/m);
assert.ok(adr.includes('E382') && adr.includes('SERAPI_DISABLE_HW_ACCEL') && adr.includes('--disable-gpu'));
for (const [rel, needle] of [
  ['docs/adr/README.md', '0029'],
  ['docs/UNRELEASED.md', 'E382'],
  ['docs/BUGS.md', 'E382'],
  ['docs/FEATURE_GUARD_INDEX.md', 'test_gpu_compositing.js'],
  ['docs/SMOKE.md', 'E382'],
  ['docs/SMOKE_RESULTS.md', 'E382'],
]) {
  const text = fs.readFileSync(path.join(ROOT, ...rel.split('/')), 'utf8');
  assert.ok(text.includes(needle), `${rel} must record E382 (${needle})`);
}

console.log('GPU_COMPOSITING_TEST: PASS');
