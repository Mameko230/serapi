(async () => {
  const snap = __STATE__;
  applySnapshot(snap);
  applyUiConfig({
    outer_theme: 'paper',
    editor_theme: 'follow',
    tag_palette: 'follow',
    editor_font_size: 17,
    editor_line_style: 'a',
    tag_display: 'short',
    hit_order: 'tm',
  });
  document.body.classList.remove('workspace-empty');
  const welcome = document.querySelector('#welcome');
  if (welcome) welcome.hidden = true;

  const p = snap.project;
  const projectEl = document.querySelector('.crumb-project');
  if (projectEl) projectEl.textContent = p.name;
  const fileEl = document.querySelector('.crumb-file');
  if (fileEl) { fileEl.textContent = p.file; fileEl.style.display = ''; }
  const langEl = document.querySelector('.crumb .lang');
  if (langEl) { langEl.textContent = p.languages; langEl.style.display = ''; }
  const sep = document.querySelector('.crumb svg');
  if (sep) sep.style.display = '';

  const setLabel = (sel, value) => {
    const el = document.querySelector(sel);
    if (!el) return;
    const hint = el.querySelector('.col-hint');
    el.textContent = value;
    if (hint) el.appendChild(hint);
  };
  setLabel('.col-label.source', '原文 · 日本語 ');
  setLabel('.col-label.target', '译文 · 中文 ');

  state.current = 2;
  renderSegmentList();
  renderEditor(segments[2]);
  renderQA();
  renderHits();

  // Deterministic column split for the promo capture (even source/target).
  try { localStorage.setItem('serapi:split', '50'); } catch (_) {}
  applySplit(50);

  document.querySelector('#statusNote').textContent = 'QA · 点击检查项定位';
  const autosave = document.querySelector('#autosaveNote');
  if (autosave) autosave.textContent = '草稿已保存';
  const build = document.querySelector('#buildInfo');
  if (build) build.style.display = 'none';
  const source = document.querySelector('#dataSource');
  if (source) source.style.display = 'none';

  return JSON.stringify({
    segments: segments.length,
    hits: hits.length,
    qa: qaIssues.length,
    tags: !!(segments[2] && segments[2].srcRuns),
    theme: document.body.className,
  });
})()
