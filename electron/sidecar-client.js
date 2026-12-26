// Newline-delimited JSON-RPC client for the Python sidecar.
const { spawn } = require('node:child_process');

// Keep the structured {code, params, detail} payload: the workspace maps codes to
// electron.error.<code>. A bare string stays readable as the Error message.
function sidecarFailure(message) {
  const payload = message && message.error !== undefined ? message.error : 'sidecar-error';
  const code = payload && typeof payload === 'object' ? (payload.code || payload.error) : payload;
  const err = new Error(String(code || 'sidecar-error'));
  err.sidecar = payload;
  return err;
}

class SidecarClient {
  constructor({ python, script, args, cwd, onLog }) {
    this.python = python;
    this.script = script || null;
    this.args = Array.isArray(args) ? args : null;
    this.cwd = cwd;
    this.onLog = onLog || (() => {});
    this.child = null;
    this.pending = new Map();
    this.nextId = 1;
    this.buffer = '';
  }

  start() {
    if (this.child) return;
    const argv = this.args ? this.args : ['-u', this.script];
    this.buffer = '';
    const child = spawn(this.python, argv, {
      cwd: this.cwd,
      windowsHide: true,
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    this.child = child;
    const failPending = (message) => {
      for (const entry of this.pending.values()) entry.reject(new Error(message));
      this.pending.clear();
    };
    if (child.stdout) {
      child.stdout.setEncoding('utf8');
      child.stdout.on('data', (chunk) => { if (this.child === child) this._onData(chunk); });
    }
    if (child.stderr) {
      child.stderr.setEncoding('utf8');
      child.stderr.on('data', (chunk) => this.onLog('[sidecar] ' + String(chunk).trim()));
    }
    // spawn failures (ENOENT/EACCES) and stream errors emit 'error' on the
    // child/streams. Without listeners Node throws an uncaught exception and
    // pending calls hang until timeout. Reject them at once and drop the dead
    // child so the next call can start again (a replaced child's late exit must
    // not reject calls belonging to its successor).
    child.on('error', (err) => {
      this.onLog('[sidecar] spawn failed: ' + String(err && err.message || err));
      if (this.child !== child) return;
      this.child = null;
      this.buffer = '';
      failPending('sidecar-spawn-failed');
    });
    child.on('exit', (code, signal) => {
      this.onLog(`[sidecar] exited code=${code} signal=${signal}`);
      if (this.child !== child) return;
      this.child = null;
      this.buffer = '';
      failPending('sidecar-exited');
    });
    for (const stream of [child.stdin, child.stdout, child.stderr]) {
      if (stream && typeof stream.on === 'function') {
        stream.on('error', (err) => this.onLog('[sidecar] stream error: ' + String(err && err.code || err)));
      }
    }
    this.onLog(`[sidecar] started ${this.python}`);
  }

  _onData(chunk) {
    this.buffer += chunk;
    let index;
    while ((index = this.buffer.indexOf('\n')) >= 0) {
      const line = this.buffer.slice(0, index).trim();
      this.buffer = this.buffer.slice(index + 1);
      if (!line) continue;
      let message;
      try { message = JSON.parse(line); } catch (err) {
        this.onLog('[sidecar] bad-json: ' + line.slice(0, 200));
        continue;
      }
      const entry = this.pending.get(message.id);
      if (!entry) continue;
      this.pending.delete(message.id);
      if (message.ok) entry.resolve(message.result);
      else entry.reject(sidecarFailure(message));
    }
  }

  call(method, params = {}, timeoutMs = 5000) {
    this.start();
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error('sidecar-timeout'));
      }, timeoutMs);
      this.pending.set(id, {
        resolve: (value) => { clearTimeout(timer); resolve(value); },
        reject: (err) => { clearTimeout(timer); reject(err); },
      });
      try {
        this.child.stdin.write(JSON.stringify({ id, method, params }) + '\n');
      } catch (err) {
        this.pending.delete(id);
        clearTimeout(timer);
        reject(err);
      }
    });
  }

  close() {
    if (!this.child) return;
    try { this.child.stdin.write(JSON.stringify({ id: 0, method: '_shutdown' }) + '\n'); } catch (_) {}
    try { this.child.kill(); } catch (_) {}
    this.child = null;
  }
}

module.exports = { SidecarClient };
