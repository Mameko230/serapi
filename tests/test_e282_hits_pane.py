# -*- coding: utf-8 -*-
"""E282：TM/TB 命中面板不得渲染虚假空态（离线源码契约）。

真机反馈（记录器实锤）：
1. 确认并自动前进后，命中面板被 detail 加载清空（segment-detail.js 的
   ctx.hits = []），ambient renderHits 把真实命中画成「当前段没有记忆或
   术语命中」，稍后内容又自动出现——反复横跳、欺骗用户。
2. 同文档周期刷新 applySnapshot 无条件 hits = []，同样制造假空态。
3. 后台刷新失败写全局错误条并整面板重建。
4. AR 行 hitDomKey 含 tgt，编辑时键变化导致整行重建闪烁。

修复契约见下方断言。
"""
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
app = (ROOT / "electron" / "workspace" / "app.js").read_text(encoding="utf-8")
detail = (ROOT / "electron" / "workspace" / "segment-detail.js").read_text(encoding="utf-8")
core = (ROOT / "electron" / "workspace" / "hits-core.js").read_text(encoding="utf-8")
seg = (ROOT / "electron" / "workspace" / "segment-list.js").read_text(encoding="utf-8")
sync = (ROOT / "electron" / "workspace" / "engine-sync.js").read_text(encoding="utf-8")

# 1. detail 加载不得清空命中面板（命中生命周期唯一所有者是 loadHitsForSegment）
assert "ctx.hits = [];" not in detail, "segment-detail 仍在清空 hits"
assert "E282" in detail, "segment-detail 缺少 E282 归属注释"

# 2. applySnapshot 只在快照显式携带 hits 时覆盖，不得无条件清空
assert "if (Array.isArray(snapshot.hits)) hits = snapshot.hits;" in app, \
    "applySnapshot 必须改为条件覆盖 hits"
assert "hits = Array.isArray(snapshot.hits) ? snapshot.hits : [];" not in app, \
    "applySnapshot 仍在无条件清空 hits"

# 3. docChanged 路径负责跨文档清空（含缓存与请求令牌）
assert "if (docChanged) {" in sync and "hitsCache.clear();" in sync, \
    "docChanged 未负责跨文档命中作废"

# 4. 窗口滑动后清空并按新当前段重载命中（两个调用点）
assert "E282: 窗口滑动后当前段身份可能变化" in seg, "applySegmentWindow 缺少命中重置与重载"
assert "E282: 同 applySegmentWindow" in seg, "loadMoreSegments 缺少命中重置与重载"
assert seg.count('setHitsLoadingKey("");') >= 2 and seg.count("loadHitsForSegment(getSegments()[state.current], state.current).catch") >= 2, \
    "窗口滑动路径缺少命中重置与重载"

# 5. 普通后台刷新失败不写全局错误条、不重建面板；但若它接管的正是
#    仍在前台的 loading（hitsLoading=true），必须收尾显示错误，不能停在加载。
assert "if (!background || hitsLoading) {\n      hitsError =" in app, \
    "只有普通后台失败才能保持面板原位；接管 loading 的后台失败必须写 hitsError"
assert "(!background || wasLoading)) renderHits();" in app, \
    "后台请求结束 loading 后必须重新渲染以隐藏 loading 提示"

# 6. AR 行身份不含 tgt
assert 'if (hit.type !== "AR") parts.push(String(hit.tgt || ""));' in core, \
    "AR 行 hitIdentity 未去 tgt"

print("E282_HITS_PANE_TEST: PASS")
