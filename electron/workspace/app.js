// Serapi Web Workspace — real Engine rows only; empty state uses welcome.

// Server-side row model: full row-number scaffold + blocks loaded near viewport.
const VIRTUAL_BLOCK_SIZE = 100;
const SEG_WINDOW_THRESHOLD = 500;
let SEG_ROW_ESTIMATE = 64;
const SEG_WINDOW_OVERSCAN = 320;
let virtualRowsEnabled = false;
const segRowHeights = new Map();
let segWindowState = null;
let virtualTotal = 0;
let virtualDocumentUrl = "";
const virtualLoadedBlocks = new Set();
const virtualLoadingBlocks = new Set();
const virtualBlockPromises = new Map();
const VIRTUAL_BLOCK_TTL_MS = 4000;
const virtualBlockLoadedAt = new Map();
const virtualBlockStale = new Set();
let virtualScrollTimer = 0;
let segListUserScrollAt = 0;
let segProgrammaticScrollUntil = 0;
let virtualPriorityUntil = 0;
const similarSeen = new Map();
let inlineAssist = null;
let similarCandidates = [];
let similarFullCorpus = null;
let similarScanInFlight = false;
let similarSelected = 0;
let similarDetailOpen = false;
let similarRefreshTimer = null;
let qaFocus = null;
let contextLines = [];
let previewRows = {};
let previewContextDoc = "";
let quoteQaIssues = [];
let tmReturnState = null;
const HIT_DETAIL_EXPANDED_KEY = "serapi:hitDetailExpanded";
let hitDetailSignature = "";
let hitDetailExpanded = (() => {
  try { return localStorage.getItem(HIT_DETAIL_EXPANDED_KEY) !== "0"; } catch (_) { return true; }
})();
const hitsManager = window.SerapiHitsManager.create();
const hitsCache = new Map();
const hitsRefreshTimers = new Map();
const HITS_CACHE_LIMIT = 24;
const HITS_CACHE_TTL_MS = 60000;
const HITS_REVALIDATE_AFTER_MS = 5000;
const HITS_AUTO_REFRESH_MS = 20000;
let hitsAutoRefreshTimer = 0;
let hitsBridgeDirty = false;
let termBaseNameByGuid = Object.create(null);
let termBaseLookupPending = false;
let termBaseLookupDone = false;
let termHighlightTimer = null;
let projectInfo = {};
let nativeProgress = null;
let nativeCounts = null;
let nativeProgressAt = 0;
let nativeProgressAttemptAt = 0;
let nativeProgressInFlight = false;
let nativeProgressQueuedForce = false;
let workspaceSource = "empty";
let dataSourceAnnounced = false;
let ambientWorkSeq = 0;
let ambientWorkTimer = 0;
let ambientWorkIdle = 0;

function cancelAmbientWork() {
  ambientWorkSeq += 1;
  clearTimeout(ambientWorkTimer);
  ambientWorkTimer = 0;
  if (ambientWorkIdle && typeof cancelIdleCallback === "function") {
    try { cancelIdleCallback(ambientWorkIdle); } catch (_) {}
  }
  ambientWorkIdle = 0;
}

function scheduleAmbientWork(seg, index, delay) {
  cancelAmbientWork();
  const seq = ambientWorkSeq;
  const run = () => {
    ambientWorkTimer = 0;
    ambientWorkIdle = 0;
    if (seq !== ambientWorkSeq) return;
    const live = segments[state.current];
    if (!live || !seg || String(live.key) !== String(seg.key)) return;
    const t0 = PERF_ON ? performance.now() : 0;
    // A selection already owns the hit pane while its rowId request is in
    // flight. Rendering the loading skeleton again here creates a second
    // blank->content paint (visible TM/TB flicker); the response renders once.
    if (!hitsLoading) renderHits();
    renderContext();
    renderQA();
    renderSegmentInfoExtras();
    // renderEditor/renderHits own the shared punctuation/term schedule. Ambient
    // work must never start a second punctuation scan after the first paint:
    // that is the extra pass that made segment-list navigation look like
    // highlight jitter.
    if (PERF_ON) perfAdd("ambientWork", performance.now() - t0, { rows: segments.length });
  };
  const start = () => {
    if (seq !== ambientWorkSeq) return;
    if (typeof requestIdleCallback === "function") {
      ambientWorkIdle = requestIdleCallback(run, { timeout: 200 });
    } else {
      ambientWorkTimer = setTimeout(run, 16);
    }
  };
  if (Number(delay) > 0) ambientWorkTimer = setTimeout(start, Number(delay));
  else start();
}
const SEGMENT_DETAIL_CACHE_TTL_MS = 15000;
const segmentDetailCache = new Map();
const segmentDetailInFlight = new Map();
let uiConfig = { outer_theme: "paper", editor_theme: "follow", tag_palette: "follow", editor_font_size: 16, editor_line_style: "zebra", tag_display: "long", hit_order: "tm", hit_insert_mode: "caret", line_count_mode: "all", text_tone: "standard", ui_font_size: "comfortable", show_context_card: true, show_dict_card: false };

let fontSettingsController = null;

function getFontSettingsController() {
  if (fontSettingsController) return fontSettingsController;
  const factory = window.SerapiFontSettings;
  if (!factory || typeof factory.create !== "function") return null;
  fontSettingsController = factory.create({
    document,
    storage: localStorage,
    getProjectInfo: () => projectInfo,
    esc,
  });
  return fontSettingsController;
}

function initFontSettings() {
  const controller = getFontSettingsController();
  if (controller) controller.init();
}

function applyFontSettings() {
  const controller = getFontSettingsController();
  if (controller) controller.apply();
}

function splitScriptRuns(text, fallback) {
  const controller = getFontSettingsController();
  return controller ? controller.splitScriptRuns(text, fallback) : [{ script: "cjk", text: String(text || "") }];
}

function fontScriptFallback(side) {
  const controller = getFontSettingsController();
  return controller ? controller.fontScriptFallback(side) : "cjk";
}

const TB_DETAIL_PREFS_KEY = "serapi:tbDetailPrefs";
function readTbDetailPrefs() {
  try {
    const raw = JSON.parse(localStorage.getItem(TB_DETAIL_PREFS_KEY) || "{}");
    return { languages: raw.languages !== false, definitions: raw.definitions !== false, examples: raw.examples !== false };
  } catch (_) {
    return { languages: true, definitions: true, examples: true };
  }
}
let tbDetailPrefs = readTbDetailPrefs();
const tbDetailPending = new Map();
let tbDetailReqSeq = 0;
let termDeletePending = null;

function defaultTagRules() { return tagProfileUi.defaultTagRules(); }
function loadLegacyTagRules() { return tagProfileUi.loadLegacyTagRules(); }
function normalizeRuleText(value) { return tagProfileUi.normalizeRuleText(value); }
function rulePatternMatches(pattern, name, display) { return tagProfileUi.rulePatternMatches(pattern, name, display); }
function ruleEntries(key) { return tagProfileUi.ruleEntries(key); }
function findRuleEntry(key, name, display) { return tagProfileUi.findRuleEntry(key, name, display); }
function isNewlineTag(name, display, token) { return tagProfileUi.isNewlineTag(name, display, token); }
function currentProjectProfile() { return tagProfileUi.currentProjectProfile(); }
function currentGlobalProfile() { return tagProfileUi.currentGlobalProfile(); }
function migrateLegacyGlobalTagRules() { return tagProfileUi.migrateLegacyGlobalTagRules(); }
function setTagProfileStatus(text) { return tagProfileUi.setTagProfileStatus(text); }
function renderTagProfileList() { return tagProfileUi.renderTagProfileList(); }
function updateTagProfileFormVisibility(category) { return tagProfileUi.updateTagProfileFormVisibility(category); }
function openTagProfileEditor(rule) { return tagProfileUi.openTagProfileEditor(rule); }
function readTagProfileForm(existingId) { return tagProfileUi.readTagProfileForm(existingId); }
async function saveTagProfileRule() { return tagProfileUi.saveTagProfileRule(); }
function readProjectQaForm() { return tagProfileUi.readProjectQaForm(); }
function fillProjectQaForm(settings) { return tagProfileUi.fillProjectQaForm(settings); }
async function saveProjectQaSettings() { return tagProfileUi.saveProjectQaSettings(); }
async function openTagProfile() { return tagProfileUi.openTagProfile(); }
function switchTagProfileTab(name) { return tagProfileUi.switchTagProfileTab(name); }
function closeTagProfile() { return tagProfileUi.closeTagProfile(); }
function initTagProfileUi() { return tagProfileUi.initTagProfileUi(); }
function semanticRuleFor(token) { return tagProfileUi.semanticRuleFor(token); }
function isProjectNewlineToken(token) { return tagProfileUi.isProjectNewlineToken(token); }
function isProjectCustomNewlineToken(token) { return tagProfileUi.isProjectCustomNewlineToken(token); }
async function refreshTagProfile(force) { return tagProfileUi.refreshTagProfile(force); }
function tagRuleFor(token) { return tagProfileUi.tagRuleFor(token); }



const statusLabels = {
  confirmed: "已确认", edited: "编辑", reviewer1: "R1", reviewer2: "R2",
  rejected: "拒绝", untranslated: "未译", draft: "草稿"
};
const statusClass = { confirmed: "confirmed", edited: "edited", reviewer1: "r1", reviewer2: "r2", rejected: "rejected", untranslated: "untranslated", draft: "edited" };

// Raw memoQ statuses can reach the workspace through older list/action paths.
// Normalize them once for display, sorting, filters, pending guards and the
// confirm watchdog. partiallyEdited is an in-progress state, not confirmed.
function normalizeStatus(status) {
  const raw = String(status || "").trim();
  const low = raw.toLowerCase().replace(/[\s_-]+/g, "");
  if (!low) return "untranslated";
  if (low === "partiallyedited" || low === "partial" || low === "inprogress") return "edited";
  if (low === "manuallyconfirmed" || low === "trconfirmed" || low === "translated"
      || low === "translatedconfirmed" || low === "confirmed") return "confirmed";
  if (low === "reviewer2confirmed" || low === "r2confirmed" || low === "proofread"
      || low === "proofreader2" || low === "reviewer2") return "reviewer2";
  if (low === "reviewer1confirmed" || low === "r1confirmed" || low === "reviewed"
      || low === "proofreader1" || low === "reviewer1") return "reviewer1";
  if (low === "rejected") return "rejected";
  if (low === "untranslated" || low === "notstarted") return "untranslated";
  if (low === "edited" || low === "draft") return "edited";
  return raw;
}
function statusLabel(status) {
  return statusLabels[normalizeStatus(status)] || "—";
}

function targetStateText(seg) {
  if (!seg) return "—";
  return seg.locked ? `${statusLabel(seg.status)} · 锁定` : statusLabel(seg.status);
}
function statusClassOf(status) {
  return statusClass[normalizeStatus(status)] || "edited";
}

function setConnectionState(connected) {
  const conn = document.querySelector("#connState");
  const text = document.querySelector("#connText");
  if (!conn) return;
  conn.classList.toggle("offline", !connected);
  if (text) text.textContent = connected ? "memoQ 已连接" : "memoQ 未连接";
}

function updateDataSource() {
  const el = document.querySelector("#dataSource");
  if (!el) return;
  if (workspaceSource === "engine-listRows") {
    setConnectionState(true);
    el.textContent = `数据：memoQ 实时 · ${segments.length} 段`;
    el.classList.add("live");
    if (!dataSourceAnnounced) {
      dataSourceAnnounced = true;
      toast(`已加载 memoQ 实时数据：${segments.length} 段`);
    }
  } else {
    setConnectionState(false);
    el.textContent = "数据：未连接";
    el.classList.remove("live");
  }
}

function progressUnitLabel(unit) {
  const key = String(unit || "").toLowerCase();
  if (key === "words" || key === "word") return "词";
  if (key === "characters" || key === "character" || key === "chars") return "字";
  if (key === "segments" || key === "segment") return "段";
  return key ? String(unit) : "";
}

function isJaZhPair() {
  const src = String(projectInfo.sourceLang || "").toLowerCase();
  const tgt = String(projectInfo.targetLang || "").toLowerCase();
  return /^(ja|jpn|jp)(-|$)/.test(src) && /^(zh|zho|chi|chs|cht|cn)(-|$)/.test(tgt);
}

// memoQ 的 /rows/meta 只按它自己的统计单位返回 completed/all；不能用 words
// 冒充字符数。日→中在 memoQ 个人设置切到字符后，unit 会变成 characters，
// 这里随 unit 显示；否则如实显示词，并在 title 里给出原生总字符数。
function renderNativeProgress() {
  const status = document.querySelector("#statusProgress");
  const foot = document.querySelector("#progressText");
  const bar = document.querySelector(".mini-progress i");
  const progress = nativeProgress && nativeProgress.progress;
  if (!progress || !Number.isFinite(Number(progress.all))) {
    if (status) status.textContent = "—";
    if (foot) foot.textContent = "—";
    if (bar) bar.style.width = "0%";
    return;
  }
  const unit = progressUnitLabel(progress.unit);
  const done = Number(progress.completed) || 0;
  const all = Number(progress.all) || 0;
  const percent = Math.max(0, Math.min(100, Number(progress.percentage) || 0));
  const doneText = done.toLocaleString();
  const allText = all.toLocaleString();
  const suffix = unit ? " " + unit : "";
  const totalChars = Number((nativeCounts || {}).characters);
  const charHint = (isJaZhPair() && progress.unit === "words"
    && Number.isFinite(totalChars) && totalChars > 0)
    ? ` · 总 ${totalChars.toLocaleString()} 字` : "";
  if (foot) foot.textContent = `${doneText} / ${allText}${suffix}`;
  if (status) {
    status.textContent = `${doneText} / ${allText}${suffix} · ${percent.toFixed(1)}%${charHint}`;
    status.title = "";
  }
  if (bar) bar.style.width = `${percent}%`;
  if (status && charHint) {
    status.title = `memoQ 当前按词统计（${doneText} / ${allText} 词）。原生总字符数 ${totalChars.toLocaleString()} 字；如需精确字符进度，请在 memoQ 个人设置中把统计单位切换为字符。`;
  }
}

async function refreshNativeProgress(force = false) {
  const host = window.serapiHost;
  if (!host || !host.invokeEngineApi) return false;
  if (nativeProgressInFlight) { if (force) nativeProgressQueuedForce = true; return false; }
  const now = Date.now();
  if (!force && now - nativeProgressAttemptAt < 8000) return false;
  nativeProgressAttemptAt = now;
  nativeProgressInFlight = true;
  const requestDocument = String(currentDocumentUrl || ""), requestGeneration = engineSync ? engineSync.getDocumentGeneration() : 0;
  try {
    const reply = await host.invokeEngineApi("rowMeta", []);
    if (requestDocument !== String(currentDocumentUrl || "") || requestGeneration !== (engineSync ? engineSync.getDocumentGeneration() : 0)) return false;
    const value = reply && reply.ok ? reply.value : null;
    if (!value || !value.ok || !value.progress) return false;
    nativeProgress = { progress: value.progress, counts: value.counts || {} };
    nativeProgressAt = Date.now();
    renderNativeProgress();
    return true;
  } catch (_) {
    return false;
  } finally {
    nativeProgressInFlight = false;
    if (nativeProgressQueuedForce) { nativeProgressQueuedForce = false; nativeProgressAttemptAt = 0; refreshNativeProgress(true).catch(() => {}); }
  }
}

function resetNativeProgressForDocumentChange() { const c = getPageMetaController(); if (c) c.resetForDocumentChange(); }
const pageMetaContext = {
  get projectInfo() { return projectInfo; }, set projectInfo(v) { projectInfo = v; },
  get nativeCounts() { return nativeCounts; }, set nativeCounts(v) { nativeCounts = v; },
  get nativeProgress() { return nativeProgress; }, set nativeProgress(v) { nativeProgress = v; },
  get termBaseNameByGuid() { return termBaseNameByGuid; }, set termBaseNameByGuid(v) { termBaseNameByGuid = v; },
  get termBaseLookupPending() { return termBaseLookupPending; }, set termBaseLookupPending(v) { termBaseLookupPending = v; },
  get termBaseLookupDone() { return termBaseLookupDone; }, set termBaseLookupDone(v) { termBaseLookupDone = v; },
  get nativeProgressAt() { return nativeProgressAt; }, set nativeProgressAt(v) { nativeProgressAt = v; },
  get nativeProgressAttemptAt() { return nativeProgressAttemptAt; }, set nativeProgressAttemptAt(v) { nativeProgressAttemptAt = v; },
  get currentDocumentUrl() { return currentDocumentUrl; },
  get documentGeneration() { return engineSync ? engineSync.getDocumentGeneration() : 0; },
  get workspaceSource() { return workspaceSource; },
};

let pageMetaController = null;

function getPageMetaController() {
  if (pageMetaController) return pageMetaController;
  const factory = window.SerapiPageMeta;
  if (!factory || typeof factory.create !== "function") return null;
  pageMetaController = factory.create({
    document, window, ctx: pageMetaContext,
    clearTmReturn, applyFontSettings, renderNativeProgress, refreshNativeProgress, setConnectionState,
  });
  return pageMetaController;
}

async function refreshPageMeta() {
  const controller = getPageMetaController();
  if (controller) return controller.refreshPageMeta();
  return undefined;
}

async function loadBuildInfo() {
  const controller = getPageMetaController();
  if (controller) return controller.loadBuildInfo();
  return undefined;
}

function applySnapshot(snapshot, options) {
  if (!snapshot || !Array.isArray(snapshot.segments) || !snapshot.segments.length) return false;
  tagRender.projectSegments(snapshot.segments);
  enterWorkspaceView();
  const welcome = document.querySelector("#welcome");
  if (welcome) welcome.hidden = true;
  // 段列表快照来自 Engine 行缓存，可能比服务端旧。已确认/已审校的行不能被
  // 一次旧快照批量降级成“已编辑”；真实降级由 refreshVisibleStatuses() 的
  // 服务端只读状态刷新来确认（它会绕过这里）。
  // Row keys are document-scoped. A document switch must never carry the old
  // document's R1/R2/confirmed statuses onto rows with the same numeric key.
  const previousStatus = options && options.documentChanged
    ? new Map() : new Map(segments.map((seg) => [String(seg.key), seg.status]));
  if (options && options.documentChanged) {
    clearTmReturn();
    hitsView.cancelPendingJump();
  }
  setSegments(snapshot.segments);
  let snapshotChanges = 0;
  for (const seg of segments) {
    const prev = previousStatus.get(String(seg.key));
    if (!prev) continue;
    if (seg.status && !statusAuthority.canProject({ key: seg.key, status: seg.status, source: "listRows" })) {
      const pending = statusAuthority.get(seg.key);
      if (pending) seg.status = pending.status;
      continue;
    }
    if (!statusDowngradeAllowed.has(String(seg.key))
        && freshStatusAvailable !== false
        && statusRank(prev) >= statusRank("confirmed") && statusRank(seg.status) < statusRank(prev)) {
            seg.status = prev;
    } else if (prev !== seg.status && snapshotChanges < 20) {
      snapshotChanges += 1;
          }
  }
  contextLines = Array.isArray(snapshot.contextLines) ? snapshot.contextLines : [];
  qaIssues = Array.isArray(snapshot.qa) ? snapshot.qa : [];
  // E282: 快照只在显式携带 hits 时覆盖命中面板。同文档的周期刷新与窗口
  // 滑动不带 hits 字段，无权清空——清空后下一次 renderHits 会把真实命中画
  // 成假的「没有记忆或术语命中」。跨文档清空由 docChanged 路径负责。
  if (Array.isArray(snapshot.hits)) hits = snapshot.hits;
  projectInfo = Object.assign({}, projectInfo, snapshot.project || {});
  workspaceSource = snapshot.source || (snapshot.synthetic ? "synthetic" : "engine-listRows");
  state.current = Math.max(0, Math.min(segments.length - 1, Number(snapshot.current) || 0));
  state.currentLine = Math.max(0, Number(snapshot.currentLine) || 0);
  state.selectedHit = 0;
  state.selectedHitKey = "";
  resetHitsRenderSignature();
  renderNativeProgress();
  document.querySelector("#contextPanel").hidden = contextLines.length === 0;
  const dictionary = snapshot.dictionary || null;
  if (dictionary) {
    // 真实 Engine 快照固定 dictionary:null；不要因此隐藏用户主动查到的结果。
    document.querySelector("#dictSection").hidden = false;
    document.querySelector("#dictTerm").textContent = dictionary.term || "";
    document.querySelector("#dictReading").textContent = dictionary.reading || "";
    document.querySelector("#dictMeaning").textContent = dictionary.meaning || "";
    document.querySelector(".dict-source").textContent = dictionary.source || "个人库";
  }
  updateDataSource();
  scheduleSimilarRefresh(120);
  setTimeout(() => { try { maybeShowTour(); } catch (_) {} }, 500);
  return true;
}

async function loadEngineSnapshot() {
  const host = window.serapiHost;
  if (!host || !host.invokeEngineApi || !host.sidecar) return false;
  // The engine page may still be loading when the workspace boots. Retry
  // briefly; with no data the welcome screen takes over instead of demo rows.
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const listed = await host.invokeEngineApi("listRows", []);
      if (listed && listed.ok && listed.value && listed.value.ok) {
        if (listed.value.filtered) {
          // 工作区重载后引擎仍停在上一次原生状态过滤上：清掉再重试，绝不把
          // 命中数当成文档总段数。
          await clearNativeStatusFilter();
          continue;
        }
        const rows = listed.value.rows;
        if (Array.isArray(rows) && rows.length) {
          const normalized = await host.sidecar.call("workspace.normalize", {
            rows,
            project: { name: "memoQ", file: "", languages: "", progress: null },
          });
          if (normalized && normalized.ok && normalized.result) {
            lastRowsSignature = rowsSignature(rows);
            documentRowTotal = Number(listed.value.total) || rows.length;
            const applied = applySnapshot(normalized.result);
            ensureVirtualScaffold();
            if (!virtualRowsEnabled && documentRowTotal > segments.length) {
              enableVirtualRows(documentRowTotal, segments);
              renderSegmentList();
              loadVirtualBlock(segments[state.current] ? segments[state.current].no : 1).catch(() => {});
            }
            // Seed the document identity on first load. Without this, the first
            // periodic refresh sees docChanged=true and resets the virtual row
            // scaffold, leaving segments full but virtualRowsEnabled=false.
            try {
              const info = await host.info();
              const engineUrl = String((info && info.engineUrl) || "");
              if (engineUrl) currentDocumentUrl = engineUrl;
            } catch (_) {}
            return applied;
          }
        }
      }
    } catch (_) {}
    await new Promise((resolve) => setTimeout(resolve, 180));
  }
  return false;
}

function makeVirtualPlaceholder(no) {
  return {
    no, key: null, src: "", tgt: "", srcLines: [], tgtLines: [""],
    srcRuns: [[]], tgtRuns: [[]], srcTags: [], tgtTags: [],
    status: "untranslated", rate: null, tmRate: 0, locked: false, maxLen: 0,
    comments: 0, contextId: "", speaker: "", _virtual: true, _loading: true,
  };
}

function ensureVirtualScaffold() {
  // A first listRows can report total=100 before the bridge sees the real
  // document total. virtualTotal then stays 100 while documentRowTotal grows
  // to 2150; use the larger value so the scaffold is expanded instead of
  // leaving a 100-row window that cannot scroll or jump.
  const total = Math.max(Number(virtualTotal) || 0, Number(documentRowTotal) || 0);
  if (!virtualRowsEnabled || !total || segments.length >= total) return false;
  const loaded = segments.filter((seg) => seg && !seg._virtual);
  if (!enableVirtualRows(total, loaded)) return false;
  virtualTotal = total;
  documentRowTotal = total;
  renderSegmentList();
  const currentNo = segments[state.current] ? segments[state.current].no : 1;
  loadVirtualBlock(currentNo).catch(() => {});
  return true;
}

