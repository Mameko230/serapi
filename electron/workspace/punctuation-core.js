/* Punctuation and quote primitives shared by the editor view. */
(function () {
  if (window.SerapiPunctuationCore) return;

  function create(deps) {
    const document = deps.document;
const PUNCT_FULL = new Set("、。，．！？：；（）［］｛｝〜～…—・〈〉《》【】〔〕〖〗〘〙〚〛‥");
const PUNCT_HALF = new Set(", .!?:;()[]{}~/\\|<>");
const QUOTE_PUNCT = new Set("“”‘’「」『』\"'＂＇");
const PUNCT_PAIR_FULL_TO_HALF = {
  "、": ",", "。": ".", "，": ",", "．": ".", "！": "!", "？": "?", "：": ":",
  "；": ";", "（": "(", "）": ")", "［": "[", "］": "]", "｛": "{", "｝": "}",
  "〜": "~", "～": "~", "・": "·", "…": "...", "‥": "..", "—": "-",
  "〈": "<", "〉": ">", "《": "<", "》": ">", "【": "[", "】": "]",
  "〔": "(", "〕": ")", "〖": "[", "〗": "]", "〘": "[", "〙": "]",
  "〚": "[", "〛": "]", "／": "/", "＼": "\\", "｜": "|", "＜": "<", "＞": ">",
  "＃": "#", "＆": "&", "＊": "*", "＋": "+", "－": "-", "＝": "=", "＠": "@",
  "＿": "_", "｀": "`", "＄": "$", "％": "%", "＾": "^",
};
const PUNCT_PAIR_HALF_TO_FULL = {
  ",": "，", ".": "。", "!": "！", "?": "？", ":": "：", ";": "；",
  "(": "（", ")": "）", "[": "［", "]": "］", "{": "｛", "}": "｝",
  "~": "～", "-": "—", "·": "・", "/": "／", "\\": "＼", "|": "｜",
  "<": "＜", ">": "＞", "#": "＃", "&": "＆", "*": "＊", "+": "＋",
  "=": "＝", "@": "＠", "_": "＿", "`": "｀", "$": "＄", "%": "％", "^": "＾",
};
const PUNCT_NAMES = {
  "～": "全角波浪号", "~": "半角波浪号", "〜": "波型 dash", "・": "全角中点",
  "·": "半角中点", "　": "全角空格", " ": "半角空格", "！": "全角感叹号",
  "!": "半角感叹号", "？": "全角问号", "?": "半角问号", "：": "全角冒号",
  ":": "半角冒号", "，": "全角逗号", ",": "半角逗号", "。": "句号",
  ".": "半角句点", "、": "顿号", "「": "左引号", "」": "右引号",
  "/": "半角斜杠", "／": "全角斜杠", "\\": "半角反斜杠", "＼": "全角反斜杠",
  "|": "半角竖线", "｜": "全角竖线", "<": "半角小于号", ">": "半角大于号",
  "＜": "全角小于号", "＞": "全角大于号", "《": "书名号", "》": "书名号",
  "【": "方头括号", "】": "方头括号", "〔": "龟甲括号", "〕": "龟甲括号",
};
function isSpaceChar(ch) {
  return ch === " " || ch === "　" || ch === "\u00a0";
}

const QUOTE_OPEN_TO_CLOSE = { "“": "”", "‘": "’", "「": "」", "『": "』" };
const QUOTE_CLOSE_TO_OPEN = { "”": "“", "’": "‘", "」": "「", "』": "『" };
const QUOTE_WORD_CHAR = /[A-Za-z0-9\u00c0-\u024f]/;

function quoteInfo(ch) {
  if (QUOTE_OPEN_TO_CLOSE[ch]) return { open: true, family: ch, close: QUOTE_OPEN_TO_CLOSE[ch] };
  if (QUOTE_CLOSE_TO_OPEN[ch]) return { open: false, family: QUOTE_CLOSE_TO_OPEN[ch], close: ch };
  if (ch === '"') return { open: null, family: "ascii-double", close: '"' };
  if (ch === "'") return { open: null, family: "ascii-single", close: "'" };
  return null;
}

function isApostropheAt(text, index) {
  if (text[index] !== "'") return false;
  const before = text[index - 1] || "";
  const after = text[index + 1] || "";
  // don't / it's 的撇号不是引号；句首/句尾的单引号仍可参与配对。
  return QUOTE_WORD_CHAR.test(before) && QUOTE_WORD_CHAR.test(after);
}

function pairQuoteEvents(events) {
  const stacks = new Map();
  const anyOpen = () => Array.from(stacks.values()).some((stack) => stack.length);
  for (const event of events) {
    const info = quoteInfo(event.ch);
    if (!info) continue;
    event.quoteInfo = info;
    const key = info.family;
    if (!stacks.has(key)) stacks.set(key, []);
    const stack = stacks.get(key);
    if (info.open === true) {
      stack.push(event);
      event.role = "open";
    } else if (info.open === false) {
      if (stack.length) {
        const open = stack.pop();
        open.status = "pair";
        open.role = "open";
        event.status = "pair";
        event.role = "close";
        event.partner = open;
        open.partner = event;
      } else {
        event.role = "close";
        event.status = anyOpen() ? "error" : "boundary";
        event.direction = "backward";
      }
    } else if (stack.length) {
      const open = stack.pop();
      open.status = "pair";
      open.role = "open";
      event.status = "pair";
      event.role = "close";
      event.partner = open;
      open.partner = event;
    } else {
      stack.push(event);
      event.role = "open";
    }
  }
  for (const stack of stacks.values()) {
    for (const event of stack) {
      event.status = "boundary";
      event.role = "open";
      event.direction = "forward";
    }
  }
  return events;
}

function quoteTextEvents(side) {
  const selector = side === "source" ? "#codePane .source-text" : "#codePane .target-text";
  const cells = Array.from(document.querySelectorAll(selector));
  const events = [];
  for (const cell of cells) {
    const row = cell.closest(".code-row");
    const line = row ? Number(row.dataset.line) || 0 : 0;
    const walker = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        const parent = node.parentElement;
        if (!parent || parent.closest(".tag-pill, .punct-overlay")) return NodeFilter.FILTER_REJECT;
        return node.nodeValue ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
      },
    });
    let node = walker.nextNode();
    while (node) {
      const text = node.nodeValue || "";
      for (let i = 0; i < text.length; i += 1) {
        if (!quoteInfo(text[i])) continue;
        if (isApostropheAt(text, i)) continue;
        events.push({ node, offset: i, ch: text[i], line, side, text });
      }
      node = walker.nextNode();
    }
  }
  return pairQuoteEvents(events);
}

