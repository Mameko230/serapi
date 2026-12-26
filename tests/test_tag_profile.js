// Tag profile contract: two persisted layers (global custom + project),
// factory seed (mq:ch newline only), display-conditioned identity matching.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const context = { window: null, URL, JSON, Object, Array, String, Number, Boolean, Map, Set, RegExp };
context.window = context;
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'persistence-core.js'), 'utf8'),
  context, { filename: 'persistence-core.js' });
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'tag-profile.js'), 'utf8'),
  context, { filename: 'tag-profile.js' });
const T = context.SerapiTagProfile;
assert(T && typeof T.resolveProfile === 'function', 'tag profile module loads');
assert(typeof T.loadGlobalProfile === 'function' && typeof T.saveGlobalProfile === 'function',
  'global layer storage API exists');
assert(typeof T.pillRuleAction === 'function', 'pill click decision API exists');

function memoryStorage() {
  return {
    data: {},
    get length() { return Object.keys(this.data).length; },
    key(index) { return Object.keys(this.data)[index] || null; },
    getItem(key) { return this.data[key] === undefined ? null : this.data[key]; },
    setItem(key, value) { this.data[key] = String(value); },
    removeItem(key) { delete this.data[key]; },
  };
}

// 1) The global layer seeds exactly one factory rule: mq:ch newline. No family
//    fallback (mq:rxt 占位变量) ships anymore — unconfigured tags stay unknown
//    and render as-is (E278).
const mem = memoryStorage();
let global = T.loadGlobalProfile(mem);
assert.equal(global.rules.length, 1, 'factory seeds exactly one rule');
assert.equal(global.rules[0].id, 'builtin:newline:mq-ch');
assert.equal(global.rules[0].category, 'newline');
assert.equal(global.rules[0].source, 'global');
assert(mem.data[T.GLOBAL_PROFILE_KEY], 'seeding persists immediately');
const seedsOnly = T.resolveProfile(T.emptyProfile('proj'), global);
assert.equal(T.classifyToken({ name: 'mq:ch', display: 'br' }, seedsOnly).category, 'newline');
assert.equal(T.classifyToken({ t: 'newline' }, seedsOnly).category, 'newline');
assert.equal(T.classifyToken({ name: 'mq:rxt', display: '<br>' }, seedsOnly).category, 'unknown',
  'no family fallback: unconfigured rxt tag is unknown (renders as-is)');
assert.equal(T.classifyToken({ name: 'mq:unknown' }, seedsOnly).category, 'unknown');
// Seeding happens once; later loads return the persisted (user-modifiable) layer.
global.rules = global.rules.filter((rule) => rule.id !== 'builtin:newline:mq-ch');
assert.equal(T.saveGlobalProfile(mem, global), true);
const reloaded = T.loadGlobalProfile(mem);
assert.equal(reloaded.rules.length, 0, 'user deletion of the seed persists');
// Storage-less environments still get seeds.
assert.equal(T.loadGlobalProfile(null).rules.length, 1);

// 2) Two-layer resolution: project rules win; project `deleted` disables a
//    global rule; single-arg resolveProfile falls back to factory seeds.
const globalWithRxt = T.normalizeProfile({
  projectKey: T.GLOBAL_PROFILE_KEY,
  rules: [{ id: 'global:rxt', category: 'placeholder', pattern: 'mq:rxt', source: 'global',
    countForLimit: true, limits: { maxChars: 24, maxLines: 1 } }],
}, T.GLOBAL_PROFILE_KEY);
let resolved = T.resolveProfile(T.emptyProfile('p'), globalWithRxt);
const inherited = T.classifyToken({ name: 'mq:rxt', display: '${playerName}' }, resolved);
assert.equal(inherited.category, 'placeholder');
assert.equal(inherited.rule.id, 'global:rxt');
assert.equal(inherited.rule.source, 'global');
assert.equal(inherited.limits.maxChars, 24);