function enableVirtualRows(total, loadedRows) {
  if (total <= segments.length) return false;
  const byNo = new Map();
  for (const row of loadedRows || []) {
    if (row && Number(row.no) >= 1) byNo.set(Number(row.no), row);
  }
  const next = new Array(total);
  for (let i = 1; i <= total; i += 1) next[i - 1] = byNo.get(i) || makeVirtualPlaceholder(i);
  setSegments(next);
  virtualRowsEnabled = true;
  virtualTotal = total;
  virtualDocumentUrl = currentDocumentUrl;
  documentRowTotal = total;
  return true;
}

function mergeVirtualRows(rows) {
  if (!Array.isArray(rows)) return false;
  let changed = false;
  for (const row of rows) {
    const no = Number(row && row.no);
    if (!Number.isFinite(no) || no < 1 || no > segments.length) continue;
    const existing = segments[no - 1];
    if (existing && (existing._dirty || existing._userEdited)) continue;
    tagRender.projectSegmentText(row);
    const placeholder = makeVirtualPlaceholder(no), merged = window.SerapiSegmentDetail.mergeSourceSnapshot(existing, row, window.SerapiRowCore, window.SerapiTagCore);
    segments[no - 1] = Object.assign(placeholder, merged, { _virtual: false, _loading: false });
    changed = true;
  }
  return changed;
}

const remoteContentRows = new Map();
let remoteContentTimer = 0;
let remoteNormalizeSeq = 0;
let remoteHitsInvalidateTimer = 0;
const remoteConflictNotified = new Set();
// E283：写回权威分歧一次性告警集合（key = seg.key/no）。
const writeDivergedNotified = new Set();
const REMOTE_CONTENT_FIELDS = [
  "src", "tgt", "srcLines", "tgtLines", "srcRuns", "tgtRuns",
  "srcTags", "tgtTags", "status", "rate", "locked", "_legacySrcLen",
];

function isConfirmedStatusValue(value) {
  const status = normalizeStatus(value);
  return status === "confirmed" || status === "reviewer1" || status === "reviewer2";
}

function virtualBlockKeyForRowNo(rowNo) {
  const no = Number(rowNo);
  if (!Number.isFinite(no) || no < 1) return 0;
  return Math.floor((no - 1) / VIRTUAL_BLOCK_SIZE) * VIRTUAL_BLOCK_SIZE + 1;
}

function markVirtualBlockStaleForRowNo(rowNo) {
  const key = virtualBlockKeyForRowNo(rowNo);
  if (key && virtualLoadedBlocks.has(key)) virtualBlockStale.add(key);
}

function patchSegmentListRow(seg) {
  const listEl = document.querySelector("#segList");
  if (!listEl || !seg) return;
  if (filterIsActive) { renderSegmentList(); return; }
  const row = listEl.querySelector(`.seg[data-no="${Number(seg.no)}"]`);
  if (!row) return;
  const wrap = document.createElement("div");
  wrap.innerHTML = segmentRowHtml(seg, segments[state.current] === seg);
  const next = wrap.firstElementChild;
  if (!next) return;
  row.className = next.className;
  for (const name of ["data-no", "data-status", "data-locked"]) { if (next.hasAttribute(name)) row.setAttribute(name, next.getAttribute(name)); else row.removeAttribute(name); }
  row.innerHTML = next.innerHTML;
  requestAnimationFrame(() => {
    try { measureSegmentWindow(); } catch (_) {}
    try { updateSegReturn(); } catch (_) {}
  });
}
function scheduleRemoteHitsInvalidation() {
  hitsEpoch += 1;
  hitsManager.invalidate();
  hitsCache.clear();
  hitsBridgeDirty = true;
  // The global invalidation abandons any in-flight request for the current
  // row. Re-open one with the new epoch instead of leaving hitsLoading stuck
  // until the user happens to re-select the row.
  const current = segments[state.current];
  if (current && current.key) scheduleHitsRefresh(current, "remote-invalidate", 180);
  clearTimeout(remoteHitsInvalidateTimer);
  remoteHitsInvalidateTimer = setTimeout(() => {
    try {
      const host = window.serapiHost;
      if (host && host.invokeEngineApi) {
        const clear = host.invokeEngineApi("invalidateHits", []);
        if (clear && clear.catch) clear.catch(() => {});
      }
    } catch (_) {}
  }, 180);
}

function applyRemoteSegment(remote) { return engineSync.applyRemoteSegment(remote); }

document.addEventListener("compositionend", () => { // E284：组合结束重放推迟的远端更新（须冒泡：editor-input capture 先清 composing，capture 重放会再中 defer 闸）
  const seg = segments[state.current]; if (!seg) return;
  if (seg._deferredRender) { // E297：合成期间被推迟的渲染（销毁 DOM 会毁掉 preedit）
    delete seg._deferredRender;
    try { renderEditor(seg); } catch (_) {}
  }
  if (!seg._deferredRemote) return;
  const d = seg._deferredRemote; delete seg._deferredRemote; applyRemoteSegment(d);
});


function queueRemoteContentRows(rows) { return engineSync.queueRemoteContentRows(rows); }
function loadVirtualBlock(rowNo, background) { return engineSync.loadVirtualBlock(rowNo, background); }
function loadVirtualBlockNow(rowNo, background) { return engineSync.loadVirtualBlockNow(rowNo, background); }
function scheduleVirtualScroll() { return engineSync.scheduleVirtualScroll(); }

async function loadWorkspaceSnapshot() {
  return loadEngineSnapshot();
}

const workspaceStore = window.SerapiStoreCore.createStore({ ui: {} });
function bindStoreGlobal(name, key, initial) {
  workspaceStore.set(key, initial);
  Object.defineProperty(window, name, {
    configurable: true,
    get() { return workspaceStore.get(key); },
    set(value) { workspaceStore.set(key, value); },
  });
}
bindStoreGlobal("segments", "segments", []);
bindStoreGlobal("hits", "hits", []);
bindStoreGlobal("qaIssues", "qaIssues", []);
bindStoreGlobal("filterHits", "filterHits", []);
bindStoreGlobal("filterMeta", "filterMeta", null);
bindStoreGlobal("filterIsActive", "filterIsActive", false);
bindStoreGlobal("hitsLoading", "hitsLoading", false);
bindStoreGlobal("hitsError", "hitsError", "");
bindStoreGlobal("hitsLoadingKey", "hitsLoadingKey", "");
bindStoreGlobal("hitsEpoch", "hitsEpoch", 0);
const state = workspaceStore.slice("ui", {
  current: 2, currentLine: 3, statusFilter: "all", hitFilter: "all",
  selectedHit: 0, selectedHitKey: "", contextCollapsed: false,
  filterText: "", filterConditions: [],
});
// Read-only selectors. Writes still go through the compatibility setters below
// so pending call sites can migrate one domain at a time.
function selectSegments() { return workspaceStore.get("segments"); }
function selectHits() { return workspaceStore.get("hits"); }
function selectQaIssues() { return workspaceStore.get("qaIssues"); }
function selectFilterHits() { return workspaceStore.get("filterHits"); }
function selectFilterMeta() { return workspaceStore.get("filterMeta"); }
function selectFilterIsActive() { return workspaceStore.get("filterIsActive"); }
function selectHitsLoading() { return workspaceStore.get("hitsLoading"); }
function selectHitsError() { return workspaceStore.get("hitsError"); }

function setSegments(value) {
  workspaceStore.set("segments", value);
  return value;
}
const $ = (s) => document.querySelector(s);
const $$ = (s) => Array.from(document.querySelectorAll(s));
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

/* Opt-in performance diagnostics (SERAPI_PERF=1). Aggregates durations only;
   never logs selection text or document content. */
const PERF_ON = !!(window.serapiHost && window.serapiHost.perf);
const perfBuckets = new Map();
const perfLongTasks = [];
const perfLongFrames = [];
function perfAdd(name, ms, extra) {
  if (!PERF_ON) return;
  const value = Number(ms);
  if (!Number.isFinite(value)) return;
  const b = perfBuckets.get(name) || { count: 0, total: 0, max: 0, slow: 0 };
  b.count += 1;
  b.total += value;
  b.max = Math.max(b.max, value);
  if (value >= 50) b.slow += 1;
  if (extra) {
    b.meta = b.meta || {};
    for (const key of Object.keys(extra)) {
      if (typeof extra[key] === "number" || typeof extra[key] === "boolean") b.meta[key] = extra[key];
    }
  }
  perfBuckets.set(name, b);
}
function perfFlush() {
  if (!PERF_ON || !perfBuckets.size || !window.serapiHost.perfLog) return;
  const buckets = {};
  for (const [name, b] of perfBuckets) {
    buckets[name] = {
      count: b.count,
      avg: Number((b.total / Math.max(1, b.count)).toFixed(2)),
      max: Number(b.max.toFixed(2)),
      slow: b.slow,
      meta: b.meta || {},
    };
  }
  perfBuckets.clear();
  window.serapiHost.perfLog({
    at: Date.now(),
    hidden: !!document.hidden,
    focused: document.hasFocus(),
    buckets,
    longTasks: perfLongTasks.splice(0, perfLongTasks.length),
    longFrames: perfLongFrames.splice(0, perfLongFrames.length),
  }).catch(() => {});
}
if (PERF_ON) {
  setInterval(perfFlush, 5000);
  try {
    if (window.PerformanceObserver) {
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          perfLongTasks.push({ start: Math.round(entry.startTime), ms: Math.round(entry.duration) });
          if (perfLongTasks.length > 40) perfLongTasks.shift();
        }
      }).observe({ entryTypes: ["longtask"] });
    }
  } catch (_) {}
  try {
    if (window.PerformanceObserver
        && PerformanceObserver.supportedEntryTypes
        && PerformanceObserver.supportedEntryTypes.includes("event")) {
      // Input latency as the browser measures it: start of event -> next paint.
      // Only events >=16ms are surfaced; buckets keep numeric fields only.
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          if (!entry || !entry.name) continue;
          if (entry.name === "input" || entry.name === "compositionupdate") {
            perfAdd("eventInput", entry.duration, {
              delay: Math.round((entry.processingStart || entry.startTime) - entry.startTime),
              handler: Math.round((entry.processingEnd || entry.processingStart) - (entry.processingStart || entry.startTime)),
            });
          } else if (entry.name === "keydown") {
            perfAdd("eventKeydown", entry.duration, {
              delay: Math.round((entry.processingStart || entry.startTime) - entry.startTime),
              handler: Math.round((entry.processingEnd || entry.processingStart) - (entry.processingStart || entry.startTime)),
            });
          }
        }
      }).observe({ type: "event", buffered: true, durationThreshold: 16 });
    }
  } catch (_) {}
  try {
    if (window.PerformanceObserver
        && PerformanceObserver.supportedEntryTypes
        && PerformanceObserver.supportedEntryTypes.includes("long-animation-frame")) {
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          perfLongFrames.push({
            start: Math.round(entry.startTime),
            ms: Math.round(entry.duration),
            blocking: Math.round(entry.blockingDuration || 0),
            render: Math.round((entry.renderStart || 0)),
            layout: Math.round((entry.styleAndLayoutStart || 0)),
          });
          if (perfLongFrames.length > 40) perfLongFrames.shift();
        }
      }).observe({ type: "long-animation-frame", buffered: true });
    }
  } catch (_) {}
  window.addEventListener("beforeunload", perfFlush);
}

function draftKey(seg) {
  return window.SerapiPersistenceCore.draftStorageKey(seg, currentDocumentUrl);
}

function draftLinesFromDom() { return window.SerapiEditorDom.cleanLines(); }

// Returns whether the draft was actually persisted. serializeDraft returns null
// when the server baseline is unknown yet (E280): a draft without a trustworthy
// baseTgt would be falsely rejected on restore, so we refuse and report it —
// the autosave note must not claim a save that never landed.
function saveDraft(seg, lines, tokens) {
  if (!seg || !Array.isArray(lines)) return false;
  const __perfT0 = PERF_ON ? performance.now() : 0;
  let stored = false;
  try {
    const payload = window.SerapiPersistenceCore.serializeDraft(seg, lines, tokens);
    if (payload) { localStorage.setItem(draftKey(seg), payload); stored = true; }
  } catch (_) {}
  if (PERF_ON) perfAdd("draft", performance.now() - __perfT0, { chars: lines.join(" ").length });
  return stored;
}

const autosaveManager = window.SerapiAutosaveManager.create({
  delay: 280,
  setTimeout,
  clearTimeout,
  readLines: draftLinesFromDom,
  readTokens: buildTargetTokensFromDom,
  saveDraft,
  getNote: () => document.querySelector("#autosaveNote"),
});

function saveDraftSoon(seg) {
  autosaveManager.saveSoon(seg);
}

function saveDraftNow(seg, lines, tokens) {
  autosaveManager.saveNow(seg, lines, tokens);
}

function restoreDraft(seg) {
  if (!seg) return false;
  try {
    const raw = localStorage.getItem(draftKey(seg));
    if (!raw) return false;
    const data = window.SerapiPersistenceCore.normalizeDraft(JSON.parse(raw));
    if (!data) return false;
    const plan = window.SerapiPersistenceCore.planDraftRestore(seg, data, tagRender.tokensToCleanText);
    if (plan.action === "conflict") {
      // The server row changed since this draft was captured. Do not silently
      // overwrite the newer server version; keep the local draft for recovery.
      seg._draftConflict = true;
      return false;
    }
    if (plan.action !== "restore") return false;
    return applyDraftPayload(seg, plan);
  } catch (_) { return false; }
}

// E298：应用草稿载荷（lines/joined/tokens + 编辑保护门标记）。冲突场景由
// 草稿恢复对话框在逐行比对后显式调用；plan 门控在 restoreDraft/markDraftPending。
function applyDraftPayload(seg, plan) {
  if (!seg || !plan || !Array.isArray(plan.lines)) return false;
  seg.tgtLines = plan.lines.slice();
  seg.tgt = plan.joined;
  if (Array.isArray(plan.tokens)) seg.tgtRuns = tokensToRuns(plan.tokens);
  seg._draftRestored = true;
  // E280: a restored draft is local user content. Without these flags the row
  // is invisible to every edit-protection gate (3s poll swap, virtual patch),
  // so the next refresh can paint the server text over the restored draft.
  seg._dirty = true;
  seg._userEdited = true;
  seg._localEditSeq = (seg._localEditSeq || 0) + 1;
  statusAuthority.clear(seg.key);
  return true;
}

function clearDraft(seg) {
  if (!seg) return;
  autosaveManager.cancel(seg);
  try { localStorage.removeItem(draftKey(seg)); } catch (_) {}
}

// E298：草稿 = 崩溃日志，只写不自动恢复。detail 到达建立服务器基线后检查
// 草稿槽：有可恢复差异则挂 _draftPending 并弹三态对话框（恢复/丢弃/稍后），
// 由用户显式决定；绝不在 detail 到达时自动把草稿写回编辑器（E280 族吞字根因）。
function markDraftPending(seg) {
  if (!seg) return false;
  try {
    const raw = localStorage.getItem(draftKey(seg));
    if (!raw) return false;
    const data = window.SerapiPersistenceCore.normalizeDraft(JSON.parse(raw));
    if (!data) return false;
    const plan = window.SerapiPersistenceCore.planDraftRestore(seg, data, tagRender.tokensToCleanText);
    if (plan.action === "discard") {
      clearDraft(seg);
      delete seg._draftPending;
      return false;
    }
    seg._draftPending = {
      lines: (plan.lines || []).slice(),
      joined: plan.joined,
      tokens: Array.isArray(plan.tokens) ? plan.tokens : null,
      conflict: plan.action === "conflict",
    };
    promptDraftRestore(seg);
    return true;
  } catch (_) { return false; }
}

function promptDraftRestore(seg) {
  const pending = seg && seg._draftPending;
  if (!pending) return;
  const dialog = getDraftRestoreDialog();
  if (!dialog) return;
  const serverLines = Array.isArray(seg.tgtLines) && seg.tgtLines.length ? seg.tgtLines : [String(seg.tgt || "")];
  dialog.open({
    title: `第 ${seg.no} 段：发现本地草稿`,
    hint: pending.conflict
      ? "服务器版本在你草稿保存后有变化。请逐行比对后选择：恢复草稿、丢弃草稿，或稍后决定（下次进入该段会再次询问）。"
      : "该段存在未写回的本地草稿。请逐行比对后选择：恢复草稿、丢弃草稿，或稍后决定（下次进入该段会再次询问）。",
    serverLines,
    draftLines: pending.lines,
  }).then((choice) => {
    if (choice === "restore") {
      // 用户在逐行比对后显式选择恢复——即使 plan 判定 conflict 也照办
      //（冲突只是说服务器版本变了，选择权在用户）。
      if (applyDraftPayload(seg, pending)) {
        delete seg._draftPending;
        delete seg._draftConflict;
        const live = segments[state.current];
        if (live === seg) renderEditor(seg);
        toast(`第 ${seg.no} 段：已恢复本地草稿`);
      }
    } else if (choice === "discard") {
      clearDraft(seg);
      delete seg._draftPending;
      toast(`第 ${seg.no} 段：已丢弃本地草稿`);
    }
    // cancel：保留草稿与标记，下次进入该段再次询问
  }).catch(() => {});
}

let draftRestoreDialog = null;
function getDraftRestoreDialog() {
  if (draftRestoreDialog) return draftRestoreDialog;
  const factory = window.SerapiDraftRestore;
  if (!factory || typeof factory.create !== "function") return null;
  draftRestoreDialog = factory.create({ document, esc });
  return draftRestoreDialog;
}

function autosaveNote() {
  return document.querySelector("#autosaveNote");
}


function segmentSearchText(seg) {
  const parts = [
    String(seg.src || ""),
    String(seg.tgt || ""),
    String(seg.speaker || ""),
    ...(Array.isArray(seg.srcTags) ? seg.srcTags.map((tag) => String((tag && (tag.label || tag.name)) || "")) : []),
    ...(Array.isArray(seg.tgtTags) ? seg.tgtTags.map((tag) => String((tag && (tag.label || tag.name)) || "")) : []),
    ...(Array.isArray(seg.srcLines) ? seg.srcLines.map(String) : []),
    ...(Array.isArray(seg.tgtLines) ? seg.tgtLines.map(String) : []),
  ];
  return parts.join("\n");
}

function visibleSegments() {
  const filterIsActive = selectFilterIsActive();
  const filterHits = selectFilterHits();
  // 全文过滤结果（filterHits）是整份文档的真实段号；列表只渲染命中段，
  // 段号/rowId 仍是文档里的原始值。没有过滤时完整骨架照常渲染。
  if (filterIsActive) {
    const rows = [];
    for (let i = 0; i < filterHits.length; i += 1) {
      const seg = segments[filterHits[i] - 1];
      if (seg) rows.push(seg);
    }
    return rows;
  }
  return segments;
}

function segTagsHtml(seg) { return segList.segTagsHtml(seg); }
function inlineRunHtml(seg, runs, fallbackText, tags, tagClass, singleLine) { return segList.inlineRunHtml(seg, runs, fallbackText, tags, tagClass, singleLine); }
function sourceInlineHtml(seg, tagClass, singleLine) { return segList.sourceInlineHtml(seg, tagClass, singleLine); }
function targetInlineHtml(seg, tagClass, singleLine) { return segList.targetInlineHtml(seg, tagClass, singleLine); }
function applySegmentWindow(startNo, motionAnchorNo) { return segList.applySegmentWindow(startNo, motionAnchorNo); }
function loadMoreSegments(direction) { return segList.loadMoreSegments(direction); }
function initSegmentScrollLoader() { return segList.initSegmentScrollLoader(); }
function scheduleSegmentListRender(delay) { return segList.scheduleSegmentListRender(delay); }
function segmentRowHtml(s, active) { return segList.segmentRowHtml(s, active); }
function segRowHeight(no) { return segList.segRowHeight(no); }
function segLayoutMetrics(rows) { return segList.segLayoutMetrics(rows); }
function segWindowRange(layout, scrollTop, clientHeight) { return segList.segWindowRange(layout, scrollTop, clientHeight); }
function renderSegmentWindow(rows, followScroll) { return segList.renderSegmentWindow(rows, followScroll); }
function measureSegmentWindow() { return segList.measureSegmentWindow(); }
function updateSegReturn() { return segList.updateSegReturn(); }
function setSegReturnDirection(targetAbove) { return segList.setSegReturnDirection(targetAbove); }
function revealSegmentInList(no, block) { return segList.revealSegmentInList(no, block); }
function ensureSegmentVisible(no) { return segList.ensureSegmentVisible(no); }
function scrollSegmentListTo(no, block) { return segList.scrollSegmentListTo(no, block); }
function bindSegmentListDelegation() { return segList.bindSegmentListDelegation(); }
function renderSegmentList(options) { return segList.renderSegmentList(options); }

function formatContextText(text) {
  const escaped = esc(text);
  return escaped.replace(/\[(\/?)([^\[\]\s]+)\]/g, (whole, slash, rawName) => {
    const name = String(rawName || "");
    if (!/^mq:|^[A-Za-z][A-Za-z0-9:_-]*$/.test(name)) return whole;
    let label = "◆";
    if (/^mq:ch$/i.test(name) || /^br$/i.test(name)) label = "↵";
    else if (/rxt|rtx|color|style/i.test(name)) label = "◆";
    return `<span class="ctx-tag" title="${esc(label)}">${slash ? "/" : ""}${label}</span>`;
  });
}

function contextSpeaker(seg) {
  return String((seg && seg.speaker) || "").trim();
}

function speakerTranslations(seg) {
  const speaker = contextSpeaker(seg);
  if (!speaker) return [];
  const seen = new Set();
  const out = [];
  for (const item of segments) {
    if (Number(item.no) >= Number(seg.no)) continue;
    if (contextSpeaker(item) !== speaker) continue;
    const target = String(item.tgt || "").trim();
    if (!target || seen.has(target)) continue;
    seen.add(target);
    out.push({ no: item.no, target, source: String(item.src || "") });
    if (out.length >= 8) break;
  }
  return out;
}

function renderSpeakerTranslations(seg) {
  const box = document.querySelector("#ctxSpeakerTm");
  const list = document.querySelector("#ctxTmList");
  const count = document.querySelector("#ctxTmCount");
  if (!box || !list || !count) return;
  const entries = speakerTranslations(seg);
  if (!entries.length) { box.hidden = true; return; }
  box.hidden = false;
  count.textContent = entries.length + " 条";
  list.innerHTML = entries.map((entry) => `<button class="ctx-tm" data-no="${entry.no}" title="${esc(entry.source)}">${esc(entry.target)}<small>行 ${entry.no}</small></button>`).join("");
}

function renderContext() {
  const seg = segments[state.current];
  if (!seg) return;
  const speaker = contextSpeaker(seg);
  const enabled = uiConfig.show_context_card !== false;
  const currentIndex = segments.findIndex((item) => Number(item.no) === Number(seg.no));
  const previous = [];
  if (enabled && speaker) {
    for (let i = currentIndex - 1; i >= 0 && previous.length < 2; i -= 1) {
      const item = segments[i];
      if (!item || item._virtual) continue;
      if (contextSpeaker(item) === speaker) previous.push(item);
    }
  }
  const chip = $("#ctxSpeaker");
  if (chip) {
    chip.textContent = speaker || "—";
    chip.title = speaker ? "同角色前文" : "memoQ 没有返回该段角色";
    chip.classList.remove("inherited");
  }
  const track = $("#contextTrack");
  if (track) {
    track.innerHTML = previous.map((item, index) => {
      const label = index === 0 ? "上一句" : "上上句";
      const src = String(item.src || "").trim();
      const tgt = String(item.tgt || "").trim();
      return `<div data-no="${item.no}">
        <span>${label}</span>
        <b>${esc(src || "—")}${tgt ? `<small>${esc(tgt)}</small>` : ""}</b>
      </div>`;
    }).join("");
  }
  $("#contextPanel").hidden = !enabled || !speaker || previous.length === 0;
  renderSpeakerTranslations(seg);
}

