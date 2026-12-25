# -*- coding: utf-8 -*-
"""E289（P0-02 不假保存）：草稿指示诚实——切行冲刷/防抖落盘都更新指示，
基线未知拒存（E280）时不得显示「草稿已保存」。

行为守卫（`tests/test_autosave_manager.js` E289 段）已覆盖 saveNow 冲刷、
防抖落盘、拒存时指示文案「草稿未落盘（等待段详情）」以及成功时「草稿已保存」。

本文件下方 NODE_SCRIPT 直接执行 app.js 的真实 draftKey/saveDraft 源码：
- 非法入参（无段 / lines 非数组）不序列化、不写 localStorage，返回 false；
- serializeDraft 返回 null（服务端基线未知 E280）时不写盘，返回 false；
- 没有 draft key 时不写盘，返回 false；
- localStorage 写入抛异常 / 序列化抛异常时不外抛，返回 false；
- 只有真正写入 localStorage 时才返回 true（指示诚实显示依赖这个返回值）。
"""
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
WS = ROOT / "electron" / "workspace"

NODE_SCRIPT = r"""
const assert = require('assert');
const fs = require('fs');
const vm = require('vm');

const appSource = fs.readFileSync(process.argv[2], 'utf8');
const start = appSource.indexOf('function draftKey(seg) {');
const end = appSource.indexOf('const autosaveManager = window.SerapiAutosaveManager.create({', start);
assert.ok(start >= 0 && end > start, 'app.js exposes the real draftKey/saveDraft source');

const store = new Map();
let storageThrows = false;
const storeCalls = [];
const localStorage = {
  getItem: (key) => (store.has(key) ? store.get(key) : null),
  setItem: (key, value) => {
    storeCalls.push([key, String(value)]);
    if (storageThrows) throw new Error('synthetic quota error');
    store.set(key, String(value));
  },
};
const serializeCalls = [];
let serializeImpl = () => JSON.stringify({ synthetic: true });
const keyImpl = (seg, docUrl) => 'draft:' + seg.key + '@' + docUrl;
const context = {
  window: {}, console, JSON, Array, Object, String, Number, Math, Error,
  localStorage,
  currentDocumentUrl: 'https://example.test/projects/p/docs/d',
  PERF_ON: false, perfAdd: () => {}, performance: { now: () => 0 },
};
context.window = context;
context.window.SerapiPersistenceCore = {
  resolveDraftStorageKey: (seg, docUrl, storage) => {
    assert.strictEqual(storage, localStorage, 'draftKey passes the live localStorage');
    return keyImpl(seg, docUrl);
  },
  serializeDraft: (seg, lines, tokens) => {
    serializeCalls.push({ seg, lines, tokens });
    return serializeImpl(seg, lines, tokens);
  },
};
vm.createContext(context);
vm.runInContext(appSource.slice(start, end) + '\nwindow.contextSaveDraft = saveDraft;', context);
const saveDraft = context.window.contextSaveDraft;
const seg = { no: 1, key: 'k1', tgt: 'old' };
const lines = ['new line'];
const tokens = [{ t: 'text', v: 'new line' }];

// 1) Invalid input is rejected before any serialization or storage write.
serializeCalls.length = 0;
storeCalls.length = 0;
assert.strictEqual(saveDraft(null, lines, tokens), false, 'a missing segment reports failure');
assert.strictEqual(saveDraft(seg, 'not-an-array', tokens), false, 'non-array lines report failure');
assert.strictEqual(saveDraft(undefined, undefined, undefined), false, 'missing arguments report failure');
assert.strictEqual(serializeCalls.length, 0, 'invalid input never calls serializeDraft');
assert.strictEqual(storeCalls.length, 0, 'invalid input never touches localStorage');
assert.strictEqual(store.size, 0);

// 2) Unknown server baseline (serializeDraft → null) is refused, not reported saved.
serializeCalls.length = 0;
serializeImpl = () => null;
assert.strictEqual(saveDraft(seg, lines, tokens), false,
  'a draft without a trustworthy baseline must not claim it was stored');
assert.strictEqual(serializeCalls.length, 1, 'the baseline check still asks the persistence core');
assert.strictEqual(storeCalls.length, 0, 'a null payload writes nothing to localStorage');
assert.strictEqual(store.size, 0);

// 3) No storage key (e.g. unknown document) is refused even with a payload.
serializeImpl = () => JSON.stringify({ synthetic: true });
const originalKey = keyImpl;
context.window.SerapiPersistenceCore.resolveDraftStorageKey = () => '';
assert.strictEqual(saveDraft(seg, lines, tokens), false, 'a missing draft key reports failure');
assert.strictEqual(store.size, 0, 'a missing draft key writes nothing');
context.window.SerapiPersistenceCore.resolveDraftStorageKey = (s, docUrl) => originalKey(s, docUrl);

// 4) Successful store returns true and persists exactly the serialized payload.
serializeImpl = () => JSON.stringify({ saved: 'payload' });
storeCalls.length = 0;
assert.strictEqual(saveDraft(seg, lines, tokens), true, 'a real persisted draft reports true');
assert.strictEqual(storeCalls.length, 1, 'the payload is written once');
assert.strictEqual(storeCalls[0][0], 'draft:k1@https://example.test/projects/p/docs/d',
  'the document-scoped draft key is used');
assert.strictEqual(JSON.parse(storeCalls[0][1]).saved, 'payload', 'the serialized payload is stored');
assert.strictEqual(serializeCalls[serializeCalls.length - 1].seg, seg);
assert.strictEqual(serializeCalls[serializeCalls.length - 1].lines, lines);
assert.strictEqual(serializeCalls[serializeCalls.length - 1].tokens, tokens);

// 5) A localStorage failure is swallowed and reported as not stored.
storageThrows = true;
storeCalls.length = 0;
assert.strictEqual(saveDraft(seg, lines, tokens), false, 'a quota/write error reports failure');
assert.strictEqual(storeCalls.length, 1, 'the failed write was attempted once');
storageThrows = false;

// 6) A serialization failure is also swallowed and reported as not stored.
serializeImpl = () => { throw new Error('synthetic serialize failure'); };
storeCalls.length = 0;
assert.strictEqual(saveDraft(seg, lines, tokens), false, 'a serializeDraft exception reports failure');
assert.strictEqual(storeCalls.length, 0, 'a serialization failure writes nothing');
serializeImpl = () => JSON.stringify({ synthetic: true });

console.log('DRAFT_SAVE_RESULT_TEST: PASS');
"""