const projectOverride = T.normalizeProfile({
  projectKey: 'p',
  rules: [{ id: 'global:rxt', category: 'color', pattern: 'mq:rxt', color: '#123456' }],
}, 'p');
resolved = T.resolveProfile(projectOverride, globalWithRxt);
const overridden = T.classifyToken({ name: 'mq:rxt', display: '${playerName}' }, resolved);
assert.equal(overridden.category, 'color');
assert.equal(overridden.rule.source, 'project');
assert.equal(resolved.filter((rule) => rule.id === 'global:rxt').length, 1,
  'project override replaces the global rule exactly once');

const disabled = T.normalizeProfile({ projectKey: 'p', deleted: ['global:rxt'] }, 'p');
assert.equal(T.classifyToken({ name: 'mq:rxt' }, T.resolveProfile(disabled, globalWithRxt)).category,
  'unknown', 'project deleted list disables a global rule');
assert.equal(T.classifyToken({ name: 'mq:ch' }, T.resolveProfile(T.emptyProfile('p'))).category,
  'newline', 'single-arg resolveProfile keeps factory-seed fallback');

// 3) Display-conditioned identity: a rule with a `display` condition requires
//    name AND display to match; pattern-only rules keep legacy name-OR-display.
const displayProfile = T.resolveProfile(T.normalizeProfile({
  projectKey: 'p',
  rules: [{ id: 'project:br-color', category: 'color', pattern: 'mq:rxt', display: '<br>', color: '#e11d48' }],
}, 'p'));
assert.equal(T.classifyToken({ name: 'mq:rxt', display: '<br>' }, displayProfile).category, 'color');
assert.equal(T.classifyToken({ name: 'mq:rxt', display: 'other' }, displayProfile).category, 'unknown',
  'display mismatch does not hit the conditioned rule');
assert.equal(T.classifyToken({ name: 'mq:other', display: '<br>' }, displayProfile).category, 'unknown',
  'name mismatch does not hit the conditioned rule');
const familyProfile = T.resolveProfile(T.normalizeProfile({
  projectKey: 'p',
  rules: [{ id: 'project:family', category: 'placeholder', pattern: 'mq:rxt' }],
}, 'p'));
assert.equal(T.classifyToken({ name: 'mq:rxt', display: 'other' }, familyProfile).category, 'placeholder',
  'pattern-only rule keeps family-wide matching');

// 4) Newline rules may carry a display condition, but the name binding is
//    never dropped (ADR-0010): display text alone must not reclassify tags.
const newlineBr = T.resolveProfile(T.normalizeProfile({
  projectKey: 'p',
  rules: [{ id: 'project:br-nl', category: 'newline', pattern: 'mq:rxt', display: '<br>' }],
}, 'p'));
assert.equal(T.classifyToken({ name: 'mq:rxt', display: '<br>' }, newlineBr).category, 'newline');
assert.equal(T.classifyToken({ name: 'mq:rxt', display: 'other' }, newlineBr).category, 'unknown',
  'same family, different display: not a newline');
assert.equal(T.classifyToken({ name: 'mq:other', display: '<br>' }, newlineBr).category, 'unknown',
  'display-only never binds newline');
const displayOnlyNewline = T.resolveProfile(T.normalizeProfile({
  projectKey: 'p',
  rules: [{ id: 'project:bad', category: 'newline', pattern: '<br>' }],
}, 'p'));
assert.equal(T.classifyToken({ name: 'mq:rxt', display: '<br>' }, displayOnlyNewline).category, 'unknown',
  'a newline rule whose pattern only matches display text hits nothing');

// 5) Pill click decision: hit an existing rule -> edit it; no hit -> propose a
//    specific-identity new rule (name + display), never a family pattern.
const hit = T.pillRuleAction({ name: 'mq:rxt', display: 'other' }, familyProfile);
assert.equal(hit.mode, 'edit');
assert.equal(hit.rule.id, 'project:family');
const miss = T.pillRuleAction({ name: 'mq:rxt', display: '<br>' }, seedsOnly);
assert.equal(miss.mode, 'new');
assert.equal(miss.pattern, 'mq:rxt');
assert.equal(miss.display, '<br>', 'new rules bind the specific tag identity');
const newlineHit = T.pillRuleAction({ name: 'mq:ch', display: 'br' }, seedsOnly);
assert.equal(newlineHit.mode, 'edit', 'hitting the seed opens it for editing');

