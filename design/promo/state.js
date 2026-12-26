(async () => {
  // ---------------------------------------------------------------
  // Serapi promo demo state — built from the smoke test document text.
  // All metadata is synthetic; no real project/file/account names.
  // ---------------------------------------------------------------
  // Freeze all app timers for the capture (screenshot state only; page is
  // reloaded afterwards). Timers and intervals share the same id space.
  for (let t = 1; t < 50000; t += 1) { clearTimeout(t); clearInterval(t); }
  try { window.serapiHost.invokeEngineApi = () => Promise.resolve({ ok: false, error: 'promo-capture' }); } catch (_) {}
  try { if (typeof statusSyncTimer !== 'undefined') { clearTimeout(statusSyncTimer); statusSyncTimer = null; } } catch (_) {}
  try { if (typeof engineRefreshTimer !== 'undefined') { clearTimeout(engineRefreshTimer); engineRefreshTimer = null; } } catch (_) {}

  const clone = (x) => JSON.parse(JSON.stringify(x));
  const live = segments.slice();
  const s11 = clone(live.find((s) => s.no === 11));
  const s17 = clone(live.find((s) => s.no === 17));
  const colorOpen = clone(s11.srcRuns.find((r) => r.t === 'tag' && String(r.label).indexOf('<color') === 0));
  const colorClose = clone(s11.srcRuns.find((r) => r.t === 'tag' && String(r.label).indexOf('</color') === 0));
  const sprite = clone(s17.srcRuns.find((r) => r.t === 'tag' && String(r.label).indexOf('sprite') >= 0));

  const text = (v) => ({ t: 'text', v });
  const toRuns = (lines) => lines.map((line) => line.map((p) => (typeof p === 'string' ? text(p) : clone(p))));
  const linesText = (runs) => runs.map((rs) => rs.filter((r) => r.t === 'text').map((r) => r.v).join(''));
  const tagsOf = (runs) => runs.flat().filter((r) => r.t === 'tag').map((r) => ({ name: r.name, label: r.label }));

  const template = clone(s11);
  const rows = [
    { no: 1, status: 'confirmed', rate: 100, src: [['玩家获得了新道具：回复药 ×3。']], tgt: [['プレイヤーは新しいアイテム「回復薬」を3個入手しました。']] },
    { no: 2, status: 'confirmed', rate: 99, src: [['使用回复药，可以恢复 50 点血量。']], tgt: [['回復薬を使うと、HPを50回復できる。']] },
    {
      no: 3, status: 'reviewer2', rate: 88, qa: 2,
      src: [
        ['玩家获得了新道具：回复药 ×3。'],
        ['警告：', colorOpen, '血量不足', colorClose, '，请回复。'],
        ['玩家使用 ', sprite, ' 释放技能。'],
        ['回复药恢复 50 点血量。'],
        ['活动开启，请参加。'],
      ],
      tgt: [
        ['プレイヤーは新しいアイテム「回復薬」を3個入手しました。'],
        ['警告：', colorOpen, '残りHPが少ない', colorClose, '。回復してください。'],
        ['プレイヤーが ', sprite, ' を使ってスキルを発動する。'],
        ['回復薬は HP を 30 回復する。'],
        ['イベント開始。参加してください。'],
      ],
    },
    { no: 4, status: 'edited', rate: 82, src: [['打开道具详情，查看属性。']], tgt: [['アイテム詳細を開いて、ステータスを確認。']] },
    { no: 5, status: 'confirmed', rate: 100, src: [['强化成功，消耗 3 个素材。']], tgt: [['強化成功。素材を3個消費しました。']] },
    { no: 6, status: 'reviewer1', rate: 91, src: [['本次伤害为 1200。']], tgt: [['今回のダメージは 1200 です。']] },
    { no: 7, status: 'confirmed', rate: 100, src: [['等级提升了！']], tgt: [['レベルが上がりました！']] },
    { no: 8, status: 'untranslated', rate: 0, src: [['要继续吗？']], tgt: [['続けますか？']] },
    { no: 9, status: 'edited', rate: 76, src: [['活动期间，道具商店八折。']], tgt: [['イベント期間中、アイテムショップが20%オフ。']] },
    { no: 10, status: 'confirmed', rate: 100, src: [['已保存。']], tgt: [['保存しました。']] },
  ];

  const demo = rows.map((row) => {
    const seg = clone(template);
    const srcRuns = toRuns(row.src);
    const tgtRuns = toRuns(row.tgt);
    const srcLines = linesText(srcRuns);
    const tgtLines = linesText(tgtRuns);
    Object.assign(seg, {
      no: row.no,
      key: String(row.no - 1),
      src: srcLines.join(' '),
      tgt: tgtLines.join(' '),
      srcLines,
      tgtLines,
      srcRuns,
      tgtRuns,
      srcTags: tagsOf(srcRuns),
      tgtTags: tagsOf(tgtRuns),
      status: row.status,
      rate: row.rate,
      tmRate: row.rate,
      locked: false,
      maxLen: 0,
      comments: 0,
      contextId: '',
      speaker: '',
      qa: row.qa || 0,
      _virtual: false,
      _loading: false,
      previewTextLines: [],
    });
    delete seg._legacySrcLen;
    return seg;
  });

  const active = demo.find((s) => s.no === 3);
  const activeSrc = active.src;
  const activeTgt = active.tgt;

  const qa = [
    {
      severity: 'error', rule: '数字', ruleKey: 'digits',
      msg: '原文数字 “50” 在译文中缺少 1 处', line: 3, match: '50', side: 'source', number: '50',
      sourceTerm: '', targetTerm: '', lineText: active.srcLines[3],
      tagLabel: '', tagNo: '', tagMissing: false, tagForeign: false, tagCanonical: '',
      confidence: 'high', group: 'digits-missing',
    },
    {
      severity: 'error', rule: '数字', ruleKey: 'digits',
      msg: '译文多出数字 “30” 1 处', line: 3, match: '30', side: 'target', number: '30',
      sourceTerm: '', targetTerm: '', lineText: active.tgtLines[3],
      tagLabel: '', tagNo: '', tagMissing: false, tagForeign: false, tagCanonical: '',
      confidence: 'high', group: 'digits-extra',
    },
  ];

  const hitTpl = clone((hits || []).find((h) => h && h.type === 'TM') || {});
  const mkTm = (rate, src, tgt, who, when) => Object.assign(clone(hitTpl), {
    type: 'TM', rate,
    src, tgt, srcPlain: src, tgtPlain: tgt,
    srcTokens: [{ t: 'text', v: src }], tgtTokens: [{ t: 'text', v: tgt }],
    srcDetailTokens: [{ t: 'text', v: src }], tgtDetailTokens: [{ t: 'text', v: tgt }],
    tagDefs: [], detail: null, strictTags: false, tagPlanOk: true,
    res: 'Game_UI.xlsx', doc: 'Game_UI.xlsx', rowNo: null,
    creator: who, created: when, modifiedBy: who, modifiedTime: when,
    meta: 'Game_UI.xlsx · ' + who + ' · ' + when.slice(0, 10),
  });

  const tb = (src, tgt, tbName) => ({ type: 'TB', rate: 'TB', tbName, src, tgt });

  const demoHits = [
    mkTm('100%', activeSrc, activeTgt, '审校 A', '2026-11-28T09:14'),
    mkTm('96%', activeSrc.replace('回复药恢复 50 点血量。', '回复药恢复 50 点生命。'), activeTgt, '审校 B', '2026-11-27T16:20'),
    mkTm('88%', '玩家使用道具恢复血量。', 'プレイヤーはアイテムでHPを回復する。', '审校 C', '2026-11-26T11:05'),
    tb('回复药', '回復薬', 'Game Terms'),
    tb('技能', 'スキル', 'Game Terms'),
    tb('血量', 'HP', 'Game Terms'),
  ];

  const snapshot = {
    synthetic: true,
    project: { name: 'Project Aurora', file: 'chapter_03.xlsx', languages: 'ZH→JA' },
    current: 2,
    currentLine: 1,
    segments: demo,
    qa,
    hits: demoHits,
    dictionary: {
      term: '回復薬', reading: 'かいふくやく',
      meaning: '回复药。恢复少量生命值的道具。', source: '本地词典',
    },
  };

  applySnapshot(snapshot);

  // Status authority keeps older statuses when a snapshot reuses the same low
  // row keys; set the intended demo statuses explicitly.
  const wantedStatus = {
    1: 'confirmed', 2: 'confirmed', 3: 'reviewer2', 4: 'edited', 5: 'confirmed',
    6: 'reviewer1', 7: 'confirmed', 8: 'untranslated', 9: 'edited', 10: 'confirmed',
  };
  for (const seg of segments) {
    if (wantedStatus[seg.no]) seg.status = wantedStatus[seg.no];
  }
  const keyNames = {
    1: 'ev_0010', 2: 'ev_0020', 3: 'ev_0030', 4: 'ev_0040', 5: 'ev_0050',
    6: 'ev_0060', 7: 'ev_0070', 8: 'ev_0080', 9: 'ev_0090', 10: 'ev_0100',
  };
  for (const seg of segments) {
    if (keyNames[seg.no]) seg.key = keyNames[seg.no];
  }

  // The selected 100% TM hit carries the segment's Tag token structure, so
  // its structure comparison is 3 → 3 (not a false Tag 3 → 0).
  const flatTokens = (runs) => runs.flat().map((r) => (r.t === 'tag' ? clone(r.token) : { t: 'text', v: r.v }));
  if (hits && hits[0]) {
    hits[0].srcTokens = flatTokens(active.srcRuns);
    hits[0].tgtTokens = flatTokens(active.tgtRuns);
  }

  try {
    applyUiConfig(Object.assign({}, uiConfig, {
      outer_theme: 'paper', editor_theme: 'follow', tag_palette: 'follow',
      editor_font_size: 17, editor_line_style: 'zebra', tag_display: 'short',
      hit_order: 'tm', hit_insert_mode: 'caret', line_count_mode: 'all',
      text_tone: 'standard', ui_font_size: 'comfortable',
      show_dict_card: true, dict_personal_first: true,
    }));
  } catch (err) { console.error('applyUiConfig', err); }

  // Explicit re-render after the snapshot (boot render is driven by the real sync).
  renderSegmentList();
  renderEditor(segments[state.current]);
  renderQA();
  renderHits();

  // Expand/select the first hit; reference tab selected.
  state.selectedHit = 0;
  const refTab = document.querySelector('#railTabReference');
  if (refTab) refTab.click();

  // Hide the information block for the wide hero shot.
  const info = document.querySelector('#infoSection');
  if (info) info.hidden = true;

  // Deterministic split.
  try { localStorage.setItem('serapi:split', '50'); } catch (_) {}
  applySplit(50);

  // Drop the virtual-list scaffold from the 2500-row document; the demo is 10 rows.
  virtualRowsEnabled = false;
  virtualTotal = 0;
  documentRowTotal = 10;
  try { workspaceSource = 'engine-listRows'; } catch (_) {}
  renderSegmentList();
  const segCount = document.querySelector('#segCount');
  if (segCount) segCount.textContent = '10';

  try { setConnectionState(true); } catch (_) {}
  const setText = (sel, value) => { const el = document.querySelector(sel); if (el) el.textContent = value; };
  setText('.crumb-project', 'Project Aurora');
  setText('.crumb-file', 'chapter_03.xlsx');
  setText('.crumb .lang', 'ZH→JA');
  setText('#progressText', '1,240 / 2,150');
  const bar = document.querySelector('.mini-progress i');
  if (bar) bar.style.width = '58%';
  setText('#statusNote', 'QA · 点击检查项定位');

  try { clearTimeout(statusSyncTimer); statusSyncTimer = null; } catch (_) {}
  try { clearTimeout(engineRefreshTimer); engineRefreshTimer = null; } catch (_) {}
  for (let t = 1; t < 50000; t += 1) { clearTimeout(t); clearInterval(t); }

  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));

  return JSON.stringify({ segments: segments.length, qa: qaIssues.length, hits: hits.length, cur: state.current });
})()