function quoteIssuesFromLines(lines, fallback) {
  const events = [];
  (Array.isArray(lines) ? lines : []).forEach((line, lineIndex) => {
    const text = String(line || "");
    for (let i = 0; i < text.length; i += 1) {
      if (!quoteInfo(text[i])) continue;
      if (isApostropheAt(text, i)) continue;
      events.push({ ch: text[i], line: lineIndex, offset: i, text, side: "target" });
    }
  });
  return pairQuoteEvents(events).filter((event) => event.status !== "pair").map((event) => {
    const open = event.role === "open";
    const quoteName = event.ch === "「" || event.ch === "」" ? "日文引号"
      : event.ch === "『" || event.ch === "』" ? "日文双引号"
        : "引号";
    const expected = open ? event.quoteInfo.close : QUOTE_CLOSE_TO_OPEN[event.ch] || event.ch;
    return {
      severity: event.status === "error" ? "error" : "warn",
      rule: "引号",
      line: event.line,
      msg: open
        ? `段末有开${quoteName} ${event.ch}，可能跨段；找另一头核对`
        : `段首有闭${quoteName} ${event.ch}，可能跨段；找另一头核对`,
      quote: event.ch,
      expected,
      direction: open ? "forward" : "backward",
      quoteFind: event.status === "boundary",
      quoteStatus: event.status,
    };
  });
}

function punctKind(ch) {
  if (!ch) return "";
  if (isSpaceChar(ch)) return "space";
  if (QUOTE_PUNCT.has(ch)) return "";
  if (PUNCT_FULL.has(ch)) return "full";
  if (PUNCT_HALF.has(ch)) return "half";
  if (Object.prototype.hasOwnProperty.call(PUNCT_PAIR_FULL_TO_HALF, ch)) return "full";
  if (ch === "·") return "half";
  const cp = ch.codePointAt(0);
  // Do not treat whole fullwidth/CJK blocks as punctuation: fullwidth Latin
  // letters/digits, iteration marks, Hangzhou numerals, combining marks and
  // non-punctuation symbols are text. Actual punctuation still comes from the
  // Unicode P category plus the explicit conversion symbols above.
  if (/\p{P}/u.test(ch) || /[|<>$+^=]/.test(ch)) return cp < 0x80 ? "half" : "full";
  // Vertical and small CJK compatibility forms keep their existing long-tail
  // punctuation classification.
  if ((cp >= 0xfe10 && cp <= 0xfe19)
      || (cp >= 0xfe30 && cp <= 0xfe4f)
      || (cp >= 0xfe50 && cp <= 0xfe6b)) return "full";
  return "";
}

function punctReplacement(ch, kind) {
  if (kind === "space") return isSpaceChar(ch) && ch !== " " ? " " : "　";
  const table = kind === "full" ? PUNCT_PAIR_FULL_TO_HALF : PUNCT_PAIR_HALF_TO_FULL;
  if (table[ch]) return table[ch];
  const cp = ch.codePointAt(0);
  if (kind === "full" && cp >= 0xff01 && cp <= 0xff5e) {
    return punctKind(ch) === "full" ? String.fromCodePoint(cp - 0xfee0) : "";
  }
  if (kind === "half" && cp >= 0x21 && cp <= 0x7e) {
    return String.fromCodePoint(cp + 0xfee0);
  }
  return "";
}

    return {
      isSpaceChar,
      punctKind,
      punctReplacement,
      punctName: (ch) => PUNCT_NAMES[ch] || "",
      quoteTextEvents,
      quoteIssuesFromLines,
    };
  }

  window.SerapiPunctuationCore = { create };
})();
