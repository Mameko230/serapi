# 模块化 Phase A 实施前置审计

> 日期：2026-12-13
>
> Base：`e1d7d3e`（`origin/main`）
>
> 依据：ADR-0009 第 8 节；其方向已获仓库主接受，状态收尾见 #115。
>
> 范围：只读代码审计 + 脱敏合成复现；不修改运行行为，不连接真实 memoQ，不执行服务端写操作。

## 1. 结论摘要

| # | 审计项 | 结论 | 当前风险 |
|---|---|---|---|
| 1 | 切行是否存在隐式服务端 writeback | **普通 `selectSegment` 没有**；只立即保存本地草稿 | 另有旧行草稿计时器读取新行 DOM 的本地竞态；确认 watchdog 仍会后台再次 confirm，属于独立问题 |
| 2 | `scheduleHitsRefresh(seg, "edit", 700)` 是否必要 | **不应作为默认服务端刷新保留** | 当前每次输入都会强制失效并重新请求 TM/TB；本地高亮已有独立调度 |
| 3 | TM/TB rowId 是否全链路显式 | **请求参数大部分显式，全链路不是** | bridge 仍允许缺省推导；共享轮询结果不带 rowId，无法校验响应身份 |
| 4 | 快速切行旧 detail/hits 是否真正 generation-gated | **部分有，端到端不成立** | hits 共享槽可让旧行结果进入新行；detail 的 A→B→A 重入可能不再发新请求 |
| 5 | document-switch fallback 后空 `preloaded` 风险 | **已复现传参缺口** | fallback 成功后仍传 `null`，额外再读 `listRows`，增加延迟与竞态窗口；未据此宣称必然空白或丢数据 |
| 6 | status-sync 多源状态是否仍会写 pending 行 | **会** | 双源验证只在读取前检查 pending；读取期间新建的 pending 可被覆盖，已有合成复现 |
| 7 | TB/术语编辑后的局部失效链是否完整 | **双 cache 失效存在，局部性不完整** | 前端与 Engine raw cache 都会清；但 add/edit/quick-add 清空所有行 hits cache，并触发整工作区刷新 |

**实施含义：**保持 ADR-0009 的模块顺序，不把发现捆成大修 PR。autosave-manager 先处理草稿快照与保存队列；confirm-coordinator 处理后台二次确认；status-authority 处理 pending 权威；hits-manager / bridge 在收敛前必须关闭跨行响应竞态。document-switch fallback 可另开单 owner 小修。

## 2. 逐项证据

### 2.1 切行与服务端写回

- `electron/workspace/app.js:6394-6400`：普通切行只对 previous dirty 行执行 `saveDraft(...)`，随后更新 `state.current`；没有 `writeSegment` / `confirmSegment`。
- `electron/workspace/app.js:1248-1255`：这里的 `saveDraft` 写入 localStorage，不是服务端写回。
- `saveCurrentSegment(false/true)` 的调用来自显式编辑器命令，以及 reject 前保存 dirty 行；普通选择路径没有调用它。
- `electron/workspace/app.js:5803-5823`：既有 confirm watchdog 仍会在后台再次 `confirmSegment`。这不是切行自动保存，但属于 ADR-0009 要取消的隐式确认行为。

**补充发现：旧行草稿计时器串行。**

- `electron/workspace/app.js:1257-1266`：`saveDraftSoon(seg)` 的 280 ms 回调在执行时才读取 `draftLinesFromDom()` / `buildTargetTokensFromDom()`，没有捕获输入时的 draft snapshot。
- `electron/workspace/app.js:6398-6400`：普通切行立即保存 previous，但没有取消 previous 的 draft timer。
- `electron/workspace/document-switch.js:32-40`：显式切文档路径已经先取消 timer，说明该风险在另一条路径已被识别。
- 合成复现：row A 调度草稿保存并切到 row B 后，A 的草稿槽被 B 的 DOM 文本覆盖。

影响限于本地草稿可恢复性，关联 P0-03/P0-09；没有证据表明该路径直接写服务端。

### 2.2 target edit 的 TM/TB 刷新