function applyWorkspaceCardVisibility() {
  const dict = document.querySelector("#dictSection");
  if (dict) dict.hidden = !uiConfig.show_dict_card;
  const context = document.querySelector("#contextPanel");
  if (context && (!uiConfig.show_context_card || !segments.length)) context.hidden = true;
  if (uiConfig.show_context_card && segments.length) renderContext();
}

function tokensToRuns(tokens) { return tagRender.tokensToRuns(tokens); }
function runsFor(seg, side) { return tagRender.runsFor(seg, side); }
function projectLines(seg, side) { return tagRender.projectLines(seg, side); }
function tagPillClass(run, rule) { return tagRender.tagPillClass(run, rule); }
function tagValueOf(token) { return tagRender.tagValueOf(token); }
function tagDisplayLabel(run, rule, options) { return tagRender.tagDisplayLabel(run, rule, options); }
function tagIconSrc(rule) { return tagRender.tagIconSrc(rule); }
function f3TagLabel(token) { return tagRender.f3TagLabel(token); }
function f3TagBase(label) { return tagRender.f3TagBase(label); }
function f3TagClose(token) { return tagRender.f3TagClose(token); }
function f3PairInfo(tokens, side) { return tagRender.f3PairInfo(tokens, side); }
function f3PairInfoFromRuns(lines, side) { return tagRender.f3PairInfoFromRuns(lines, side); }
function registerDomTagToken(token) { return tagRender.registerDomTagToken(token); }
function domTagToken(id) { return tagRender.domTagToken(id); }
function renderTagPill(run, rule, pairInfo, focusable) { return tagRender.renderTagPill(run, rule, pairInfo, focusable); }
function f3ApplyActivePair(pairId, self) { return tagRender.f3ApplyActivePair(pairId, self); }
function tagCloseMatches(rule, token) { return tagRender.tagCloseMatches(rule, token); }
function textStyleSpan(text, state) { return tagRender.textStyleSpan(text, state); }
function scriptAwareTextHtml(text, state, fallback) { return tagRender.scriptAwareTextHtml(text, state, fallback); }
function renderRuns(lineRuns, pairInfo, side) { return tagRender.renderRuns(lineRuns, pairInfo, side); }


function revealCodeRow(row) {
  const scroller = document.querySelector("#codePane");
  if (!row || !scroller) return;
  const rowRect = row.getBoundingClientRect();
  const boxRect = scroller.getBoundingClientRect();
  const margin = 8;
  const rowTop = rowRect.top - boxRect.top + scroller.scrollTop;
  const rowBottom = rowTop + rowRect.height;
  if (rowTop < scroller.scrollTop + margin) {
    scroller.scrollTop = Math.max(0, rowTop - margin);
  } else if (rowBottom > scroller.scrollTop + scroller.clientHeight - margin) {
    scroller.scrollTop = rowBottom - scroller.clientHeight + margin;
  }
}

// E281: the per-keystroke layout sync re-measures every row; with tag pills or
// wrapped lines that can shift row geometry, and the browser (scroll anchoring,
// native caret reveal) then drags the pane — pressing Backspace made the pane
// creep until the caret row pinned against the viewport top. Keep the caret
// row's viewport position stable: while it stays visible we restore the
// pre-edit scrollTop, and only when it actually leaves the viewport do we
// reveal it (same minimal-scroll rule as caret navigation).
function stabilizeCaretViewport(lineEl) {
  const scroller = document.querySelector("#codePane");
  if (!scroller || !lineEl || !lineEl.isConnected
      || typeof lineEl.getBoundingClientRect !== "function") return;
  const boxRect = scroller.getBoundingClientRect();
  const rowRect = lineEl.getBoundingClientRect();
  const wasVisible = rowRect.bottom > boxRect.top + 1 && rowRect.top < boxRect.bottom - 1;
  const scrollBefore = scroller.scrollTop;
  requestAnimationFrame(() => {
    if (!lineEl.isConnected) return;
    if (wasVisible && scroller.scrollTop !== scrollBefore) {
      scroller.scrollTop = scrollBefore;
    }
    revealCodeRow(lineEl);
  });
}

function focusTargetLine(lineIndex, atStart = true) {
  const target = document.querySelector(`#codePane .b-target-line[data-line="${lineIndex}"]`);
  if (!target) return false;
  const editor = target.closest(".b-target-editor");
  if (editor && editor !== target && typeof editor.focus === "function") editor.focus({ preventScroll: true });
  target.focus({ preventScroll: true });
  const range = document.createRange();
  // Put the range inside a real text node. A collapsed element-level range
  // (target, 0) can have a 0x0 caret rect in Chromium, which is what made the
  // caret look like it had disappeared after a segment switch.
  const nodes = caretTextNodes(target);
  if (atStart && nodes.length) {
    range.setStart(nodes[0], 0);
  } else if (!atStart && nodes.length) {
    const last = nodes[nodes.length - 1];
    range.setStart(last, last.nodeValue.length);
  } else {
    range.selectNodeContents(target);
    // Pill-only target lines have no text nodes. atStart must land before the
    // first pill instead of always collapsing to the line end.
    range.collapse(atStart);
  }
  range.collapse(true);
  const sel = window.getSelection();
  sel.removeAllRanges();
  sel.addRange(range);
  // E281: 行在 .b-target-editor overlay 里，closest('.code-row') 恒 null，
  // 改用行元素自身（revealCodeRow 只需要 rect）。
  const row = target.closest(".code-row") || target;
  requestAnimationFrame(() => revealCodeRow(row));
  return true;
}

function insertTargetLineBreak(target) { return editorInsert.insertLineBreak(target); }

function targetLineTokens(lineEl) {
  return window.SerapiEditorDom.lineTokens(lineEl, domTagToken);
}

function buildTargetTokensFromDom() {
  return window.SerapiEditorDom.buildTokens(domTagToken);
}

function sourceTokensFromRuns(seg) {
  return window.SerapiRowCore.rawTokens(seg && seg.srcRuns);
}

const TagCore = window.SerapiTagCore;
const {
  canonicalToken: canonicalTagToken,
  canonicalize: canonicalizeTagTokens,
  keys: canonicalTagKeys,
  symbolKeys: symbolTagKeys,
  signature: tagSignature,
  visualKey: tagVisualKey,
  displayValue: tagDisplayValue,
} = TagCore;

const tagRender = window.SerapiTagRender.create({
  document: window.document,
  esc,
  state,
  uiConfig,
  tagRuleFor,
  tagDisplayValue,
  isNewlineTag,
});

const tagWritePlan = window.SerapiTagWritePlan.create({
  TagCore,
  isProjectNewline: isProjectNewlineToken,
  isProjectCustomNewline: isProjectCustomNewlineToken,
});

const tagProjection = window.SerapiTagProjection.create({
  document,
  resolveToken: domTagToken,
  ruleFor: tagRuleFor,
  displayLabel: tagDisplayLabel,
  pillClass: tagPillClass,
  iconSrc: tagIconSrc,
  esc,
});

function refreshTagRuleProjection() {
  return tagProjection.refresh();
}

const f9Insert = window.SerapiF9Insert.create({
  document: window.document,
  state,
  getSegments: () => segments,
  getWorkspaceSource: () => workspaceSource,
  setSavedRange: (value) => { savedTargetRange = value; },
  normalizeTargetEditorDom,
  buildTargetTokensFromDom,
  draftLinesFromDom,
  tokensToRuns,
  saveDraftSoon,
  activeTargetText,
  markTargetLine,
  revealCodeRow,
  renderTagPill,
  toast,
  $,
  autosaveNote,
  sourceTokensFromRuns,
  sourceOccurrences: TagCore.sourceOccurrences,
  hasWritableNativeRef: TagCore.hasWritableNativeRef,
  isProjectNewlineToken,
  canonicalizeTagTokens,
  tagSignature,
  tagVisualKey,
  isNewlineTag,
});

function insertNextTag() { return f9Insert.insertNextTag(); }

function codeRows(seg, qaLine = -1) { return editorRender.codeRows(seg, qaLine); }
function targetEditorLines() { return editorRender.targetEditorLines(); }
function normalizeTargetEditorLines() { return editorRender.normalizeTargetEditorLines(); }
function normalizeTargetEditorDom() { return editorRender.normalizeTargetEditorDom(); }
function normalizeTargetEditorRoot() { return editorRender.normalizeTargetEditorRoot(); }
function syncTargetEditorGeometry() { return editorRender.syncTargetEditorGeometry(); }
function syncTargetEditorLayout() { return editorRender.syncTargetEditorLayout(); }
function renderVirtualEditor(seg) { return editorRender.renderVirtualEditor(seg); }
function repairTargetTagIdentities(seg) { return editorRender.repairTargetTagIdentities(seg); }
function renderEditor(seg) {
  const result = editorRender.renderEditor(seg);
  if (inlineAssist) inlineAssist.afterEditorRender();
  return result;
}

document.addEventListener("click", (event) => {
  const chip = event.target && event.target.closest ? event.target.closest("#ctxTmList .ctx-tm") : null;
  if (!chip) return;
  selectSegment(Number(chip.dataset.no));
});

function openTagProfileFromPill(pill) {
  if (!pill || !window.SerapiTagProfile) return;
  const token = domTagToken(pill.dataset.tagId);
  if (!token) return;
  const name = String(token.name || (token.attrs && token.attrs.name) || "");
  const display = String(token.display && (token.display.text || token.display) || "");
  if (!name && !display) return;
  const action = tagProfileUi.getTagProfileResolved()
    ? window.SerapiTagProfile.pillRuleAction(token, tagProfileUi.getTagProfileResolved())
    : { mode: "new", pattern: name, display, label: "" };
  openTagProfile();
  if (action.mode === "edit" && action.rule) {
    openTagProfileEditor(action.rule);
    setTagProfileStatus(action.rule.source === "global" ? "命中全局规则，编辑后保存回全局" : "命中项目规则，编辑后保存回本项目");
  } else {
    openTagProfileEditor({
      id: "", category: "variable", pattern: action.pattern || name,
      display: action.display || display,
      label: TagCore.suggestRuleLabel(token, tagValueOf(token)),
      icon: "", color: "", close: "", qaExempt: true, countForLimit: false,
      limits: { maxChars: null, maxLines: null },
    });
    setTagProfileStatus("未命中规则：按这个 Tag 的具体身份新增，选择分类与保存位置");
  }
}

document.addEventListener("click", (event) => {
  const pill = event.target && event.target.closest
    ? event.target.closest("#codePane .source-text .tag-pill") : null;
  if (!pill) return;
  event.preventDefault();
  event.stopPropagation();
  openTagProfileFromPill(pill);
});

// 全角 1 / 半角 0.5，Tag 不计；和 bridge/lint.js、PyQt6 的计数一致。
function weightedLength(text) {
  const value = String(text == null ? "" : text);
  let total = 0;
  for (let i = 0; i < value.length; i++) {
    total += value.charCodeAt(i) < 128 ? 0.5 : 1;
  }
  return total;
}

function limitNumber(value) {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}

function formatLimit(value) {
  const n = Number(value) || 0;
  return Number.isInteger(n) ? String(n) : n.toFixed(1);
}

function limitSettings() {
  return tagProfileUi.getTagProfileSettings() || {};
}

// 轻量实时限制：只算行数/逐行加权长度/整段长度，不跑全量 QA。
function computeLimitSnapshot(seg) {
  const limits = limitSettings();
  const projectedTarget = seg ? projectLines(seg, "tgt") : [];
  const projectedSource = seg ? projectLines(seg, "src") : [];
  const lengths = projectedTarget.map((line) => line.length);
  const sourceLengths = projectedSource.map((line) => line.length);
  const rowLength = lengths.reduce((sum, n) => sum + n, 0);
  const lineLimit = limitNumber(limits.lineLimit);
  const rowLimit = limitNumber(limits.rowLimit);
  const maxLines = limitNumber(limits.maxLines);
  const overLines = new Set();
  if (lineLimit) lengths.forEach((len, i) => { if (len > lineLimit) overLines.add(i); });
  if (limits.compareSourceLines) {
    lengths.forEach((len, i) => {
      if (sourceLengths[i] !== undefined && len > sourceLengths[i]) overLines.add(i);
    });
  }
  if (limits.compareSourceMaxLine && sourceLengths.length) {
    const sourceMax = Math.max(...sourceLengths);
    lengths.forEach((len, i) => { if (len > sourceMax) overLines.add(i); });
  }
  if (maxLines && lengths.length > maxLines) {
    for (let i = maxLines; i < lengths.length; i++) overLines.add(i);
  }
  const rowOver = !!(rowLimit && rowLength > rowLimit);
  const maxOver = !!(maxLines && lengths.length > maxLines);
  return {
    lineCount: lengths.length,
    lengths,
    sourceLengths,
    rowLength,
    maxLine: lengths.length ? Math.max(...lengths) : 0,
    sourceMaxLine: sourceLengths.length ? Math.max(...sourceLengths) : 0,
    overLines,
    rowOver,
    maxOver,
    lineLimit,
    rowLimit,
    maxLines,
    compareSourceLines: !!limits.compareSourceLines,
    compareSourceMaxLine: !!limits.compareSourceMaxLine,
  };
}

function limitChipText(snapshot) {
  if (!snapshot) return "限制 —";
  const bits = [];
  if (snapshot.lineLimit) bits.push(String(snapshot.lineLimit));
  if (snapshot.rowLimit) bits.push(String(snapshot.rowLimit));
  if (snapshot.maxLines) bits.push(`${snapshot.maxLines} 行`);
  return bits.length ? `限制 ${bits.join(" / ")}` : "限制 —";
}

function applyLimitSnapshot(seg, snapshot) {
  if (!seg || !snapshot) return;
  const pane = document.querySelector("#codePane");
  if (!pane) return;
  const rows = Array.from(pane.querySelectorAll(".code-row"));
  const showAllCounts = (uiConfig.line_count_mode || "all") !== "over";
  rows.forEach((row, i) => {
    const len = snapshot.lengths[i];
    const over = snapshot.overLines.has(i);
    const sourceOnly = row.classList.contains("source-only");
    const rowOver = snapshot.rowOver && i === rows.length - 1 && !over;
    row.classList.toggle("over-limit", !sourceOnly && (over || rowOver));
    const badge = row.querySelector(".line-limit");
    if (!badge) return;
    if (sourceOnly) {
      badge.textContent = "";
      badge.classList.remove("over", "row-over");
      badge.removeAttribute("title");
      return;
    }
    // 全部行是默认；简化模式只保留真正超限/整段超限的行。普通行只显示
    // 本行字数，超限行才带 /上限 与 +超出量，避免每行都像警告。
    if (!showAllCounts && !over && !rowOver) {
      badge.textContent = "";
      badge.classList.remove("over", "row-over");
      badge.removeAttribute("title");
      return;
    }
    const extra = snapshot.lineLimit && len > snapshot.lineLimit
      ? ` +${formatLimit(len - snapshot.lineLimit)}` : "";
    badge.textContent = over && snapshot.lineLimit
      ? `${formatLimit(len)}/${snapshot.lineLimit}${extra}` : formatLimit(len);
    badge.classList.toggle("over", !!over);
    badge.classList.toggle("row-over", !!rowOver && !over);
    badge.title = [
      `本行 ${formatLimit(len)} 字`,
      snapshot.lineLimit ? `每行上限 ${formatLimit(snapshot.lineLimit)}` : "",
      over ? "已超限" : (rowOver ? "整段超限" : ""),
      "全角1/半角0.5，Tag不计",
    ].filter(Boolean).join("；");
  });
  const overCount = snapshot.overLines.size + (snapshot.rowOver ? 1 : 0);
  const stat = document.querySelector("#editorStat");
  if (stat) {
    const srcTotal = snapshot.sourceLengths.reduce((sum, n) => sum + n, 0);
    stat.textContent = `${snapshot.lineCount} 行 · ${formatLimit(srcTotal)} / ${formatLimit(snapshot.rowLength)} 字`
      + (overCount ? ` · ${overCount} 行超限` : "");
  }
  const chip = document.querySelector("#limitChip");
  if (chip) {
    chip.textContent = limitChipText(snapshot);
    chip.classList.toggle("over", !!overCount);
  }
  updateEditorLimitHint(seg, snapshot.overLines, snapshot);
}

function updateEditorLimitHint(seg, overLines, snapshot) {
  const el = document.querySelector("#editorLimitHint");
  if (!el) return;
  const limits = limitSettings();
  const parts = [];
  if (limits.lineLimit) parts.push(`每行≤${limits.lineLimit}`);
  if (limits.rowLimit) parts.push(`整段≤${limits.rowLimit}`);
  if (limits.maxLines) parts.push(`≤${limits.maxLines}行`);
  const targetLines = snapshot ? snapshot.lineCount : (seg && seg.tgtLines ? seg.tgtLines.length : 0);
  const targetChars = snapshot ? snapshot.rowLength : weightedLength(seg && seg.tgt);
  const over = overLines && overLines.size ? overLines.size : 0;
  el.textContent = over
    ? `本段 ${targetLines} 行/${formatLimit(targetChars)} 字 · ${over} 行超限`
    : (parts.length ? `本段 ${targetLines} 行/${formatLimit(targetChars)} 字 · 限制 ${parts.join(" / ")}` : `本段 ${targetLines} 行/${formatLimit(targetChars)} 字 · 未设限制`);
  el.classList.toggle("over", !!over);
}

function selRowsUpTo(index) {
  return Array.from(document.querySelectorAll("#codePane .code-row"))
    .filter((row) => Number(row.dataset.line) <= Number(index));
}

/* ---- 标点/空格显形：只做视觉层，不改正文。
   CSS Custom Highlight 负责标点下划线；绝对定位 overlay 负责空格蓝点。
   overlay 是 pointer-events:none，不进入 contenteditable，也不参与写回。 */
let punctuationCoreController = null;

function getPunctuationCoreController() {
  if (punctuationCoreController) return punctuationCoreController;
  const factory = window.SerapiPunctuationCore;
  if (!factory || typeof factory.create !== "function") return null;
  punctuationCoreController = factory.create({ document });
  return punctuationCoreController;
}

function isSpaceChar(ch) {
  const controller = getPunctuationCoreController();
  return controller ? controller.isSpaceChar(ch) : false;
}

function punctKind(ch) {
  const controller = getPunctuationCoreController();
  return controller ? controller.punctKind(ch) : "";
}

function punctReplacement(ch, kind) {
  const controller = getPunctuationCoreController();
  return controller ? controller.punctReplacement(ch, kind) : "";
}

function punctName(ch) {
  const controller = getPunctuationCoreController();
  return controller ? controller.punctName(ch) : "";
}

function quoteTextEvents(side) {
  const controller = getPunctuationCoreController();
  return controller ? controller.quoteTextEvents(side) : [];
}

function quoteIssuesFromLines(lines, fallback) {
  const controller = getPunctuationCoreController();
  return controller ? controller.quoteIssuesFromLines(lines, fallback) : [];
}

let punctuationViewController = null;

function getPunctuationViewController() {
  if (punctuationViewController) return punctuationViewController;
  const factory = window.SerapiPunctuationView;
  if (!factory || typeof factory.create !== "function") return null;
  punctuationViewController = factory.create({
    document,
    document,
    window,
    storage: localStorage,
    getSegments: () => segments,
    getState: () => state,
    isSpaceChar,
    punctKind,
    punctReplacement,
    punctName,
    quoteTextEvents,
    rangeOverlapsTerm,
    scheduleTermHighlights,
    syncTargetEditorLayout,
  });
  return punctuationViewController;
}

function initPunctuationUI() {
  const controller = getPunctuationViewController();
  if (controller) controller.init();
}

function schedulePunctuationView() {
  const controller = getPunctuationViewController();
  if (controller) controller.schedule();
}

function scheduleHighlightView() {
  const controller = getPunctuationViewController();
  if (controller) controller.scheduleHighlight();
}

function renderPunctuationView() {
  const controller = getPunctuationViewController();
  if (controller) controller.render();
}

function loadPunctuationPrefs() {
  const controller = getPunctuationViewController();
  if (controller) controller.loadPrefs();
}

function applyPunctuationMode() {
  const controller = getPunctuationViewController();
  if (controller) controller.applyMode();
}


function previewInfoLines(seg) {
  // The virtual scaffold can replace a loaded row object after preview data
  // arrives. Keep the row map as the source of truth instead of relying only
  // on seg.previewTextLines copied at event time.
  const row = seg ? previewRows[Number(seg.no)] : null;
  const lines = row && Array.isArray(row.previewTextLines)
    ? row.previewTextLines
    : (Array.isArray(seg && seg.previewTextLines) ? seg.previewTextLines : []);
  return lines.filter((line) => {
    if (!line || (!line.label && !line.value)) return false;
    return !/原文|翻译|source|target/i.test(String(line.label || ""));
  }).slice(0, 12);
}

function renderSegmentInfoExtras() {
  const seg = segments[state.current];
  const host = document.querySelector("#infoExtras");
  if (!host) return;
  if (!seg) { host.innerHTML = ""; renderPreviewTextLines(null); updateInfoSummary(null); return; }
  const previewRow = previewRows[Number(seg.no)] || null;
  const maxLen = Number((previewRow && previewRow.maxLen) || seg.maxLen) || 0;
  const lines = previewInfoLines(seg);
  const section = document.querySelector("#infoSection");
  if (section) section.hidden = !maxLen && !lines.length;
  host.innerHTML = maxLen
    ? `<div><span>字数上限</span><b>${maxLen}</b></div>`
    : "";
  renderPreviewTextLines(seg);
  updateInfoSummary(seg);
}

function renderPreviewTextLines(seg) {
  const host = document.querySelector("#infoPreviewLines");
  if (!host) return;
  const useful = previewInfoLines(seg);
  if (!useful.length) {
    host.hidden = true;
    host.innerHTML = "";
    return;
  }
  host.hidden = false;
  host.innerHTML = useful.map((line) => {
    const label = String(line.label || "").replace(/\s+/g, " ").trim();
    const value = String(line.value || "").replace(/\s+/g, " ").trim();
    return `<div><span>${esc(label || "信息")}</span><b>${esc(value || "—")}</b></div>`;
  }).join("");
}

const INFO_COLLAPSE_KEY = "serapi:infoCollapsed";

function infoSectionCollapsed() {
  try { return localStorage.getItem(INFO_COLLAPSE_KEY) === "1"; } catch (_) { return false; }
}

function applyInfoCollapsed(collapsed) {
  const section = document.querySelector("#infoSection");
  if (!section) return;
  section.classList.toggle("collapsed", !!collapsed);
  for (const id of ["#infoToggleRail", "#infoToggleIcon"]) {
    const el = document.querySelector(id);
    if (!el) continue;
    el.setAttribute("aria-expanded", String(!collapsed));
    if (id === "#infoToggleIcon") {
      el.classList.toggle("active", !collapsed);
      el.title = collapsed ? "展开段信息" : "收起段信息";
    }
  }
}

function toggleInfoSection() {
  const next = !document.querySelector("#infoSection")?.classList.contains("collapsed");
  try { localStorage.setItem(INFO_COLLAPSE_KEY, next ? "1" : "0"); } catch (_) {}
  applyInfoCollapsed(next);
}