// 6) Project key comes from the engine URL and is server+project scoped.
assert.equal(T.projectKeyFromUrl('https://host/memoqweb/editor/projects/abc/docs/def'),
  'https://host|abc');
assert.equal(T.projectKeyFromUrl('not-a-url'), '');

// 7) Project profile storage is isolated per project.
const mem2 = memoryStorage();
const custom = T.normalizeProfile({
  projectKey: 'https://host|abc',
  rules: [{ id: 'project:item', category: 'item', pattern: 'item_*', label: '道具',
    icon: 'icons/item.svg', priority: 200 }],
}, 'https://host|abc');
assert.equal(T.saveProjectProfile(mem2, custom), true);
assert.equal(T.loadProjectProfile(mem2, 'https://host|abc').rules.length, 1);
assert.equal(T.loadProjectProfile(mem2, 'https://host|other').rules.length, 0);
assert.equal(T.removeProjectProfile(mem2, 'https://host|abc'), true);

// 8) Legacy migration into a profile (used for the one-time global migration).
const legacy = {
  newlineTags: ['mq:ch', 'mq:rxt'],
  colorTags: [{ pattern: 'mq:color', color: '#123456' }],
  boldTags: [{ pattern: 'mq:bold', close: 'mq:/bold' }],
};
assert.equal(T.legacyCustomCount(legacy), 3);
const migrated = T.resolveProfile(T.mergeLegacyRules(T.emptyProfile('p'), legacy));
assert.equal(T.classifyToken({ name: 'mq:rxt', display: '<br>' }, migrated).category, 'newline');
assert.equal(T.classifyToken({ name: 'mq:bold' }, migrated).category, 'bold');
assert.equal(T.classifyToken({ name: 'mq:bold' }, migrated).rule.close, 'mq:/bold');
const projected = T.tagRulesFromProfile(migrated);
assert(projected.newlineTags.some((rule) => rule.pattern === 'mq:rxt'));
assert(!projected.newlineTags.some((rule) => rule.pattern === 'br'),
  'display text is not silently installed as a pattern');
assert.equal(projected.boldTags[0].close, 'mq:/bold');
// Legacy rules merge into the global layer the same way.
const migratedGlobal = T.mergeLegacyRules(T.loadGlobalProfile(memoryStorage()), legacy);
assert.equal(T.classifyToken({ name: 'mq:rxt', display: '<br>' },
  T.resolveProfile(T.emptyProfile('p'), migratedGlobal)).category, 'newline');

// 9) Style-only changes keep the editor projection; newline changes rebuild lines.
const styled = T.resolveProfile(T.mergeLegacyRules(T.emptyProfile('p'), legacy));
const recolored = styled.map((rule) => rule.category === 'color'
  ? { ...rule, color: '#654321' } : rule);
assert.equal(T.structureSignature(styled), T.structureSignature(recolored));
const noCustomNewline = styled.filter((rule) => rule.category !== 'newline' || rule.pattern === 'mq:ch');
assert.notEqual(T.structureSignature(styled), T.structureSignature(noCustomNewline));

