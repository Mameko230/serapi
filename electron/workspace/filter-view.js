/* Filter summary and condition editor. Store/state/DOM are injected. */
(function () {
  if (window.SerapiFilterView) return;

  function create(deps) {
    const document = deps.document;
    const state = deps.state;
    const esc = deps.esc;
    const fullFilter = deps.fullFilter;
    const isBusy = deps.isBusy;
    const setFilterInfo = deps.setFilterInfo;
    const documentRowTotal = deps.documentRowTotal;
    const getSegments = deps.getSegments;
    const filterActive = deps.filterActive;
    const filterMeta = deps.filterMeta;
    const filterHits = deps.filterHits;
    const scheduleRun = deps.scheduleRun;
    const getFilterApi = () => window.SerapiFilter;

    function fieldOptions(selected) {
      const api = getFilterApi();
      const labels = api ? api.FIELD_LABELS : {};
      return (api ? api.FIELDS : ["source", "target", "full", "tag", "speaker"])
        .map((field) => `<option value="${field}"${field === selected ? " selected" : ""}>${labels[field] || field}</option>`).join("");
    }

    function opOptions(selected) {
      const api = getFilterApi();
      const labels = api ? api.OP_LABELS : {};
      return (api ? api.OPS : ["contains", "notContains", "regex"])
        .map((op) => `<option value="${op}"${op === selected ? " selected" : ""}>${labels[op] || op}</option>`).join("");
    }

    function renderSummary() {
      const active = filterActive();
      const meta = filterMeta();
      const hits = filterHits();
      if (isBusy()) return;
      if (!active || !meta) { setFilterInfo(""); return; }
      const total = Number(meta.total) || Number(documentRowTotal()) || getSegments().length;
      const parts = [];
      let label = fullFilter && meta.category !== "all" ? fullFilter.categoryLabel(meta.category) : "";
      if (label && meta.statusSource === "scan") {
        label += meta.statusFallback ? "（回退全文扫描）" : "（扫描兜底）";
      }
      if (label) parts.push(meta.category === "drafts" ? label : "状态 " + label);
      const query = String(meta.query || "").trim();
      if (query) parts.push("关键词 " + (query.length > 12 ? query.slice(0, 12) + "…" : query));
      const condCount = Array.isArray(meta.conditions) ? meta.conditions.length : 0;
      if (condCount) parts.push("条件 " + condCount);
      parts.push("全文 " + Number(total).toLocaleString() + " 段");
      parts.push("命中 " + hits.length.toLocaleString() + " 段");
      const draftCount = getSegments().filter((seg) => seg && (seg._dirty || seg._userEdited)).length;
      if (draftCount && meta.category !== "drafts") parts.push(`草稿 ${draftCount} 段按服务端内容`);
      if (meta.unknownStatus) parts.push(meta.unknownStatus + " 段状态未知未计入");
      if (meta.missingRows) parts.push(meta.missingRows + " 段正文缺失未计入");
      setFilterInfo(parts.join(" · "));
    }

    function conditionRow(condition, index) {
      const api = getFilterApi();
      const c = api ? api.normalizeCondition(condition) : condition;
      return `<div class="filter-condition" data-index="${index}">
        <span class="filter-condition-no">${index + 1}</span>
        <select data-filter-field>${fieldOptions(c.field)}</select>
        <select data-filter-op>${opOptions(c.op)}</select>
        <input data-filter-value value="${esc(c.value)}" placeholder="输入条件" autocomplete="off">
        <button class="filter-condition-remove" type="button" data-filter-remove="${index}" title="删除条件">×</button>
      </div>`;
    }

    function renderConditionEditor() {
      const list = document.querySelector("#filterConditionList");
      if (!list) return;
      list.innerHTML = state.filterConditions.map(conditionRow).join("");
    }

    function renderChips() {
      const chips = document.querySelector("#filterChips");
      const count = document.querySelector("#filterConditionCount");
      const advanced = document.querySelector("#filterAdvanced");
      const conditions = state.filterConditions.filter((condition) => condition.value);
      if (count) { count.textContent = String(conditions.length); count.hidden = !conditions.length; }
      if (advanced) advanced.classList.toggle("active", conditions.length > 0);
      if (!chips) return;
      chips.hidden = !conditions.length;
      if (!conditions.length) { chips.innerHTML = ""; return; }
      const api = getFilterApi();
      const fieldLabels = api ? api.FIELD_LABELS : {};
      const opLabels = api ? api.OP_LABELS : {};
      chips.innerHTML = conditions.map((condition, index) => {
        const field = fieldLabels[condition.field] || condition.field;
        const op = opLabels[condition.op] || condition.op;
        return `<button class="filter-chip" type="button" data-filter-chip="${index}" title="移除条件"><span>${index + 1}</span>${esc(field)}${esc(op)} <b>${esc(condition.value)}</b> ×</button>`;
      }).join("");
    }

    // Read the current DOM rows into state. `options.removeIndex` is the DOM
    // row position of a condition whose × was clicked: it is dropped in the
    // same rebuild so an unapplied blank row earlier in the list cannot shift
    // the index and make the splice remove a different condition.
    function applyConditions(options) {
      const opts = options || {};
      const removeIndex = Number.isInteger(opts.removeIndex) && opts.removeIndex >= 0
        ? opts.removeIndex : -1;
      const list = document.querySelector("#filterConditionList");
      const next = [];
      let domIndex = -1;
      if (list) {
        list.querySelectorAll(".filter-condition").forEach((row) => {
          domIndex += 1;
          if (domIndex === removeIndex) return;
          const field = row.querySelector("[data-filter-field]")?.value;
          const op = row.querySelector("[data-filter-op]")?.value;
          const value = String(row.querySelector("[data-filter-value]")?.value || "").trim();
          if (value) next.push({ field, op, value });
        });
      }
      state.filterConditions = next;
      renderChips();
      renderConditionEditor();
      scheduleRun(0, "conditions");
    }

    function openPopover() {
      const popover = document.querySelector("#filterPopover");
      if (!popover) return;
      renderConditionEditor();
      popover.hidden = false;
      document.querySelector("#filterText")?.focus();
    }

    function closePopover() {
      const popover = document.querySelector("#filterPopover");
      if (popover) popover.hidden = true;
    }

    return {
      renderSummary, conditionRow, renderConditionEditor, renderChips,
      applyConditions, openPopover, closePopover,
    };
  }

  window.SerapiFilterView = { create };
})();
