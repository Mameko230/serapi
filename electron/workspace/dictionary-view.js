/* Dictionary card and full dictionary overlay. Owner: workspace-dictionary. */
(function () {
  'use strict';
  if (window.SerapiDictionaryView) return;

  const LICENSE_RE = /^(?:Unlicense|CC0|CC(?:\s|$|-)|MIT|Apache(?:\s|$|-)|GPL|BSD|Public Domain)/i;

  function splitSourceLabel(raw) {
    const name = String(raw || "").trim();
    if (!name) return { name: "本地词典", license: "" };
    const at = name.lastIndexOf(" · ");
    if (at > 0) {
      const tail = name.slice(at + 3).trim();
      if (LICENSE_RE.test(tail)) return { name: name.slice(0, at).trim(), license: tail };
    }
    return { name, license: "" };
  }

  function parseEntry(raw) {
    const text = String(raw || "").replace(/\r\n?/g, "\n").trim();
    if (!text) return null;
    const lines = text.split("\n").map((line) => line.trim()).filter(Boolean);
    if (!lines.length) return null;
    let head = lines.shift();
    let primary = head;
    let variants = [];
    let reading = "";
    let pos = [];
    let body = lines;
    const personal = head.match(/^(.+?)[\s　]*【([^】]+)】\s*$/);
    if (personal) {
      primary = personal[1].trim();
      reading = personal[2].trim();
    } else if (head.includes(" / ")) {
      const parts = head.split(" / ").map((part) => part.trim()).filter(Boolean);
      if (parts.length > 1) {
        primary = parts[0];
        variants = parts.slice(1);
      }
    }
    const posIndex = body.findIndex((line) => /^【[^】]+】$/.test(line));
    if (posIndex >= 0) {
      if (!reading) reading = body.slice(0, posIndex).join(" · ").trim();
      pos = body[posIndex].replace(/^【|】$/g, "").split(/[・·]/).map((part) => part.trim()).filter(Boolean);
      body = body.slice(posIndex + 1);
    }
    if (body.length && /^[（(]/.test(body[0])) {
      const match = body[0].match(/^[（(]([^）)]+)[）)]\s*(?:[①-⑳⓪])?\s*(?:【([^】]+)】)?\s*(.*)$/);
      if (match) {
        if (!reading) reading = match[1].trim();
        if (match[2] && !pos.length) pos = match[2].split(/[・·]/).map((part) => part.trim()).filter(Boolean);
        if (match[3] !== undefined) body = [match[3].trim(), ...body.slice(1)];
      }
    }
    const readingParts = reading.split(/\s*\/\s*/).map((part) => part.trim()).filter(Boolean);
    variants = variants.filter((part) => part && part !== primary && !readingParts.includes(part));
    const items = [];
    for (const line of body) {
      if (!line) continue;
      if (/^[.…·]{1,3}\s*/.test(line) && /还有.*义项/.test(line)) {
        items.push({ num: "", text: line, note: true });
        continue;
      }
      const numbered = line.match(/^(\d+)[.、．]\s*(.+)$/);
      if (numbered) {
        items.push({ num: numbered[1], text: numbered[2].trim(), note: false });
        continue;
      }
      const bullet = line.replace(/^[・•]\s*/, "");
      items.push({ num: "", text: bullet || line, note: false });
    }
    let seq = 0;
    for (const item of items) {
      if (!item.note) item.num = item.num || String(++seq);
    }
    if (!items.length) items.push({ num: "1", text, note: false });
    return { primary, variants, reading, pos, items };
  }

  function create(deps) {
    const document = deps.document;
    const window = deps.window;
    const esc = deps.esc || ((value) => String(value == null ? "" : value).replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch])));
    const toast = deps.toast || (() => {});
    const getUiConfig = deps.getUiConfig;
    const getHost = deps.getHost;
    const currentLookupWord = deps.currentLookupWord;
    const localPersonalLookup = deps.localPersonalLookup;
    const rememberAssetQuery = deps.rememberAssetQuery;
    const getPersonalEntries = typeof deps.getPersonalEntries === "function" ? deps.getPersonalEntries : () => [];
    const openAssetCapture = typeof deps.openAssetCapture === "function" ? deps.openAssetCapture : null;
    const ensurePersonalReady = typeof deps.ensurePersonalReady === "function" ? deps.ensurePersonalReady : null;

    let dictTimer = null;
    let dictLookupSeq = 0;
    let overlayBound = false;
    let overlaySeq = 0;
    let overlayOpener = null;
    let currentWord = "";
    let lastSelectedText = "";

    function host() {
      return typeof getHost === "function" ? getHost() : null;
    }

    function uiConfig() {
      return typeof getUiConfig === "function" ? getUiConfig() : null;
    }

    function personalFirstEnabled() {
      const cfg = uiConfig();
      return !cfg || cfg.dict_personal_first !== false;
    }

    function normalizePersonalStatus(value) {
      const status = String(value || "").trim();
      return ["验证中", "已验证", "废弃"].includes(status) ? status : "验证中";
    }

    function personalStatusClass(status) {
      if (status === "已验证") return "is-verified";
      if (status === "废弃") return "is-deprecated";
      return "is-pending";
    }

    function personalTags(value) {
      if (Array.isArray(value)) return value.map((item) => String(item || "").trim()).filter(Boolean);
      return String(value || "").split(/[,，、]/).map((item) => item.trim()).filter(Boolean);
    }

    function personalViewEntry(raw) {
      if (!raw || typeof raw !== "object") return null;
      const term = String(raw.term || "").trim();
      if (!term) return null;
      const sourceTranslations = Array.isArray(raw.translations) ? raw.translations : [];
      const translations = [];
      let firstRaw = null;
      for (const tr of sourceTranslations) {
        if (!tr || typeof tr !== "object") continue;
        const text = String(tr.text || "").trim();
        if (!text) continue;
        if (!firstRaw) firstRaw = tr;
        translations.push({ text, note: String(tr.note || "").trim() });
      }
      if (!translations.length) return null;
      const statusSource = raw.status !== undefined && raw.status !== null ? raw.status : (firstRaw && firstRaw.status);
      const tagsSource = raw.tags !== undefined ? raw.tags : (firstRaw && firstRaw.tags);
      const exampleSource = raw.example !== undefined ? raw.example : (firstRaw && firstRaw.example);
      const items = [];
      translations.forEach((tr, index) => {
        items.push({ num: String(index + 1), text: tr.text, note: false });
        if (tr.note) items.push({ num: "", text: `备注：${tr.note}`, note: true });
      });
      return {
        primary: term, variants: [], reading: String(raw.reading || "").trim(), pos: [],
        items, status: normalizePersonalStatus(statusSource), tags: personalTags(tagsSource),
        example: String(exampleSource || "").trim(), personal: true, term, translations,
      };
    }

    function personalPlainText(entry) {
      const lines = [entry.primary + (entry.reading ? "　【" + entry.reading + "】" : "")];
      for (const tr of entry.translations) {
        lines.push("・" + tr.text + (tr.note ? `　备注：${tr.note}` : ""));
      }
      return lines.join("\n");
    }

    function isPersonalSource(hit) {
      if (!hit || typeof hit !== "object") return false;
      if (hit.kind === "personal") return true;
      return splitSourceLabel(hit.name).name === "个人库";
    }

    function localPersonalMatches(word, candidates) {
      const terms = new Set([String(word || "").trim()]);
      for (const candidate of Array.isArray(candidates) ? candidates : []) {
        const text = String(candidate || "").trim();
        if (text) terms.add(text);
      }
      terms.delete("");
      const out = [];
      const seen = new Set();
      for (const raw of getPersonalEntries() || []) {
        const entry = personalViewEntry(raw);
        if (!entry || !terms.has(entry.primary) || seen.has(entry.primary)) continue;
        seen.add(entry.primary);
        out.push(entry);
      }
      return out;
    }

    // The workspace personal library is editable and authoritative for
    // dictionary hits. Sidecar personal.json may be legacy/stale (Electron
    // could not always write it), so rebuild the personal group from the
    // workspace copy and place it first or last per the user's setting.
    function mergePersonalHits(result, word) {
      const base = result && typeof result === "object" ? result : {};
      const rawHits = Array.isArray(base.hits) ? base.hits : [];
      const candidates = Array.isArray(base.candidates) ? base.candidates : [];
      const hits = rawHits.filter((hit) => (
        hit && typeof hit === "object" && Array.isArray(hit.entries) && !isPersonalSource(hit)
      ));
      const entries = localPersonalMatches(String(word || base.word || ""), candidates);
      if (entries.length) {
        const personalHit = {
          name: "个人库", license: "", kind: "personal", priority: 0,
          entries: entries.map(personalPlainText), items: entries,
        };
        if (personalFirstEnabled()) hits.unshift(personalHit);
        else hits.push(personalHit);
      }
      return Object.assign({}, base, { hits });
    }

    function localPersonalResult(word) {
      return mergePersonalHits({ ok: true, word, hits: [], candidates: [] }, word);
    }

    function dictSetView(term, reading, meaning, source) {
      const section = document.querySelector("#dictSection");
      if (!section) return;
      const termEl = document.querySelector("#dictTerm");
      const readingEl = document.querySelector("#dictReading");
      const meaningEl = document.querySelector("#dictMeaning");
      const sourceEl = document.querySelector("#dictSection .dict-source");
      const noteEl = document.querySelector("#dictSectionNote");
      if (termEl) termEl.textContent = String(term || "");
      if (readingEl) readingEl.textContent = String(reading || "");
      if (meaningEl) meaningEl.textContent = String(meaning || "");
      if (sourceEl) sourceEl.textContent = String(source || "本地词典");
      if (noteEl) noteEl.textContent = (personalFirstEnabled() ? "个人库优先" : "词典优先") + " · 不含 TB";
      const cfg = uiConfig();
      section.hidden = !(cfg && cfg.show_dict_card);
    }

    async function lookupSelectedWord(word) {
      const cfg = uiConfig();
      if (!cfg || !cfg.show_dict_card) return;
      const lookupText = String(word || "").trim();
      if (!lookupText) return;
      if (typeof rememberAssetQuery === "function") rememberAssetQuery(lookupText);
      const section = document.querySelector("#dictSection");
      if (!section) return;
      const seq = ++dictLookupSeq;
      dictSetView(lookupText, "", "查询中…", "本地词典");
      if (ensurePersonalReady) {
        try { await ensurePersonalReady(); } catch (_) {}
        if (seq !== dictLookupSeq) return;
      }
      const local = typeof localPersonalLookup === "function" ? localPersonalLookup(lookupText) : null;
      const showLocalFallback = () => {
        if (!local) return false;
        if (seq !== dictLookupSeq) return false;
        dictSetView(local.word, "", local.entry, local.name);
        return true;
      };
      // When the user prefers normal dictionaries, do not short-circuit to the
      // workspace personal entry; merge the ordered result first.
      if (local && personalFirstEnabled()) {
        if (showLocalFallback()) return;
      }
      const h = host();
      if (!h || !h.sidecar) {
        if (showLocalFallback()) return;
        dictSetView(lookupText, "", "词典查询失败：词典服务不可用", "本地词典");
        return;
      }
      try {
        const reply = await h.sidecar.call("dictionary.query", { word: lookupText });
        if (seq !== dictLookupSeq) return;
        const result = reply && reply.ok ? reply.result : null;
        if (!result || !result.ok) {
          if (showLocalFallback()) return;
          const reason = (result && (result.error || result.detail)) || (reply && reply.error) || "未知错误";
          dictSetView(lookupText, "", "词典查询失败：" + String(reason).slice(0, 120), "本地词典");
          return;
        }
        const merged = mergePersonalHits(result, lookupText);
        const hits = Array.isArray(merged.hits) ? merged.hits : [];
        const hit = hits.find((item) => item && Array.isArray(item.entries) && String(item.entries[0] || "").trim());
        if (!hit) {
          const candidates = Array.isArray(merged.candidates) && merged.candidates.length
            ? "（候选：" + merged.candidates.slice(0, 3).join("、") + "）" : "";
          dictSetView(merged.word || lookupText, "", "未找到「" + lookupText + "」" + candidates, "本地词典");
          return;
        }
        const more = hits.length > 1 ? " · 还有 " + (hits.length - 1) + " 个词库命中" : "";
        if (isPersonalSource(hit) && Array.isArray(hit.items) && hit.items.length) {
          const first = hit.items[0];
          const meaning = first.translations.map((tr) => (
            tr.text + (tr.note ? "（" + tr.note + "）" : "")
          )).join(" · ");
          dictSetView(first.primary, first.reading, (meaning || String(hit.entries[0] || "").trim()) + more,
            hit.name || "个人库");
          return;
        }
        const entry = String(hit.entries[0] || "").trim();
        const lines = entry.split("\n");
        const first = lines.shift() || "";
        let reading = "";
        if (first.includes(lookupText)) reading = first.replace(lookupText, "").trim();
        dictSetView(merged.word || lookupText, reading,
          (lines.join(" · ").trim() || entry) + more, hit.name || "本地词典");
      } catch (err) {
        if (seq !== dictLookupSeq) return;
        if (showLocalFallback()) return;
        dictSetView(lookupText, "", "词典查询失败：" + String(err && err.message || err).slice(0, 120), "本地词典");
      }
    }

    function overlay() { return document.querySelector("#dictOverlay"); }
    function modal() { return document.querySelector("#dictModal"); }
    function entriesEl() { return document.querySelector("#dictEntries"); }
    function reducedMotion() {
      try { return !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches); } catch (_) { return false; }
    }
    function currentSelectionText() {
      try {
        const sel = window.getSelection && window.getSelection();
        if (!sel || sel.isCollapsed) return "";
        return String(sel.toString() || "").trim();
      } catch (_) { return ""; }
    }
    function selectedTextInCodePane() {
      const text = currentSelectionText();
      if (!text) return "";
      try {
        const sel = window.getSelection();
        const node = sel.anchorNode;
        const el = node && (node.nodeType === 3 ? node.parentElement : node);
        if (!el || !el.closest || !el.closest("#codePane")) return "";
        return text;
      } catch (_) { return ""; }
    }
    function setSearchValue(value) {
      const input = document.querySelector("#dictSearchInput");
      if (input) input.value = String(value == null ? "" : value);
    }
    function focusSearchInput() {
      const input = document.querySelector("#dictSearchInput");
      if (!input || typeof input.focus !== "function") return;
      try {
        input.focus({ preventScroll: true });
        if (typeof input.setSelectionRange === "function") {
          const end = String(input.value || "").length;
          input.setSelectionRange(end, end);
        }
      } catch (_) {}
    }
    function submitSearch() {
      const input = document.querySelector("#dictSearchInput");
      const text = input ? String(input.value || "").trim() : "";
      if (!text) {
        toast("请输入要查询的词");
        focusSearchInput();
        return false;
      }
      if (input) input.value = text;
      openForWord(text);
      return true;
    }

    function hideReadingRow() {
      const row = document.querySelector("#dictvReadingRow");
      if (row) row.hidden = true;
      const reading = document.querySelector("#dictvReading");
      const forms = document.querySelector("#dictvForms");
      if (reading) reading.textContent = "";
      if (forms) forms.textContent = "";
    }

    function setHeader(word) {
      const title = document.querySelector("#dictTitle");
      if (title) {
        title.textContent = String(word || "");
        title.setAttribute("dir", "auto");
      }
    }

    function setSourceState(visible) {
      const label = document.querySelector("#dictSourceLabel");
      const nav = document.querySelector("#dictSourceNav");
      if (label) label.hidden = !visible;
      if (nav) nav.hidden = !visible;
      if (!visible && nav) nav.innerHTML = "";
    }

    function loadingHtml() {
      return '<div class="dictv-state dictv-loading" role="status"><div class="dictv-loading-label"><span class="dictv-spinner" aria-hidden="true"></span>正在查询本机词库…</div><div class="dictv-skeleton" aria-hidden="true"><div class="dictv-skel-source"><span class="dictv-skel-line w36"></span><span class="dictv-skel-line w14"></span></div><div class="dictv-skel-card"><span class="dictv-skel-line w24"></span><span class="dictv-skel-line w86"></span><span class="dictv-skel-line w68"></span><span class="dictv-skel-line w78"></span></div><div class="dictv-skel-source"><span class="dictv-skel-line w48"></span><span class="dictv-skel-line w18"></span></div><div class="dictv-skel-card"><span class="dictv-skel-line w22"></span><span class="dictv-skel-line w82"></span><span class="dictv-skel-line w74"></span></div></div></div>';
    }

    function resetForLoading(word) {
      setHeader(word);
      hideReadingRow();
      const count = document.querySelector("#dictCount");
      const summary = document.querySelector("#dictSummary");
      if (count) count.textContent = "…";
      if (summary) summary.textContent = "正在查询本机词库…";
      setSourceState(false);
      const entries = entriesEl();
      if (entries) {
        entries.setAttribute("aria-busy", "true");
        entries.innerHTML = loadingHtml();
      }
    }

    function renderError(word, reason) {
      setHeader(word);
      hideReadingRow();
      setSourceState(false);
      const count = document.querySelector("#dictCount");
      const summary = document.querySelector("#dictSummary");
      if (count) count.textContent = "—";
      if (summary) summary.textContent = "查询失败";
      const entries = entriesEl();
      if (!entries) return;
      entries.setAttribute("aria-busy", "false");
      entries.innerHTML = '<div class="dictv-state dictv-state-error" role="alert"><div class="dictv-state-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4 3.5 19h17L12 4Z"/><path d="M12 9.5v4.5"/><path d="M12 17h.01"/></svg></div><b>词典查询失败</b><p>' + esc(reason || "未知错误") + '</p><button class="dictv-state-action" type="button" data-dict-retry>重试</button></div>';
    }

    function renderEmpty(result, word) {
      setHeader(word);
      hideReadingRow();
      setSourceState(false);
      const count = document.querySelector("#dictCount");
      const summary = document.querySelector("#dictSummary");
      if (count) count.textContent = "0";
      if (summary) summary.textContent = "未找到词条";
      const entries = entriesEl();
      if (!entries) return;
      const raw = Array.isArray(result && result.candidates) ? result.candidates : [];
      const candidates = Array.from(new Set(raw.map((item) => String(item || "").trim()).filter(Boolean))).slice(0, 6);
      const candidateHtml = candidates.length
        ? '<div class="dictv-candidates"><span>候选词</span>' + candidates.map((item) => '<button class="dictv-candidate" type="button" data-dict-candidate="' + esc(item) + '">' + esc(item) + '</button>').join("") + '</div>'
        : "";
      entries.setAttribute("aria-busy", "false");
      entries.innerHTML = '<div class="dictv-state dictv-state-empty"><div class="dictv-state-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/><path d="M8 10.5h5"/></svg></div><b>未找到「' + esc(word) + '」的词条</b><p>没有词典命中。试试更短的词形，或检查本机词典是否已安装。</p>' + candidateHtml + '</div>';
    }

    function entryHtml(entry, word, gi, ei) {
      const senseId = "dictv-senses-" + gi + "-" + ei;
      const items = (entry.items || []).map((item) => {
        if (item.note) return '<li class="dictv-sense-note"><span></span><span>' + esc(item.text) + '</span></li>';
        return '<li><span class="dictv-sense-num" aria-hidden="true">' + esc(item.num) + '</span><span>' + esc(item.text) + '</span></li>';
      }).join("");
      const senseCount = (entry.items || []).filter((item) => !item.note).length;
      const term = entry.primary || word;
      const variants = (entry.variants || []).length ? '<div class="dictv-entry-forms" dir="auto">' + esc(entry.variants.join(" · ")) + '</div>' : "";
      const reading = entry.reading ? '<div class="dictv-entry-reading" dir="auto">' + esc(entry.reading) + '</div>' : "";
      const posParts = entry.personal
        ? (Array.isArray(entry.tags) ? entry.tags : [])
        : (Array.isArray(entry.pos) ? entry.pos : []);
      const pos = posParts.length ? '<div class="dictv-pos-tags">' + posParts.map((part) => '<span class="dictv-pos-tag">' + esc(part) + '</span>').join("") + '</div>' : "";
      const status = entry.personal ? normalizePersonalStatus(entry.status) : "";
      const personalBadges = entry.personal
        ? '<div class="dictv-entry-badges"><span class="dictv-status-pill ' + personalStatusClass(status) + '">' + esc(status) + '</span>'
          + (openAssetCapture ? '<button class="dictv-edit-btn" type="button" data-dict-edit="' + esc(term) + '" aria-label="编辑个人词条 ' + esc(term) + '">编辑</button>' : "")
          + '</div>'
        : "";
      const example = entry.personal && entry.example
        ? '<div class="dictv-entry-example"><b>例</b><span dir="auto">' + esc(entry.example) + '</span></div>'
        : "";
      return '<article class="dictv-entry" data-dict-entry><div class="dictv-entry-grid"><div class="dictv-entry-word"><div class="dictv-entry-term" dir="auto">' + esc(term) + '</div>' + variants + reading + personalBadges + pos + '</div><div class="dictv-entry-def" dir="auto"><div class="dictv-def-kicker">释义 <span>' + senseCount + ' 个义项</span></div><div class="dictv-long" data-dict-long><ol class="dictv-sense-list" id="' + senseId + '">' + items + '</ol><div class="dictv-fade" aria-hidden="true"></div></div><button class="dictv-expand" type="button" data-dict-toggle aria-expanded="false" aria-controls="' + senseId + '" hidden><span data-dict-toggle-label>展开全部</span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button>' + example + '</div></div></article>';
    }

    function groupHtml(group, gi, word) {
      const entries = group.entries.map((entry, ei) => entryHtml(entry, word, gi, ei)).join("");
      const count = group.entries.length > 1 ? '<span class="dictv-source-count">' + group.entries.length + ' 条词条</span>' : "";
      const license = group.license ? '<span class="dictv-source-license" dir="auto">' + esc(group.license) + '</span>' : "";
      return '<section class="dictv-source-group" id="dictv-source-' + gi + '" data-dict-group="' + gi + '"><header class="dictv-source-head"><div class="dictv-source-ident"><span class="dictv-source-kicker">来源</span><span class="dictv-source-name" dir="auto">' + esc(group.name) + '</span>' + count + '</div>' + license + '</header><div class="dictv-source-entries">' + entries + '</div></section>';
    }

    function measureLongEntries() {
      const entries = entriesEl();
      if (!entries) return;
      entries.querySelectorAll("[data-dict-entry]").forEach((entryEl) => {
        const wrap = entryEl.querySelector("[data-dict-long]");
        const button = entryEl.querySelector("[data-dict-toggle]");
        if (!wrap || !button) return;
        const label = button.querySelector("[data-dict-toggle-label]");
        const wasExpanded = wrap.classList.contains("is-expanded");
        wrap.classList.remove("is-expanded");
        wrap.classList.add("is-collapsed");
        button.setAttribute("aria-expanded", "false");
        button.hidden = true;
        if (wrap.scrollHeight <= 97) {
          wrap.classList.remove("is-collapsed");
          return;
        }
        const hidden = Array.from(wrap.querySelectorAll(".dictv-sense-list li")).filter((item) => {
          if (item.classList.contains("dictv-sense-note")) return false;
          return item.offsetTop + item.offsetHeight > 97;
        }).length;
        button.dataset.collapsedLabel = hidden > 0 ? "展开其余 " + hidden + " 个义项" : "展开全部";
        if (label) label.textContent = button.dataset.collapsedLabel;
        button.hidden = false;
        if (wasExpanded) {
          wrap.classList.remove("is-collapsed");
          wrap.classList.add("is-expanded");
          button.setAttribute("aria-expanded", "true");
          if (label) label.textContent = "收起";
        }
      });
    }

    function renderResult(result, fallbackWord) {
      const word = String(result.word || fallbackWord || currentWord || "").trim();
      const hits = Array.isArray(result.hits) ? result.hits : [];
      const groups = [];
      for (const hit of hits) {
        if (!hit || !Array.isArray(hit.entries)) continue;
        const label = splitSourceLabel(hit.name);
        const entries = [];
        if (isPersonalSource(hit) && Array.isArray(hit.items)) {
          for (const item of hit.items) {
            if (item) entries.push(item);
          }
        } else {
          for (const raw of hit.entries) {
            const parsed = parseEntry(raw);
            if (parsed) entries.push(parsed);
          }
        }
        if (entries.length) groups.push({ name: label.name, license: label.license, entries });
      }
      if (!groups.length) {
        renderEmpty(result, word);
        return;
      }
      setHeader(word);
      const all = groups.flatMap((group) => group.entries);
      const primaries = new Set(all.map((entry) => entry.primary).filter(Boolean));
      const singlePrimary = primaries.size <= 1;
      const reading = singlePrimary ? (all.find((entry) => entry.reading)?.reading || "") : "";
      const forms = singlePrimary ? Array.from(new Set(all.flatMap((entry) => entry.variants))) : [];
      const readingRow = document.querySelector("#dictvReadingRow");
      const readingEl = document.querySelector("#dictvReading");
      const formsEl = document.querySelector("#dictvForms");
      if (readingRow && (reading || forms.length)) {
        readingRow.hidden = false;
        if (readingEl) { readingEl.textContent = reading; readingEl.setAttribute("dir", "auto"); }
        if (formsEl) { formsEl.textContent = forms.join(" · "); formsEl.setAttribute("dir", "auto"); }
      } else {
        hideReadingRow();
      }
      const countEl = document.querySelector("#dictCount");
      const summaryEl = document.querySelector("#dictSummary");
      if (countEl) countEl.textContent = String(groups.length);
      if (summaryEl) summaryEl.textContent = groups.length + " 个词库命中\n共 " + all.length + " 条词条";
      const nav = document.querySelector("#dictSourceNav");
      if (nav) {
        nav.innerHTML = groups.map((group, gi) => '<a class="dictv-source-link" href="#dictv-source-' + gi + '" data-dict-jump="dictv-source-' + gi + '"><span class="dictv-source-link-name" dir="auto">' + esc(group.name) + '</span>' + (group.license ? '<em dir="auto">' + esc(group.license) + '</em>' : "") + '</a>').join("");
      }
      setSourceState(true);
      const entries = entriesEl();
      if (!entries) return;
      entries.setAttribute("aria-busy", "false");
      entries.innerHTML = groups.map((group, gi) => groupHtml(group, gi, word)).join("");
      measureLongEntries();
      if (window.requestAnimationFrame) {
        window.requestAnimationFrame(() => {
          if (overlay() && !overlay().hidden) measureLongEntries();
        });
      }
    }

    function toggleEntry(button) {
      const entry = button.closest("[data-dict-entry]");
      if (!entry) return;
      const wrap = entry.querySelector("[data-dict-long]");
      const label = button.querySelector("[data-dict-toggle-label]");
      if (!wrap) return;
      const expanded = button.getAttribute("aria-expanded") === "true";
      if (expanded) {
        wrap.classList.remove("is-expanded");
        wrap.classList.add("is-collapsed");
        button.setAttribute("aria-expanded", "false");
        if (label) label.textContent = button.dataset.collapsedLabel || "展开全部";
      } else {
        wrap.classList.remove("is-collapsed");
        wrap.classList.add("is-expanded");
        button.setAttribute("aria-expanded", "true");
        if (label) label.textContent = "收起";
      }
    }

    function bindOverlay() {
      if (overlayBound) return;
      const root = overlay();
      if (!root) return;
      overlayBound = true;
      const close = document.querySelector("#dictClose");
      if (close) close.addEventListener("click", closeOverlay);
      const searchForm = document.querySelector("#dictSearchForm");
      if (searchForm) searchForm.addEventListener("submit", (event) => {
        event.preventDefault();
        submitSearch();
      });
      const searchInput = document.querySelector("#dictSearchInput");
      if (searchInput) searchInput.addEventListener("keydown", (event) => {
        if (event.key !== "Enter") return;
        if (event.isComposing || event.keyCode === 229) return;
        event.preventDefault();
        submitSearch();
      });
      // Remember the last non-collapsed editor selection so clicking a button
      // (which can collapse the selection before its click handler runs) still
      // prefills the search with what the user selected.
      document.addEventListener("selectionchange", () => {
        const text = selectedTextInCodePane();
        if (text) lastSelectedText = text;
      });
      root.addEventListener("click", (event) => { if (event.target === root) closeOverlay(); });
      const entries = entriesEl();
      if (entries) {
        entries.addEventListener("click", (event) => {
          const target = event.target && event.target.closest ? event.target.closest("[data-dict-retry],[data-dict-candidate],[data-dict-toggle],[data-dict-edit]") : null;
          if (!target) return;
          if (target.hasAttribute("data-dict-retry")) { openForWord(currentWord); return; }
          if (target.hasAttribute("data-dict-candidate")) { openForWord(target.getAttribute("data-dict-candidate")); return; }
          if (target.hasAttribute("data-dict-edit")) {
            const term = String(target.getAttribute("data-dict-edit") || "");
            const entry = (getPersonalEntries() || []).find((item) => String(item && item.term || "") === term);
            if (!entry) { toast("未找到本机个人词条"); return; }
            if (!openAssetCapture) { toast("个人词库编辑不可用"); return; }
            openAssetCapture(entry);
            return;
          }
          toggleEntry(target);
        });
      }
      const nav = document.querySelector("#dictSourceNav");
      if (nav) {
        nav.addEventListener("click", (event) => {
          const link = event.target && event.target.closest ? event.target.closest("[data-dict-jump]") : null;
          if (!link) return;
          event.preventDefault();
          const target = document.getElementById(link.getAttribute("data-dict-jump"));
          if (target) target.scrollIntoView({ block: "start", behavior: reducedMotion() ? "auto" : "smooth" });
        });
      }
      document.addEventListener("keydown", (event) => {
        const rootEl = overlay();
        if (!rootEl || rootEl.hidden) return;
        // The capture dialog is stacked above the dictionary overlay; its
        // Escape/Tab handling must not close or trap the background overlay.
        if (document.querySelector && document.querySelector("#assetCaptureOverlay:not([hidden])")) return;
        if (event.key === "Escape") { event.preventDefault(); closeOverlay(); return; }
        if (event.key !== "Tab") return;
        const box = modal();
        if (!box) return;
        const items = Array.from(box.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')).filter((item) => !item.hidden && item.offsetParent !== null);
        if (!items.length) { event.preventDefault(); box.focus({ preventScroll: true }); return; }
        const first = items[0];
        const last = items[items.length - 1];
        const active = document.activeElement;
        if (event.shiftKey) {
          if (active === first || active === box || !box.contains(active)) { event.preventDefault(); last.focus(); }
        } else if (active === last) {
          event.preventDefault(); first.focus();
        }
      });
    }

    function closeOverlay() {
      const root = overlay();
      if (!root || root.hidden) return;
      overlaySeq += 1;
      root.hidden = true;
      const entries = entriesEl();
      if (entries) entries.setAttribute("aria-busy", "false");
      const app = document.querySelector(".app");
      if (app) app.removeAttribute("inert");
      const opener = overlayOpener && overlayOpener.isConnected ? overlayOpener : document.querySelector("#openDict");
      overlayOpener = null;
      if (opener && typeof opener.focus === "function") opener.focus({ preventScroll: true });
    }

    async function openForWord(word) {
      const text = String(word || "").trim();
      if (!text) return false;
      bindOverlay();
      const root = overlay();
      if (!root) return false;
      root.hidden = false;
      const app = document.querySelector(".app");
      if (app) app.setAttribute("inert", "");
      setSearchValue(text);
      currentWord = text;
      const seq = ++overlaySeq;
      resetForLoading(text);
      const box = modal();
      // Opening from outside focuses the dialog; searching again from the
      // search box (or clicking a candidate/retry inside the modal) keeps the
      // user's current focus so they can keep tweaking and pressing Enter.
      const activeNow = document.activeElement;
      const activeInOverlay = !!(activeNow && (
        (activeNow.closest && activeNow.closest("#dictOverlay"))
        || activeNow.id === "dictSearchInput"
      ));
      if (box && !activeInOverlay) box.focus({ preventScroll: true });
      if (ensurePersonalReady) {
        try { await ensurePersonalReady(); } catch (_) {}
        if (seq !== overlaySeq || !overlay() || overlay().hidden) return;
      }
      const localResult = localPersonalResult(text);
      const h = host();
      if (!h || !h.sidecar || typeof h.sidecar.call !== "function") {
        if (localResult.hits.length) renderResult(localResult, text);
        else renderError(text, "词典服务不可用");
        return;
      }
      try {
        const reply = await h.sidecar.call("dictionary.query", { word: text });
        if (seq !== overlaySeq || !overlay() || overlay().hidden) return;
        const result = reply && reply.ok ? reply.result : null;
        if (!result || !result.ok) {
          const reason = (result && (result.error || result.detail)) || (reply && reply.error) || "未知错误";
          const fallback = localPersonalResult(text);
          if (fallback.hits.length) renderResult(fallback, text);
          else renderError(text, String(reason).slice(0, 120));
          return;
        }
        renderResult(mergePersonalHits(result, text), text);
      } catch (err) {
        if (seq !== overlaySeq || !overlay() || overlay().hidden) return;
        const fallback = localPersonalResult(text);
        if (fallback.hits.length) renderResult(fallback, text);
        else renderError(text, String(err && err.message || err || "未知错误").slice(0, 120));
      } finally {
        if (seq === overlaySeq) {
          const entries = entriesEl();
          if (entries) entries.setAttribute("aria-busy", "false");
        }
      }
    }

    function openFromCard() {
      // Prefer what the user currently has selected; if clicking the button
      // collapsed it first, use the last editor selection captured on
      // selectionchange. Only then fall back to the dictionary card / caret
      // word. A no-hit lookup still opens with the selected text prefilled.
      let word = currentSelectionText() || lastSelectedText;
      if (!word) {
        const termEl = document.querySelector("#dictTerm");
        word = termEl ? String(termEl.textContent || "").trim() : "";
        if (!word || word === "—") word = typeof currentLookupWord === "function" ? currentLookupWord() : "";
      }
      if (!word) { toast("请先选中要查的词，或在译文里放置光标"); return false; }
      lastSelectedText = "";
      overlayOpener = document.querySelector("#openDict") || document.activeElement;
      openForWord(word);
      focusSearchInput();
      return true;
    }

    async function refreshAfterPersonalChange() {
      if (overlay() && !overlay().hidden && currentWord) {
        await openForWord(currentWord);
        return;
      }
      const termEl = document.querySelector("#dictTerm");
      const word = termEl ? String(termEl.textContent || "").trim() : "";
      if (word && word !== "—") await lookupSelectedWord(word);
    }

    bindOverlay();

    return { lookupSelectedWord, openFromCard, openForWord, closeOverlay, refreshAfterPersonalChange };
  }

  window.SerapiDictionaryView = { create, parseEntry, splitSourceLabel };
})();
