const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const allowJson = fs.readFileSync(path.join(__dirname, '..', 'engine-api-allowlist.json'), 'utf8');
const app = fs.readFileSync(path.join(root, 'workspace', 'app.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'workspace', 'index.html'), 'utf8');
const css = fs.readFileSync(path.join(root, 'workspace', 'styles.css'), 'utf8');
const tagProfile = fs.readFileSync(path.join(root, 'workspace', 'tag-profile.js'), 'utf8');
const hitsView = fs.readFileSync(path.join(root, 'workspace', 'hits-view.js'), 'utf8');
const hitsDetail = fs.readFileSync(path.join(root, 'workspace', 'hits-detail.js'), 'utf8');
const targetSel = fs.readFileSync(path.join(root, 'workspace', 'target-selection.js'), 'utf8'); const tagRender = fs.readFileSync(path.join(root, 'workspace', 'tag-render.js'), 'utf8'); const segListMod = fs.readFileSync(path.join(root, 'workspace', 'segment-list.js'), 'utf8'); const engineSyncMod = fs.readFileSync(path.join(root, 'workspace', 'engine-sync.js'), 'utf8'); const segSelectMod = fs.readFileSync(path.join(root, 'workspace', 'segment-select.js'), 'utf8'); const tagProfileUiMod = fs.readFileSync(path.join(root, 'workspace', 'tag-profile-ui.js'), 'utf8'); const editorRenderMod = fs.readFileSync(path.join(root, 'workspace', 'editor-render.js'), 'utf8'); const writeBackMod = fs.readFileSync(path.join(root, 'workspace', 'write-back.js'), 'utf8'); const filterGlueMod = fs.readFileSync(path.join(root, 'workspace', 'filter-glue.js'), 'utf8'); const bootGlueMod = fs.readFileSync(path.join(root, 'workspace', 'boot-glue.js'), 'utf8');
const qaView = fs.readFileSync(path.join(root, 'workspace', 'qa-view.js'), 'utf8');
const similarView = fs.readFileSync(path.join(root, 'workspace', 'similar-view.js'), 'utf8');
const hitInsert = fs.readFileSync(path.join(root, 'workspace', 'hit-insert.js'), 'utf8');
const editorActions = fs.readFileSync(path.join(root, 'workspace', 'editor-actions.js'), 'utf8');
const onboardingTour = fs.readFileSync(path.join(root, 'workspace', 'onboarding-tour.js'), 'utf8');
const updateCenter = fs.readFileSync(path.join(root, 'workspace', 'update-center.js'), 'utf8');
const assetsPanel = fs.readFileSync(path.join(root, 'workspace', 'assets-panel.js'), 'utf8');
const fontSettings = fs.readFileSync(path.join(root, 'workspace', 'font-settings.js'), 'utf8');
const windowBackground = fs.readFileSync(path.join(root, 'workspace', 'window-background.js'), 'utf8'); const jumpDialog = fs.readFileSync(path.join(root, 'workspace', 'jump-dialog.js'), 'utf8'); const settingsActions = fs.readFileSync(path.join(root, 'workspace', 'settings-actions.js'), 'utf8'); const concordanceView = fs.readFileSync(path.join(root, 'workspace', 'concordance-view.js'), 'utf8'); const punctuationCore = fs.readFileSync(path.join(root, 'workspace', 'punctuation-core.js'), 'utf8'); const punctuationView = fs.readFileSync(path.join(root, 'workspace', 'punctuation-view.js'), 'utf8'); const taskPicker = fs.readFileSync(path.join(root, 'workspace', 'task-picker.js'), 'utf8'); const documentSwitch = fs.readFileSync(path.join(root, 'workspace', 'document-switch.js'), 'utf8'); const engineEvents = fs.readFileSync(path.join(root, 'workspace', 'engine-events.js'), 'utf8'); const uiConfigJs = fs.readFileSync(path.join(root, 'workspace', 'ui-config.js'), 'utf8'); const hitMenu = fs.readFileSync(path.join(root, 'workspace', 'hit-menu.js'), 'utf8'); const rowSwitchOrchestrator = fs.readFileSync(path.join(root, 'workspace', 'row-switch-orchestrator.js'), 'utf8'); const statusAuthority = fs.readFileSync(path.join(root, 'workspace', 'status-authority.js'), 'utf8');
const tabstripHtml = fs.readFileSync(path.join(root, 'tabstrip', 'index.html'), 'utf8');
const allow = JSON.parse(fs.readFileSync(path.join(root, 'engine-api-allowlist.json'), 'utf8'));
const autoreplace = fs.readFileSync(path.join(root, 'workspace', 'autoreplace.js'), 'utf8');
const termsAdd = fs.readFileSync(path.join(root, '..', 'bridge', 'terms_add.js'), 'utf8');
const sidecar = fs.readFileSync(path.join(root, 'sidecar.py'), 'utf8');
const bridge = fs.readFileSync(path.join(root, '..', 'bridge', 'bridge.js'), 'utf8');
const main = fs.readFileSync(path.join(root, 'main.js'), 'utf8');
const preload = fs.readFileSync(path.join(root, 'preload.js'), 'utf8');

// Static wiring (B): hit/concordance/draft/F9/tag-pill entry points exist; behavior is
// covered by tests/test_hit_insert.js, tests/test_concordance_view.js,
// tests/test_editor_actions.js and tests/test_f9_insert.js.
assert.ok(app.includes('function insertHit('), 'hit insertion wired');
assert.ok(app.includes('function openConcordance('), 'concordance overlay wired');
assert.ok(app.includes('function restoreDraft('), 'local draft restore wired');
assert.ok(app.includes('function insertNextTag('), 'F9 tag insert wired');
assert.ok(app.includes('function renderTagPill('), 'tag capsule rendering wired');
// Static wiring (B): F3-B pair render markers and helpers are wired; pair/DOM behavior
// is covered by tests/test_tag_projection.js and the f3PairInfo VM block below.
assert.ok(app.includes('function f3PairInfo(') && app.includes('function f3PairInfoFromRuns(')
  && hitsDetail.includes('hitSourcePreview(h)') && css.includes('.tag-pill.f3-tag')
  && css.includes('.tag-pill.f3-tag.is-pair-active'),
  'F3-B tag rendering and pair-highlight wiring exist');
{
  const vm = require('node:vm');
  const start = tagRender.indexOf('function f3TagLabel(');
  const end = tagRender.indexOf('function renderTagPill(');
  assert.ok(start >= 0 && end > start, 'F3-B pairing helpers are present');
  const scope = {};
  const open = { t: 'tag', name: 'size', display: { text: '[size 14]' }, tagKind: 'open' };
  const close = { t: 'tag', name: 'size', display: { text: '[/size]' }, tagKind: 'close' };
  const solo = { t: 'tag', name: 'hours', display: { text: '{hours}' } };
  vm.runInNewContext(tagRender.slice(start, end), scope);
  const info = scope.f3PairInfo([open, solo, close], 'x');
  assert.strictEqual(info.get(open).id, info.get(close).id,
    'F3-B open/close tags share one pair id');
  assert.strictEqual(info.get(close).close, true, 'F3-B close tags keep close semantics');
  assert.notStrictEqual(info.get(solo).id, info.get(open).id,
    'F3-B standalone tags do not steal a pair');
}
// Static policy negative (B): legacy exact-concordance state is gone and Ctrl+K always
// opens the full overlay; behavior covered by tests/test_concordance_view.js.
assert.ok(!html.includes('concordanceExact') && !app.includes('concordanceState.exact')
  && editorActions.includes('deps.openConcordance("")'),
  'legacy exact-concordance state is removed; Ctrl+K opens the full overlay');
// Behavior: tests/test_hit_insert.js, tests/test_concordance_view.js and
// tests/test_editor_insert.js cover shared token insertion; keep minimal wiring.
assert.ok(app.includes('function selectedTokensFromRoot')
  && app.includes('function mapFragmentTokensToSource')
  && app.includes('function insertTokenFragmentAtTarget')
  && hitInsert.includes('insertTokenFragmentAtTarget(')
  && concordanceView.includes('insertTokenFragmentAtTarget('),
  'TM/concordance fragment insertion shares the token path');
// Static markup anchor (B): QA scope/native batch-QA entry; click behavior is covered by
// tests/test_settings_actions.js (asset import rejection: tests/test_assets_panel.js).
assert.ok(html.includes('qa-scope') && html.includes('qaOpenMemoq'),
  'QA panel exposes current-segment scope and native batch QA entry markup');
// Stable visual selector (B/C): mapped F3 tags collapse; DOM marker behavior is covered
// by tests/test_tag_projection.js, newline-tag recognition by tests/test_tag_profile.js.
assert.ok(css.includes('.tag-pill.f3-tag.f3-mapped'), 'mapped style tags collapse visually');
// Behavior: the codeRows VM block below proves run-projected row counts (stale text
// lines never create phantom rows); tests/test_jump_dialog.js and
// tests/test_segment_memory.js cover row-total expansion before a jump.
{
  const vm = require('node:vm');
  const start = editorRenderMod.indexOf('function codeRows(');
  const end = editorRenderMod.indexOf('function renderVirtualEditor(', start);
  assert.ok(start >= 0 && end > start, 'codeRows is available for row-count test');
  const scope = {
    state: { currentLine: 0 },
    runsFor: (seg, side) => side === 'src' ? seg.srcRuns : seg.tgtRuns,
    sourceTokensFromRuns: () => [],
    tagWritePlan: { locateSourceRuns: (lines) => lines },
    f3PairInfoFromRuns: () => ({ get: () => null }),
    renderRuns: () => '',
  };
  const codeRows = vm.runInNewContext(editorRenderMod.slice(start, end) + '\ncodeRows', scope);
  const out = codeRows({
    key: 'synthetic',
    no: 1,
    srcLines: ['stale-1', 'stale-2', 'stale-3'],
    tgtLines: ['stale-1', 'stale-2', 'stale-3'],
    srcRuns: [[{ t: 'text', v: 'a' }], [{ t: 'text', v: 'b' }]],
    tgtRuns: [[{ t: 'text', v: 'a' }], [{ t: 'text', v: 'b' }]],
  });
  assert.strictEqual((out.match(/class="code-row/g) || []).length, 2,
    'stale text lines must not create phantom rows for arrow navigation');
}
// Behavior: this VM block executes write-back's real missingTagAttrs/writeFailureText;
// tests/test_write_flow_guards.js drives hydrateTargetTagTokens -> tagWritePlan.write ->
// verifySymbols (source occurrence binding, readback order, swapped/repeated rejection,
// allowMissingNativeIds only direct, malformed Tag zero-PUT).
{
  const vm = require('node:vm');
  const start = writeBackMod.indexOf('function missingTagAttrs(');
  const end = writeBackMod.indexOf('async function saveCurrentSegment(');
  assert.ok(start >= 0 && end > start, 'write preflight helpers are present');
  const scope = {};
  vm.runInNewContext(writeBackMod.slice(start, end), scope);
  assert.ok(scope.missingTagAttrs([{ t: 'text', v: 'ok' }, { t: 'tag', name: 'mq:rxt' }]),
    'missing tag attrs are detected before write');
  assert.strictEqual(scope.missingTagAttrs([{ t: 'tag', attrs: { name: 'mq:rxt' },
    nativeRef: { sourceIndex: 0, symbol: { type: 2, name: 'mq:rxt', output: '1' } } }]), null,
    'a tag with complete nativeRef passes preflight');
  assert.strictEqual(scope.missingTagAttrs([{ t: 'tag', attrs: { name: 'mq:rxt' },
    nativeRef: { sourceIndex: 0, symbol: { type: 2, name: 'mq:rxt' } } }]), null,
    'a Tag bound to a source occurrence passes preflight even before output/NumID load');
  assert.ok(scope.missingTagAttrs([{ t: 'tag', attrs: { name: 'mq:rxt' },
    nativeRef: { sourceIndex: 0 } }]),
    'a nativeRef without symbol cannot form a server Tag structure');
  assert.ok(scope.missingTagAttrs([{ t: 'tag', attrs: { name: 'mq:rxt' },
    nativeError: 'ambiguous occurrence' }]), 'ambiguous native occurrence is rejected before write');
  assert.strictEqual(scope.missingTagAttrs([{ t: 'tag', name: 'custom:z',
    attrs: { name: 'custom:z', type: 'inline-self-closed', attributes: [] } }]), null, 'foreign Tag passes preflight');
  assert.match(scope.writeFailureText({ err: 'tag 缺少 attrs，无法重建' }),
    /缺少可写回的元数据/);
  assert.match(scope.writeFailureText({ err: 'HTTP 500' }), /HTTP 500/);
}
// Static wiring (B): preview context request/render hooks exist; content exclusion, latest
// row map and first-preview behavior are covered by tests/test_preview_context.js.
assert.ok(app.includes('previewContextReq') && app.includes('function applyPreviewContext')
  && app.includes('function renderPreviewTextLines'),
  'preview table metadata is wired into the compact segment info');
// Static wiring (B): segment-list tag cell renderer and tag-preserving write entry exist;
// projection is covered by tests/test_tag_projection.js, write path by tests/test_write_flow_guards.js.
assert.ok(app.includes('function segTagsHtml('), 'segment list tag values wired');
assert.ok(app.includes('function buildTargetTokensFromDom('), 'tag-preserving write path wired');
// Static policy/wiring (B): confirm status authority and native autosave watchdog; behavior
// covered by tests/test_status_authority.js and tests/test_engine_events.js.
assert.ok(app.includes('statusAuthority') && statusAuthority.includes('canProject'), 'confirm status guard present');
assert.ok(app.includes('function armConfirmWatchdog'), 'native autosave confirm watchdog armed');
// Static wiring (B): high-precision sentence patterns feed similar candidates; behavior
// covered by tests/test_similar_patterns.js and tests/test_similar_view.js.
assert.ok(similarView.includes('window.SerapiPatterns'), 'high precision sentence patterns wired');
// Static allowlist policy (B): full-document scan / adjacent prefetch stay allowlisted; effects
// covered by tests/test_rows_scan.js, tests/test_filter_runtime.js, tests/test_new_editor_hits.js.
assert.ok(allow.methods.includes('scanRows'), 'full-document scan API is allowlisted');
assert.ok(allow.methods.includes('prefetchHits'), 'adjacent TM/TB prefetch API is allowlisted');
// Behavior: tests/test_segment_detail.js drives real engine-sync scheduleVirtualScroll and
// virtual-block loads: background loads keep the focus row and never re-render the live
// editor. Virtual-scroll/prefetch/similar entry wiring stays static (B).
assert.ok(app.includes('function scheduleVirtualScroll'), 'virtual scroll scheduling stays wired');
assert.ok(app.includes('function scheduleHitsPrefetch'), 'TM/TB prefetch is scheduled after detail loads');
assert.ok(app.includes('scanFullDocumentForSimilar'), 'similar page can run a full-document scan');
assert.ok(html.includes('similarScan'), 'similar page has an explicit full-scan control');
assert.ok(app.includes('function initSimilarOverlay'), 'similar drawer wired');
// Static markup anchor (B): compact preview-line slot; role/context field exclusion is
// covered as behavior by tests/test_preview_context.js (not pinned as markup negatives).
assert.ok(html.includes('id="infoPreviewLines"'), 'preview line slot is wired into segment info');
// Static markup anchors (B): similar drawer + drag/resize handles; behavior (drag, clamp,
// persistence, wide toggle, zero focus()) covered by tests/test_filter_runtime.js.
assert.ok(html.includes('id="similarToggle"') && html.includes('id="similarOverlay"'), 'similar drawer markup present');
assert.ok(html.includes('id="similarDrag"') && html.includes('id="similarResize"')
  && html.includes('similar-body'),
  'similar panel exposes its drag/resize handles and body markup');
// Static wiring (B): text-contrast control and body-class presets; normalization/persistence
// behavior covered by tests/test_ui_config.js.
assert.ok(html.includes('id="textTone"') && app.includes('text_tone'), 'text contrast setting is wired');
assert.ok(uiConfigJs.includes('text-tone-strong') && uiConfigJs.includes('text-tone-high'), 'text contrast presets apply body classes');
// Static markup anchors (B): rail reference/QA tabs; default-tab and switch behavior is
// covered by tests/test_chrome_layout.js.
assert.ok(html.includes('data-rail-tab="reference"') && html.includes('id="railTabReference"')
  && html.includes('id="railTabQa"'),
  'right rail exposes reference and QA tab anchors');
// Stable visual structure (B/C): reading-layer markup + scrim tokens exist; luma sampling,
// stale-image guard and scrim variables are behavior-covered by tests/test_window_background.js;
// the CSS layering itself has no cheap Node runtime check (visual SMOKE).
assert.ok(html.includes('rail-reading-layer') && css.includes('--glass-scrim-top')
  && css.includes('body.has-window-bg:not(.bg-edge-only) .rail-reading-layer'),
  'glass readability markup and scrim tokens exist');
assert.ok(css.includes('.segments::before') && css.includes('.editor::before')
  && css.includes('--editor-scrim-top'),
  'left segments and editor each get a reading-layer scrim token');
assert.match(css, /\.segments > \.filters[^{]*\{[^}]*z-index:\s*1/,
  'filter controls stay in the reading-layer stacking context');
// Static markup/anchor (B): sliders must expose min=0; clamping and glass-low-alpha boundary
// behavior is covered by tests/test_window_background.js.
assert.ok(html.includes('id="bgPanelOpacity" type="range" min="0"')
  && html.includes('id="bgEditorOpacity" type="range" min="0"'),
  'panel and editor opacity sliders can be lowered to 0%');
// Static wiring (B): native row-action status result handling, Ctrl+D lookup and overlay
// markup anchors; effects covered by tests/test_engine_events.js, tests/test_reject_transaction.js,
// tests/test_concordance_view.js and tests/test_hit_menu.js.
assert.ok(writeBackMod.includes('row-action-result'), 'native row status events handled');
assert.ok(app.includes('function lookupCurrentWord('), 'Ctrl+D lookup wired');
assert.ok(html.includes('id="concordanceOverlay"'), 'concordance overlay markup present');
assert.ok(html.includes('id="helpOverlay"'), 'shortcut help overlay markup present');
// Static allowlist policy (B): concordance and find/replace engine APIs are allowlisted;
// concordance effects covered by tests/test_concordance_view.js.
assert.ok(allow.methods.includes('concordanceReq'), 'concordance engine API allowed');
assert.ok(allow.methods.includes('openFindReplace'), 'find/replace engine API allowed');
// Static wiring (B): Japanese variable replacement helper and AR enhanced hit path; behavior
// covered by tests/test_autoreplace_workspace.js and tests/test_hits_select_start.js.
assert.match(autoreplace, /buildCandidate/, 'Japanese variable replacement helper present');
assert.match(app, /buildAutoreplaceHit/, 'AR enhanced hit wired');
// Static allowlist policy (B): native filter / term / TB-detail engine APIs stay allowlisted;
// effects covered by tests/test_filter_runtime.js, tests/test_filter_native.js,
// tests/test_term_editor.js, tests/test_new_term_edit.js and tests/test_hits_detail.js.
assert.ok(allow.methods.includes('filterReq'), 'native filter API allowed');
assert.ok(allow.methods.includes('filterState'), 'read-only native filter state API allowed');
assert.ok(allow.methods.includes('clearFilterReq'), 'native filter clear API allowed');
assert.ok(allow.methods.includes('termEntryReq'), 'term entry edit API allowed');
assert.ok(allow.methods.includes('termDetailReq'), 'TB detail API allowed');
// Static wiring (B): TB detail goes through the allowlisted termDetailReq path; behavior
// covered by tests/test_hits_detail.js and tests/test_new_term_edit.js.
assert.ok(app.includes('termDetailReq') || hitsDetail.includes('termDetailReq'), 'TB detail uses termDetailReq');
// Static markup/entry wiring (B): TB context menu, target caret, TB settings, QA rule editor
// and term highlight entry; behavior covered by tests/test_hit_menu.js, tests/test_target_caret.js,
// tests/test_settings_actions.js and tests/test_term_highlight.js.
assert.ok(html.includes('id="hitMenu"'), 'TB right-click menu present');
assert.ok(app.includes('moveTargetCaret'), 'arrow keys navigate target lines');
assert.ok(settingsActions.includes('tbShowLanguages'), 'TB detail display settings present');
assert.ok(settingsActions.includes('qaRulesEdit'), 'QA rules open in a dedicated editor window');
assert.ok(app.includes('termHighlightTerms'), 'TB terms highlight source and target');
// Static wiring (B): TM source diff, term delete API and in-app confirmation path; behavior
// covered by tests/test_hits_detail.js, tests/test_hit_menu.js and tests/test_target_edit.js.
assert.ok(hitsDetail.includes('tmDiffHtml'), 'TM detail shows source diff');
assert.ok(hitMenu.includes('termDeleteReq'), 'term delete API is wired');
assert.ok(app.includes('appConfirm'), 'destructive actions use in-app confirmation');
// Static markup/policy (B): settings rows anchor, native row activation and cache-bypass
// refresh allowlist; effects covered by tests/test_settings_actions.js,
// tests/test_filter_runtime.js and tests/test_status_authority.js.
assert.ok(html.includes('data-setting'), 'more menu items point at settings rows');
assert.ok(allow.methods.includes('activateRow'), 'hits activate the memoQ row first');
assert.ok(allow.methods.includes('refreshRowCacheByRow'), 'status refresh can bypass row cache');
// Static markup anchor (B): full-document filter status slot; filter behavior covered by
// tests/test_filter_runtime.js and tests/test_status_filter.js.
assert.ok(html.includes('filterInfo'), 'filter bar has a full-document filter status slot');

// Static accessibility markup (B): filter buttons keep pressed state + group role; the
// category list/mapping/fallback behavior is covered by tests/test_status_filter.js and
// tests/test_filter_runtime.js (no label/copy pins here).
const filtersStart = html.indexOf('<div class="filters" id="filters"');
const filtersEnd = filtersStart >= 0 ? html.indexOf('</div>', filtersStart) : -1;
const filtersHtml = filtersStart >= 0 && filtersEnd > filtersStart
  ? html.slice(filtersStart, filtersEnd) : '';
assert.ok(filtersHtml.includes('aria-pressed') && filtersHtml.includes('role="group"'),
  'category buttons keep accessible pressed state');
// Static wiring (B): workspace tracks/clears the native engine filter; behavior (categories
// -> native filterSet, filterState polling, late/clear-superseded results, confirm/reject
// pruning, fallback path) is covered by tests/test_status_filter.js,
// tests/test_filter_native.js and tests/test_filter_runtime.js.
assert.ok(app.includes('clearNativeStatusFilter') && app.includes('filterNativeStatusActive'),
  'workspace tracks and clears the engine native filter state');
// Static wiring (B): fallback full-document status scan exists for native-unavailable/failed
// cases only; normal first request + fallback order (filterReq -> clearFilterReq -> rowStatuses)
// are covered by tests/test_filter_runtime.js.
assert.ok(app.includes('function loadFullStatusIndex') && app.includes('rowStatuses')
  && app.includes('FILTER_STATUS_CHUNK'),
  'fallback status scan still exists for native-unavailable cases');
// Static ownership/policy (B): workspace status filter state replaces the old local category
// filter; single debounced driver, row numbers, clear/restore and loading state are covered
// by tests/test_filter_runtime.js and tests/test_rows_scan.js.
assert.ok(filterGlueMod.includes('state.statusFilter') && !app.includes('state.filter === "attention"'),
  'workspace status filter state replaces the old local category filter');
// Static policy negative (B): old startRows/reload filter strategy is gone; full-document
// hits drive the list (behavior covered by tests/test_filter_runtime.js).
assert.ok(!app.includes('loadAllFilteredRows') && !app.includes('scheduleNativeFilter')
  && !app.includes('waitNativeFilterState'),
  'old startRows/reload filter strategy is gone; full-document hits drive the list');
assert.ok(!app.includes('function syncNativeFilterInfo'),
  'filter info reports the full-document result, not the native grid count');
// Static wiring (B): in-app update overlay (no window.confirm), deferred reminders and
// download/skip controls; pipeline/behavior is covered by electron/tests/host-contract.js and
// tests/test_update_overlay.js.
assert.ok(updateCenter.includes('function openUpdateOverlay'), 'update results use an in-app overlay');
assert.ok(!app.includes('window.confirm'), 'update flow no longer uses native confirm');
assert.ok(updateCenter.includes('function updateDeferUntil'), 'update reminders can be deferred for a day');
assert.ok(html.includes('updateOverlay') && html.includes('updateDownload'), 'update overlay has download/skip controls');
// Static registration/markup (B): tag profile script loader, background/theme/palette/filter/
// jump controls and their module hooks; UI config behavior is covered by tests/test_ui_config.js,
// tests/test_window_background.js, tests/test_filter_query.js and tests/test_jump_dialog.js.
assert.ok(html.includes('tag-profile.js'), 'project tag profile module is loaded');
assert.ok(html.includes('bgIntensity') && html.includes('bgEdgeOnly') && html.includes('bgPanelOpacity'), 'background intensity/blur/dim/panel/scope controls are exposed');
assert.ok(html.includes('data-outer="paper"') && html.includes('data-outer="mist"') && html.includes('data-outer="graphite"'), 'paired outer themes are exposed');
assert.ok(html.includes('data-editor="follow"'), 'editor theme can follow the outer theme');
assert.ok(html.includes('id="tagPalette"') && html.includes('value="jade"'), 'Tag palette selector is exposed');
assert.ok(html.includes('workspace-backdrop') && css.includes('.workspace-backdrop'),
  'the engine UI has a dedicated background layer and style hook');
assert.ok(tagProfile.includes('resolveProfile'), 'tag profile remains available');
// Static wiring (B): stacked filter UI + pure matcher (tests/test_filter_query.js,
// tests/test_filter_runtime.js) and the Ctrl+G jump popover (tests/test_jump_dialog.js).
assert.ok(html.includes('filter-query.js') && html.includes('filterConditionList'), 'stacked filter UI and pure matcher are wired');
assert.ok(html.includes('jumpPopover') && html.includes('jumpInput') && html.includes('jumpBtn'), 'Ctrl+G uses an in-app jump popover and visible entry');
assert.ok(jumpDialog.includes('jumpToRows'), 'long-document jump uses the atomic jumpToRows API');
// Static allowlist policy (B): atomic jumpToRows must stay allowlisted; explicit-jump vs
// selection behavior is covered by tests/test_jump_dialog.js and tests/test_segment_detail.js.
assert.ok(allow.methods.includes('jumpToRows'), 'jumpToRows API is allowlisted');
// Static ownership (B): row selection/request lifecycle owner + its script/navigation wiring;
// row-identity guards are covered by tests/test_segment_detail.js and
// tests/test_row_switch_orchestrator.js.
assert.ok(rowSwitchOrchestrator.includes('function beginRequest') && rowSwitchOrchestrator.includes('function invalidate')
  && html.includes('row-switch-orchestrator.js') && segSelectMod.includes('rowSwitch.begin(getSegments()[idx])'),
'row selection and request lifecycle has a dedicated owner');
// Static markup anchors (B): settings sections + line-limit/compare controls; behavior is
// covered by tests/test_settings_view.js, tests/test_ui_config.js, tests/test_settings_actions.js.
assert.ok(html.includes('data-settings-section') && html.includes('settingsLineLimit') && html.includes('settingsCompareMode'), 'settings uses grouped sections and word-limit controls');
// Static visual contract (B/C): no hardcoded font families — every CSS font-family must use a
// settings font token; computed style/font choices have no cheap Node runtime check, choices
// and persistence are covered by tests/test_font_settings.js.
{
  const fontDecls = [...css.matchAll(/font-family:\s*([^;]+)/g)].map((m) => String(m[1] || '').trim());
  assert.ok(fontDecls.length > 0 && fontDecls.every((decl) => decl.includes('var(--font-')),
    'every CSS font-family goes through a settings font token');
}
// Static wiring (B): per-language font storage + custom-friendly selects; behavior covered by
// tests/test_font_settings.js.
assert.ok(fontSettings.includes('FONT_SETTINGS_KEY') && fontSettings.includes('byLang')
  && fontSettings.includes('function applyFontSettings') && fontSettings.includes('fontLanguageTitle')
  && html.includes('uiFontCustom') && html.includes('sourceFontCustom') && html.includes('targetFontCustom'),
  'fonts are stored by language and reused in either pane via custom-friendly selects');
// Static wiring (B): punctuation popup visibility switch; behavior covered by
// tests/test_punctuation_view.js.
assert.ok(html.includes('punctTipToggle') && punctuationView.includes('punctTipEnabled'),
  'punctuation conversion popup has a visibility switch');
// Stable visual geometry (B/C): space markers center on the text line (layout constant, no
// cheap Node runtime check); scroll behavior is covered by tests/test_segment_list_perf.js,
// caret movement by tests/test_target_caret.js.
assert.ok(punctuationView.includes('rect.height * 0.52'),
  'space markers center on the text line');
// Static allowlist policy (B): term mutations must invalidate raw hits through the allowlisted
// API; behavior covered by tests/test_hits_manager.js, tests/test_filter_runtime.js and
// tests/test_hits_invalidate_policy.py.
assert.ok(allow.methods.includes('invalidateHits'), 'term mutation raw-hit invalidation is allowlisted');
// Stable visual geometry (B/C): list rows keep a fixed measured height (virtual scroll assumes
// it); source-owned rows / singleLine rendering are behavior-covered by
// tests/test_segment_list_perf.js and tests/test_workspace_perf_guards.js.
assert.ok(css.includes('height: 64px'), 'segment list rows keep a fixed measured row height');
// Static wiring (B): programmatic scroll flag + return-to-origin restore; behavior covered by
// tests/test_segment_list_perf.js, tests/test_tm_jump_virtual.js and tests/test_jump_dialog.js.
assert.ok(app.includes('segProgrammaticScrollUntil') && app.includes('function updateSegReturn'),
  'programmatic scroll is distinguished from user scroll and off-screen selection can be restored');
// Static wiring (B): first-run tour replay entry + document-open auto-load; behavior covered by
// tests/test_onboarding_tour.js and tests/test_segment_memory.js.
assert.ok(html.includes('tourLayer') && onboardingTour.includes('const TOUR_KEY') && html.includes('replayTour')
  && main.includes('engine-document-opened') && engineEvents.includes('engine-document-opened'),
  'first-run tour has a settings replay entry and document opens auto-load the workspace');
assert.ok(bootGlueMod.includes('getOnboardingTourController')
  && onboardingTour.includes('function create(deps)') && onboardingTour.includes('steps: tourSteps'),
  'onboarding tour is extracted into onboarding-tour.js with a thin app wrapper');
// Stable motion rule (B/C): no transition on tour hole/card geometry rules (no cheap runtime
// animation check); replay/spotlight behavior is covered by tests/test_onboarding_tour.js.
// Exact old duration literals are not pinned.
assert.ok(!/(?:^|\})\s*[^{}]*\.tour-(?:hole|card)[^{}]*\{[^}]*\btransition\s*:/.test(css),
  'tour spotlight positions without a slide transition');
// Static wiring (B): detailed/simple tour mode markup + owner hooks; mode switching behavior is
// covered by tests/test_onboarding_tour.js; icons, chapter count and copy/timing are not pinned.
assert.ok(onboardingTour.includes('const DETAILED_TOUR_STEPS') && onboardingTour.includes('TOUR_MODE_KEY')
  && onboardingTour.includes('switchTourMode') && html.includes('id="tourSwitch"')
  && html.includes('id="tourFeatures"') && html.includes('id="tourChapter"'),
  'detailed/simple onboarding mode and its switches are wired');
// Static markup anchors (B): only the dictionary card toggle remains; defaults,
// persistence and applyWorkspaceCardVisibility are covered by tests/test_ui_config.js.
assert.ok(html.includes('id="showDictCard"') && !html.includes('showContextCard')
  && !html.includes('contextPanel') && !html.includes('id="ctxToggle"'),
  'removed context-card UI stays absent while the dictionary card toggle remains');
// Static IPC wiring (B): update download/progress channels + progress element; pipeline behavior
// (download/verify/install, permission fallback) is covered by electron/tests/host-contract.js
// and tests/test_update_overlay.js.
assert.ok(preload.includes('downloadUpdate') && preload.includes('onUpdateProgress')
  && main.includes('host:download-update') && html.includes('updateProgress'),
  'updates expose download/progress IPC and a visible progress element');
// Static markup/policy (B): welcome shell starts offline and must ship no demo rows/fake
// counters; home/boot behavior is covered by tests/test_home_view.js and tests/test_segment_memory.js.
assert.ok(html.includes('id="connState"') && html.includes('conn offline')
  && app.includes('function setConnectionState('),
  'welcome shell starts offline and wires connection state');
assert.ok(!html.includes('ev_0030_alice') && !html.includes('>3 / 2,150<')
  && !html.includes('id="qaCount">3<') && !html.includes('id="hitCount">20<'),
  'shipped workspace markup contains no demo rows or fake counters');
// Static wiring (B): boot auto-check + notes slot; tests/test_segment_memory.js covers the boot
// call and electron/tests/host-contract.js the update pipeline.
assert.ok(app.includes('function maybeAutoUpdateCheck') && html.includes('updateNotes'),
  'automatic update check and popup notes are wired');
assert.ok(preload.includes('checkUpdate: (options)'), 'preload exposes update check options');
// Static wiring (B): punctuation view gets the term-overlap predicate; behavior covered by
// tests/test_punctuation_initial_highlight.js.
assert.ok(app.includes('rangeOverlapsTerm'), 'punctuation marks respect term ranges');
// Stable visual selector (B/C): target term highlight layer exists; paint behavior is covered by
// tests/test_term_highlight.js; exact colors/underlines are not pinned.
assert.ok(css.includes('::highlight(serapi-term-tgt)'), 'term target highlight layer exists');
// Static wiring (B): TM/TB order setting; behavior covered by tests/test_hit_insert.js and
// tests/test_ui_config.js.
assert.ok(html.includes('hitOrder') && app.includes('hit_order'), 'TM/TB order is configurable');
// Static wiring (B): filter status-change retention setting control; behavior
// covered by tests/test_filter_run.js, tests/test_ui_config.js and
// tests/test_settings_actions.js.
assert.ok(html.includes('filterKeepOnStatusChange') && app.includes('filter_keep_on_status_change'),
  'filter status-change retention setting is wired');
// Static wiring (B): insert-mode setting + whole-insert helper; routing behavior (TM replace ->
// whole-text/whole-tokens, TB always caret/tokens insertion) is covered by tests/test_hit_insert.js.
assert.ok(html.includes('hitInsertMode') && app.includes('hit_insert_mode')
  && targetSel.includes('function wholeInsertMode('),
  'whole-sentence insert mode setting and helpers are wired');
{
  const vm = require('node:vm');
  const start = targetSel.indexOf('function wholeInsertMode(');
  const end = targetSel.indexOf('function insertTokensAtTarget(', start);
  assert.ok(start >= 0 && end > start, 'whole insert helpers are present');
  let cleared = 0;
  const scope = {
    uiConfig: { hit_insert_mode: 'replace' },
    targetTextElements: () => [{}],
    clearAllTargetText: () => { cleared += 1; },
    insertTextAtTarget: () => true,
    tokensToRuns: () => [[{ t: 'text', v: 'x' }]],
    insertTokensAtTarget: () => true,
  };
  vm.runInNewContext(targetSel.slice(start, end), scope);
  assert.strictEqual(scope.wholeInsertMode(), 'replace');
  assert.strictEqual(scope.insertWholeTextAtTarget('x'), true);
  assert.strictEqual(cleared, 1);
  assert.strictEqual(scope.insertWholeTokensAtTarget([{ t: 'text', v: 'x' }]), true);
  assert.strictEqual(cleared, 2, 'single-line token insert clears before replacing');
}
// Static policy negative (B): legacy pane-selection bar is removed; pane-selection memory
// behavior is covered by tests/test_term_editor.js.
assert.ok(!html.includes('paneSelectionBar') && !app.includes('updatePaneSelectionBar'),
  'the legacy pane selection bar is removed');
// Static wiring (B): same-document TM jump + return-to-origin markup; behavior covered by
// tests/test_filter_runtime.js (E316), tests/test_auto_advance_focus.js and
// tests/test_stable_redraw.js.
assert.ok(html.includes('id="tmReturn"') && hitsView.includes('data-hit-jump'),
  'same-document TM jump and return-to-origin markup is wired');
// Stable visual selector (B/C): paired-quote highlight layer exists (quiet paint); quote
// pairing/paint behavior is covered by tests/test_punctuation_initial_highlight.js; the
// transparent color literal is not pinned.
assert.ok(css.includes('::highlight(quote-pair)'), 'paired-quote highlight layer exists');
// Static policy negative (B): terms_add must not shadow the working term-context API;
// asset capture / Ctrl+D behavior is covered by tests/test_editor_actions.js and
// tests/test_asset_capture.js.
assert.ok(!termsAdd.includes('newTermApi') && !termsAdd.includes('termContextReq = function'), 'terms_add must not shadow the working term context API');
// Static wiring (B): adjacent segment-window loader; behavior covered by
// tests/test_segment_list_perf.js.
assert.ok(app.includes('function loadMoreSegments') && app.includes('initSegmentScrollLoader'), 'segment list loads adjacent windows near scroll edges');
// Static wiring/allowlist policy (B): viewport blocks load through loadVirtualBlock + the
// allowlisted windowRows API; scaffold/skeleton/cache/refetch behavior is covered by
// tests/test_engine_generation_guards.js and tests/test_virtual_block_generation.js.
assert.ok(app.includes('function loadVirtualBlock'), 'viewport scroll loads row blocks through a dedicated loader');
assert.ok(allow.methods.includes('windowRows'), 'windowRows API is allowlisted');
// Static visual selector (B/C): pane-selection memory highlight layer exists; CSS.highlights
// set/delete behavior is covered by tests/test_term_editor.js.
assert.ok(css.includes('::highlight(serapi-source-memory)'), 'pane selection memory has a CSS highlight layer');
// Static wiring (B): editor transparency control + alpha token; clamping/application behavior is
// covered by tests/test_window_background.js.
assert.ok(html.includes('id="bgEditorOpacity"') && windowBackground.includes('editorOpacity') && windowBackground.includes('--editor-alpha'), 'background controls expose panel/editor transparency');
// Static allowlist policy (B): legacy jumpToRow fallback stays allowlisted; jump behavior
// (timeouts, re-entry, stale totals) is covered by tests/test_jump_dialog.js and activation
// contrast by tests/test_segment_detail.js.
assert.ok(allowJson.includes('jumpToRow'), 'jumpToRow is allowed by the Engine API allowlist');
// Static wiring (B): flat list-row runs are converted to editor lines via SerapiRuns.toLines;
// projection behavior is covered by tests/test_tag_projection.js.
assert.ok(tagRender.includes('SerapiRuns.toLines'), 'the editor converts list-row flat runs to lines');
// Static wiring (B): measured segment window + follow-scroll deps; anchor/scroll/reveal
// behavior is covered by tests/test_segment_list_perf.js.
assert.ok(app.includes('SEG_WINDOW_THRESHOLD') && app.includes('function renderSegmentWindow')
  && app.includes('segRowHeights') && segListMod.includes('seg-spacer')
  && app.includes('function scrollSegmentListTo') && app.includes('segRowHeight')
  && engineSyncMod.includes('followScroll: true'),
  'long segment lists render a measured window instead of the whole DOM');
// Stable visual/perf rule (B/C): segment rows disable hover transitions so virtual scrolling
// never replays them (no cheap Node animation check); unchanged-row repaint behavior is
// covered by tests/test_stable_redraw.js.
assert.match(css, /\.seg\s*\{\s*transition:\s*none;?\s*\}/,
  'segment hover feedback has no transition that replays during virtual scrolling');
// Static wiring (B): unchanged poll snapshots skip the full DOM rebuild via rowsSignature;
// behavior covered by tests/test_stable_redraw.js.
assert.ok(app.includes('function rowsSignature'), 'unchanged poll snapshots skip the full DOM rebuild');
// Stable theme token pair (B/C): dark outer + editor theme classes both exist; class
// migration/follow behavior is covered by tests/test_ui_config.js.
assert.ok(css.includes('body.theme-graphite') && css.includes('.editor-theme-graphite'), 'paired dark outer/editor tokens exist');
// Stable visual selector (B/C): TB source highlight layer exists; paint behavior is covered
// by tests/test_term_highlight.js; underline/color literals are not pinned.
assert.ok(css.includes('::highlight(serapi-term-src)'), 'TB source highlight layer exists');
// Static ownership policy (B): tag rule editor lives in tag-profile-ui, not app.js; pill-click/
// rule-editor behavior is covered by tests/test_tag_profile.js.
assert.ok(!app.includes('function openTagProfileFromPill'),
  'tag rule editor is owned by tag-profile-ui, not app.js');
// Static wiring (B): workspace loads the project tag profile; resolveProfile/mergeLegacyRules
// semantics are covered by tests/test_tag_profile.js.
assert.ok(app.includes('refreshTagProfile'), 'workspace loads the project tag profile');
// Static markup/wiring (B): tag rule editor scope choice, tabs and display-condition anchors;
// rule editor behavior is covered by tests/test_tag_profile.js.
assert.ok(html.includes('tagProfileScopeProject') && html.includes('tagProfileScopeGlobal') && html.includes('tagProfileTabRules') && html.includes('tagProfileTabQa') && html.includes('tagProfileDisplayPattern') && tagProfileUiMod.includes('tagProfileDisplayPattern'), 'rule editor wires scope choice, tabs and display condition');
// Static wiring (B): personal-asset export/import entry points + controls; behavior covered by
// tests/test_assets_panel.js; target-inline projection by tests/test_tag_projection.js.
assert.ok(app.includes('function exportAssets'), 'personal assets can be exported');
assert.ok(app.includes('function importAssetsFromFile'), 'personal assets can be imported');
assert.ok(html.includes('assetsExport') && html.includes('assetsImportFile'), 'asset import/export controls present');
assert.ok(app.includes('targetInlineHtml'), 'segment list renders target tags inline');
// Static wiring (B): hit insertion restores the remembered target selection; behavior covered
// by tests/test_editor_insert.js (live caret changes ignored).
assert.ok(app.includes('rememberTargetSelection'), 'hit insertion reuses the remembered target selection');
// Static wiring (B): reject activates the row before tmHits refresh (tests/test_reject_transaction.js);
// term edit entry / custom background hooks (tests/test_term_editor.js, tests/test_window_background.js).
assert.ok(writeBackMod.includes('activateRow'), 'workspace activates rows after reject before tmHits refresh');
assert.ok(app.includes('function openTermEdit('), 'existing term edit wiring');
assert.ok(app.includes('function applyWindowBackground('), 'custom window background wired');
// Static wiring (B): boot/update-owner update check; behavior covered by
// tests/test_update_overlay.js, tests/test_segment_memory.js and electron/tests/host-contract.js.
assert.ok(bootGlueMod.includes('function runUpdateCheck(') && bootGlueMod.includes('getUpdateController')
  && updateCenter.includes('async function runUpdateCheck('), 'workspace update check wired');

// Static platform window-chrome contract (B): Electron drag regions for the Windows caption
// strip and tab controls cannot be exercised in Node; exact band pixels are not pinned (visual SMOKE).
assert.ok(html.includes('class="titlebar-drag"')
  && /body\.platform-win \.titlebar-drag[\s\S]*app-region:\s*drag/.test(css),
  'Windows caption strip reserves a draggable region');
assert.match(tabstripHtml, /body\.platform-win \.tab[\s\S]*app-region:\s*no-drag/,
  'Engine tab controls stay clickable');
// Static allowlist policy (B): fresh row-status + native progress APIs must stay allowlisted;
// effects covered by tests/test_status_authority.js and tests/test_rows_meta_api.js.
assert.ok(allow.methods.includes('rowStatuses'), 'fresh row-status API is allowlisted');
assert.ok(allow.methods.includes('rowMeta'), 'native progress API is allowlisted');
// Static wiring (B): in-drawer similar-sentence candidates (src module + buildCandidates);
// behavior covered by tests/test_similar.js and tests/test_similar_view.js.
assert.ok(fs.existsSync(path.join(root, 'workspace', 'similar.js'))
  && html.includes('similar.js') && similarView.includes('buildCandidates'),
  'document-internal similar-sentence suggestions are wired into the rail');
// Static markup/wiring (B): editor action toolbar (next-tag/term + tooltips) and dispatch
// extracted to editor-actions.js; behavior covered by tests/test_editor_actions.js.
assert.ok(html.includes('id="editorActions"') && html.includes('data-act="next-tag"')
  && html.includes('data-act="term"') && app.includes('function initEditorActions')
  && app.includes('getEditorActionController') && editorActions.includes('editorActionTooltip'),
  'editor action toolbar exposes actions with shortcut tooltips including F9');
assert.ok(app.includes('window.SerapiEditorActions.create') === false
  && app.includes('getEditorActionController') && editorActions.includes('function handleKeydown(')
  && editorActions.includes('function runAction('),
  'editor action dispatch is extracted into editor-actions.js with a thin app wrapper');
// Static wiring (B): persisted UI-only comfortable font size (control + class token); behavior
// covered by tests/test_ui_config.js.
assert.ok(html.includes('id="uiFontSize"') && app.includes('ui_font_size')
  && uiConfigJs.includes('ui-font-comfortable') && css.includes('body.ui-font-comfortable'),
  'comfortable interface font size is a persisted UI-only setting');
// Static policy negative (B): duplicate editor limit summary is removed; limits stay in the
// chip and in-editor hint (behavior covered by tests/test_settings_view.js).
assert.ok(!html.includes('editorLimitSummary') && !css.includes('.editor-limit-summary'),
  'duplicate editor limit summary is removed; limits stay in the chip and in-editor hint');
// Stable visual selector (B/C): QA focus dims term highlights through its own highlight layer;
// side inference / CSS.highlights registration / missing-row behavior is covered by
// tests/test_qa_focus.js and tests/test_qa_view.js; color/underline literals are not pinned.
assert.ok(css.includes('body.qa-focus-mode ::highlight(serapi-term-src)'),
  'QA focus mode has a term highlight layer');
// Static bridge wiring (B): Engine dom-status events carry changed rowIds; row-scoped refresh
// behavior (forwarded ids, 120ms debounce, wanted rows only, conflict/missing cache refresh,
// verification scheduling, 30-readback bound) is covered by tests/test_status_authority.js,
// tests/test_engine_events.js and tests/test_engine_refresh_timing.js.
assert.ok(bridge.includes("source: 'dom-status', rowIds: changed"),
  'the bridge sends changed rowIds with status events');
// Static markup/wiring (B): document switch entry + owner; behavior (target URL root, dirty
// dialog/discard/remembered flows, cached rows + preloaded total merge, readiness reuse, no
// duplicate listRows, autosave flush) is covered by tests/test_document_switch.js.
assert.ok(html.includes('id="switchDocBtn"') && html.includes('id="switchDocOverlay"')
  && app.includes('function performSwitchDocument'),
  'document switch entry and owner wiring exist');
assert.ok(app.includes('waitForEngineReady')
  && engineSyncMod.includes('refreshWorkspaceFromEngineInner(force = false, preloaded = null)'),
  'document switch readiness and preloaded refresh are wired');
// Static wiring/policy (B): task picker overlay + online task API are wired and allowlisted;
// task grouping is not persisted to localStorage; behavior covered by tests/test_task_picker.js,
// tests/test_settings_actions.js and tests/test_ui_config.js.
assert.ok(html.includes('id="taskPickerOverlay"') && app.includes('function openTaskPicker')
  && taskPicker.includes('onlineTasksReq') && bridge.includes('onlineTasksReq'),
  'task picker overlay and online task API are wired');
assert.ok(allow.methods.includes('onlineTasksReq'), 'onlineTasksReq API is allowlisted');
assert.ok(css.includes('--ui-font-task-body'), 'task picker exposes its UI font token');
assert.ok(!app.includes('localStorage.setItem("serapi:tasks'),
  'task grouping is not persisted to localStorage');
// Static wiring (B): document switch flushes snapshots through the autosave owner; behavior
// covered by tests/test_document_switch.js and tests/test_autosave_manager.js.
assert.ok(documentSwitch.includes('deps.saveDraftNow(seg)'),
  'document switch flushes snapshots through the autosave owner');

// Static wiring (B): workspace target-tag display repair binds target tags to source
// occurrences; behavior covered by tests/test_editor_render_guard.js.
assert.ok(app.includes('function repairTargetTagIdentities') && app.includes('repairTargetTagIdentities(seg)'),
  'target tag display repair is wired in the workspace');
// Static registration/ownership policy (B): Tag canonical core is a separate pure module, not
// duplicated in app.js; verifySymbols/canonicalizeForQa behavior is covered by tests/test_tag_core.js.
assert.ok(html.includes('tag-core.js') && app.includes('window.SerapiTagCore')
  && !app.includes('function canonicalTagToken')
  && !app.includes('function tagVisualKey'),
  'Tag canonical core is a pure module, not duplicated in app.js');
// Static markup anchor (B): Latin font selector; split behavior is covered by the VM block
// below and choices/persistence by tests/test_font_settings.js.
assert.ok(html.includes('id="latinFont"'), 'Latin font selector is exposed');
{
  const vm = require('node:vm');
  const start = fontSettings.indexOf('const CJK_SCRIPT_CHAR');
  const end = fontSettings.indexOf('function currentFontLang(', start);
  assert.ok(start >= 0 && end > start, 'script splitter is present');
  const scope = {};
  vm.runInNewContext(fontSettings.slice(start, end), scope);
  const cjk = scope.splitScriptRuns('中文“你好”', 'cjk');
  assert.ok(cjk.every((run) => run.script === 'cjk'), JSON.stringify(cjk));
  const latin = scope.splitScriptRuns('Sentence “hello”', 'cjk');
  assert.ok(latin.some((run) => run.script === 'latin'), JSON.stringify(latin));
  const jp = scope.splitScriptRuns('「東京へ行く」', 'cjk');
  assert.ok(jp.every((run) => run.script === 'cjk'), JSON.stringify(jp));
}
{
  const vm = require('node:vm');
  const start = punctuationCore.indexOf('const QUOTE_OPEN_TO_CLOSE');
  const end = punctuationCore.indexOf('function punctKind(', start);
  assert.ok(start >= 0 && end > start, 'quote pairing helpers are present');
  const scope = {};
  vm.runInNewContext(punctuationCore.slice(start, end), scope);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(scope.quoteIssuesFromLines(['他说：“你好。”']))), []);
  const unclosed = scope.quoteIssuesFromLines(['他说：“你好。']);
  assert.strictEqual(unclosed.length, 1, JSON.stringify(unclosed));
  assert.strictEqual(unclosed[0].direction, 'forward');
  assert.strictEqual(unclosed[0].quoteFind, true);
  const jp = scope.quoteIssuesFromLines(['「東京へ行く」と彼は言った。']);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(jp)), []);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(scope.quoteIssuesFromLines(["don't stop"]))), []);
