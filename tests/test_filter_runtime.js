// 2.0.5 全文过滤运行时契约（离线）：用最小 DOM/host stub 真实启动 workspace，
// 验证“点击分类 → 原生 filterSet.status 全文过滤（filterReq + filterState 轮询）
// → rangesByRowIds rowId 换算成真实段号驱动列表”“原文/译文全文过滤”
// “旧分类请求丢弃”“原生失败回退扫描并明确标注”“清除恢复骨架”
// 不是只写在静态断言里。
//
// 这不是浏览器/Electron 冒烟：真实 memoQ 返回行、状态枚举、10k 性能仍以
// docs/SMOKE.md E104/E105 为准（待真机验证）。
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');
const WORKSPACE = path.join(ROOT, 'electron', 'workspace');

function makeClassList() {
  const set = new Set();
  return {
    add(...names) { names.forEach((name) => set.add(name)); },
    remove(...names) { names.forEach((name) => set.delete(name)); },
    toggle(name, force) {
      const on = force === undefined ? !set.has(name) : !!force;
      if (on) set.add(name); else set.delete(name);
      return on;
    },
    contains(name) { return set.has(name); },
    replace(a, b) { if (set.has(a)) { set.delete(a); set.add(b); } },
    get value() { return [...set].join(' '); },
  };
}

function makeStyle() {
  const props = new Map();
  return {
    setProperty(name, value) { props.set(String(name), String(value)); },
    getPropertyValue(name) { return props.get(String(name)) || ''; },
    removeProperty(name) { props.delete(String(name)); },
  };
}

function makeRange() {
  return {
    startContainer: null, endContainer: null, startOffset: 0, endOffset: 0,
    setStart() {}, setEnd() {}, collapse() {}, selectNodeContents() {}, setStartAfter() {},
    cloneRange() { return makeRange(); },
    getBoundingClientRect() { return { top: 0, left: 0, right: 10, bottom: 10, width: 10, height: 10 }; },
    getClientRects() { return []; },
    toString() { return ''; },
  };
}

function makeEl(tag, id) {
  const el = {
    tagName: String(tag || 'div').toUpperCase(),
    id: id || '',
    children: [],
    childNodes: [],
    parentElement: null,
    parentNode: null,
    firstChild: null,
    nextSibling: null,
    ownerDocument: null,
    isConnected: true,
    dataset: {},
    style: makeStyle(),
    classList: makeClassList(),
    hidden: false,
    textContent: '',
    innerHTML: '',
    value: '',
    checked: false,
    disabled: false,
    title: '',
    contentEditable: 'false',
    clientWidth: 1000,
    clientHeight: 600,
    scrollWidth: 1000,
    scrollHeight: 1000,
    scrollTop: 0,
    offsetWidth: 1000,
    offsetHeight: 600,
    attributes: {},
    _listeners: {},
    addEventListener(type, handler) {
      (this._listeners[type] = this._listeners[type] || []).push(handler);
    },
    removeEventListener() {},
    dispatchEvent() { return true; },
    fire(type, event) { for (const fn of this._listeners[type] || []) fn(event || { target: this }); },
    setAttribute(name, value) { this.attributes[name] = String(value); if (name === 'hidden') this.hidden = true; },
    getAttribute(name) { return Object.prototype.hasOwnProperty.call(this.attributes, name) ? this.attributes[name] : null; },
    removeAttribute(name) { delete this.attributes[name]; },
    hasAttribute(name) { return Object.prototype.hasOwnProperty.call(this.attributes, name); },
    // E282: hits-view renders non-empty rows through holder.firstElementChild,
    // prepend() and nextElementSibling. Provide the minimal element semantics
    // so the full-app harness can prove the hits pane really paints rows.
    get firstElementChild() {
      if (!this.children.length && this.innerHTML) {
        const child = makeEl('div');
        child.parentElement = this;
        child.parentNode = this;
        this.children.push(child);
      }
      return this.children[0] || null;
    },
    nextElementSibling: null,
    prepend(child) {
      if (!child) return child;
      child.parentElement = this;
      child.parentNode = this;
      this.children.unshift(child);
      return child;
    },
    after(child) {
      if (!child) return child;
      child.parentElement = this.parentElement || null;
      child.parentNode = child.parentElement;
      if (this.parentElement && Array.isArray(this.parentElement.children)) {
        this.parentElement.children.push(child);
      }
      return child;
    },
    querySelector() { return null; },
    querySelectorAll() { return []; },
    closest() { return null; },
    matches() { return false; },
    appendChild(child) { this.children.push(child); return child; },
    removeChild() {},
    insertBefore(child) { this.children.push(child); return child; },
    replaceChildren() {},
    insertAdjacentHTML() {},
    cloneNode() { return makeEl(this.tagName, this.id); },
    remove() {},
    focus() {},
    blur() {},
    select() {},
    click() {},
    setSelectionRange() {},
    scrollIntoView() {},
    getBoundingClientRect() { return { top: 0, left: 0, right: 600, bottom: 20, width: 600, height: 20 }; },
    getClientRects() { return []; },
    contains() { return false; },
    execCommand() { return true; },
  };
  return el;
}

function makeFilterButton(key, label) {
  const el = makeEl('button', `filter-${key}`);
  el.dataset.filter = key;
  el.textContent = label;
  el.className = 'filter';
  return el;
}

function buildContext() {
  const els = new Map();
  const filterButtons = [
    makeFilterButton('all', '全部'),
    makeFilterButton('confirmed', '确认'),
    makeFilterButton('r1', 'R1'),
    makeFilterButton('r2', 'R2'),
    makeFilterButton('rejected', '拒绝'),
  ];
  filterButtons[0].classList.add('active');
  const hitFilterButtons = ['all', 'TM', 'TB', 'AR'].map((type) => {
    const button = makeEl('button', `hit-filter-${type}`);
    button.dataset.type = type;
    if (type === 'all') button.classList.add('active');
    return button;
  });
  const body = makeEl('body', 'body');
  const documentElement = makeEl('html', 'html');
  const document = {
    body,
    documentElement,
    activeElement: makeEl('div', 'active'),
    cookie: '',
    title: '',
    _els: els,
    _filterButtons: filterButtons,
    _listeners: {},
    querySelector(selector) {
      const key = String(selector);
      if (!els.has(key)) els.set(key, makeEl('div', `q-${key}`));
      return els.get(key);
    },
    querySelectorAll(selector) {
      if (String(selector) === '#filters .filter') return filterButtons.slice();
      if (String(selector) === '#hitFilters .mini-filter') return hitFilterButtons.slice();
      return [];
    },
    getElementById(id) {
      const key = `#${id}`;
      if (!els.has(key)) els.set(key, makeEl('div', String(id)));
      return els.get(key);
    },
    createElement(tag) { return makeEl(tag); },
    createTextNode(text) { const node = makeEl('text'); node.textContent = String(text); return node; },
    createRange() { return makeRange(); },
    createDocumentFragment() { return makeEl('fragment'); },
    addEventListener(type, handler) { (this._listeners[type] = this._listeners[type] || []).push(handler); },
    removeEventListener() {},
    execCommand() { return true; },
    getSelection() { return null; },
  };
  return { document, els, filterButtons, hitFilterButtons, body, documentElement };
}

function statusFor(no) {
  if (no === 3 || no === 150 || no === 240) return 'confirmed';
  if (no === 7) return 'reviewer1';
  if (no === 190) return 'reviewer2';
  if (no === 42) return 'rejected';
  return no % 3 === 0 ? 'edited' : 'untranslated';
}

function sourceFor(no) {
  if (no === 240) return 'S240-NEEDLE-未加载块';
  return `S${no}`;
}

function bridgeRow(no) {
  return {
    rowNo: no, rowId: String(no - 1), src: sourceFor(no), tgt: `T${no}`,
    srcTags: [], tgtTags: [], srcRuns: [{ t: 'text', v: sourceFor(no) }],
    tgtRuns: [{ t: 'text', v: `T${no}` }], status: statusFor(no),
    tmRate: 0, maxLen: 0, locked: false, qa: 0, speaker: '',
  };
}

