# -*- coding: utf-8 -*-
"""TM/TB 读取提速：普通切段不得清空 Engine raw-hit 缓存（离线源码契约）。

真机反馈：快速切段时 TM/TB 面板经常要数秒才出结果。根因是前台加载
路径在每次选择前都 invalidateHits([no, key])，把 prefetcher 刚暖好的
bridge 60s raw 缓存删掉，于是每次选择都退化成对 memoQ 服务器的冷查询。
"""
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
app = (ROOT / "electron" / "workspace" / "app.js").read_text(encoding="utf-8")

# 1. 失效只随显式请求（force/invalidate），普通前台选择不再清空
assert "if (invalidate || force) {" in app, \
    "loadHitsForSegment 必须只在 force/invalidate 时失效 raw 缓存"
assert "if (invalidate || force || !background) {" not in app, \
    "普通前台选择仍在清空 Engine raw-hit 缓存（冷查询来源）"

# 2. 显式失效路径必须保留：远端内容变化的全量失效 + 术语变更后的强制重取
assert "function scheduleRemoteHitsInvalidation()" in app \
    and 'host.invokeEngineApi("invalidateHits", [])' in app, \
    "远端内容变化的全量命中失效必须保留"
assert "hitsBridgeDirty" in app, \
    "术语变更后的 Engine raw 缓存失效门必须保留"
assert 'scheduleHitsRefresh(current, "remote-invalidate", 180);' in app, \
    "远端全局失效必须为当前行重开新 epoch 的命中读取，不能把 hitsLoading 留在旧请求上"

print("HITS_INVALIDATE_POLICY_TEST: PASS")
