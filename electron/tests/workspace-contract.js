const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const allowJson = fs.readFileSync(path.join(__dirname, '..', 'engine-api-allowlist.json'), 'utf8');
const app = fs.readFileSync(path.join(root, 'workspace', 'app.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'workspace', 'index.html'), 'utf8');
const css = fs.readFileSync(path.join(root, 'workspace', 'styles.css'), 'utf8');
const tagProfile = fs.readFileSync(path.join(root, 'workspace', 'tag-profile.js'), 'utf8');
const tabstripHtml = fs.readFileSync(path.join(root, 'tabstrip', 'index.html'), 'utf8');
const allow = JSON.parse(fs.readFileSync(path.join(root, 'engine-api-allowlist.json'), 'utf8'));
const autoreplace = fs.readFileSync(path.join(root, 'workspace', 'autoreplace.js'), 'utf8');
const termsAdd = fs.readFileSync(path.join(root, '..', 'bridge', 'terms_add.js'), 'utf8');
const sidecar = fs.readFileSync(path.join(root, 'sidecar.py'), 'utf8');
const bridge = fs.readFileSync(path.join(root, '..', 'bridge', 'bridge.js'), 'utf8');

// Every status the Engine/sidecar can produce needs both a label and a colour
// class. partiallyEdited was missing and rendered the literal "undefined" in the
// segment list of a real document (2026-11-30).
const sidecarPy = fs.readFileSync(path.join(root, 'sidecar.py'), 'utf8');
const statusBlock = sidecarPy.split('_STATUS_MAP = {')[1].split('}')[0];
const statuses = new Set([...statusBlock.matchAll(/"([A-Za-z_]+)":\s*"([A-Za-z_]+)"/g)].flatMap((m) => [m[1], m[2]]));
assert.ok(statuses.size >= 8, `sidecar status map parsed (${statuses.size})`);
for (const status of statuses) {
  const found = (app.match(new RegExp(`\\b${status}:\\s*"`, 'g')) || []).length;
  assert.ok(found >= 2, `status ${status} needs a label and a class (found ${found})`);
}
assert.match(app, /function statusLabel\(/, 'unknown statuses fall back to a dash');
assert.match(app, /statusClassOf\(s\.status\)/, 'the segment list renders through statusClassOf/statusLabel');

assert.ok(app.includes('function insertHit('), 'hit insertion wired');
assert.ok(app.includes('function openConcordance('), 'concordance overlay wired');
assert.ok(app.includes('function restoreDraft('), 'local draft restore wired');
assert.ok(app.includes('function insertNextTag('), 'F9 tag insert wired');
assert.ok(app.includes('function renderTagPill('), 'tag capsule rendering wired');
assert.ok(app.includes('function applyPreviewContext('), 'preview speaker/extras wiring');
assert.ok(app.includes('function renderSegmentInfoExtras('), 'segment info extras wiring');
assert.ok(app.includes('function segTagsHtml('), 'segment list tag values wired');
assert.ok(app.includes('function buildTargetTokensFromDom('), 'tag-preserving write path wired');
assert.ok(app.includes('pendingRowStatus'), 'confirm status guard present');
assert.ok(app.includes('function armConfirmWatchdog'), 'native autosave confirm watchdog armed');
assert.ok(app.includes('window.SerapiPatterns'), 'high precision sentence patterns wired');
assert.ok(allow.methods.includes('scanRows'), 'full-document scan API is allowlisted');
assert.ok(allow.methods.includes('prefetchHits'), 'adjacent TM/TB prefetch API is allowlisted');
assert.ok(css.includes('#segList::-webkit-scrollbar'), 'segment list scrollbar matches project styling');
assert.ok(app.includes('Scrolling only loads data around the viewport'), 'scroll loading never changes the focus row');
assert.ok(app.includes('function scheduleVirtualScroll') && !app.slice(app.indexOf('function scheduleVirtualScroll'), app.indexOf('function makeVirtualPlaceholder') > 0 ? app.indexOf('function makeVirtualPlaceholder') : undefined).includes('state.current ='), 'virtual scroll path has no focus assignment');
assert.ok(app.includes('function scheduleHitsPrefetch'), 'TM/TB prefetch is scheduled after detail loads');
assert.ok(fs.readFileSync(path.join(root, '..', 'bridge', 'hits_api.js'), 'utf8').includes('rawCache'), 'hits API keeps a content cache');
assert.ok(app.includes('scanFullDocumentForSimilar'), 'similar page can run a full-document scan');
assert.ok(html.includes('similarScan'), 'similar page has an explicit full-scan control');
assert.ok(app.includes('function initSimilarOverlay'), 'similar drawer wired');
assert.ok(app.includes('function renderPreviewTextLines'), 'raw preview lines rendered');
assert.ok(app.includes('_detailLoading'), 'segment info shows loading instead of stale data');
assert.ok(!app.includes('activate-row-fallback'), 'auto selection does not activate Engine row for detail');
assert.ok(html.includes('id="similarToggle"') && html.includes('id="similarOverlay"'), 'similar drawer markup present');
assert.ok(html.includes('id="textTone"') && app.includes('text_tone'), 'text contrast setting is wired');
assert.ok(app.includes('text-tone-strong') && app.includes('text-tone-high'), 'text contrast presets apply body classes');
assert.ok(html.indexOf('class="rail-section qa-section"') < html.indexOf('class="rail-section hits-section"'), 'QA stays above memory hits');
assert.ok(html.indexOf('class="rail-section hits-section"') < html.indexOf('class="rail-section info-section"'), 'memory hits stay above segment info');
const similarPatternsJs = fs.readFileSync(path.join(root, 'workspace', 'similar-patterns.js'), 'utf8');
assert.ok(similarPatternsJs.includes('patternSignature') || similarPatternsJs.includes('signature'), 'pattern signature helper present');
assert.ok(similarPatternsJs.includes('signatureSimilarity'), 'pattern similarity helper present');
assert.ok(app.includes('function runConfirmWatchdog'), 'native autosave confirm watchdog re-confirms');
assert.ok(app.includes('normalizeConfirmText'), 'watchdog compares plain target before re-confirm');
assert.ok(app.includes('confirmWatchdogs'), 'confirm watchdog state exists');
const previewContextJs = fs.readFileSync(path.join(root, '..', 'bridge', 'preview_context.js'), 'utf8');
assert.ok(previewContextJs.includes('files.map'), 'preview parser reads every preview file');
assert.ok(previewContextJs.includes('file.rowIdsByStructuralIds'), 'preview row map is per file');
assert.ok(previewContextJs.includes('files.length'), 'preview file coverage is computed');
assert.ok(!previewContextJs.includes('files[0] || {}'), 'preview parser does not stop at the first file');
assert.ok(app.includes('row-action-result'), 'native row status events handled');
assert.ok(app.includes('function lookupCurrentWord('), 'Ctrl+D lookup wired');
assert.ok(html.includes('id="concordanceOverlay"'), 'concordance overlay markup present');
assert.ok(html.includes('id="helpOverlay"'), 'shortcut help overlay markup present');
assert.ok(allow.methods.includes('concordanceReq'), 'concordance engine API allowed');
assert.ok(allow.methods.includes('openFindReplace'), 'find/replace engine API allowed');
assert.match(autoreplace, /buildCandidate/, 'Japanese variable replacement helper present');
assert.match(app, /buildAutoreplaceHit/, 'AR enhanced hit wired');
assert.ok(allow.methods.includes('filterReq'), 'native filter API allowed');
assert.ok(allow.methods.includes('termEntryReq'), 'term entry edit API allowed');
assert.ok(allow.methods.includes('termDetailReq'), 'TB detail API allowed');
assert.ok(app.includes('termDetailReq'), 'TB detail uses termDetailReq');
assert.ok(app.includes('id="hitMenu"') || fs.readFileSync(path.join(root, 'workspace', 'index.html'), 'utf8').includes('id="hitMenu"'), 'TB right-click menu present');
assert.ok(app.includes('moveTargetCaret'), 'arrow keys navigate target lines');
assert.ok(app.includes('tbShowLanguages'), 'TB detail display settings present');
assert.ok(app.includes('qaRulesEdit'), 'QA rules open in a dedicated editor window');
assert.ok(app.includes('termHighlightTerms'), 'TB terms highlight source and target');
assert.ok(app.includes('tmDiffHtml'), 'TM detail shows source diff');
assert.ok(app.includes('termDeleteReq'), 'term delete API is wired');
assert.ok(app.includes('appConfirm'), 'destructive actions use in-app confirmation');
assert.ok(app.includes('hitsLoadSeq'), 'stale hit responses are ignored');
assert.ok(app.includes('moveTargetCaret'), 'arrow keys only navigate editor lines');
assert.ok(app.includes('data-setting') || fs.readFileSync(path.join(root, 'workspace', 'index.html'), 'utf8').includes('data-setting'), 'more menu items point at settings rows');
assert.ok(allow.methods.includes('activateRow'), 'hits activate the memoQ row first');
assert.ok(allow.methods.includes('refreshRowCacheByRow'), 'status refresh can bypass row cache');
assert.ok(app.includes('已确认第'), 'Ctrl+Enter confirm jumps to the next unlocked row');
assert.ok(app.includes('hit-filter-count'), 'TM/TB/AR filter counts rendered');
assert.ok(html.includes('filterInfo'), 'filter bar has a full-document filter status slot');

// 状态分类过滤（2.0.5）：恰好五个分类，旧的关注/审校/完成移除；
// 命中来自整份文档扫描，旧结果由序号守卫丢弃；清除后恢复全文骨架。
const filtersStart = html.indexOf('<div class="filters" id="filters"');
const filtersEnd = filtersStart >= 0 ? html.indexOf('</div>', filtersStart) : -1;
const filtersHtml = filtersStart >= 0 && filtersEnd > filtersStart
  ? html.slice(filtersStart, filtersEnd) : '';
const filterKeys = Array.from(filtersHtml.matchAll(/data-filter="([^"]+)"/g)).map((m) => m[1]);
assert.deepStrictEqual(filterKeys, ['all', 'confirmed', 'r1', 'r2', 'rejected'],
  'exactly five status categories: 全部/确认/R1/R2/拒绝');
assert.ok(!/data-filter="(attention|review|done)"/.test(html), 'legacy 关注/审校/完成 categories are removed');
assert.ok(filtersHtml.includes('>全部<') && filtersHtml.includes('>确认<')
  && filtersHtml.includes('>R1<') && filtersHtml.includes('>R2<') && filtersHtml.includes('>拒绝<'),
  'category labels match the requested five buttons');
assert.ok(!filtersHtml.includes('关注') && !filtersHtml.includes('审校') && !filtersHtml.includes('完成'),
  'category bar no longer shows 关注/审校/完成');
assert.ok(filtersHtml.includes('aria-pressed') && filtersHtml.includes('role="group"'),
  'category buttons keep accessible pressed state');
const fullFilter = fs.readFileSync(path.join(root, 'workspace', 'full-filter.js'), 'utf8');
assert.ok(html.includes('full-filter.js'), 'full-document filter model is loaded before app.js');
assert.ok(fullFilter.includes("statuses: ['confirmed']") && fullFilter.includes("['reviewer1']")
  && fullFilter.includes("['reviewer2']") && fullFilter.includes("['rejected']"),
  'five categories map to the existing normalized statuses');
assert.ok(fullFilter.includes('superseded') && fullFilter.includes('runState.seq'),
  'full-document filter drops stale async results with a sequence guard');
assert.ok(app.includes('SerapiFullFilter') && app.includes('filterRunState'),
  'workspace runs the full-document filter through the guarded model');
assert.ok(app.includes('function loadFullStatusIndex') && app.includes('rowStatuses')
  && app.includes('FILTER_STATUS_CHUNK'),
  'status categories scan the whole document with metaOnly row statuses');
assert.ok(app.includes('function loadFullTextCorpus') && app.includes('scanRows'),
  'source/target filtering scans the whole document corpus once');
assert.ok(app.includes('function runDocumentFilter') && app.includes('filterTextCorpus'),
  'workspace has one debounced full-document filter driver');
assert.ok(app.includes('state.statusFilter') && !app.includes('state.filter === "attention"'),
  'workspace status filter state replaces the old local category filter');
assert.ok(app.includes('function visibleSegments') && app.includes('filterHits[i] - 1'),
  'segment list renders full-document hit row numbers');
assert.ok(app.includes('function applyDocumentFilterResult') && app.includes('filterSavedScrollTop'),
  'clearing the filter restores the full scaffold and scroll position');
assert.ok(app.includes('正在读取全文') && app.includes('aria-busy'),
  'category/text filtering shows an explicit loading state');
assert.ok(!app.includes('loadAllFilteredRows') && !app.includes('scheduleNativeFilter'),
  'old startRows/reload filter strategy is gone; full-document hits drive the list');
assert.ok(!app.includes('function syncNativeFilterInfo'),
  'filter info reports the full-document result, not the native grid count');
assert.ok(app.includes('host.projectInfo'), 'page header prefers real project metadata');
assert.match(css, /body\.theme-blue[\s\S]*background-image/, 'blue theme has its own ambient background');
assert.match(css, /body\.theme-violet[\s\S]*background-image/, 'violet theme has its own ambient background');
assert.match(css, /body\.theme-warm[\s\S]*background-image/, 'warm theme has its own ambient background');
assert.ok(app.includes('function openUpdateOverlay'), 'update results use an in-app overlay');
assert.ok(!app.includes('window.confirm'), 'update flow no longer uses native confirm');
assert.ok(app.includes('function updateDeferUntil'), 'update reminders can be deferred for a day');
assert.ok(html.includes('updateOverlay') && html.includes('updateDownload'), 'update overlay has download/skip controls');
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
assert.ok(app.includes('jumpToRows') && allowJson.includes('jumpToRows'), 'long-document jump uses the atomic jumpToRows API');
assert.ok(app.includes('Number(candidate.no) !== Number(seg.no)'), 'detail reads cannot overwrite the selected row identity');
assert.ok(app.includes('documentRowTotal = Number(listed.value.total)'), 'workspace tracks the real document row total');
assert.ok(!app.includes('if (info && info.engineVisible) await refreshWorkspaceFromEngine()'), 'hidden Engine still polls for real rows');
assert.ok(html.includes('data-settings-section') && html.includes('settingsLineLimit') && html.includes('settingsCompareMode'), 'settings uses grouped sections and word-limit controls');
assert.ok(html.includes('hitOrder') && app.includes('hit_order'), 'TM/TB order is configurable');
assert.ok(app.includes('updateEditorLimitHint') && app.includes('over-limit'), 'over-limit lines get inline feedback');
assert.ok(app.includes('paneSelectionMemory') && app.includes('selectionchange'), 'Ctrl+E remembers selections from both panes');
assert.ok(app.includes('function insertTargetLineBreak') && app.includes('lineRuns.splice') && app.includes('focusTargetLine'), 'Enter splits a target line into a new editor row');
assert.ok(app.includes('function mergeTargetLineIntoPrevious') && app.includes('event.key !== "Backspace"'), 'Backspace at a line start merges into the previous line');
assert.ok(app.includes('source-only') && app.includes('code-row:not(.source-only)'), 'source-only alignment rows never create trailing target newline tags');
assert.ok(app.includes('requestAnimationFrame(updateSplitHandle)') && app.includes('ResizeObserver'), 'editor splitter follows content/layout changes');
assert.ok(app.includes('languageName(srcLang)') && app.includes('col-label.source'), 'source/target language labels follow page metadata');
assert.ok(app.includes('Plain selection/auto-advance must never focus') && app.includes('detail = await readDetail();'), 'selecting/auto-advancing reads rows before any Engine activation');
assert.ok(app.includes('const rows = Array.from(document.querySelectorAll("#codePane .code-row"))') && app.includes('moveTargetCaret'), 'Arrow keys move between paired code rows');
assert.ok(app.includes('concordanceHighlightHtml') && app.includes('ci-hit') && app.includes('cd-author'), 'concordance highlights the query and shows the TM author');
assert.ok(html.includes('concordance-body') && html.includes('concordance-detail') && html.includes('concordanceDirection'), 'concordance uses the approved split results/detail layout');
assert.ok(app.includes('concordanceTokenHtml') && app.includes('renderTagPill(run, tagRuleFor(run.token))'), 'concordance tags reuse the editor tag rendering');
assert.ok(app.includes('openAssetCapture();') && !app.includes('else lookupCurrentWord();'), 'Ctrl+D captures a personal asset instead of dictionary lookup');
assert.ok(!termsAdd.includes('newTermApi') && !termsAdd.includes('termContextReq = function'), 'terms_add must not shadow the working term context API');
assert.ok(app.includes('function loadMoreSegments') && app.includes('initSegmentScrollLoader'), 'segment list loads adjacent windows near scroll edges');
assert.ok(allowJson.includes('"windowRows"') && app.includes('function loadVirtualBlock'), 'viewport scroll loads row blocks through windowRows');
assert.ok(app.includes('function enableVirtualRows') && app.includes('function loadVirtualBlock'), 'server-side row model with block cache exists');
assert.ok(app.includes('function renderVirtualEditor') && app.includes('段加载中'), 'unloaded rows render a skeleton editor');
assert.ok(app.includes('Scrolling only loads data around the viewport') && !app.includes('virtualSelectionLockNo'), 'scrolling never changes the focus row');
assert.ok(app.includes('focusWasVirtual') && app.includes('Do not re-render a normal editor'), 'background block loads do not steal the editor caret');
assert.ok(app.includes('virtualBlockPromises') && app.includes('pointerover'), 'in-flight block sharing and pointer prefetch are wired');
assert.ok(app.includes('makeVirtualPlaceholder') && app.includes('seg-skeleton'), 'unloaded rows keep row numbers and show skeleton content');
assert.ok(app.includes('virtualLoadedBlocks') && app.includes('VIRTUAL_BLOCK_SIZE'), 'row block cache is bounded/evictable');
assert.ok(app.includes('const VIRTUAL_BLOCK_SIZE = 100'), 'row block size is the measured 100-segment value');
assert.ok(app.includes('virtualLoadedBlocks.size > 8'), 'row cache keeps a bounded eight-block window');
assert.ok(app.includes('virtualPriorityUntil') && app.includes('pointerdown'), 'selection/prefetch priority is wired');
assert.ok(app.includes('virtualBlockPromises'), 'concurrent block requests are shared');
assert.ok(app.includes('Seed the document identity on first load') && app.includes('currentDocumentUrl = engineUrl'), 'first load seeds document URL before periodic refresh');
assert.ok(app.includes('Re-activate the existing scaffold') && app.includes('segments.some((seg) => seg._virtual)'), 'reload re-activates the full virtual scaffold');
assert.ok(app.includes('boot binds listeners before empty state') || (app.indexOf('initSegmentScrollLoader();') < app.indexOf('await loadWorkspaceSnapshot();') && app.indexOf('initSplitter();') < app.indexOf('await loadWorkspaceSnapshot();')), 'boot binds listeners before empty state');
assert.ok(app.includes('paneSelectionRanges') && app.includes('CSS.highlights') && css.includes('::highlight(serapi-source-memory)'), 'source/target selections are retained visually');
assert.ok(html.includes('id="bgEditorOpacity"') && app.includes('editorOpacity') && app.includes('--editor-alpha'), 'background controls expose panel/editor transparency');
assert.ok(app.includes('function applyDocumentFilterResult') && app.includes('prefetchFilteredBlocks'),
  'filtered hits can load and render across the whole document');
assert.ok(app.includes('段号超出范围') && app.includes('withTimeout') && app.includes('jumpBusy'), 'jump validates range, times out and cannot re-enter');
assert.ok(allowJson.includes('jumpToRow'), 'jumpToRow is allowed by the Engine API allowlist');
const detailStart = app.indexOf('async function loadSegmentDetail');
const detailEnd = app.indexOf('async function', detailStart + 1);
const detailBody = detailStart >= 0 && detailEnd > detailStart ? app.slice(detailStart, detailEnd) : '';
assert.ok(detailBody && !detailBody.includes('invokeEngineApi("activateRow"'), 'loadSegmentDetail never activates the Engine row for auto selection');
assert.ok(app.includes('jumpToRow'), 'explicit jump keeps Engine activation available');
assert.ok(app.includes('function applyFilterConditions') && app.includes('function renderFilterChips'), 'filter conditions render and apply');
assert.ok(html.includes('run-lines.js'), 'flat row runs are normalized in the workspace');
assert.ok(app.includes('SerapiRuns.toLines'), 'the editor converts list-row flat runs to lines');
assert.ok(tagProfile.includes('resolveProfile') && tagProfile.includes('projectKeyFromUrl'), 'tag profile exposes layered resolution and project keys');
assert.ok(app.includes('function insertTargetLineBreak'), 'Enter inserts a visual/token line break in the target editor');
assert.ok(app.includes('node.tagName === "BR"'), 'target serialization preserves <br> as newline tokens');
assert.ok(app.includes('hitsCache'), 'TM/TB hits are reused briefly instead of refetched on every focus');
assert.ok(app.includes('hitsLoading') && app.includes('正在读取记忆与术语'), 'TM/TB pane shows a loading state instead of the empty message');
assert.ok(app.includes('hitsLoadingKey'), 'an in-flight TM/TB request is not restarted by the 3s workspace refresh');
assert.ok(app.includes('Start the slow TM/TB request alongside'), 'TM/TB starts in parallel with segment detail work');
assert.ok(app.includes('function rowsSignature'), 'unchanged poll snapshots skip the full DOM rebuild');
assert.ok(app.includes('HITS_CACHE_LIMIT'), 'TM/TB cache memory is bounded');
assert.ok(app.includes('HITS_REVALIDATE_AFTER_MS'), 'cached TM/TB results are revalidated in the background');
assert.ok(app.includes('HITS_AUTO_REFRESH_MS'), 'TM/TB refreshes in the background while a segment stays focused');
assert.ok(app.includes('options.background') || app.includes('{ background: true }'), 'background revalidation does not blank the visible TM/TB pane');
assert.ok(app.includes('draftTimers.delete(seg.key)'), 'draft timers are cleaned up after saving');
assert.ok(app.includes('TM/TB must still refresh'), 'refocusing a cached segment still triggers the TM/TB pane');
assert.ok(app.includes('function diffPlainText') && app.includes('hitRateValue(hit) >= 100'), '>=100% TM hits suppress the source diff and ignore tag placeholders');
assert.ok(app.includes('function applyWindowBackgroundConfig'), 'background tuning is applied as CSS variables');
assert.ok(app.includes('LEGACY_OUTER_THEMES') && app.includes('TAG_PALETTES'), 'old theme values migrate to paired themes');
assert.ok(css.includes('body.theme-graphite') && css.includes('.editor-theme-graphite'), 'paired dark outer/editor tokens exist');
assert.ok(css.includes('::highlight(serapi-term-src)') && !css.includes('text-decoration: underline 1px'), 'TB highlights use background only');
assert.ok(css.includes('.row-divider { width: 1px; background: transparent;'), 'the resizer owns the only column divider line');
assert.ok(css.includes('body.has-window-bg .panel'), 'workspace panels become translucent only with a custom background');
assert.ok(app.includes('function segmentSearchText'), 'segment filter searches source, target, speaker and tag values');
assert.ok(app.includes('known.label || known.name'), 'segment-list tags fall back to row tag values');
assert.ok(app.includes('tgtPlain') && app.includes('stripHitTagMarkers'), 'TM insertion strips tag placeholders');
assert.ok(app.includes('function openTagProfileFromPill'), 'clicking a source tag opens the project rule editor');
assert.ok(app.includes('#codePane .source-text .tag-pill'), 'tag quick-classify click is limited to source tags');
assert.ok(app.includes('function semanticRuleFor'), 'workspace applies project tag semantics before legacy rules');
assert.ok(app.includes('refreshTagProfile'), 'workspace loads the project tag profile');
assert.ok(css.includes('.tag-pill.tag-sprite') && css.includes('.tag-pill.tag-item'), 'sprite/item tag classes exist');
assert.ok(tagProfile.includes('builtin:variable:rxt'), 'tag profile ships conservative built-in rules');
assert.ok(app.includes('function suggestTagRuleClose'), 'tag rule editor suggests matching close tags');
assert.ok(app.includes('function tagRuleLooksClose'), 'tag close detection understands token kinds');
assert.ok(app.includes('function exportAssets'), 'personal assets can be exported');
assert.ok(app.includes('function importAssetsFromFile'), 'personal assets can be imported');
assert.ok(html.includes('assetsExport') && html.includes('assetsImportFile'), 'asset import/export controls present');
assert.ok(app.includes('targetInlineHtml'), 'segment list renders target tags inline');
assert.ok(app.includes('rememberTargetSelection'), 'hit insertion reuses the target caret');
assert.ok(app.includes('tagLabel'), 'QA carries human-readable tag labels');
assert.ok(app.includes('activateRow'), 'workspace activates rows before tmHits');
assert.ok(app.includes('function openTermEdit('), 'existing term edit wiring');
assert.ok(app.includes('function applyWindowBackground('), 'custom window background wired');
assert.ok(app.includes('function rememberAssetQuery('), 'asset query history wired');
assert.ok(app.includes('function setStatusCategory(') && app.includes('function scheduleDocumentFilterRun'),
  'workspace drives the full-document status filter');
assert.ok(app.includes('function runUpdateCheck('), 'workspace update check wired');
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
assert.ok(app.includes('statusDowngradeAllowed') && app.includes('const shouldWrite = userEdited'),
  'confirmed rows are not downgraded by stale status and Ctrl+S skips no-edit writes');
assert.ok(app.includes('const editSeqAtRead') && app.includes('if (localEditing)')
  && app.includes('liveActive._userEdited'),
  'async detail/snapshot cannot overwrite a segment being typed in');
assert.ok(app.includes('if (current._userEdited) return;'),
  'auto-advance is cancelled if the translator starts typing');
assert.ok(app.includes('seg._serverTgt === ""'),
  'an empty private baseline cannot turn Ctrl+Enter into a spurious write');
assert.ok(app.includes('confirmSegment", [seg.no, seg.key]')
  && fs.readFileSync(path.join(__dirname, '..', '..', 'bridge', 'row_ops.js'), 'utf8')
    .includes('rowIdOverride'),
  'confirm uses the same rowId as write instead of re-resolving a long-document row number');
assert.ok(app.includes('function projectLines') && app.includes('computeLimitSnapshot')
  && app.includes('projectLines(seg, "tgt")'),
  'line limits and rendered rows share one token projection');
assert.ok(app.includes('function selectAllTargetText') && app.includes('selectionCoversAllTargets')
  && app.includes('clearAllTargetText'),
  'Ctrl+A selects all target rows and Enter/Backspace can clear the selected segment');
assert.ok(app.includes('getData("text/plain")'),
  'external paste is forced to plain text');
assert.ok(fs.existsSync(path.join(root, 'workspace', 'similar.js'))
  && html.includes('similar.js') && app.includes('buildCandidates')
  && app.includes('adoptSimilarCandidate'),
  'document-internal similar-sentence suggestions are wired into the rail');
assert.ok(css.includes('.similar-section') && css.includes('.similar-diff-remove'),
  'similar-sentence candidates/diff are styled');
assert.ok(app.includes('function applyQaFocus') && app.includes('rangesForQaMatch')
  && app.includes('CSS.highlights.set("qa-focus"'),
  'QA clicks jump to the row and highlight the matching text without rewriting the editor');
assert.ok(app.includes('function punctuationRect')
  && app.includes('event.clientX < rect.left - pad'),
  'punctuation tooltip only triggers inside the glyph box');
assert.ok(app.includes('anchorRect.left + anchorRect.width / 2'),
  'punctuation tooltip is positioned from the punctuation, not the mouse');
assert.ok(app.includes('function applySegmentInfo')
  && app.includes('event.type === "segment-info"'),
  'async segment-info events update context/comments after the immediate stub response');
assert.ok(app.includes('verifyStatusWithTwoSources') && app.includes('statusVerifyTimers'),
  'a lower status must be confirmed by two native reads before downgrading locally');
const verifyAt = app.indexOf('async function verifyStatusWithTwoSources');
const currentBeforeReader = app.indexOf('let current = segments.find', verifyAt);
const readerAt = app.indexOf('const readSources', verifyAt);
assert.ok(verifyAt >= 0 && currentBeforeReader > verifyAt && readerAt > currentBeforeReader,
  'status verification initializes current before readSources closes over it');
assert.ok(app.includes('scheduleStatusForRowIds') && app.includes('refreshStatusesForRowIds'),
  'Engine status events refresh only the changed rows');
assert.ok(bridge.includes("source: 'dom-status', rowIds: changed"),
  'the bridge sends changed rowIds with status events');
assert.ok(app.includes('refreshRowCacheByRow", [current.no]'),
  'a stale/missing status row is refreshed from the native row before deciding');
assert.match(app, /segments\.length > 1200 \? 18000/, 'bulk status reconciliation backs off on long documents');
assert.ok(app.includes('seg._userEdited = true'),
  'only real user edits allow a confirmed row to be written again');
assert.ok(app.includes('speakerInherited') && app.includes('继承自')
  && css.includes('.speaker-chip.inherited'),
  'inherited speaker is visibly marked and explains where it came from');
assert.ok(sidecar.includes('"tgtTokens"') && sidecar.includes('"tagDefs"'),
  'TM token/tag definitions survive sidecar normalization');
assert.ok(app.includes('hitTagBadge') && app.includes('mapHitTokensToSource')
  && app.includes('insertTokensAtTarget'),
  'TM tags are visible and mapped to the current source before insertion');
assert.ok(css.includes('.hit-tag-badge') && css.includes('.tm-tag-preview'),
  'TM tag/newline indicators are styled');
assert.ok(app.includes('refreshNativeProgress') && app.includes('rowMeta'),
  'progress comes from native rows/meta, not sidecar row-window defaults');
assert.ok(html.includes('id="statusProgress" title="">—</b>'),
  'empty workspace does not show a fake demo progress');
assert.ok(html.includes('id="limitChip"') && html.includes('id="limitPopover"'),
  'limits are editable from the editor header');
assert.ok(app.includes('computeLimitSnapshot') && app.includes('applyLimitSnapshot'),
  'limits are recomputed live from the edited lines');
assert.ok(app.includes('charCodeAt(i) < 128 ? 0.5 : 1'),
  'live limit counting matches the fullwidth-1/halfwidth-0.5 rule');
assert.ok(html.includes('id="punctMode"') && html.includes('id="showSpacesToggle"'),
  'punctuation and space visualization have explicit controls');
assert.ok(app.includes('renderPunctuationView') && app.includes('CSS.highlights'),
  'punctuation is highlighted without mutating the editable DOM');
assert.ok(app.includes('space-dot') && css.includes('#7aa7e8'),
  'spaces use the PyQt6-style blue dot overlay');
assert.ok(html.includes('id="perfLiteToggle"') && css.includes('body.perf-lite'),
  'low-spec users can disable blur/background without changing text');
assert.ok(app.includes('const sameTarget =') && app.includes('scheduleHidePunctTip'),
  'punctuation popover stays still so its convert button is clickable');
assert.ok(app.includes('host.applyWindowChrome'),
  'theme changes repaint the native caption instead of keeping the old symbol color');
assert.ok(html.includes('id="serverName"') && html.includes('id="serverRemember"'),
  'account page exposes a custom server name/ID and an explicit save toggle');
assert.ok(app.includes('config.forget_server') && app.includes('quick-server-remove'),
  'saved servers can be removed from the account page');
assert.ok(app.includes('const shouldSave =') && app.includes('{ url: raw, name }'),
  'server name/ID is saved only when the user opts in, matching PyQt6 server_names');
assert.ok(app.includes('welcomeRefreshHistory'),
  'account page refreshes its saved-server list when reopened');
assert.ok(!sidecar.includes('"progress": project.get("progress") or'),
  'sidecar does not synthesize progress from the loaded row window');
assert.ok(app.includes('无修改，未写回'), 'Ctrl+S without edits must not PUT');
assert.ok(!app.includes('Number.MAX_SAFE_INTEGER'), 'confirmed status is not pinned forever');
assert.ok(app.includes('dictSelectionBound') && app.includes('dictLookupSeq'),
  'dictionary binding is idempotent and races are sequenced');
const bootStart = app.indexOf('async function bootWorkspace()');
const dictInitAt = app.indexOf('initDictionarySelection();', bootStart);
const emptyBranchAt = app.indexOf('if (!segments.length) {', bootStart);
assert.ok(bootStart >= 0 && dictInitAt > bootStart && emptyBranchAt > dictInitAt,
  'dictionary selection binds before the empty-workspace early return');
assert.ok(!app.includes('document.querySelector("#dictSection").hidden = !dictionary'),
  'snapshot applies must not hide a user dictionary result');
assert.ok(html.includes('id="dictSection"') && html.includes('在原文或译文中选中一个词'),
  'dictionary panel is visible with a selection hint');
console.log('WORKSPACE_CONTRACT: PASS');

const segmentApiSrc = fs.readFileSync(path.join(root, '..', 'bridge', 'segment_api.js'), 'utf8');
assert.ok(segmentApiSrc.includes('directWrite') && segmentApiSrc.includes('direct: true'), 'direct row PUT fallback exists');
assert.ok(segmentApiSrc.includes('sourceNewlineAttrs'), 'newline PM node reuses the source tag attrs');

assert.ok(html.includes('id="bgFileInput"') && app.includes('bgFileInput?.addEventListener') && app.includes('readAsDataURL'), 'background picker avoids the native dialog');

assert.ok(app.includes('function dataUrlToBlob') && app.includes('URL.createObjectURL') && app.includes('backgroundDisplayCss'), 'background images render through a blob URL');