// 追加到 app.js 末尾执行的运行时用例：与 app.js 同一个词法作用域，
// 可直接检查 segments/state/filterHits 等内部状态。
const TEST_CODE = `
(async () => {
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const segList = document.querySelector("#segList");
  const filterInfo = document.querySelector("#filterInfo");
  const buttons = () => document.querySelectorAll("#filters .filter");
  const listNumbers = () => Array.from(String(segList.innerHTML).matchAll(/data-no="(\\d+)"/g)).map((m) => Number(m[1]));
  const fail = (message) => { throw new Error(message); };
  if (selectHits() !== workspaceStore.get("hits")) fail("selectHits is not store-backed");
  if (selectQaIssues() !== workspaceStore.get("qaIssues")) fail("selectQaIssues is not store-backed");
  if (selectFilterHits() !== workspaceStore.get("filterHits")) fail("selectFilterHits is not store-backed");
  const sentinelHits = [{ type: "TM" }];
  workspaceStore.set("hits", sentinelHits);
  if (selectHits() !== sentinelHits) fail("selectHits does not follow store writes");
  workspaceStore.set("hits", []);
  const lockRow = segmentRowHtml({ no: 1, status: "reviewer1", locked: true, src: "", tgt: "" }, false);
  if (!lockRow.includes('data-locked="1"') || !lockRow.includes("锁定")) fail("locked row is not marked");
  const lockEditor = codeRows({
    no: 1, key: "lock-test", status: "reviewer1", locked: true,
    srcRuns: [[{ t: "text", v: "a" }]], tgtRuns: [[{ t: "text", v: "b" }]],
    srcLines: ["a"], tgtLines: ["b"],
  }, -1);
  if (!lockEditor.includes('contenteditable="false"')) fail("locked segment editor is still editable");
  const stats = () => window.__hostStats;
  const nativeState = () => stats().nativeFilter;
  const waitFor = async (desc, check, timeoutMs) => {
    const deadline = Date.now() + (timeoutMs || 5000);
    while (Date.now() < deadline) {
      let ok = false;
      try { ok = !!check(); } catch (_) { ok = false; }
      if (ok) return true;
      await sleep(15);
    }
    fail("timeout: " + desc);
  };
  const rowStatusDelta = (before) => stats().rowStatuses - before;
  const scanDelta = (before) => stats().scanRows - before;
  // The 8s background status poll is independent of local confirm/reject
  // patching. Stop it around the counter assertion so a timer that lands
  // under CI load is not mistaken for a local full-document rescan.
  const quiesceBackgroundStatusSync = async () => {
    for (let attempt = 0; attempt < 50; attempt += 1) {
      clearTimeout(statusSyncTimer);
      statusSyncTimer = null;
      const before = stats().rowStatuses;
      await sleep(30);
      if (!window.statusSyncInFlight && stats().rowStatuses === before) {
        clearTimeout(statusSyncTimer);
        statusSyncTimer = null;
        return;
      }
    }
    fail("background status sync did not settle");
  };

  await sleep(20); // 让 bootWorkspace 的空状态分支跑完（无 host）。
  if (!window.serapiHost) fail("host stub was not installed");

  let listed = false;
  for (let attempt = 0; attempt < 25 && !listed; attempt += 1) {
    listed = await refreshWorkspaceFromEngine(true);
    if (!listed) await sleep(20);
  }
  if (!listed) fail("workspace refresh failed");
  await sleep(80); // 等首次只读状态刷新落地，避免和分类流程计数互相干扰
  // 后台状态轮询/周期刷新会改变“分类不扫全文”的计数，测试期间停掉这些定时器。
  clearTimeout(statusSyncTimer);
  clearTimeout(engineRefreshTimer);
  clearTimeout(engineDataPollTimer);
  scheduleStatusSync = () => {};
  scheduleEngineRefresh = () => {};
  // G4: a whole snapshot that was already in flight cannot overwrite a newer save/confirm.
  const snapshotBeforePending = segments.map((seg) => ({ ...seg }));
  const pendingSnapshotKey = segments[0].key;
  statusAuthority.begin(pendingSnapshotKey, "confirmed", 20000, "confirm");
  applySnapshot({ source: "engine-listRows", current: 0, segments: snapshotBeforePending.map((seg, index) =>
    index === 0 ? { ...seg, status: "reviewer2" } : { ...seg }) });
  if (segments[0].status !== "confirmed") fail("in-flight snapshot overwrote an active confirm");
  statusAuthority.clear(pendingSnapshotKey);
  applySnapshot({ source: "engine-listRows", current: 0, segments: snapshotBeforePending });
  if (documentRowTotal !== 250) fail("document total mismatch: " + documentRowTotal);
  if (!virtualRowsEnabled) fail("long document should use the row skeleton");
  if (segments.length !== 250) fail("full scaffold expected, got " + segments.length);
  if (segList.innerHTML.indexOf('data-no="250"') < 0) fail("unfiltered list must render the full skeleton");
  nativeProgress = null;
  documentRowTotal = 100;
  const ensuredTotal = await ensureDocumentTotal();
  if (ensuredTotal !== 250 || documentRowTotal !== 250) {
    fail("rowMeta counts.all must provide the authoritative document total: "
      + ensuredTotal + "/" + documentRowTotal);
  }
  segList.scrollTop = 777; // 过滤前的滚动位置，清除后必须恢复
  const rowStatusesAfterBoot = stats().rowStatuses;
  const scansAfterBoot = stats().scanRows;

  // 1) 点击「确认」：只发一条原生状态过滤请求 + filterState 轮询，不做全文 rowStatuses 扫描。
  //    故意先退回暂态 100 段，模拟刚打开文档就立即点击筛选；筛选必须等权威总数后再执行。
  nativeProgress = null;
  documentRowTotal = 100;
  const filterReqBefore = stats().filterReq;
  stats().filterEvents.length = 0;
  document.querySelectorAll("#filters .filter")[1].fire("click");
  await sleep(5);
  if (filterInfo.hidden) fail("filter loading state must be visible");
  if (String(filterInfo.textContent).indexOf("memoQ 状态过滤") < 0) {
    fail("native status filter loading text missing: " + filterInfo.textContent);
  }
  if (document.querySelector("#segList").getAttribute("aria-busy") !== "true") {
    fail("aria-busy must be set while filtering");
  }
  await waitFor("confirmed native filter applied", () => filterIsActive && filterHits.join(',') === '3,150,240');
  if (stats().filterReq - filterReqBefore !== 1) {
    fail("category click must send exactly one native filter request, got "
      + (stats().filterReq - filterReqBefore));
  }
  if (stats().filterEvents[0] !== "filterReq") {
    fail("the category path must attempt the native status filter first: "
      + JSON.stringify(stats().filterEvents.slice(0, 6)));
  }
  if (rowStatusDelta(rowStatusesAfterBoot) !== 0) {
    fail("status category must not scan the whole document with rowStatuses, got "
      + rowStatusDelta(rowStatusesAfterBoot));
  }
  if (stats().filterState < 1) fail("workspace must poll the read-only filterState API");
  if (!nativeState().active) fail("native filter state must be active after success");
  if (filterHits.join(',') !== '3,150,240') fail("confirmed hits from native filter: " + filterHits.join(','));
  if (listNumbers().join(',') !== '3,150,240') fail("filtered list must only render confirmed rows: " + listNumbers().join(','));
  if (segList.innerHTML.indexOf('data-no="150"') < 0) fail("unloaded block row 150 must be filtered in");
  if (segList.innerHTML.indexOf('data-no="240"') < 0) fail("unloaded block row 240 must be filtered in");
  if (filterInfo.hidden) fail("filter summary must be visible after filtering");
  if (String(filterInfo.textContent).indexOf("全文 250 段") < 0) fail("summary total missing: " + filterInfo.textContent);
  if (String(filterInfo.textContent).indexOf("命中 3 段") < 0) fail("summary hit count missing: " + filterInfo.textContent);
  if (String(filterInfo.textContent).indexOf("回退") >= 0) fail("native success must not claim a fallback: " + filterInfo.textContent);
  if (segments[149]._filterStatusKnown !== true || segments[149].status !== "confirmed") {
    fail("unloaded confirmed row must show its known status");
  }
  const activeButton = buttons()[1];
  if (!activeButton.classList.contains("active") || buttons()[0].classList.contains("active")) {
    fail("clicked category button must be the active one");
  }
  if (activeButton.getAttribute("aria-pressed") !== "true"
      || buttons()[0].getAttribute("aria-pressed") !== "false") {
    fail("category buttons must expose aria-pressed state");
  }
  if (state.statusFilter !== "confirmed") fail("status category state missing");

  // 1b) 原生过滤激活期间：周期性 refresh 不得把 listRows 的命中数当成文档总段数。
  const listRowsBefore = stats().listRows;
  await refreshWorkspaceFromEngine(true);
  await sleep(20);
  if (documentRowTotal !== 250) fail("filtered listRows total must not overwrite document total: " + documentRowTotal);
  if (segments.length !== 250) fail("filter must not replace the full skeleton, got " + segments.length);
  if (stats().listRows !== listRowsBefore) fail("refresh must be suspended while the native filter is active");

  // 1c) 过滤中选中未加载命中段：加载后编辑器/焦点仍绑定真实 rowId，过滤不破坏骨架。
  //      (放在其他分类/文本过滤之前，保证该命中段确实还没加载。)
  const unloadedHit = 240;
  if (!segments[unloadedHit - 1]._virtual) {
    fail("row " + unloadedHit + " should still be an unloaded block before the click: "
      + JSON.stringify({ virtual: segments[unloadedHit - 1]._virtual,
        blocks: Array.from(virtualLoadedBlocks), current: state.current }));
  }
  selectSegment(unloadedHit);
  await sleep(200);
  if (!filterIsActive) fail("clicking a filtered row must not clear the filter");
  if (filterHits.indexOf(unloadedHit) < 0) fail("clicked hit must stay in the filtered list");
  if (segments[unloadedHit - 1]._virtual) fail("clicked filtered row must be loaded from its real block");
  if (String(document.querySelector("#editorKey").textContent) !== String(unloadedHit - 1)) {
    fail("editor must bind the real rowId of the clicked filtered row: "
      + document.querySelector("#editorKey").textContent);
  }

  // 2) 快速切换分类：旧分类的原生请求/轮询结果不得覆盖最新分类。
  const filterReqBeforeRapid = stats().filterReq;
  const rowStatusesBeforeRapid = stats().rowStatuses;
  stats().filterDelay = [150, 20]; // 旧分类慢、新分类快，模拟迟到响应
  setStatusCategory("r1"); // R1（慢）
  await sleep(5);
  buttons()[1].fire("click"); // 确认（快）
  await waitFor("rapid category switch settles", () =>
    stats().filterReq - filterReqBeforeRapid === 2
    && filterIsActive && filterMeta && filterMeta.category === 'confirmed'
    && filterHits.join(',') === '3,150,240', 8000);
  stats().filterDelay = 0;
  if (stats().filterReq - filterReqBeforeRapid !== 2) {
    fail("rapid category switching must issue one native request per click, got "
      + (stats().filterReq - filterReqBeforeRapid));
  }
  await waitFor("rapid category switch settles", () => filterHits.join(',') === '3,150,240', 6000);
  stats().filterDelay = 0;
  if (stats().filterReq - filterReqBeforeRapid !== 2) {
    fail("rapid category switching must issue one native request per click, got "
      + (stats().filterReq - filterReqBeforeRapid));
  }
  if (rowStatusDelta(rowStatusesBeforeRapid) !== 0) {
    fail("rapid category switching must not fall back to rowStatuses scan");
  }
  if (filterHits.join(',') !== '3,150,240') fail("stale category result overwrote the newest one: " + filterHits.join(','));
  await sleep(200); // 等旧请求的迟到定时器结束，确认不会再改命中
  if (filterHits.join(',') !== '3,150,240') fail("late old request resurrected a stale category: " + filterHits.join(','));

  // 3) 依次点 R1 / R2 / 拒绝：每次都走原生 filter，命中集合来自 filterState.rowNos。
  const categories = [
    { index: 2, expected: '7', native: 'r1Confirmed' },
    { index: 3, expected: '190', native: 'r2Confirmed' },
    { index: 4, expected: '42', native: 'rejected' },
  ];
  for (const item of categories) {
    const before = stats().filterReq;
    const rowStatusesBefore = stats().rowStatuses;
    buttons()[item.index].fire("click");
    await waitFor("category " + item.expected, () => filterIsActive && filterHits.join(',') === item.expected);
    if (stats().filterReq - before !== 1) fail("one click must send one native filter request");
    if (rowStatusDelta(rowStatusesBefore) !== 0) fail("category must not scan rowStatuses");
    if (filterHits.join(',') !== item.expected) fail("category hits wrong: " + filterHits.join(','));
    if (listNumbers().join(',') !== item.expected) fail("category list wrong: " + listNumbers().join(','));
  }

  // 3b) 原生失败 → 明确回退全文状态扫描，命中仍来自整份文档，但 UI 必须标注回退。
  const rowStatusesBeforeFallback = stats().rowStatuses;
  const filterEventsBeforeFallback = stats().filterEvents.length;
  stats().nativeFail = true;
  buttons()[2].fire("click"); // R1
  await waitFor("fallback scan applied", () => filterIsActive && filterHits.join(',') === '7', 8000);
  stats().nativeFail = false;
  const fallbackEvents = stats().filterEvents.slice(filterEventsBeforeFallback);
  const fallbackNativeAt = fallbackEvents.indexOf("filterReq");
  const fallbackClearAt = fallbackEvents.indexOf("clearFilterReq");
  const fallbackScanAt = fallbackEvents.lastIndexOf("rowStatuses");
  if (fallbackNativeAt < 0) {
    fail("native failure fallback must first attempt the native status filter: " + JSON.stringify(fallbackEvents));
  }
  if (fallbackClearAt < fallbackNativeAt) {
    fail("native failure fallback must clear the native filter after the failed request: " + JSON.stringify(fallbackEvents));
  }
  if (fallbackScanAt < 0 || fallbackScanAt < fallbackClearAt) {
    fail("full rowStatuses scan must run only after the native attempt fails and is cleared: "
      + JSON.stringify(fallbackEvents));
  }
  if (rowStatusDelta(rowStatusesBeforeFallback) < 1) {
    fail("native failure must fall back to a full-document status scan exactly here");
  }
  if (String(filterInfo.textContent).indexOf("回退全文扫描") < 0) {
    fail("native failure fallback must be labelled, got: " + filterInfo.textContent);
  }
  if (filterHits.join(',') !== '7') fail("fallback hits wrong: " + filterHits.join(','));
  // 原生恢复后不能再显示回退标记。
  buttons()[1].fire("click"); // 确认
  await waitFor("native restored", () => filterIsActive && filterHits.join(',') === '3,150,240');
  if (String(filterInfo.textContent).indexOf("回退") >= 0) {
    fail("recovered native filter must clear the fallback label: " + filterInfo.textContent);
  }

  // 3c) 原生能力不可用（capabilities.features.filter=false）→ 扫描兜底同样要标注，
  //     不能把扫描结果伪装成原生结果。
  filterNativeFilterAvailable = null;
  stats().filterCapability = false;
  const filterEventsBeforeCap = stats().filterEvents.length;
  const filterReqBeforeCap = stats().filterReq;
  buttons()[3].fire("click"); // R2
  await waitFor("capability fallback applied", () => filterIsActive && filterHits.join(',') === '190', 8000);
  const capEvents = stats().filterEvents.slice(filterEventsBeforeCap);
  if (stats().filterReq !== filterReqBeforeCap || capEvents.includes("filterReq")) {
    fail("an unsupported native filter capability must skip the native request and scan directly: "
      + JSON.stringify(capEvents));
  }
  const capClearAt = capEvents.indexOf("clearFilterReq");
  const capScanAt = capEvents.lastIndexOf("rowStatuses");
  if (capClearAt < 0) {
    fail("capability fallback must clear the stale native filter: " + JSON.stringify(capEvents));
  }
  if (capEvents.includes("rowStatuses") && capScanAt < capClearAt) {
    fail("capability fallback must clear the stale native filter before scanning: " + JSON.stringify(capEvents));
  }
  if (String(filterInfo.textContent).indexOf("扫描兜底") < 0) {
    fail("capability fallback must be labelled, got: " + filterInfo.textContent);
  }
  if (String(filterInfo.textContent).indexOf("回退") >= 0) {
    fail("capability fallback is not a native failure; use the scan-fallback label only");
  }
  filterNativeFilterAvailable = null;
  stats().filterCapability = true;

  // 4) 原文/译文过滤：命中未加载块中的段，只读一次全文语料；文本过滤不请求原生状态过滤。
  const filterReqBeforeText = stats().filterReq;
  document.querySelector("#filterClear").fire("click");
  await waitFor("clear after fallback", () => !filterIsActive && listNumbers().length === 250, 8000);
  await sleep(120);
  const scansBeforeText = stats().scanRows;
  stats().corpusDelay = 20;
  state.filterText = "NEEDLE";
  scheduleDocumentFilterRun(0, "test-text");
  await sleep(5);
  if (String(filterInfo.textContent).indexOf("正在读取全文") < 0) fail("text filter loading text missing");
  await waitFor("text filter applied", () => filterIsActive && filterHits.join(',') === '240');
  if (stats().scanRows - scansBeforeText !== 1) {
    fail("text filtering must scan the full document once, got " + (stats().scanRows - scansBeforeText));
  }
  if (filterHits.join(',') !== '240') fail("text filter must find an unloaded-block row: " + filterHits.join(','));
  if (listNumbers().join(',') !== '240') fail("text filter list wrong: " + listNumbers().join(','));
  if (segments[239]._virtual) fail("text filter hit must be merged with corpus content");
  if (stats().filterReq !== filterReqBeforeText) {
    fail("text-only filtering must not request the native status filter");
  }
  // 4b) 复用全文语料：继续输入不再重扫整篇。
  const scansBeforeSecond = stats().scanRows;
  state.filterText = "S240";
  scheduleDocumentFilterRun(0, "test-text-2");
  await waitFor("cached corpus filter applied", () => filterIsActive && filterHits.join(',') === '240');
  if (stats().scanRows !== scansBeforeSecond) fail("cached corpus must be reused for the next query");
  // 4c) 状态分类 + 文本条件取交集，仍只额外请求一次原生状态过滤。
  const filterReqBeforeMixed = stats().filterReq;
  buttons()[1].fire("click"); // 确认
  await waitFor("mixed filter applied", () =>
    filterIsActive && filterMeta && filterMeta.category === 'confirmed'
    && filterHits.join(',') === '240');
  if (stats().filterReq - filterReqBeforeMixed !== 1) fail("status+text filtering must request the native filter once");
  if (stats().scanRows !== scansBeforeSecond) fail("status+text filtering must reuse the cached corpus");
  if (String(filterInfo.textContent).indexOf("命中 1 段") < 0) fail("mixed summary wrong: " + filterInfo.textContent);

  // 5) 清掉文本条件，回到纯确认分类，为过滤中的本地状态补丁做准备
  //    （语料缓存保留；命中集合应与原生状态过滤结果一致）。
  clearFilterConditionsAndText();
  scheduleDocumentFilterRun(0, "test-refilter-status");
  await waitFor("confirmed filter restored", () =>
    filterIsActive && filterMeta && filterMeta.category === 'confirmed'
    && filterHits.join(',') === '3,150,240');
  if (filterHits.join(',') !== '3,150,240') fail("confirmed filter expected before row click: " + filterHits.join(','));

  // 6) 过滤中确认/拒绝：默认开启“状态变化后保留筛选结果”，命中集合不变直到
  //    用户清除/修改筛选；不重发原生过滤、不扫全文。
  await quiesceBackgroundStatusSync();
  const filterReqBeforePatch = stats().filterReq;
  const rowStatusesBeforePatch = stats().rowStatuses;
  // E104 regression: a background metaOnly/listRows refresh must not prune the
  // complete native filter hit set.
  noteFilterStatusChange(3, "reviewer2");
  await sleep(180);
  if (filterHits.join(',') !== '3,150,240') {
    fail("non-authoritative status refresh pruned native filter hits: " + filterHits.join(','));
  }
  segments[149].status = "rejected";
  noteFilterStatusChange(150, "rejected", true);
  patchSegmentListRow(segments[149]);
  await sleep(220);
  if (filterHits.join(',') !== '3,150,240') {
    fail("default retention must keep the status-changed row in filter hits: " + filterHits.join(','));
  }
  if (listNumbers().indexOf(150) < 0) {
    fail("default retention must keep the edited row visible in the filtered list");
  }
  if (!/data-no="150" data-status="rejected"/.test(String(segList.innerHTML))) {
    fail("retained row must show the updated status after the edit");
  }
  segments[6].status = "confirmed";
  noteFilterStatusChange(7, "confirmed", true);
  await sleep(220);
  if (filterHits.join(',') !== '3,150,240') {
    fail("default retention must keep the filter result frozen for newly matching rows: " + filterHits.join(','));
  }
  if (stats().filterReq !== filterReqBeforePatch) {
    fail("local status changes must not refire the native status filter");
  }
  // E338: a queued rowStatuses/listRows retry from an earlier external event may
  // still run, but local patches themselves must not start a full-document scan.
  if (stats().rowStatuses > rowStatusesBeforePatch + 2) {
    fail("local status changes triggered unbounded metadata rescans");
  }
  // Disabling the setting (through the real ui-config -> workspace-panels ->
  // filter-glue -> filter-run wiring) immediately re-applies the active filter
  // with current server statuses: row 150 leaves and row 7 joins.
  stats().statusOverrides = { 150: "rejected", 7: "confirmed" };
  applyUiConfig({ ...uiConfig, filter_keep_on_status_change: false });
  await waitFor("disabling retention reapplies active filter", () =>
    filterHits.join(',') === '3,7,240', 8000);
  if (filterHits.join(',') !== '3,7,240') {
    fail("disabling retention must immediately refilter with current statuses: " + filterHits.join(','));
  }
  if (listNumbers().indexOf(150) >= 0) fail("a status-mismatched row must disappear after retention is turned off");
  if (listNumbers().indexOf(7) < 0) fail("a newly matching row must join after retention is turned off");
  stats().statusOverrides = {};
  applyUiConfig({ ...uiConfig, filter_keep_on_status_change: true });
  // Resume the periodic poll for the remainder of the runtime fixture.
  scheduleStatusSync(8000);

  // 7) 清除按钮：恢复完整骨架 + 滚动位置 + 解除引擎原生过滤。
  const selectedBeforeClear = Number(segments[state.current].no);
  document.querySelector("#filterClear").fire("click");
  await waitFor("clear restores native filter", () => !nativeState().active, 8000);
  await sleep(30);
  if (filterIsActive) fail("clear must deactivate the filter");
  if (filterHits.length) fail("clear must drop filter hits");
  if (segList.scrollTop === 777) fail("clear must recenter the focused row, not restore the old pixel offset");
  if (!/class="seg active"/.test(segList.innerHTML)) fail("clear must keep the focused row active and visible");
  if (Number(segments[state.current].no) !== selectedBeforeClear) {
    fail("clear must keep the selected filtered row " + selectedBeforeClear
      + ", got " + Number(segments[state.current].no));
  }
  if (listNumbers().length !== 250) fail("clear must restore the full skeleton list");
  if (!filterInfo.hidden) fail("clear must hide the filter summary");
  if (state.statusFilter !== "all") fail("clear must reset the category");
  if (stats().clearFilterReq < 1) fail("clear must clear the engine native filter");

  // 8) 旧请求在清除后不得复活过滤。
  stats().filterDelay = 40;
  buttons()[4].fire("click"); // 拒绝（慢）
  await sleep(5);
  document.querySelector("#filterClear").fire("click");
  await sleep(300);
  stats().filterDelay = 0;
  if (filterIsActive) fail("cleared filter must not be resurrected by a late native filter result");
  if (listNumbers().length !== 250) fail("clear after late request must restore the skeleton");

  // E458/E460: after filtering, the user selected hit row 240 (pre-filter row
  // was 200). Clearing the filter must keep the selected filtered row 240; a
  // full-snapshot refresh waiting on workspace.normalize must not drag it back
  // to either the pre-filter row or an older captured key.
  {
    const originalInvoke = window.serapiHost.invokeEngineApi;
    const originalCall = window.serapiHost.sidecar.call;
    const originalInfo = window.serapiHost.info;
    const priorVirtual = virtualRowsEnabled;
    window.serapiHost.info = async () => ({ engineUrl: currentDocumentUrl });
    virtualRowsEnabled = false; // exercise the full-snapshot (non-virtual) refresh path
    window.serapiHost.invokeEngineApi = async (name, argv) => {
      if (name === "listRows") {
        return { ok: true, value: {
          ok: true, rows: stats().allRows.slice(), total: stats().allRows.length,
          cached: stats().allRows.length, done: true, error: "", filtered: false,
        } };
      }
      return originalInvoke(name, argv);
    };
    let releaseNormalize = null;
    let holdNormalize = false;
    let markNormalizeEntered = null;
    const normalizeEntered = new Promise((resolve) => { markNormalizeEntered = resolve; });
    window.serapiHost.sidecar.call = async (name, params) => {
      if (name === "workspace.normalize" && holdNormalize) {
        holdNormalize = false;
        markNormalizeEntered();
        await new Promise((resolve) => { releaseNormalize = resolve; });
      }
      return originalCall(name, params);
    };
    try {
      selectSegment(200);
      await sleep(80);
      const raceInput = document.querySelector("#filterText");
      raceInput.value = "NEEDLE";
      raceInput.fire("input");
      await waitFor("race text filter", () => filterIsActive && filterHits.join(",") === "240", 8000);
      selectSegment(240);
      await sleep(80);
      holdNormalize = true;
      const refreshP = refreshWorkspaceFromEngine(true);
      await waitFor("race refresh waiting normalize", () => typeof releaseNormalize === "function", 3000);
      document.querySelector("#filterClear").fire("click");
      await waitFor("race clear", () => !filterIsActive, 8000);
      if (Number(segments[state.current].no) !== 240) {
        fail("race: filter clear must keep selected filtered row 240, got " + Number(segments[state.current].no));
      }
      releaseNormalize();
      await refreshP;
      await sleep(100);
      if (Number(segments[state.current].no) !== 240) {
        fail("race: in-flight snapshot refresh dragged selection away from selected row 240 to "
          + Number(segments[state.current].no));
      }
    } finally {
      window.serapiHost.invokeEngineApi = originalInvoke;
      window.serapiHost.sidecar.call = originalCall;
      window.serapiHost.info = originalInfo;
      virtualRowsEnabled = priorVirtual;
    }
  }


  // 9) G2：同 row 新请求进行中，旧请求的迟到 error/finally 不得写 error 或清 loading。
  const hitSeg = segments[0];
  state.current = 0;
  hitsCache.clear();
  hits = [];
  hitsError = "";
  hitsLoading = false;
  hitsLoadingKey = "";
  stats().hitsManual = true;
  stats().deferNormalizeHits = true;
  stats().hitsRequests = [];
  stats().normalizeHits = [];
  stats().hitEvents = [];
  const oldHits = loadHitsForSegment(hitSeg, 0, { force: true });
  await waitFor("old hits request", () => stats().hitsRequests.length === 1);
  stats().hitsSlots[hitSeg.key] = { status: "done", ok: true, rowId: hitSeg.key, tm: [], tb: [], at: [] };
  await waitFor("old hits normalize", () => stats().normalizeHits.length === 1);
  const eventCountBeforeMutation = stats().hitEvents.length;
  afterTermMutation();
  await waitFor("replacement hits request", () => stats().hitsRequests.length === 2);
  const mutationEvents = stats().hitEvents.slice(eventCountBeforeMutation, eventCountBeforeMutation + 2);
  if (mutationEvents.length !== 2 || mutationEvents[0].type !== "invalidate"
    || mutationEvents[0].rowId !== hitSeg.key || mutationEvents[1].type !== "request"
    || mutationEvents[1].rowId !== hitSeg.key) {
    fail("term mutation must invalidate only the current Engine row before its request: " + JSON.stringify(mutationEvents));
  }
  const replacementHitKey = hitsCacheKeyFor(hitSeg);
  if (hitsLoadingKey !== replacementHitKey) fail("replacement hits request must own the loading key");
  stats().normalizeHits.shift().reject(new Error("synthetic stale hits failure"));
  await oldHits;
  if (hitsError) fail("stale hits error overwrote the replacement state: " + hitsError);
  if (hitsLoadingKey !== replacementHitKey) fail("stale hits finally cleared the replacement loading key");
  stats().deferNormalizeHits = false;
  stats().hitsSlots[hitSeg.key] = { status: "done", ok: true, rowId: hitSeg.key, tm: [], tb: [], at: [] };
  await waitFor("replacement hits completion", () => hitsLoadingKey === "");
  stats().hitsManual = false;
  clearTimeout(afterTermMutation.timer);
  if (hitsError) fail("replacement hits failed: " + hitsError);

  // E316: a background reload can take over after the foreground request
  // was invalidated. If it fails while the pane is still loading, it must
  // settle that loading UI (show the error), not leave the loading hint up.
  hits = [];
  hitsError = "";
  hitsLoading = true;
  hitsLoadingKey = "";
  state.selectedHit = 0;
  stats().hitsManual = false;
  stats().deferNormalizeHits = true;
  stats().normalizeHits = [];
  renderHits();
  const loadingHint = document.querySelector("#hitsLoadingHint");
  if (!loadingHint || loadingHint.hidden !== false) fail("loading hint must be visible before the background reload");
  const backgroundReload = loadHitsForSegment(hitSeg, 0, { background: true });
  await waitFor("background reload normalize", () => stats().normalizeHits.length === 1);
  stats().normalizeHits.shift().reject(new Error("synthetic background reload failure"));
  await backgroundReload;
  if (hitsLoading) fail("a failed background reload must not leave hitsLoading true");
  if (document.querySelector("#hitsLoadingHint").hidden !== true)
    fail("a failed background reload must clear the visible loading hint");
  if (!hitsError) fail("a background reload that owned the loading pane must surface the failure");
  const backgroundErrorHtml = String(document.querySelector("#hitList").innerHTML);
  if (!backgroundErrorHtml.includes("synthetic background reload failure"))
    fail("a background reload that owned the loading pane must paint the failure reason, not stay empty");
  stats().deferNormalizeHits = false;
  hitsError = "";
  renderHits();

  // E282: an ordinary background refresh (auto-refresh / post-write recheck)
  // that fails while the pane is NOT loading must leave the previous hits on
  // screen: no global error bar, no full pane rebuild, loading key released.
  hits = [{ type: "TM", res: "tm", doc: "synthetic.docx", rowNo: 1, src: "KEEP-VISIBLE-HIT", tgt: "keep" }];
  const quietBackgroundHits = hits;
  hitsError = "";
  hitsLoading = false;
  hitsLoadingKey = "";
  state.selectedHit = 0;
  state.hitFilter = "all";
  stats().hitsManual = false;
  stats().deferNormalizeHits = true;
  stats().normalizeHits = [];
  stats().hitsRequests = [];
  stats().hitsSlots = {};
  hitsCache.clear();
  const quietHitList = document.querySelector("#hitList");
  quietHitList.children.length = 0;
  quietHitList.innerHTML = "";
  renderHits();
  if (quietHitList.children.length !== 1)
    fail("synthetic precondition: the existing hit row must be visible before the quiet background refresh");
  if (String(quietHitList.innerHTML).includes("没有记忆或术语命中"))
    fail("synthetic precondition: the existing hit pane must not show the empty-hits state");
  const quietChildrenBefore = quietHitList.children.slice();
  const quietBackgroundReload = loadHitsForSegment(hitSeg, 0, { background: true });
  await waitFor("ordinary background reload normalize", () => stats().normalizeHits.length === 1);
  stats().normalizeHits.shift().reject(new Error("synthetic quiet background failure"));
  await quietBackgroundReload;
  if (hits !== quietBackgroundHits)
    fail("an ordinary background failure must keep the existing visible hits in place (same list, not rebuilt)");
  if (hitsError) fail("an ordinary background failure must not publish a global hits error: " + hitsError);
  if (hitsLoading) fail("an ordinary background failure must not leave hitsLoading true");
  if (hitsLoadingKey) fail("an ordinary background failure must release the loading key: " + hitsLoadingKey);
  if (document.querySelector("#hitsLoadingHint").hidden !== true)
    fail("an ordinary background failure must keep the loading hint hidden");
  if (quietHitList.children.length !== quietChildrenBefore.length
      || quietHitList.children[0] !== quietChildrenBefore[0]) {
    fail("an ordinary background failure must keep the existing hit rows in place (no pane rebuild)");
  }
  if (String(quietHitList.innerHTML).includes("刷新失败") || String(quietHitList.innerHTML).includes("没有记忆或术语命中")) {
    fail("an ordinary background failure must not rebuild the pane into an error or empty state");
  }
  stats().deferNormalizeHits = false;
  renderHits();

  // E282: a background reload that took over the loading pane and then gave
  // up on its retry request (tmHitsReq returns not-ok after the poll budget)
  // must still settle the loading state and repaint so the loading hint goes
  // away. Without the repaint the pane stays stuck on "正在读取…".
  hits = [];
  hitsError = "";
  hitsLoading = true;
  hitsLoadingKey = "";
  state.selectedHit = 0;
  state.hitFilter = "all";
  stats().hitsManual = true;
  stats().hitsRequests = [];
  stats().hitsSlots = {};
  hitsCache.clear();
  stats().failTmHitsRetryRow = hitSeg.key;
  stats().failTmHitsRetryCalls = 0;
  const retryHint = document.querySelector("#hitsLoadingHint");
  renderHits();
  if (retryHint.hidden !== false)
    fail("synthetic precondition: the loading hint must be visible before the retry-exhausted background load");
  const retryExhausted = loadHitsForSegment(hitSeg, 0, { background: true });
  await retryExhausted;
  if (stats().hitsRequests.length < 2)
    fail("synthetic precondition: the background load must reach its retry request");
  if (hitsLoading) fail("a background reload that gave up after its retry must settle hitsLoading");
  if (retryHint.hidden !== true)
    fail("a background reload that owned loading and gave up must repaint to hide the loading hint");
  stats().failTmHitsRetryRow = null;
  stats().hitsManual = false;
  hitsLoadingKey = "";
  hitsError = "";
  renderHits();

  // E294/ADR-0013: the periodic listRows fast path must never overwrite the
  // model baseline with bridge plainText summaries (mq:ch loses its line
  // boundary there). It must update runs and re-project.
  const fastNewlineToken = { t: "tag", name: "mq:ch", display: { text: "br" } };
  const rawRow = stats().allRows[0];
  rawRow.src = "legacy-src";
  rawRow.srcRuns = [{ t: "text", v: "S" }];
  rawRow.tgt = "AB";
  rawRow.tgtRuns = [
    { t: "text", v: "A" },
    fastNewlineToken,
    { t: "text", v: "B" },
  ];
  segments[0]._dirty = false;
  segments[0]._userEdited = false;
  await refreshWorkspaceFromEngine();
  if (segments[0].tgt !== "A B" || segments[0].tgtLines.join("|") !== "A|B") {
    fail("periodic listRows fast path overwrote the model with plainText: " + JSON.stringify(segments[0]));
  }
  if (segments[0].src !== "S" || segments[0]._legacySrcLen !== String("legacy-src").length) {
    fail("periodic listRows fast path did not project source / retain legacy src length");
  }

  // E294/ADR-0013: snapshot and virtual-row ingestion must use the workspace
  // clean-text line projection (mq:ch is a line boundary, full text retained).
  const newlineToken = { t: "tag", name: "mq:ch", display: { text: "br" } };
  const projectionSeg = {
    no: 1, key: "projection-row", status: "edited", locked: false,
    src: "legacy-src", srcLines: ["legacy-src"],
    srcRuns: [[{ t: "text", v: "S" }]],
    tgt: "AB", tgtLines: ["AB"],
    tgtRuns: [[{ t: "text", v: "A" }, newlineToken, { t: "text", v: "B" }]],
  };
  const mergeSeg = {
    no: 2, key: "merge-row", status: "edited", locked: false,
    src: "legacy-src", srcLines: ["legacy-src"], srcRuns: [[{ t: "text", v: "S" }]],
    tgt: "AB", tgtLines: ["AB"],
    tgtRuns: [[{ t: "text", v: "A" }, newlineToken, { t: "text", v: "B" }]],
  };
  applySnapshot({ source: "engine-listRows", current: 0, segments: [projectionSeg, mergeSeg] });
  if (segments[0].tgt !== "A B" || segments[0].tgtLines.join("|") !== "A|B") {
    fail("applySnapshot did not project mq:ch into the model baseline: " + JSON.stringify(segments[0]));
  }
  if (segments[0].src !== "S" || segments[0]._legacySrcLen !== String("legacy-src").length) {
    fail("applySnapshot did not project source / retain legacy src length");
  }
  const mergedRow = {
    no: 2, key: "merge-row", status: "edited", locked: false,
    src: "legacy-src", srcLines: ["legacy-src"], srcRuns: [[{ t: "text", v: "S" }]],
    tgt: "AB", tgtLines: ["AB"],
    tgtRuns: [[{ t: "text", v: "A" }, newlineToken, { t: "text", v: "B" }]],
  };
  mergeVirtualRows([mergedRow]);
  if (segments[1].tgt !== "A B" || segments[1].tgtLines.join("|") !== "A|B") {
    fail("mergeVirtualRows did not project mq:ch into the model baseline: " + JSON.stringify(segments[1]));
  }
  const remotePatch = {
    no: 2, key: "merge-row", status: "edited", locked: false,
    src: "legacy-src", srcLines: ["legacy-src"], srcRuns: [[{ t: "text", v: "S" }]],
    tgt: "AC", tgtLines: ["AC"],
    tgtRuns: [[{ t: "text", v: "A" }, newlineToken, { t: "text", v: "C" }]],
  };
  applyRemoteSegment(remotePatch);
  if (segments[1].tgt !== "A C" || segments[1].tgtLines.join("|") !== "A|C") {
    fail("applyRemoteSegment did not project mq:ch into the model baseline: " + JSON.stringify(segments[1]));
  }

  // E316 same-document TM jump + single "回到先前段" return button.
  projectInfo.file = "synthetic.docx";
  state.current = 1;
  state.currentLine = 1;
  const originalEnsureSelected = ensureSegmentSelected;
  const originalPlaceCaret = placeCaretInTarget;
  const originalFocusTargetLine = focusTargetLine;
  const tmCalls = [];
  placeCaretInTarget = (el, offset) => { tmCalls.push(["caret", offset, el.textContent]); };
  focusTargetLine = (line, atStart) => { tmCalls.push(["focus", line, atStart]); };
  try {
    // E183: memoQ can expose the selected hit's visible source (src) while
    // srcPlain (symbol payload) describes another focused row. Jump matching
    // must try the visible hit text first, then fall back to the plain symbols;
    // the memory target may also be an older translation. memoQ's display text
    // may also elide line-break spaces that srcLines joining inserts in the row.
    segments[0].src = "Visible TM source";
    segments[1].src = "Current focused source";
    await jumpToTmHit({ type: "TM", doc: "synthetic.docx",
      src: "VisibleTMsource", srcPlain: "Current focused source",
      tgt: "Old target display", tgtPlain: "Old target no longer current", rowNo: null });
    if (!tmReturnState || tmReturnState.origin.no !== 2)
      fail("same-source TM jump did not preserve the origin row: " + JSON.stringify(tmReturnState));
    if (state.current !== 0 || Number(segments[state.current].no) !== 1)
      fail("same-document TM jump did not select the source-matching row through the real jump dialog");
    ensureSegmentSelected = async (no, line) => { tmCalls.push(["select", no, line]); return true; };
    const tmReturnButton = document.querySelector("#tmReturn");
    if (tmReturnButton.hidden || !tmReturnButton.textContent.includes("← 回到先前段 #2"))
      fail("TM jump must show the single return button with the origin row number");
    if (!tmReturnButton.textContent.includes("回到先前段") || tmReturnButton.textContent.includes("对比"))
      fail("TM return button must replace the old compare panel wording");
    const originalScrollTop = document.querySelector("#segList").scrollTop;
    renderSegmentList();
    if (tmReturnButton.hidden) fail("normal list rendering must not dismiss the TM return button");
    const returnLine = document.querySelector('#codePane .b-target-line[data-line="1"]');
    returnLine.textContent = "same line text";
    tmReturnState.origin.offset = 4;
    tmReturnState.origin.lineText = returnLine.textContent;
    tmReturnState.origin.scrollTop = 123;
    tmCalls.length = 0;
    await restoreTmReturn();
    await sleep(5);
    if (!tmCalls.some((call) => call[0] === "select" && call[1] === 2 && call[2] === 1))
      fail("return must select the saved origin row/line");
    if (!tmCalls.some((call) => call[0] === "caret" && call[1] === 4))
      fail("return must restore the saved caret offset when the line text is unchanged");
    if (document.querySelector("#segList").scrollTop !== 123)
      fail("return must restore the saved left-list scroll position");
    if (!tmReturnButton.hidden || tmReturnState) fail("returning must consume the TM return anchor");
    if (originalScrollTop !== 0) fail("synthetic scroll baseline changed unexpectedly");

    const changedLine = document.querySelector('#codePane .b-target-line[data-line="2"]');
    changedLine.textContent = "changed line text";
    tmReturnState = { origin: { no: 2, line: 2, offset: 5, lineText: "old line text", scrollTop: 0 } };
    renderTmReturn();
    tmCalls.length = 0;
    await restoreTmReturn();
    await sleep(5);
    if (!tmCalls.some((call) => call[0] === "caret" && call[1] === 0))
      fail("return must fall back to the original line start when its text changed");
  } finally {
    ensureSegmentSelected = originalEnsureSelected;
    placeCaretInTarget = originalPlaceCaret;
    focusTargetLine = originalFocusTargetLine;
    clearTmReturn();
  }

  // E403: two same-source rows. After jumping to the other row, the hit for
  // the original row may only match the *current* row inside the loaded
  // window. Do not stop and claim "TM 结果就是当前段": search the full corpus
  // for the non-current target before concluding that.
  {
    const oldSegments = segments;
    const oldProjectFile = projectInfo.file;
    const oldCurrent = state.current;
    const oldCurrentLine = state.currentLine;
    const oldLoadCorpus = loadFullTextCorpus;
    const oldEnsure = ensureSegmentSelected;
    let corpusCalls = 0;
    let selectedNo = 0;
    try {
      projectInfo.file = "synthetic.docx";
      state.current = 0;
      state.currentLine = 0;
      setSegments([
        { key: "similar-current", no: 2, src: "Alpha beta", tgt: "Current translation" },
        { key: "similar-other", no: 3, src: "Gamma delta", tgt: "Other translation" },
      ]);
      loadFullTextCorpus = async () => {
        corpusCalls += 1;
        return { rows: [
          { no: 1, key: "similar-origin", src: "Alpha beta", tgt: "Original translation" },
          { no: 2, key: "similar-current", src: "Alpha beta", tgt: "Current translation" },
        ] };
      };
      ensureSegmentSelected = async (no) => { selectedNo = no; return true; };
      await jumpToTmHit({ type: "TM", doc: "synthetic.docx",
        src: "Alpha beta", tgt: "Original translation", rowNo: null });
      if (corpusCalls !== 1) fail("a loaded-window match on the current row must still search the full corpus");
      if (selectedNo !== 1) fail("TM return jump picked the current similar row instead of the original row: " + selectedNo);
      if (!tmReturnState || tmReturnState.origin.no !== 2)
        fail("return jump must keep the current similar row as its origin");
    } finally {
      loadFullTextCorpus = oldLoadCorpus;
      ensureSegmentSelected = oldEnsure;
      projectInfo.file = oldProjectFile;
      state.current = oldCurrent;
      state.currentLine = oldCurrentLine;
      setSegments(oldSegments);
      clearTmReturn();
    }
  }

  // E403 residual: a loaded-window match on a *different* similar row is also
  // inconclusive when the TM hit names an explicit target outside the window.
  // Multiple same-source rows must not jump to the first weak match.
  {
    const oldSegments = segments;
    const oldProjectFile = projectInfo.file;
    const oldCurrent = state.current;
    const oldCurrentLine = state.currentLine;
    const oldLoadCorpus = loadFullTextCorpus;
    const oldEnsure = ensureSegmentSelected;
    let corpusCalls = 0;
    let selectedNo = 0;
    try {
      projectInfo.file = "synthetic.docx";
      state.current = 0;
      state.currentLine = 0;
      setSegments([
        { key: "similar-near", no: 5, src: "Alpha beta", tgt: "Different translation" },
        { key: "similar-current", no: 7, src: "Alpha beta", tgt: "Current translation" },
      ]);
      loadFullTextCorpus = async () => {
        corpusCalls += 1;
        return { rows: [
          { no: 1, key: "similar-origin", src: "Alpha beta", tgt: "Original translation" },
          { no: 5, key: "similar-near", src: "Alpha beta", tgt: "Different translation" },
          { no: 7, key: "similar-current", src: "Alpha beta", tgt: "Current translation" },
        ] };
      };
      ensureSegmentSelected = async (no) => { selectedNo = no; return true; };
      await jumpToTmHit({ type: "TM", doc: "synthetic.docx",
        src: "Alpha beta", tgt: "Original translation", rowNo: 1 });
      if (corpusCalls !== 1) fail("an explicit target outside the loaded window must trigger full-corpus search");
      if (selectedNo !== 1) fail("TM jump must use the explicit target row, not a weak loaded-window match: " + selectedNo);
    } finally {
      loadFullTextCorpus = oldLoadCorpus;
      ensureSegmentSelected = oldEnsure;
      projectInfo.file = oldProjectFile;
      state.current = oldCurrent;
      state.currentLine = oldCurrentLine;
      setSegments(oldSegments);
      clearTmReturn();
    }
  }

  // E315/E316: a global remote invalidation abandons the current foreground
  // request; it must open a fresh-epoch request and settle the loading UI
  // without requiring the user to re-select the row.
  state.current = 0;
  hits = [];
  hitsError = "";
  hitsLoadingKey = "";
  hitsCache.clear();
  stats().hitsManual = true;
  stats().hitsRequests = [];
  stats().hitsSlots = {};
  hitsLoading = true;
  renderHits();
  const abandonedHits = loadHitsForSegment(segments[0], 0, { force: true });
  await waitFor("abandoned foreground hits request", () => stats().hitsRequests.length === 1);
  const epochBeforeRemote = hitsEpoch;
  const cacheKeyBeforeRemote = hitsCacheKeyFor(segments[0]);
  const eventsBeforeRemote = stats().hitEvents.length;
  scheduleRemoteHitsInvalidation();
  if (hitsEpoch !== epochBeforeRemote + 1) {
    fail("remote invalidation must open a new hits epoch for the current row");
  }
  if (hitsCacheKeyFor(segments[0]) === cacheKeyBeforeRemote) {
    fail("remote invalidation must move the current row to a new cache key/epoch");
  }
  if (hitsCache.size !== 0) fail("remote invalidation must drop the cached workspace hits");
  stats().hitsManual = false;
  await waitFor("self-heal hits request", () => stats().hitsRequests.length >= 2, 5000);
  const remoteEvents = stats().hitEvents.slice(eventsBeforeRemote);
  const selfHealRequestAt = remoteEvents.findIndex((event) => event.type === "request"
    && event.rowId === segments[0].key);
  if (selfHealRequestAt < 0) {
    fail("remote invalidation must reopen a hits request for the current row: " + JSON.stringify(remoteEvents));
  }
  if (!remoteEvents.some((event) => event.type === "invalidate" && event.rowId === segments[0].key)) {
    fail("remote invalidation must clear the current row Engine raw cache: " + JSON.stringify(remoteEvents));
  }
  if (!remoteEvents.some((event) => event.type === "invalidate"
    && event.rowNo === undefined && event.rowId === undefined)) {
    fail("remote invalidation must clear the global Engine raw-hit cache: " + JSON.stringify(remoteEvents));
  }
  if (!remoteEvents.slice(0, selfHealRequestAt).some((event) => event.type === "invalidate")) {
    fail("remote raw-cache invalidation must happen before the self-heal hits request: "
      + JSON.stringify(remoteEvents));
  }
  await waitFor("self-heal hits completion", () => hitsLoading === false && hitsLoadingKey === "", 5000);
  if (hitsError) fail("self-heal hits failed: " + hitsError);
  if (document.querySelector("#hitsLoadingHint").hidden !== true)
    fail("self-heal hits must clear the loading hint");
  await abandonedHits;
  stats().hitsManual = false;

  // E295: a plain foreground selection must NOT clear the Engine raw-hit
  // cache. The prefetcher warms the 60s raw cache for nearby rows; deleting
  // the current row's entry on every switch turns each selection into a cold
  // multi-second server query. Only force/invalidate may clear it.
  state.current = 0;
  hits = [];
  hitsError = "";
  hitsLoading = false;
  hitsLoadingKey = "";
  hitsCache.clear();
  stats().hitsManual = false;
  stats().hitsRequests = [];
  stats().hitsSlots = {};
  stats().hitEvents = [];
  // At this point the runtime fixture is the two-row projection snapshot
  // installed above; select its other row with a fresh hits cache.
  const normalSeg = segments[1];
  normalSeg._detailLoaded = true;
  normalSeg._hitsStartedOnSelect = false;
  selectSegment(normalSeg.no);
  await waitFor("plain selection hits request", () => stats().hitsRequests.length === 1
    && stats().hitsRequests[0].rowId === normalSeg.key);
  await waitFor("plain selection hits completion", () => hitsLoading === false && hitsLoadingKey === "", 5000);
  if (hitsError) fail("plain selection hits failed: " + hitsError);
  const normalEvents = stats().hitEvents.filter((event) => event.rowId === normalSeg.key);
  if (normalEvents.some((event) => event.type === "invalidate")) {
    fail("plain foreground selection must not invalidate the Engine raw-hit cache: " + JSON.stringify(normalEvents));
  }
  if (!normalEvents.some((event) => event.type === "request")) {
    fail("plain foreground selection must still request hits by rowId");
  }

  // E295: background-only loads stay warm too; explicit force/invalidate are
  // the per-row escape hatches and must clear the raw cache before the fetch.
  state.current = 0;
  hits = [];
  hitsError = "";
  hitsLoading = false;
  hitsLoadingKey = "";
  stats().hitsManual = false;
  stats().hitsRequests = [];
  stats().hitsSlots = {};
  const expectRowInvalidateBeforeRequest = (events, label) => {
    const invalidateAt = events.findIndex((event) => event.type === "invalidate" && event.rowId === segments[0].key);
    const requestAt = events.findIndex((event) => event.type === "request" && event.rowId === segments[0].key);
    if (invalidateAt < 0) fail(label + " must clear the Engine raw-hit cache for the row: " + JSON.stringify(events));
    if (requestAt < 0) fail(label + " must still request the row hits: " + JSON.stringify(events));
    if (invalidateAt > requestAt) fail(label + " must invalidate before requesting hits: " + JSON.stringify(events));
  };
  stats().hitEvents = [];
  await loadHitsForSegment(segments[0], 0, { background: true });
  const backgroundEvents = stats().hitEvents.filter((event) => event.rowId === segments[0].key);
  if (backgroundEvents.some((event) => event.type === "invalidate")) {
    fail("background-only hits reload must not invalidate the Engine raw-hit cache: " + JSON.stringify(backgroundEvents));
  }
  if (!backgroundEvents.some((event) => event.type === "request")) fail("background-only reload must still request hits");
  stats().hitEvents = [];
  await loadHitsForSegment(segments[0], 0, { force: true });
  expectRowInvalidateBeforeRequest(stats().hitEvents.filter((event) => event.rowId === segments[0].key),
    "force:true hits load");
  hitsCache.clear();
  stats().hitEvents = [];
  await loadHitsForSegment(segments[0], 0, { invalidate: true });
  expectRowInvalidateBeforeRequest(stats().hitEvents.filter((event) => event.rowId === segments[0].key),
    "invalidate:true hits load");

  // E295/E315: the remote-invalidation gate must clear the global Engine raw
  // cache before the next row's hits request, exactly once. A following load
  // after the gate is consumed must not repeat the global invalidation.
  state.current = 0;
  hits = [];
  hitsError = "";
  hitsLoading = false;
  hitsLoadingKey = "";
  hitsCache.clear();
  stats().hitsManual = false;
  stats().hitsRequests = [];
  stats().hitsSlots = {};
  stats().hitEvents = [];
  scheduleRemoteHitsInvalidation();
  // Drive the gate through an explicit next-row load instead of the current
  // row's timers: cancel those two timers so they cannot fire mid-assertion.
  clearTimeout(remoteHitsInvalidateTimer);
  const pendingRemoteRefresh = hitsRefreshTimers.get(String(segments[0].key));
  if (pendingRemoteRefresh) {
    clearTimeout(pendingRemoteRefresh);
    hitsRefreshTimers.delete(String(segments[0].key));
  }
  stats().hitEvents = [];
  const gateSeg = segments[1];
  gateSeg._detailLoaded = true;
  gateSeg._hitsStartedOnSelect = false;
  await loadHitsForSegment(gateSeg, 1, {});
  const gateEvents = stats().hitEvents.filter((event) => event.rowId === gateSeg.key
    || (event.type === "invalidate" && event.rowNo === undefined && event.rowId === undefined));
  const gateRequestAt = gateEvents.findIndex((event) => event.type === "request" && event.rowId === gateSeg.key);
  if (gateRequestAt < 0) fail("the gated next-row load must request hits: " + JSON.stringify(gateEvents));
  if (!gateEvents.slice(0, gateRequestAt).some((event) => event.type === "invalidate"
    && event.rowNo === undefined && event.rowId === undefined)) {
    fail("the remote gate must clear the global Engine raw cache before the next row request: "
      + JSON.stringify(gateEvents));
  }
  if (hitsBridgeDirty !== false) fail("the remote raw-cache gate must be consumed by the next load");
  hitsCache.clear();
  stats().hitEvents = [];
  await loadHitsForSegment(gateSeg, 1, {});
  const afterGateEvents = stats().hitEvents.filter((event) => event.rowId === gateSeg.key
    || (event.type === "invalidate" && event.rowNo === undefined && event.rowId === undefined));
  if (afterGateEvents.some((event) => event.type === "invalidate")) {
    fail("the consumed remote gate must not clear the raw cache again: " + JSON.stringify(afterGateEvents));
  }
  if (!afterGateEvents.some((event) => event.type === "request" && event.rowId === gateSeg.key)) {
    fail("the load after the consumed gate must still request hits");
  }

  // E321: a same-document refresh may replace the row object while its hits
  // request is pending. The row key/no is still current, so the result must
  // land and the loading UI must settle instead of making filters read [].
  state.current = 0;
  state.currentLine = 0;
  state.hitFilter = "all";
  hits = [];
  hitsError = "";
  hitsLoading = false;
  hitsLoadingKey = "";
  hitsCache.clear();
  stats().hitsManual = true;
  stats().deferNormalizeHits = true;
  stats().hitsRequests = [];
  stats().normalizeHits = [];
  stats().hitEvents = [];
  stats().hitsSlots = {};
  const beforeReplacement = segments[0];
  const pendingSameRow = loadHitsForSegment(beforeReplacement, 0, { force: true });
  await waitFor("same-row pending request", () => stats().hitsRequests.length === 1);
  stats().hitsSlots[beforeReplacement.key] = { status: "done", ok: true, rowId: beforeReplacement.key,
    hits: [] };
  await waitFor("same-row normalize", () => stats().normalizeHits.length === 1);
  applySnapshot({ source: "engine-listRows", current: 0, currentLine: 0, qa: [], project: {},
    segments: segments.map((seg, idx) => idx === 0 ? ({ ...seg }) : seg) });
  if (segments[0] === beforeReplacement) fail("snapshot must replace the row object for this regression");
  const replacementReply = stats().normalizeHits.shift();
  replacementReply.resolve();
  await pendingSameRow;
  if (hitsLoading) fail("same-row replacement left hitsLoading stuck");
  if (hitsLoadingKey) fail("same-row replacement left hitsLoadingKey behind");
  if (hitsError) fail("same-row replacement produced an error: " + hitsError);
  if (!hitsCache.has(hitsCacheKeyFor(segments[0]))) fail("same-row replacement discarded the completed hits result");
  if (document.querySelector("#hitsLoadingHint").hidden !== true)
    fail("same-row replacement left the loading hint visible after completion");
  stats().deferNormalizeHits = false;
  stats().hitsManual = false;

  // E321: a TM jump waiting on the full-text corpus must yield if the user
  // manually selects another row; its late result may not pull them back.
  projectInfo.file = "synthetic.docx";
  state.current = 0;
  state.currentLine = 0;
  const originalLoadCorpus = loadFullTextCorpus;
  const originalEnsureForCancel = ensureSegmentSelected;
  let releaseCorpus = null;
  let ensureCallsAfterCancel = 0;
  loadFullTextCorpus = () => new Promise((resolve) => { releaseCorpus = resolve; });
  ensureSegmentSelected = async (...args) => {
    ensureCallsAfterCancel += 1;
    return typeof args[2] === "function" ? args[2]() : true;
  };
  try {
    const cancelledJump = jumpToTmHit({ type: "TM", doc: "synthetic.docx",
      src: "SOURCE-THAT-IS-NOT-LOADED", tgt: "old target", rowNo: null });
    await waitFor("full-text scan waiting for cancellation", () => !!releaseCorpus);
    state.current = 1;
    releaseCorpus({ rows: [] });
    await cancelledJump;
    if (ensureCallsAfterCancel !== 0) fail("a manually superseded TM jump still called ensureSelected");
    if (state.current !== 1) fail("a manually superseded TM jump moved the current row");
  } finally {
    loadFullTextCorpus = originalLoadCorpus;
    ensureSegmentSelected = originalEnsureForCancel;
    state.current = 0;
  }

  // E282: applySnapshot is shared by same-document refreshes and window slides.
  // It may only replace the hits pane when the snapshot explicitly carries a
  // hits array; a snapshot without hits must leave the visible hits in place.
  // The old unconditional clear painted real hits as a fake empty pane.
  state.current = 0;
  state.currentLine = 0;
  state.hitFilter = "all";
  hitsError = "";
  hitsLoading = false;
  hitsLoadingKey = "";
  const keepHits = [{ type: "TM", res: "tm", doc: "synthetic.docx", rowNo: 1, src: "KEEP-ON-SNAPSHOT", tgt: "keep" }];
  hits = keepHits;
  const snapshotSegments = () => segments.map((seg) => ({ ...seg }));
  const implicitRefresh = applySnapshot({ source: "engine-listRows", current: 0, currentLine: 0,
    qa: [], project: {}, segments: snapshotSegments() });
  if (!implicitRefresh) fail("snapshot without hits was not applied");
  if (hits !== keepHits)
    fail("applySnapshot without a hits field must preserve the visible hits: " + JSON.stringify(hits));
  const snapshotHitList = document.querySelector("#hitList");
  snapshotHitList.children.length = 0;
  snapshotHitList.innerHTML = "";
  renderHits();
  if (snapshotHitList.children.length !== 1)
    fail("applySnapshot without hits must keep the existing hit row painted, not a fake empty pane (rows="
      + snapshotHitList.children.length + ")");
  if (String(snapshotHitList.innerHTML).includes("没有记忆或术语命中"))
    fail("applySnapshot without hits must not render the empty-hits message");
  const explicitHits = [{ type: "TB", res: "tb", doc: "synthetic.docx", rowNo: 1, src: "SNAPSHOT-EXPLICIT", tgt: "explicit" }];
  applySnapshot({ source: "engine-listRows", current: 0, currentLine: 0, qa: [],
    project: {}, segments: snapshotSegments(), hits: explicitHits });
  if (hits !== explicitHits)
    fail("applySnapshot with an explicit hits array must install those hits: " + JSON.stringify(hits));
  snapshotHitList.children.length = 0;
  snapshotHitList.innerHTML = "";
  renderHits();
  if (snapshotHitList.children.length !== 1)
    fail("explicit snapshot hits must reach the rendered pane (rows=" + snapshotHitList.children.length + ")");

  // --- Batch 9C: dictionary snapshot, info collapse, punctuation popover,
  // hits cache lifecycle / selection / filter counts on the live app. ---

  // Dictionary panel: applySnapshot with dictionary:null (the real Engine
  // snapshot shape) must not hide a user-visible dictionary lookup result.
  const dictSection = document.querySelector("#dictSection");
  const dictTermEl = document.querySelector("#dictTerm");
  const dictMeaningEl = document.querySelector("#dictMeaning");
  dictSection.hidden = false;
  dictTermEl.textContent = "USER-LOOKUP";
  dictMeaningEl.textContent = "user meaning";
  applySnapshot({ source: "engine-listRows", current: 0, currentLine: 0, qa: [], project: {},
    segments: snapshotSegments(), dictionary: null });
  if (dictSection.hidden !== false) fail("applySnapshot with dictionary:null must not hide a user dictionary result");
  if (dictTermEl.textContent !== "USER-LOOKUP")
    fail("a snapshot without a dictionary must not clear the user's dictionary card");
  applySnapshot({ source: "engine-listRows", current: 0, currentLine: 0, qa: [], project: {},
    segments: snapshotSegments(), dictionary: { term: "SNAPSHOT-WORD", reading: "reading", meaning: "meaning", source: "Synthetic" } });
  if (dictSection.hidden !== false) fail("a snapshot dictionary keeps the dictionary card visible");
  if (dictTermEl.textContent !== "SNAPSHOT-WORD" || dictMeaningEl.textContent !== "meaning")
    fail("a snapshot dictionary renders into the dictionary card: " + dictTermEl.textContent + "/" + dictMeaningEl.textContent);

  // Info rail + editor-header icon share one collapse state; both toggles work
  // and persist the choice.
  const infoSection = document.querySelector("#infoSection");
  const infoRail = document.querySelector("#infoToggleRail");
  const infoIcon = document.querySelector("#infoToggleIcon");
  applyInfoCollapsed(false);
  if (infoSection.classList.contains("collapsed")) fail("applyInfoCollapsed(false) must expand the info section");
  if (infoRail.getAttribute("aria-expanded") !== "true" || infoIcon.getAttribute("aria-expanded") !== "true")
    fail("both info toggles advertise the expanded state");
  infoRail.fire("click");
  if (!infoSection.classList.contains("collapsed")) fail("the rail toggle must collapse the info section");
  if (infoRail.getAttribute("aria-expanded") !== "false" || infoIcon.getAttribute("aria-expanded") !== "false")
    fail("collapsing via the rail toggle updates both toggle aria states");
  if (localStorage.getItem("serapi:infoCollapsed") !== "1")
    fail("collapsing the info section persists the preference: " + localStorage.getItem("serapi:infoCollapsed"));
  infoIcon.fire("click");
  if (infoSection.classList.contains("collapsed")) fail("the header icon toggle must expand a collapsed info section");
  if (infoRail.getAttribute("aria-expanded") !== "true" || infoIcon.getAttribute("aria-expanded") !== "true")
    fail("expanding via the header icon updates both toggle aria states");
  if (localStorage.getItem("serapi:infoCollapsed") !== "0")
    fail("expanding the info section persists the preference: " + localStorage.getItem("serapi:infoCollapsed"));

  // Punctuation popover: only a pointer inside the (2px padded) glyph box may
  // open it; it is anchored to the glyph rect, not the mouse; the same glyph
  // target stays still; moving off hides; near the viewport edge it clamps;
  // a pane mouseleave schedules a delayed hide that moving onto the popover
  // cancels, and the convert button rewrites the glyph + emits input.
  const originalCreateRange = document.createRange;
  let glyphRect = { left: 400, top: 300, right: 420, bottom: 320, width: 20, height: 20 };
  document.createRange = () => ({ setStart() {}, setEnd() {}, getBoundingClientRect: () => glyphRect });
  const editableAncestor = document.querySelector("#targetEditor");
  const lineParent = {
    closest(selector) {
      if (selector === ".line-text") return lineParent;
      if (selector === ".tag-pill, .punct-overlay") return null;
      if (selector === '[contenteditable="true"]') return editableAncestor;
      return null;
    },
  };
  const fullComma = String.fromCharCode(0xff0c);
  const punctNode = { nodeType: 3, nodeValue: fullComma + "abc", isConnected: true, parentElement: lineParent };
  document.caretPositionFromPoint = () => ({ offsetNode: punctNode, offset: 0 });
  const punctPane = document.querySelector("#codePane");
  const punctTip = document.querySelector("#punctTip");
  punctTip.hidden = true;
  punctTip.style.left = "";
  punctTip.style.top = "";
  punctTip.offsetWidth = 200;
  punctTip.offsetHeight = 80;
  // The nearest caret is still this punctuation node even far away, so the
  // pointer must be gated by the glyph rect before the popover can open.
  punctPane.fire("mousemove", { clientX: 380, clientY: 315 });
  if (punctTip.hidden !== true) fail("mousemove left of the punctuation glyph must not open the popover");
  punctPane.fire("mousemove", { clientX: 410, clientY: 285 });
  if (punctTip.hidden !== true) fail("mousemove above the punctuation glyph must not open the popover");
  if (punctTip.style.left !== "" || punctTip.style.top !== "")
    fail("an out-of-glyph mousemove must not position the popover: " + punctTip.style.left + "/" + punctTip.style.top);
  // Inside the 2px padded left edge the popover opens and is centered on the
  // glyph rect (400 + 20/2 - 200/2 = 310, 300 - 80 - 8 = 212), not the pointer
  // at 398,315 (which would place it at 298,227).
  punctPane.fire("mousemove", { clientX: 398, clientY: 315 });
  if (punctTip.hidden !== false) fail("a pointer inside the padded glyph edge must show the punctuation popover");
  if (punctTip.style.left !== "310px" || punctTip.style.top !== "212px")
    fail("the punctuation popover must be centered on the glyph rect (310px/212px), not the pointer: "
      + punctTip.style.left + "/" + punctTip.style.top);
  if (punctTip.style.left === "298px" || punctTip.style.left === "398px")
    fail("the punctuation popover left must come from the glyph anchor rect, not event.clientX: " + punctTip.style.left);
  const firstLeft = punctTip.style.left;
  const firstTop = punctTip.style.top;
  if (!firstLeft || !firstTop) fail("the punctuation popover is positioned next to the glyph");
  glyphRect = { left: 300, top: 300, right: 310, bottom: 310, width: 10, height: 10 };
  punctPane.fire("mousemove", { clientX: 305, clientY: 305 });
  if (punctTip.style.left !== firstLeft || punctTip.style.top !== firstTop)
    fail("the punctuation popover must stay still while the pointer remains on the same glyph target");
  // Moving off the glyph while the nearest caret is still this punctuation
  // node schedules the delayed hide and closes the popover.
  glyphRect = { left: 800, top: 300, right: 820, bottom: 320, width: 20, height: 20 };
  punctPane.fire("mousemove", { clientX: 405, clientY: 315 });
  await sleep(220);
  if (punctTip.hidden !== true) fail("moving the pointer off the punctuation glyph must hide the popover");
  // Near the viewport edge the anchor-centered popover clamps inside the window
  // (1400 + 10 - 100 = 1310 -> innerWidth 1440 - width 200 - 8 = 1232).
  glyphRect = { left: 1400, top: 800, right: 1420, bottom: 820, width: 20, height: 20 };
  punctPane.fire("mousemove", { clientX: 1405, clientY: 805 });
  if (punctTip.hidden !== false) fail("a pointer inside a near-edge punctuation glyph opens the popover");
  if (punctTip.style.left !== "1232px")
    fail("the popover must clamp inside the right viewport edge at 1232px, got: " + punctTip.style.left);
  if (punctTip.style.top !== "712px")
    fail("the popover must be positioned above the near-bottom glyph at 712px, got: " + punctTip.style.top);
  punctPane.fire("mouseleave");
  punctTip.fire("mouseenter");
  await sleep(280);
  if (punctTip.hidden !== false)
    fail("moving the pointer onto the punctuation popover must cancel the delayed hide");
  const expectedConverted = punctReplacement(fullComma, "full");
  if (!expectedConverted || expectedConverted === fullComma)
    fail("test setup: fullwidth comma needs a halfwidth replacement");
  document.querySelector("#punctConvert").fire("click", { stopPropagation() {} });
  if (punctNode.nodeValue !== expectedConverted + "abc")
    fail("clicking convert must replace the punctuation glyph, got: " + punctNode.nodeValue);
  if (punctTip.hidden !== true) fail("converting punctuation hides the popover");
  delete document.caretPositionFromPoint;
  document.createRange = originalCreateRange;

  // HITS cache lifecycle + selection + filter counts (synthetic rows).
  const selectedHit = { type: "TM", res: "tm", doc: "synthetic.docx", rowNo: 2, src: "SELECTED-TM", tgt: "selected target", rate: 95 };
  const otherHit = { type: "TB", res: "tb", doc: "tb.docx", rowNo: 4, src: "OTHER-TB", tgt: "other target", rate: 100 };
  const cacheSeg = segments[0];
  const secondSeg = segments[1];
  const resetHitLifecycle = () => {
    state.current = 0;
    state.currentLine = 0;
    state.hitFilter = "all";
    state.selectedHit = 0;
    state.selectedHitKey = "";
    hits = [];
    hitsError = "";
    hitsLoading = false;
    hitsLoadingKey = "";
    hitsBridgeDirty = false;
    clearTimeout(hitsAutoRefreshTimer);
    hitsAutoRefreshTimer = 0;
    for (const timer of hitsRefreshTimers.values()) clearTimeout(timer);
    hitsRefreshTimers.clear();
    hitsCache.clear();
    clearTimeout(remoteHitsInvalidateTimer);
    remoteHitsInvalidateTimer = 0;
    stats().hitsManual = false;
    stats().deferNormalizeHits = false;
    stats().normalizeHits = [];
    stats().hitsRequests = [];
    stats().hitsSlots = {};
    stats().hitEvents = [];
    stats().nextHits = null;
  };

  // TM/TB/AR filter counts render into each mini-filter button and the total.
  resetHitLifecycle();
  hits = [
    { type: "TM", res: "tm", doc: "synthetic.docx", rowNo: 2, src: "TM-ONE", tgt: "tm one", rate: 90 },
    { type: "TM", res: "tm", doc: "synthetic.docx", rowNo: 3, src: "TM-TWO", tgt: "tm two", rate: 80 },
    { type: "TB", res: "tb", doc: "tb.docx", rowNo: 4, src: "TB-ONE", tgt: "tb one", rate: 100 },
    { type: "AR", res: "ar", doc: "synthetic.docx", rowNo: 5, src: "AR-ONE", tgt: "ar one", rate: 100 },
  ];
  resetHitsRenderSignature();
  renderHits();
  const hitFilterButtons = document.querySelectorAll("#hitFilters .mini-filter");
  if (hitFilterButtons.length !== 4) fail("hit filter buttons missing: " + hitFilterButtons.length);
  const countHtml = (type) => String((hitFilterButtons.find((btn) => btn.dataset.type === type) || {}).innerHTML || "");
  for (const pair of [["all", "4"], ["TM", "2"], ["TB", "1"], ["AR", "1"]]) {
    const html = countHtml(pair[0]);
    if (html.indexOf("hit-filter-count") < 0 || html.indexOf(">" + pair[1] + "<") < 0)
      fail("TM/TB/AR filter count for " + pair[0] + " should be " + pair[1] + ", got: " + html);
  }
  if (String(document.querySelector("#hitCount").textContent) !== "4")
    fail("hit count should show all 4 visible hits, got: " + document.querySelector("#hitCount").textContent);

  // Cache bound: 24 entries max, oldest evicted first.
  resetHitLifecycle();
  for (let i = 0; i < HITS_CACHE_LIMIT; i += 1) {
    hitsCache.set("synthetic-old-" + i, { hits: [], at: Date.now(), refreshing: false });
  }
  if (hitsCache.size !== HITS_CACHE_LIMIT) fail("test setup: cache should start full at " + HITS_CACHE_LIMIT);
  const cacheKey = hitsCacheKeyFor(cacheSeg);
  stats().nextHits = [selectedHit];
  await loadHitsForSegment(cacheSeg, 0, { force: true });
  if (hitsCache.size !== HITS_CACHE_LIMIT)
    fail("TM/TB cache must stay bounded at " + HITS_CACHE_LIMIT + " entries, got " + hitsCache.size);
  if (hitsCache.has("synthetic-old-0")) fail("the oldest TM/TB cache entry must be evicted when the limit is reached");
  if (!hitsCache.has(cacheKey)) fail("the freshly loaded TM/TB row must be cached");
  clearTimeout(hitsAutoRefreshTimer); hitsAutoRefreshTimer = 0;
  const secondKey = hitsCacheKeyFor(secondSeg);
  state.current = 1;
  stats().nextHits = [otherHit];
  await loadHitsForSegment(secondSeg, 1, { force: true });
  if (hitsCache.size !== HITS_CACHE_LIMIT)
    fail("loading another row must keep the cache bounded at " + HITS_CACHE_LIMIT + ", got " + hitsCache.size);
  if (hitsCache.has("synthetic-old-1")) fail("the second-oldest cache entry is evicted next");
  if (!hitsCache.has(secondKey)) fail("the second loaded row is cached");
  clearTimeout(hitsAutoRefreshTimer); hitsAutoRefreshTimer = 0;

  // Auto-refresh: a focused row schedules a 20s background refresh; firing it
  // reloads background hits and preserves the selected hit identity even when
  // the refreshed list reorders it.
  resetHitLifecycle();
  stats().nextHits = [selectedHit];
  const realSetTimeout = setTimeout;
  const capturedTimers = [];
  setTimeout = (fn, ms) => { capturedTimers.push({ fn, ms }); return realSetTimeout(fn, ms); };
  try {
    await loadHitsForSegment(cacheSeg, 0, { force: true });
  } finally {
    setTimeout = realSetTimeout;
  }
  if (hits.length !== 1 || hits[0].src !== "SELECTED-TM")
    fail("test setup: initial foreground hits should load [selectedHit]");
  if (state.selectedHitKey !== hitIdentity(selectedHit))
    fail("test setup: selected hit key not recorded after load");
  const autoTimer = capturedTimers.find((timer) => timer.ms === HITS_AUTO_REFRESH_MS);
  if (!autoTimer) fail("a loaded/focused row must schedule the " + HITS_AUTO_REFRESH_MS + "ms auto-refresh timer");
  clearTimeout(hitsAutoRefreshTimer); hitsAutoRefreshTimer = 0;
  stats().hitsRequests = [];
  stats().nextHits = [otherHit, selectedHit];
  autoTimer.fn();
  await waitFor("auto-refresh hits request", () => stats().hitsRequests.some((request) => request.rowId === cacheSeg.key), 2000);
  await waitFor("auto-refresh completion", () => hitsLoadingKey === "" && hits.length === 2
    && hitsCache.get(cacheKey) && hitsCache.get(cacheKey).refreshing === false, 4000);
  if (state.selectedHit !== 1 || state.selectedHitKey !== hitIdentity(selectedHit))
    fail("auto-refresh must preserve the selected hit identity when it moves to another index: "
      + state.selectedHit + "/" + state.selectedHitKey);
  clearTimeout(hitsAutoRefreshTimer); hitsAutoRefreshTimer = 0;

  // Cached selection: display the cached list immediately, restore the selected
  // hit by identity across a reorder, and revalidate in the background.
  state.current = 0;
  state.selectedHit = 0;
  state.selectedHitKey = hitIdentity(selectedHit);
  hits = [];
  const reorderedHits = [otherHit, selectedHit];
  hitsCache.set(cacheKey, { hits: reorderedHits, at: Date.now(), refreshing: false });
  stats().hitsRequests = [];
  stats().hitEvents = [];
  stats().hitsSlots = {};
  stats().nextHits = null;
  await loadHitsForSegment(cacheSeg, 0, {});
  if (hits !== reorderedHits) fail("a fresh cached row must display the cached hits immediately");
  if (state.selectedHit !== 1 || state.selectedHitKey !== hitIdentity(selectedHit))
    fail("cached rendering must restore the selected hit by identity across reordering");
  const revalidateTimer = hitsRefreshTimers.get(String(cacheSeg.key || cacheSeg.no));
  if (!revalidateTimer) fail("a cached selection must schedule a background revalidation timer");
  await waitFor("cached-row revalidation request", () => stats().hitsRequests.some((request) => request.rowId === cacheSeg.key), 2000);
  const revalidationEvents = stats().hitEvents.filter((event) => event.rowId === cacheSeg.key);
  const revalidateAt = revalidationEvents.findIndex((event) => event.type === "invalidate" && event.rowId === cacheSeg.key);
  const requestAt = revalidationEvents.findIndex((event) => event.type === "request" && event.rowId === cacheSeg.key);
  if (revalidateAt < 0) fail("background revalidation must clear the Engine raw-hit cache for the row: " + JSON.stringify(revalidationEvents));
  if (requestAt < 0) fail("background revalidation must request hits again: " + JSON.stringify(revalidationEvents));
  if (revalidateAt > requestAt) fail("background revalidation must invalidate before requesting hits");
  await waitFor("cached-row revalidation completion", () => hitsLoadingKey === ""
    && hitsCache.get(cacheKey) && hitsCache.get(cacheKey).refreshing === false, 4000);
  clearTimeout(hitsAutoRefreshTimer); hitsAutoRefreshTimer = 0;

  // E392: 0ms QA is coalesced with cached hits revalidation and detail load.
  // A cached selection must not lint stale cached TB terms immediately; once
  // the fresh hits arrive and detail is ready, one immediate lint runs.
  const hadDetailLoaded = cacheSeg._detailLoaded;
  const originalLintEngine = window.serapiHost.lintEngine;
  const qaLintCalls = [];
  try {
    window.serapiHost.lintEngine = async (payload) => {
      qaLintCalls.push(payload);
      return { ok: true, result: { ok: true, warnings: [] } };
    };
    const cachedQaHit = { type: "TB", res: "Synthetic TB", doc: "tb", rowNo: 2, src: "CACHE-SRC", tgt: "CACHE-TGT", rate: 100 };
    const freshQaHit = { type: "TB", res: "Synthetic TB", doc: "tb", rowNo: 2, src: "FRESH-SRC", tgt: "FRESH-TGT", rate: 100 };
    const cachedQaHit2 = { type: "TB", res: "Synthetic TB", doc: "tb", rowNo: 2, src: "CACHE-SRC-2", tgt: "CACHE-TGT-2", rate: 100 };
    const freshQaHit2 = { type: "TB", res: "Synthetic TB", doc: "tb", rowNo: 2, src: "FRESH-SRC-2", tgt: "FRESH-TGT-2", rate: 100 };
    resetHitLifecycle();
    // Let any immediate/320ms lint timer left over from previous harness
    // sections settle before measuring this block's lint calls.
    await sleep(340);
    qaLintCalls.length = 0;
    state.current = 0;
    cacheSeg._detailLoaded = true;
    hitsCache.set(cacheKey, { hits: [cachedQaHit], at: Date.now(), refreshing: false });
    stats().nextHits = [freshQaHit];
    await loadHitsForSegment(cacheSeg, 0, {});
    await sleep(70);
    if (qaLintCalls.length !== 0)
      fail("cached selection must not lint stale cached TB terms before background revalidation: "
        + JSON.stringify(qaLintCalls.map((call) => call.terms)));
    await waitFor("coalesced cached-selection QA lint", () => qaLintCalls.length >= 1, 4000);
    const cachedTerms = JSON.stringify(qaLintCalls[0].terms || []);
    if (cachedTerms.indexOf("FRESH-SRC") < 0 || cachedTerms.indexOf("CACHE-SRC") >= 0)
      fail("cached-selection QA must use fresh TB terms after revalidation, got " + cachedTerms);
    await sleep(70);
    if (qaLintCalls.length !== 1)
      fail("cached selection must schedule one immediate QA lint after revalidation, got " + qaLintCalls.length);
    clearTimeout(hitsAutoRefreshTimer); hitsAutoRefreshTimer = 0;

    // While detail is still pending, an immediate request is skipped; the
    // detail-ready call runs it with the fresh hits already in place.
    resetHitLifecycle();
    state.current = 0;
    delete cacheSeg._detailLoaded;
    cacheSeg._detailUnavailable = false;
    hitsCache.set(cacheKey, { hits: [cachedQaHit2], at: Date.now(), refreshing: false });
    stats().nextHits = [freshQaHit2];
    qaLintCalls.length = 0;
    await loadHitsForSegment(cacheSeg, 0, {});
    await waitFor("background revalidation with pending detail", () =>
      hitsCache.get(cacheKey) && hitsCache.get(cacheKey).hits[0]
      && hitsCache.get(cacheKey).hits[0].src === "FRESH-SRC-2" && hitsLoadingKey === "", 4000);
    await sleep(80);
    if (qaLintCalls.length !== 0)
      fail("immediate QA must wait for an unfinished detail load, got " + qaLintCalls.length + " lint call(s)");
    cacheSeg._detailLoaded = true;
    scheduleLiveQaLint(cacheSeg, 0);
    await waitFor("detail-ready immediate QA lint", () => qaLintCalls.length >= 1, 1000);
    const detailTerms = JSON.stringify(qaLintCalls[0].terms || []);
    if (detailTerms.indexOf("FRESH-SRC-2") < 0 || detailTerms.indexOf("CACHE-SRC-2") >= 0)
      fail("detail-ready QA must use the revalidated TB terms, got " + detailTerms);
    await sleep(50);
    if (qaLintCalls.length !== 1)
      fail("detail-ready immediate QA must run once, got " + qaLintCalls.length);
    clearTimeout(hitsAutoRefreshTimer); hitsAutoRefreshTimer = 0;
  } finally {
    window.serapiHost.lintEngine = originalLintEngine;
    if (hadDetailLoaded === undefined) delete cacheSeg._detailLoaded;
    else cacheSeg._detailLoaded = hadDetailLoaded;
    cacheSeg._detailUnavailable = false;
  }

  // Expired cache entries are refetched rather than served stale.
  resetHitLifecycle();
  const staleHit = { type: "TM", res: "tm", doc: "synthetic.docx", rowNo: 2, src: "STALE-CACHE", tgt: "stale", rate: 50 };
  const freshHit = { type: "TM", res: "tm", doc: "synthetic.docx", rowNo: 2, src: "FRESH-CACHE", tgt: "fresh", rate: 60 };
  hitsCache.set(cacheKey, { hits: [staleHit], at: Date.now() - HITS_CACHE_TTL_MS - 1, refreshing: false });
  stats().nextHits = [freshHit];
  await loadHitsForSegment(cacheSeg, 0, {});
  if (hits.length !== 1 || hits[0].src !== "FRESH-CACHE")
    fail("an expired TM/TB cache entry must be refetched, not served: " + JSON.stringify(hits.map((hit) => hit.src)));
  clearTimeout(hitsAutoRefreshTimer); hitsAutoRefreshTimer = 0;

  resetHitLifecycle();

  // E282: a real document change (engine URL differs) is the explicit owner
  // that empties the hits pane, the workspace cache and in-flight request
  // tokens, and shows the honest loading state until the new row's hits arrive.
  state.current = 0;
  hits = [{ type: "TM", res: "tm", doc: "synthetic.docx", rowNo: 1, src: "OLD-DOCUMENT-HIT", tgt: "old" }];
  hitsError = "stale-document-error";
  hitsLoading = false;
  hitsLoadingKey = "stale-loading-key";
  hitsCache.clear();
  hitsCache.set(hitsCacheKeyFor(segments[0]), { hits: [{ type: "TM" }], at: Date.now(), refreshing: false });
  stats().hitsRequests = [];
  stats().hitEvents = [];
  stats().hitsSlots = {};
  stats().hitsManual = false;
  stats().deferNormalizeHits = false;
  const oldInfo = window.serapiHost.info;
  window.serapiHost.info = async () => ({ engineUrl: "https://example.test/doc-B" });
  let documentRefreshOk = false;
  try {
    documentRefreshOk = await refreshWorkspaceFromEngine(true);
  } finally {
    window.serapiHost.info = oldInfo;
  }
  if (!documentRefreshOk) fail("document change refresh did not install the new document snapshot");
  if (hits.length !== 0)
    fail("document change must clear the previous document's visible hits: " + JSON.stringify(hits));
  if (hitsCache.size !== 0)
    fail("document change must clear the workspace hits cache, got " + hitsCache.size);
  if (hitsLoading !== true)
    fail("document change must show the honest loading state, not a fake empty hits pane");
  if (hitsError !== "")
    fail("document change must clear the previous document's hits error: " + hitsError);
  if (hitsLoadingKey !== "")
    fail("document change must drop the previous document's loading owner key: " + hitsLoadingKey);
  await waitFor("new-document hits request", () => stats().hitsRequests.some(
    (request) => request.rowId === segments[state.current].key), 5000);
  await waitFor("new-document hits completion", () => hitsLoading === false && hitsLoadingKey === "", 5000);
  if (hitsError) fail("new-document hits load failed: " + hitsError);
  if (document.querySelector("#hitsLoadingHint").hidden !== true)
    fail("new-document hits completion must hide the loading hint");

  // Topbar More menu: the real filter-glue listeners toggle the menu, expose
  // aria-expanded, stay open for clicks inside and close on outside clicks.
  const moreBtn = document.querySelector("#moreBtn");
  const moreMenu = document.querySelector("#moreMenu");
  moreMenu.classList.remove("open");
  moreBtn.setAttribute("aria-expanded", "false");
  moreBtn.fire("click", { stopPropagation() {}, target: moreBtn });
  if (!moreMenu.classList.contains("open")) fail("More button must open the More menu");
  if (moreBtn.getAttribute("aria-expanded") !== "true") {
    fail("More button must report aria-expanded=true while the menu is open");
  }
  const docClickHandlers = document._listeners.click || [];
  const fireDocClick = (target) => {
    for (const handler of docClickHandlers.slice()) {
      handler({ target, preventDefault() {}, stopPropagation() {} });
    }
  };
  fireDocClick({ closest: (selector) => (selector === "#moreMenu" ? moreMenu : null) });
  if (!moreMenu.classList.contains("open")) fail("a click inside the More menu must keep it open");
  fireDocClick({ closest: () => null });
  if (moreMenu.classList.contains("open")) fail("a click outside the More menu must close it");
  moreBtn.fire("click", { stopPropagation() {}, target: moreBtn });
  moreBtn.fire("click", { stopPropagation() {}, target: moreBtn });
  if (moreMenu.classList.contains("open") || moreBtn.getAttribute("aria-expanded") !== "false") {
    fail("a second More-button click must close the menu and reset aria-expanded");
  }

  // Asset query history via the real app wrapper + assets-panel owner:
  // trim, most-recent-first dedupe, skip blanks and keep at most 20 entries.
  localStorage.removeItem("serapi:assetHistory");
  rememberAssetQuery("  alpha  ");
  rememberAssetQuery("beta");
  rememberAssetQuery("alpha");
  rememberAssetQuery("   ");
  const assetHistory = JSON.parse(localStorage.getItem("serapi:assetHistory") || "[]");
  if (assetHistory.length !== 2 || assetHistory[0] !== "alpha" || assetHistory[1] !== "beta") {
    fail("asset query history must trim, dedupe to most recent and skip blanks: "
      + JSON.stringify(assetHistory));
  }
  for (let i = 0; i < 22; i += 1) rememberAssetQuery("q" + i);
  const cappedHistory = JSON.parse(localStorage.getItem("serapi:assetHistory") || "[]");
  if (cappedHistory.length !== 20 || cappedHistory[0] !== "q21" || cappedHistory[19] !== "q2") {
    fail("asset query history must keep the newest 20 unique queries: "
      + cappedHistory.length + " / " + cappedHistory[0] + " / " + cappedHistory[19]);
  }
  localStorage.removeItem("serapi:assetHistory");

  // Dictionary card visibility: the real app owner applies the flag.
  const dictSectionEl = document.querySelector("#dictSection");
  const prevDictCard = uiConfig.show_dict_card;
  uiConfig.show_dict_card = true;
  applyWorkspaceCardVisibility();
  if (dictSectionEl.hidden) fail("show_dict_card=true must reveal #dictSection");
  uiConfig.show_dict_card = false;
  applyWorkspaceCardVisibility();
  if (!dictSectionEl.hidden) fail("show_dict_card=false must hide #dictSection");
  uiConfig.show_dict_card = prevDictCard;
  applyWorkspaceCardVisibility();

  console.log("FILTER_RUNTIME_TEST: PASS (offline only)");
  process.exit(0);
})().catch((err) => {
  console.error("FILTER_RUNTIME_TEST: FAIL");
  console.error(err && err.stack || err);
  process.exit(1);
});
`;

