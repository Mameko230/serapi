// Project tag profile foundation contract: layered defaults + project overrides.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const context = { window: null, URL, JSON, Object, Array, String, Number, Boolean, Map, Set, RegExp };
context.window = context;
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'tag-profile.js'), 'utf8'),
  context, { filename: 'tag-profile.js' });
const T = context.SerapiTagProfile;
assert(T && typeof T.resolveProfile === 'function', 'tag profile module loads');

// 1) Built-in defaults are usable without a project profile.
const empty = T.emptyProfile('proj');
let resolved = T.resolveProfile(empty);
assert(resolved.length >= 2, 'built-in rules are present');
assert.equal(T.classifyToken({ name: 'mq:ch', display: 'br' }, resolved).category, 'newline');
assert.equal(T.classifyToken({ t: 'newline' }, resolved).category, 'newline');
assert.equal(T.classifyToken({ name: 'mq:rxt', display: '<br>' }, resolved).category, 'variable',
  'display=br is not a global newline rule');
let rxt = T.classifyToken({ name: 'mq:rxt', display: '${item}' }, resolved);
assert.equal(rxt.category, 'variable');
assert.equal(rxt.countForLimit, false);
assert.equal(rxt.qaExempt, true);
assert.equal(T.classifyToken({ name: 'mq:unknown' }, resolved).category, 'unknown');

// 2) Project key comes from the engine URL and is server+project scoped.
assert.equal(T.projectKeyFromUrl('https://host/memoqweb/editor/projects/abc/docs/def'),
  'https://host|abc');
assert.equal(T.projectKeyFromUrl('not-a-url'), '');

// 3) A project override replaces the built-in and carries limits/QA flags.
const profile = T.normalizeProfile({
  projectKey: 'https://host|abc',
  rules: [{
    id: 'builtin:variable:rxt', category: 'placeholder', pattern: 'mq:rxt',
    countForLimit: true, qaExempt: false, limits: { maxChars: 24, maxLines: 1 },
  }],
}, 'https://host|abc');
resolved = T.resolveProfile(profile);
const overridden = T.classifyToken({ name: 'mq:rxt', display: '${playerName}' }, resolved);
assert.equal(overridden.category, 'placeholder');
assert.equal(overridden.rule.id, 'builtin:variable:rxt');
assert.equal(overridden.countForLimit, true);
assert.equal(overridden.qaExempt, false);
assert.deepEqual(overridden.limits, { maxChars: 24, maxLines: 1 });
assert.equal(resolved.filter((rule) => rule.id === 'builtin:variable:rxt').length, 1,
  'replaced rule appears exactly once');

// 4) A custom project rule wins before built-ins and supports wildcards.
const custom = T.normalizeProfile({
  projectKey: 'https://host|abc',
  rules: [
    { id: 'project:item', category: 'item', pattern: 'item_*', label: '道具', icon: 'icons/item.svg', priority: 200 },
  ],
}, 'https://host|abc');
resolved = T.resolveProfile(custom);
const item = T.classifyToken({ name: 'item_potion' }, resolved);
assert.equal(item.category, 'item');
assert.equal(item.rule.icon, 'icons/item.svg');

// 5) Disabling/deleting a built-in returns it to unknown.
const disabled = T.normalizeProfile({ projectKey: 'p', deleted: ['builtin:variable:rxt'] }, 'p');
assert.equal(T.classifyToken({ name: 'mq:rxt' }, T.resolveProfile(disabled)).category, 'unknown');

// 6) Project profile storage is isolated per project.
const memory = {
  data: {},
  getItem(key) { return this.data[key] === undefined ? null : this.data[key]; },
  setItem(key, value) { this.data[key] = String(value); },
  removeItem(key) { delete this.data[key]; },
};
const saved = T.normalizeProfile({ rules: [custom.rules[0]] }, 'https://host|abc');
assert.equal(T.saveProjectProfile(memory, saved), true);
assert.equal(T.loadProjectProfile(memory, 'https://host|abc').rules.length, 1);
assert.equal(T.loadProjectProfile(memory, 'https://host|other').rules.length, 0);
assert.equal(T.removeProjectProfile(memory, 'https://host|abc'), true);

