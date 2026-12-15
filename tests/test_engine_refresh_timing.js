// Latency guards for the home -> workspace auto-open path.
// The refresh call can arrive while an earlier refresh is in flight; it must be
// retried instead of waiting for the 3s idle poll.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const app = fs.readFileSync(path.join(root, 'electron', 'workspace', 'app.js'), 'utf8');
const sync = fs.readFileSync(path.join(root, 'electron', 'workspace', 'engine-sync.js'), 'utf8');
const home = fs.readFileSync(path.join(root, 'electron', 'workspace', 'home-view.js'), 'utf8');
assert.ok(sync.includes('getEngineRefreshInFlight() || getJumpBusy()) { if (host && host.sidecar) scheduleEngineRefresh(120);'),
  'in-flight/jump refresh is retried instead of silently dropped');
assert.ok(sync.includes('document.body.classList.contains("home-mode") ? 750 : 3000'),
  'home mode polls for real rows faster than the steady-state interval');
assert.ok(home.includes('deps.scheduleEngineRefresh(60)'),
  'document-opened refresh starts within 60ms');
console.log('ENGINE_REFRESH_TIMING_TEST: PASS');