function buildHost(hostStats) {
  const allRows = [];
  for (let no = 1; no <= 250; no += 1) allRows.push(bridgeRow(no));
  hostStats.allRows = allRows;
  const rowStatus = (no) => (hostStats.statusOverrides
    && Object.prototype.hasOwnProperty.call(hostStats.statusOverrides, no))
    ? hostStats.statusOverrides[no] : statusFor(no);
  const nativeFilter = { req: 0, timer: 0, status: 'idle', active: false, rowIds: [], error: '' };
  hostStats.nativeFilter = nativeFilter;
  const NATIVE_TO_NORMALIZED = {
    trConfirmed: 'confirmed', r1Confirmed: 'reviewer1',
    r2Confirmed: 'reviewer2', rejected: 'rejected',
  };
  function nativeKeys(statuses) {
    const wanted = [];
    for (const raw of statuses || []) {
      const normalized = NATIVE_TO_NORMALIZED[raw];
      if (normalized && wanted.indexOf(normalized) < 0) wanted.push(normalized);
    }
    if (!wanted.length) return [];
    const keys = [];
    for (let no = 1; no <= allRows.length; no += 1) {
      if (wanted.indexOf(rowStatus(no)) >= 0) keys.push(no - 1); // 0 基 rowId
    }
    return keys;
  }
  const normalize = (rows) => ({
    synthetic: false,
    source: 'engine-listRows',
    project: { name: 'memoQ', file: '', languages: '', progress: null },
    current: 0,
    currentLine: 0,
    segments: (rows || []).map((row) => ({
      no: Number(row.rowNo), key: String(row.rowId),
      src: String(row.src || ''), tgt: String(row.tgt || ''),
      srcLines: [String(row.src || '')], tgtLines: [String(row.tgt || '')],
      srcTags: [], tgtTags: [], srcRuns: row.srcRuns || [], tgtRuns: row.tgtRuns || [],
      status: String(row.status || 'untranslated'), rate: null, qa: 0,
      speaker: '', locked: false, comments: 0, contextId: '', maxLen: 0,
    })),
    qa: [], hits: [], dictionary: null,
  });
  const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const host = {
    platform: 'win32',
    projectInfo: {},
    info: async () => ({ engineUrl: 'https://example.test/doc-A', version: 'test', build: '2026-12-01' }),
    onEngineEvent() {},
    onWindowState() {},
    showEngine() {},
    applyWindowChrome() {},
    lintEngine: async () => ({ ok: true, result: { ok: true, warnings: [] } }),
    sidecar: {
      call: async (name, params) => {
        if (name === 'workspace.normalize') return { ok: true, result: normalize(params && params.rows) };
        if (name === 'workspace.normalize_segment') {
          const seg = (params && params.segment) || {};
          return { ok: true, result: { ok: true, segment: { ...seg, srcTokens: [], tokens: [] } } };
        }
        if (name === 'workspace.normalize_hits') {
          const raw = params && params.raw;
          const value = typeof raw === 'string' ? JSON.parse(raw) : (raw || {});
          const result = { ok: true, result: { ok: true, hits: value.hits || [] } };
          if (hostStats.deferNormalizeHits) {
            return new Promise((resolve, reject) => hostStats.normalizeHits.push({
              resolve: () => resolve(result), reject,
            }));
          }
          return result;
        }
        if (name === 'write.decide') return { ok: true, result: { ok: true, allowed: true } };
        if (name === 'config.get') return { ok: true, result: {} };
        if (name === 'workspace.snapshot') return { ok: true, result: normalize(allRows) };
        return { ok: true, result: {} };
      },
    },
    invokeEngineApi: async (name, args) => {
      const argv = args || [];
      if (name === 'capabilities') {
        return { ok: true, value: { ok: true, editor: 'new',
          features: { listRows: true, rowStatuses: true, filter: hostStats.filterCapability !== false, tmHits: true },
          reasons: {}, fingerprint: {} } };
      }
      if (name === 'filterReq') {
        hostStats.filterReq += 1;
        hostStats.filterEvents.push('filterReq');
        if (hostStats.nativeFail) {
          return { ok: true, value: { ok: false, err: 'synthetic native filter failure' } };
        }
        const statuses = Array.isArray(argv[4]) ? argv[4].slice() : [];
        nativeFilter.req += 1;
        const req = nativeFilter.req;
        nativeFilter.status = 'pending';
        nativeFilter.active = false;
        nativeFilter.error = '';
        nativeFilter.rowIds = [];
        const keys = nativeKeys(statuses);
        const wait = Array.isArray(hostStats.filterDelay)
          ? (hostStats.filterDelay.shift() || 0) : (hostStats.filterDelay || 0);
        // 旧请求的迟到响应由 req 检查丢弃（与 bridge/filter_workflow.js 一致）。
        nativeFilter.timer = setTimeout(() => {
          if (nativeFilter.req !== req) return;
          nativeFilter.status = 'done';
          nativeFilter.active = true;
          nativeFilter.rowIds = keys.slice();
        }, wait);
        return { ok: true, value: { ok: true, pending: true, req } };
      }
      if (name === 'filterState') {
        hostStats.filterState += 1;
        return { ok: true, value: {
          ok: true, editor: 'new', active: nativeFilter.active,
          rowIds: nativeFilter.rowIds.slice(),
          rowNos: nativeFilter.rowIds.map((id) => id + 1),
          status: nativeFilter.status, error: nativeFilter.error, req: nativeFilter.req,
        } };
      }
      if (name === 'clearFilterReq') {
        hostStats.clearFilterReq += 1;
        hostStats.filterEvents.push('clearFilterReq');
        nativeFilter.req += 1;
        const req = nativeFilter.req;
        nativeFilter.status = 'pending';
        nativeFilter.timer = setTimeout(() => {
          if (nativeFilter.req !== req) return;
          nativeFilter.status = 'done';
          nativeFilter.active = false;
          nativeFilter.rowIds = [];
        }, 10);
        return { ok: true, value: { ok: true, pending: true, req } };
      }
      if (name === 'listRows') {
        hostStats.listRows += 1;
        if (nativeFilter.active) {
          const filteredRows = nativeFilter.rowIds.map((id) => allRows[id]).filter(Boolean);
          return { ok: true, value: { ok: true, rows: filteredRows, total: nativeFilter.rowIds.length,
            cached: filteredRows.length, done: true, error: '', filtered: true } };
        }
        return { ok: true, value: { ok: true, rows: allRows.slice(0, 100), total: allRows.length,
          cached: 100, done: false, error: '', filtered: false } };
      }
      if (name === 'rowStatuses') {
        hostStats.rowStatuses += 1;
        hostStats.filterEvents.push('rowStatuses');
        if (hostStats.statusDelay) await delay(hostStats.statusDelay);
        const ids = argv[0] || [];
        return { ok: true, value: { ok: true, rows: ids.map((id) => {
          const no = Number(id) + 1;
          return { rowId: String(id), rowNo: no, status: rowStatus(no) };
        }) } };
      }
      if (name === 'scanRows') {
        hostStats.scanRows += 1;
        if (hostStats.corpusDelay) await delay(hostStats.corpusDelay);
        return { ok: true, value: { ok: true,
          rows: allRows.map((row) => ({ ...row, status: rowStatus(row.rowNo) })),
          total: allRows.length } };
      }
      if (name === 'windowRows') {
        const start = Number(argv[0]) || 0;
        const count = Number(argv[1]) || 100;
        return { ok: true, value: { ok: true, rows: allRows.slice(start, start + count),
          total: allRows.length, start } };
      }
      if (name === 'rowMeta') {
        return { ok: true, value: { ok: true, progress: { all: 250, completed: 200, percentage: 80,
          unit: 'characters', role: '' }, counts: { all: 250 } } };
      }
      if (name === 'readSegment') {
        const id = String(argv[0]);
        const row = allRows.find((item) => item.rowId === id) || allRows[0];
        return { ok: true, value: { ok: true, rowNo: row.rowNo, rowId: row.rowId,
          srcTokens: [], tokens: [], status: row.status } };
      }
      if (name === 'segmentInfo') {
        return { ok: true, value: { ok: true, contextId: '', originalId: '', comments: [], speaker: '' } };
      }
      if (name === 'invalidateHits') {
        hostStats.hitEvents.push({ type: 'invalidate', rowNo: argv[0], rowId: argv[1] });
        return { ok: true, value: { ok: true, rowId: argv[1] } };
      }
      if (name === 'tmHitsReq') {
        const rowId = String(argv[1]);
        hostStats.hitEvents.push({ type: 'request', rowNo: argv[0], rowId });
        hostStats.hitsRequests.push({ rowNo: argv[0], rowId });
        if (hostStats.failTmHitsRetryRow === rowId) {
          hostStats.failTmHitsRetryCalls = (hostStats.failTmHitsRetryCalls || 0) + 1;
          if (hostStats.failTmHitsRetryCalls >= 2) return { ok: false, value: { ok: false } };
        }
        hostStats.hitsSlots[rowId] = { status: hostStats.hitsManual ? 'pending' : 'done',
          ok: true, rowId, tm: [], tb: [], at: [],
          // Optional synthetic result set for cache/selection tests. Normal
          // flows leave this unset and keep the empty snapshot shape.
          hits: Array.isArray(hostStats.nextHits) ? hostStats.nextHits.slice() : [] };
        return { ok: true, value: { ok: true, rowId } };
      }
      if (name === 'tmHitsPoll') {
        const rowId = String(argv[1]);
        return { ok: true, value: hostStats.hitsSlots[rowId] || { status: 'none', rowId } };
      }
      if (name === 'prefetchHits') return { ok: true, value: { ok: true, rowId: String(argv[1]) } };
      return { ok: true, value: { ok: true } };
    },
  };
  return host;
}