// Behavior: tests/test_punctuation_core.js asserts 「 is not punctuation and Japanese quotes pair cleanly.
}
// Static markup/wiring (B): settings check-update row shows the current version slot; behavior
// (loadBuildInfo writes the version, missing version/info/element negatives) is covered by
// tests/test_settings_view.js.
assert.ok(html.includes('id="settingsVersion"'),
  'settings check-update row shows the current version slot');
// Static wiring (B): TM tag badge + mapHitTokensToSource + insertTokensAtTarget; mapping and
// insertion behavior is covered by tests/test_hit_insert.js and tests/test_hits_detail.js;
// sidecar token survival by tests/test_sidecar_hit_tokens.py.
assert.ok(hitsDetail.includes('hitTagBadge') && app.includes('mapHitTokensToSource')
  && app.includes('insertTokensAtTarget'),
  'TM tags are visible and mapped to the current source before insertion');
// Static markup anchor (B): status feedback lives in the editor footer (#statusNote), not a
// removed bottom status bar; progress/status behavior is covered by
// tests/test_page_meta_progress.js and tests/test_status_authority.js.
assert.ok(html.includes('id="statusNote"'),
  'status feedback lives in the editor footer status slot');
// Static markup/wiring (B): editor-header limit chip/popover and app->editor-render limit wiring;
// limit computation/rendering behavior is covered by tests/test_settings_view.js,
// tests/test_settings_actions.js and tests/test_ui_config.js.
assert.ok(html.includes('id="limitChip"') && html.includes('id="limitPopover"'),
  'limits are editable from the editor header');
