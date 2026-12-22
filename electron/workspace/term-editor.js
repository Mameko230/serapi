/* Term editor dialog + term-* events. Host/DOM/actions are injected. */
(function () {
  if (window.SerapiTermEditor) return;

  function create(deps) {
    const document = deps.document;
    const esc = deps.esc;
    const toast = deps.toast;
    const state = deps.state;
    const nextTermReq = deps.nextTermReq;
    const termBaseDisplayName = deps.termBaseDisplayName;
    const readQuickTermMemory = deps.readQuickTermMemory;
    const rememberQuickTerm = deps.rememberQuickTerm;
    const selectedTextIn = deps.selectedTextIn;
    const paneSelectionMemory = deps.paneSelectionMemory;
    const getSegments = deps.getSegments;
    const getHits = deps.getHits;
    const setHits = deps.setHits;
    const getTermBaseNames = deps.getTermBaseNames;
    const getTbDetailPending = deps.getTbDetailPending;
    const getTermDeletePending = deps.getTermDeletePending;
    const setTermDeletePending = deps.setTermDeletePending;
    const selectHits = deps.selectHits;
    const renderHits = deps.renderHits;
    const renderHitDetail = deps.renderHitDetail;
    const scheduleTermHighlights = deps.scheduleTermHighlights;
    const clearPaneSelections = deps.clearPaneSelections;
    const afterTermMutation = deps.afterTermMutation;

    let termPending = null;
    let termQuickContext = null;
    let termEditing = null;
    function termBridgeBlocked() {
      const get = deps.getBridgeStatus;
      const bh = typeof get === "function" ? get() : null;
      if (bh && (["failed", "timeout", "degraded"].includes(String(bh.state || ""))
          || (Number(bh.adapterSchema || 0) > 0 && Number(bh.adapterSchema) !== 1))) {
        toast("Bridge 未就绪：已禁用术语写入，请刷新或重载 Engine Tab");
        return true;
      }
      return false;
    }

function termAddErrorText(raw, fallback) {
  const text = String(raw || fallback || "unknown").trim();
  if (/术语已存在|already\s+exists?|already\s+present|duplicate|exists?\s+already|term.*exist|已存在|既に存在|már\s+létezik/i.test(text)) {
    return "术语已存在";
  }
  return "添加失败：" + text;
}

function setTermStatus(text, error) {
  const el = document.querySelector("#termStatus");
  if (!el) return;
  el.textContent = String(text || "");
  el.classList.toggle("error", !!error);
}

function closeTermEditor() {
  const overlay = document.querySelector("#termOverlay");
  if (overlay) overlay.hidden = true;
  termPending = null;
  termQuickContext = null;
  termEditing = null;
}

function setTermMode(editing) {
  const title = document.querySelector("#termTitle");
  const submit = document.querySelector("#termSubmit");
  const base = document.querySelector("#termBase");
  if (title) title.textContent = editing ? "编辑术语" : "添加术语";
  if (submit) submit.textContent = editing ? "保存修改" : "添加到术语库";
  if (base) base.disabled = !!editing;
}

async function openTermEdit(tbGuid, entryId, fallback) {
  const overlay = document.querySelector("#termOverlay");
  if (!overlay || !tbGuid || entryId === undefined || entryId === null || entryId === "") {
    toast("缺少术语条目信息，无法编辑");
    return;
  }
  overlay.hidden = false;
  termEditing = { tbGuid: String(tbGuid), entryId: String(entryId), readOnly: false };
  setTermMode(true);
  const select = document.querySelector("#termBase");
  const tbLabel = termBaseDisplayName(fallback) || (fallback && fallback.tbName) || "术语库";
  if (select) select.innerHTML = `<option value="${esc(String(tbGuid))}">${esc(tbLabel)}</option>`;
  document.querySelector("#termSource").value = String(fallback && fallback.src || "");
  document.querySelector("#termTarget").value = String(fallback && fallback.tgt || "");
  for (const id of ["#termSourceDef", "#termTargetDef", "#termSourceExample", "#termTargetExample"]) {
    const el = document.querySelector(id);
    if (el) el.value = "";
  }
  setTermStatus("正在读取术语条目…");
  const req = nextTermReq();
  termPending = { kind: "entry", req, tbGuid: String(tbGuid), entryId: String(entryId) };
  try {
    const reply = await window.serapiHost.invokeEngineApi("termEntryReq", [req, {
      tbGuid: String(tbGuid), entryId: String(entryId),
    }]);
    if (!reply || !reply.ok) setTermStatus("读取术语条目失败", true);
  } catch (err) {
    setTermStatus("读取术语条目失败：" + String(err && err.message || err), true);
  }
}

function renderTermBases(items, selected) {
  const select = document.querySelector("#termBase");
  if (!select) return;
  const list = Array.isArray(items) ? items : [];
  select.innerHTML = list.map((item) => {
    const label = String(item.name || item.guid || "");
    const readonly = item.readOnly ? "（只读）" : "";
    return `<option value="${esc(item.guid || "")}">${esc(label + readonly)}</option>`;
  }).join("");
  const memory = readQuickTermMemory();
  const preferred = memory && list.some((item) => String(item.guid || "") === String(memory.guid))
    ? memory.guid : selected;
  if (preferred) select.value = String(preferred);
  if (!list.length) setTermStatus("没有可用的 memoQ 术语库", true);
}

async function openTermEditor() {
  const overlay = document.querySelector("#termOverlay");
  if (!overlay) return;
  const source = selectedTextIn(".source-text") || paneSelectionMemory.source;
  const target = selectedTextIn(".target-text") || paneSelectionMemory.target;
  document.querySelector("#termSource").value = source;
  document.querySelector("#termTarget").value = target;
  for (const id of ["#termSourceDef", "#termTargetDef", "#termSourceExample", "#termTargetExample"]) {
    const el = document.querySelector(id);
    if (el) el.value = "";
  }
  termEditing = null;
  setTermMode(false);
  const select = document.querySelector("#termBase");
  if (select) { select.disabled = false; select.innerHTML = '<option value="">正在读取术语库…</option>'; }
  setTermStatus("正在读取当前项目的术语库…");
  overlay.hidden = false;
  const req = nextTermReq();
  termPending = { kind: "context", req };
  try {
    const reply = await window.serapiHost.invokeEngineApi("termContextReq", [req]);
    if (!reply || !reply.ok) setTermStatus("读取术语库失败：" + String(reply && (reply.error || reply.value && reply.value.err) || "unknown"), true);
  } catch (err) {
    setTermStatus("读取术语库失败：" + String(err && err.message || err), true);
  }
  document.querySelector("#termSource")?.focus();
}

async function submitTermAdd() {
  if (termBridgeBlocked()) return;
  const source = String((document.querySelector("#termSource") || {}).value || "").trim();
  const target = String((document.querySelector("#termTarget") || {}).value || "").trim();
  const tbGuid = String((document.querySelector("#termBase") || {}).value || "").trim();
  if (!source || !target) { setTermStatus("原文术语和译文术语都需要填写", true); return; }
  if (!tbGuid) { setTermStatus("请选择目标术语库", true); return; }
  const params = {
    source, target, tbGuid,
    sourceDefinition: String((document.querySelector("#termSourceDef") || {}).value || "").trim(),
    targetDefinition: String((document.querySelector("#termTargetDef") || {}).value || "").trim(),
    sourceExample: String((document.querySelector("#termSourceExample") || {}).value || "").trim(),
    targetExample: String((document.querySelector("#termTargetExample") || {}).value || "").trim(),
  };
  const req = nextTermReq();
  if (termEditing) {
    termPending = { kind: "edit", req };
    setTermStatus("正在保存术语修改…");
    try {
      const reply = await window.serapiHost.invokeEngineApi("termEditReq", [req, {
        tbGuid: termEditing.tbGuid, entryId: termEditing.entryId,
        source: params.source, target: params.target,
        sourceDefinition: params.sourceDefinition, targetDefinition: params.targetDefinition,
        sourceExample: params.sourceExample, targetExample: params.targetExample,
      }]);
      if (!reply || !reply.ok) {
        setTermStatus("保存失败：" + String(reply && (reply.error || reply.value && reply.value.err) || "unknown"), true);
        termPending = null;
      }
    } catch (err) {
      setTermStatus("保存失败：" + String(err && err.message || err), true);
      termPending = null;
    }
    return;
  }
  termPending = { kind: "add", req };
  setTermStatus("正在写入 memoQ 术语库…");
  try {
    const reply = await window.serapiHost.invokeEngineApi("termAddReq", [req, params]);
    if (!reply || !reply.ok) {
      setTermStatus(termAddErrorText(reply && (reply.error || reply.value && reply.value.err)), true);
      termPending = null;
    }
  } catch (err) {
    setTermStatus(termAddErrorText(err && err.message), true);
    termPending = null;
  }
}

async function quickAddTerm() {
  if (termBridgeBlocked()) return;
  const source = selectedTextIn(".source-text") || paneSelectionMemory.source;
  const target = selectedTextIn(".target-text") || paneSelectionMemory.target;
  if (!source || !target) {
    if (source || target) {
      toast(source ? "已记住原文，请在译文选中对应术语" : "已记住译文，请在原文选中对应术语");
      openTermEditor();
      return;
    }
    toast("Ctrl+Q：请分别在原文和译文里选中术语");
    return;
  }
  const memory = readQuickTermMemory();
  if (!memory || !memory.guid) {
    // First Ctrl+Q must not guess memoQ's primary termbase. Open the normal
    // term editor so the user explicitly chooses; a successful add remembers it.
    toast("首次使用 Ctrl+Q：请选择要写入的术语库");
    openTermEditor();
    return;
  }
  const req = nextTermReq();
  termQuickContext = { req, source, target };
  try {
    const reply = await window.serapiHost.invokeEngineApi("termQuickAddReq", [req, { source, target, tbGuid: memory.guid }]);
    if (!reply || !reply.ok) toast("快速添加术语失败：" + String(reply && (reply.error || reply.value && reply.value.err) || "unknown"));
  } catch (err) {
    toast("快速添加术语失败：" + String(err && err.message || err));
  }
}

async function handleTermEvent(event) {
  const data = event.data || {};
  if (event.type === "term-context") {
    const items = Array.isArray(data.items) ? data.items : [];
    for (const item of items) {
      if (item && item.guid) getTermBaseNames()[String(item.guid)] = String(item.name || "");
    }
    deps.setTermBaseLookup(false, true);
    if (!termPending || termPending.kind !== "context" || String(termPending.req) !== String(data.req)) {
      if (getHits().some((hit) => hit && hit.type === "TB")) renderHits();
      return;
    }
    renderTermBases(items, data.selected || "");
    setTermStatus("选择术语库后点击添加。");
    return;
  }
  if (event.type === "term-pick-tb") {
    const items = Array.isArray(data.items) ? data.items : [];
    if (!items.length) { toast("没有可用的术语库"); return; }
    // A remembered library can be stale or the editor may not expose a way to
    // target it through quick-add. Never silently fall back to the primary TB;
    // let the user choose explicitly in the normal editor.
    toast(data.stale ? "上次的术语库已不可用，请重新选择" : "请选择要写入的术语库");
    openTermEditor();
    return;
  }
  if (event.type === "term-detail" || event.type === "term-entry") {
    const detailHit = getTbDetailPending().get(String(data.req));
    if (detailHit) {
      getTbDetailPending().delete(String(data.req));
      detailHit._tbDetailLoading = false;
      if (data.ok === false || data.err) detailHit._tbDetailError = String(data.err || "读取失败");
      else detailHit._tbDetail = data;
      if (selectHits()[state.selectedHit] === detailHit) renderHitDetail();
      return;
    }
    if (!termPending || termPending.kind !== "entry" || String(termPending.req) !== String(data.req)) return;
    // New-editor term-entry events are successful payloads without an explicit
    // ok flag; only emit failure when an err is present or ok is false.
    if (data.ok === false || data.err) {
      setTermStatus("读取术语条目失败：" + String(data.err || "memoQ 拒绝"), true);
      return;
    }
    if (data.tbGuid) termEditing.tbGuid = String(data.tbGuid);
    if (data.entryId !== undefined) termEditing.entryId = String(data.entryId);
    termEditing.readOnly = !!data.readOnly;
    document.querySelector("#termSource").value = String(data.source || "");
    document.querySelector("#termTarget").value = String(data.target || "");
    document.querySelector("#termSourceDef").value = String(data.sourceDefinition || "");
    document.querySelector("#termTargetDef").value = String(data.targetDefinition || "");
    document.querySelector("#termSourceExample").value = String(data.sourceExample || "");
    document.querySelector("#termTargetExample").value = String(data.targetExample || "");
    const submit = document.querySelector("#termSubmit");
    if (submit) submit.disabled = !!data.readOnly;
    setTermStatus(data.readOnly ? "该术语库为只读，无法保存" : "修改后点击保存。", !!data.readOnly);
    return;
  }
  if (event.type === "term-edit-result") {
    if (!termPending || termPending.kind !== "edit" || String(termPending.req) !== String(data.req)) return;
    if (data.ok) {
      closeTermEditor();
      clearPaneSelections();
      afterTermMutation();
      toast("术语修改已保存");
    } else {
      setTermStatus("保存失败：" + String(data.err || "memoQ 拒绝"), true);
      termPending = null;
    }
    return;
  }
  if (event.type === "term-add-result") {
    if (!termPending || termPending.kind !== "add" || String(termPending.req) !== String(data.req)) return;
    if (data.ok) {
      const select = document.querySelector("#termBase");
      const option = select && select.selectedOptions && select.selectedOptions[0];
      rememberQuickTerm(select && select.value, option ? option.textContent.replace(/（只读）$/, "") : "");
      closeTermEditor();
      clearPaneSelections();
      afterTermMutation();
      toast("术语已写入 memoQ 术语库");
    } else {
      setTermStatus(termAddErrorText(data.err, "memoQ 拒绝添加"), true);
      termPending = null;
    }
    return;
  }
  if (event.type === "term-quick-result") {
    if (data.ok) {
      afterTermMutation();
      toast("术语已添加到 memoQ" + (data.tbName ? "：" + data.tbName : ""));
    } else {
      toast(termAddErrorText(data.err));
    }
    return;
  }
  if (event.type === "term-quick-err") {
    toast(termAddErrorText(data.err));
  }
  if (event.type === "term-delete") {
    const deletePending = getTermDeletePending();
    if (!deletePending || String(deletePending.req) !== String(data.req)) return;
    const hit = deletePending.hit;
    setTermDeletePending(null);
    if (data.ok) {
      const nextHits = getHits().filter((item) => !(item.type === "TB" && hit && item.tbGuid === hit.tbGuid && String(item.entryId) === String(hit.entryId)));
      setHits(nextHits);
      if (state.selectedHit >= nextHits.length) state.selectedHit = Math.max(0, nextHits.length - 1);
      renderHits();
      scheduleTermHighlights();
      toast("术语条目已删除");
      const seg = getSegments()[state.current];
      if (seg) {
        try { await window.serapiHost.invokeEngineApi("refreshRowCacheByRow", [seg.no]); } catch (_) {}
        afterTermMutation();
      }
    } else {
      toast("删除失败：" + String(data.err || "memoQ 拒绝"));
    }
  }
}


    return {
      openEditor: openTermEditor,
      quickAdd: quickAddTerm,
      openEdit: openTermEdit,
      submitAdd: submitTermAdd,
      handleEvent: handleTermEvent,
      close: closeTermEditor,
      errorText: termAddErrorText,
    };
  }

  window.SerapiTermEditor = { create };
})();