// E282: non-virtual window slides (applySegmentWindow / loadMoreSegments)
// replace the visible data window, so the current row identity may change.
// Old hits must never stay painted on the new current row: the slide clears
// the pane, sets an honest loading state and reloads hits for the new current
// row exactly once. This executes the real segment-list.js module with
// boundary stubs; the full-app TEST_CODE above cannot isolate this owner
// because its normalize stub (like the real sidecar) still returns an explicit
// hits: [] snapshot field, which would mask a missing explicit reset.
function makeWindowHitsHarness() {
  const win = { window: {}, console, JSON, Object, Array, String, Number, Date, Map, Set, Math, Promise };
  win.window = win;
  vm.createContext(win);
  for (const file of ['local-edit-state.js', 'segment-list.js']) {
    vm.runInContext(fs.readFileSync(path.join(WORKSPACE, file), 'utf8'), win);
  }
  const allRows = Array.from({ length: 8 }, (_, i) => ({ rowNo: i + 1, key: 'k' + (i + 1) }));
  const normalizeRow = (row) => ({
    key: row.key, no: row.rowNo,
    tgt: 'new-' + row.rowNo, tgtLines: ['new-' + row.rowNo], status: 'edited',
  });
  let segments = [
    { key: 'k1', no: 1, tgt: 'old-1', tgtLines: ['old-1'], status: 'edited' },
    { key: 'k2', no: 2, tgt: 'old-2', tgtLines: ['old-2'], status: 'edited' },
  ];
  let total = allRows.length;
  const state = { current: 0, currentLine: 0 };
  const events = [];
  let hits = [{ type: 'TM', res: 'tm', doc: 'd', rowNo: 1, src: 'OLD-ROW-HIT', tgt: 'old' }];
  let hitsLoading = false;
  let hitsLoadingKey = 'old-key';
  const loads = [];
  const listEl = {
    dataset: {}, scrollTop: 0, innerHTML: '', addEventListener() {},
    getBoundingClientRect: () => ({ top: 0, bottom: 600 }),
    querySelector: () => null, querySelectorAll: () => [],
  };
  const countEl = { textContent: '' };
  const returnBtn = { hidden: true, textContent: '' };
  const documentStub = {
    querySelector: (selector) => (selector === '#segList' ? listEl : selector === '#segReturn' ? returnBtn : null),
  };
  const dollar = (selector) => (selector === '#segList' ? listEl : selector === '#segReturn' ? returnBtn : countEl);
  win.serapiHost = {
    invokeEngineApi: async (name, args) => {
      assert.strictEqual(name, 'windowRows');
      const start = Math.max(0, Number(args[0]) || 0);
      return { ok: true, value: { ok: true, total, rows: allRows.slice(start, start + 300) } };
    },
    sidecar: {
      call: async (name, payload) => {
        assert.strictEqual(name, 'workspace.normalize');
        return { ok: true, result: { ok: true, segments: (payload.rows || allRows).map(normalizeRow) } };
      },
    },
  };
  const api = win.SerapiSegmentList.create({
    document: documentStub, $: dollar,
    esc: (value) => String(value), state, getSegments: () => segments,
    perfOn: false, perfAdd: () => {}, uiConfig: {}, segRowEstimate: () => 20,
    segWindowThreshold: 500, segWindowOverscan: 100, segRowHeights: {},
    statusClassOf: () => '', statusLabel: (value) => String(value || ''), normalizeStatus: (value) => value,
    applySnapshot: (snapshot) => {
      events.push(['applySnapshot', Number(snapshot.current) || 0]);
      segments = snapshot.segments;
      return true;
    },
    localEditState: win.SerapiLocalEditState,
    saveDraft: () => {}, textProjection: { cleanText: () => ({ lines: [], joined: '' }) },
    loadVirtualBlock: () => {}, scheduleVirtualScroll: () => {}, visibleSegments: () => segments,
    renderEditor: (seg) => events.push(['renderEditor', seg && seg.key]),
    selectSegment: () => {}, loadSegmentDetail: (index) => events.push(['loadSegmentDetail', index]),
    loadHitsForSegment: (seg, index) => {
      loads.push({ key: seg && seg.key, index });
      events.push(['loadHits', seg && seg.key, index]);
      return Promise.resolve();
    },
    getFilterMeta: () => null, getFilterBusy: () => false, getFilterIsActive: () => false,
    getWorkspaceSource: () => 'engine-listRows',
    getHits: () => hits,
    setHits: (value) => { events.push(['setHits', Array.isArray(value) ? value.length : null]); hits = value; },
    getHitsLoading: () => hitsLoading,
    setHitsLoading: (value) => { hitsLoading = !!value; events.push(['setHitsLoading', hitsLoading]); },
    getHitsLoadingKey: () => hitsLoadingKey,
    setHitsLoadingKey: (value) => { hitsLoadingKey = String(value || ''); events.push(['setHitsLoadingKey', hitsLoadingKey]); },
    getVirtualRowsEnabled: () => false,
    getSegWindowState: () => ({}), setSegWindowState: () => {}, getVirtualTotal: () => 0,
    getSegListUserScrollAt: () => 0, setSegListUserScrollAt: () => {},
    getSegProgrammaticScrollUntil: () => 0, setSegProgrammaticScrollUntil: () => {},
    getVirtualPriorityUntil: () => 0, setVirtualPriorityUntil: () => {},
    getDocumentRowTotal: () => total, setDocumentRowTotal: (value) => { total = value; },
  });
  win.requestAnimationFrame = () => 1;
  return {
    api, events, loads, state,
    getSegments: () => segments, getHits: () => hits,
    getHitsLoading: () => hitsLoading, getHitsLoadingKey: () => hitsLoadingKey,
  };
}