function updateInfoSummary(seg) {
  const el = document.querySelector("#infoSummary");
  if (!el) return;
  const total = (seg && Number(seg.maxLen) > 0 ? 1 : 0) + previewInfoLines(seg).length;
  el.textContent = total ? `${total} 条` : "";
}

const qaIntelligence = window.SerapiQaIntelligence.create({
  window,
  document,
  state,
  TagCore,
  getSegments: () => segments,
  selectQaIssues,
  setQaIssues: (value) => { qaIssues = value; },
  getHits: () => hits,
  getTagProfileUi: () => tagProfileUi,
  getWorkspaceSource: () => workspaceSource,
  getCurrentDocumentUrl: () => typeof currentDocumentUrl !== "undefined" ? currentDocumentUrl : "",
  sourceTokensFromRuns,
  buildTargetTokensFromDom,
  isProjectNewlineToken,
  renderQA,
  toast,
  loadSegmentDetail,
});
const { activeQaRuleCount, scheduleLiveQaLint, initQaSettings, openQaSettings, closeQaSettings, ignoreQaRuleAt } = qaIntelligence;

const qaView = window.SerapiQaView.create({
  document: window.document,
  $,
  $$,
  state,
  esc,
  getSegments: () => segments,
  selectQaIssues,
  getQuoteIssues: () => quoteQaIssues,
  setQuoteIssues: (value) => { quoteQaIssues = value; },
  quoteIssuesFromLines,
  activeRuleCount: activeQaRuleCount,
  focusQA,
  findQuoteOtherSide,
  openQaSettings,
  ignoreQaRule: ignoreQaRuleAt,
});

function renderQA() { return qaView.render(); }

function visibleHits() {
  return window.SerapiHitsCore.visibleHits(selectHits(), state.hitFilter, uiConfig.hit_order);
}

const termHighlight = window.SerapiTermHighlight.create({
  document: window.document,
  selectHits,
  scheduleHighlightView,
  Range: window.Range,
  Highlight: window.Highlight,
});

function termHighlightTermsForSide(side) { return termHighlight.termsForSide(side); }
function termHighlightTerms() { return termHighlight.terms(); }
function rangeOverlapsTerm(range) { return termHighlight.overlapsTerm(range); }
function applyTermHighlights(options) { return termHighlight.apply(options); }
function scheduleTermHighlights(options) { return termHighlight.schedule(options); }

function termBaseDisplayName(hit) {
  if (!hit) return "";
  const mapped = hit.tbGuid ? termBaseNameByGuid[String(hit.tbGuid)] : "";
  return String(hit.tbName || mapped || "").trim();
}

function requestTermBaseNames() {
  const overlay = document.querySelector("#termOverlay");
  if (termBaseLookupDone || termBaseLookupPending || (overlay && !overlay.hidden)) return;
  const missing = hits.some((hit) => hit && hit.type === "TB" && hit.tbGuid
    && !String(hit.tbName || termBaseNameByGuid[String(hit.tbGuid)] || "").trim());
  if (!missing) return;
  termBaseLookupPending = true;
  termBaseLookupDone = true;
  const req = nextTermReq();
  try {
    const task = window.serapiHost.invokeEngineApi("termContextReq", [req]);
    if (task && task.catch) task.catch(() => { termBaseLookupPending = false; termBaseLookupDone = false; });
  } catch (_) { termBaseLookupPending = false; }
}

function normalizeDocName(value) {
  return String(value || "").trim().replace(/\\/g, "/").split("/").pop().toLowerCase();
}

function tmHitSameDocument(hit) {
  if (!hit || hit.type !== "TM") return false;
  const hitDoc = normalizeDocName(hit.doc);
  const currentDoc = normalizeDocName(projectInfo.file
    || (document.querySelector(".crumb-file") || {}).textContent);
  return !!(hitDoc && currentDoc && hitDoc === currentDoc);
}

function tmReturnCaretState(seg, fallbackLine) {
  const active = window.getSelection && window.getSelection();
  let range = null;
  if (active && active.rangeCount) {
    const current = active.getRangeAt(0);
    const currentTarget = targetElementOf(current.startContainer);
    if (currentTarget && currentTarget.isConnected !== false) range = current.cloneRange();
  }
  if (!range && savedTargetRange) {
    const savedTarget = targetElementOf(savedTargetRange.startContainer);
    if (savedTarget && savedTarget.isConnected !== false) range = savedTargetRange.cloneRange();
  }
  let lineEl = null;
  if (range) {
    const target = targetElementOf(range.startContainer);
    if (target) lineEl = target.closest(".b-target-line") || target;
  }
  const fallback = Math.max(0, Number(fallbackLine) || 0);
  if (!lineEl) return { line: fallback, offset: 0, lineText: "" };
  let offset = 0;
  try {
    const probe = document.createRange();
    probe.selectNodeContents(lineEl);
    probe.setEnd(range.startContainer, range.startOffset);
    offset = probe.toString().length;
  } catch (_) { offset = 0; }
  const line = Number(lineEl.dataset.line);
  return {
    line: Number.isFinite(line) ? Math.max(0, line) : fallback,
    offset,
    lineText: String(lineEl.textContent || ""),
  };
}

function tmReturnSnapshot(seg, line) {
  if (!seg) return null;
  return {
    no: Number(seg.no),
    ...tmReturnCaretState(seg, line),
    scrollTop: Math.max(0, Number(document.querySelector("#segList")?.scrollTop) || 0),
  };
}

function renderTmReturn() {
  const btn = document.querySelector("#tmReturn");
  if (!btn) return;
  const origin = tmReturnState && tmReturnState.origin;
  if (!origin) { btn.hidden = true; return; }
  btn.hidden = false;
  btn.textContent = `← 回到先前段 #${origin.no}`;
}

function clearTmReturn() {
  tmReturnState = null;
  renderTmReturn();
}

async function restoreTmReturn() {
  const saved = tmReturnState;
  if (!saved || !saved.origin) return;
  const origin = saved.origin;
  tmReturnState = null;
  renderTmReturn();
  const jumped = await ensureSegmentSelected(origin.no, origin.line);
  if (!jumped) {
    if (!tmReturnState) {
      tmReturnState = saved;
      renderTmReturn();
    }
    return;
  }
  requestAnimationFrame(() => {
    const list = document.querySelector("#segList");
    if (list) list.scrollTop = origin.scrollTop || 0;
    const lineEl = document.querySelector(`#codePane .b-target-line[data-line="${origin.line}"]`);
    if (!lineEl) {
      focusTargetLine(0, true);
      return;
    }
    // The offset belongs to the original line text. If the row changed while
    // we were away, return to the start of that original line instead.
    const sameLine = String(lineEl.textContent || "") === String(origin.lineText || "");
    placeCaretInTarget(lineEl, sameLine ? origin.offset : 0);
  });
}

function ensureSegmentSelected(no, line, stillWanted) { const controller = getJumpDialogController(); return controller ? controller.ensureSelected(no, line, stillWanted) : false; }

async function jumpToTmHit(hit) {
  if (!tmHitSameDocument(hit)) return;
  const current = segments[state.current];
  if (!current) return;
  const origin = tmReturnSnapshot(current, state.currentLine);
  const originIndex = state.current;
  const originKey = String(current.key || "");
  const originNo = Number(current.no);
  const originDocument = typeof currentDocumentUrl !== "undefined" ? String(currentDocumentUrl || "") : "";
  const originGeneration = typeof engineSync !== "undefined" && engineSync.getDocumentGeneration
    ? engineSync.getDocumentGeneration() : null;
  // A jump can await a full-document source scan and then a virtual-block
  // load. If the user has meanwhile selected another row or switched
  // documents, this late intent must be dropped instead of pulling them back.
  const originStillCurrent = () => {
    if (state.current !== originIndex) return false;
    const live = segments[originIndex];
    if (!live || String(live.key || "") !== originKey || Number(live.no) !== originNo) return false;
    if ((typeof currentDocumentUrl !== "undefined" ? String(currentDocumentUrl || "") : "") !== originDocument) return false;
    return originGeneration === null || engineSync.getDocumentGeneration() === originGeneration;
  };
  const hitsCore = window.SerapiHitsCore;
  // E183: src/srcPlain may describe different rows. The visible hit text
  // (src/srcDisp) is authoritative; symbol-derived srcPlain is only fallback.
  const sourceTexts = hitsCore.tmJumpTextCandidates(hit.src, hit.srcPlain);
  const targetTexts = hitsCore.tmJumpTextCandidates(hit.tgt, hit.tgtPlain);
  if (!sourceTexts.length && !targetTexts.length) {
    toast("同一文档中未找到对应的 TM 段");
    return;
  }
  const explicitNo = Number(hit.rowNo) > 0 ? Number(hit.rowNo) : 0;
  const pickFrom = (rows) => {
    const trySources = sourceTexts.length ? sourceTexts : [""];
    for (const wantedSrc of trySources) {
      const picked = hitsCore.tmJumpPick(rows, wantedSrc, targetTexts, explicitNo)
        || hitsCore.tmJumpPick(rows, wantedSrc, targetTexts, explicitNo, true);
      if (picked) return picked;
    }
    return null;
  };
  let target = pickFrom(segments);
  if (!target) {
    const status = document.querySelector("#statusNote");
    if (status) status.textContent = "正在同一文档中查找 TM 对应段…";
    let corpus = null;
    try { corpus = await loadFullTextCorpus(); } catch (_) {}
    target = corpus && corpus.rows ? pickFrom(corpus.rows) : null;
  }
  if (!originStillCurrent()) return;
  let targetNo = target ? Number(target.no) : 0;
  // Only fall back to an explicit row number (when the Engine supplied one)
  // after source matching; do not trust an unknown 0-/1-based convention.
  if (!targetNo && explicitNo) targetNo = explicitNo;
  if (!targetNo) {
    toast("同一文档中未找到对应的 TM 段");
    return;
  }
  if (targetNo === Number(current.no)) {
    toast("TM 结果就是当前段");
    return;
  }
  const jumped = await ensureSegmentSelected(targetNo, 0, originStillCurrent);
  if (!jumped) {
    if (!originStillCurrent()) return;
    toast(`TM 对应段 #${targetNo} 暂时无法定位`);
    return;
  }
  tmReturnState = { origin, at: Date.now() };
  renderTmReturn();
  toast(`已跳到 TM 对应段 #${targetNo}；点“回到先前段”可返回`);
}

function hitIdentity(hit) { return window.SerapiHitsCore.hitIdentity(hit); }

function hitDomKey(hit) { return window.SerapiHitsCore.hitDomKey(hit); }

function rememberSelectedHitKey() {
  state.selectedHitKey = hitIdentity(selectHits()[state.selectedHit]);
}

function restoreSelectedHit(key) {
  const hits = selectHits();
  if (key) {
    const index = hits.findIndex((hit) => hitIdentity(hit) === key);
    if (index >= 0) {
      state.selectedHit = index;
      state.selectedHitKey = key;
      return;
    }
    state.selectedHit = 0;
  } else {
    const index = Math.max(0, Math.min(hits.length - 1, Number(state.selectedHit) || 0));
    state.selectedHit = index;
  }
  state.selectedHitKey = hitIdentity(hits[state.selectedHit]);
}

function visibleHitRows() {
  const hits = selectHits();
  const list = visibleHits();
  return list.map((h) => ({ hit: h, index: hits.indexOf(h) }));
}

function hitsRenderSignature(rows) {
  return [
    state.selectedHit,
    state.hitFilter,
    state.filterText,
    state.filterConditions.map((x) => JSON.stringify(x)).join("|"),
    hitsLoading ? "1" : "0",
    hitsError,
    rows.map(({ hit, index }) => [
      index, hitIdentity(hit), hit.rate || "", hit.type || "",
      hitTagStats(hit).tags, hitTagStats(hit).newlines,
    ].join("\u0002")).join("\u0003"),
  ].join("\u0001");
}

const hitsView = window.SerapiHitsView.create({
  document: window.document,
  $,
  state,
  selectHits,
  visibleHits,
  visibleHitRows,
  hitsRenderSignature,
  hitTagStats,
  hitDomKey,
  termBaseDisplayName,
  tmHitSameDocument,
  isNewlineTag,
  runsFor,
  esc,
  selectHit,
  insertHit,
  jumpToTmHit,
  renderHitDetail,
  bindHitsEmptyActions: () => bindHitsEmptyActions(),
  scheduleTermHighlights: () => scheduleTermHighlights(),
  requestTermBaseNames: () => requestTermBaseNames(),
  isLoading: () => hitsLoading,
  getError: () => hitsError,
  getCurrentNo: () => (segments[state.current] && segments[state.current].no) || 0,
});

function bindHitRow(el) { return hitsView.bindHitRow(el); }
function updateHitRows(rows) { return hitsView.updateRows(rows); }
function renderHits() {
  if (inlineAssist) inlineAssist.invalidate();
  return hitsView.renderHits();
}
function resetHitsRenderSignature() { return hitsView.reset(); }

function bindHitsEmptyActions() {
  document.querySelector("[data-hits-retry]")?.addEventListener("click", () => {
    const seg = segments[state.current];
    if (seg) loadHitsForSegment(seg, state.current, { force: true }).catch(() => {});
  });
  document.querySelector("[data-hits-clear-filter]")?.addEventListener("click", () => {
    state.hitFilter = "all";
    $$("#hitFilters .mini-filter").forEach((btn) => btn.classList.toggle("active", btn.dataset.type === "all"));
    renderHits();
  });
  document.querySelector("[data-hits-open]")?.addEventListener("click", () => {
    if (window.serapiHost && window.serapiHost.showEngine) window.serapiHost.showEngine();
  });
}

const similarView = window.SerapiSimilarView.create({
  document: window.document,
  esc,
  runsFor,
  getSegments: () => segments,
  getCurrent: () => segments[state.current],
  getSeen: () => similarSeen,
  getFullCorpus: () => similarFullCorpus,
  getCandidates: () => similarCandidates,
  setCandidates: (value) => { similarCandidates = value; },
  getSelected: () => similarSelected,
  setSelected: (value) => { similarSelected = value; },
  getDetailOpen: () => similarDetailOpen,
  setDetailOpen: (value) => { similarDetailOpen = value; },
});

function renderSimilar() { return similarView.render(); }
function scheduleSimilarRefresh(delay) { return similarView.schedule(delay); }
function similarTemplateFor(candidate, current) { return similarView.templateFor(candidate, current); }

async function adoptSimilarCandidate(action) {
  if (action === "close") {
    similarDetailOpen = false;
    renderSimilar();
    return;
  }
  const current = segments[state.current];
  const candidate = similarCandidates[similarSelected];
  if (!current || !candidate) return;
  if (action === "copy") {
    try {
      await navigator.clipboard.writeText(String(candidate.candidateSeg.tgt || ""));
      toast("已复制相似句译文");
    } catch (_) { toast("复制失败"); }
    return;
  }
  const hasExisting = !!String(current.tgt || "").trim()
    || targetTextElements().some((el) => String(el.textContent || "").trim());
  if (hasExisting) {
    const ok = await appConfirm({
      title: "替换当前译文？",
      body: "采用相似句会覆盖当前译文。这个操作只改本地草稿，不会自动保存或确认。",
      okText: "替换",
    });
    if (!ok) return;
  }
  if (action === "template") {
    const template = similarTemplateFor(candidate, current);
    if (!template) { toast("当前段没有可用的模板对齐"); return; }
    setCurrentTargetFromTokens([{ t: "text", v: template.text }]);
    toast(`已采用模板 · ${template.changed} 处需核对`);
    return;
  }
  const tokens = [];
  const lines = runsFor(candidate.candidateSeg, "tgt");
  lines.forEach((line, index) => {
    if (index) tokens.push({ t: "newline" });
    for (const run of line) {
      if (!run) continue;
      if (run.t === "text") tokens.push({ t: "text", v: String(run.v || "") });
      else if (run.t === "tag" && run.token) tokens.push(run.token);
    }
  });
  const mapped = mapHitTokensToSource(current, tokens);
  const sourceTags = tokens.some((token) => token && token.t === "tag");
  if (sourceTags && mapped.dropped) {
    toast(`相似句含 ${mapped.dropped} 个当前原文没有的 Tag，未采用（避免丢 Tag）`);
    return;
  }
  setCurrentTargetFromTokens(mapped.tokens);
  toast("已采用相似句译文，记得核对差异");
}

function setCurrentTargetFromTokens(tokens) {
  const seg = segments[state.current];
  if (!seg) return;
  const lines = tokensToRuns(tokens || []);
  seg.tgtRuns = lines;
  seg.tgtLines = lines.map((line) => line.filter((run) => run && run.t === "text")
    .map((run) => String(run.v || "")).join(""));
  seg.tgt = seg.tgtLines.join(" ");
  seg._dirty = true;
  seg._userEdited = true;
  seg._localEditSeq = (seg._localEditSeq || 0) + 1;
  statusAuthority.clear(seg.key);
  saveDraftSoon(seg);
  renderEditor(seg);
  const first = targetTextElements()[0];
  if (first) first.focus();
  $("#statusNote").textContent = "草稿 · 已采用相似句，尚未保存";
  $("#targetState").textContent = "草稿";
}

document.querySelector("#similarList")?.addEventListener("click", (event) => {
  const card = event.target.closest(".similar-card");
  if (!card) return;
  similarSelected = Number(card.dataset.index) || 0;
  similarDetailOpen = true;
  renderSimilar();
});
document.querySelector("#similarList")?.addEventListener("keydown", (event) => {
  if (event.key !== "Enter" && event.key !== " ") return;
  const card = event.target.closest(".similar-card");
  if (!card) return;
  event.preventDefault();
  similarSelected = Number(card.dataset.index) || 0;
  similarDetailOpen = true;
  renderSimilar();
});
document.querySelector("#similarDetail")?.addEventListener("click", (event) => {
  const button = event.target.closest("[data-similar-action]");
  if (!button) return;
  adoptSimilarCandidate(button.dataset.similarAction).catch(() => {});
});

function selectHit(index) {
  state.selectedHit = index;
  state.selectedHitKey = hitIdentity(selectHits()[index]);
  renderHits();
}

const hitsDetail = window.SerapiHitsDetail.create({
  document, $, esc,
  getState: () => state,
  selectHits,
  getSegments: () => segments,
  hitIdentity,
  hitTagStats,
  hitTokenLabel,
  termBaseDisplayName,
  getTbDetailPrefs: () => tbDetailPrefs,
  getTbDetailPending: () => tbDetailPending,
  nextTbDetailReq: () => ++tbDetailReqSeq,
  getProjectInfo: () => projectInfo,
  invokeEngineApi: (method, args) => window.serapiHost.invokeEngineApi(method, args),
  hitsView,
  sourceInlineHtml,
  renderTagPill,
  tagRuleFor,
  f3PairInfo,
  tagSignature,
  tagDisplayValue,
  isNewlineTag,
  sourceTokensFromRuns,
  isProjectNewlineToken,
});
function renderHitDetail() { return hitsDetail.render(); }
function mapHitTokensToSource(seg, tokens) { return hitsDetail.mapHitTokensToSource(seg, tokens); }
let savedTargetRange = null;

// target-selection.js shells (app.js split batch 2): one-line delegates so
// existing call sites and module dep injections keep referencing these names.
function targetElementOf(node) { return targetSel.targetElementOf(node); }
function targetTextElements() { return targetSel.targetTextElements(); }
function selectAllTargetText() { return targetSel.selectAllTargetText(); }
function selectionCoversAllTargets() { return targetSel.selectionCoversAllTargets(); }
function clearAllTargetText() { return targetSel.clearAllTargetText(); }
function markTargetLine(rowEl) { return targetSel.markTargetLine(rowEl); }
function rememberTargetSelection() { return targetSel.rememberTargetSelection(); }
function targetElementForRange(range) { return targetSel.targetElementForRange(range); }
function activeTargetText() { return targetSel.activeTargetText(); }
function selectedTokensFromRoot(root, tokens) { return targetSel.selectedTokensFromRoot(root, tokens); }
function mapFragmentTokensToSource(seg, tokens) { return targetSel.mapFragmentTokensToSource(seg, tokens); }
function wholeInsertMode() { return targetSel.wholeInsertMode(); }
function insertWholeTextAtTarget(text) { return targetSel.insertWholeTextAtTarget(text); }
function insertWholeTokensAtTarget(tokens) { return targetSel.insertWholeTokensAtTarget(tokens); }
function insertTokensAtTarget(tokens) { return targetSel.insertTokensAtTarget(tokens); }
function insertPlainTextAtTarget(text) { return targetSel.insertPlainTextAtTarget(text); }
function clipboardTokensFromRange(range) { return targetSel.clipboardTokensFromRange(range); }
function clipboardTokensFromHtml(html) { return targetSel.clipboardTokensFromHtml(html); }
function sanitizeTargetClipboardHtml(html) { return targetSel.sanitizeTargetClipboardHtml(html); }
function copyTagPill(pill) { return targetSel.copyTagPill(pill); }
function stripHitTagMarkers(text) { return targetSel.stripHitTagMarkers(text); }

const editorInsert = window.SerapiEditorInsert.create({
  document: window.document,
  state,
  getSegments: () => segments,
  activeTargetText,
  targetElementForRange,
  getSavedRange: () => savedTargetRange,
  rememberTargetSelection,
  draftLinesFromDom,
  saveDraftSoon,
  $,
  autosaveNote,
  schedulePunctuationView,
  tokensToRuns,
  buildTargetTokensFromDom,
  runsFor,
  targetLineTokens,
  projectLines,
  renderEditor,
  renderSegmentList,
  focusTargetLine,
  revealCodeRow,
  targetTextElements,
  selectionCoversAllTargets,
  clearAllTargetText,
  insertTargetLineBreak,
  commitPendingTarget: (seg) => editorInput.commit(seg),
  isComposing: () => editorInput.isComposing(),
  renderTagPill,
  esc,
});

function insertTextAtTarget(text) { return editorInsert.insertText(text); }

const editorInput = window.SerapiEditorInput.create({
  document: window.document,
  state,
  $,
  targetElementOf,
  targetEditorLines,
  normalizeTargetEditorDom,
  buildTargetTokensFromDom,
  canonicalizeTagTokens,
  cleanTargetLines: () => window.SerapiEditorDom.cleanLines(),
  syncTargetEditorLayout,
  stabilizeCaretViewport,
  applyLimitSnapshot,
  computeLimitSnapshot,
  schedulePunctuationView,
  scheduleTermHighlights,
  saveDraftSoon,
  scheduleLiveQaLint,
  clearQaFocus: () => { qaFocus = null; clearQaFocusHighlight(); },
  deletePendingRowStatus: (key) => statusAuthority.clear(key),
  clearConfirmWatchdog,
  getCurrentSegment: () => segments[state.current],
  isEditorRendering: () => editorRender.isEditorRendering(),
  perfAdd,
  perfOn: PERF_ON,
});