// 10) A later global rule must surface stale same-semantic project rules that
// would otherwise shadow it. Same-id overrides and explicit project deletions
// remain intentional and are not flagged.
const cstore = memoryStorage();
const cglobal = T.loadGlobalProfile(cstore);
const newGlobalRule = T.normalizeProfile({ projectKey: T.GLOBAL_PROFILE_KEY, rules: [
  { id: 'global:br-later', category: 'newline', pattern: 'mq:rxt', display: '<br>', source: 'global' },
] }, T.GLOBAL_PROFILE_KEY).rules[0];
cglobal.rules.push(newGlobalRule);
T.saveGlobalProfile(cstore, cglobal);
T.saveProjectProfile(cstore, T.normalizeProfile({ projectKey: 'https://host|p1', rules: [
  { id: 'project:br-old', category: 'newline', pattern: 'mq:rxt', display: '<br>', label: 'old' },
  { id: 'project:other', category: 'newline', pattern: 'mq:other' },
] }, 'https://host|p1'));
T.saveProjectProfile(cstore, T.normalizeProfile({ projectKey: 'https://host|p2', rules: [
  { id: 'global:br-later', category: 'newline', pattern: 'mq:rxt', display: '<br>' },
] }, 'https://host|p2'));
T.saveProjectProfile(cstore, T.normalizeProfile({ projectKey: 'https://host|p3', rules: [
  { id: 'project:br-old', category: 'newline', pattern: 'mq:rxt', display: '<br>' },
], deleted: ['global:br-later'] }, 'https://host|p3'));
let conflicts = T.findGlobalRuleConflicts(cstore, newGlobalRule);
assert.equal(conflicts.length, 1, 'only the unbound same-semantic project rule is a conflict');
assert.equal(conflicts[0].profileKey, T.projectProfileAlias('https://host|p1'),
  'conflict metadata reports the hashed project alias, never the real project key');
let beforeCleanup = T.loadProjectProfile(cstore, 'https://host|p1');
let hitBefore = T.classifyToken({ name: 'mq:rxt', display: '<br>' },
  T.resolveProfile(beforeCleanup, cglobal));
assert.equal(hitBefore.rule.source, 'project', 'old project rule still shadows global before cleanup');
assert.equal(T.removeGlobalRuleConflicts(cstore, newGlobalRule), 1);
assert.equal(T.findGlobalRuleConflicts(cstore, newGlobalRule).length, 0);
let afterCleanup = T.loadProjectProfile(cstore, 'https://host|p1');
assert.equal(afterCleanup.rules.length, 1, 'other project rule remains');
assert.equal(afterCleanup.rules[0].id, 'project:other');
assert.equal(T.classifyToken({ name: 'mq:rxt', display: '<br>' },
  T.resolveProfile(afterCleanup, cglobal)).rule.source, 'global',
  'global rule becomes effective after stale project rule cleanup');
assert.equal(T.loadProjectProfile(cstore, 'https://host|p2').rules.length, 1,
  'same-id project override is not removed');
assert.equal(T.loadProjectProfile(cstore, 'https://host|p3').rules.length, 1,
  'explicit project deletion blocks conflict discovery');