async function windowSlideResetsHitsAndReloads() {
  // applySegmentWindow: old current row k1 (row 1) -> window rows 2..8; the
  // anchor row 2 (k2) becomes the new current row at index 0.
  {
    const h = makeWindowHitsHarness();
    const ok = await h.api.applySegmentWindow(1, 2);
    assert.strictEqual(ok, true, 'applySegmentWindow installed the new window');
    const current = h.getSegments()[h.state.current];
    assert.strictEqual(current.key, 'k2', 'the window slide moved the current row to the anchor in the new window');
    assert.ok(Array.isArray(h.getHits()) && h.getHits().length === 0,
      'applySegmentWindow must clear hits that belonged to the old current row (got '
        + JSON.stringify(h.getHits()) + ')');
    assert.strictEqual(h.getHitsLoading(), true,
      'applySegmentWindow must show an honest loading state after clearing hits');
    assert.strictEqual(h.getHitsLoadingKey(), '',
      'applySegmentWindow must release the stale loading owner key');
    assert.deepStrictEqual(h.loads, [{ key: 'k2', index: 0 }],
      'applySegmentWindow must reload hits for the new current row/index exactly once');
    const applyAt = h.events.findIndex((event) => event[0] === 'applySnapshot');
    const clearAt = h.events.findIndex((event) => event[0] === 'setHits' && event[1] === 0);
    const loadingAt = h.events.findIndex((event) => event[0] === 'setHitsLoading' && event[1] === true);
    const loadAt = h.events.findIndex((event) => event[0] === 'loadHits');
    const renderAt = h.events.findIndex((event) => event[0] === 'renderEditor');
    const detailAt = h.events.findIndex((event) => event[0] === 'loadSegmentDetail');
    assert.ok(applyAt >= 0 && clearAt > applyAt,
      'applySegmentWindow clears hits only after the new window snapshot is installed');
    assert.ok(loadingAt > applyAt && loadAt > clearAt,
      'the loading state and hits reload follow the window swap');
    assert.ok(loadAt < renderAt && loadAt < detailAt,
      'applySegmentWindow starts the hits reload before rendering the new row editor/detail');
  }
  // loadMoreSegments: old current row k1 (row 1, window rows 1..2) -> slid
  // window rows 1..8 anchored on the old last row 2 (k2, new index 1).
  {
    const h = makeWindowHitsHarness();
    const ok = await h.api.loadMoreSegments('down');
    assert.strictEqual(ok, true, 'loadMoreSegments installed the slid window');
    const current = h.getSegments()[h.state.current];
    assert.strictEqual(current.key, 'k2', 'loadMoreSegments keeps the anchor row as current (row 2)');
    assert.ok(Array.isArray(h.getHits()) && h.getHits().length === 0,
      'loadMoreSegments must clear hits that belonged to the old current row (got '
        + JSON.stringify(h.getHits()) + ')');
    assert.strictEqual(h.getHitsLoading(), true,
      'loadMoreSegments must show an honest loading state after clearing hits');
    assert.strictEqual(h.getHitsLoadingKey(), '',
      'loadMoreSegments must release the stale loading owner key');
    assert.deepStrictEqual(h.loads, [{ key: 'k2', index: 1 }],
      'loadMoreSegments must reload hits for the new current row/index exactly once');
    const applyAt = h.events.findIndex((event) => event[0] === 'applySnapshot');
    const clearAt = h.events.findIndex((event) => event[0] === 'setHits' && event[1] === 0);
    const loadAt = h.events.findIndex((event) => event[0] === 'loadHits');
    assert.ok(applyAt >= 0 && clearAt > applyAt,
      'loadMoreSegments clears hits only after the snapshot swap');
    assert.ok(loadAt > clearAt, 'loadMoreSegments reloads hits after clearing the stale pane');
  }
}