assert.ok(app.includes('editorRender.computeLimitSnapshot') && app.includes('editorRender.applyLimitSnapshot'),
  'app only wires limit recomputation to the editor-render owner');
assert.ok(html.includes('id="lineCountMode"') && html.includes('data-linecount="all"')
  && html.includes('data-linecount="over"'),
  'line character count markup exposes all and over-only modes');
// Static markup anchors (B): segment-info rail/header collapse toggles; behavior (collapse,
// aria-expanded, persistence, summary) is covered by tests/test_settings_actions.js and
// tests/test_window_background.js.
assert.ok(html.includes('id="infoToggleRail"') && html.includes('id="infoToggleIcon"')
  && html.includes('id="infoBody"'),
  'segment info markup exposes the rail and editor-header toggles');
// Static markup/wiring (B): punctuation and space-visualization controls, render owner and
// CSS.highlights paint path; behavior covered by tests/test_punctuation_view.js and
// tests/test_punctuation_initial_highlight.js.
assert.ok(html.includes('id="punctMode"') && html.includes('id="showSpacesToggle"'),
  'punctuation and space visualization have explicit controls');
assert.ok((app + punctuationView).includes('renderPunctuationView') && punctuationView.includes('CSS.highlights'),
  'punctuation is highlighted without mutating the editable DOM');