inlineAssist = window.SerapiInlineAssist.create({
  document: window.document,
  window,
  getCurrentSegment: () => segments[state.current],
  getSegments: () => segments,
  getDocumentGeneration: () => engineSync.getDocumentGeneration(),
  scanDocumentPage: async (start, count) => {
    try {
      const host = window.serapiHost;
      if (!host || !host.invokeEngineApi) return null;
      const reply = await host.invokeEngineApi("scanRows", [count, start]);
      if (!reply || !reply.ok || !reply.value || !reply.value.ok || !Array.isArray(reply.value.rows)) return null;
      const rows = reply.value.rows;
      for (let i = 0; i < rows.length; i += 1) {
        const row = rows[i];
        rows[i] = { rowNo: row.rowNo, rowId: row.rowId, status: row.status,
          srcRuns: runsFor(row, "src"), tgtRuns: runsFor(row, "tgt") };
      }
      return { rows, done: !!reply.value.done };
    } catch (_) { return null; }
  },
  verifyRow: async (rowNo, rowKey) => {
    const host = window.serapiHost;
    if (!host || !host.invokeEngineApi) return null;
    const reply = await host.invokeEngineApi("windowRows", [Math.max(0, Number(rowNo) - 1), 1]);
    const rows = reply && reply.ok && reply.value && Array.isArray(reply.value.rows) ? reply.value.rows : [];
    const row = rows.find((item) => Number(item && item.rowNo) === Number(rowNo)
      && String(item && item.rowId) === String(rowKey));
    if (!row) return null;
    row.srcRuns = runsFor(row, "src");
    row.tgtRuns = runsFor(row, "tgt");
    return { ok: true, row };
  },
  getHits: selectHits,
  getHitsEpoch: () => hitsEpoch,
  getRuns: runsFor,
  mapTokensToSource: mapHitTokensToSource,
  isComposing: () => editorInput.isComposing(),
  rememberTargetSelection,
  insertTextAtTarget,
  insertTokenFragmentAtTarget,
  toast,
});

function hitTagStats(hit) { return window.SerapiHitsCore.hitTagStats(hit, isNewlineTag); }

function hitTokenLabel(token) { return window.SerapiHitsCore.hitTokenLabel(token); }

function insertHtmlAtTarget(html) { return editorInsert.insertHtml(html); }

function insertTokenFragmentAtTarget(tokens) { return editorInsert.insertTokenFragment(tokens); }

const hitInsert = window.SerapiHitInsert.create({
  document: window.document,
  selectHits,
  getSegments: () => segments,
  state,
  toast,
  selectedTokensFromRoot,
  mapFragmentTokensToSource,
  insertTokenFragmentAtTarget,
  hitTagStats,
  wholeInsertMode,
  insertWholeTokensAtTarget,
  insertTokensAtTarget,
  insertWholeTextAtTarget,
  insertTextAtTarget,
  stripHitTagMarkers,
});

function insertHit(index) { return hitInsert.insertHit(index); }

function currentLookupWord() {
  const sel = window.getSelection();
  if (sel && !sel.isCollapsed) {
    const text = String(sel.toString() || "").trim();
    if (text && text.length <= 40) return text;
  }
  const active = document.activeElement;
  if (!active || !active.classList || !active.classList.contains("target-text")) return "";
  if (!sel || !sel.rangeCount) return "";
  const range = sel.getRangeAt(0).cloneRange();
  const node = range.startContainer;
  const offset = range.startOffset;
  if (node.nodeType !== 3) return "";
  const text = String(node.textContent || "");
  const isWord = (ch) => /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}ーA-Za-z0-9_]/u.test(ch);
  let start = offset;
  let end = offset;
  while (start > 0 && isWord(text[start - 1])) start -= 1;
  while (end < text.length && isWord(text[end])) end += 1;
  return text.slice(start, end).trim();
}

function lookupCurrentWord() {
  const word = currentLookupWord();
  if (!word) { toast("请先选中要查的词，或在译文里放置光标"); return; }
  lookupSelectedWord(word);
}

let assetCaptureController = null;

function getAssetCaptureController() {
  if (assetCaptureController) return assetCaptureController;
  const factory = window.SerapiAssetCapture;
  if (!factory || typeof factory.create !== "function") return null;
  assetCaptureController = factory.create({
    document,
    window,
    getSegments: () => segments,
    getState: () => state,
    currentLookupWord,
    getAssetsCore,
    toast,
    refreshAssetsPanel: () => renderAssetsPanel(),
  });
  return assetCaptureController;
}

function openAssetCapture(editEntry) {
  const controller = getAssetCaptureController();
  if (controller) controller.open(editEntry);
}

async function saveAssetCapture() {
  const controller = getAssetCaptureController();
  if (controller) await controller.save();
}

let termReqSeq = 0;
let termPending = null;
let termQuickContext = null;
let termEditing = null;

function nextTermReq() {
  termReqSeq += 1;
  return "term-" + termReqSeq;
}

// The selection bar was removed, but the two-pane selection memory/highlight
// stays: it keeps Ctrl+E/Ctrl+Q useful without moving the editor UI.
const paneSelectionMemory = { source: "", target: "" };
const paneSelectionRanges = { source: null, target: null };
const paneHighlightNames = { source: "serapi-source-memory", target: "serapi-target-memory" };

function setPaneSelectionHighlight(kind, range) {
  paneSelectionRanges[kind] = range ? range.cloneRange() : null;
  try {
    if (!window.CSS || !CSS.highlights || typeof Highlight !== "function") return;
    if (!range) { CSS.highlights.delete(paneHighlightNames[kind]); return; }
    CSS.highlights.set(paneHighlightNames[kind], new Highlight(range.cloneRange()));
  } catch (_) {}
}

function clearPaneSelections() {
  paneSelectionMemory.source = "";
  paneSelectionMemory.target = "";
  paneSelectionRanges.source = null;
  paneSelectionRanges.target = null;
  try {
    if (window.CSS && CSS.highlights) {
      CSS.highlights.delete(paneHighlightNames.source);
      CSS.highlights.delete(paneHighlightNames.target);
    }
  } catch (_) {}
}

function capturePaneSelectionRange(selector) {
  const selection = window.getSelection && window.getSelection();
  if (!selection || selection.rangeCount === 0 || selection.isCollapsed) return null;
  const range = selection.getRangeAt(0);
  const node = range.commonAncestorContainer;
  const el = node && (node.nodeType === 3 ? node.parentElement : node);
  if (!el || !el.closest || !el.closest(selector)) return null;
  return range.cloneRange();
}

function selectedTextIn(selector) {
  const selection = window.getSelection && window.getSelection();
  if (!selection || selection.rangeCount === 0) return "";
  const text = String(selection.toString() || "").trim();
  if (!text) return "";
  let node = selection.anchorNode;
  if (node && node.nodeType === 3) node = node.parentElement;
  if (node && node.closest && node.closest(selector)) return text;
  return "";
}

function rememberPaneSelections() {
  const source = selectedTextIn(".source-text");
  const target = selectedTextIn(".target-text");
  if (source) {
    paneSelectionMemory.source = source.slice(0, 240);
    setPaneSelectionHighlight("source", capturePaneSelectionRange(".source-text"));
  }
  if (target) {
    paneSelectionMemory.target = target.slice(0, 240);
    setPaneSelectionHighlight("target", capturePaneSelectionRange(".target-text"));
  }
}
document.addEventListener("selectionchange", () => {
  const t0 = PERF_ON ? performance.now() : 0;
  rememberPaneSelections();
  if (PERF_ON) perfAdd("selectionPanes", performance.now() - t0);
});

// A plain click outside a text pane, or a caret click inside one without
// dragging a selection, ends the remembered pair/highlight.
document.addEventListener("pointerdown", (event) => {
  const target = event.target;
  if (!target || !target.closest) return;
  // Toolbar actions must not erase the source/target pair the user just
  // selected. Only a click outside both panes and the action bar clears it.
  if (target.closest(".source-text, .target-text, #editorActions")) return;
  clearPaneSelections();
}, true);

const termEditor = window.SerapiTermEditor.create({
  document: window.document,
  esc,
  toast,
  state,
  nextTermReq,
  termBaseDisplayName,
  readQuickTermMemory,
  rememberQuickTerm,
  selectedTextIn,
  paneSelectionMemory,
  getSegments: () => segments,
  getHits: () => hits,
  setHits: (value) => { hits = value; },
  getTermBaseNames: () => termBaseNameByGuid,
  setTermBaseLookup: (pending, done) => { termBaseLookupPending = pending; termBaseLookupDone = done; },
  getTbDetailPending: () => tbDetailPending,
  getTermDeletePending: () => termDeletePending,
  setTermDeletePending: (value) => { termDeletePending = value; },
  selectHits,
  renderHits,
  renderHitDetail,
  scheduleTermHighlights,
  clearPaneSelections,
  afterTermMutation,
});

function openTermEditor() { return termEditor.openEditor(); }
function quickAddTerm() { return termEditor.quickAdd(); }
function openTermEdit(tbGuid, entryId, fallback) { return termEditor.openEdit(tbGuid, entryId, fallback); }
function submitTermAdd() { return termEditor.submitAdd(); }
function handleTermEvent(event) { return termEditor.handleEvent(event); }
function closeTermEditor() { return termEditor.close(); }

async function openFindReplace() {
  const host = window.serapiHost;
  if (!host || !host.invokeEngineApi) { toast("Engine 未就绪"); return; }
  const reply = await host.invokeEngineApi("openFindReplace", []);
  if (reply && reply.ok) {
    host.showEngine();
    toast("已打开 memoQ 查找替换");
  } else {
    toast("查找替换不可用：" + String((reply && (reply.error || (reply.value && reply.value.err))) || "未知错误"));
  }
}

let jumpBusy = false;
let documentRowTotal = 0;

let jumpDialogController = null;

function getJumpDialogController() {
  if (jumpDialogController) return jumpDialogController;
  const factory = window.SerapiJumpDialog;
  if (!factory || typeof factory.create !== "function") return null;
  jumpDialogController = factory.create({
    document,
    window,
    getSegments: () => segments,
    getState: () => state,
    getDocumentRowTotal: () => documentRowTotal,
    setDocumentRowTotal: (value) => { documentRowTotal = value; },
    getJumpBusy: () => jumpBusy,
    setJumpBusy: (value) => { jumpBusy = value; },
    getJumpLockTarget: () => jumpLockTarget,
    setJumpLockTarget: (value) => { jumpLockTarget = value; },
    getJumpLockUntil: () => jumpLockUntil,
    setJumpLockUntil: (value) => { jumpLockUntil = value; },
    bumpWorkspaceEpoch: () => { workspaceEpoch += 1; },
    setEngineRefreshQuietUntil: (value) => { engineRefreshQuietUntil = value; },
    getFilterIsActive: () => filterIsActive,
    getFilterHits: () => filterHits,
    getVirtualRowsEnabled: () => virtualRowsEnabled,
    enableVirtualRows,
    selectSegment,
    focusTargetLine,
    renderSegmentList,
    renderEditor,
    loadSegmentDetail,
    revealSegmentInList,
    loadVirtualBlock,
    applySegmentWindow,
    applySnapshot,
    updateDataSource,
    refreshWorkspaceFromEngine,
    toast,
  });
  return jumpDialogController;
}

function openJumpDialog() {
  const controller = getJumpDialogController();
  if (controller) controller.open();
}

function closeJumpDialog() {
  const controller = getJumpDialogController();
  if (controller) controller.close();
}

async function performJumpToSegment() {
  const controller = getJumpDialogController();
  if (controller) await controller.perform();
}

function jumpSelectTarget(target) {
  const controller = getJumpDialogController();
  return controller ? controller.selectTarget(target) : false;
}

const qaFocusView = window.SerapiQaFocus.create({
  document: window.document,
  $,
  $$,
  state,
  getSegments: () => segments,
  selectQaIssues,
  getQuoteIssues: () => quoteQaIssues,
  getFocus: () => qaFocus,
  setFocus: (value) => { qaFocus = value; },
});

function clearQaFocusHighlight() { return qaFocusView.clearHighlight(); }
function applyQaFocus() { return qaFocusView.apply(); }
function focusQA(index) { return qaFocusView.focus(index); }

async function findQuoteOtherSide(issue) {
  const host = window.serapiHost;
  const seg = segments[state.current];
  if (!issue || !host || !host.invokeEngineApi || !seg) return;
  const forward = issue.direction !== "backward";
  const limit = 30;
  const startNo = forward
    ? Math.max(1, Number(seg.no) + 1)
    : Math.max(1, Number(seg.no) - limit);
  const start0 = startNo - 1;
  if (typeof toast === "function") toast(forward ? "向后查找引号…" : "向前查找引号…");
  try {
    const reply = await host.invokeEngineApi("windowRows", [start0, limit]);
    if (!reply || !reply.ok || !reply.value || !reply.value.ok
        || !Array.isArray(reply.value.rows) || !reply.value.rows.length) {
      toast(`${forward ? "向后" : "向前"} ${limit} 段没有找到另一头`);
      return;
    }
    const normalized = await host.sidecar.call("workspace.normalize", {
      rows: reply.value.rows,
      project: { name: "memoQ", file: "", languages: "", progress: null },
    }).catch(() => null);
    const rows = normalized && normalized.ok && normalized.result
      ? (normalized.result.segments || []) : [];
    if (!rows.length) {
      toast(`${forward ? "向后" : "向前"} ${limit} 段没有找到另一头`);
      return;
    }
    const ordered = rows.slice().sort((a, b) => Number(a.no) - Number(b.no));
    if (!forward) ordered.reverse();
    let found = null;
    for (const row of ordered) {
      if (!row || row._virtual) continue;
      const lines = Array.isArray(row.tgtLines) ? row.tgtLines : [];
      const lineOrder = forward ? lines.map((_, i) => i) : lines.map((_, i) => i).reverse();
      for (const lineIndex of lineOrder) {
        const text = String(lines[lineIndex] || "");
        const at = forward ? text.indexOf(issue.expected) : text.lastIndexOf(issue.expected);
        if (at >= 0) {
          found = { row, line: lineIndex, at };
          break;
        }
      }
      if (found) break;
    }
    if (!found) {
      toast(`${forward ? "向后" : "向前"} ${limit} 段没有找到另一头`);
      return;
    }
    const targetNo = Number(found.row.no);
    jumpLockTarget = targetNo;
    jumpLockUntil = Infinity;
    if (virtualRowsEnabled) await loadVirtualBlock(targetNo).catch(() => {});
    else if (!segments.some((item) => Number(item.no) === targetNo)) {
      await applySegmentWindow(targetNo - 1, targetNo).catch(() => {});
    }
    if (jumpSelectTarget(targetNo)) {
      requestAnimationFrame(() => {
        focusTargetLine(found.line, false);
        revealCodeRow(document.querySelector(`#codePane .code-row[data-line="${found.line}"]`));
      });
      toast(`找到候选：第 ${targetNo} 段 ${issue.expected}（仅定位，未自动配对）`);
    } else {
      toast(`候选在第 ${targetNo} 段，但段列表尚未加载`);
    }
  } catch (err) {
    toast("查找另一头失败：" + String((err && err.message) || err).slice(0, 100));
  }
}


function buildAutoreplaceHit(seg, hitList) {
  if (!window.SerapiAutoreplace || !seg) return null;
  const currentSource = String(seg.src || "").trim();
  if (!currentSource) return null;
  const candidates = (Array.isArray(hitList) ? hitList : [])
    .filter((hit) => hit && hit.type === "TM" && hit.src && hit.tgt)
    .sort((a, b) => Number(b.rate || 0) - Number(a.rate || 0));
  for (const hit of candidates) {
    try {
      const built = window.SerapiAutoreplace.buildCandidate(currentSource, String(hit.src), String(hit.tgt));
      if (!built) continue;
      return {
        type: "AR",
        rate: hit.rate,
        src: String(hit.src),
        tgt: built.target,
        meta: "Serapi 增强 · 变量替换",
        changes: built.changes,
      };
    } catch (_) {}
  }
  return null;
}

const hitsPrefetchAt = new Map();
let hitsPrefetchTimer = 0;

function scheduleHitsPrefetch(seg, index) {
  if (workspaceSource !== "engine-listRows") return;
  clearTimeout(hitsPrefetchTimer);
  hitsPrefetchTimer = setTimeout(() => {
    const host = window.serapiHost;
    if (!host || !host.invokeEngineApi) return;
    for (let offset = -2; offset <= 2; offset += 1) {
      if (offset === 0) continue;
      const target = segments[index + offset];
      if (!target || !target.key) continue;
      const key = String(target.key);
      if (Date.now() - (hitsPrefetchAt.get(key) || 0) < 90000) continue;
      hitsPrefetchAt.set(key, Date.now());
      host.invokeEngineApi("prefetchHits", [target.no, target.key]).catch(() => {});
    }
  }, 320);
}

function hitsCacheKeyFor(seg) {
  // RowId/key is the hit identity. Do not include source length: the
  // provisional listRows body and the later normalized detail can differ in
  // length, which would turn one selection into two raw-hit requests.
  return String(seg && (seg.key || seg.no) || "") + ":" + hitsEpoch;
}

// A same-document snapshot refresh can replace the row object while a hit
// request is in flight. The logical identity is its number + stable row key,
// not the JS object reference. Keep identity checks aligned across request
// completion, loading cleanup and scheduled refreshes.
function hitsRowStillCurrent(seg, index) {
  if (state.current !== index) return false;
  const live = segments[index];
  return !!(seg && live && String(live.key || "") === String(seg.key || "")
    && Number(live.no) === Number(seg.no));
}

function scheduleHitsRefresh(seg, reason, delay) {
  if (!seg) return;
  const index = segments.indexOf(seg);
  if (index < 0) return;
  const timerKey = String(seg.key || seg.no);
  clearTimeout(hitsRefreshTimers.get(timerKey));
  hitsRefreshTimers.set(timerKey, setTimeout(() => {
    hitsRefreshTimers.delete(timerKey);
    if (!hitsRowStillCurrent(seg, index)) return;
    // Keep the old hits visible while the fresh request is in flight, but drop
    // the Engine's raw-hit cache for this row: external TB edits and memoQ's
    // recomputed TM rates must be visible on the next selection.
    loadHitsForSegment(segments[index], index, { background: true, force: true, invalidate: true }).catch(() => {});
  }, Math.max(0, Number(delay) || 0)));
}

// Explicit local actions invalidate only the current row.
function refreshHitsAfterAction(seg, reason, delay) {
  if (!seg) return;
  const key = hitsCacheKeyFor(seg);
  const entry = hitsCache.get(key);
  if (entry) entry.at = 0;
  const index = segments.indexOf(seg);
  if (index >= 0 && state.current === index) scheduleHitsRefresh(seg, reason, delay === undefined ? 120 : delay);
}

function afterTermMutation() {
  afterTermMutation.timer = hitsManager.afterTermMutation({
    getCurrentSegment: () => segments[state.current],
    cacheKeyFor: hitsCacheKeyFor,
    cache: hitsCache,
    refreshTimers: hitsRefreshTimers,
    setLoadingKey: (value) => { hitsLoadingKey = value; },
    clearVisible: () => {
      hits = [];
      hitsLoading = true;
      state.selectedHit = 0;
      renderHits();
    },
    // force/invalidate clears this row's Engine raw hits before tmHitsReq.
    loadHits: (seg) => loadHitsForSegment(seg, segments.indexOf(seg),
      { background: false, force: true, invalidate: true }).catch(() => {}),
  });
}

function scheduleHitsAutoRefresh(seg, index, cacheKey) {
  clearTimeout(hitsAutoRefreshTimer);
  hitsAutoRefreshTimer = setTimeout(() => {
    if (!hitsRowStillCurrent(seg, index)) return;
    const entry = hitsCache.get(cacheKey);
    if (!entry || entry.refreshing || hitsLoadingKey === cacheKey) return;
    entry.refreshing = true;
    loadHitsForSegment(segments[index], index, { background: true }).catch(() => {
      const failed = hitsCache.get(cacheKey);
      if (failed) failed.refreshing = false;
    });
  }, HITS_AUTO_REFRESH_MS);
}

function promiseWithTimeout(promise, ms, label) {
  let timer = 0;
  return Promise.race([
    Promise.resolve(promise),
    new Promise((resolve) => {
      timer = setTimeout(() => resolve({ ok: false, error: label || "timeout" }), Math.max(500, Number(ms) || 5000));
    }),
  ]).finally(() => clearTimeout(timer));
}

async function loadHitsForSegment(seg, index, options) {
  if (workspaceSource !== "engine-listRows") return;
  const host = window.serapiHost;
  if (!host || !host.invokeEngineApi || !host.sidecar) return;
  if (!seg || !seg.key) return;
  const background = !!(options && options.background);
  const force = !!(options && options.force);
  const invalidate = !!(options && options.invalidate);
  const cacheKey = hitsCacheKeyFor(seg);
  const __hitsT0 = PERF_ON ? performance.now() : 0;
  const cached = hitsCache.get(cacheKey);
  const preserveSelectedKey = state.selectedHitKey;
  if (cached && !force && Date.now() - cached.at < HITS_CACHE_TTL_MS && !background) {
    hitsManager.begin(seg); hits = cached.hits;
    hitsLoading = false;
    hitsError = "";
    if (hitsLoadingKey === cacheKey) hitsLoadingKey = "";
    restoreSelectedHit(preserveSelectedKey);
    renderHits();
    scheduleTermHighlights();
    if (segments[state.current] === seg) scheduleLiveQaLint(seg, 0);
    scheduleHitsAutoRefresh(seg, index, cacheKey);
    // Show cached TM/TB immediately, then always revalidate on selection.
    // Native memoQ re-queries the active row when the cursor moves; a 60s
    // cache with a 5s gate made writes/term edits look stale for too long.
    scheduleHitsRefresh(seg, "switch", 150);
    return;
  }
  if (hitsLoadingKey === cacheKey) return;
  const request = hitsManager.begin(seg);
  hitsLoadingKey = cacheKey;
  if (!background) {
    hitsError = "";
    const hasRows = hits.length > 0;
    hitsLoading = !hasRows;
    // Stale-while-revalidate: keep the current rows visible while a foreground
    // refresh is in flight. Only a truly empty row shows the loading skeleton.
    if (!hasRows) renderHits();
  }
  try {
    // A term mutation invalidates the Engine-side raw hit cache too. Do this
    // before the next fetch so switching to an adjacent row cannot resurrect
    // the pre-mutation entries from its 60s cache.
    if (hitsBridgeDirty) {
      try {
        await promiseWithTimeout(host.invokeEngineApi("invalidateHits", []), 2000, "invalidate-timeout");
      } catch (_) {} finally { hitsBridgeDirty = false; }
    }
    // Plain selections must NOT invalidate the Engine raw-hit cache: the
    // prefetcher warms ±2 rows into that 60s cache, and deleting the entry
    // on every selection turned each switch into a cold multi-second server
    // query. Freshness is still covered by explicit invalidation (remote
    // content changes, term mutations, write-back) plus the workspace
    // cache's 150ms stale-while-revalidate on selection.
    if (invalidate || force) {
      // Fire-and-forget: IPC order still invalidates before the request. A
      // busy/navigating Engine page must not keep hitsLoading true forever.
      try {
        const pending = host.invokeEngineApi("invalidateHits", [seg.no, seg.key]);
        if (pending && pending.catch) pending.catch(() => {});
      } catch (_) {}
    }
    // Hits are fetched by rowId; never activate the Engine row just to read
    // TM/TB. Activation can flash the host and rewrite row status in memoQ.
    const startedAt = PERF_ON ? performance.now() : 0;
    const started = await promiseWithTimeout(host.invokeEngineApi("tmHitsReq", [seg.no, seg.key]), 4000, "tmHitsReq-timeout");
    if (!started || !started.ok) throw new Error("记忆与术语请求失败");
    let raw = null;
    // memoQ can take several seconds on a cold row / long document. The old
    // 1.2s budget left the hit pane permanently empty even though the endpoint
    // did return results later. Poll up to 6s, then retry the request once.
    for (let round = 0; round < 2 && !raw; round += 1) {
      if (round) {
        const retried = await promiseWithTimeout(host.invokeEngineApi("tmHitsReq", [seg.no, seg.key]), 4000, "tmHitsReq-timeout");
        if (!retried || !retried.ok) return;
      }
      for (let attempt = 0; attempt < 24; attempt += 1) {
        await new Promise((resolve) => setTimeout(resolve, attempt < 3 ? 80 : 180));
        if (!hitsManager.isCurrent(request)) return;
        const polled = await promiseWithTimeout(host.invokeEngineApi("tmHitsPoll", [seg.no, seg.key]), 1500, "tmHitsPoll-timeout");
        if (!polled || !polled.ok || !polled.value || !hitsManager.matches(request, polled.value)) continue;
        const candidate = polled.value;
        const status = typeof candidate === "string" ? (() => { try { return JSON.parse(candidate).status; } catch (_) { return ""; } })() : candidate.status;
        if (status === "done") { raw = candidate; break; }
        if (status === "error" || status === "failed") throw new Error("记忆与术语读取失败");
      }
    }
    if (PERF_ON) perfAdd("hitsRequest", performance.now() - startedAt, { background: background ? 1 : 0 });
    if (!raw) throw new Error("记忆与术语读取超时");
    const normalizeAt = PERF_ON ? performance.now() : 0;
    const normalized = await promiseWithTimeout(host.sidecar.call("workspace.normalize_hits", { raw }), 5000, "normalize-hits-timeout");
    if (PERF_ON) perfAdd("hitsNormalize", performance.now() - normalizeAt, { background: background ? 1 : 0 });
    if (!normalized || !normalized.ok || !normalized.result || !normalized.result.ok) {
      throw new Error("记忆与术语格式无效");
    }
    if (!hitsManager.isCurrent(request) || !hitsRowStillCurrent(seg, index)) return;
    const nextHits = normalized.result.hits || [];
    const liveSeg = segments[state.current];
    const arHit = buildAutoreplaceHit(liveSeg, nextHits);
    if (arHit) nextHits.unshift(arHit);
    while (hitsCache.size >= HITS_CACHE_LIMIT) hitsCache.delete(hitsCache.keys().next().value);
    hitsCache.set(cacheKey, { hits: nextHits, at: Date.now(), refreshing: false });
    hitsError = "";
    if (hitsRowStillCurrent(seg, index)) scheduleHitsAutoRefresh(liveSeg, index, cacheKey);
    if (!background) {
      hits = nextHits;
      hitsLoading = false;
      restoreSelectedHit(preserveSelectedKey);
      renderHits();
      scheduleTermHighlights();
      scheduleLiveQaLint(seg, 0);
    } else if (hitsRowStillCurrent(seg, index)) {
      hits = nextHits;
      hitsLoading = false;
      restoreSelectedHit(preserveSelectedKey);
      renderHits();
      scheduleTermHighlights();
      scheduleLiveQaLint(seg, 0);
    }
  } catch (err) {
    if (!hitsManager.isCurrent(request) || !hitsRowStillCurrent(seg, index)) return;
    const entry = hitsCache.get(cacheKey); if (entry) entry.refreshing = false;
    // E282: 普通后台（同段自动刷新/写回后重校验）失败不打断面板：旧命中原位保留，
    // 不写全局错误条、不整面板重建，由后续 auto-refresh 自然重试。
    // E316: 但后台重开若接管的正是仍在 loading 的当前面板（如远端失效自愈），
    // 它必须像前台失败一样收尾并显示错误，不能在 finally 只清状态却留着加载提示。
    if (!background || hitsLoading) {
      hitsError = String(err && err.message || err || "记忆与术语读取失败").slice(0, 160);
      hitsLoading = false;
      if (hitsRowStillCurrent(seg, index)) renderHits();
    }
  } finally {
    if (PERF_ON) perfAdd("hitsTotal", performance.now() - __hitsT0, { background: background ? 1 : 0 });
    if (hitsManager.isCurrent(request)) {
      if (hitsLoadingKey === cacheKey) hitsLoadingKey = "";
      const wasLoading = hitsLoading;
      hitsLoading = false;
      if (hitsRowStillCurrent(seg, index) && (!background || wasLoading)) renderHits();
    }
  }
}