// Similar floating panel: real similar-overlay.js owner driven through
// synthetic pointer/keyboard events. Covers drag/resize, clamping, geometry
// persistence, collapse/reset, wide-layout toggling and the invariant that
// opening the panel never moves editor focus.
function similarOverlayFloatBehavior() {
  const moduleRoot = { window: {}, console, JSON, Object, Array, String, Number, Math, Promise };
  moduleRoot.window = moduleRoot;
  vm.createContext(moduleRoot);
  vm.runInContext(fs.readFileSync(path.join(WORKSPACE, 'similar-overlay.js'), 'utf8'), moduleRoot);

  function makeStorage() {
    const data = new Map();
    return {
      data,
      getItem(key) { return data.has(key) ? data.get(key) : null; },
      setItem(key, value) { data.set(key, String(value)); },
      removeItem(key) { data.delete(key); },
    };
  }
  function makeEnv(options) {
    const opts = options || {};
    const storage = opts.storage || makeStorage();
    const width = opts.width || 1200;
    const height = opts.height || 800;
    const windowListeners = {};
    const docListeners = {};
    const focusCalls = [];
    const renderCalls = [];
    const els = {};
    function makeEl(name) {
      const classes = new Set();
      const listeners = {};
      const style = {};
      Object.defineProperty(style, 'cssText', {
        get() { return style._cssText || ''; },
        set(value) {
          style._cssText = String(value || '');
          if (!value) ['left', 'top', 'right', 'bottom', 'width', 'height'].forEach((key) => { delete style[key]; });
        },
      });
      const el = {
        name, hidden: false, textContent: '', style, dataset: {}, attributes: {},
        classList: {
          add(name2) { classes.add(name2); },
          remove(name2) { classes.delete(name2); },
          toggle(name2, on) {
            const value = on === undefined ? !classes.has(name2) : !!on;
            if (value) classes.add(name2); else classes.delete(name2);
            return value;
          },
          contains(name2) { return classes.has(name2); },
        },
        addEventListener(type, fn) { (listeners[type] = listeners[type] || []).push(fn); },
        fire(type, event) {
          for (const fn of (listeners[type] || []).slice()) {
            fn(Object.assign({ type, target: el, preventDefault() {}, stopPropagation() {} }, event || {}));
          }
        },
        setAttribute(name2, value) { el.attributes[name2] = String(value); },
        getAttribute(name2) {
          return Object.prototype.hasOwnProperty.call(el.attributes, name2) ? el.attributes[name2] : null;
        },
        focus() { focusCalls.push(name); },
        contains(node) { return node === el; },
        getBoundingClientRect() {
          const num = (value, fallback) => {
            if (value === undefined || value === '') return fallback;
            const parsed = parseFloat(value);
            return Number.isFinite(parsed) ? parsed : fallback;
          };
          const left = num(style.left, 0);
          const top = num(style.top, 0);
          const w = num(style.width, 600);
          const h = num(style.height, 400);
          return { left, top, width: w, height: h, right: left + w, bottom: top + h };
        },
      };
      return el;
    }
    ['#similarToggle', '#similarOverlay', '#similarClose', '#similarCollapse', '#similarReset', '#similarDrag', '#similarResize']
      .forEach((selector) => { els[selector] = makeEl(selector); });
    els['#similarOverlay'].hidden = true;
    els['#similarCollapse'].textContent = '—';
    const editor = makeEl('editor');
    const documentStub = {
      activeElement: editor,
      querySelector(selector) { return els[selector] || null; },
      addEventListener(type, fn) { (docListeners[type] = docListeners[type] || []).push(fn); },
      fireKey(key) {
        for (const fn of (docListeners.keydown || []).slice()) fn({ key, preventDefault() {} });
      },
    };
    const win = {
      innerWidth: width,
      innerHeight: height,
      addEventListener(type, fn) { (windowListeners[type] = windowListeners[type] || []).push(fn); },
      fireResize(nextWidth, nextHeight) {
        win.innerWidth = nextWidth;
        win.innerHeight = nextHeight;
        for (const fn of (windowListeners.resize || []).slice()) fn({ type: 'resize' });
      },
    };
    const api = moduleRoot.window.SerapiSimilarOverlay.create({
      document: documentStub,
      window: win,
      storage,
      renderSimilar: () => renderCalls.push(1),
    });
    api.init();
    return { api, storage, win, document: documentStub, editor, els, focusCalls, renderCalls };
  }

  // --- Drag, clamping, persistence and never stealing focus -----------------
  {
    const env = makeEnv();
    const drawer = env.els['#similarOverlay'];
    const toggle = env.els['#similarToggle'];
    const drag = env.els['#similarDrag'];
    assert.strictEqual(toggle.getAttribute('aria-expanded'), 'false', 'similar toggle starts collapsed');
    assert.strictEqual(drawer.hidden, true, 'similar drawer starts hidden');

    toggle.fire('click');
    assert.strictEqual(drawer.hidden, false, 'clicking the toggle opens the similar drawer');
    assert.strictEqual(env.renderCalls.length, 1, 'opening renders similar results through the owner');
    assert.strictEqual(toggle.getAttribute('aria-expanded'), 'true');
    assert.ok(toggle.classList.contains('active'), 'open toggle is marked active');
    assert.deepStrictEqual(env.focusCalls, [], 'opening the similar drawer never calls focus()');
    assert.strictEqual(env.document.activeElement, env.editor, 'editor focus stays where it was');

    drag.fire('pointerdown', { button: 0, clientX: 120, clientY: 120, pointerId: 1 });
    drag.fire('pointermove', { clientX: 220, clientY: 200 });
    assert.strictEqual(drawer.style.left, '100px', 'dragging moves the panel by the pointer delta');
    assert.strictEqual(drawer.style.top, '80px');
    assert.strictEqual(drawer.style.right, 'auto', 'a dragged panel detaches from the right edge');
    assert.strictEqual(drawer.style.bottom, 'auto');
    drag.fire('pointerup', {});
    let saved = JSON.parse(env.storage.getItem('serapi:similarFloat'));
    assert.deepStrictEqual(saved, { left: 100, top: 80, width: 600, height: 400 },
      'pointerup persists the rounded panel geometry');

    // Clamp to both viewport edges while dragging.
    drag.fire('pointerdown', { button: 0, clientX: 150, clientY: 130, pointerId: 1 });
    drag.fire('pointermove', { clientX: -500, clientY: -500 });
    assert.strictEqual(drawer.style.left, '8px', 'dragging past the left/top edges clamps to the 8px margin');
    assert.strictEqual(drawer.style.top, '8px');
    drag.fire('pointermove', { clientX: 5000, clientY: 5000 });
    assert.strictEqual(drawer.style.left, '592px', 'dragging past the right edge clamps to viewport - width - margin');
    assert.strictEqual(drawer.style.top, '392px', 'dragging past the bottom edge clamps to viewport - height - margin');
    drag.fire('pointerup', {});
    saved = JSON.parse(env.storage.getItem('serapi:similarFloat'));
    assert.deepStrictEqual(saved, { left: 592, top: 392, width: 600, height: 400 },
      'clamped geometry is what gets persisted');

    // A drag started on a button inside the header must be ignored.
    drag.fire('pointerdown', {
      button: 0, clientX: 50, clientY: 50, pointerId: 1,
      target: { closest: (selector) => (selector === 'button' ? {} : null) },
    });
    drag.fire('pointermove', { clientX: 300, clientY: 300 });
    assert.strictEqual(drawer.style.left, '592px', 'a drag on a header button does not move the panel');

    // Collapse state persists and the toggle label follows it.
    const collapse = env.els['#similarCollapse'];
    collapse.fire('click');
    assert.ok(drawer.classList.contains('collapsed'), 'collapse marks the drawer collapsed');
    assert.strictEqual(collapse.textContent, '□');
    assert.strictEqual(JSON.parse(env.storage.getItem('serapi:similarFloat')).collapsed, true,
      'the collapsed flag is persisted');
    collapse.fire('click');
    assert.ok(!drawer.classList.contains('collapsed'), 'clicking again expands the drawer');
    assert.strictEqual(collapse.textContent, '—');
    assert.strictEqual(drawer.style.left, '592px', 'expanding re-applies the saved geometry');

    // Reset forgets the saved geometry and restores the default placement.
    env.els['#similarReset'].fire('click');
    assert.strictEqual(env.storage.getItem('serapi:similarFloat'), null, 'reset removes the persisted float state');
    assert.strictEqual(drawer.style.left, '', 'reset clears the inline geometry');
    assert.ok(!drawer.classList.contains('collapsed'), 'reset clears the collapsed state');
    assert.ok(drawer.classList.contains('wide'), 'a wide viewport re-applies the wide layout after reset');
    assert.strictEqual(env.renderCalls.length, 2, 'reset re-renders similar results');

    // Resize from the handle: clamps to the viewport, toggles wide at 540px and
    // persists the resulting geometry on pointerup.
    const resize = env.els['#similarResize'];
    resize.fire('pointerdown', { button: 0, clientX: 600, clientY: 400, pointerId: 1 });
    resize.fire('pointermove', { clientX: 400, clientY: 400 });
    assert.strictEqual(drawer.style.width, '400px', 'resize follows the pointer delta');
    assert.ok(!drawer.classList.contains('wide'), 'a narrow panel drops the wide list/detail layout');
    resize.fire('pointermove', { clientX: 900, clientY: 400 });
    assert.strictEqual(drawer.style.width, '900px');
    assert.ok(drawer.classList.contains('wide'), 'a resize past 540px switches to the wide layout');
    resize.fire('pointermove', { clientX: 3000, clientY: 3000 });
    assert.strictEqual(drawer.style.width, '1184px', 'resize width clamps to the viewport');
    assert.strictEqual(drawer.style.height, '784px', 'resize height clamps to the viewport');
    resize.fire('pointerup', {});
    saved = JSON.parse(env.storage.getItem('serapi:similarFloat'));
    assert.strictEqual(saved.width, 1184);
    assert.strictEqual(saved.height, 784);
    resize.fire('pointerdown', { button: 0, clientX: 600, clientY: 400, pointerId: 1 });
    resize.fire('pointermove', { clientX: -5000, clientY: -5000 });
    assert.strictEqual(drawer.style.width, '380px', 'resize width never goes below 380px');
    assert.strictEqual(drawer.style.height, '240px', 'resize height never goes below 240px');
    resize.fire('pointerup', {});

    // Escape only closes when focus is inside the floating panel; editing focus
    // in the workspace must not dismiss it.
    env.document.activeElement = env.editor;
    env.document.fireKey('Escape');
    assert.strictEqual(drawer.hidden, false, 'Escape with editor focus leaves the similar panel open');
    env.document.activeElement = drawer;
    env.document.fireKey('Escape');
    assert.strictEqual(drawer.hidden, true, 'Escape inside the similar panel closes it');
    assert.strictEqual(toggle.getAttribute('aria-expanded'), 'false');
    assert.deepStrictEqual(env.focusCalls, [], 'drag/resize/collapse/reset never call focus() on any panel element');
  }

  // --- Saved geometry restores, and out-of-bounds saved values clamp --------
  {
    const storage = makeStorage();
    const first = makeEnv({ storage, width: 1000, height: 700 });
    const drag = first.els['#similarDrag'];
    first.els['#similarToggle'].fire('click');
    drag.fire('pointerdown', { button: 0, clientX: 120, clientY: 120, pointerId: 1 });
    drag.fire('pointermove', { clientX: 220, clientY: 180 });
    drag.fire('pointerup', {});
    const restored = makeEnv({ storage, width: 1000, height: 700 });
    restored.els['#similarToggle'].fire('click');
    const drawer = restored.els['#similarOverlay'];
    assert.strictEqual(drawer.style.left, '100px', 'a new session restores the saved left position');
    assert.strictEqual(drawer.style.top, '60px', 'a new session restores the saved top position');
    assert.strictEqual(drawer.style.width, '600px');
    assert.strictEqual(drawer.style.height, '400px');
    assert.strictEqual(drawer.style.right, 'auto', 'restored geometry is absolutely positioned');
    assert.strictEqual(restored.renderCalls.length, 1, 'restoring geometry still renders the results');

    const clampedStorage = makeStorage();
    clampedStorage.setItem('serapi:similarFloat', JSON.stringify({
      left: 5000, top: -100, width: 300, height: 100, collapsed: true,
    }));
    const clamped = makeEnv({ storage: clampedStorage, width: 1000, height: 700 });
    clamped.els['#similarToggle'].fire('click');
    const clampedDrawer = clamped.els['#similarOverlay'];
    assert.strictEqual(clampedDrawer.style.left, '392px', 'saved left clamps back inside the viewport');
    assert.strictEqual(clampedDrawer.style.top, '8px', 'saved negative top clamps to the margin');
    assert.strictEqual(clampedDrawer.style.width, '600px', 'tiny saved widths restore as the default width');
    assert.strictEqual(clampedDrawer.style.height, '', 'a collapsed panel restores without an inline height');
    assert.ok(clampedDrawer.classList.contains('collapsed'), 'the saved collapsed state restores');
    assert.strictEqual(clamped.els['#similarCollapse'].textContent, '□');
    clamped.els['#similarCollapse'].fire('click');
    assert.ok(!clampedDrawer.classList.contains('collapsed'));
    assert.strictEqual(clampedDrawer.style.height, '400px', 'expanding a restored collapsed panel applies the clamped height');
  }

  // --- Window resize re-clamps the floating panel ----------------------------
  {
    const storage = makeStorage();
    storage.setItem('serapi:similarFloat', JSON.stringify({ left: 5000, top: 5000, width: 700, height: 500 }));
    const env = makeEnv({ storage, width: 1200, height: 800 });
    env.els['#similarToggle'].fire('click');
    const drawer = env.els['#similarOverlay'];
    assert.strictEqual(drawer.style.left, '492px', 'opening clamps saved-offscreen geometry to the current viewport');
    assert.strictEqual(drawer.style.top, '292px');
    env.win.fireResize(800, 600);
    assert.strictEqual(drawer.style.left, '92px', 'shrinking the window re-clamps the panel left position');
    assert.strictEqual(drawer.style.top, '92px', 'shrinking the window re-clamps the panel top position');
    assert.strictEqual(drawer.style.width, '700px', 'the panel width is preserved when it still fits');
    assert.deepStrictEqual(env.focusCalls, [], 'window resize re-clamping never steals focus');
  }
}