- `electron/workspace/editor-input.js:50-55`：输入后已经分别执行 target-only 术语高亮、草稿保存和 live QA，随后仍调用 `scheduleHitsRefresh(seg, "edit", 700)`。
- `electron/workspace/app.js:4742-4755`：该调度以 `{ background: true, force: true, invalidate: true }` 调 `loadHitsForSegment`。
- `electron/workspace/app.js:4876-4887`：force/invalidate 路径会清 Engine raw hits cache，并发起 `tmHitsReq`，不是纯本地刷新。
- `electron/workspace/app.js:4690-4706`：本地 AR 候选由 current source 与已有 TM hits 构造，不要求 target edit 后重新拉服务端。

结论：target-only 高亮不需要这次服务端请求；QA/AR 也应优先复用当前行已有 hits 做本地派生。移除默认 edit 刷新前，必须补“本地高亮/QA 仍更新、零 `tmHitsReq`、零 `invalidateHits`”守卫；本审计没有直接删除调用。

### 2.3 TM/TB rowId 链路

已显式的部分：

- `electron/workspace/app.js:4730`：prefetch 传 `[target.no, target.key]`。
- `electron/workspace/app.js:4880-4887`：invalidate/request 传 `[seg.no, seg.key]`。
- `bridge/hits_api.js:36-49`：HTTP 路径最终为 `rows/<rowId>/hits`。

未闭合的部分：

- `bridge/hits_api.js:4-9`：缺省 rowId 时仍回退 `deps.rowId(rowNo)`，不是强制显式身份。
- `bridge/tm_hits.js:15-27`：所有行共享 `window.__md._tm`；`tmHitsPoll()` 只返回该槽。
- `bridge/hits_api.js:54-64`：完成结果写入共享槽时没有 rowId；push 只有 `rowNo`。
- 合成复现：A、B 两请求并发，B 先完成、A 后完成；最终 poll 得到 A，且 payload 无 rowId。新行的 renderer generation gate 无法辨别这个结果本应属于 A。

### 2.4 detail / hits generation gate

已有保护：

- `electron/workspace/segment-detail.js:35,80-82`：detail 请求开始新 generation，成功后同时检查 gate 与当前 seg。
- `electron/workspace/app.js:4857,4916-4917`：hits 成功路径检查 `hitsGate`、seg 对象和 current index。

未闭合的部分：

- 上节所述 bridge 共享 `_tm` 在 renderer gate 之前丢失响应身份，因此 renderer 自己的 gate 不足以保证行正确。
- `electron/workspace/app.js:4940-4945`：hits catch 无 generation 检查就写全局 `hitsError` / `hitsLoading`；旧请求失败可干扰新请求的加载状态。
- `electron/workspace/segment-detail.js:24-36`：请求开始即设 `_detailLoaded=true`。A 请求未完成时切到 B，再快速回 A，A 会走 loaded 早退；B 已使旧 A generation 失效，而新的 A generation/request 没有建立，可能留下未完成的 detail。
- `tests/test_segment_detail.js:30` 将 gate 固定为始终 current，只覆盖 unavailable；hits 测试没有 A/B 延迟乱序场景。

### 2.5 document-switch fallback

- `electron/workspace/document-switch.js:145-169`：`preloaded` 为 null 时取得 `fallback`，但成功后没有把它赋回 `preloaded`，最后仍调用 `refreshWorkspaceFromEngine(true, preloaded)`。
- `waitForTaskDocument` 返回 boolean，不返回 rows；因此这里不能只把变量名改成 `preloaded = fallback`，需要明确重新读取或调整 fallback 的返回契约。
- `electron/workspace/app.js:5925-5927`：空 preloaded 会退回一次新的 `listRows`，不是直接使用空数组。
- 合成复现：前 8 次读取未 materialize，第 9 次 fallback 成功；最终 refresh 收到 `[true, null]`。

结论是“多余读取与额外竞态窗口已证实”，不是“必然空白工作区已证实”。

### 2.6 pending 状态写入

- `electron/workspace/app.js:5716-5724`：pending 保护是时间 + rank 比较，不是 operation/ack 权威模型；更高 rank 不被阻止，过期后允许后台源写入。
- `electron/workspace/status-sync.js:34-47`：双源验证只在开始前检查 pending。
- `electron/workspace/status-sync.js:61-95`：多个 await 之后没有重新检查 pending，直接 `applyVerifiedStatus`。
- 合成复现：验证开始后新建 `pending=confirmed`，两个源随后返回 edited，最终 seg 被写成 edited。
- `electron/workspace/status-sync.js:257-263`：bulk refresh 虽在写入时检查 pending，但 pending 过期后仍可直接写。
- 当前普通 save 没有 operation pending；`electron/workspace/app.js:5348` 的 pending 主要针对 confirm，reject 另有单独窗口。不能把现有机制等同于 ADR-0009 的 autosave/confirm pending 抑制。