// ---------------------------------------------------------------------------
// UI owner behavior: refreshTagProfile re-projects/re-renders only the layers
// whose structure changed, source-pill clicks open the rule editor, and the
// quick-classify click is limited to source pills. The old contract pinned
// `openTagProfileFromPill`, `#codePane .source-text .tag-pill` and
// `refreshTagProfile` as source strings; this drives the real tag-profile-ui /
// tag-render modules against a fake DOM + project storage.
// ---------------------------------------------------------------------------
(async () => {
  const WS = path.join(__dirname, '..', 'electron', 'workspace');
  const storage = memoryStorage();
  // Skip the one-time legacy global migration: this scenario seeds the global
  // layer directly and the migration is unrelated to the UI wiring.
  storage.setItem('serapi:tagProfile:global:legacyMigrated', '1');

  function makeUiEl(initial) {
    const classes = new Set();
    return Object.assign({
      hidden: false, value: '', checked: false, textContent: '', innerHTML: '',
      dataset: {}, style: {},
      scrollIntoView() {},
      addEventListener() {},
      querySelectorAll: () => [],
      classList: {
        add: (name) => classes.add(name),
        remove: (name) => classes.delete(name),
        toggle: (name, on) => {
          const next = on === undefined ? !classes.has(name) : !!on;
          if (next) classes.add(name); else classes.delete(name);
        },
        contains: (name) => classes.has(name),
      },
    }, initial || {});
  }

  const elements = new Map();
  for (const id of [
    '#tagProfileOverlay', '#tagProfileEditor', '#tagProfileList', '#tagProfileProject',
    '#tagProfilePanelRules', '#tagProfilePanelQa', '#tagProfileTabRules', '#tagProfileTabQa',
    '#tagProfileStatus', '#tagProfileScopeRow', '#tagProfileLayerBadge',
    '#tagProfileCategory', '#tagProfilePattern', '#tagProfileDisplayPattern', '#tagProfileLabel',
    '#tagProfileIcon', '#tagProfileColor', '#tagProfileClosePattern', '#tagProfileMaxChars',
    '#tagProfileMaxLines', '#tagProfileCountForLimit', '#tagProfileQaExempt', '#tagProfileScopeProject',
  ]) {
    elements.set(id, makeUiEl());
  }
  elements.get('#tagProfileOverlay').hidden = true;
  elements.get('#tagProfileEditor').hidden = true;
  const tpfFields = ['pattern', 'display', 'label', 'color', 'close', 'icon', 'count', 'maxChars', 'maxLines', 'qa']
    .map((name) => makeUiEl({ dataset: { tpf: name } }));
  const docListeners = new Map();
  const document = {
    addEventListener(type, handler) {
      const list = docListeners.get(type) || [];
      list.push(handler);
      docListeners.set(type, list);
    },
    querySelector(selector) { return elements.get(selector) || null; },
    querySelectorAll(selector) {
      return selector === '#tagProfileEditor [data-tpf]' ? tpfFields : [];
    },
  };
  const esc = (value) => String(value);
  let engineUrl = 'https://example.test/memoqweb/editor/projects/p1/docs/d1';
  const uiContext = {
    console, URL, JSON, Object, Array, String, Number, Boolean, Map, Set, RegExp, Date, Math, Promise,
    localStorage: storage,
    document,
    setTimeout, clearTimeout,
  };
  uiContext.window = uiContext;
  vm.createContext(uiContext);
  for (const file of ['persistence-core.js', 'tag-core.js', 'tag-profile.js', 'tag-render.js', 'tag-profile-ui.js']) {
    vm.runInContext(fs.readFileSync(path.join(WS, file), 'utf8'), uiContext, { filename: file });
  }
  uiContext.canonicalTagToken = uiContext.window.SerapiTagCore.canonicalToken;
  uiContext.splitScriptRuns = (text) => [{ text: String(text), script: 'cjk' }];
  uiContext.fontScriptFallback = () => 'cjk';
  const tagRender = uiContext.window.SerapiTagRender.create({
    document,
    esc,
    state: {},
    uiConfig: { tag_display: 'long' },
    tagRuleFor: () => ({ kind: 'normal' }),
    tagDisplayValue: (token) => String(((token && token.display && token.display.text) || (token && token.display) || '')),
    isNewlineTag: () => false,
  });
  uiContext.tagRender = tagRender;
  uiContext.serapiHost = { info: async () => ({ engineUrl }) };

  const calls = [];
  const ui = uiContext.window.SerapiTagProfileUi.create({
    window: uiContext,
    document,
    state: { current: 0 },
    esc,
    appConfirm: async () => true,
    host: { info: async () => ({ engineUrl }) },
    loadSegmentDetail: async () => {},
    refreshTagRuleProjection: () => calls.push('projection'),
    renderEditor: () => calls.push('editor'),
    renderHits: () => calls.push('hits'),
    renderSegmentList: () => calls.push('list'),
    TagCore: uiContext.window.SerapiTagCore,
  });
  uiContext.tagProfileUi = ui;
  uiContext.segments = [{ key: 'k1', no: 1, src: 'A ${x}', srcLines: ['A ${x}'], tgt: '', tgtLines: [''] }];

  const P1 = 'https://example.test|p1';
  const P2 = 'https://example.test|p2';
  const saveProject = (key, rules) => {
    const profile = T.normalizeProfile({ projectKey: key, rules }, key);
    assert.strictEqual(T.saveProjectProfile(storage, profile), true);
  };
  saveProject(P1, [
    { id: 'project:rxt-color', category: 'color', pattern: 'mq:rxt', display: '${x}',
      color: '#e11d48', label: '变量' },
  ]);

  // 1) First refresh resolves the project layer and re-renders every consumer.
  calls.length = 0;
  await ui.refreshTagProfile(true);
  assert.strictEqual(ui.getTagProfileProjectKey(), P1, 'refresh derives the project key from the engine URL');
  assert.ok(ui.getTagProfileResolved().some((rule) => rule.id === 'project:rxt-color'),
    'refresh resolves the project profile into the active rule set');
  assert.deepStrictEqual(calls, ['list', 'editor', 'hits'],
    'a project/structure change re-renders the list, editor and hits');
  const classified = ui.tagRuleFor({ t: 'tag', name: 'mq:rxt', display: '${x}' });
  assert.strictEqual(classified.kind, 'color', 'the resolved project rule is what tagRuleFor classifies with');
  assert.strictEqual(classified.color, '#e11d48');

  // 2) Re-refreshing the same project without changes is a no-op.
  calls.length = 0;
  await ui.refreshTagProfile(false);
  assert.deepStrictEqual(calls, [], 'same project + same resolved profile does not repaint');

  // 3) Style-only change: keep the editor DOM, refresh the rule projection and hits.
  saveProject(P1, [
    { id: 'project:rxt-color', category: 'color', pattern: 'mq:rxt', display: '${x}',
      color: '#654321', label: '变量' },
  ]);
  calls.length = 0;
  await ui.refreshTagProfile(true);
  assert.deepStrictEqual(calls, ['projection', 'hits'],
    'a style-only rule change refreshes the pill projection and hits without re-rendering the editor');
  assert.strictEqual(ui.tagRuleFor({ t: 'tag', name: 'mq:rxt', display: '${x}' }).color, '#654321');

  // 4) Structure change (new newline rule): rebuild list/editor/hits.
  saveProject(P1, [
    { id: 'project:rxt-color', category: 'color', pattern: 'mq:rxt', display: '${x}',
      color: '#654321', label: '变量' },
    { id: 'project:br-newline', category: 'newline', pattern: 'br', display: '<br>' },
  ]);
  calls.length = 0;
  await ui.refreshTagProfile(true);
  assert.deepStrictEqual(calls, ['list', 'editor', 'hits'],
    'a newline/structure change re-renders the editor and segment list');
  assert.strictEqual(ui.tagRuleFor({ name: 'br', display: '<br>' }).kind, 'newline',
    'the new project newline rule takes effect after refresh');

  // 5) Project switch: load the other project's rules and rebuild everything.
  saveProject(P2, [
    { id: 'project:p2-color', category: 'color', pattern: 'mq:p2', color: '#222222' },
  ]);
  engineUrl = 'https://example.test/memoqweb/editor/projects/p2/docs/d2';
  calls.length = 0;
  await ui.refreshTagProfile(true);
  assert.strictEqual(ui.getTagProfileProjectKey(), P2, 'switching engine project updates the active project key');
  assert.ok(ui.getTagProfileResolved().some((rule) => rule.id === 'project:p2-color'));
  assert.ok(!ui.getTagProfileResolved().some((rule) => rule.id === 'project:rxt-color'),
    'the previous project rules no longer resolve in the new project');
  assert.deepStrictEqual(calls, ['list', 'editor', 'hits'],
    'a project switch rebuilds list/editor/hits');

  // Back to P1 for the click scenarios.
  engineUrl = 'https://example.test/memoqweb/editor/projects/p1/docs/d1';
  await ui.refreshTagProfile(true);
  assert.strictEqual(ui.getTagProfileProjectKey(), P1);

  const fireClick = (target) => {
    const event = {
      target,
      prevented: false,
      stopped: false,
      preventDefault() { this.prevented = true; },
      stopPropagation() { this.stopped = true; },
    };
    for (const handler of docListeners.get('click') || []) handler(event);
    return event;
  };
  // A pill's closest() only matches selectors that describe its real pane. This
  // makes a widened quick-classify selector (one that also accepts target
  // pills) observable: the target pill would then match and open the editor.
  const makePill = (kind, tagId) => {
    const pill = {
      dataset: { tagId },
      closest(selector) {
        const text = String(selector);
        if (!text.includes('.tag-pill')) return null;
        if (text.includes('.source-text') && kind !== 'source') return null;
        return pill;
      },
    };
    return pill;
  };

  // 6) Clicking a source pill with an existing rule opens the editor on that rule.
  const rxtToken = { t: 'tag', name: 'mq:rxt', display: '${x}' };
  const rxtTagId = tagRender.registerDomTagToken(rxtToken);
  assert.strictEqual(tagRender.domTagToken(rxtTagId).display, '${x}');
  elements.get('#tagProfileOverlay').hidden = true;
  elements.get('#tagProfileEditor').hidden = true;
  const existingClick = fireClick(makePill('source', rxtTagId));
  assert.strictEqual(existingClick.prevented, true, 'a source pill click is handled by the tag-profile owner');
  assert.strictEqual(existingClick.stopped, true, 'the source pill click does not bubble into other handlers');
  assert.strictEqual(elements.get('#tagProfileOverlay').hidden, false, 'the rule editor overlay opens');
  assert.strictEqual(elements.get('#tagProfileEditor').hidden, false, 'the rule form opens');
  assert.strictEqual(elements.get('#tagProfileCategory').value, 'color', 'the hit rule category is loaded');
  assert.strictEqual(elements.get('#tagProfilePattern').value, 'mq:rxt', 'the hit rule pattern is loaded');
  assert.strictEqual(elements.get('#tagProfileDisplayPattern').value, '${x}', 'the hit rule display condition is loaded');
  assert.strictEqual(elements.get('#tagProfileColor').value, '#654321', 'the hit rule color is loaded');
  assert.ok(elements.get('#tagProfileStatus').textContent.includes('命中项目规则'),
    'the status explains the editor is editing the hit project rule');
  assert.strictEqual(elements.get('#tagProfileScopeRow').hidden, true, 'existing rules hide the new-rule scope choice');
  assert.strictEqual(elements.get('#tagProfileLayerBadge').hidden, false);

  // 7) A source pill with no matching rule proposes a specific-identity new rule.
  const newToken = { t: 'tag', name: 'mq:newtag', display: '{X}' };
  const newTagId = tagRender.registerDomTagToken(newToken);
  elements.get('#tagProfileOverlay').hidden = true;
  elements.get('#tagProfileEditor').hidden = true;
  const newClick = fireClick(makePill('source', newTagId));
  assert.strictEqual(newClick.prevented, true);
  assert.strictEqual(elements.get('#tagProfileOverlay').hidden, false);
  assert.strictEqual(elements.get('#tagProfileCategory').value, 'variable', 'an unmatched pill opens a new variable rule');
  assert.strictEqual(elements.get('#tagProfilePattern').value, 'mq:newtag', 'the new rule binds the exact tag name');
  assert.strictEqual(elements.get('#tagProfileDisplayPattern').value, '{X}', 'the new rule binds the exact tag display');
  assert.strictEqual(elements.get('#tagProfileScopeRow').hidden, false, 'a new rule lets the user choose its scope');
  assert.strictEqual(elements.get('#tagProfileLayerBadge').hidden, true);
  assert.ok(elements.get('#tagProfileStatus').textContent.includes('未命中规则'));

  // 8) Quick-classify is limited to source pills: a target pill never opens it.
  elements.get('#tagProfileOverlay').hidden = true;
  elements.get('#tagProfileEditor').hidden = true;
  const targetClick = fireClick(makePill('target', rxtTagId));
  assert.strictEqual(targetClick.prevented, false, 'a target pill click is not intercepted');
  assert.strictEqual(targetClick.stopped, false, 'a target pill click is not swallowed');
  assert.strictEqual(elements.get('#tagProfileOverlay').hidden, true, 'a target pill click does not open the rule editor');
  assert.strictEqual(elements.get('#tagProfileEditor').hidden, true);
  const outsideClick = fireClick({ closest: () => null });
  assert.strictEqual(outsideClick.prevented, false, 'clicks outside a source pill are ignored');

  console.log('TAG_PROFILE_TEST: PASS');
})().catch((err) => { console.error(err); process.exitCode = 1; });