// Static wiring (B): low-spec toggle + perf-lite class; perf/reduced-motion rules are covered by
// tests/test_motion_spec.py and settings behavior by tests/test_ui_config.js.
assert.ok(html.includes('id="perfLiteToggle"') && css.includes('body.perf-lite'),
  'low-spec users can disable blur/background without changing text');
// Static markup anchors (B): account page custom server name/ID + save toggle; behavior covered
// by tests/test_settings_actions.js (opt-in save, forget + list refresh, cancel keeps, reopen).
assert.ok(html.includes('id="serverName"') && html.includes('id="serverRemember"'),
  'account page exposes a custom server name/ID and an explicit save toggle');
// Static markup anchor (B): dictionary panel section; boot binding, lookup ordering and snapshot
// behavior are covered by tests/test_dictionary_view.js (selection-hint copy is not pinned).
assert.ok(html.includes('id="dictSection"'), 'dictionary panel section is wired');
// Static policy negative (B): project-specific limits replace the old limit presets; project
// limit editing/rendering behavior is covered by tests/test_settings_view.js.
assert.ok(!html.includes('limit-pop-presets') && !app.includes('[data-limit-preset]'),
  'limit presets are removed; limits are project-specific');
// Static markup anchor (B): background picker uses the in-page #bgFileInput; FileReader/8MB
// behavior is covered by tests/test_settings_actions.js.
assert.ok(html.includes('id="bgFileInput"'), 'background picker uses an in-page file input');

