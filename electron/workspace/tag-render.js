/* Tag pill rendering, F3 pair highlight, and token->run projection. Moved verbatim
   from app.js (batch 3 of the app.js split); app.js keeps one-line shells. */
(function () {
  if (window.SerapiTagRender) return;

  function create(deps) {
    const document = deps.document;
    const esc = deps.esc;
    const state = deps.state;
    const uiConfig = deps.uiConfig;
    const tagRuleFor = deps.tagRuleFor;
    const tagDisplayValue = deps.tagDisplayValue;
    const isNewlineTag = deps.isNewlineTag;
    const projectedSegments = new WeakSet();

function weightedLength(text) {
  const value = String(text == null ? "" : text);
  let total = 0;
  for (let i = 0; i < value.length; i++) {
    total += value.charCodeAt(i) < 128 ? 0.5 : 1;
  }
  return total;
}

function tokensToRuns(tokens) {
  return window.SerapiRowCore.tokensToRuns(tokens, isNewlineTag);
}

function runsFor(seg, side) {
  const runs = side === "src" ? seg.srcRuns : seg.tgtRuns;
  const textLines = side === "src" ? (seg.srcLines || []) : (seg.tgtLines || []);
  let lines;
  if (Array.isArray(runs) && runs.length) {
    lines = window.SerapiRuns ? window.SerapiRuns.toLines(runs) : [runs];
  } else if (textLines.length) {
    lines = textLines.map((line) => (line ? [{ t: "text", v: String(line) }] : []));
  } else {
    lines = [[]];
  }
  // A real project newline can arrive as a tag whose display/name is `\n`.
  // Normalize it into the same line structure as mq:ch so the editor equals
  // the preview and no pill is rendered in the middle of a line.
  const out = [[]];
  for (let i = 0; i < lines.length; i += 1) {
    for (const run of lines[i] || []) {
      if (run && run.t === "tag"
          && tagRuleFor(run.token || { t: "tag", name: run.name, display: run.label }).kind === "newline") {
        out.push([]);
        continue;
      }
      out[out.length - 1].push(run);
    }
    if (i < lines.length - 1) out.push([]);
  }
  return out.length ? out : [[]];
}

// One read-only projection for every consumer that needs visual lines:
// renderer, line limits, QA line indexes and row badges. The token/run stream
// is authoritative; tgtLines must never be a second, independently updated copy.
function projectLines(seg, side) {
  const lines = runsFor(seg, side);
  return lines.map((runs, index) => {
    const text = runs
      .filter((run) => run && run.t === "text")
      .map((run) => String(run.v || ""))
      .join("");
    return { index, runs, text, length: weightedLength(text) };
  });
}

// ADR-0013: the single workspace-owned clean-text line projection.
// Runs are canonical; renderer, line limits, model baseline and draft restore
// all consume this projection. Tag labels/badges never contribute text, and
// newline Tags split lines exactly like the editor DOM.
function cleanText(seg, side) {
  const lines = projectLines(seg, side).map((line) => line.text);
  return { lines, joined: lines.join(" ") };
}

function tokensToCleanText(tokens) {
  return cleanText({ tgtRuns: tokensToRuns(tokens) }, "tgt");
}

function applyTextProjection(seg) {
  if (!seg || typeof seg !== "object") return seg;
  if (Array.isArray(seg.srcRuns) && seg.srcRuns.length) {
    const src = cleanText(seg, "src");
    seg.srcLines = src.lines;
    seg.src = src.joined;
  } else if (Array.isArray(seg.srcLines) && seg.srcLines.length) {
    seg.src = seg.srcLines.join(" ");
  }
  if (Array.isArray(seg.tgtRuns) && seg.tgtRuns.length) {
    const tgt = cleanText(seg, "tgt");
    seg.tgtLines = tgt.lines;
    seg.tgt = tgt.joined;
  } else if (Array.isArray(seg.tgtLines) && seg.tgtLines.length) {
    seg.tgt = seg.tgtLines.join(" ");
  }
  return seg;
}

// Project a fresh sidecar segment onto the workspace model. The input's src
// length is saved before overwrite because existing draft keys/srcLen use the
// old source summary length; keeping it preserves drafts saved before E294.
function projectSegmentText(seg) {
  if (!seg || typeof seg !== "object" || projectedSegments.has(seg)) return seg;
  projectedSegments.add(seg);
  if (seg.src !== undefined) seg._legacySrcLen = String(seg.src || "").length;
  return applyTextProjection(seg);
}

// In-place re-projection when an already-loaded row receives updated runs from
// a remote patch. It must not recapture _legacySrcLen.
function refreshSegmentText(seg) {
  return applyTextProjection(seg);
}

function projectSegments(segments) {
  if (!Array.isArray(segments)) return [];
  for (const seg of segments) projectSegmentText(seg);
  return segments;
}

function tagPillClass(run, rule) {
  const r = rule || tagRuleFor(run.token || run);
  if (r.kind === "placeholder") return "tag-placeholder";
  if (r.kind === "hidden") return "tag-hidden";
  if (r.kind === "color") return "tag-color";
  if (r.kind === "sprite") return "tag-sprite";
  if (r.kind === "item") return "tag-item";
  if (r.kind === "bold") return "tag-bold";
  if (r.kind === "italic") return "tag-italic";
  if (r.kind === "underline") return "tag-underline";
  return "tag-default";
}

function tagOutputOf(token) {
  if (!token || typeof token !== "object" || token.nativeError) return "";
  for (const box of [token.attrs, token]) {
    if (!box || typeof box !== "object") continue;
    for (const key of ["output", "id"]) {
      const value = box[key];
      if (value !== undefined && value !== null && String(value).trim() !== "") return String(value).trim();
    }
  }
  return "";
}

function tagFullValueOf(token) {
  const attrs = token && token.attrs;
  if (!attrs || typeof attrs !== "object") return "";
  const raw = attrs.attributes;
  const items = Array.isArray(raw) ? raw : (raw && typeof raw === "object" ? Object.values(raw) : []);
  let val = "";
  let display = "";
  for (const item of items) {
    if (!item || typeof item !== "object") continue;
    const key = String(item.name || "").toLowerCase();
    let value = item.value;
    if (value && typeof value === "object") value = value.value;
    const text = value === undefined || value === null ? "" : String(value);
    if (!text) continue;
    if (key === "val" && !val) val = text;
    else if (key === "displaytext" && !display) display = text;
  }
  return (val || display || "").replace(/\r?\n/g, "↵");
}

function tagValueOf(token) {
  return tagFullValueOf(token).slice(0, 48);
}

const TAG_LABEL_LONG_MAX = 32;
const TAG_LABEL_SHORT_MAX = 8;

function limitTagDisplayLabel(label, max) {
  const text = String(label || "");
  const chars = Array.from(text);
  if (chars.length <= max) return text;
  return chars.slice(0, Math.max(0, max - 1)).join("") + "…";
}

function tagDisplayLabel(run, rule, options) {
  const token = run.token || { t: "tag", name: run.name || "", display: run.display || run.displayText || "" };
  const r = rule || tagRuleFor(token);
  const output = tagOutputOf(token);
  const prefix = output ? "#" + output : "";
  const fallback = String(run.label || tagDisplayValue(token) || run.name || "tag").replace(/^mq:/, "");
  const value = tagFullValueOf(token);
  // Hidden rules intentionally abbreviate their own labels; leave that
  // compact form alone instead of expanding it via the long/short cap.
  if (r.kind === "hidden") return prefix || fallback.slice(0, 8);
  // No matching rule must never hide the tag: the translator has to confirm
  // the value. Matched rules may style it, but keep the value visible too.
  let label;
  if (r.kind === "color") label = [prefix, value || fallback || "C"].filter(Boolean).join(" ");
  else if (r.kind === "placeholder" || r.kind === "variable") label = [prefix, value || fallback || "占位"].filter(Boolean).join(" ");
  else if (r.kind === "sprite" || r.kind === "item") label = [prefix, value || r.label || fallback].filter(Boolean).join(" ");
  else if (r.kind === "bold") label = [prefix, value || fallback || "B"].filter(Boolean).join(" ");
  else if (r.kind === "italic") label = [prefix, value || fallback || "I"].filter(Boolean).join(" ");
  else if (r.kind === "underline") label = [prefix, value || fallback || "U"].filter(Boolean).join(" ");
  else if (uiConfig.tag_display === "short") label = [prefix, value].filter(Boolean).join(" ") || fallback;
  else label = [prefix, value || fallback].filter(Boolean).join(" ") || "tag";
  label = String(label || "");
  if (options && options.full) return label;
  return limitTagDisplayLabel(label, uiConfig.tag_display === "short"
    ? TAG_LABEL_SHORT_MAX : TAG_LABEL_LONG_MAX);
}

function tagIconSrc(rule) {
  const r = rule || {};
  if (r.kind !== "sprite" && r.kind !== "item") return "";
  const custom = String(r.icon || "").trim();
  if (custom) return custom;
  return r.kind === "item" ? "icons/item.svg" : "icons/sprite.svg";
}

function f3TagLabel(token) {
  const display = token && token.display;
  return String((display && display.text) || (typeof display === "string" ? display : "")
    || (token && token.label) || (token && token.name) || "tag");
}

function f3TagBase(label) {
  return String(label || "")
    .replace(/^[<{\[]\/?/, "")
    .replace(/[>}\]]$/, "")
    .replace(/^#\s*/, "")
    .trim()
    .split(/\s+/)[0]
    .replace(/=.*$/, "")
    .toLowerCase();
}

function f3TagClose(token) {
  const kind = String((token && (token.tagKind || token.kind))
    || (token && token.attrs && (token.attrs.tagKind || token.attrs.kind)) || "");
  if (/close|end/i.test(kind)) return true;
  if (/open|start/i.test(kind)) return false;
  return /^(<\/|\{\/|\[\/|\$\/)/.test(f3TagLabel(token));
}

function f3PairInfo(tokens, side) {
  const list = (tokens || []).filter((token) => token && token.t === "tag");
  const paired = new Set();
  const intervals = [];
  for (let i = 0; i < list.length; i += 1) {
    const closeToken = list[i];
    if (!f3TagClose(closeToken)) continue;
    const closeBase = f3TagBase(f3TagLabel(closeToken));
    if (!closeBase) continue;
    for (let j = i - 1; j >= 0; j -= 1) {
      if (paired.has(j) || f3TagClose(list[j])) continue;
      if (f3TagBase(f3TagLabel(list[j])) !== closeBase) continue;
      paired.add(j);
      paired.add(i);
      intervals.push({ open: j, close: i });
      break;
    }
  }
  let next = 0;
  const info = new Map();
  for (const span of intervals) {
    const id = `${side || "tag"}-${next += 1}`;
    // Depth is the number of intervals that fully contain this interval.
    const depth = intervals.filter((other) => other !== span
      && other.open < span.open && other.close > span.close).length;
    const openToken = list[span.open];
    const closeToken = list[span.close];
    info.set(openToken, { id, depth, close: false });
    info.set(closeToken, { id, depth, close: true });
  }
  for (let i = 0; i < list.length; i += 1) {
    if (paired.has(i)) continue;
    const token = list[i];
    info.set(token, {
      id: `${side || "tag"}-${next += 1}`,
      depth: 0,
      close: f3TagClose(token),
      standalone: true,
    });
  }
  return info;
}

function f3PairInfoFromRuns(lines, side) {
  const tokens = [];
  for (const line of lines || []) {
    for (const run of line || []) {
      if (run && run.t === "tag" && run.token) tokens.push(run.token);
    }
  }
  return f3PairInfo(tokens, side);
}

const domTagRegistry = new Map();
const domTagIds = new WeakMap();
let domTagSeq = 0;

function registerDomTagToken(token) {
  if (token && typeof token === "object") {
    const cachedId = domTagIds.get(token);
    if (cachedId && domTagRegistry.has(cachedId)) return cachedId;
  }
  const canonical = canonicalTagToken(token || { t: "tag", name: "", display: "" });
  const id = `tg-${++domTagSeq}`;
  domTagRegistry.set(id, canonical);
  if (token && typeof token === "object") domTagIds.set(token, id);
  // Keep hit-detail renders from growing the registry forever while leaving
  // plenty of headroom for the current editor/hit DOM.
  if (domTagRegistry.size > 20000) {
    const excess = domTagRegistry.size - 12000;
    let removed = 0;
    for (const key of domTagRegistry.keys()) {
      domTagRegistry.delete(key);
      if (++removed >= excess) break;
    }
  }
  return id;
}

function domTagToken(id) {
  return id ? domTagRegistry.get(String(id)) || null : null;
}

function renderTagPill(run, rule, pairInfo, focusable) {
  const r = rule || tagRuleFor(run.token || run);
  const token = registerDomTagToken(run.token || { t: "tag", name: run.name || "", display: { text: run.label || tagDisplayValue(run) || "" } });
  const style = r.kind === "color" && r.color ? ` style="--tag-accent:${esc(r.color)}"` : "";
  const icon = tagIconSrc(r);
  const info = pairInfo || {
    id: "",
    depth: 0,
    close: f3TagClose(run.token || {}),
    standalone: true,
  };
  // Closing tags must keep their full identity even when a style rule exists.
  // Non-closing pill bodies use the visible cap; the full label stays in
  // title/data-label (hover/accessibility) and never changes tokens/writeback.
  const fullLabel = info.close
    ? (run.label ? String(run.label) : tagDisplayLabel(run, r, { full: true }))
    : tagDisplayLabel(run, r, { full: true });
  const displayLabel = info.close ? fullLabel : tagDisplayLabel(run, r);
  const label = esc(displayLabel);
  const content = icon
    ? `<img class="tag-icon" src="${esc(icon)}" alt="" draggable="false"><span>${label}</span>`
    : label;
  const depth = Math.max(0, Math.min(3, Number(info.depth) || 0));
  const depthHtml = depth
    ? `<span class="f3-depth" aria-hidden="true">${"<i></i>".repeat(depth)}</span>`
    : "";
  const classes = ["tag-pill", "f3-tag", tagPillClass(run, r)];
  if (info.close) classes.push("f3-close");
  if (["color", "bold", "italic", "underline"].includes(r.kind)) classes.push("f3-mapped");
  return `<span class="${classes.join(" ")}"${style} contenteditable="false"${focusable ? ' tabindex="0"' : ""} title="${esc(fullLabel)}" data-label="${esc(fullLabel)}" data-tag-id="${esc(token)}" data-pair-id="${esc(info.id || "")}" data-tag-depth="${depth}"><span class="f3-dot" aria-hidden="true"></span>${depthHtml}${content}</span>`;
}

let f3PairHoverBound = false;
let f3PinnedPair = "";

function f3ApplyActivePair(pairId, self) {
  document.querySelectorAll(".f3-tag").forEach((tag) => {
    const on = pairId
      ? tag.dataset.pairId === pairId
      : !!self && tag === self;
    tag.classList.toggle("is-pair-active", on);
  });
}

function bindF3PairHover() {
  if (f3PairHoverBound) return;
  f3PairHoverBound = true;
  const closestTag = (target) => target && target.closest ? target.closest(".f3-tag") : null;
  document.addEventListener("pointerover", (event) => {
    const tag = closestTag(event.target);
    if (!tag || f3PinnedPair) return;
    f3ApplyActivePair(tag.dataset.pairId || "", tag);
  });
  document.addEventListener("pointerout", (event) => {
    const tag = closestTag(event.target);
    if (!tag || f3PinnedPair) return;
    if (event.relatedTarget && tag.contains(event.relatedTarget)) return;
    f3ApplyActivePair("", null);
  });
  document.addEventListener("focusin", (event) => {
    const tag = closestTag(event.target);
    if (!tag || f3PinnedPair) return;
    f3ApplyActivePair(tag.dataset.pairId || "", tag);
  });
  document.addEventListener("focusout", (event) => {
    const tag = closestTag(event.target);
    if (!tag || f3PinnedPair) return;
    f3ApplyActivePair("", null);
  });
  document.addEventListener("click", (event) => {
    const tag = closestTag(event.target);
    if (!tag) {
      if (f3PinnedPair) {
        f3PinnedPair = "";
        f3ApplyActivePair("", null);
      }
      return;
    }
    const id = tag.dataset.pairId || "";
    if (!id) {
      f3PinnedPair = "";
      f3ApplyActivePair("", tag);
      return;
    }
    f3PinnedPair = f3PinnedPair === id ? "" : id;
    if (f3PinnedPair) f3ApplyActivePair(id, null);
    else f3ApplyActivePair("", null);
  });
}
bindF3PairHover();

function tagCloseMatches(rule, token) {
  if (!rule || !rule.close) return false;
  const name = String(token && token.name || "");
  const display = String(token && (token.display && token.display.text || token.display) || "");
  return rulePatternMatches(rule.close, name, display);
}

function textStyleSpan(text, state) {
  const styles = [];
  if (state.bold) styles.push("font-weight:700");
  if (state.italic) styles.push("font-style:italic");
  if (state.underline) styles.push("text-decoration:underline");
  if (state.color) styles.push("color:" + state.color);
  return styles.length ? `<span style="${styles.join(";")}">${text}</span>` : text;
}

function scriptAwareTextHtml(text, state, fallback) {
  return splitScriptRuns(text, fallback).map((run) => {
    const styled = textStyleSpan(esc(run.text), state);
    return run.script === "latin" ? `<span class="font-latin">${styled}</span>` : styled;
  }).join("");
}

function renderRuns(lineRuns, pairInfo, side) {
  if (!Array.isArray(lineRuns)) return "";
  let out = "";
  const state = { bold: false, italic: false, underline: false, color: null };
  const fallback = fontScriptFallback(side || "target");
  for (const run of lineRuns) {
    if (run.t === "text") { out += scriptAwareTextHtml(run.v || "", state, fallback); continue; }
    if (run.t !== "tag") continue;
    const rule = tagRuleFor(run.token || {});
    if (rule.kind === "newline") continue;
    const name = String(run.name || (run.token && run.token.name) || "");
    const info = pairInfo && run.token ? pairInfo.get(run.token) : null;
    const isClose = info ? info.close : (/^\$?\/|close/i.test(String((run.token && (run.token.tagKind || run.token.kind)) || "")) || tagCloseMatches(rule, run.token));
    if (rule.kind === "bold") state.bold = !isClose;
    else if (rule.kind === "italic") state.italic = !isClose;
    else if (rule.kind === "underline") state.underline = !isClose;
    else if (rule.kind === "color") state.color = isClose ? null : rule.color;
    out += renderTagPill(run, rule, info, side === "target");
  }
  return out;
}
    return {
      tokensToRuns, runsFor, projectLines, weightedLength, cleanText, tokensToCleanText, projectSegmentText, refreshSegmentText, projectSegments, tagPillClass, tagValueOf, tagDisplayLabel, tagIconSrc, f3TagLabel, f3TagBase, f3TagClose, f3PairInfo, f3PairInfoFromRuns, registerDomTagToken, domTagToken, renderTagPill, f3ApplyActivePair, tagCloseMatches, textStyleSpan, scriptAwareTextHtml, renderRuns
    };
  }

  window.SerapiTagRender = { create };
})();
