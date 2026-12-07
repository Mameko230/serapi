/* memoQ 行状态枚举 → Serapi 状态列。ESM 源模块。*/

export function fromMeta(meta, hasTarget) {
  var st = String((meta && meta.status) || '');
  var low = st.toLowerCase();
  if (/proofread|proofreader|r2[-_\s]*confirmed|reviewer[-_\s]*2|proofreader[-_\s]*2/.test(low)) return 'reviewer2';
  if (/reviewed|r1[-_\s]*confirmed|reviewer[-_\s]*1|proofreader[-_\s]*1/.test(low)) return 'reviewer1';
  if (/rejected/.test(low)) return 'rejected';
  if (/manuallyconfirmed|tr[-_\s]*confirmed|(^|[^a-z])translated(confirmed)?([^a-z]|$)|(^|[^a-z])confirmed([^a-z]|$)/.test(low)) return 'confirmed';
  if (/pre[-_\s]*translated|assembled|machine[-_\s]*translated|xtranslated/.test(low)) {
    return hasTarget ? 'edited' : 'untranslated';
  }
  if (/not[-_\s]*started|untrans|empty/.test(low)) return 'untranslated';
  if (/edited/.test(low)) return hasTarget ? 'edited' : 'untranslated';
  return hasTarget ? 'edited' : 'untranslated';
}

export function observe(onChange) {
  if (!window.MutationObserver || !document.body) return;
  var timer = null;
  var changedRows = {};
  var observer = new MutationObserver(function (mutations) {
    var relevant = false;
    for (var i = 0; i < mutations.length; i++) {
      var m = mutations[i];
      var node = m.target;
      try {
        var el = node && (node.nodeType === 1 ? node : (node.parentElement || node.parentNode));
        var roleRow = el && el.closest && el.closest('[role="row"]');
        if (!roleRow) continue;
        // 正文变化也要进入行刷新：远端编辑发生在 Engine 的编辑器里。
        // 工作区自己的输入不会修改 Engine；本地写回的 echo 由内容 hash 去重。
        // memoQ 新版状态单元格是 .translation-row 的兄弟节点，
        // 不能只按 .translation-row 过滤，否则拒绝/确认状态永远收不到。
        var tr = roleRow.querySelector('.translation-row');
        var rid = tr && tr.getAttribute('data-row-id');
        if ((rid === null || rid === undefined || rid === '') && el.closest) {
          var cell = el.closest('[id^="status-cell-"]');
          var mm = cell && /status-cell-(\d+)/.exec(cell.id || '');
          if (mm) rid = mm[1];
        }
        if (rid !== null && rid !== undefined && rid !== '') changedRows[rid] = true;
        if (m.type === 'attributes') { relevant = true; break; }
        if (m.type === 'characterData' && node.parentElement) { relevant = true; break; }
        if (m.type === 'childList') { relevant = true; break; }
      } catch (e) {}
    }
    if (!relevant || timer) return;
    timer = setTimeout(function () {
      timer = null;
      var ids = Object.keys(changedRows);
      changedRows = {};
      try { onChange(ids); } catch (e) {}
    }, 250);
  });
  observer.observe(document.body, {
    subtree: true, attributes: true, childList: true, characterData: true,
    attributeFilter: ['class', 'aria-label', 'data-status', 'style'],
  });
}

window.__mdRowStatus = { fromMeta: fromMeta, observe: observe };