def node_exe():
    for key in ("SERAPI_NODE", "MEMODESK_NODE"):
        value = os.environ.get(key)
        if value and Path(value).exists():
            return value
    return shutil.which("node")


def run_draft_save_behavior():
    node = node_exe()
    if not node:
        sys.stderr.write("DRAFT_NOTE_HONESTY_TEST: node not found; cannot run the saveDraft harness\n")
        return 2
    with tempfile.TemporaryDirectory() as tmp:
        script = Path(tmp) / "draft_save_behavior.js"
        script.write_text(NODE_SCRIPT, encoding="utf-8")
        proc = subprocess.run(
            [node, str(script), str(WS / "app.js")],
            capture_output=True, text=True, encoding="utf-8", errors="replace",
            cwd=str(ROOT),
        )
    sys.stdout.write(proc.stdout)
    sys.stderr.write(proc.stderr)
    if proc.returncode != 0:
        return proc.returncode
    return 0 if "DRAFT_SAVE_RESULT_TEST: PASS" in proc.stdout else 1


def main():
    try:
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
        sys.stderr.reconfigure(encoding="utf-8", errors="replace")
    except Exception:
        pass
    code = run_draft_save_behavior()
    if code != 0:
        return code
    print("DRAFT_NOTE_HONESTY_TEST: PASS")
    return 0


if __name__ == "__main__":
    sys.exit(main())