关联 P0-02/P0-05；需要按来源与操作身份重做守卫，而不是只延长 timeout。

### 2.7 TB/术语编辑后的失效

已存在：

- `electron/workspace/app.js:4770-4801`：增加 hits epoch、取消 hits gate、清前端 cache、标记并调用 Engine `invalidateHits`，再刷新当前行。
- `electron/workspace/app.js:4871-4874`：`hitsBridgeDirty` 时，在下一次请求前等待全局 raw cache 失效，具备顺序保护。
- `tests/test_hits_prefetch.js` 覆盖 raw cache 失效后重新 fetch；workspace contract 也有对应源码约束。

不符合局部目标的部分：

- 同一 `afterTermMutation` 会 `hitsCache.clear()` 清掉所有行，不只是受影响当前行。
- `electron/workspace/term-editor.js:277-312`：add/edit/quick-add 成功后还调用 `refreshWorkspaceFromEngine()`，会重建工作区段投影。
- `electron/workspace/term-editor.js:321-337`：delete 走当前 hits 局部移除和当前行刷新，没有上述整工作区刷新，三条路径并不一致。
- 现有 term-editor 测试主要验证错误文案/关闭，不覆盖 add/edit/delete 后双 cache、局部刷新和不高亮回退的完整链路。

## 3. 必须补的守卫（尚未实现）

| Guard | 最小行为证据 | 归属阶段 |
|---|---|---|
| G1 draft snapshot | A 输入后立即切 B，A 保存的是输入时快照；旧 timer 不得读取 B DOM；切行零服务端写入 | autosave-manager |
| G2 hits row correlation | A/B 延迟乱序时，A 不得满足 B 的 poll；旧 error 不得清新行 loading；响应必须带可校验 rowId | hits-manager + bridge-adapter |
| G3 detail 重入 | A→B→A 时旧响应失效，且新 A 会话一定重新加载或读取有效缓存 | row-switch-orchestrator |
| G4 pending authority | 读取开始后创建 pending，任何非权威响应都不得覆盖；覆盖 save/confirm，不只 confirm | status-authority |
| G5 document fallback | fallback 成功后 refresh 收到明确 rows/preloaded，或契约明确允许并测试额外读取；无空数组误用 | document-switch 独立小修 / document-session |
| G6 edit 触发矩阵 | target edit 只更新本地高亮/QA/AR，不默认调用 `tmHitsReq` / `invalidateHits` | hits-manager / term-highlight-manager |
| G7 term 局部失效 | 前端与 Engine raw cache 的失效顺序可验证；add/edit/delete 行为一致，不触发整工作区重建 | hits-manager / term-highlight-manager |
| G8 confirm watchdog | watchdog 只读验证，零自动二次 confirm；新 target edit 使旧事务失效 | confirm-coordinator |

这些是当前缺口，不得在账本中标为已有守卫或通过。

## 4. 验证边界与建议下一步

本次完成四个临时、脱敏、合成复现：hits 跨行覆盖、document fallback 空 preloaded、双源状态覆盖新 pending、旧行草稿 timer 读取新行 DOM。临时脚本位于未跟踪的 `working files/`，不进入提交，也不构成真机证据。

建议：

1. 仓库主先处理 #115（ADR 状态）、#116（现实账本）和本审计 PR，保持后续分支 base 清楚。
2. 下一实施主题仍从 autosave-manager 的薄接口、draft snapshot、G1 与失败语义设计开始；不得直接把现有 `saveCurrentSegment` 搬到切行事件上。
3. document-switch fallback 可单独开小修；hits/status/confirm 各按 owner 与 ADR 顺序处理，不在 autosave PR 内顺手修。
4. 所有真实写回、确认、状态、长文档与 TM/TB 结论仍按 `docs/SMOKE.md` 待真机验证；本审计不宣称“已修复”。
