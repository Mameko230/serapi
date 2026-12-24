const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const allowJson = fs.readFileSync(path.join(__dirname, '..', 'engine-api-allowlist.json'), 'utf8');
const app = fs.readFileSync(path.join(root, 'workspace', 'app.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'workspace', 'index.html'), 'utf8');
const css = fs.readFileSync(path.join(root, 'workspace', 'styles.css'), 'utf8');
const chromeLayoutCss = fs.readFileSync(path.join(root, 'workspace', 'chrome-layout.css'), 'utf8'); const chromeLayout = fs.readFileSync(path.join(root, 'workspace', 'chrome-layout.js'), 'utf8');
const tagProfile = fs.readFileSync(path.join(root, 'workspace', 'tag-profile.js'), 'utf8');
const editorDom = fs.readFileSync(path.join(root, 'workspace', 'editor-dom-core.js'), 'utf8');
const hitsView = fs.readFileSync(path.join(root, 'workspace', 'hits-view.js'), 'utf8');
const hitsDetail = fs.readFileSync(path.join(root, 'workspace', 'hits-detail.js'), 'utf8');
const targetSel = fs.readFileSync(path.join(root, 'workspace', 'target-selection.js'), 'utf8'); const tagRender = fs.readFileSync(path.join(root, 'workspace', 'tag-render.js'), 'utf8'); const segListMod = fs.readFileSync(path.join(root, 'workspace', 'segment-list.js'), 'utf8'); const engineSyncMod = fs.readFileSync(path.join(root, 'workspace', 'engine-sync.js'), 'utf8'); const segSelectMod = fs.readFileSync(path.join(root, 'workspace', 'segment-select.js'), 'utf8'); const tagProfileUiMod = fs.readFileSync(path.join(root, 'workspace', 'tag-profile-ui.js'), 'utf8'); const editorRenderMod = fs.readFileSync(path.join(root, 'workspace', 'editor-render.js'), 'utf8'); const writeBackMod = fs.readFileSync(path.join(root, 'workspace', 'write-back.js'), 'utf8'); const filterGlueMod = fs.readFileSync(path.join(root, 'workspace', 'filter-glue.js'), 'utf8'); const panelsMod = fs.readFileSync(path.join(root, 'workspace', 'workspace-panels.js'), 'utf8'); const bootGlueMod = fs.readFileSync(path.join(root, 'workspace', 'boot-glue.js'), 'utf8');
const hitsCore = fs.readFileSync(path.join(root, 'workspace', 'hits-core.js'), 'utf8');
const filterView = fs.readFileSync(path.join(root, 'workspace', 'filter-view.js'), 'utf8');
const qaView = fs.readFileSync(path.join(root, 'workspace', 'qa-view.js'), 'utf8');
const qaFocus = fs.readFileSync(path.join(root, 'workspace', 'qa-focus.js'), 'utf8'); const qaIntelligence = fs.readFileSync(path.join(root, 'workspace', 'qa-intelligence.js'), 'utf8');
const termEditor = fs.readFileSync(path.join(root, 'workspace', 'term-editor.js'), 'utf8');
const termHighlight = fs.readFileSync(path.join(root, 'workspace', 'term-highlight.js'), 'utf8');
const similarView = fs.readFileSync(path.join(root, 'workspace', 'similar-view.js'), 'utf8');
const editorInsert = fs.readFileSync(path.join(root, 'workspace', 'editor-insert.js'), 'utf8');
const f9Insert = fs.readFileSync(path.join(root, 'workspace', 'f9-insert.js'), 'utf8');
const hitInsert = fs.readFileSync(path.join(root, 'workspace', 'hit-insert.js'), 'utf8');
const editorInput = fs.readFileSync(path.join(root, 'workspace', 'editor-input.js'), 'utf8');
const editorActions = fs.readFileSync(path.join(root, 'workspace', 'editor-actions.js'), 'utf8');
const onboardingTour = fs.readFileSync(path.join(root, 'workspace', 'onboarding-tour.js'), 'utf8');
const updateCenter = fs.readFileSync(path.join(root, 'workspace', 'update-center.js'), 'utf8');
const assetsPanel = fs.readFileSync(path.join(root, 'workspace', 'assets-panel.js'), 'utf8');
const fontSettings = fs.readFileSync(path.join(root, 'workspace', 'font-settings.js'), 'utf8');
const windowBackground = fs.readFileSync(path.join(root, 'workspace', 'window-background.js'), 'utf8'); const jumpDialog = fs.readFileSync(path.join(root, 'workspace', 'jump-dialog.js'), 'utf8'); const settingsActions = fs.readFileSync(path.join(root, 'workspace', 'settings-actions.js'), 'utf8'); const similarOverlay = fs.readFileSync(path.join(root, 'workspace', 'similar-overlay.js'), 'utf8'); const overlayBindings = fs.readFileSync(path.join(root, 'workspace', 'overlay-bindings.js'), 'utf8'); const homeView = fs.readFileSync(path.join(root, 'workspace', 'home-view.js'), 'utf8'); const concordanceView = fs.readFileSync(path.join(root, 'workspace', 'concordance-view.js'), 'utf8'); const punctuationCore = fs.readFileSync(path.join(root, 'workspace', 'punctuation-core.js'), 'utf8'); const punctuationView = fs.readFileSync(path.join(root, 'workspace', 'punctuation-view.js'), 'utf8'); const taskPicker = fs.readFileSync(path.join(root, 'workspace', 'task-picker.js'), 'utf8'); const targetCaret = fs.readFileSync(path.join(root, 'workspace', 'target-caret.js'), 'utf8'); const targetEdit = fs.readFileSync(path.join(root, 'workspace', 'target-edit.js'), 'utf8'); const autosaveManager = fs.readFileSync(path.join(root, 'workspace', 'autosave-manager.js'), 'utf8'); const documentSwitch = fs.readFileSync(path.join(root, 'workspace', 'document-switch.js'), 'utf8'); const workspaceSplitter = fs.readFileSync(path.join(root, 'workspace', 'workspace-splitter.js'), 'utf8'); const engineEvents = fs.readFileSync(path.join(root, 'workspace', 'engine-events.js'), 'utf8'); const uiConfigJs = fs.readFileSync(path.join(root, 'workspace', 'ui-config.js'), 'utf8'); const workspacePrefs = fs.readFileSync(path.join(root, 'workspace', 'workspace-preferences.js'), 'utf8'); const filterNative = fs.readFileSync(path.join(root, 'workspace', 'filter-native.js'), 'utf8'); const hitMenu = fs.readFileSync(path.join(root, 'workspace', 'hit-menu.js'), 'utf8'); const filterRun = fs.readFileSync(path.join(root, 'workspace', 'filter-run.js'), 'utf8'); const rowSwitchOrchestrator = fs.readFileSync(path.join(root, 'workspace', 'row-switch-orchestrator.js'), 'utf8'); const segmentDetail = fs.readFileSync(path.join(root, 'workspace', 'segment-detail.js'), 'utf8'); const statusAuthority = fs.readFileSync(path.join(root, 'workspace', 'status-authority.js'), 'utf8'); const confirmCoordinator = fs.readFileSync(path.join(root, 'workspace', 'confirm-coordinator.js'), 'utf8'); const statusSync = fs.readFileSync(path.join(root, 'workspace', 'status-sync.js'), 'utf8'); const pageMeta = fs.readFileSync(path.join(root, 'workspace', 'page-meta.js'), 'utf8'); const virtualBlock = fs.readFileSync(path.join(root, 'workspace', 'virtual-block.js'), 'utf8');
const hitsManager = fs.readFileSync(path.join(root, 'workspace', 'hits-manager.js'), 'utf8');
const tabstripHtml = fs.readFileSync(path.join(root, 'tabstrip', 'index.html'), 'utf8');
const allow = JSON.parse(fs.readFileSync(path.join(root, 'engine-api-allowlist.json'), 'utf8'));
const autoreplace = fs.readFileSync(path.join(root, 'workspace', 'autoreplace.js'), 'utf8');
const termsAdd = fs.readFileSync(path.join(root, '..', 'bridge', 'terms_add.js'), 'utf8');
const sidecar = fs.readFileSync(path.join(root, 'sidecar.py'), 'utf8');
const bridge = fs.readFileSync(path.join(root, '..', 'bridge', 'bridge.js'), 'utf8');
const main = fs.readFileSync(path.join(root, 'main.js'), 'utf8');
const preload = fs.readFileSync(path.join(root, 'preload.js'), 'utf8');

assert.ok(app.includes('function insertHit('), 'hit insertion wired');
assert.ok(hitInsert.includes('const h = selectHits()[Number(index)]')
  && editorActions.includes('const visible = deps.visibleHits()[Number(event.key) - 1]')
  && editorActions.includes('deps.insertHit(visible ? deps.selectHits().indexOf(visible) : -1)'),
  'double-click and filtered shortcut insertion resolve the same global hit index');
assert.ok(css.includes('.overlay:not([hidden]) > .overlay-card')
  && css.includes('animation: none !important;')
  && css.includes('#termOverlay:not([hidden])'),
  'all full-screen overlays open without entrance animations');
assert.ok(app.includes('function openConcordance('), 'concordance overlay wired');
assert.ok(app.includes('function restoreDraft('), 'local draft restore wired');
assert.ok(app.includes('function insertNextTag('), 'F9 tag insert wired');
assert.ok(editorRenderMod.includes('contenteditable="${locked ? "false" : "true"}"')
  && app.includes('function targetStateText('),
  'locked segments render read-only while keeping their status visible');
assert.ok(app.includes('function sanitizeTargetClipboardHtml') && app.includes('function copyTagPill(')
  && targetSel.includes('document.addEventListener("copy"') && targetSel.includes('clipboardCore.copySelection')
  && targetSel.includes('clipboardCore.preparePasteTokens') && targetSel.includes('application/x-serapi-fragment')
  && targetSel.includes('跳过 ${prepared.skipped} 个当前原文没有的 Tag') && !targetSel.includes('internalTagClipboard')
  && !targetSel.includes('window.addEventListener("blur"'), 'E378 clipboard payload binds to destination source');
assert.ok(css.includes('#targetEditor .tag-pill,')
  && css.includes('#codePane .source-text .tag-pill { user-select: text;'),
  'target and source Tag pills are selectable for copy');
assert.ok(targetSel.includes('document.querySelectorAll("#codePane .tag-pill")'),
  'source pill selection gets the same covered style');
assert.ok(editorInput.includes('if (event && event.isComposing) return;'),
  'target input normalization is deferred until IME composition ends');
assert.ok(f9Insert.includes('sourceOccurrences(sourceTokensFromRuns(seg)')
  && f9Insert.includes('selectNext(sourceTags, targetTags') && f9Insert.includes('deps.isNewline(name, display, token)')
  && f9Insert.includes('range.insertNode(wrapper)'),
  'F9 restores one missing tag, skips real newlines, and inserts inside the target line');
assert.ok(targetSel.includes('lines[Math.min(Math.max(0, state.currentLine), lines.length - 1)]')
  && targetSel.includes('A prior native delete can remove the line blocks themselves'),
  'F9 recovers the nearest target line (or recreates one) when focus is on a source-only row');
assert.ok(editorRenderMod.includes('window.SerapiEditorDom.normalizeRoot')
  && editorDom.includes('child.tagName === "BR"')
  && editorRenderMod.includes('numberStack.innerHTML = lines.map'),
  'clearing a target line removes the root <br> and refreshes target numbers');
assert.ok(css.includes('.b-target-editor .b-target-line .tag-pill { vertical-align: middle; }'),
  'target tag pills center vertically inside the target line');
assert.ok(app.includes('function renderTagPill('), 'tag capsule rendering wired');
assert.ok(app.includes('function f3PairInfo(') && app.includes('function f3PairInfoFromRuns(')
  && hitsDetail.includes('function hitSourcePreview(') && tagRender.includes('data-pair-id=')
  && tagRender.includes('is-pair-active') && css.includes('.tag-pill.f3-tag')
  && css.includes('.tag-pill.f3-tag.is-pair-active')
  && hitsDetail.includes('hitSourcePreview(h)'),
  'F3-B tag rendering and on-demand pair highlight wired');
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
assert.ok(!html.includes('concordanceExact') && !app.includes('concordanceState.exact')
  && !html.includes('Ctrl+Shift+K') && !app.includes('Ctrl+Shift+K')
  && editorActions.includes('deps.openConcordance("")'),
  'exact concordance and its shortcut copy are removed');
assert.ok(app.includes('function selectedTokensFromRoot')
  && app.includes('function mapFragmentTokensToSource')
  && app.includes('function insertTokenFragmentAtTarget')
  && hitInsert.includes('insertTokenFragmentAtTarget(mappedFragment.tokens)')
  && hitsView.includes('data-hit-side="tgt" data-token-root="hit-tgt"')
  && editorInsert.includes('const beforeRuns = tokensToRuns(beforeTokens);')
  && editorInsert.includes('const afterRuns = tokensToRuns(afterTokens);')
  && editorInsert.includes('lineRuns.splice(lineIndex, 1, beforeRuns[0] || [], afterRuns[0] || []);')
  && concordanceView.includes('insertTokenFragmentAtTarget(mapped.tokens)')
  && concordanceView.includes('data-conc-side="tgt"')
  && concordanceView.includes('data-token-index='),
  'TM/concordance fragment insertion uses the same token path');
assert.ok(assetsPanel.includes('showAssetImportFormat')
  && assetsPanel.includes('只能导入 Serapi 个人词库 JSON 文件')
  && html.includes('导入仅支持 Serapi 个人词库 JSON'),
  'personal asset import rejects non-JSON files with a format hint');
assert.ok(html.includes('qa-scope') && html.includes('qaOpenMemoq')
  && html.includes('范围：当前句段')
  && settingsActions.includes('批量 QA 与一致性检查请在 memoQ 中运行'),
  'QA panel states current-segment scope and offers native batch QA entry');
assert.ok(css.includes('--ui-font-caption') && css.includes('.qa-scope')
  && css.includes('font-family: var(--font-ui)')
  && !css.includes('font: 8px/1.4 var(--font-mono)'),
  'QA scope caption uses UI typography tokens, not hardcoded mono font');
assert.ok(tagRender.includes('f3-mapped') && css.includes('.tag-pill.f3-tag.f3-mapped')
  && tagProfileUiMod.includes('display === "\\\\n"')
  && tagProfileUiMod.includes('newlineTags: ["mq:ch", "\\\\n"]'),
  'mapped style tags collapse and literal newline tags are recognized');
assert.ok(writeBackMod.includes('function hydrateTargetTagTokens')
  && writeBackMod.includes('hydrateTargetTagTokens(buildTargetTokensFromDom(), seg)')
  && writeBackMod.includes('return tagWritePlan.write(tokens, sourceTokensFromRuns(seg));')
  && writeBackMod.includes('SerapiTagCore.verifySymbols(tokens, returnedSymbols, {')
  && writeBackMod.includes('allowMissingNativeIds: write.value.direct === true'),
  'workspace binds native source occurrences once and strictly verifies readback');
assert.ok(app.includes('function mapHitTokensToSource')
  && hitsDetail.includes('window.SerapiTagCore.sourceOccurrences(sourceTokensFromRuns(seg), isProjectNewlineToken)')
  && hitsDetail.includes('out.push(sourceTag);')
  && !hitsDetail.includes('out.push({ t: "tag", label: hitTokenLabel(token), name, token: sourceTag });'),
  'TM whole and fragment insertion preserve one flat canonical token stream');
assert.ok(writeBackMod.includes('function missingTagAttrs')
  && writeBackMod.includes('function writeFailureText')
  && writeBackMod.includes('Tag 缺少可写回的元数据')
  && writeBackMod.includes('译文已保存，但确认句段失败'),
  'tag write failures are preflighted and identify the failed stage');
assert.ok(main.includes('lastEngineDocumentUrl')
  && main.includes('function restoreEngineDocument')
  && main.includes("name === 'concordanceReq' && !engineVisible")
  && main.includes('restoreEngineDocument();'),
  'hiding a QA/Engine route restores the document page before concordance');
assert.ok(editorRenderMod.includes('const tgtLineCount = Math.max(1, tgtLineRuns.length)')
  && editorRenderMod.includes('const srcLineCount = Math.max(1, srcLineRuns.length)'),
  'editor source/target row counts follow their normalized run projections');
assert.ok(jumpDialog.includes('setDocumentRowTotal(Math.max(Number(getDocumentRowTotal()) || 0, target))')
  && jumpDialog.includes('deps.enableVirtualRows(target, getSegments().filter'),
  'document switch does not block jump against a stale 100-row total');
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
assert.ok(app.includes('previewContextReq') && app.includes('function applyPreviewContext')
  && app.includes('function renderPreviewTextLines'),
  'preview table metadata is wired into the compact segment info');
assert.ok(!app.includes('workspace.normalize_context')
  && app.includes('原文|翻译|source|target'),
  'source/translation preview cells are excluded from segment info');
assert.ok(app.includes('previewRows[Number(seg.no)]'),
  'segment info reads the latest preview row map after virtual row replacement');
assert.ok(app.includes('function normalizeStatus') && app.includes('function statusLabel')
  && app.includes('partiallyEdited') && app.includes('statusClassOf'),
  'raw memoQ statuses including partiallyEdited are normalized before display');
assert.ok(app.includes('function segTagsHtml('), 'segment list tag values wired');
assert.ok(segListMod.includes('class="seg-draft"') && segListMod.includes('筛选使用 memoQ 已保存内容') && css.includes('.seg-draft'),
  'dirty rows show a draft badge and explain the server-side filter source');
assert.ok(app.includes('function buildTargetTokensFromDom('), 'tag-preserving write path wired');
assert.ok(app.includes('statusAuthority') && statusAuthority.includes('canProject'), 'confirm status guard present');
assert.ok(app.includes('function armConfirmWatchdog'), 'native autosave confirm watchdog armed');
assert.ok(similarView.includes('window.SerapiPatterns'), 'high precision sentence patterns wired');
assert.ok(allow.methods.includes('scanRows'), 'full-document scan API is allowlisted');
assert.ok(allow.methods.includes('prefetchHits'), 'adjacent TM/TB prefetch API is allowlisted');
assert.ok(css.includes('#segList::-webkit-scrollbar'), 'segment list scrollbar matches project styling');
assert.ok(engineSyncMod.includes('Scrolling only loads data around the viewport'), 'scroll loading never changes the focus row');
assert.ok(app.includes('function scheduleVirtualScroll') && !app.slice(app.indexOf('function scheduleVirtualScroll'), app.indexOf('function makeVirtualPlaceholder') > 0 ? app.indexOf('function makeVirtualPlaceholder') : undefined).includes('state.current ='), 'virtual scroll path has no focus assignment');
assert.ok(app.includes('function scheduleHitsPrefetch'), 'TM/TB prefetch is scheduled after detail loads');
assert.ok(app.includes('scanFullDocumentForSimilar'), 'similar page can run a full-document scan');
assert.ok(html.includes('similarScan'), 'similar page has an explicit full-scan control');
assert.ok(app.includes('function initSimilarOverlay'), 'similar drawer wired');
assert.ok(html.includes('infoPreviewLines')
  && !html.includes('infoSpeaker') && !html.includes('infoContext'),
  'preview metadata remains compact and non-role fields stay removed');
assert.ok(editorRenderMod.includes('_detailLoading'), 'segment info shows loading instead of stale data');
assert.ok(!app.includes('activate-row-fallback'), 'auto selection does not activate Engine row for detail');
assert.ok(html.includes('id="similarToggle"') && html.includes('id="similarOverlay"'), 'similar drawer markup present');
assert.ok(html.includes('id="similarDrag"') && html.includes('id="similarResize"')
  && similarOverlay.includes('clampSimilarFloat') && similarOverlay.includes('saveSimilarFloatState')
  && !(app + similarOverlay).includes('list.focus()'),
  'similar panel is draggable/resizable, persisted, and never steals editor focus on open');
assert.ok(similarOverlay.includes('drawer.classList.toggle("wide"') && html.includes('similar-body'),
  'similar panel switches to a wide list/detail layout when resized');
assert.ok(html.includes('id="textTone"') && app.includes('text_tone'), 'text contrast setting is wired');
assert.ok(uiConfigJs.includes('text-tone-strong') && uiConfigJs.includes('text-tone-high'), 'text contrast presets apply body classes');
assert.ok(html.includes('data-rail-tab="reference"') && html.includes('id="railTabReference"') && html.includes('id="railTabQa"') && /class="rail-section qa-section"[^>]*hidden/.test(html) && /class="rail-section hits-section"/.test(html) && chromeLayout.includes('select(rail.dataset.railTab || "reference", false)'), 'right rail defaults to reference and QA is an explicit tab, not the default stack');
assert.ok(html.indexOf('id="infoSection"') < html.indexOf('class="panel editor"'),
  'segment info is fixed above the editor, not competing with rail hits');
assert.ok(css.includes('rgba(248,244,237,var(--panel-alpha))')
  && css.includes('body.dark.has-window-bg .center > .info-promoted'),
  'the promoted info card follows window panel opacity and dark theme');
assert.ok(html.includes('rail-reading-layer') && windowBackground.includes('scheduleBackgroundLumaSample')
  && windowBackground.includes('p90') && windowBackground.includes('refreshGlassScrim')
  && css.includes('--glass-scrim-top') && css.includes('body.has-window-bg:not(.bg-edge-only) .rail-reading-layer'),
  'glass readability samples background luminance and paints a feathered reading layer');
assert.ok(css.includes('.segments::before') && css.includes('.editor::before')
  && css.includes('--editor-scrim-top') && windowBackground.includes('editor-scrim-top'),
  'left segments and editor get their own luminance-adaptive reading layers');
assert.ok(css.includes('.segments > .filters') && css.includes('clip-path: inset(0 round var(--radius-panel))')
  && css.includes('corner-shape: squircle'),
  'filter controls sit above the reading layer and editor corners are clipped smoothly');
assert.ok(html.includes('id="bgPanelOpacity" type="range" min="0"')
  && html.includes('id="bgEditorOpacity" type="range" min="0"')
  && windowBackground.includes('clamp(cfg.panelOpacity, 0, 100')
  && windowBackground.includes('clamp(cfg.editorOpacity, 0, 100'),
  'panel and editor opacity can be lowered to 0%');
assert.ok(app.includes('seg._previewRetry') && app.includes('loadContextForSegment(seg, index).catch'),
  'the first segment retries preview context once so its info is not lost');
assert.ok(css.includes('backdrop-filter: none !important')
  && windowBackground.includes('glass-low-alpha')
  && windowBackground.includes('Number(cfg.panelOpacity) <= 25'),
  'persistent glass surfaces avoid live backdrop filters at low opacity');
assert.ok(html.indexOf('class="rail-section hits-section"') < html.indexOf('class="rail-section context-rail"'),
  'memory hits stay above the rail context card');
assert.ok(confirmCoordinator.includes('async function run(state)')
  && !confirmCoordinator.includes('invokeEngineApi("confirmSegment"'),
  'confirm watchdog verifies read-only and never issues a second confirm');
assert.ok(confirmCoordinator.includes('normalizeConfirmText'), 'watchdog compares plain target before reporting a conflict');
assert.ok(confirmCoordinator.includes('const watchdogs = new Map()'), 'confirm coordinator owns watchdog state');
assert.ok(writeBackMod.includes('row-action-result'), 'native row status events handled');
assert.ok(app.includes('function lookupCurrentWord('), 'Ctrl+D lookup wired');
assert.ok(html.includes('id="concordanceOverlay"'), 'concordance overlay markup present');
assert.ok(html.includes('id="helpOverlay"'), 'shortcut help overlay markup present');
assert.ok(allow.methods.includes('concordanceReq'), 'concordance engine API allowed');
assert.ok(allow.methods.includes('openFindReplace'), 'find/replace engine API allowed');
assert.match(autoreplace, /buildCandidate/, 'Japanese variable replacement helper present');
assert.match(app, /buildAutoreplaceHit/, 'AR enhanced hit wired');
assert.ok(allow.methods.includes('filterReq'), 'native filter API allowed');
assert.ok(allow.methods.includes('filterState'), 'read-only native filter state API allowed');
assert.ok(allow.methods.includes('clearFilterReq'), 'native filter clear API allowed');
assert.ok(allow.methods.includes('termEntryReq'), 'term entry edit API allowed');
assert.ok(allow.methods.includes('termDetailReq'), 'TB detail API allowed');
assert.ok(app.includes('termDetailReq') || hitsDetail.includes('termDetailReq'), 'TB detail uses termDetailReq');
assert.ok(app.includes('id="hitMenu"') || fs.readFileSync(path.join(root, 'workspace', 'index.html'), 'utf8').includes('id="hitMenu"'), 'TB right-click menu present');
assert.ok(app.includes('moveTargetCaret'), 'arrow keys navigate target lines');
assert.ok(settingsActions.includes('tbShowLanguages'), 'TB detail display settings present');
assert.ok(settingsActions.includes('qaRulesEdit'), 'QA rules open in a dedicated editor window');
assert.ok(app.includes('termHighlightTerms'), 'TB terms highlight source and target');
assert.ok(termHighlight.includes('termsForSide')
  && termHighlight.includes('side === "src" ? hit.src : hit.tgt')
  && termHighlight.includes('updateRoot')
  && termHighlight.includes('pending.roots')
  && editorInput.includes('scheduleTermHighlights({ targetOnly: true, root: el, side: "tgt" })')
  && punctuationView.includes('compositionend'),
  'TB terms are side-specific and target typing updates only the edited root');
assert.ok(hitsDetail.includes('tmDiffHtml'), 'TM detail shows source diff');
assert.ok(hitMenu.includes('termDeleteReq'), 'term delete API is wired');
assert.ok(app.includes('appConfirm'), 'destructive actions use in-app confirmation');
assert.ok(app.includes('hitsManager') && app.includes('hitsManager.isCurrent(request)')
  && app.includes('hitsManager.matches(request, polled.value)')
  && hitsManager.includes('function matches'),
  'row-correlated hit responses and stale request cleanup are guarded');
assert.ok(app.includes('moveTargetCaret'), 'arrow keys only navigate editor lines');
assert.ok(app.includes('data-setting') || fs.readFileSync(path.join(root, 'workspace', 'index.html'), 'utf8').includes('data-setting'), 'more menu items point at settings rows');
assert.ok(allow.methods.includes('activateRow'), 'hits activate the memoQ row first');
assert.ok(allow.methods.includes('refreshRowCacheByRow'), 'status refresh can bypass row cache');
assert.ok(writeBackMod.includes('已提交第') && writeBackMod.includes('selectSegment(next.no, "auto-advance")')
  && !app.includes('}, 1100);'),
  'Ctrl+Enter confirm advances immediately without the old 1100ms delay');
assert.ok(hitsView.includes('hit-filter-count'), 'TM/TB/AR filter counts rendered');
assert.ok(html.includes('filterInfo'), 'filter bar has a full-document filter status slot');

// 状态分类过滤（2.0.5）：恰好五个分类，旧的关注/审校/完成移除；
// 命中来自整份文档扫描，旧结果由序号守卫丢弃；清除后恢复全文骨架。
const filtersStart = html.indexOf('<div class="filters" id="filters"');
const filtersEnd = filtersStart >= 0 ? html.indexOf('</div>', filtersStart) : -1;
const filtersHtml = filtersStart >= 0 && filtersEnd > filtersStart
  ? html.slice(filtersStart, filtersEnd) : '';
const filterKeys = Array.from(filtersHtml.matchAll(/data-filter="([^"]+)"/g)).map((m) => m[1]);
assert.deepStrictEqual(filterKeys, ['all', 'unstarted', 'edited', 'confirmed', 'r1', 'r2', 'rejected'],
  'seven status categories: 全部/未开始/编辑/确认/R1/R2/拒绝');
assert.ok(!/data-filter="(attention|review|done)"/.test(html), 'legacy 关注/审校/完成 categories are removed');
assert.ok(filtersHtml.includes('>全部<') && filtersHtml.includes('>未开始<') && filtersHtml.includes('>编辑<')
  && filtersHtml.includes('>确认<') && filtersHtml.includes('>R1<') && filtersHtml.includes('>R2<')
  && filtersHtml.includes('>拒绝<'),
  'category labels match the requested seven buttons');
assert.ok(!filtersHtml.includes('关注') && !filtersHtml.includes('审校') && !filtersHtml.includes('完成'),
  'category bar no longer shows 关注/审校/完成');
assert.ok(filtersHtml.includes('aria-pressed') && filtersHtml.includes('role="group"'),
  'category buttons keep accessible pressed state');
const fullFilter = fs.readFileSync(path.join(root, 'workspace', 'full-filter.js'), 'utf8');
assert.ok(fullFilter.includes("statuses: ['confirmed']") && fullFilter.includes("['reviewer1']")
  && fullFilter.includes("['reviewer2']") && fullFilter.includes("['rejected']"),
  'five categories map to the existing normalized statuses');
// 2.0.5 正常路径：五分类 → memoQ 原生 filterSet.status 枚举（camelCase）。
assert.ok(fullFilter.includes("nativeStatuses: ['trConfirmed']")
  && fullFilter.includes("nativeStatuses: ['r1Confirmed']")
  && fullFilter.includes("nativeStatuses: ['r2Confirmed']")
  && fullFilter.includes("nativeStatuses: ['rejected']"),
  'five categories map to memoQ native filterSet.status enums');
assert.ok(fullFilter.includes('categoryNativeStatuses') && fullFilter.includes('statusNos')
  && fullFilter.includes('statusSource'),
  'full-document filter model consumes native filter row numbers');
assert.ok(fullFilter.includes('loadNativeStatus') && fullFilter.includes('missing-native-status-loader'),
  'full-document filter model can load native status hits');
assert.ok(fullFilter.includes('superseded') && fullFilter.includes('runState.seq'),
  'full-document filter drops stale async results with a sequence guard');
// Full-filter wiring is exercised by tests/test_filter_runtime.js, not by a
// source-string assertion here.
assert.ok(filterNative.includes('requestNativeStatusFilter') && app.includes('loadStatusFilterHits'),
  'status categories call the native filter and map rangesByRowIds to segment numbers');
assert.ok(filterNative.includes('"filterState"') && app.includes('filterNativeStatusHits'),
  'native filter results are polled through filterState and kept for local status patches');
assert.ok(app.includes('function noteFilterStatusChange(no, status, authoritative)')
  && filterRun.includes('authoritative === true')
  && writeBackMod.includes('noteFilterStatusChange(live.no, "rejected", true)')
  && engineEvents.includes('noteFilterStatusChange(seg.no, mapped, true)'),
  'only authoritative local confirm/reject may prune the complete native filter hit set');
assert.ok(app.includes('clearNativeStatusFilter') && app.includes('filterNativeStatusActive'),
  'workspace tracks and clears the engine native filter state');
assert.ok(filterView.includes('statusFallback') && filterView.includes('回退全文扫描'),
  'a failed native status filter must label the scan fallback, not masquerade as native');
assert.ok(engineSyncMod.includes('getFilterNativeStatusActive() || getFilterNativeStatusBusy()')
  && engineSyncMod.includes('listed.value.filtered'),
  'filtered listRows totals never overwrite the document skeleton total');
// 扫描兜底只在原生不可用/失败时使用；正常状态分类不再整篇 rowStatuses 扫描。
assert.ok(app.includes('function loadFullStatusIndex') && app.includes('rowStatuses')
  && app.includes('FILTER_STATUS_CHUNK'),
  'fallback status scan still exists for native-unavailable cases');
const statusLoaderStart = filterNative.indexOf('async function loadStatusFilterHits');
const statusLoaderEnd = filterNative.indexOf('    return {', statusLoaderStart);
const statusLoaderBody = statusLoaderStart >= 0 && statusLoaderEnd > statusLoaderStart
  ? filterNative.slice(statusLoaderStart, statusLoaderEnd) : '';
assert.ok(statusLoaderBody.includes('requestNativeStatusFilter'),
  'native status filter is the normal category path');
assert.ok(statusLoaderBody.indexOf('requestNativeStatusFilter')
  < statusLoaderBody.indexOf('loadFullStatusIndex'),
  'full rowStatuses scan is only reached after the native filter attempt fails');
assert.ok(filterRun.includes('async function loadFullTextCorpus') && filterRun.includes('scanRows'),
  'source/target filtering scans the whole document corpus once');
assert.ok(app.includes('function runDocumentFilter') && filterRun.includes('filterTextCorpus'),
  'workspace has one debounced full-document filter driver');
assert.ok(filterGlueMod.includes('state.statusFilter') && !app.includes('state.filter === "attention"'),
  'workspace status filter state replaces the old local category filter');
assert.ok(app.includes('function visibleSegments') && app.includes('filterHits[i] - 1'),
  'segment list renders full-document hit row numbers');
assert.ok(filterRun.includes('function applyDocumentFilterResult') && filterRun.includes('filterSavedScrollTop'),
  'clearing the filter restores the full scaffold and scroll position');
assert.ok((app + filterRun).includes('正在请求 memoQ 状态过滤') && (app + filterRun).includes('正在读取全文') && (app + filterRun).includes('aria-busy'),
  'category/text filtering shows an explicit loading state with the data source');
assert.ok(!app.includes('loadAllFilteredRows') && !app.includes('scheduleNativeFilter')
  && !app.includes('waitNativeFilterState'),
  'old startRows/reload filter strategy is gone; full-document hits drive the list');
assert.ok(!app.includes('function syncNativeFilterInfo'),
  'filter info reports the full-document result, not the native grid count');
assert.ok(pageMeta.includes('host.projectInfo'), 'page header prefers real project metadata');
assert.match(css, /body\.theme-blue[\s\S]*background-image/, 'blue theme has its own ambient background');
assert.match(css, /body\.theme-violet[\s\S]*background-image/, 'violet theme has its own ambient background');
assert.match(css, /body\.theme-warm[\s\S]*background-image/, 'warm theme has its own ambient background');
assert.ok(updateCenter.includes('function openUpdateOverlay'), 'update results use an in-app overlay');
assert.ok(!app.includes('window.confirm'), 'update flow no longer uses native confirm');
assert.ok(updateCenter.includes('function updateDeferUntil'), 'update reminders can be deferred for a day');
assert.ok(html.includes('updateOverlay') && html.includes('updateDownload'), 'update overlay has download/skip controls');
assert.ok(html.includes('id="updateTomoshi"') && updateCenter.includes('tomoshi: !!withTomoshi'), 'update overlay offers Tomoshi and forwards the opt-in flag');
assert.ok(html.includes('tag-profile.js'), 'project tag profile module is loaded');
assert.ok(html.includes('bgIntensity') && html.includes('bgEdgeOnly') && html.includes('bgPanelOpacity'), 'background intensity/blur/dim/panel/scope controls are exposed');
assert.ok(html.includes('data-outer="paper"') && html.includes('data-outer="mist"') && html.includes('data-outer="graphite"'), 'paired outer themes are exposed');
assert.ok(html.includes('data-editor="follow"'), 'editor theme can follow the outer theme');
assert.ok(html.includes('id="tagPalette"') && html.includes('value="jade"'), 'Tag palette selector is exposed');
assert.ok(html.includes('workspace-backdrop'), 'the engine UI has a dedicated background layer');
assert.ok(css.includes('.workspace-backdrop'), 'the background layer is painted below the app but above the page canvas');
assert.ok(tagProfile.includes('resolveProfile'), 'tag profile remains available');
assert.ok(html.includes('filter-query.js') && html.includes('filterConditionList'), 'stacked filter UI and pure matcher are wired');
assert.ok(html.includes('jumpPopover') && html.includes('jumpInput') && html.includes('jumpBtn'), 'Ctrl+G uses an in-app jump popover and visible entry');
assert.ok(jumpDialog.includes('jumpToRows') && allowJson.includes('jumpToRows'), 'long-document jump uses the atomic jumpToRows API');
assert.ok(segmentDetail.includes('Number(candidate.no) !== Number(seg.no)'), 'detail reads cannot overwrite the selected row identity');
assert.ok(rowSwitchOrchestrator.includes('function beginRequest') && rowSwitchOrchestrator.includes('function invalidate')
  && html.includes('row-switch-orchestrator.js') && segSelectMod.includes('rowSwitch.begin(getSegments()[idx])'),
'row selection and request lifecycle has a dedicated owner');
assert.ok(segmentDetail.includes('deps.rowSwitch.isCurrent(selection, detailRequest)')
  && segmentDetail.includes('cacheCandidate') && !segmentDetail.includes('deps.detailGate'),
'stale detail responses cannot complete rows or poison the detail cache');
assert.ok(app.includes('documentRowTotal = Number(listed.value.total)'), 'workspace tracks the real document row total');
assert.ok(!app.includes('if (info && info.engineVisible) await refreshWorkspaceFromEngine()'), 'hidden Engine still polls for real rows');
assert.ok(html.includes('data-settings-section') && html.includes('settingsLineLimit') && html.includes('settingsCompareMode'), 'settings uses grouped sections and word-limit controls');
{
  const fontDecls = [...css.matchAll(/font-family:\s*([^;]+)/g)].map((m) => String(m[1] || '').trim());
  assert.ok(fontDecls.length > 0 && fontDecls.every((decl) => decl.includes('var(--font-')),
    'every CSS font-family goes through a settings font token');
}
assert.ok(fontSettings.includes('FONT_SETTINGS_KEY') && fontSettings.includes('byLang')
  && fontSettings.includes('function applyFontSettings') && fontSettings.includes('fontLanguageTitle')
  && html.includes('uiFontCustom') && html.includes('sourceFontCustom') && html.includes('targetFontCustom'),
  'fonts are stored by language and reused in either pane via custom-friendly selects');
assert.ok(html.includes('punctTipToggle') && punctuationView.includes('punctTipEnabled'),
  'punctuation conversion popup has a visibility switch');
assert.ok(panelsMod.includes('visual.line < visual.total - 1'),
  'ArrowUp/Down measures the target text itself, not a grid-stretched cell height');
assert.ok(app.includes('function ensureSegmentVisible') && app.includes('segListUserScrollAt')
  && app.includes('revealSegmentInList') && punctuationView.includes('rect.height * 0.52'),
  'selection/jump keeps the active row visible and space markers center in the text line');
assert.ok(hitsView.includes('hit-tb') && hitsDetail.includes('detail-tb'),
  'TB hits show their termbase name in the list and detail');
assert.ok(termEditor.includes('首次使用 Ctrl+Q') && termEditor.includes('if (!memory || !memory.guid)')
  && termEditor.includes('term-pick-tb'),
  'first Ctrl+Q asks for a termbase instead of silently using the primary TB');
assert.ok(app.includes('function adjacentVisibleSegment') && panelsMod.includes('moveTargetCaret(delta, caretX)'),
  'single-visual-line target arrows fall through to the adjacent segment');
assert.ok(termEditor.includes('term-quick-result') && termEditor.includes('afterTermMutation();')
  && !termEditor.includes('refreshWorkspaceFromEngine')
  && hitsManager.includes('function afterTermMutation'),
  'term add/edit/quick-add/delete invalidate locally without rebuilding the workspace');
assert.ok(app.includes('afterTermMutation.timer') && termEditor.includes('termBaseDisplayName(fallback)')
  && !termEditor.includes('(fallback && fallback.meta)') && css.includes('font: 8px/1.35 var(--font-ui)'),
  'term edit shows the TB name and keeps a single local mutation timer');
assert.ok(allow.methods.includes('invalidateHits')
  && app.includes('if (invalidate || force)')
  && app.includes('{ background: false, force: true, invalidate: true }')
  && hitsManager.includes('deps.cache.delete') && hitsManager.includes('deps.refreshTimers.delete'),
  'term mutations invalidate only the current frontend row and its Engine raw hits before reload');
assert.ok(app.includes('function jumpSelectTarget') && app.includes('jumpSelectTarget(target)'),
  'jump uses one selection path and does not rely on stale virtual-row state');
assert.ok(filterRun.includes('revealSegmentInList(current.no, "center")'),
  'clearing a filter recenters the list on the still-focused row');
assert.ok(app.includes('const total = Math.max(Number(virtualTotal) || 0, Number(documentRowTotal) || 0)')
  && engineSyncMod.includes('if (getDocumentRowTotal() > getSegments().length) ensureVirtualScaffold()'),
  'a first 100-row window expands to the real document total before scrolling/jumping');
assert.ok(app.includes('singleLine') && segListMod.includes('sourceInlineHtml(s, "seg-tag", true)')
  && segListMod.includes('targetInlineHtml(s, "seg-tag", true)') && css.includes('height: 64px'),
  'left segment list never renders source line breaks and keeps a fixed row height');
assert.ok(app.includes('segProgrammaticScrollUntil') && app.includes('function updateSegReturn'),
  'programmatic scroll is distinguished from user scroll and off-screen selection can be restored');
assert.ok(html.includes('tourLayer') && onboardingTour.includes('const TOUR_KEY') && html.includes('replayTour')
  && main.includes('engine-document-opened') && engineEvents.includes('engine-document-opened'),
  'first-run tour has a settings replay entry and document opens auto-load the workspace');
assert.ok(bootGlueMod.includes('getOnboardingTourController')
  && onboardingTour.includes('function create(deps)') && onboardingTour.includes('steps: tourSteps'),
  'onboarding tour is extracted into onboarding-tour.js with a thin app wrapper');
assert.ok(onboardingTour.includes('settings.hidden = true') && onboardingTour.includes('positionTour();')
  && !css.includes('transition: left .18s ease'),
  'replay returns to the workspace and the spotlight positions without a slide transition');
assert.ok(onboardingTour.includes('const DETAILED_TOUR_STEPS') && onboardingTour.includes('TOUR_MODE_KEY')
  && onboardingTour.includes('switchTourMode') && html.includes('id="tourSwitch"')
  && html.includes('id="tourFeatures"') && html.includes('id="tourChapter"')
  && onboardingTour.includes('const TOUR_ICONS') && css.includes('.tour-fi')
  && (onboardingTour.match(/chapter: "0[1-6] ·/g) || []).length === 14
  && css.includes('.tour-features') && css.includes('.tour-chapter')
  && !onboardingTour.includes('350ms') && !html.includes('350ms'),
  'detailed onboarding is the default, switches to the four-step tour, and keeps copy free of timing trivia');
assert.ok(onboardingTour.includes('if (event.key === "Escape")') && onboardingTour.includes('advanceTour(-1)'),
  'the onboarding tour closes with Escape and supports back/forward');
assert.ok(html.includes('id="showContextCard"') && html.includes('id="showDictCard"')
  && app.includes('show_context_card') && app.includes('show_dict_card')
  && app.includes('applyWorkspaceCardVisibility'),
  'context and dictionary cards have persisted visibility toggles (dictionary defaults off)');
assert.ok(targetCaret.includes('const offset = delta < 0 ? String(target.textContent || "").length : 0')
  && editorRenderMod.includes('seg._focusAtLastLine'),
  'ArrowUp across rows lands on the previous row last visual line');
assert.ok(segSelectMod.includes('scheduleLiveQaLint(chosen, 320)')
  && qaIntelligence.includes('terms: qaTermsFromHits()')
  && app.includes('scheduleLiveQaLint(seg, 0)'),
  'QA reruns on segment switch and receives the latest TB hits');
assert.ok(html.includes('class="rail-section context-rail"') && app.indexOf('const previous = []') >= 0
  && !app.includes('after.forEach((item, i) => add(item, "后 "')
  && app.includes('if (row.speaker) seg.speaker = String(row.speaker)')
  && app.includes('renderContext();'),
  'context shows only previous same-speaker rows, with preview speaker propagated');
assert.ok(preload.includes('downloadUpdate') && preload.includes('onUpdateProgress')
  && main.includes('host:download-update') && main.includes('sha256') && html.includes('updateProgress'),
  'updates download, verify SHA256 and install silently with visible progress');
assert.ok(main.includes('const stamp =') && main.includes('Serapi-Setup-${version}-${stamp}')
  && main.includes("app.getPath('downloads')") && main.includes("code: 'permission'")
  && updateCenter.includes('workspace.toast.update_download_failed') && updateCenter.includes('workspace.toast.update_download_blocked'),
  'update downloads use a unique .part target and fall back to userData/Downloads; permission failure opens the release page');
assert.ok(app.includes('queueRemoteContentRows') && app.includes('applyRemoteSegment')
  && app.includes('scheduleRemoteHitsInvalidation') && engineSyncMod.includes('workspace.toast.remote_conflict'),
  'remote rows patch locally and invalidate TM hits without a full refresh');
assert.ok(app.includes('VIRTUAL_BLOCK_TTL_MS') && app.includes('virtualBlockStale')
  && app.includes('existing && (existing._dirty || existing._userEdited)'),
  'loaded blocks get a freshness TTL and never overwrite a local draft');
assert.ok(html.includes('id="connState"') && html.includes('memoQ 未连接')
  && app.includes('function setConnectionState(') && app.includes('setConnectionState(true)')
  && !html.includes('ev_0030_alice') && !html.includes('>3 / 2,150<')
  && !html.includes('id="qaCount">3<') && !html.includes('id="hitCount">20<')
  && !html.includes('原文 · 日本語'),
  'welcome shell starts disconnected and contains no demo rows or fake counters');
assert.ok(app.includes('function maybeAutoUpdateCheck') && updateCenter.includes('Check once on every launch')
  && html.includes('updateNotes') && main.includes('releaseSummary') && main.includes('notes: releaseSummary'),
  'update checks run on every launch and the popup shows the release summary');
assert.ok(main.includes('fetchReleaseFeed') && main.includes('releases.atom')
  && main.includes('fetchLatestRelease') && main.includes('UPDATE_CACHE_PATH')
  && main.includes('retryAt') && preload.includes('checkUpdate: (options)'),
  'updates use feed-first cache and expose rate-limit reset details');
assert.ok(main.includes('if (updateInstaller(feedRelease))')
  && main.includes('if (feedRelease)')
  && main.includes('fetchReleaseApi()'),
  'Atom release entries without a checksum line fall back to GitHub API asset digests');
assert.ok(main.includes('If-None-Match') && main.includes('apiEtag')
  && main.includes('res.status === 304') && main.includes('apiLastModified'),
  'GitHub API release checks use ETag/Last-Modified validators');
assert.ok(main.includes('cacheFresh && !force') && main.includes('Do not let it suppress'),
  'the update cache is a network-failure fallback, not a release-delay cache');
assert.ok(similarView.includes('if (drawer && drawer.hidden) return;'),
  'closed similar drawer does not build pattern candidates during a jump');
assert.ok(app.includes('rangeOverlapsTerm') && css.includes('text-decoration: underline solid')
  && css.includes('background-color: rgba(196, 124, 74, .10)')
  && css.includes('::highlight(serapi-term-tgt)'),
  'full punctuation moves to underline, half keeps its warm wash, terms use a color wash');
assert.ok(html.includes('hitOrder') && app.includes('hit_order'), 'TM/TB order is configurable');
assert.ok(html.includes('hitInsertMode') && app.includes('hit_insert_mode')
  && app.includes('function wholeInsertMode') && app.includes('function insertWholeTextAtTarget')
  && app.includes('function insertWholeTokensAtTarget')
  && hitInsert.includes('h.type === "TM" && wholeInsertMode() === "replace"'),
  'TB keeps caret/selection insertion while TM owns whole-sentence mode');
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
assert.ok(editorRenderMod.includes('function updateEditorLimitHint') && editorRenderMod.includes('over-limit') && !app.includes('function updateEditorLimitHint'), 'over-limit lines get inline feedback from editor-render owner');
assert.ok(app.includes('paneSelectionMemory') && app.includes('selectionchange')
  && termEditor.includes('selectedTextIn(".source-text") || paneSelectionMemory.source')
  && termEditor.includes('selectedTextIn(".target-text") || paneSelectionMemory.target'),
  'Ctrl+E and Ctrl+Q remember selections from both panes');
assert.ok(!html.includes('paneSelectionBar') && !app.includes('updatePaneSelectionBar')
  && app.includes('function clearPaneSelections')
  && app.includes('target.closest(".source-text, .target-text, #editorActions")'),
  'the selection bar is removed; toolbar and pane clicks preserve both pane selections');
assert.ok(app.includes('function insertTargetLineBreak') && editorInsert.includes('lineRuns.splice') && app.includes('focusTargetLine'), 'Enter splits a target line into a new editor row');
assert.ok(panelsMod.includes('event.key !== "Backspace"'), 'Backspace at a line start merges into the previous line');
assert.ok(editorRenderMod.includes('source-only')
  && (editorRenderMod.includes('code-row:not(.source-only)') || editorRenderMod.includes('b-target-line')),
  'source-only alignment rows never create trailing target newline tags in editor-render');
assert.ok(editorRenderMod.includes('requestAnimationFrame(updateSplitHandle)'),
  'editor splitter follows content/layout changes');
assert.ok(app.includes('syncTargetEditorLayout();'),
  'splitter drag re-measures the absolute target overlay in the same frame');
assert.ok(pageMeta.includes('languageName(srcLang)') && pageMeta.includes('col-label.source'), 'source/target language labels follow page metadata');
assert.ok(segmentDetail.includes('Plain selection/auto-advance must never focus') && segmentDetail.includes('detail = await readDetail();'), 'selecting/auto-advancing reads rows before any Engine activation');
assert.ok(targetCaret.includes('const rows = Array.from(document.querySelectorAll("#codePane .code-row"))') && app.includes('moveTargetCaret'), 'Arrow keys move between paired code rows');
assert.ok(html.includes('id="tmReturn"') && app.includes('function tmHitSameDocument')
  && hitsView.includes('data-hit-jump') && app.includes('function restoreTmReturn')
  && app.includes('← 回到先前段') && !html.includes('id="tmCompare"')
  && app.includes('if (options && options.documentChanged) {') && app.includes('hitsView.cancelPendingJump();'),
  'same-document TM hits expose a jump action and a single return-to-origin button');
assert.ok(css.includes('.segments > .tm-return,'), 'return button must sit above the segments reading scrim');
assert.ok(targetCaret.includes('candidate.classList.contains("source-only")')
  && targetCaret.includes('for (let i = index + delta; i >= 0 && i < rows.length; i += delta)')
  && editorRenderMod.includes('const lastLine = targetRows.length'),
  'arrow navigation skips source-only scaffold rows and focuses editable target bounds');
assert.ok(targetCaret.includes('function focusTargetLineAtX') && targetCaret.includes('caretViewportX')
  && panelsMod.includes('_focusX') && targetCaret.includes('caretRangeFromPoint')
  && targetCaret.includes('placeCaretAtPoint') && targetCaret.includes('moveVisualLine')
  && panelsMod.includes('moveTargetVisualLine'),
  'cross-row/segment arrow navigation preserves the caret viewport x via DOM hit-testing');

assert.ok(punctuationView.includes('function sameHighlightRanges') && punctuationView.includes('function updateCssHighlight')
  && punctuationView.includes('function reconcilePunctuationOverlay') && punctuationView.includes('scheduleHighlightView'),
  'highlight passes reuse unchanged ranges and reconcile overlay nodes');
assert.ok(f9Insert.includes('data-f9-insert') && f9Insert.includes('range.insertNode(wrapper)')
  && f9Insert.includes('caret.setStartAfter(inserted)'),
  'F9 inserts inside the target line and places the caret after the pill');
assert.ok(hitsDetail.includes('function hitDetailTokensMatch')
  && hitsDetail.includes('hitDetailFallback(hit, "src")')
  && hitsDetail.includes('filter((token) => token && token.t === "text")'),
  'TM detail validates text tokens and keeps tag/newline rendering');
assert.ok(punctuationCore.includes('function isSpaceChar') && punctuationCore.includes('function punctReplacement')
  && punctuationCore.includes('function punctKind') && punctuationCore.includes('cp >= 0xff01 && cp <= 0xff5e')
  && punctuationCore.includes('PUNCT_FULL') && punctuationCore.includes('，') && punctuationCore.includes('\\u00a0'),
  'punctuation covers CJK/ASCII long tail and NBSP, with full/half conversion');
assert.ok(punctuationView.includes('requestAnimationFrame(deps.syncTargetEditorLayout)')
  && punctuationView.includes('window.addEventListener("resize"'),
  'target overlay re-measures after resize/fullscreen');
assert.ok(hitsCore.includes('function hitIdentity') && app.includes('restoreSelectedHit(preserveSelectedKey)')
  && hitsView.includes('function updateRows') && hitsView.includes('lastSignature'),
  'TM hits preserve selection and reconcile rows without full repaint');
assert.ok(hitsDetail.includes('TM target symbols may omit')
  && hitsDetail.includes('!usedSource.has(candidate)'),
  'TM insert maps tag-stripped target symbols back to source tags');
assert.ok(editorInsert.includes('Programmatic/clipboard insertion must not depend')
  && editorInsert.includes('without any visual layer until the next render')
  && targetSel.includes('schedulePunctuationView();'),
  'programmatic paste/insert explicitly repaints punctuation');
assert.ok(punctuationView.includes('updateCssHighlight("quote-pair", [])')
  && css.includes('::highlight(quote-pair)') && css.includes('background-color: transparent;'),
  'paired quotes are quiet by default; only unpaired/error quotes are marked');
assert.ok(punctuationView.includes('activeSeg._detailLoading'),
  'provisional segment render does not paint a second highlight pass');
assert.ok(panelsMod.includes('beforeinput'),
  'route B preserves line blocks and supports one-step delete undo');
assert.ok(hitsDetail.includes('h.detail && typeof h.detail === "object"')
  && hitsDetail.includes('sourceLang: getProjectInfo().sourceLang')
  && hitsDetail.includes('h.detail'),
  'TB detail reuses hit metadata before requesting the old endpoint');
assert.ok(concordanceView.includes('concordanceHighlightHtml') && concordanceView.includes('ci-hit') && concordanceView.includes('cd-meta-grid')
  && concordanceView.includes('cd-file') && !concordanceView.includes('匹配 <b>'), 'concordance prioritizes editor/time/project/TM file over match rate');
assert.ok(html.includes('concordance-body') && html.includes('concordance-detail') && html.includes('concordanceDirection'), 'concordance uses the approved split results/detail layout');
assert.ok(concordanceView.includes('concordanceTokenHtml') && concordanceView.includes('renderTagPill(run, deps.tagRuleFor(run.token), pairInfo.get(tk), true)'), 'concordance tags reuse the editor tag rendering');
assert.ok((app + overlayBindings).includes('openAssetCapture();') && !(app + overlayBindings).includes('else lookupCurrentWord();'), 'Ctrl+D captures a personal asset instead of dictionary lookup');
assert.ok(!termsAdd.includes('newTermApi') && !termsAdd.includes('termContextReq = function'), 'terms_add must not shadow the working term context API');
assert.ok(app.includes('function loadMoreSegments') && app.includes('initSegmentScrollLoader'), 'segment list loads adjacent windows near scroll edges');
assert.ok(workspacePrefs.includes('QUICK_TERM_MAP_KEY') && workspacePrefs.includes('quickTermProjectKey')
  && workspacePrefs.includes('readQuickTermMap') && workspacePrefs.includes('rememberQuickTerm')
  && !workspacePrefs.includes('storage.setItem(QUICK_TERM_KEY')
  && workspacePrefs.includes('storage.removeItem(QUICK_TERM_KEY)'),
  'Ctrl+E/Ctrl+Q termbase memory is strictly project-scoped with one-time migration');
assert.ok(segmentDetail.includes('detailFirstEditable') && segmentDetail.includes('seg._detailLoading = false;')
  && segmentDetail.includes('if (!localEditing) deps.renderEditor(seg);'),
  'segment metadata and QA no longer block the first editable render');
assert.ok(allowJson.includes('"windowRows"') && app.includes('function loadVirtualBlock'), 'viewport scroll loads row blocks through windowRows');
assert.ok(app.includes('function enableVirtualRows') && app.includes('function loadVirtualBlock'), 'server-side row model with block cache exists');
assert.ok(engineSyncMod.includes('A later listRows may report the document total')
  && engineSyncMod.indexOf('A later listRows may report the document total') < engineSyncMod.indexOf('const signature = rowsSignature(rows);'),
  'late document totals install the full virtual scaffold before signature short-circuit');
assert.ok(app.includes('function ensureVirtualScaffold') && app.includes('ensureVirtualScaffold();'),
  'a smaller snapshot cannot replace an existing full virtual scaffold');
assert.ok(app.includes('function renderVirtualEditor') && editorRenderMod.includes('段加载中'), 'unloaded rows render a skeleton editor');
assert.ok(engineSyncMod.includes('Scrolling only loads data around the viewport') && !engineSyncMod.includes('virtualSelectionLockNo'), 'scrolling never changes the focus row');
assert.ok(virtualBlock.includes('focusWasVirtual') && virtualBlock.includes('Do not re-render a normal editor'), 'background block loads do not steal the editor caret');
assert.ok(app.includes('virtualBlockPromises') && tagRender.includes('pointerover'), 'in-flight block sharing and pointer prefetch are wired');
assert.ok(app.includes('makeVirtualPlaceholder') && segListMod.includes('seg-skeleton'), 'unloaded rows keep row numbers and show skeleton content');
assert.ok(virtualBlock.includes('virtualLoadedBlocks') && virtualBlock.includes('VIRTUAL_BLOCK_SIZE'), 'row block cache is bounded/evictable');
assert.ok(app.includes('const VIRTUAL_BLOCK_SIZE = 100'), 'row block size is the measured 100-segment value');
assert.ok(virtualBlock.includes('virtualLoadedBlocks.size > 8'), 'row cache keeps a bounded eight-block window');
assert.ok(app.includes('virtualPriorityUntil') && app.includes('pointerdown'), 'selection/prefetch priority is wired');
assert.ok(app.includes('virtualBlockPromises'), 'concurrent block requests are shared');
assert.ok(app.includes('Seed the document identity on first load') && app.includes('currentDocumentUrl = engineUrl'), 'first load seeds document URL before periodic refresh');
assert.ok(engineSyncMod.includes('Re-activate the existing scaffold') && engineSyncMod.includes('getSegments().some((seg) => seg._virtual)'), 'reload re-activates the full virtual scaffold');
assert.ok(app.includes('boot binds listeners before empty state') || (bootGlueMod.indexOf('initSegmentScrollLoader();') < bootGlueMod.indexOf('await loadWorkspaceSnapshot();') && bootGlueMod.indexOf('initSplitter();') < bootGlueMod.indexOf('await loadWorkspaceSnapshot();')), 'boot binds listeners before empty state');
assert.ok(app.includes('paneSelectionRanges') && app.includes('CSS.highlights') && css.includes('::highlight(serapi-source-memory)'), 'source/target selections are retained visually');
assert.ok(html.includes('id="bgEditorOpacity"') && windowBackground.includes('editorOpacity') && windowBackground.includes('--editor-alpha'), 'background controls expose panel/editor transparency');
assert.ok(filterRun.includes('function applyDocumentFilterResult') && filterRun.includes('prefetchFilteredBlocks'),
  'filtered hits can load and render across the whole document');
assert.ok(jumpDialog.includes('withTimeout') && app.includes('jumpBusy')
  && jumpDialog.includes('setDocumentRowTotal(Math.max(Number(getDocumentRowTotal()) || 0, target))')
  && !app.includes('段号超出范围（共 ${max} 段）'),
  'jump times out, cannot re-enter, and does not reject a real target against a stale total');
assert.ok(allowJson.includes('jumpToRow'), 'jumpToRow is allowed by the Engine API allowlist');
const detailStart = segmentDetail.indexOf('async function loadSegmentDetail');
const detailEnd = segmentDetail.indexOf('async function', detailStart + 1);
const detailBody = detailStart >= 0 && detailEnd > detailStart ? segmentDetail.slice(detailStart, detailEnd) : '';
assert.ok(detailBody && !detailBody.includes('invokeEngineApi("activateRow"'), 'loadSegmentDetail never activates the Engine row for auto selection');
assert.ok(jumpDialog.includes('jumpToRow'), 'explicit jump keeps Engine activation available');
assert.ok(app.includes('function applyFilterConditions') && app.includes('function renderFilterChips'), 'filter conditions render and apply');
assert.ok(tagRender.includes('SerapiRuns.toLines'), 'the editor converts list-row flat runs to lines');
assert.ok(tagProfile.includes('resolveProfile') && tagProfile.includes('projectKeyFromUrl'), 'tag profile exposes layered resolution and project keys');
assert.ok(app.includes('function insertTargetLineBreak'), 'Enter inserts a visual/token line break in the target editor');
assert.ok(app.includes('hitsCache'), 'TM/TB hits are reused briefly instead of refetched on every focus');
assert.ok(app.includes('hitsLoading') && hitsView.includes('正在读取记忆与术语'), 'TM/TB pane shows a loading state instead of the empty message');
assert.ok(app.includes('hitsLoadingKey'), 'an in-flight TM/TB request is not restarted by the 3s workspace refresh');
assert.ok(segmentDetail.includes('Start the slow TM/TB request alongside'), 'TM/TB starts in parallel with segment detail work');
assert.ok(segListMod.includes('const previousTop = listEl ? listEl.scrollTop')
  && segListMod.includes('previousTop + nextTop - anchorOffset'),
  'list re-renders preserve the viewport anchor across status/block refreshes');
assert.ok(app.includes('SEG_WINDOW_THRESHOLD') && app.includes('function renderSegmentWindow')
  && app.includes('segRowHeights') && segListMod.includes('seg-spacer')
  && app.includes('function scrollSegmentListTo') && app.includes('segRowHeight')
  && engineSyncMod.includes('followScroll: true'),
  'long segment lists render a measured window instead of the whole DOM');
assert.ok(segListMod.includes('"nearest" must not move a row that is already fully visible')
  && segListMod.includes('mode === "center"') && segListMod.includes('const rowTop = layout.offsets[index]'),
  'virtual segment scrolling only moves when the selected row is outside the viewport');
assert.ok(css.includes('row feedback is intentionally instant')
  && css.includes('.seg { transition: none; }')
  && !css.includes('transition: background var(--motion-fast) var(--ease-out);'),
  'segment hover feedback has no transition that replays during virtual scrolling');
assert.ok(app.includes('function rowsSignature'), 'unchanged poll snapshots skip the full DOM rebuild');
assert.ok(app.includes('HITS_CACHE_LIMIT'), 'TM/TB cache memory is bounded');
assert.ok(app.includes('HITS_REVALIDATE_AFTER_MS'), 'cached TM/TB results are revalidated in the background');
assert.ok(app.includes('HITS_AUTO_REFRESH_MS'), 'TM/TB refreshes in the background while a segment stays focused');
assert.ok(app.includes('function refreshHitsAfterAction') && app.includes('function afterTermMutation')
  && writeBackMod.includes('refreshHitsAfterAction(seg, "write"') && termEditor.includes('afterTermMutation();')
  && app.includes('hitsEpoch') && app.includes('force: true'),
  'writing, term mutations and switching invalidate/reload TM/TB with stale-while-revalidate');
assert.ok(app.includes('options.background') || app.includes('{ background: true }'), 'background revalidation does not blank the visible TM/TB pane');
assert.ok(autosaveManager.includes('timers.delete(key)') && segSelectMod.includes('saveDraftNow(previous)'), 'draft timers are cleaned up by the autosave owner before row switching'); assert.ok(autosaveManager.includes('function saveSoon(seg, lines, tokens)') && autosaveManager.includes('capture(seg, lines, tokens)') && targetSel.includes('localEditState.tokensFromRuns(seg.tgtRuns)') && app.includes('saveDraftSoon(seg, seg.tgtLines.slice(), window.SerapiLocalEditState.tokensFromRuns(seg.tgtRuns))'), 'E337: model-changing draft paths pass the new model snapshot, not pre-render DOM');
assert.ok(segmentDetail.includes('TM/TB and the preview') && segmentDetail.includes('loadContextForSegment(seg, index)'),
  'refocusing a cached segment still refreshes TM/TB and the preview table');
assert.ok(hitsView.includes('function diffPlainText') && hitsView.includes('hitRateValue(hit) >= 100'), '>=100% TM hits suppress the source diff and ignore tag placeholders');
assert.ok(app.includes('function applyWindowBackgroundConfig'), 'background tuning is applied as CSS variables');
assert.ok(uiConfigJs.includes('LEGACY_OUTER_THEMES') && uiConfigJs.includes('TAG_PALETTES'), 'old theme values migrate to paired themes');
assert.ok(css.includes('body.theme-graphite') && css.includes('.editor-theme-graphite'), 'paired dark outer/editor tokens exist');
assert.ok(css.includes('::highlight(serapi-term-src)') && !css.includes('text-decoration: underline 1px'), 'TB highlights use background only');
assert.ok(editorRenderMod.includes('source ranges are not left pointing at replaced DOM nodes')
  && css.includes('rgba(31, 111, 92, .23)') && css.includes('rgba(31, 111, 92, .27)')
  && css.includes('::selection') && css.includes('rgba(37, 99, 235, .28)'),
  'source/target term washes are reapplied after render and stay stronger than the selection layer');
assert.ok(css.includes('.row-divider { width: 1px; background: transparent;'), 'the resizer owns the only column divider line');
assert.ok(css.includes('body.has-window-bg .panel'), 'workspace panels become translucent only with a custom background');
assert.ok(app.includes('function segmentSearchText'), 'segment filter searches source, target, speaker and tag values');
assert.ok(segListMod.includes('known.label || known.name'), 'segment-list tags fall back to row tag values');
assert.ok(app.includes('tgtPlain') && app.includes('stripHitTagMarkers'), 'TM insertion strips tag placeholders');
assert.ok(tagProfileUiMod.includes('function openTagProfileFromPill') && !app.includes('function openTagProfileFromPill'),
  'clicking a source tag opens the project rule editor from its tag-profile-ui owner');
assert.ok(tagProfileUiMod.includes('#codePane .source-text .tag-pill'), 'tag quick-classify click is limited to source tags');
assert.ok(app.includes('function semanticRuleFor'), 'workspace applies project tag semantics before legacy rules');
assert.ok(app.includes('refreshTagProfile'), 'workspace loads the project tag profile');
assert.ok(css.includes('.tag-pill.tag-sprite') && css.includes('.tag-pill.tag-item'), 'sprite/item tag classes exist');
assert.ok(tagProfile.includes('builtin:newline:mq-ch') && !tagProfile.includes("id: 'builtin:variable:rxt'") && tagProfile.includes('loadGlobalProfile') && tagProfile.includes('pillRuleAction'), 'global layer ships only the mq:ch seed plus the pill decision API');
assert.ok(tagProfile.includes('mergeLegacyRules') && app.includes('migrateLegacyGlobalTagRules'), 'legacy global rules merge into the global layer automatically once');
assert.ok(html.includes('tagProfileScopeProject') && html.includes('tagProfileScopeGlobal') && html.includes('tagProfileTabRules') && html.includes('tagProfileTabQa') && html.includes('tagProfileDisplayPattern') && tagProfileUiMod.includes('tagProfileDisplayPattern'), 'rule editor wires scope choice, tabs and display condition');
assert.ok(css.includes('.tag-profile-editor[hidden], .tag-profile-editor [hidden] { display: none !important; }'), 'Tag profile hidden fields and scope controls override the form grid display rules');
assert.ok(app.includes('function exportAssets'), 'personal assets can be exported');
assert.ok(app.includes('function importAssetsFromFile'), 'personal assets can be imported');
assert.ok(html.includes('assetsExport') && html.includes('assetsImportFile'), 'asset import/export controls present');
assert.ok(app.includes('targetInlineHtml'), 'segment list renders target tags inline');
assert.ok(app.includes('rememberTargetSelection'), 'hit insertion reuses the target caret');
assert.ok(qaIntelligence.includes('tagLabel'), 'QA carries human-readable tag labels');
assert.ok(writeBackMod.includes('activateRow'), 'workspace activates rows after reject before tmHits refresh');
assert.ok(app.includes('function openTermEdit('), 'existing term edit wiring');
assert.ok(app.includes('function applyWindowBackground('), 'custom window background wired');
assert.ok(app.includes('function rememberAssetQuery('), 'asset query history wired');
assert.ok(app.includes('function setStatusCategory(') && app.includes('function scheduleDocumentFilterRun'),
  'workspace drives the full-document status filter');
assert.ok(bootGlueMod.includes('function runUpdateCheck(') && bootGlueMod.includes('getUpdateController')
  && updateCenter.includes('async function runUpdateCheck('), 'workspace update check wired');
assert.ok(app.includes('function engineAutoCloseEnabled('), 'engine auto-close setting wired');

// Windows caption strip + native controls: 36px band matches TABSTRIP_HEIGHT.
assert.ok(html.includes('class="titlebar-drag"'), 'workspace reserves a draggable caption strip');
assert.match(css, /body\.platform-win \.titlebar-drag[\s\S]*app-region: drag/,
  'Windows caption strip is draggable');
assert.match(css, /body\.platform-win \.app \{ padding-top: 48px/,
  'Windows caption strip does not overlap the topbar');
assert.match(tabstripHtml, /body\.platform-win \{ padding-right: 146px/, 'Engine tabs reserve the caption-button zone');
assert.match(tabstripHtml, /body\.platform-win \.tab[\s\S]*app-region: no-drag/,
  'Engine tab controls stay clickable');
assert.ok(allow.methods.includes('rowStatuses'), 'fresh row-status API is allowlisted');
assert.ok(allow.methods.includes('rowMeta'), 'native progress API is allowlisted');
assert.ok(app.includes('refreshVisibleStatuses') && app.includes('rowStatuses'),
  'left list status is refreshed from the server, not only listRows cache');
assert.ok(app.includes('statusDowngradeAllowed') && writeBackMod.includes('const shouldWrite = userEdited || changed'),
  'confirmed rows write real text changes even if an async snapshot lost _userEdited');
assert.ok(segmentDetail.includes('const editSeqAtRead') && segmentDetail.includes('if (localEditing)')
  && engineSyncMod.includes('liveActive._userEdited'),
  'async detail/snapshot cannot overwrite a segment being typed in');
assert.ok(writeBackMod.includes('current._userEdited && (Number(current._localEditSeq) || 0) !== Number(confirmTx.savedSeq)'),
  'auto-advance is cancelled only by edits newer than the pending-confirm snapshot');
assert.ok(writeBackMod.includes('seg._serverTgt === ""'),
  'an empty private baseline cannot turn Ctrl+Enter into a spurious write');
assert.ok(writeBackMod.includes('confirmSegment", [seg.no, seg.key, confirmRequestId]')
  && fs.readFileSync(path.join(__dirname, '..', '..', 'bridge', 'row_ops.js'), 'utf8')
    .includes('rowIdOverride') && writeBackMod.includes('seg._confirmRequestId = confirmRequestId'),
  'confirm uses the same rowId as write instead of re-resolving a long-document row number');
assert.ok(engineEvents.includes('d.action === "confirm" && d.pending')
  && engineEvents.includes('确认处理中')
  && fs.readFileSync(path.join(__dirname, '..', '..', 'bridge', 'row_ops.js'), 'utf8')
    .includes('tries < 30')
  && fs.readFileSync(path.join(__dirname, '..', '..', 'bridge', 'row_ops.js'), 'utf8')
    .includes('pending: true'),
  'slow partiallyEdited confirm jobs stay pending instead of flapping to failure');
assert.ok(app.includes('function projectLines') && editorRenderMod.includes('function computeLimitSnapshot')
  && editorRenderMod.includes('projectLines(seg, "tgt")') && !app.includes('function computeLimitSnapshot'),
  'line limits and rendered rows share one token projection in editor-render');
assert.ok(app.includes('function selectAllTargetText') && app.includes('selectionCoversAllTargets')
  && app.includes('clearAllTargetText'),
  'Ctrl+A selects all target rows and Enter/Backspace can clear the selected segment');
assert.ok(targetSel.includes('getData("text/plain")'),
  'external paste is forced to plain text');
assert.ok(fs.existsSync(path.join(root, 'workspace', 'similar.js'))
  && html.includes('similar.js') && similarView.includes('buildCandidates')
  && app.includes('adoptSimilarCandidate'),
  'document-internal similar-sentence suggestions are wired into the rail');
assert.ok(css.includes('.similar-section') && css.includes('.similar-diff-remove'),
  'similar-sentence candidates/diff are styled');
assert.ok(html.includes('id="editorActions"') && html.includes('data-act="next-tag"')
  && html.includes('data-act="term"') && app.includes('function initEditorActions')
  && app.includes('getEditorActionController') && editorActions.includes('editorActionTooltip'),
  'editor action toolbar exposes actions with shortcut tooltips including F9');
assert.ok(app.includes('window.SerapiEditorActions.create') === false
  && app.includes('getEditorActionController') && editorActions.includes('function handleKeydown(')
  && editorActions.includes('function runAction('),
  'editor action dispatch is extracted into editor-actions.js with a thin app wrapper');
assert.ok(html.includes('id="uiFontSize"') && app.includes('ui_font_size')
  && uiConfigJs.includes('ui-font-comfortable') && css.includes('body.ui-font-comfortable'),
  'comfortable interface font size is a persisted UI-only setting');
assert.ok(segmentDetail.includes('preview-context table is a separate document API')
  && virtualBlock.includes('first boot can finish the virtual-block load'),
  'the first segment loads preview context even when readSegment is unavailable');
assert.ok(!hitsDetail.includes('HIT_DETAIL_EXPANDED_KEY') && !hitsDetail.includes('localStorage') && hitsDetail.includes('hitDetailExpanded = false') && hitsDetail.includes('detail-reading'), 'TM/TB detail starts compact; reading mode is explicit and not persisted');
assert.ok(app.includes('target.closest(".source-text, .target-text, #editorActions")')
  && !app.includes('if (!selection || selection.isCollapsed) clearPaneSelections();'),
  'toolbar and pane clicks preserve both source and target selections');
assert.ok(hitsView.includes('hit-tb-inline') && hitsView.includes('hit-tag-inline')
  && hitsView.includes('hit-line') && !app.includes('${tbLine}${hitTagBadge(h)}')
  && css.includes('.hit {') && css.includes('padding: 5px 6px;'),
  'hit list uses compact two-line rows and omits newline badges');
assert.ok(hitsDetail.includes('function detailBodyHtml') && hitsDetail.includes('function hitSourcePreview')
  && hitsDetail.includes('hitSourcePreview(h)') && hitsDetail.includes('function hitTokenPreview')
  && hitsDetail.includes('detailBodyHtml(fallback')
  && css.includes('white-space: normal;') && css.includes('overflow-wrap: anywhere;'),
  'TM detail wraps all content instead of clipping or horizontal-only scrolling');
assert.ok(!html.includes('editorLimitSummary') && !css.includes('.editor-limit-summary'),
  'duplicate editor limit summary is removed; limits stay in the chip and in-editor hint');
assert.ok(html.includes('id="welcomeBack"') && homeView.includes('function syncWelcomeBack')
  && homeView.includes('welcomeBack') && css.includes('.welcome-back'),
  'account page exposes a back action when a workspace is loaded');
assert.ok((app + overlayBindings).includes('viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/>')
  && css.includes('.icon-close svg'), 'close buttons use a centred SVG cross');
assert.ok(!html.includes('PyQt6') && !html.includes('Workspace prototype')
  && !html.includes('Web workspace · Electron') && !html.includes('设置写入本地 app.json'),
  'user-facing workspace copy has no developer/PyQt/runtime strings');
assert.ok(app.includes('b-target-line') && editorRenderMod.includes('target-gap')
  && editorRenderMod.includes('const srcLineCount = Math.max(1, srcLineRuns.length)')
  && editorRenderMod.includes('for (let i = 0; i < srcLineCount; i++)')
  && css.includes('b-target-line-numbers')
  && css.includes('.b-source-stack .target-line-no { visibility: hidden; }'),
  'source rows stay source-owned while target rows own independent numbers');
assert.ok(!css.includes('--tag-chip-bg') && !css.includes('--tag-chip-border')
  && css.includes('.code-row.current .tag-pill { filter: saturate(1.08) brightness(.94); }')
  && css.includes('body.dark .tag-pill { color: #f0e8dc; background: transparent;')
  && css.includes('body.dark ::highlight(punct-full)') && css.includes('body.dark ::highlight(punct-half)'),
  'tags keep the original flat text style with current-row/dark contrast, and dark punctuation is brighter');
assert.ok(css.includes('.section-head b { color: var(--faint); font-family: var(--font-ui)')
  && css.includes('.filter-info { margin-left: auto; color: var(--muted); font: 10px var(--font-ui)'),
  'user-facing counts follow the UI font setting');
assert.ok(!html.includes('id="filterBtn"') && !html.includes('id="filterBar" hidden')
  && html.includes('id="jumpBtn"') && !html.includes('M5 12h13M13 6l6 6-6 6')
  && css.includes('background: transparent; padding: 0;'),
  'filter bar stays open without a toggle button; jump trigger has no arrow and the action group has no white frame');
assert.ok(hitsDetail.includes('hitDetailExpanded') && hitsDetail.includes('hitDetailToggle') && css.includes('.hit-detail.expanded') && css.includes('flex: 1 1 auto; min-height: 0; max-height: none') && css.includes('.hits-section.detail-reading .hits-scroll { display: none; }') && css.includes('.hits-section.detail-reading .hit-detail') && css.includes('padding: 7px 5px 14px'), 'TM/TB detail reading mode fills the hits section and hides the list');
assert.ok(app.includes('function applyQaFocus') && qaFocus.includes('function rangesForMatch')
  && qaFocus.includes('CSS.highlights.set(highlightName') && qaFocus.includes('qa-source-focus')
  && qaFocus.includes('side: String(q.side') && qaFocus.includes('if (!row && !target) return;'),
  'QA clicks jump to the warning side and highlight the matching source/target text');
assert.ok(qaIntelligence.includes('function scheduleLiveQaLint') && qaIntelligence.includes('function qaIssuesFromLint'), 'QA reruns against the live editor after input');
assert.ok(qaFocus.includes('qa-focus-mode') && css.includes('body.qa-focus-mode ::highlight(serapi-term-src)')
  && css.includes('text-decoration: underline dotted') && css.includes('.code-row.over-limit { background: transparent; }'),
  'highlight hierarchy keeps terms/punctuation quiet and suppresses ambient marks in QA focus');
assert.ok(app.includes('function scheduleAmbientWork') && app.includes('requestIdleCallback')
  && app.includes('cancelAmbientWork'),
  'ambient highlights and side panels are idle work that can be cancelled on row switch');
assert.ok(punctuationView.includes('function punctuationRect')
  && punctuationView.includes('event.clientX < rect.left - pad'),
  'punctuation tooltip only triggers inside the glyph box');
assert.ok(punctuationView.includes('anchorRect.left + anchorRect.width / 2'),
  'punctuation tooltip is positioned from the punctuation, not the mouse');
assert.ok(app.includes('function applySegmentInfo')
  && engineEvents.includes('event.type === "segment-info"'),
  'async segment-info events update context/comments after the immediate stub response');
assert.ok(statusSync.includes('verifyStatusWithTwoSources') && statusSync.includes('statusVerifyTimers'),
  'a lower status must be confirmed by two native reads before downgrading locally');
const verifyAt = statusSync.indexOf('async function verifyStatusWithTwoSources');
const currentBeforeReader = statusSync.indexOf('let current = ctx.segments.find', verifyAt);
const readerAt = statusSync.indexOf('const readSources', verifyAt);
assert.ok(verifyAt >= 0 && currentBeforeReader > verifyAt && readerAt > currentBeforeReader,
  'status verification initializes current before readSources closes over it');
assert.ok(app.includes('scheduleStatusForRowIds') && statusSync.includes('refreshStatusesForRowIds'),
  'Engine status events refresh only the changed rows');
assert.ok(bridge.includes("source: 'dom-status', rowIds: changed"),
  'the bridge sends changed rowIds with status events');
assert.ok(statusSync.includes('refreshRowCacheByRow", [current.no]'),
  'a stale/missing status row is refreshed from the native row before deciding');
assert.match(statusSync, /segments\.length > 1200 \? 18000/, 'bulk status reconciliation backs off on long documents');
assert.ok(app.includes('seg._userEdited = true'),
  'only real user edits allow a confirmed row to be written again');
assert.ok(!html.includes('infoSpeaker') && !html.includes('infoContext')
  && !html.includes('infoLocked') && !html.includes('infoComments'),
  'segment info no longer renders role/context/comments/lock rows');
assert.ok(sidecar.includes('"modifiedBy"') && sidecar.includes('"modifiedTime"')
  && sidecar.includes('"creator"') && sidecar.includes('"created"')
  && hitsDetail.includes('detailHistoryHtml') && hitsDetail.includes('detail-created')
  && app.includes('invalidate || force')
  && !editorInput.includes('scheduleHitsRefresh')
  && app.includes('scheduleHitsRefresh(seg, "switch", 150)'),
  'TB/TM detail history is normalized; target edits stay local while selection revalidates hits');
assert.ok(html.includes('id="switchDocBtn"') && html.includes('id="switchDocOverlay"')
  && app.includes('function performSwitchDocument') && documentSwitch.includes('SWITCH_DOC_CHOICE_KEY')
  && homeView.includes('homeConfig = config || {}')
  && documentSwitch.includes('/memoqweb/webpm/webtrans/online-tasks')
  && !app.includes('origin + "/memoqweb/editor/"')
  && documentSwitch.includes('“保存草稿并退出”只保存到本机'),
  'document switch uses the configured memoQ root and guards unsaved drafts');
assert.ok(panelsMod.includes('const taskPickerCache') && taskPicker.includes('Stale-while-revalidate')
  && app.includes('waitForEngineReady') && documentSwitch.includes('readEngineRowsForSwitch')
  && documentSwitch.includes('beginDocumentSwitch(documentUrl, expectedTotal)') && documentSwitch.includes('refreshWorkspaceForDocumentSwitch(documentUrl, preloaded)')
  && engineSyncMod.includes('refreshWorkspaceFromEngineInner(force = false, preloaded = null)')
  && documentSwitch.includes('cachedWorkspaceRows(documentUrl)')
  && engineSyncMod.includes('scheduleAmbientWork(getSegments()[state.current], state.current, 0)'),
  'document switch opens from cached tasks/rows, reuses readiness rows, and paints editor first');
assert.ok(html.includes('TM 插入方式') && html.includes('TB 始终在光标处插入')
  && !html.includes('TM / TB 插入方式'),
  'insert-mode setting is TM-only and TB behavior is documented');
assert.ok(html.includes('id="taskPickerOverlay"') && app.includes('function openTaskPicker')
  && taskPicker.includes('onlineTasksReq') && bridge.includes('onlineTasksReq')
  && allow.methods.includes('onlineTasksReq')
  && taskPicker.includes('task-project-head') && taskPicker.includes('taskRoleProgress')
  && taskPicker.includes('taskRoleBar') && taskPicker.includes('taskStatusLabel')
  && taskPicker.includes('taskProjectMemoryKey') && taskPicker.includes('lastTaskProjectKey')
  && taskPicker.includes('translatorConfirmed/reviewer1Confirmed/reviewer2Confirmed as')
  && taskPicker.includes('task-role-track') && taskPicker.includes('width:${width}%')
  && css.includes('--ui-font-task-body') && css.includes('font-size: var(--ui-font-task-body)')
  && css.includes('.task-project-count') && css.includes('font-family: var(--font-ui)')
  && !app.includes('localStorage.setItem("serapi:tasks'),
  'task picker groups by project, uses UI font tokens, and shows long role progress bars');
assert.ok(css.includes('.line-text.source-text { color: var(--source-ink, var(--body)); }'),
  'editor source text uses a near-body color, liftable by the soft contrast preset');
assert.ok(!app.includes('#segList .seg-src') && !app.includes('#segList .seg-tgt'),
  'segment list rows never receive term highlight ranges');
assert.ok((app + targetCaret).includes('el.focus({ preventScroll: true })')
  && app.includes('target.focus({ preventScroll: true })')
  && (app + targetCaret).includes('const nodes = caretTextNodes(target)')
  && targetSel.includes('only touch the DOM when the active row actually changes'),
  'arrow navigation keeps focus and avoids same-row class repaints');
assert.ok(editorRenderMod.includes('const preserveCaret =')
  && editorRenderMod.includes('if (preserveCaret)')
  && editorRenderMod.includes('focused && !seg._detailLoading'),
  'cross-segment arrow keeps a pending caret and restores it across detail re-renders');
assert.ok(segSelectMod.includes('if (getFilterIsActive() || source === "auto-advance") renderSegmentList();')
  && segListMod.includes('Keep the scroll local to #segList'),
  'filtered-row selection repaints immediately and scrolls only the list');
assert.ok(app.includes('clearWorkspaceForUnavailableDocument')
  && documentSwitch.includes('waitForTaskDocument')
  && documentSwitch.includes('无权查看该文档'),
  'unauthorized task documents clear the previous workspace and show an unavailable state');
assert.ok(documentSwitch.includes('function discardDraftForSwitch')
  && documentSwitch.includes('seg._dirty = false')
  && documentSwitch.includes('seg._userEdited = false'),
  'force-exit discards in-memory dirty flags as well as the local draft');
assert.ok(taskPicker.includes('hideEngine')
  && taskPicker.includes('must always put the workspace picker in front'),
  'opening the task picker hides a previously visible native Engine page');
assert.ok(engineSyncMod.includes('!docChanged && activeEditing')
  && engineSyncMod.includes('!docChanged && liveActive'),
  'a document change is allowed to refresh even when the previous row was dirty');
assert.ok(engineSyncMod.includes('Persist the') && engineSyncMod.includes('saveDraftNow(activeEditing)')
  && documentSwitch.includes('deps.saveDraftNow(seg)'),
  'document switch flushes snapshots through the autosave owner before replacing the workspace');

assert.ok(panelsMod.includes('bare root <div>') && panelsMod.includes('Number(row.dataset.line) <= 0')
  && css.includes('font-size: var(--editor-fs, 16px)'),
  'empty-line Backspace preserves target line typography and F9 writes reuse canonical source symbols');
assert.ok(app.includes('function repairTargetTagIdentities')
  && app.includes('repairTargetTagIdentities(seg)')
  && editorRenderMod.includes('SerapiTagCore.bindSourceTags('),
  'target tag display repair uses the same unique source occurrence binding');
assert.ok(tagRender.includes('data-tag-id=') && app.includes('domTagToken(')
  && !app.includes('data-token="${esc(token)}"'),
  'editor Tag pills expose a registry id instead of serialized raw JSON');
assert.ok(writeBackMod.includes('SerapiTagCore.verifySymbols(tokens, returnedSymbols, {') && writeBackMod.includes('写回后的 Tag 校验失败')
  && editorInput.includes('normalizeTargetEditorDom')
  && editorInput.includes('seg.tgtRuns = canonicalizeTagTokens(buildTargetTokensFromDom())'),
  'write verifies returned Tag symbols; browser input goes through one structural boundary');
assert.ok(html.includes('tag-core.js') && app.includes('window.SerapiTagCore')
  && !app.includes('function canonicalTagToken')
  && !app.includes('function tagVisualKey'),
  'Tag canonical core is a pure module, not duplicated in app.js');
assert.ok(qaIntelligence.includes('const source = TagCore.canonicalizeForQa(sourceTokensFromRuns(live), isProjectNewlineToken)') && qaIntelligence.includes('const target = TagCore.canonicalizeForQa(buildTargetTokensFromDom(), isProjectNewlineToken)') && /source,\s+target,/.test(qaIntelligence) && qaIntelligence.includes('qaIssuesFromLint(lint.result)'), 'QA compares one canonical Tag identity and treats project newline Tags as semantic newlines');
assert.ok(targetSel.includes('markSelectionTags') && targetSel.includes('selection-covered')
  && css.includes('.tag-pill.selection-covered'),
  'cross-line selections visibly mark covered Tag pills');
assert.ok(writeBackMod.includes('nextAfterReject') && writeBackMod.includes('selectSegment(nextAfterReject.no, "auto-advance")'), 'successful reject advances to the next visible segment');
const overlayBlockStart = css.indexOf('.overlay {');
const overlayBlockEnd = css.indexOf('.overlay[hidden]');
const overlayBlock = overlayBlockStart >= 0 && overlayBlockEnd > overlayBlockStart
  ? css.slice(overlayBlockStart, overlayBlockEnd) : '';
assert.ok(css.includes('color-mix(in srgb, var(--panel) 96%, transparent)')
  && css.includes('drop the nested filter')
  && !css.includes('backdrop-filter: blur(18px) saturate(1.04)')
  && overlayBlock && !overlayBlock.includes('backdrop-filter'),
  'overlay cards keep the feathered gradient without full-window/card backdrop blur');
assert.ok(!css.includes('background: rgba(233,227,216,.7); backdrop-filter: blur(20px)')
  && !css.includes('background: rgba(233, 227, 216, .56); backdrop-filter: blur(16px)')
  && css.includes('radial-gradient(120% 100% at 50% 45%'),
  'settings, confirm, and update modals use static feather scrims without backdrop blur');
assert.ok(html.includes('data-filter="unstarted"') && html.includes('data-filter="edited"'),
  'status filters include unstarted and edited before confirmed');
assert.ok(css.includes('--ui-font-control-size') && css.includes('font-size: var(--ui-font-control-size)')
  && !css.includes('font: 600 10px/1 var(--font-ui)'),
  'status filter labels use UI font size tokens instead of a hardcoded shorthand');
assert.ok(html.includes('id="latinFont"') && fontSettings.includes('LATIN_FONT_CHOICES')
  && fontSettings.includes('fontSettings.latin') && fontSettings.includes('--font-latin')
  && fontSettings.includes('splitScriptRuns') && fontSettings.includes('font-latin')
  && fontSettings.includes('Microsoft YaHei UI Light') && fontSettings.includes('DengXian Light'),
  'global Latin font is limited to Latin script runs');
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
  assert.ok(!app.includes('PUNCT_FULL = new Set("、。，．！？：；「」『』'),
    'Japanese paired quotes must not stay in the ordinary punctuation underline set');
}
assert.ok(css.includes('#concordanceOverlay:not([hidden])')
  && app.includes('openConcordance('),
  'Ctrl+K opens without a slow overlay/card entrance animation');
assert.ok(!css.includes('backdrop-filter: blur(34px) saturate(1.18)')
  && !css.includes('#concordanceOverlay { background: color-mix(in srgb, var(--bg) 34%, transparent); backdrop-filter'),
  'Ctrl+K avoids the full-window/card live blur stack');
assert.ok(css.includes('.cd-file') && css.includes('font: 11px/1.5 var(--font-ui)')
  && !css.includes('.cd-file { max-width: 62%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--muted); font-family: var(--font-mono); }'),
  'Ctrl+K metadata uses UI font tokens and readable size');
assert.ok(app.includes('function revealCodeRow') && app.includes('revealCodeRow(row)')
  && app.includes('placeCaretInTarget') && app.includes('focusTargetLine'),
  'arrow navigation reveals the new editor row in the code scroller');
assert.ok(html.includes('id="settingsVersion"') && pageMeta.includes('#settingsVersion')
  && css.includes('.settings-version'),
  'settings check-update row shows the current version');
assert.ok(sidecar.includes('"tgtTokens"') && sidecar.includes('"tagDefs"'),
  'TM token/tag definitions survive sidecar normalization');
assert.ok(hitsDetail.includes('hitTagBadge') && app.includes('mapHitTokensToSource')
  && app.includes('insertTokensAtTarget'),
  'TM tags are visible and mapped to the current source before insertion');
assert.ok(css.includes('.hit-tag-badge') && css.includes('.tm-tag-preview'),
  'TM tag/newline indicators are styled');
assert.ok(app.includes('refreshNativeProgress') && app.includes('rowMeta'),
  'progress comes from native rows/meta, not sidecar row-window defaults');
assert.ok(!html.includes('class="statusbar"') && !html.includes('id="statusCurrent"') && !html.includes('id="statusProgress"') && !html.includes('id="buildInfo"') && html.includes('class="status-note" id="statusNote"') && chromeLayoutCss.includes('grid-template-rows: 48px minmax(0, 1fr)'), 'bottom status bar is removed; status feedback lives in the editor footer');
assert.ok(html.includes('id="limitChip"') && html.includes('id="limitPopover"'),
  'limits are editable from the editor header');
assert.ok(app.includes('editorRender.computeLimitSnapshot') && app.includes('editorRender.applyLimitSnapshot'),
  'app only wires limit recomputation to the editor-render owner');
assert.ok(tagRender.includes('charCodeAt(i) < 128 ? 0.5 : 1') && tagRender.includes('weightedLength(text)'),
  'live limit counting matches the fullwidth-1/halfwidth-0.5 rule in its projection owner');
assert.ok(html.includes('id="lineCountMode"') && html.includes('data-linecount="all"')
  && html.includes('data-linecount="over"') && app.includes('line_count_mode')
  && editorRenderMod.includes('showAllCounts'),
  'line character counts default to all rows with an over-only simplification mode');
assert.ok(html.includes('id="infoToggleRail"') && html.includes('id="infoToggleIcon"')
  && html.includes('id="infoBody"') && app.includes('applyInfoCollapsed')
  && app.includes('updateInfoSummary'),
  'segment info has a rail toggle and editor-header toggle');
assert.ok(css.includes('.rail > .hits-section { flex: 1 1 auto; min-height: 180px; }')
  && css.includes('max-height: min(230px, 36vh)')
  && css.includes('.info-section.collapsed .info-body'),
  'long segment info is capped and collapsible without hiding TM/TB');
assert.ok(html.includes('id="leftResizer"') && html.includes('id="rightResizer"') && chromeLayoutCss.includes('grid-template-columns: var(--pane-left) var(--pane-resizer) minmax(0, 1fr) var(--pane-resizer) var(--pane-right)') && chromeLayout.includes('CENTER_MIN = 440') && chromeLayout.includes('serapi:paneWidths:v1') && chromeLayout.includes('ArrowLeft') && chromeLayout.includes('dblclick'), 'three-pane widths are resizable, keyboard accessible, persisted, and center keeps a minimum');
assert.ok(!html.includes('class="brand"') && !html.includes('id="themeToggle"') && html.includes('data-action="资产"') && html.includes('data-action="账号"') && html.includes('data-action="Tag 规则"') && html.includes('data-action="设置"') && html.includes('id="moreBtn"'), 'topbar drops the brand and keeps only high-frequency actions; low-frequency entries live in More');
assert.ok(html.includes('id="punctMode"') && html.includes('id="showSpacesToggle"'),
  'punctuation and space visualization have explicit controls');
assert.ok((app + punctuationView).includes('renderPunctuationView') && punctuationView.includes('CSS.highlights'),
  'punctuation is highlighted without mutating the editable DOM');
assert.ok(punctuationView.includes('space-dot') && css.includes('#7aa7e8'),
  'spaces use the PyQt6-style blue dot overlay');
assert.ok(html.includes('id="perfLiteToggle"') && css.includes('body.perf-lite'),
  'low-spec users can disable blur/background without changing text');
assert.ok(punctuationView.includes('const sameTarget =') && punctuationView.includes('scheduleHidePunctTip'),
  'punctuation popover stays still so its convert button is clickable');
assert.ok(bootGlueMod.includes('host.applyWindowChrome'),
  'theme changes repaint the native caption instead of keeping the old symbol color');
assert.ok(html.includes('id="serverName"') && html.includes('id="serverRemember"'),
  'account page exposes a custom server name/ID and an explicit save toggle');
assert.ok(homeView.includes('config.forget_server') && homeView.includes('quick-server-remove'),
  'saved servers can be removed from the account page');
assert.ok(homeView.includes('const shouldSave =') && homeView.includes('{ url: raw, name }'),
  'server name/ID is saved only when the user opts in, matching PyQt6 server_names');
assert.ok(homeView.includes('welcomeRefreshHistory'),
  'account page refreshes its saved-server list when reopened');
assert.ok(!app.includes('activateForWrite') && !app.includes('Date.now() + 2600'),
  'stale/missing Engine view writes the selected rowId directly instead of polling activation');
assert.ok(!sidecar.includes('"progress": project.get("progress") or'),
  'sidecar does not synthesize progress from the loaded row window');
assert.ok(writeBackMod.includes('无修改，未写回'), 'Ctrl+S without edits must not PUT');
assert.ok(!app.includes('Number.MAX_SAFE_INTEGER'), 'confirmed status is not pinned forever');
assert.ok(app.includes('dictSelectionBound') && fs.readFileSync(path.join(root, 'workspace', 'dictionary-view.js'), 'utf8').includes('dictLookupSeq'),
  'dictionary binding is idempotent and races are sequenced');
const bootStart = bootGlueMod.indexOf('async function bootWorkspace()');
const dictInitAt = bootGlueMod.indexOf('initDictionarySelection();', bootStart);
const emptyBranchAt = bootGlueMod.indexOf('if (!segments.length) {', bootStart);
assert.ok(bootStart >= 0 && dictInitAt > bootStart && emptyBranchAt > dictInitAt,
  'dictionary selection binds before the empty-workspace early return');
assert.ok(!app.includes('document.querySelector("#dictSection").hidden = !dictionary'),
  'snapshot applies must not hide a user dictionary result');
assert.ok(html.includes('id="dictSection"') && html.includes('在原文或译文中选中一个词'),
  'dictionary panel is visible with a selection hint');
assert.ok(!html.includes('limit-pop-presets') && !app.includes('[data-limit-preset]'),
  'limit presets are removed; limits are project-specific');
console.log('WORKSPACE_CONTRACT: PASS');

const segmentApiSrc = fs.readFileSync(path.join(root, '..', 'bridge', 'segment_api.js'), 'utf8');
assert.ok(segmentApiSrc.includes('directWrite') && segmentApiSrc.includes('direct: true'), 'direct row PUT fallback exists');
assert.ok(segmentApiSrc.includes('sourceNewlineAttrs'), 'newline PM node reuses the source tag attrs');

assert.ok(html.includes('id="bgFileInput"') && settingsActions.includes('bgFileInput?.addEventListener') && settingsActions.includes('readAsDataURL'), 'background picker avoids the native dialog');

assert.ok(windowBackground.includes('function dataUrlToBlob') && windowBackground.includes('URL.createObjectURL') && windowBackground.includes('backgroundDisplayCss'), 'background images render through a blob URL');

assert.ok(html.includes('id="homeScreen"') && html.includes('id="homeConnect"')
  && html.includes('id="homeSettings"') && html.includes('id="homeOpenLast"')
  && app.includes('function initHome') && app.includes('function maybeRestoreSession')
  && bootGlueMod.includes('function enterWorkspaceView') && !app.includes('initWelcome(true)'),
  'boot lands on a settings-capable home surface instead of auto-opening the connection sheet');
assert.ok(html.includes('id="rememberDocument"') && /id="rememberDocument"[^>]*checked/.test(html)
  && homeView.includes('REMEMBER_DOC_KEY') && homeView.includes('LAST_DOC_KEY')
  && homeView.includes('const hasLast = !!(last && (!server || sameOrigin(last, server)))'),
  'remember-last-document defaults on and only auto-restores a same-origin document');
assert.ok(main.includes('engine-route') && main.includes('options.show !== false')
  && main.includes('silent:') && preload.includes('options.show === false')
  && !main.includes("sendWorkspaceEvent({ type: 'engine-route', data: { kind: routeKind, url"),
  'background restore classifies routes without sending the document URL');
assert.ok(assetsPanel.includes('导入第一个术语表') && assetsPanel.includes('新增第一条词条')
  && assetsPanel.includes('先看看示例格式') && assetsPanel.includes('没有匹配词条')
  && qaView.includes('添加第一条检查规则') && qaView.includes('还没有启用检查规则')
  && hitsView.includes('记忆与术语读取失败') && hitsView.includes('data-hits-retry')
  && concordanceView.includes('缩短关键词') && concordanceView.includes('切换方向') && concordanceView.includes('清空检索'),
  'empty states expose their requested actions and distinguish empty from failure');
assert.ok(qaView.includes('qa-group-card') && qaView.includes('qa-summary-chip') && qaView.includes('data-qa-group-ignore') && !qaView.includes('待确认') && !qaView.includes('confidence') && qaIntelligence.includes('severity: ["digits", "tags"]') && qaIntelligence.includes('function qaIssueCount') && !qaIntelligence.includes('qaMainIssueCount'), 'QA unifies severity/count source and renders rule cards');
assert.ok(hitsView.includes('diffTmHtml') && hitsView.includes('diffListHtml') && hitsView.includes('tm-diff-item miss') && hitsView.includes('tm-inline-del') && !hitsView.includes('tm-inline-badge') && css.includes('border: 1px dashed var(--tm-inline-del-line);') && css.includes('border: 1px solid var(--tm-inline-add-line);'), 'TM unified diff: clean current, TM row markers, diff list, no label badges');