function main() {
  const layout = buildContext();
  const hostStats = {
    rowStatuses: 0, scanRows: 0, statusDelay: 0, corpusDelay: 0,
    filterReq: 0, filterState: 0, clearFilterReq: 0, listRows: 0,
    filterEvents: [],
    filterDelay: 0, nativeFail: false, filterCapability: true,
    hitsRequests: [], hitsSlots: {}, hitsManual: false, hitEvents: [],
    deferNormalizeHits: false, normalizeHits: [],
    failTmHitsRetryRow: null, failTmHitsRetryCalls: 0,
    statusOverrides: {},
  };
  const localValues = new Map();
  const localStorageStub = {
    getItem: (key) => (localValues.has(key) ? localValues.get(key) : null),
    setItem: (key, value) => { localValues.set(key, String(value)); },
    removeItem: (key) => { localValues.delete(key); },
  };
  const context = {
    console,
    process,
    window: null,
    document: layout.document,
    location: { pathname: '/memoqweb/editor/projects/p/docs/d', search: '', hash: '',
      href: 'https://example.test/memoqweb/editor/projects/p/docs/d',
      origin: 'https://example.test', host: 'example.test' },
    localStorage: localStorageStub,
    sessionStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    navigator: { clipboard: { writeText: async () => {} } },
    performance: { now: () => Number(Date.now()) },
    requestAnimationFrame: (cb) => setTimeout(cb, 0),
    cancelAnimationFrame: (id) => clearTimeout(id),
    setInterval: () => 0,
    clearInterval: () => {},
    setTimeout,
    clearTimeout,
    URL,
    URLSearchParams,
    Blob: function Blob() {},
    Event: function SyntheticEvent(type, options) {
      this.type = type;
      this.bubbles = !!(options && options.bubbles);
    },
    FileReader: function FileReader() { this.readAsDataURL = () => {}; },
    ResizeObserver: function ResizeObserver() { this.observe = () => {}; this.unobserve = () => {}; this.disconnect = () => {}; },
    MutationObserver: function MutationObserver() { this.observe = () => {}; this.disconnect = () => {}; },
    Highlight: function Highlight() {},
    CSS: { highlights: { set() {}, delete() {}, get() { return null; } } },
    getSelection: () => null,
    XMLHttpRequest: function XMLHttpRequest() {},
    addEventListener() {},
    removeEventListener() {},
    dispatchEvent() { return true; },
    innerWidth: 1440,
    innerHeight: 900,
    devicePixelRatio: 1,
    scrollTo() {},
    focus() {},
    matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
    crypto: { getRandomValues: (arr) => arr },
  };
  context.window = context;
  context.__hostStats = hostStats;
  context.__makeHost = () => buildHost(hostStats);
  context.__layout = layout;

  const scripts = ['async-core.js', 'store-core.js', 'tag-core.js', 'tag-write-plan.js', 'row-core.js', 'editor-dom-core.js', 'persistence-core.js', 'cache-core.js', 'error-core.js', 'clipboard-core.js', 'hits-core.js', 'hits-view.js', 'hits-detail.js', 'target-selection.js', 'tag-render.js', 'local-edit-state.js', 'segment-list.js', 'engine-sync.js', 'segment-select.js', 'tag-profile-ui.js', 'editor-render.js', 'write-back.js', 'filter-glue.js', 'workspace-panels.js', 'boot-glue.js', 'filter-view.js', 'qa-view.js', 'qa-focus.js', 'qa-intelligence.js', 'term-editor.js', 'term-highlight.js', 'similar-view.js', 'settings-view.js', 'settings-word-limits.js', 'font-settings.js', 'window-background.js', 'jump-dialog.js', 'settings-actions.js', 'tag-projection.js', 'similar-overlay.js', 'overlay-bindings.js', 'home-view.js', 'concordance-view.js', 'punctuation-core.js', 'punctuation-view.js', 'task-picker.js', 'target-caret.js', 'target-edit.js', 'autosave-manager.js', 'document-switch.js', 'workspace-splitter.js', 'status-authority.js', 'engine-events.js', 'ui-config.js', 'workspace-preferences.js', 'filter-native.js', 'hit-menu.js', 'filter-run.js', 'hits-manager.js', 'row-switch-orchestrator.js', 'segment-detail.js', 'confirm-coordinator.js', 'status-sync.js', 'page-meta.js', 'virtual-block.js', 'confirm-dialog.js', 'editor-insert.js', 'f9-insert.js', 'hit-insert.js', 'editor-input.js', 'editor-actions.js', 'inline-assist-core.js', 'inline-assist-v2-core.js', 'inline-assist-v3-core.js', 'inline-assist-v3.js', 'inline-assist.js', 'onboarding-tour.js', 'update-center.js', 'assets-core.js', 'asset-capture.js', 'assets-panel.js', 'autoreplace.js', 'filter-query.js', 'full-filter.js', 'run-lines.js',
    'tag-profile.js', 'similar-patterns.js', 'similar.js', 'app.js']
    .map((name) => fs.readFileSync(path.join(WORKSPACE, name), 'utf8')).join('\n;\n');
  // 在 app.js 的同一作用域里注入 host stub 与运行时用例。
  const install = `
window.serapiHost = __makeHost();
window.serapiI18n = undefined;
`;
  const source = scripts + '\n;\n' + install + '\n;\n' + TEST_CODE;
  vm.createContext(context);
  try {
    vm.runInContext(source, context, { filename: 'workspace-app-runtime.js' });
  } catch (err) {
    console.error('FILTER_RUNTIME_TEST: FAIL');
    console.error(err && err.stack || err);
    process.exit(1);
  }
}

windowSlideResetsHitsAndReloads().then(() => similarOverlayFloatBehavior()).then(() => main()).catch((err) => {
  console.error('FILTER_RUNTIME_TEST: FAIL');
  console.error(err && err.stack || err);
  process.exit(1);
});