function applyPreviewContext(rows, sourceMeta) {
  if (!Array.isArray(rows)) return;
  if (sourceMeta && !String(sourceMeta.token || "").startsWith(String(engineSync ? engineSync.getDocumentGeneration() : 0) + ":")) return false;
  let segmentByNo = null;
  for (const row of rows) {
    const rowNo = Number(row && row.rowNo);
    if (!row || !Number.isFinite(rowNo) || rowNo > segments.length) continue;
    // Keep only the fields read by the workspace. Dropping source/target-like
    // extras and per-row helper arrays cuts retained preview objects by rows.
    previewRows[rowNo] = {
      maxLen: Number(row.maxLen) || 0,
      previewTextLines: Array.isArray(row.previewTextLines) ? row.previewTextLines : undefined,
    };
    if (!segmentByNo) {
      segmentByNo = new Map();
      for (const item of segments) {
        const no = Number(item && item.no);
        if (Number.isFinite(no) && !segmentByNo.has(no)) segmentByNo.set(no, item);
      }
    }
    const seg = segmentByNo.get(rowNo);
    if (!seg) continue;
    if (row.maxLen) seg.maxLen = Number(row.maxLen) || 0;
    if (row.speaker) seg.speaker = String(row.speaker);
    if (Array.isArray(row.previewTextLines)) seg.previewTextLines = row.previewTextLines;
  }
  renderSegmentInfoExtras();
  if (segments[state.current]) renderContext();
}

const contextGate = window.SerapiAsyncCore.createGate();

async function loadContextForSegment(seg, index) {
  if (workspaceSource !== "engine-listRows") return;
  const host = window.serapiHost;
  if (!host || !host.invokeEngineApi) return;
  const generation = contextGate.begin("context");
  try {
    const docKey = String(currentDocumentUrl || "current-document");
    const force = !previewContextDoc || previewContextDoc !== docKey;
    if (force) {
      previewContextDoc = docKey;
      previewRows = {};
      for (const item of segments) {
        if (item && !item._virtual) item.previewTextLines = [];
      }
    }
    const requestToken = String(engineSync.getDocumentGeneration()) + ":" + String(generation);
    const started = await host.invokeEngineApi("previewContextReq", [force, requestToken]);
    if (!contextGate.isCurrent("context", generation) || segments[index] !== seg) return;
    if (started && started.ok && started.value && Array.isArray(started.value.rows)) {
      applyPreviewContext(started.value.rows);
    }
    // The first preview request can be issued while the Engine page is still
    // settling; its push event may arrive before the workspace listener is
    // installed. Retry once from the bridge cache so the first segment's info
    // is visible without forcing the user to switch away and back.
    if (!previewRows[Number(seg.no)] && !seg._previewRetry) {
      seg._previewRetry = true;
      setTimeout(() => {
        if (segments[state.current] === seg) loadContextForSegment(seg, index).catch(() => {});
      }, 700);
    }
  } catch (_) {}
}

function applySegmentInfo(data) {
  if (!data || data.ok === false) return;
  const rowNo = Number(data.rowNo);
  const seg = segments.find((item) => Number(item.no) === rowNo);
  if (!seg) return;
  if (data.speaker) seg.speaker = String(data.speaker);
  if (segments[state.current] !== seg) return;
  renderContext();
  renderSegmentInfoExtras();
}

const PERSONAL_KEY = "serapi:personal";

let assetsCoreController = null;

function getAssetsCore() {
  if (assetsCoreController) return assetsCoreController;
  const factory = window.SerapiAssetsCore;
  if (!factory || typeof factory.create !== "function") return null;
  assetsCoreController = factory.create({ storage: localStorage, key: PERSONAL_KEY });
  return assetsCoreController;
}

function localPersonalEntries() {
  const core = getAssetsCore();
  return core ? core.entries() : [];
}

function saveLocalPersonal(entry) {
  const core = getAssetsCore();
  return core ? core.save(entry) : false;
}

function localPersonalLookup(word) {
  const core = getAssetsCore();
  return core ? core.lookup(word) : null;
}

let dictTimer = null;
let dictLookupSeq = 0;

function dictSetView(term, reading, meaning, source) {
  const section = document.querySelector("#dictSection");
  if (!section) return;
  const termEl = document.querySelector("#dictTerm");
  const readingEl = document.querySelector("#dictReading");
  const meaningEl = document.querySelector("#dictMeaning");
  const sourceEl = document.querySelector("#dictSection .dict-source");
  if (termEl) termEl.textContent = String(term || "");
  if (readingEl) readingEl.textContent = String(reading || "");
  if (meaningEl) meaningEl.textContent = String(meaning || "");
  if (sourceEl) sourceEl.textContent = String(source || "本地词典");
  section.hidden = !uiConfig.show_dict_card;
}

async function lookupSelectedWord(word) {
  if (!uiConfig.show_dict_card) return;
  const lookupText = String(word || "").trim();
  if (!lookupText) return;
  if (lookupText) rememberAssetQuery(lookupText);
  const host = window.serapiHost;
  const section = document.querySelector("#dictSection");
  if (!host || !host.sidecar || !section) return;
  const seq = ++dictLookupSeq;
  dictSetView(lookupText, "", "查询中…", "本地词典");
  const local = localPersonalLookup(lookupText);
  if (local) {
    if (seq !== dictLookupSeq) return;
    dictSetView(local.word, "", local.entry, local.name);
    return;
  }
  try {
    const reply = await host.sidecar.call("dictionary.query", { word: lookupText });
    if (seq !== dictLookupSeq) return;
    const result = reply && reply.ok ? reply.result : null;
    if (!result || !result.ok) {
      const reason = (result && (result.error || result.detail)) || (reply && reply.error) || "未知错误";
      dictSetView(lookupText, "", "词典查询失败：" + String(reason).slice(0, 120), "本地词典");
      return;
    }
    const hits = Array.isArray(result.hits) ? result.hits : [];
    const hit = hits.find((item) => item && Array.isArray(item.entries) && String(item.entries[0] || "").trim());
    if (!hit) {
      const candidates = Array.isArray(result.candidates) && result.candidates.length
        ? "（候选：" + result.candidates.slice(0, 3).join("、") + "）" : "";
      dictSetView(result.word || lookupText, "", "未找到「" + lookupText + "」" + candidates, "本地词典");
      return;
    }
    const entry = String(hit.entries[0] || "").trim();
    const lines = entry.split("\n");
    const first = lines.shift() || "";
    let reading = "";
    if (first.includes(lookupText)) reading = first.replace(lookupText, "").trim();
    const more = hits.length > 1 ? " · 还有 " + (hits.length - 1) + " 个词库命中" : "";
    dictSetView(result.word || lookupText, reading,
      (lines.join(" · ").trim() || entry) + more, hit.name || "本地词典");
  } catch (err) {
    if (seq !== dictLookupSeq) return;
    dictSetView(lookupText, "", "词典查询失败：" + String(err && err.message || err).slice(0, 120), "本地词典");
  }
}

async function rejectCurrentSegment() { return writeBack.rejectCurrentSegment(); }
function handleRowActionResult(data) { return writeBack.handleRowActionResult(data); }

function initEditorActions() {
  const controller = getEditorActionController();
  if (controller) controller.initToolbar();
}

function copySourceToTarget() {
  const seg = segments[state.current];
  if (!seg) return;
  const copy = window.SerapiRuns.copySource(runsFor(seg, "src"));
  seg.tgtLines = copy.lines;
  seg.tgt = copy.text;
  seg.tgtRuns = copy.runs;
  seg._dirty = true;
  seg._userEdited = true;
  seg._localEditSeq = (seg._localEditSeq || 0) + 1;
  statusAuthority.clear(seg.key);
  renderEditor(seg);
  const target = document.querySelector("#codePane .target-text");
  if (target) target.focus();
  $("#statusNote").textContent = "已把原文复制到译文，尚未保存";
  toast("已复制原文，Ctrl+S 保存");
}

async function saveCurrentSegment(confirm) { return writeBack.saveCurrentSegment(confirm); }

const concordanceState = { req: 0, items: [], selected: 0, text: "", query: "", direction: "source", timer: null };

let concordanceViewController = null;

function getConcordanceViewController() {
  if (concordanceViewController) return concordanceViewController;
  const factory = window.SerapiConcordanceView;
  if (!factory || typeof factory.create !== "function") return null;
  concordanceViewController = factory.create({
    document,
    window,
    state: concordanceState,
    esc,
    toast,
    currentLookupWord,
    f3PairInfo,
    renderTagPill,
    tagRuleFor,
    selectedTokensFromRoot,
    getSegments: () => segments,
    getState: () => state,
    mapFragmentTokensToSource,
    wholeInsertMode,
    insertWholeTokensAtTarget,
    insertTokenFragmentAtTarget,
    insertWholeTextAtTarget,
    insertTextAtTarget,
  });
  return concordanceViewController;
}

function openConcordance(prefill) {
  const controller = getConcordanceViewController();
  if (controller) controller.open(prefill);
}

function closeConcordance() {
  const controller = getConcordanceViewController();
  if (controller) controller.close();
}

function runConcordance() {
  const controller = getConcordanceViewController();
  if (controller) controller.run();
}

function setConcordanceDirection(direction) {
  const controller = getConcordanceViewController();
  if (controller) controller.setDirection(direction);
}

function selectConcordance(index) {
  const controller = getConcordanceViewController();
  if (controller) controller.select(index);
}

function insertConcordance(fragmentOnly) {
  const controller = getConcordanceViewController();
  if (controller) controller.insert(fragmentOnly);
}

function renderConcordanceResults(data) {
  const controller = getConcordanceViewController();
  if (controller) controller.renderResults(data);
}

function concordanceHighlightHtml(text, query) {
  const controller = getConcordanceViewController();
  return controller ? controller.highlightHtml(text, query) : String(text || "");
}

function concordanceTokenHtml(tokens, query) {
  const controller = getConcordanceViewController();
  return controller ? controller.tokenHtml(tokens, query) : "";
}

let assetsPanelController = null;

function getAssetsPanelController() {
  if (assetsPanelController) return assetsPanelController;
  const factory = window.SerapiAssetsPanel;
  if (!factory || typeof factory.create !== "function") return null;
  assetsPanelController = factory.create({
    document,
    storage: localStorage,
    getAssetsCore,
    toast,
    appConfirm,
    esc,
    openCapture: (entry) => openAssetCapture(entry),
  });
  return assetsPanelController;
}

function rememberAssetQuery(word) {
  const panel = getAssetsPanelController();
  if (panel) panel.rememberQuery(word);
}
function assetExportPayload() {
  const core = getAssetsCore();
  return core ? core.exportPayload() : { format: "serapi-personal-assets", version: 1, entries: [] };
}

function exportAssets() {
  const panel = getAssetsPanelController();
  if (panel) panel.exportAssets();
}

async function importAssetsFromFile(file) {
  const panel = getAssetsPanelController();
  if (panel) await panel.importFromFile(file);
}
function renderAssetHistory() {
  const panel = getAssetsPanelController();
  if (panel) panel.renderHistory();
}
function sanitizeAssetEntries() {
  const core = getAssetsCore();
  return core ? core.sanitize() : [];
}

function renderAssetsPanel() {
  const panel = getAssetsPanelController();
  if (panel) panel.render();
}

function openAssetsPanel() {
  const panel = getAssetsPanelController();
  if (panel) panel.open();
}

function closeAssetsPanel() {
  const panel = getAssetsPanelController();
  if (panel) panel.close();
}
function openTagRules() { return openTagProfile(); }

let overlayBindingsController = null;

function getOverlayBindingsController() {
  if (overlayBindingsController) return overlayBindingsController;
  const factory = window.SerapiOverlayBindings;
  if (!factory || typeof factory.create !== "function") return null;
  overlayBindingsController = factory.create({
    document,
    concordanceState,
    confirmDialog: panels.getConfirmDialog(),
    draftRestoreDialog: getDraftRestoreDialog(),
    openConcordance,
    openJumpDialog,
    closeJumpDialog,
    performJumpToSegment,
    closeConcordance,
    setConcordanceDirection,
    runConcordance,
    insertConcordance,
    selectConcordance,
    closeAssetsPanel,
    openAssetCapture,
    renderAssetsPanel,
    exportAssets,
    importAssetsFromFile,
    closeTermEditor,
    submitTermAdd,
    saveAssetCapture,
    finishConfirm,
    requestSwitchDocument,
    closeSwitchDocDialog,
    rememberSwitchDocChoice,
    performSwitchDocument,
    closeTaskPicker,
    openNativeTaskList,
  });
  return overlayBindingsController;
}

function initOverlays() {
  const controller = getOverlayBindingsController();
  if (controller) controller.init();
}

let dictSelectionBound = false;
function initDictionarySelection() {
  if (dictSelectionBound) return;
  if (!window.serapiHost || !window.serapiHost.sidecar) return;
  dictSelectionBound = true;
  const onDictionarySelection = () => {
    const selection = window.getSelection();
    if (!selection || selection.isCollapsed) return;
    const text = String(selection.toString() || "").trim();
    if (!text || text.length > 40) return;
    const node = selection.anchorNode;
    const el = node && (node.nodeType === 3 ? node.parentElement : node);
    if (!el || !el.closest || !el.closest("#codePane")) return;
    clearTimeout(dictTimer);
    dictTimer = setTimeout(() => lookupSelectedWord(text), 220);
  };
  document.addEventListener("selectionchange", () => {
    const t0 = PERF_ON ? performance.now() : 0;
    onDictionarySelection();
    if (PERF_ON) perfAdd("selectionDict", performance.now() - t0);
  });
  // Double-click inside a paired row is the deliberate lookup gesture.
  document.querySelector("#codePane").addEventListener("dblclick", () => {
    const selection = window.getSelection();
    const text = String(selection ? selection.toString() : "").trim();
    if (!text) return;
    clearTimeout(dictTimer);
    lookupSelectedWord(text);
  });
}

let workspaceEpoch = 0;
let jumpLockTarget = 0;
let jumpLockUntil = 0;
let engineRefreshTimer = null;
let engineRefreshTries = 0;
let engineRefreshInFlight = false;
let engineRefreshQuietUntil = 0;
let lastRowsSignature = "";
let currentDocumentUrl = "";
// 已确认/已审校行默认不允许被旧快照或 metaOnly 缓存降级；只有本机真的发出
// 一次写回后才放行，避免「确认后等一会又变编辑」和「Ctrl+S 无修改变编辑」。
const statusDowngradeAllowed = new Set();
const statusVerifyTimers = new Map();
const statusVerifyInFlight = new Set();
const STATUS_RANK = { untranslated: 0, draft: 0, edited: 1, rejected: 1, confirmed: 2, reviewer1: 3, reviewer2: 4 };
function statusRank(status) { return STATUS_RANK[normalizeStatus(status)] ?? 0; }
const statusAuthority = window.SerapiStatusAuthority.create({ now: () => Date.now() });

const confirmCoordinator = window.SerapiConfirmCoordinator.create({
  window,
  getSegments: () => segments,
  getState: () => state,
  getWorkspaceSource: () => workspaceSource,
  getDocumentGeneration: () => engineSync.getDocumentGeneration(),
  statusAuthority,
  statusRank,
  readLines: draftLinesFromDom,
  setTimeout,
  clearTimeout,
  onFailure: ({ seg, reason }) => {
    const message = reason === "text-changed"
      ? "确认后文本发生变化"
      : reason === "verification-failed" ? "确认结果读取失败" : "确认状态未收敛";
    // E280: when the row still has a local draft, a generic "retry" hint hides
    // the real recovery path. The draft survives in localStorage; point at it.
    let hasDraft = false;
    if (reason === "not-confirmed" && seg) {
      try { hasDraft = !!localStorage.getItem(draftKey(seg)); } catch (_) {}
    }
    $("#statusNote").textContent = hasDraft
      ? `第 ${seg.no} 段 · ${message} · 该段存在本地草稿`
      : `第 ${seg.no} 段 · ${message} · 当前内容已保留`;
    toast(hasDraft
      ? `${message}，该段存在本地草稿，请检查该段并恢复草稿或手动重试`
      : `${message}，请检查该段后手动重试`);
  },
});

function clearConfirmWatchdog(key) {
  confirmCoordinator.clear(key);
}

function armConfirmWatchdog(seg, expectedText, localSeq) {
  confirmCoordinator.arm(seg, expectedText, localSeq);
}

function rowsSignature(rows) {
  return (rows || []).map((row) => [
    row && row.rowNo,
    row && (row.rowId || row.key || ""),
    row && row.status || "",
    row && row.locked ? 1 : 0,
    String(row && row.src || "").length,
    String(row && row.tgt || "").length,
    Array.isArray(row && row.srcTags) ? row.srcTags.length : 0,
    Array.isArray(row && row.tgtTags) ? row.tgtTags.length : 0,
    Number(row && row.maxLen) || 0,
  ].join(":" )).join("|");
}

function scheduleEngineRefresh(delay = 700) { return engineSync.scheduleEngineRefresh(delay); }
async function refreshWorkspaceFromEngine(force = false, preloaded = null) { return engineSync.refreshWorkspaceFromEngine(force, preloaded); }
async function pollEngineForRealRows() { return engineSync.pollEngineForRealRows(); }
function beginDocumentSwitch(targetDocUrl, expectedTotal) { return engineSync.beginDocumentSwitch(targetDocUrl, expectedTotal); }
function endDocumentSwitch() { return engineSync.endDocumentSwitch(); }
async function refreshWorkspaceForDocumentSwitch(targetDocUrl, preloaded = null) { return engineSync.refreshWorkspaceForDocumentSwitch(targetDocUrl, preloaded); }

function resetHeaderPlaceholder() {
  const projectEl = document.querySelector(".crumb-project");
  const fileEl = document.querySelector(".crumb-file");
  const langEl = document.querySelector(".crumb .lang");
  const sep = document.querySelector(".crumb svg");
  if (projectEl) projectEl.textContent = "memoQ";
  if (fileEl) { fileEl.textContent = ""; fileEl.style.display = "none"; }
  if (langEl) { langEl.textContent = ""; langEl.style.display = "none"; }
  if (sep) sep.style.display = "none";
  refreshPageMeta();
}

function scheduleStatusSync(delay) { return segSelect.scheduleStatusSync(delay); }
function segmentRowId(seg) { return segSelect.segmentRowId(seg); }

// Read-only source probe for the confirm/status cache mismatch. It never
// writes to memoQ; the optional forced row-cache refresh is a read that can
// reveal whether the window cache was merely stale.
async function readStatusSources(rowNo) {
  const host = window.serapiHost;
  const seg = segments.find((item) => Number(item.no) === Number(rowNo));
  const rowId = segmentRowId(seg);
  if (!host || !host.invokeEngineApi || rowId === null) return null;
  const [metaReply, windowReply, listReply] = await Promise.all([
    host.invokeEngineApi("rowStatuses", [[rowId]]).catch(() => null),
    host.invokeEngineApi("windowRows", [Math.max(0, Number(rowNo) - 1), 1]).catch(() => null),
    host.invokeEngineApi("listRows", []).catch(() => null),
  ]);
  const metaRows = metaReply && metaReply.ok && metaReply.value && metaReply.value.rows;
  const windowRows = windowReply && windowReply.ok && windowReply.value && windowReply.value.rows;
  const listRows = listReply && listReply.ok && listReply.value && listReply.value.rows;
  const meta = (metaRows || []).find((row) => String(row && (row.rowId ?? row.id)) === String(rowId));
  const windowRow = (windowRows || []).find((row) => Number(row && row.rowNo) === Number(rowNo));
  const listRow = (listRows || []).find((row) => Number(row && row.rowNo) === Number(rowNo));
  return {
    at: Date.now(),
    rowNo: Number(rowNo),
    rowId,
    meta: meta && meta.status || "",
    window: windowRow && windowRow.status || "",
    list: listRow && listRow.status || "",
  };
}