// Static markup/wiring (B): home-surface anchors + boot path (initHome/maybeRestoreSession/
// enterWorkspaceView, no auto initWelcome(true)); behavior covered by tests/test_home_view.js,
// tests/test_settings_actions.js and tests/test_segment_memory.js.
assert.ok(html.includes('id="homeScreen"') && html.includes('id="homeConnect"')
  && html.includes('id="homeSettings"') && html.includes('id="homeOpenLast"'),
  'boot lands on a settings-capable home surface');
assert.ok(app.includes('function initHome') && app.includes('function maybeRestoreSession')
  && bootGlueMod.includes('function enterWorkspaceView') && !app.includes('initWelcome(true)'),
  'boot uses the home surface instead of auto-opening the connection sheet');
// Static markup default (B): remember-last-document is checked by default; behavior (default on,
// same-origin restore, cross-origin refusal, opt-out clears memory) is covered by
// tests/test_settings_actions.js.
// P2-03: remember-last-document is now opt-in; the markup must not ship a
// default `checked` attribute (the user has to turn it on explicitly).
assert.ok(html.includes('id="rememberDocument"'), 'remember-last-document control exists');
assert.ok(!/id="rememberDocument"[^>]*\bchecked\b/.test(html),
'remember-last-document markup is opt-in and not checked by default');
// Static privacy policy (B): background restore classifies Engine routes without sending the
// document URL in the event payload; no host-contract behavior case covers this payload yet.
assert.ok(main.includes('engine-route')
  && !main.includes("sendWorkspaceEvent({ type: 'engine-route', data: { kind: routeKind, url"),
  'background restore classifies routes without sending the document URL');
