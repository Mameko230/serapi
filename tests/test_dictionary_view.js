const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'dictionary-view.js'), 'utf8');
const context = { window: {} };
vm.runInNewContext(source, context);
const { parseEntry, splitSourceLabel } = context.window.SerapiDictionaryView;
assert.equal(typeof parseEntry, 'function');
assert.equal(typeof splitSourceLabel, 'function');

const common = parseEntry('見る\n（みる）①【他动2】看，观看');
assert.equal(common.primary, '見る');
assert.equal(common.reading, 'みる');
assert.deepEqual(Array.from(common.pos), ['他动2']);
assert.deepEqual(Array.from(common.items), [{ num: '1', text: '看，观看', note: false }]);

const tomoshi = parseEntry([
  '見る / 観る / 視る / 覧る / みる',
  'みる',
  '【一段・他动・助动】',
  '1. 看；观看；观察',
  '2. 检查；审视；评估；判断',
  '3. 照看；照料；看护；留意',
  '4. 经历；遭遇；体验',
  '5. 尝试；试着；试一试',
  '6. 看出；发现；看到',
].join('\n'));
assert.equal(tomoshi.primary, '見る');
assert.deepEqual(Array.from(tomoshi.variants), ['観る', '視る', '覧る']);
assert.equal(tomoshi.reading, 'みる');
assert.deepEqual(Array.from(tomoshi.pos), ['一段', '他动', '助动']);
assert.equal(tomoshi.items.length, 6);
assert.equal(tomoshi.items[5].text, '看出；发现；看到');

const kakeru = parseEntry([
  '掛ける / 懸ける / かける',
  'かける',
  '【一段・他动・后缀】',
  '1. 挂起；悬挂；吊起；升起',
  '2. 覆盖；铺盖；罩住；铺在……上面',
  '… 还有 13 个义项',
].join('\n'));
assert.equal(kakeru.primary, '掛ける');
assert.deepEqual(Array.from(kakeru.variants), ['懸ける']);
assert.equal(kakeru.items.length, 3);
assert.equal(kakeru.items[2].note, true);
assert.equal(kakeru.items[2].num, '');

const personal = parseEntry('用語　【ようご】\n・术语\n・专业用语');
assert.equal(personal.primary, '用語');
assert.equal(personal.reading, 'ようご');
assert.equal(personal.items.length, 2);
assert.equal(personal.items[0].text, '术语');

const generic = parseEntry('Unknown headword\nline one\nline two');
assert.equal(generic.primary, 'Unknown headword');
assert.equal(generic.reading, '');
assert.equal(generic.items.length, 2);
assert.equal(generic.items[1].text, 'line two');

assert.deepEqual(splitSourceLabel('日中常用词库 · Unlicense'), { name: '日中常用词库', license: 'Unlicense' });
assert.deepEqual(splitSourceLabel('Tomoshi 日中词典 · CC BY-SA 4.0'), { name: 'Tomoshi 日中词典', license: 'CC BY-SA 4.0' });
assert.deepEqual(splitSourceLabel('个人库'), { name: '个人库', license: '' });
assert.deepEqual(splitSourceLabel('Custom · My License'), { name: 'Custom · My License', license: '' });
assert.deepEqual(splitSourceLabel(''), { name: '本地词典', license: '' });

console.log('DICTIONARY_VIEW_TEST: PASS');