// 7) Project newline classification and explicit legacy migration.
const newlineProfile = T.emptyProfile('https://host|abc');
assert.equal(T.legacyCustomCount({ newlineTags: ['mq:ch', '\\n'] }), 0,
  'built-in empty-key newline needs no migration');
const legacy = {
  newlineTags: ['mq:ch', 'mq:rxt'],
  colorTags: [{ pattern: 'mq:color', color: '#123456' }],
  boldTags: [{ pattern: 'mq:bold', close: 'mq:/bold' }],
};
assert.equal(T.legacyCustomCount(legacy), 3);
const migrated = T.mergeLegacyRules(newlineProfile, legacy);
const migratedRules = T.resolveProfile(migrated);
assert.equal(T.classifyToken({ name: 'mq:rxt', display: '<br>' }, migratedRules).category, 'newline');
assert.equal(T.classifyToken({ name: 'mq:bold' }, migratedRules).category, 'bold');
assert.equal(T.classifyToken({ name: 'mq:bold' }, migratedRules).rule.close, 'mq:/bold');
assert.equal(T.loadProjectProfile(memory, 'https://host|other').rules.length, 0,
  'migration never leaks into another project');
const projected = T.tagRulesFromProfile(migratedRules);
assert(projected.newlineTags.some((rule) => rule.pattern === 'mq:rxt'));
assert(!projected.newlineTags.some((rule) => rule.pattern === 'br'),
  'display text is not silently installed as a project pattern');
assert.equal(projected.boldTags[0].close, 'mq:/bold');

// 8) Style-only changes keep the editor projection; newline changes rebuild lines.
const styled = T.resolveProfile(T.mergeLegacyRules(newlineProfile, legacy));
const recolored = styled.map((rule) => rule.category === 'color'
  ? { ...rule, color: '#654321' } : rule);
assert.equal(T.structureSignature(styled), T.structureSignature(recolored));
const noCustomNewline = styled.filter((rule) => rule.category !== 'newline' || rule.pattern === 'mq:ch');
assert.notEqual(T.structureSignature(styled), T.structureSignature(noCustomNewline));

// 9) Newline semantics bind to the native Tag name, never to display text
// (ADR-0010: display is presentational). Regression: a project newline rule
// keyed on display text '<br>' reclassified inline single-line Tags as
// newlines and removed every pill from the editor.
const displayNewline = T.resolveProfile(T.normalizeProfile({
  projectKey: 'https://host|abc',
  rules: [{ id: 'project:br-nl', category: 'newline', pattern: '<br>' }],
}, 'https://host|abc'));
assert.equal(T.classifyToken({ name: 'mq:rxt', display: '<br>' }, displayNewline).category,
  'variable', 'a newline rule never matches display text');
const nameNewline = T.resolveProfile(T.normalizeProfile({
  projectKey: 'https://host|abc',
  rules: [{ id: 'project:rxt-nl', category: 'newline', pattern: 'mq:rxt' }],
}, 'https://host|abc'));
assert.equal(T.classifyToken({ name: 'mq:rxt', display: '<br>' }, nameNewline).category,
  'newline', 'a project newline rule still binds by Tag name');
const displayHidden = T.resolveProfile(T.normalizeProfile({
  projectKey: 'https://host|abc',
  rules: [{ id: 'project:br-hidden', category: 'hidden', pattern: '<br>' }],
}, 'https://host|abc'));
assert.equal(T.classifyToken({ name: 'mq:rxt', display: '<br>' }, displayHidden).category,
  'hidden', 'visual categories keep display-text matching');

console.log('TAG_PROFILE_TEST: PASS');