async function statusProbe(rowNo) {
  const before = await readStatusSources(rowNo);
  const host = window.serapiHost;
  try {
    await host.invokeEngineApi("refreshRowCacheByRow", [Number(rowNo)]);
  } catch (_) {}
  await new Promise((resolve) => setTimeout(resolve, 120));
  const after = await readStatusSources(rowNo);
  return { rowNo: Number(rowNo), before, after };
}

function traceStatusSources(seg) {
  if (!PERF_ON || !seg || !seg.no) return;
  window.__statusTrace = window.__statusTrace || [];
  const rowNo = Number(seg.no);
  [0, 100, 300, 1000, 3000, 6000].forEach((delay) => {
    setTimeout(async () => {
      const sample = await readStatusSources(rowNo).catch(() => null);
      if (sample) {
        window.__statusTrace.push(sample);
        if (window.__statusTrace.length > 60) window.__statusTrace.splice(0, window.__statusTrace.length - 60);
      }
    }, delay);
  });
}
window.__statusProbe = statusProbe;
window.__statusTrace = [];

// 左栏状态必须以服务端 meta.status 为准。listRows 返回的是 Engine 行缓存，
// 写入回包/旧窗口都可能让它比服务器旧；缓存快照一应用就会把已确认行批量
// 降级成“已编辑”。这里只做一次 metaOnly 只读刷新，不碰正文和缓存窗。
let freshStatusAvailable = null;
async function canUseFreshStatuses(host) {
  if (freshStatusAvailable !== null) return freshStatusAvailable;
  try {
    const caps = await host.invokeEngineApi("capabilities", []);
    freshStatusAvailable = !!(caps && caps.ok && caps.value && caps.value.ok
      && caps.value.features && caps.value.features.rowStatuses);
  } catch (_) {
    freshStatusAvailable = false;
  }
  return freshStatusAvailable;
}

// 旧版编辑器没有 rowStatuses：保留原来的 listRows 状态同步。
async function legacySyncRowStatuses(host) {
  try {
    const listed = await host.invokeEngineApi("listRows", []);
    if (!listed || !listed.ok || !listed.value || !listed.value.ok
        || !Array.isArray(listed.value.rows)) return false;
    const byNo = new Map();
    for (const row of listed.value.rows) byNo.set(Number(row.rowNo), row.status);
    let changed = false;
    for (const seg of segments) {
      const status = byNo.get(Number(seg.no));
      if (!status || status === seg.status) continue;
      const key = String(seg.key);
      if (!statusDowngradeAllowed.has(key)
          && statusRank(seg.status) >= statusRank("confirmed")
          && statusRank(status) < statusRank(seg.status)) {
        scheduleStatusVerification(seg);
        continue;
      }
      if (!statusAuthority.canProject({ key, status, source: "listRows" })) continue;
      seg.status = status;
      noteFilterStatusChange(seg.no, status);
      changed = true;
    }
    if (changed) {
      renderSegmentList();
      const current = segments[state.current];
      if (current) {
        $("#targetState").textContent = targetStateText(current);
        $("#statusNote").textContent = `第 ${current.no} 段 · ${statusLabel(current.status)}`;
      }
    }
    return changed;
  } catch (_) {
    return false;
  }
}

function scheduleStatusVerification(seg) { return segSelect.scheduleStatusVerification(seg); }
function scheduleStatusForRowIds(rowIds) { return segSelect.scheduleStatusForRowIds(rowIds); }
function refreshVisibleStatuses(force) { return segSelect.refreshVisibleStatuses(force); }
function syncRowStatuses() { return segSelect.syncRowStatuses(); }
function scheduleLoadedStatusRefresh(delay) { return segSelect.scheduleLoadedStatusRefresh(delay); }

function host() { return window.serapiHost; }

function scheduleDetailSync(delay) { return segSelect.scheduleDetailSync(delay); }

let engineEventsController = null;

function getEngineEventsController() {
  if (engineEventsController) return engineEventsController;
  const factory = window.SerapiEngineEvents;
  if (!factory || typeof factory.create !== "function") return null;
  engineEventsController = factory.create({
    document,
    window,
    queueRemoteContentRows,
    handleEngineRoute,
    setConnectionState,
    isEngineAuthRequired,
    settleEngineReadyWaiters,
    getSegments: () => segments,
    getState: () => state,
    statusAuthority, statusRank,
    clearDraft,
    renderSegmentList,
    renderEditor,
    targetStateText,
    refreshVisibleStatuses,
    statusLabel,
    $,
    toast,
    refreshPageMeta,
    refreshTagProfile,
    scheduleStatusForRowIds,
    scheduleStatusSync,
    scheduleLoadedStatusRefresh,
    noteRowsUpdatedForFilter,
    scheduleDetailSync,
    scheduleEngineRefresh,
    renderConcordanceResults,
    concordanceState,
    handleTermEvent,
    applySegmentInfo,
    applyPreviewContext,
    handleRowActionResult,
    setFreshStatusAvailable: (value) => { freshStatusAvailable = value; },
    setEngineRefreshTries: (value) => { engineRefreshTries = value; },
    setFilterNativeFilterAvailable: (value) => { filterNativeFilterAvailable = value; },
    setFilterNativeStatusActive: (value) => { filterNativeStatusActive = value; },
    setFilterNativeStatusBusy: (value) => { filterNativeStatusBusy = value; },
    setFilterNativeStatusHits: (value) => { filterNativeStatusHits = value; },
    setFilterNativeFallbackNotified: (value) => { filterNativeFallbackNotified = value; },
    setFilterNativeLastError: (value) => { filterNativeLastError = value; },
  });
  return engineEventsController;
}

function initEngineEvents() {
  const controller = getEngineEventsController();
  if (controller) controller.init();
}

const rowSwitch = window.SerapiRowSwitchOrchestrator.create();

const segmentDetailContext = {
  get workspaceSource() { return workspaceSource; },
  get segments() { return segments; },
  get state() { return state; },
  get virtualPriorityUntil() { return virtualPriorityUntil; }, set virtualPriorityUntil(v) { virtualPriorityUntil = v; },
  get qaIssues() { return qaIssues; }, set qaIssues(v) { qaIssues = v; },
  get hits() { return hits; }, set hits(v) { hits = v; },
};

let segmentDetailController = null;

function getSegmentDetailController() {
  if (segmentDetailController) return segmentDetailController;
  const factory = window.SerapiSegmentDetail;
  if (!factory || typeof factory.create !== "function") return null;
  segmentDetailController = factory.create({
    document, window, RowCore: window.SerapiRowCore, TagCore,
    ctx: segmentDetailContext,
    rowSwitch,
    textProjection: tagRender,
    segmentDetailCache,
    segmentDetailInFlight,
    SEGMENT_DETAIL_CACHE_TTL_MS,
    PERF_ON,
    perfAdd,
    loadVirtualBlock,
    renderEditor,
    applyTermHighlights,
    scheduleAmbientWork,
    markDraftPending,
    renderSegmentList,
    loadHitsForSegment,
    loadContextForSegment,
    scheduleLiveQaLint,
    scheduleHitsPrefetch,
    nextVisibleSegmentFrom,
    targetStateText,
    applyLimitSnapshot,
    computeLimitSnapshot,
    toast,
    $,
    isComposing: () => editorInput.isComposing(),
  });
  return segmentDetailController;
}

async function loadSegmentDetail(index) {
  const controller = getSegmentDetailController();
  if (controller) return controller.load(index);
  return undefined;
}

function selectSegment(no, source) {
  if (hitsView) hitsView.cancelPendingJump();
  return segSelect.selectSegment(no, source);
}

/* ---- 全文过滤：状态分类 + 原文/译文条件 ----
 *
 * 策略（与 docs/FULL_DOCUMENT_OPS.md 一致）：
 *   1) 分类（全部/确认/R1/R2/拒绝）走 memoQ 原生 filterSet.status（全文 API）：
 *      POST /filter {filterSet:{status:[...]}, sorting:'none'} → rangesByRowIds
 *      的 0 基 rowId → 1 基真实段号，直接驱动全文命中列表。字段/枚举证据来自
 *      当前 memoQ 前端 bundle 的 getFilterSetFromUiState（见 bridge/filter_api.js）；
 *      待真机验证：返回行是否覆盖全部命中行、枚举是否完全一致。
 *   2) 原生 filter 不可用/明确失败时才回退全文状态扫描（rowStatuses metaOnly），
 *      回退必须在过滤栏标注，不能把扫描结果伪装成原生结果。
 *   3) 原文/译文本搜索与叠加条件复用一次整份文档扫描（scanRows entireRow），
 *      与状态命中取交集；结果缓存复用，输入 debounce 后只过滤一次；
 *   4) 命中段号保持真实文档段号，写回/确认仍按 rowId；不再在已加载块上做局部
 *      过滤冒充全文；
 *   5) 原生状态过滤激活期间 memoQ 视图是过滤后的，listRows.total 是命中数而不是
 *      文档总段数：暂停基于 listRows 的整文档刷新，绝不拿命中数覆盖骨架总数。
 */
const filterBar = document.querySelector("#filterBar");
const filterText = document.querySelector("#filterText");
const filterClear = document.querySelector("#filterClear");
const FILTER_STATUS_TTL_MS = 5000;
const FILTER_CORPUS_TTL_MS = 120000;
const FILTER_STATUS_CHUNK = 800;
const FILTER_SCAN_CHUNK = 300;
const FILTER_TEXT_DEBOUNCE_MS = 350;
// 原生状态过滤：POST 只返回 pending + req，结果靠只读 filterState 轮询。
const FILTER_NATIVE_STATUS_POLL_MS = 80;
const FILTER_NATIVE_STATUS_TIMEOUT_MS = 6000;
const FILTER_NATIVE_CLEAR_TIMEOUT_MS = 2500;
const filterRunState = window.SerapiFullFilter ? window.SerapiFullFilter.createRunState() : { seq: 0 };
let filterStatusIndex = { doc: "", at: 0, total: 0, byNo: new Map(), inFlight: null, inFlightKey: "", gen: 0 };
let filterTextCorpus = { doc: "", at: 0, total: 0, rows: [], byNo: new Map(), inFlight: null, inFlightKey: "", gen: 0 };
let filterBusy = false;
let filterSavedScrollTop = null;
let filterDebounceTimer = 0;
let filterRecomputeTimer = 0;
// 原生状态过滤状态机：
//   filterNativeStatusActive = memoQ 视图当前处于我们设置的原生过滤下；
//   filterNativeStatusBusy   = 正在请求/清除的计数（期间 memoQ 视图状态未知）；
//   filterNativeStatusHits   = 原生 filter 命中的全文段号（本地确认/拒绝只补这里）；
//   filterNativeFilterAvailable = capabilities.features.filter 缓存。
let filterNativeStatusActive = false;
let filterNativeStatusBusy = 0;
let filterNativeStatusHits = null;
let filterNativeFilterAvailable = null;
let filterNativeFallbackNotified = false;
let filterNativeLastError = "";
let filterNativeClearRetryAt = 0;

let filterNativeController = null;

function getFilterNativeController() {
  if (filterNativeController) return filterNativeController;
  const factory = window.SerapiFilterNative;
  if (!factory || typeof factory.create !== "function") return null;
  filterNativeController = factory.create({
    window,
    filterRunState,
    getNativeStatusBusy: () => filterNativeStatusBusy,
    setNativeStatusBusy: (value) => { filterNativeStatusBusy = value; },
    getNativeFilterAvailable: () => filterNativeFilterAvailable,
    setNativeFilterAvailable: (value) => { filterNativeFilterAvailable = value; },
    getNativeStatusActive: () => filterNativeStatusActive,
    setNativeStatusActive: (value) => { filterNativeStatusActive = value; },
    getNativeStatusHits: () => filterNativeStatusHits,
    setNativeStatusHits: (value) => { filterNativeStatusHits = value; },
    getNativeLastError: () => filterNativeLastError,
    setNativeLastError: (value) => { filterNativeLastError = value; },
    loadFullStatusIndex,
  });
  return filterNativeController;
}

function canUseNativeStatusFilter(host) {
  const controller = getFilterNativeController();
  return controller ? controller.canUse(host) : Promise.resolve(false);
}

function clearNativeStatusFilter() {
  const controller = getFilterNativeController();
  return controller ? controller.clear() : Promise.resolve(true);
}

function loadStatusFilterHits(categoryKey) {
  const controller = getFilterNativeController();
  return controller ? controller.loadHits(categoryKey) : Promise.resolve({ mode: "fallback-scan", statuses: [], reason: "native-filter-unavailable" });
}

// 统一判定入口：原生命中 / 回退扫描索引 / 文本语料 → 全文命中段号。
const filterRunContext = {
  get filterStatusIndex() { return filterStatusIndex; }, set filterStatusIndex(v) { filterStatusIndex = v; },
  get filterTextCorpus() { return filterTextCorpus; }, set filterTextCorpus(v) { filterTextCorpus = v; },
  get filterBusy() { return filterBusy; }, set filterBusy(v) { filterBusy = v; },
  get filterSavedScrollTop() { return filterSavedScrollTop; }, set filterSavedScrollTop(v) { filterSavedScrollTop = v; },
  get filterHits() { return filterHits; }, set filterHits(v) { filterHits = v; },
  get filterMeta() { return filterMeta; }, set filterMeta(v) { filterMeta = v; },
  get filterIsActive() { return filterIsActive; }, set filterIsActive(v) { filterIsActive = v; },
  get filterNativeStatusActive() { return filterNativeStatusActive; }, set filterNativeStatusActive(v) { filterNativeStatusActive = v; },
  get filterNativeStatusHits() { return filterNativeStatusHits; }, set filterNativeStatusHits(v) { filterNativeStatusHits = v; },
  get filterNativeFilterAvailable() { return filterNativeFilterAvailable; }, set filterNativeFilterAvailable(v) { filterNativeFilterAvailable = v; },
  get filterNativeLastError() { return filterNativeLastError; }, set filterNativeLastError(v) { filterNativeLastError = v; },
  get filterNativeFallbackNotified() { return filterNativeFallbackNotified; }, set filterNativeFallbackNotified(v) { filterNativeFallbackNotified = v; },
  get filterNativeClearRetryAt() { return filterNativeClearRetryAt; }, set filterNativeClearRetryAt(v) { filterNativeClearRetryAt = v; },
  get filterDebounceTimer() { return filterDebounceTimer; }, set filterDebounceTimer(v) { filterDebounceTimer = v; },
  get filterRecomputeTimer() { return filterRecomputeTimer; }, set filterRecomputeTimer(v) { filterRecomputeTimer = v; },
  get documentRowTotal() { return documentRowTotal; }, set documentRowTotal(v) { documentRowTotal = v; },
  get virtualRowsEnabled() { return virtualRowsEnabled; }, set virtualRowsEnabled(v) { virtualRowsEnabled = v; },
  get virtualTotal() { return virtualTotal; }, set virtualTotal(v) { virtualTotal = v; },
  get currentDocumentUrl() { return currentDocumentUrl; }, set currentDocumentUrl(v) { currentDocumentUrl = v; },
  get workspaceSource() { return workspaceSource; }, set workspaceSource(v) { workspaceSource = v; },
  get segments() { return segments; },
  get state() { return state; },
};

function evaluateDocumentFilter(options) { return filterGlue.evaluateDocumentFilter(options); }
function resetDocumentFilterCaches() { return filterGlue.resetDocumentFilterCaches(); }
function setFilterInfo(text, busy) { return filterGlue.setFilterInfo(text, busy); }
function setFilterBusy(busy, text) { return filterGlue.setFilterBusy(busy, text); }
function loadFullStatusIndex() { return filterGlue.loadFullStatusIndex(); }
function loadFullTextCorpus() { return filterGlue.loadFullTextCorpus(); }
function noteFilterStatusChange(no, status, authoritative) { return filterGlue.noteFilterStatusChange(no, status, authoritative); }
function patchFilterCorpusRow(seg) { return filterGlue.patchFilterCorpusRow(seg); }
function noteRowsUpdatedForFilter() { return filterGlue.noteRowsUpdatedForFilter(); }
function clearAppliedFilter(options) { return filterGlue.clearAppliedFilter(options); }
function adjacentVisibleSegment(delta) { return filterGlue.adjacentVisibleSegment(delta); }
function nextVisibleSegmentFrom(startIndex) { return filterGlue.nextVisibleSegmentFrom(startIndex); }
function runDocumentFilter(reason) { return filterGlue.runDocumentFilter(reason); }
function renderFilterSummary() { return filterGlue.renderFilterSummary(); }
function filterConditionRow(condition, index) { return filterGlue.filterConditionRow(condition, index); }
function renderFilterConditionEditor() { return filterGlue.renderFilterConditionEditor(); }
function renderFilterChips() { return filterGlue.renderFilterChips(); }
function applyFilterConditions() { return filterGlue.applyFilterConditions(); }
function openFilterPopover() { return filterGlue.openFilterPopover(); }
function closeFilterPopover() { return filterGlue.closeFilterPopover(); }
function scheduleDocumentFilterRun(delay, reason) { return filterGlue.scheduleDocumentFilterRun(delay, reason); }
function renderFilterButtons() { return filterGlue.renderFilterButtons(); }
function setStatusCategory(key) { return filterGlue.setStatusCategory(key); }
function clearFilterConditionsAndText() { return filterGlue.clearFilterConditionsAndText(); }
function resetDocumentFilterForDocumentChange() { return filterGlue.resetDocumentFilterForDocumentChange(); }
function toggleFilterBar() { return filterGlue.toggleFilterBar(); }

// Prefixes belong in the catalog too: concatenating a literal prefix with a
// translated tail produced mixed-language output ("写回失败：This segment is read-only…").
function i18nText(key, params, fallback) {
  const i18n = window.serapiI18n;
  const text = i18n && typeof i18n.t === "function" ? i18n.t(key, params) : "";
  return text || fallback || "";
}

// Sidecar failures reach the toast as a code; show the localized text (electron.error.<code>).
function toastError(input) {
  const i18n = window.serapiI18n;
  if (i18n && typeof i18n.error === "function") return i18n.error(input);
  return window.SerapiErrorCore.text(input, "unknown");
}

function toast(text) {
  const el = $("#toast"); el.textContent = text; el.classList.add("show");
  clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove("show"), 1800);
}

const targetSel = window.SerapiTargetSelection.create({
  document: window.document,
  $, $$, esc,
  state,
  getSegments: () => segments,
  perfOn: PERF_ON,
  perfAdd,
  uiConfig,
  targetEditorLines,
  normalizeTargetEditorRoot,
  syncTargetEditorLayout,
  getSavedRange: () => savedTargetRange,
  setSavedRange: (value) => { savedTargetRange = value; },
  statusAuthority,
  saveDraftSoon,
  renderEditor,
  autosaveNote,
  schedulePunctuationView,
  toast,
  tokensToRuns,
  runsFor,
  TagCore,
  domTagToken,
  hitTokenLabel,
  renderTagPill,
  mapHitTokensToSource,
  insertTextAtTarget,
  insertHtmlAtTarget,
  insertTokenFragmentAtTarget,
  insertTargetLineBreak,
});

