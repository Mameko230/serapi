// E288（P0-03 不丢译文）：整快照替换（applySnapshot）只保留 status，非活动行
// 的未保存编辑必须按 key 捕获并在替换后恢复到新段对象上，替换前尽力落盘草稿。
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const context = { window: {}, console, JSON, Object, Array, String, Number, Map };
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'local-edit-state.js'), 'utf8'), context);
const L = context.window.SerapiLocalEditState;
assert(L && typeof L.capture === 'function' && typeof L.restore === 'function', 'module exports capture/restore');

const savedDrafts = [];
const saveDraft = (seg, lines) => savedDrafts.push({ key: String(seg.key), lines: lines.slice() });

// 1) 脏行被捕获、干净行/虚拟行被跳过。E293：tgtRuns 为文本权威源，
// fixture 保持 runs/lines 一致（lines 由 runs 推导）。
const segs = [
  { key: '1', no: 1, tgt: 'server-1', tgtLines: ['server-1'], _dirty: false, _userEdited: false },
  { key: '2', no: 2, tgt: 'typed text', tgtLines: ['typed', 'text'],
    tgtRuns: [[{ t: 'text', v: 'typed' }], [{ t: 'text', v: 'text' }]],
    _dirty: true, _userEdited: true, _localEditSeq: 4, _serverTgt: 'server-2' },
  { key: '3', no: 3, _virtual: true, _dirty: true },
  { key: '4', no: 4, tgt: 'w', tgtLines: ['w'], tgtRuns: [[{ t: 'text', v: 'w' }]],
    _localWrittenTgt: 'w', _dirty: false, _userEdited: false },
];
const states = L.capture(segs, saveDraft);
assert.strictEqual(states.size, 2, '捕获脏行 + 写回权威行，跳过干净行与虚拟行');
assert.deepStrictEqual([...states.keys()], ['2', '4']);
assert.deepStrictEqual(savedDrafts.map(d => d.key), ['2', '4'], '捕获时尽力落盘草稿');
assert.deepStrictEqual(JSON.parse(JSON.stringify(savedDrafts[0].lines)), ['typed', 'text'], '落盘草稿行为 runs 推导文本');

// 2) 整快照替换（全新对象，模拟 applySnapshot 的 setSegments）后恢复
const replaced = [
  { key: '1', no: 1, tgt: 'server-1', tgtLines: ['server-1'], status: 'confirmed' },
  { key: '2', no: 2, tgt: 'server-2', tgtLines: ['server-2'], status: 'edited' },
  { key: '4', no: 4, tgt: 'w2', tgtLines: ['w2'], status: 'edited' },
];
const restored = L.restore(replaced, states);
assert.strictEqual(restored, 2, '按 key 恢复两个本地编辑行');
assert.strictEqual(replaced[1].tgt, 'typed text', '恢复未保存译文 model');
assert.deepStrictEqual(JSON.parse(JSON.stringify(replaced[1].tgtLines)), ['typed', 'text']);
assert.strictEqual(replaced[1]._dirty, true, '恢复 _dirty 保护标记');
assert.strictEqual(replaced[1]._userEdited, true, '恢复 _userEdited 保护标记');
assert.strictEqual(replaced[1]._localEditSeq, 4, '恢复 _localEditSeq');
assert.strictEqual(replaced[1]._serverTgt, 'server-2', '恢复草稿基线');
assert.strictEqual(replaced[1]._localWrittenTgt, undefined);
assert.strictEqual(replaced[0].status, 'confirmed', '未编辑行保持快照状态');
assert.strictEqual(replaced[0].tgt, 'server-1', '未编辑行不被触碰');

// 3) tgtLines 被防御性拷贝：捕获后改原段行不影响已捕获快照
segs[1].tgtLines.push('later-keystroke');
assert.deepStrictEqual(JSON.parse(JSON.stringify(states.get('2').tgtLines)), ['typed', 'text']);

// 4) 快照中不存在的行（窗口滑出/跨文档）静默跳过，不抛错
const gone = L.restore([{ key: '9' }], states);
assert.strictEqual(gone, 0);

// 5) 空输入
assert.strictEqual(L.restore([], null), 0);
assert.strictEqual(L.capture(null, saveDraft).size, 0);

// 6) E293 自愈：tgtLines 含旧版徽章污染而 runs 干净 → 捕获态以 runs 重建纯文本，
// 且文本与服务端基线一致时清除假脏标记（写回权威行除外）。
const polluted = [{ key: '5', no: 5, tgt: 'clean text·badge', tgtLines: ['clean text·badge'],
  tgtRuns: [[{ t: 'text', v: 'clean text' }]], _dirty: true, _userEdited: true, _serverTgt: 'clean text' }];
const healedStates = L.capture(polluted, saveDraft);
const healed5 = healedStates.get('5');
assert.strictEqual(healed5.tgt, 'clean text', '污染文本按 runs 重建');
assert.deepStrictEqual(JSON.parse(JSON.stringify(healed5.tgtLines)), ['clean text']);
assert.strictEqual(healed5._dirty, false, '等于基线时假脏标记被清除');
assert.strictEqual(healed5._userEdited, false);
const written = [{ key: '6', no: 6, tgt: 'w·badge', tgtLines: ['w·badge'],
  tgtRuns: [[{ t: 'text', v: 'w' }]], _dirty: true, _userEdited: true,
  _serverTgt: 'w', _localWrittenTgt: 'w' }];
const writtenStates = L.capture(written, saveDraft);
assert.strictEqual(writtenStates.get('6')._dirty, true, '写回权威期间不清保护标记');
assert.strictEqual(writtenStates.get('6')._localWrittenTgt, 'w');

console.log('TEST_LOCAL_EDIT_STATE: PASS');
