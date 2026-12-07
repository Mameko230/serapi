/* First-run/onboarding tour. Extracted from app.js without changing steps or storage keys. */
(function () {
  if (window.SerapiOnboardingTour) return;

  function create(deps) {
    const document = deps.document;
    const window = deps.window;
    const storage = deps.storage;
    const getSegments = deps.getSegments;
    const toast = deps.toast;
const TOUR_KEY = "serapi:onboardingTourSeen";
const TOUR_MODE_KEY = "serapi:onboardingTourMode";
const SIMPLE_TOUR_STEPS = [
  { target: ".panel.segments", title: "段列表", body: "这里是文档的全部段落。点击任意段即可切换；顶部可以跳转、筛选和按状态查看进度。" },
  { target: ".editor", title: "编辑区", body: "左侧原文只读，右侧译文可直接编辑。Ctrl+Enter 写回并确认，Ctrl+S 只保存。" },
  { target: "#rail", title: "检查与记忆", body: "右栏集中显示 QA、TM/TB 命中和术语库来源；Ctrl+K 可以检索翻译记忆上下文。" },
  { target: "#moreBtn", title: "更多与设置", body: "字体、标点显形、新手引导和版本更新都在这里。设置会保存在本机。" },
];
const TOUR_ICONS = {
  doc: '<path d="M6 3h9l3 3v15H6z"/><path d="M9 9h6M9 13h6"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13 5l4 4"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  list: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  filter: '<path d="M4 6h16l-6 7v5l-4 2v-7z"/>',
  row: '<rect x="4" y="5" width="16" height="14" rx="2"/><path d="M4 10h16M4 14h16"/>',
  limit: '<path d="M4 8h16M4 12h10M4 16h6"/>',
  check: '<path d="m5 13 4 4L19 7"/>',
  save: '<path d="M5 3h11l3 3v15H5z"/><path d="M8 3v6h8V3M8 21v-7h8v7"/>',
  copy: '<rect x="8" y="8" width="11" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h2"/>',
  term: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 1 4 16.5z"/><path d="M8 7h7M8 10h5"/><path d="M17 16v5M14.5 18.5h5"/>',
  bolt: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
  tag: '<path d="M20 13 11 22l-9-9V3h10z"/><circle cx="7.5" cy="7.5" r="1.2"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
  keyboard: '<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M7 10h.01M11 10h.01M15 10h.01M7 14h10"/>',
  quality: '<path d="m12 3 2.6 5.2 5.7.8-4.1 4 1 5.7-5.2-2.7-5.2 2.7 1-5.7-4.1-4 5.7-.8z"/>',
  memory: '<ellipse cx="12" cy="6" rx="7" ry="3"/><path d="M5 6v6c0 1.7 3.1 3 7 3s7-1.3 7-3V6M5 12v6c0 1.7 3.1 3 7 3s7-1.3 7-3v-6"/>',
  context: '<path d="M4 5h16v12H8l-4 4z"/><path d="M8 9h8M8 13h5"/>',
  more: '<circle cx="5" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="19" cy="12" r="1.2"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1-1.7 1.7-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.6V20h-2.4v-.1a1.7 1.7 0 0 0-1.1-1.6 1.7 1.7 0 0 0-1.9.3l-.1.1L8 17l.1-.1a1.7 1.7 0 0 0 .3-1.9A1.7 1.7 0 0 0 6.8 14H6.7v-2.4h.1a1.7 1.7 0 0 0 1.6-1.1 1.7 1.7 0 0 0-.3-1.9L8 8.5l1.7-1.7.1.1a1.7 1.7 0 0 0 1.9.3A1.7 1.7 0 0 0 12.8 6V6h2.4v.1a1.7 1.7 0 0 0 1 1.6 1.7 1.7 0 0 0 1.9-.3l.1-.1 1.7 1.7-.1.1a1.7 1.7 0 0 0-.3 1.9 1.7 1.7 0 0 0 1.6 1h.1V14h-.1a1.7 1.7 0 0 0-1.7 1Z"/>',
};
const DETAILED_TOUR_STEPS = [
  {
    chapter: "01 · 工作区", target: ".crumb", title: "项目与文档",
    body: "顶栏跟着当前 memoQ 文档。",
    features: [["doc", "项目 / 文件"], ["info", "语言方向"]],
  },
  {
    chapter: "01 · 工作区", target: ".command", title: "全局搜索",
    body: "一个入口找段、术语、记忆和命令。",
    features: [["search", "段", "Ctrl K"], ["term", "术语"], ["memory", "记忆"], ["keyboard", "命令"]],
  },
  {
    chapter: "02 · 段列表", target: ".panel.segments .panel-head", title: "段列表",
    body: "段数、跳转、筛选都在这里。",
    features: [["list", "段数"], ["search", "跳转", "Ctrl G"], ["filter", "状态筛选"], ["search", "全文搜索"]],
  },
  {
    chapter: "02 · 段列表", target: "#segList", title: "段行",
    body: "状态、预览和当前段一眼可见。",
    features: [["row", "段号"], ["tag", "状态"], ["list", "点击切换"]],
  },
  {
    chapter: "03 · 编辑器头部", target: "#limitChip", title: "编辑器头部",
    body: "段身份和本段限制。",
    features: [["info", "段号 / rowId"], ["limit", "限制"], ["limit", "原文对照"], ["info", "段信息"]],
  },
  {
    chapter: "03 · 编辑器头部", target: "#editorActions", title: "动作组",
    body: "悬停显示功能和快捷键。",
    features: [["check", "确认", "Ctrl+Enter"], ["save", "保存", "Ctrl+S"], ["copy", "复制原文", "Ctrl+Shift+S"], ["term", "术语", "Ctrl+E"], ["bolt", "快捷术语", "Ctrl+Q"], ["tag", "插入 Tag", "F9"]],
  },
  {
    chapter: "04 · 编辑区", target: ".cols-head", title: "原文与译文",
    body: "左侧只读，右侧可编辑。",
    features: [["doc", "原文只读"], ["edit", "译文编辑"], ["list", "拖分隔条"]],
  },
  {
    chapter: "04 · 编辑区", target: "#codePane", title: "行与 Tag",
    body: "行号、Tag、换行都对齐原文。",
    features: [["row", "行号"], ["tag", "Tag 规则"], ["tag", "F9 插入"], ["list", "换行"]],
  },
  {
    chapter: "04 · 编辑区", target: "#codePane", title: "当前行与标点",
    body: "当前行有底色，标点可显形。",
    features: [["row", "当前行"], ["info", "标点弱 / 强 / 关"], ["info", "点击提示"]],
  },
  {
    chapter: "04 · 编辑区", target: ".editor-foot", title: "键盘与草稿",
    body: "两个核心快捷键，草稿自动保存。",
    features: [["check", "确认", "Ctrl+Enter"], ["save", "保存", "Ctrl+S"], ["save", "本地草稿"]],
  },
  {
    chapter: "05 · 右栏", target: ".qa-section", title: "QA",
    body: "只提醒，不改译文。",
    features: [["quality", "数字"], ["tag", "Tag"], ["term", "术语"], ["row", "行长"]],
  },
  {
    chapter: "05 · 右栏", target: ".hits-section", title: "记忆与术语",
    body: "命中、详情和插入。",
    features: [["memory", "TM"], ["term", "TB"], ["bolt", "AR"], ["keyboard", "双击 / Ctrl+数字"]],
  },
  {
    chapter: "05 · 右栏", target: "#contextPanel", fallback: ["#infoSection", "#rail"], title: "资料区",
    body: "段信息、语境、词典和相似句。",
    features: [["info", "段信息"], ["context", "语境"], ["doc", "词典"], ["search", "相似句"]],
  },
  {
    chapter: "06 · 更多与设置", target: "#moreBtn", title: "更多与设置",
    body: "外观、工具和重看引导。",
    features: [["more", "更多菜单"], ["settings", "设置分类"], ["search", "查找替换"], ["info", "重看引导"]],
  },
];
let tourIndex = 0;
let tourMode = readTourMode();

function readTourMode() {
  try { return storage.getItem(TOUR_MODE_KEY) === "simple" ? "simple" : "detailed"; }
  catch (_) { return "detailed"; }
}

function saveTourMode(mode) {
  try { storage.setItem(TOUR_MODE_KEY, mode); } catch (_) {}
}

function tourSeen() {
  try { return storage.getItem(TOUR_KEY) === "1"; } catch (_) { return true; }
}

function markTourSeen() {
  try { storage.setItem(TOUR_KEY, "1"); } catch (_) {}
}

function tourSteps() {
  return tourMode === "simple" ? SIMPLE_TOUR_STEPS : DETAILED_TOUR_STEPS;
}

function currentTourStep() {
  return tourSteps()[tourIndex] || null;
}

function tourChapterNumber(step) {
  const match = /^(\d{2})/.exec(String((step && step.chapter) || ""));
  return Math.max(1, Math.min(6, Number(match && match[1]) || 1));
}

function simpleIndexForChapter(step) {
  const chapter = tourChapterNumber(step);
  if (chapter <= 2) return 0;
  if (chapter <= 4) return 1;
  if (chapter === 5) return 2;
  return 3;
}

function detailedIndexForSimple(simpleIndex) {
  return [2, 6, 10, 13][Math.max(0, Math.min(3, Number(simpleIndex) || 0))] || 0;
}

function tourTarget(step) {
  if (!step) return null;
  const selectors = [step.target].concat(Array.isArray(step.fallback) ? step.fallback : []);
  for (const selector of selectors) {
    if (!selector) continue;
    const target = document.querySelector(selector);
    if (!target) continue;
    const rect = target.getBoundingClientRect();
    if (rect.width >= 4 && rect.height >= 4) return target;
  }
  return null;
}

function positionTour() {
  const layer = document.querySelector("#tourLayer");
  const hole = document.querySelector("#tourHole");
  const card = document.querySelector("#tourCard");
  if (!layer || layer.hidden || !hole || !card) return;
  const step = currentTourStep();
  const target = tourTarget(step);
  let rect = target ? target.getBoundingClientRect() : null;
  if (!rect || rect.width < 4 || rect.height < 4) {
    rect = { left: 24, top: 92, width: Math.max(320, window.innerWidth - 48), height: 220 };
  }
  const pad = 8;
  const left = Math.max(4, rect.left - pad);
  const top = Math.max(4, rect.top - pad);
  const width = Math.min(window.innerWidth - 8, Math.max(40, rect.width + pad * 2));
  const height = Math.min(window.innerHeight - 8, Math.max(40, rect.height + pad * 2));
  hole.style.left = `${left}px`;
  hole.style.top = `${top}px`;
  hole.style.width = `${width}px`;
  hole.style.height = `${height}px`;
  const cardWidth = card.offsetWidth || 398;
  const cardHeight = Math.min(card.offsetHeight || 190, window.innerHeight - 32);
  const below = top + height + 14;
  const cardTop = below + cardHeight < window.innerHeight - 16
    ? below : Math.max(16, top - cardHeight - 14);
  const cardLeft = Math.max(16, Math.min(rect.left, window.innerWidth - cardWidth - 16));
  card.style.left = `${cardLeft}px`;
  card.style.top = `${cardTop}px`;
}

function renderTourStep() {
  const layer = document.querySelector("#tourLayer");
  if (!layer) return;
  const steps = tourSteps();
  const step = steps[tourIndex];
  if (!step) { finishTour(); return; }
  const detailed = tourMode === "detailed";
  const mode = document.querySelector("#tourMode");
  const stepLabel = document.querySelector("#tourStep");
  const chapter = document.querySelector("#tourChapter");
  const title = document.querySelector("#tourTitle");
  const body = document.querySelector("#tourBody");
  const features = document.querySelector("#tourFeatures");
  const progress = document.querySelector("#tourProgress");
  const next = document.querySelector("#tourNext");
  const switcher = document.querySelector("#tourSwitch");
  const card = document.querySelector("#tourCard");
  if (card) {
    card.classList.toggle("is-simple", !detailed);
    card.classList.toggle("is-detailed", detailed);
  }
  if (mode) mode.textContent = detailed ? "新手引导 · 详细版" : "新手引导 · 简洁版";
  if (stepLabel) stepLabel.textContent = `${tourIndex + 1} / ${steps.length}`;
  if (chapter) {
    chapter.hidden = !detailed;
    if (detailed) {
      chapter.innerHTML = `<b>${step.chapter}</b><span>第 ${tourChapterNumber(step)} / 6 分区</span>`;
    }
  }
  if (title) title.textContent = step.title;
  if (body) body.textContent = step.body;
  if (features) {
    const items = detailed && Array.isArray(step.features) ? step.features : [];
    features.hidden = !items.length;
    features.innerHTML = items.map((item) => {
      const icon = TOUR_ICONS[item[0]] || TOUR_ICONS.more;
      const shortcut = item[2] ? `<kbd>${item[2]}</kbd>` : "";
      return `<li><span class="tour-fi"><svg viewBox="0 0 24 24">${icon}</svg></span><b>${item[1]}</b>${shortcut}</li>`;
    }).join("");
  }
  if (progress) {
    progress.hidden = !detailed;
    const current = tourChapterNumber(step);
    progress.innerHTML = [1, 2, 3, 4, 5, 6].map((n) =>
      `<i class="${n < current ? "done" : n === current ? "on" : ""}"></i>`).join("");
  }
  if (next) next.textContent = tourIndex === steps.length - 1 ? "完成" : "下一步";
  if (switcher) switcher.textContent = detailed ? "切换简洁版" : "切换详细版";
  positionTour();
}

function switchTourMode() {
  const step = currentTourStep();
  if (tourMode === "detailed") {
    const simpleIndex = simpleIndexForChapter(step);
    tourMode = "simple";
    saveTourMode(tourMode);
    tourIndex = simpleIndex;
  } else {
    const detailedIndex = detailedIndexForSimple(tourIndex);
    tourMode = "detailed";
    saveTourMode(tourMode);
    tourIndex = detailedIndex;
  }
  renderTourStep();
}

function finishTour() {
  const layer = document.querySelector("#tourLayer");
  if (layer) layer.hidden = true;
  markTourSeen();
}

function startTour(force) {
  if (!getSegments().length) {
    if (force) toast("先打开一个文档，再查看新手引导");
    return;
  }
  const layer = document.querySelector("#tourLayer");
  if (!layer) return;
  tourIndex = 0;
  layer.hidden = false;
  renderTourStep();
}

function maybeShowTour() {
  if (tourSeen() || !getSegments().length) return;
  const layer = document.querySelector("#tourLayer");
  if (layer && !layer.hidden) return;
  const welcome = document.querySelector("#welcome");
  if (welcome && !welcome.hidden) return;
  startTour(false);
}

function advanceTour(delta) {
  const steps = tourSteps();
  tourIndex += delta;
  if (tourIndex >= steps.length) finishTour();
  else if (tourIndex < 0) tourIndex = 0;
  else renderTourStep();
}

function initTour() {
  const layer = document.querySelector("#tourLayer");
  if (!layer || initTour.bound) return;
  initTour.bound = true;
  layer.addEventListener("click", (event) => {
    if (event.target.closest("#tourCard")) return;
    advanceTour(1);
  });
  document.querySelector("#tourSkip")?.addEventListener("click", (event) => {
    event.stopPropagation();
    finishTour();
  });
  document.querySelector("#tourNext")?.addEventListener("click", (event) => {
    event.stopPropagation();
    advanceTour(1);
  });
  document.querySelector("#tourSwitch")?.addEventListener("click", (event) => {
    event.stopPropagation();
    switchTourMode();
  });
  document.addEventListener("keydown", (event) => {
    if (layer.hidden) return;
    if (event.key === "Escape") {
      event.preventDefault();
      finishTour();
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      advanceTour(1);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      advanceTour(-1);
    }
  });
  window.addEventListener("resize", () => { if (!layer.hidden) positionTour(); });
  document.querySelector("#replayTour")?.addEventListener("click", () => {
    const settings = document.querySelector("#settings");
    if (settings) settings.hidden = true;
    startTour(true);
  });
}

    return {
      init: initTour,
      maybeShow: maybeShowTour,
      start: startTour,
      finish: finishTour,
      switchMode: switchTourMode,
      steps: tourSteps,
      simpleIndexForChapter,
      detailedIndexForSimple,
      mode: () => tourMode,
      index: () => tourIndex,
    };
  }

  window.SerapiOnboardingTour = { create };
})();