const segList = window.SerapiSegmentList.create({
  document: window.document,
  $, esc,
  state,
  getSegments: () => segments,
  perfOn: PERF_ON,
  perfAdd,
  uiConfig,
  segRowEstimate: () => SEG_ROW_ESTIMATE,
  segWindowThreshold: SEG_WINDOW_THRESHOLD,
  segWindowOverscan: SEG_WINDOW_OVERSCAN,
  segRowHeights,
  statusClassOf,
  statusLabel,
  normalizeStatus,
  renderContext,
  applySnapshot,
  localEditState: window.SerapiLocalEditState,
  saveDraft,
  textProjection: tagRender,
  loadVirtualBlock,
  scheduleVirtualScroll,
  visibleSegments,
  renderEditor,
  selectSegment,
  loadSegmentDetail,
  loadHitsForSegment,
  getFilterMeta: () => filterMeta,
  getFilterBusy: () => filterBusy,
  getFilterIsActive: () => filterIsActive,
  getWorkspaceSource: () => workspaceSource,
  getHits: () => hits, setHits: (v) => { hits = v; },
  getHitsLoading: () => hitsLoading, setHitsLoading: (v) => { hitsLoading = v; },
  getHitsLoadingKey: () => hitsLoadingKey, setHitsLoadingKey: (v) => { hitsLoadingKey = v; },
  getVirtualRowsEnabled: () => virtualRowsEnabled,
  getSegWindowState: () => segWindowState, setSegWindowState: (v) => { segWindowState = v; },
  getVirtualTotal: () => virtualTotal,
  getSegListUserScrollAt: () => segListUserScrollAt, setSegListUserScrollAt: (v) => { segListUserScrollAt = v; },
  getSegProgrammaticScrollUntil: () => segProgrammaticScrollUntil, setSegProgrammaticScrollUntil: (v) => { segProgrammaticScrollUntil = v; },
  getVirtualPriorityUntil: () => virtualPriorityUntil, setVirtualPriorityUntil: (v) => { virtualPriorityUntil = v; },
  getDocumentRowTotal: () => documentRowTotal, setDocumentRowTotal: (v) => { documentRowTotal = v; },
});
const engineSync = window.SerapiEngineSync.create({
  document: window.document,
  window,
  $,
  state,
  textProjection: tagRender,
  PERF_ON,
  perfAdd,
  editorInput,
  statusAuthority,
  rowSwitch,
  similarSeen,
  statusDowngradeAllowed,
  statusVerifyTimers,
  hitsCache,
  hitsManager,
  writeDivergedNotified,
  remoteContentRows,
  remoteConflictNotified,
  REMOTE_CONTENT_FIELDS,
  virtualLoadedBlocks,
  virtualLoadingBlocks,
  virtualBlockPromises,
  virtualBlockLoadedAt,
  virtualBlockStale,
  VIRTUAL_BLOCK_SIZE,
  VIRTUAL_BLOCK_TTL_MS,
  isConfirmedStatusValue,
  scheduleRemoteHitsInvalidation,
  markVirtualBlockStaleForRowNo,
  segRowHeight,
  renderSegmentList,
  resetSegmentListForDocumentChange: segList.resetSegmentListForDocumentChange,
  mergeVirtualRows,
  makeVirtualPlaceholder,
  patchSegmentListRow,
  renderEditor,
  restoreRememberedRow: restoreRememberedRowForDocument,
  hasPendingRememberedRowRestore: hasPendingRememberedRowRestoreForDocument,
  loadSegmentDetail,
  saveDraftNow,
  saveDraft,
  applySnapshot,
  updateDataSource,
  scheduleAmbientWork,
  refreshVisibleStatuses,
  rememberWorkspaceRows,
  ensureVirtualScaffold,
  enableVirtualRows,
  rowsSignature,
  resetDocumentFilterForDocumentChange,
  scheduleSimilarRefresh,
  clearNativeStatusFilter,
  i18nText,
  toast,
  normalizeStatus,
  noteFilterStatusChange,
  scheduleSegmentListRender,
  scheduleDetailSync,
  scheduleLiveQaLint,
  targetStateText,
  refreshHitsAfterAction,
  refreshNativeProgress,
  resetNativeProgressForDocumentChange,
  refreshPageMeta,
  statusLabel,
  getSegments: () => segments,
  getCurrentDocumentUrl: () => currentDocumentUrl,
  setCurrentDocumentUrl: (v) => { currentDocumentUrl = v; },
  getDocumentRowTotal: () => documentRowTotal,
  setDocumentRowTotal: (v) => { documentRowTotal = v; },
  getEngineDataPollTimer: () => engineDataPollTimer,
  setEngineDataPollTimer: (v) => { engineDataPollTimer = v; },
  getEngineRefreshInFlight: () => engineRefreshInFlight,
  setEngineRefreshInFlight: (v) => { engineRefreshInFlight = v; },
  getEngineRefreshQuietUntil: () => engineRefreshQuietUntil,
  setEngineRefreshQuietUntil: (v) => { engineRefreshQuietUntil = v; },
  getEngineRefreshTimer: () => engineRefreshTimer,
  setEngineRefreshTimer: (v) => { engineRefreshTimer = v; },
  getEngineRefreshTries: () => engineRefreshTries,
  setEngineRefreshTries: (v) => { engineRefreshTries = v; },
  getFilterIsActive: () => filterIsActive,
  getFilterNativeClearRetryAt: () => filterNativeClearRetryAt,
  setFilterNativeClearRetryAt: (v) => { filterNativeClearRetryAt = v; },
  getFilterNativeStatusActive: () => filterNativeStatusActive,
  getFilterNativeStatusBusy: () => filterNativeStatusBusy,
  getHits: () => hits,
  setHits: (v) => { hits = v; },
  getHitsError: () => hitsError,
  setHitsError: (v) => { hitsError = v; },
  getHitsLoading: () => hitsLoading,
  setHitsLoading: (v) => { hitsLoading = v; },
  getHitsLoadingKey: () => hitsLoadingKey,
  setHitsLoadingKey: (v) => { hitsLoadingKey = v; },
  getJumpBusy: () => jumpBusy,
  getJumpLockTarget: () => jumpLockTarget,
  setJumpLockTarget: (v) => { jumpLockTarget = v; },
  getJumpLockUntil: () => jumpLockUntil,
  setJumpLockUntil: (v) => { jumpLockUntil = v; },
  getLastRowsSignature: () => lastRowsSignature,
  setLastRowsSignature: (v) => { lastRowsSignature = v; },
  getPreviewContextDoc: () => previewContextDoc,
  setPreviewContextDoc: (v) => { previewContextDoc = v; },
  getPreviewRows: () => previewRows,
  setPreviewRows: (v) => { previewRows = v; },
  getRemoteContentTimer: () => remoteContentTimer,
  setRemoteContentTimer: (v) => { remoteContentTimer = v; },
  getSegWindowState: () => segWindowState,
  getSimilarCandidates: () => similarCandidates,
  setSimilarCandidates: (v) => { similarCandidates = v; },
  getSimilarDetailOpen: () => similarDetailOpen,
  setSimilarDetailOpen: (v) => { similarDetailOpen = v; },
  getSimilarFullCorpus: () => similarFullCorpus,
  setSimilarFullCorpus: (v) => { similarFullCorpus = v; },
  getVirtualDocumentUrl: () => virtualDocumentUrl,
  setVirtualDocumentUrl: (v) => { virtualDocumentUrl = v; },
  getVirtualPriorityUntil: () => virtualPriorityUntil,
  getVirtualRowsEnabled: () => virtualRowsEnabled,
  setVirtualRowsEnabled: (v) => { virtualRowsEnabled = v; },
  getVirtualScrollTimer: () => virtualScrollTimer,
  setVirtualScrollTimer: (v) => { virtualScrollTimer = v; },
  getVirtualTotal: () => virtualTotal,
  setVirtualTotal: (v) => { virtualTotal = v; },
  getWorkspaceEpoch: () => workspaceEpoch,
  getWorkspaceSource: () => workspaceSource,
});
const segSelect = window.SerapiSegmentSelect.create({
  window,
  document,
  storage: localStorage,
  $,
  state,
  PERF_ON,
  perfAdd,
  statusAuthority,
  statusVerifyTimers,
  statusVerifyInFlight,
  statusDowngradeAllowed,
  statusRank,
  noteFilterStatusChange,
  renderSegmentList,
  targetStateText,
  statusLabel,
  canUseFreshStatuses,
  legacySyncRowStatuses,
  editorInput,
  saveDraftNow,
  rowSwitch,
  clearQaFocusHighlight,
  resetHitsRenderSignature,
  focusTargetLine,
  loadHitsForSegment,
  renderEditor,
  renderQA,
  scheduleLiveQaLint,
  scheduleAmbientWork,
  scheduleSegmentListRender,
  scrollSegmentListTo,
  updateSegReturn,
  ensureSegmentVisible,
  loadSegmentDetail,
  loadContextForSegment,
  scheduleSimilarRefresh,
  clearPaneSelections,
  getSegments: () => segments,
  getSegLoadMoreInFlight: () => segList.getLoadMoreInFlight(),
  getDetailSyncInFlight: () => detailSyncInFlight,
  setDetailSyncInFlight: (v) => { detailSyncInFlight = v; },
  getDetailSyncTimer: () => detailSyncTimer,
  setDetailSyncTimer: (v) => { detailSyncTimer = v; },
  getFilterIsActive: () => filterIsActive,
  getFilterHits: () => filterHits,
  getDocumentRowTotal: () => documentRowTotal,
  getCurrentDocumentUrl: () => currentDocumentUrl,
  loadVirtualBlock,
  preloadRememberedBlock: (rowNo, savedKey) => engineSync.preloadRememberedBlock(rowNo, savedKey),
  getFreshStatusAvailable: () => freshStatusAvailable,
  setFreshStatusAvailable: (v) => { freshStatusAvailable = v; },
  getHits: () => hits,
  setHits: (v) => { hits = v; },
  getHitsAutoRefreshTimer: () => hitsAutoRefreshTimer,
  setHitsAutoRefreshTimer: (v) => { hitsAutoRefreshTimer = v; },
  getHitsLoading: () => hitsLoading,
  setHitsLoading: (v) => { hitsLoading = v; },
  getHitsLoadingKey: () => hitsLoadingKey,
  setHitsLoadingKey: (v) => { hitsLoadingKey = v; },
  getJumpBusy: () => jumpBusy,
  getJumpLockTarget: () => jumpLockTarget,
  setJumpLockTarget: (v) => { jumpLockTarget = v; },
  getJumpLockUntil: () => jumpLockUntil,
  setJumpLockUntil: (v) => { jumpLockUntil = v; },
  getQaFocus: () => qaFocus,
  setQaFocus: (v) => { qaFocus = v; },
  getQaIssues: () => qaIssues,
  setQaIssues: (v) => { qaIssues = v; },
  getSimilarDetailOpen: () => similarDetailOpen,
  setSimilarDetailOpen: (v) => { similarDetailOpen = v; },
  getStatusRefreshSeq: () => statusRefreshSeq,
  setStatusRefreshSeq: (v) => { statusRefreshSeq = v; },
  getStatusSyncInFlight: () => statusSyncInFlight,
  setStatusSyncInFlight: (v) => { statusSyncInFlight = v; },
  getStatusSyncTimer: () => statusSyncTimer,
  setStatusSyncTimer: (v) => { statusSyncTimer = v; },
  getWorkspaceSource: () => workspaceSource,
  isDocumentSwitching: () => engineSync.isDocumentSwitching(),
  getDocumentGeneration: () => engineSync.getDocumentGeneration(),
});
const tagProfileUi = window.SerapiTagProfileUi.create({
  window: window,
  document: window.document,
  state,
  esc,
  appConfirm,
  host,
  loadSegmentDetail,
  refreshTagRuleProjection,
  renderContext,
  renderEditor,
  renderHits,
  renderSegmentList,
});
const editorRender = window.SerapiEditorRender.create({
  document: window.document,
  $,
  $$,
  state,
  PERF_ON,
  perfAdd,
  editorInput,
  esc,
  tagWritePlan,
  f3PairInfoFromRuns,
  runsFor,
  sourceTokensFromRuns,
  renderRuns,
  applyLimitSnapshot,
  applyQaFocus,
  caretTextOffset,
  computeLimitSnapshot,
  focusTargetLine,
  focusTargetLineAtX,
  isProjectNewlineToken,
  markTargetLine,
  placeCaretInTarget,
  renderSegmentInfoExtras,
  scheduleTermHighlights,
  targetElementOf,
  targetStateText,
  updateSplitHandle,
  statusLabel,
  getSegments: () => segments,
  getQaFocus: () => qaFocus,
  getDocumentRowTotal: () => documentRowTotal,
});
const writeBack = window.SerapiWriteBack.create({
  document: window.document,
  $,
  state,
  i18nText,
  toast,
  toastError,
  isProjectNewlineToken,
  renderEditor,
  selectSegment,
  sourceTokensFromRuns,
  clearDraft,
  autosaveNote,
  buildTargetTokensFromDom,
  cleanTargetLines: () => window.SerapiEditorDom.cleanLines(),
  tokensToRuns,
  normalizeStatus,
  patchSegmentListRow,
  refreshHitsAfterAction,
  refreshNativeProgress,
  noteFilterStatusChange,
  patchFilterCorpusRow,
  nextVisibleSegmentFrom,
  adjacentVisibleSegment,
  refreshVisibleStatuses,
  scheduleStatusSync,
  armConfirmWatchdog,
  clearConfirmWatchdog,
  traceStatusSources,
  canUseFreshStatuses,
  statusAuthority,
  tagWritePlan,
  getEngineRefreshQuietUntil: () => engineRefreshQuietUntil,
  setEngineRefreshQuietUntil: (v) => { engineRefreshQuietUntil = v; },
  getWorkspaceSource: () => workspaceSource,
  getSegmentDetailCache: () => segmentDetailCache,
  getStatusDowngradeAllowed: () => statusDowngradeAllowed,
  getSegments: () => segments,
  getDocumentGeneration: () => engineSync.getDocumentGeneration(),
});
const filterGlue = window.SerapiFilterGlue.create({
  document: window.document,
  $,
  $$,
  state,
  esc,
  i18nText,
  toast,
  statusAuthority,
  renderSegmentList,
  renderEditor,
  renderHits,
  selectSegment,
  revealSegmentInList,
  enableVirtualRows,
  VIRTUAL_BLOCK_SIZE,
  FILTER_STATUS_TTL_MS,
  FILTER_CORPUS_TTL_MS,
  FILTER_STATUS_CHUNK,
  FILTER_SCAN_CHUNK,
  FILTER_TEXT_DEBOUNCE_MS,
  clearNativeStatusFilter,
  canUseNativeStatusFilter,
  loadStatusFilterHits,
  selectFilterIsActive,
  selectFilterMeta,
  selectFilterHits,
  filterBar,
  filterText,
  filterClear,
  filterRunState,
  filterRunContext,
  openAssetsPanel,
  openConnectionSheet,
  openSettings,
  openTagRules,
  runUpdateCheck,
  openFindReplace,
  lookupCurrentWord,
  saveUiConfig,
  getUiConfig: () => uiConfig,
  getDocumentRowTotal: () => documentRowTotal,
  getSegments: () => segments,
  getFilterBusyState: () => filterBusy,
  setFilterBusyState: (v) => { filterBusy = v; },
  getFilterDebounceTimer: () => filterDebounceTimer,
  setFilterDebounceTimer: (v) => { filterDebounceTimer = v; },
  getFilterRecomputeTimer: () => filterRecomputeTimer,
  setFilterSavedScrollTop: (v) => { filterSavedScrollTop = v; },
  setFilterNativeStatusActive: (v) => { filterNativeStatusActive = v; },
  setFilterNativeStatusBusy: (v) => { filterNativeStatusBusy = v; },
  setFilterNativeStatusHits: (v) => { filterNativeStatusHits = v; },
  setFilterNativeFallbackNotified: (v) => { filterNativeFallbackNotified = v; },
  setFilterNativeLastError: (v) => { filterNativeLastError = v; },
  setFilterNativeClearRetryAt: (v) => { filterNativeClearRetryAt = v; },
});
const panels = window.SerapiWorkspacePanels.create({
  $,
  SEG_ROW_ESTIMATE,
  adjacentVisibleSegment,
  applyWorkspaceCardVisibility,
  clearDraft,
  clearTmReturn,
  esc,
  focusTargetLine,
  getHomeConfig,
  insertHit,
  commitPendingTarget: (seg) => editorInput.commit(seg),
  isComposing: () => editorInput.isComposing(),
  markTargetLine,
  nextTermReq,
  openTermEdit,
  refreshWorkspaceFromEngine,
  renderEditor,
  renderSegmentList,
  renderSettingsState,
  resetDocumentFilterForDocumentChange,
  resetHeaderPlaceholder,
  revealCodeRow,
  rowSwitch,
  runsFor,
  saveDraftNow,
  saveDraftSoon,
  savedTargetRange,
  schedulePunctuationView,
  segRowHeights,
  segmentDetailCache,
  segmentDetailInFlight,
  selectHit,
  selectHits,
  selectSegment,
  setConnectionState,
  setSegments,
  state,
  syncTargetEditorGeometry,
  syncTargetEditorLayout,
  targetEditorLines,
  targetElementOf,
  termDeletePending,
  toast,
  uiConfig,
  virtualBlockLoadedAt,
  virtualBlockStale,
  virtualLoadedBlocks,
  virtualLoadingBlocks,
  setUiConfigState: (v) => { uiConfig = v; },
  setSegRowEstimateState: (v) => { SEG_ROW_ESTIMATE = v; },
  setTermDeletePendingState: (v) => { termDeletePending = v; },
  setSavedTargetRangeState: (v) => { savedTargetRange = v; },
  setDocumentRowTotal: (v) => { documentRowTotal = v; },
  setVirtualRowsEnabled: (v) => { virtualRowsEnabled = v; },
  setVirtualTotal: (v) => { virtualTotal = v; },
  setVirtualDocumentUrl: (v) => { virtualDocumentUrl = v; },
  setCurrentDocumentUrl: (v) => { currentDocumentUrl = v; },
  setLastRowsSignature: (v) => { lastRowsSignature = v; },
  setWorkspaceSource: (v) => { workspaceSource = v; },
});
const bootGlue = window.SerapiBootGlue.create({
  document: window.document,
  $,
  $$,
  PERF_ON,
  perfAdd,
  state,
  esc,
  host,
  i18nText,
  toast,
  toastError,
  tagProfileUi,
  tbDetailPrefs,
  appConfirm,
  applyInfoCollapsed,
  applyUiConfig,
  clearAllTargetText,
  closeQaSettings,
  copySourceToTarget,
  currentProjectProfile,
  isComposing: () => editorInput.isComposing(),
  fillProjectQaForm,
  infoSectionCollapsed,
  initDictionarySelection,
  initEditorActions,
  initEngineEvents,
  initFontSettings,
  initHitMenu,
  initOverlays,
  initPunctuationUI,
  initQaSettings,
  initSegmentScrollLoader,
  initSplitter,
  insertHit,
  insertNextTag,
  insertTargetLineBreak,
  limitNumber,
  loadBuildInfo,
  loadSegmentDetail,
  loadWorkspaceSnapshot,
  openAssetCapture,
  openConcordance,
  openFindReplace,
  openJumpDialog,
  openQaSettings,
  openTermEditor,
  pollEngineForRealRows,
  quickAddTerm,
  refreshPageMeta,
  refreshTagProfile,
  refreshWorkspaceFromEngine,
  rejectCurrentSegment,
  renderContext,
  renderEditor,
  preloadRememberedRowForBoot: () => segSelect.preloadRememberedRowForBoot(),
  restoreRememberedRow: restoreRememberedRowForDocument,
  renderHitDetail,
  renderHits,
  renderQA,
  renderSegmentList,
  renderSimilar,
  resetHeaderPlaceholder,
  restoreTmReturn,
  saveCurrentSegment,
  scheduleEngineRefresh,
  schedulePunctuationView,
  scheduleStatusSync,
  selectAllTargetText,
  selectHits,
  selectionCoversAllTargets,
  setConnectionState,
  syncTargetEditorLayout,
  targetElementOf,
  toggleFilterBar,
  toggleInfoSection,
  updateDataSource,
  visibleHits,
  getWorkspaceSource: () => workspaceSource,
  getCurrentDocumentUrl: () => currentDocumentUrl,
  getVirtualDocumentUrl: () => virtualDocumentUrl,
  clearSegmentMemory: clearSegmentMemoryForDocument,
  getUiConfig: () => uiConfig,
  getSimilarFullCorpus: () => similarFullCorpus,
  setSimilarFullCorpus: (v) => { similarFullCorpus = v; },
  getSimilarScanInFlight: () => similarScanInFlight,
  setSimilarScanInFlight: (v) => { similarScanInFlight = v; },
});







let statusSyncTimer = null;
// State formerly owned by app.js before the segment-select/status-sync split.
// These lexical bindings are consumed by the get/set accessors above; without
// them status/detail reconciliation throws before its first timer callback.
let statusSyncInFlight = false;
let statusRefreshSeq = 0;
let detailSyncTimer = null;
let detailSyncInFlight = false;


function initSplitter() { return panels.initSplitter(); }
function applySplit(value) { return panels.applySplit(value); }
function updateSplitHandle() { return panels.updateSplitHandle(); }
function applyUiConfig(config) { return panels.applyUiConfig(config); }
function appConfirm(options) { return panels.appConfirm(options); }
function finishConfirm(value) { return panels.finishConfirm(value); }
function rememberWorkspaceRows(docUrl, rows, total) { return panels.rememberWorkspaceRows(docUrl, rows, total); }
function cachedWorkspaceRows(docUrl) { return panels.cachedWorkspaceRows(docUrl); }
function settleEngineReadyWaiters() { return panels.settleEngineReadyWaiters(); }
function waitForEngineReady(seq, timeoutMs) { return panels.waitForEngineReady(seq, timeoutMs); }
function openTaskPicker() { return panels.openTaskPicker(); }
function closeTaskPicker() { return panels.closeTaskPicker(); }
function renderTaskPicker() { return panels.renderTaskPicker(); }
function rememberTaskProject(guid) { return panels.rememberTaskProject(guid); }
function lastTaskProjectKey() { return panels.lastTaskProjectKey(); }
function taskStatusLabel(status) { return panels.taskStatusLabel(status); }
function clearWorkspaceForUnavailableDocument(message) { return panels.clearWorkspaceForUnavailableDocument(message); }
function openTaskDocument(index) { return panels.openTaskDocument(index); }
function openNativeTaskList() { return panels.openNativeTaskList(); }
function performSwitchDocument(mode) { return panels.performSwitchDocument(mode); }
function closeSwitchDocDialog() { return panels.closeSwitchDocDialog(); }
function requestSwitchDocument() { return panels.requestSwitchDocument(); }
function rememberSwitchDocChoice(choice) { return panels.rememberSwitchDocChoice(choice); }
function initHitMenu() { return panels.initHitMenu(); }
function openHitMenu(hit, x, y) { return panels.openHitMenu(hit, x, y); }
function closeHitMenu() { return panels.closeHitMenu(); }
function caretTextNodes(el) { return panels.caretTextNodes(el); }
function caretTextOffset(el) { return panels.caretTextOffset(el); }
function placeCaretInTarget(el, offset) { return panels.placeCaretInTarget(el, offset); }
function caretVisualLineInfo(target) { return panels.caretVisualLineInfo(target); }
function caretViewportX() { return panels.caretViewportX(); }
function targetVisualLineRect(target, lastLine) { return panels.targetVisualLineRect(target, lastLine); }
function focusTargetLineAtX(lineIndex, x, atLastLine) { return panels.focusTargetLineAtX(lineIndex, x, atLastLine); }
function moveTargetCaret(delta, x) { return panels.moveTargetCaret(delta, x); }
function mergeTargetLineIntoPrevious(target) { return panels.mergeTargetLineIntoPrevious(target); }
function restoreTargetUndo() { return panels.restoreTargetUndo(); }
function deleteTargetRangePreservingLines(range) { return panels.deleteTargetRangePreservingLines(range); }
function hasTargetUndo() { return panels.hasTargetUndo(); }
function engineAutoCloseEnabled() { return bootGlue.engineAutoCloseEnabled(); }
function applyEngineAutoClose(enabled) { return bootGlue.applyEngineAutoClose(enabled); }
function quickTermProjectKey() { return bootGlue.quickTermProjectKey(); }
function readQuickTermMap() { return bootGlue.readQuickTermMap(); }
function readQuickTermMemory() { return bootGlue.readQuickTermMemory(); }
function rememberQuickTerm(tbGuid, tbName) { return bootGlue.rememberQuickTerm(tbGuid, tbName); }
function clearQuickTermMemory() { return bootGlue.clearQuickTermMemory(); }
function setUpdateState(text) { return bootGlue.setUpdateState(text); }
function initUpdateProgress() { return bootGlue.initUpdateProgress(); }
function getLastUpdateInfo() { return bootGlue.getLastUpdateInfo(); }
function runUpdateCheck(manual) { return bootGlue.runUpdateCheck(manual); }
function maybeAutoUpdateCheck() { return bootGlue.maybeAutoUpdateCheck(); }
function applyWindowBackgroundConfig(config, persist) { return bootGlue.applyWindowBackgroundConfig(config, persist); }
function readWindowBackgroundConfigFromControls() { return bootGlue.readWindowBackgroundConfigFromControls(); }
function applyWindowBackground(dataUrl, persist) { return bootGlue.applyWindowBackground(dataUrl, persist); }
function restoreWindowBackground() { return bootGlue.restoreWindowBackground(); }
function fillSettingsWordLimits(settings) { return bootGlue.fillSettingsWordLimits(settings); }
function bindSettingsWordLimits() { return bootGlue.bindSettingsWordLimits(); }
function bindLimitPopover() { return bootGlue.bindLimitPopover(); }
function renderSettingsState() { return bootGlue.renderSettingsState(); }
function saveUiConfig(patch) { return bootGlue.saveUiConfig(patch); }
function initTour() { return bootGlue.initTour(); }
function maybeShowTour() { return bootGlue.maybeShowTour(); }
function initSettings() { return bootGlue.initSettings(); }
function openSettings(highlightId) { return bootGlue.openSettings(highlightId); }
function showSettingsSection(name) { return bootGlue.showSettingsSection(name); }
function clearSettingHighlight() { return bootGlue.clearSettingHighlight(); }
function showConnectError(text) { return bootGlue.showConnectError(text); }
function initHome(config) { return bootGlue.initHome(config); }
function initHomeBindings() { return bootGlue.initHomeBindings(); }
function initWelcome(forceShow) { return bootGlue.initWelcome(forceShow); }
function maybeRestoreSession(config) { return bootGlue.maybeRestoreSession(config); }
function enterWorkspaceView() { return bootGlue.enterWorkspaceView(); }
function showHomeView() { return bootGlue.showHomeView(); }
function openConnectionSheet() { return bootGlue.openConnectionSheet(); }
function setHomeConfig(config) { return bootGlue.setHomeConfig(config); }
function getHomeConfig() { return bootGlue.getHomeConfig(); }
function isEngineAuthRequired() { return bootGlue.isEngineAuthRequired(); }
function handleEngineRoute(data) { return bootGlue.handleEngineRoute(data); }
function handleEngineNavFailed(message) { return bootGlue.handleEngineNavFailed(message); }
function handleEngineDocumentOpened() { return bootGlue.handleEngineDocumentOpened(); }
function getEditorActionController() { return bootGlue.getEditorActionController(); }
function initSimilarOverlay() { return bootGlue.initSimilarOverlay(); }
function scanFullDocumentForSimilar() { return bootGlue.scanFullDocumentForSimilar(); }
function initSimilarScan() { return bootGlue.initSimilarScan(); }
function restoreRememberedRowForDocument(options) { return segSelect.restoreRememberedRow(options); }
function hasPendingRememberedRowRestoreForDocument() { return segSelect.hasPendingRestore(); }
function clearSegmentMemoryForDocument() { return segSelect.clearRememberedRows(); }
function bootWorkspace() { return bootGlue.bootWorkspace(); }
document.querySelector("#tmReturn")?.addEventListener("click", restoreTmReturn);
initHitMenu();
bootWorkspace();