// Static IPC wiring (B): show/silent option propagation between preload and main restore path;
// wiring-only (host-contract currently has no route show/silent behavior case, nothing here
// exercises the option round-trip).
assert.ok(main.includes('options.show !== false') && main.includes('silent:')
  && preload.includes('options.show === false'),
  'background restore forwards show/silent options');
// Static wiring (B): empty-state action hooks (import/add/sample, QA rule open, hits retry/open,
// concordance shorten/direction/clear); copy/layout is not pinned; related behavior covered by
// tests/test_assets_panel.js, tests/test_qa_view.js, tests/test_hits_view.js and
// tests/test_concordance_view.js.
assert.ok(assetsPanel.includes('data-asset-empty="import"') && assetsPanel.includes('data-asset-empty="add"')
  && assetsPanel.includes('data-asset-empty="sample"') && qaView.includes('data-qa-empty="open"'),
  'assets and QA empty states expose their action hooks');
assert.ok(hitsView.includes('data-hits-retry') && hitsView.includes('data-hits-open')
  && concordanceView.includes('data-concordance-empty="shorten"')
  && concordanceView.includes('data-concordance-empty="direction"')
  && concordanceView.includes('data-concordance-empty="clear"'),
  'hits and concordance empty states expose retry/open/shorten/direction/clear hooks');
console.log('WORKSPACE_CONTRACT: PASS');
