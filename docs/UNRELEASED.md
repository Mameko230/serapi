# 未发版变更

> 基线：`v2.4.1`
> 最后更新：2026-12-18
> 维护规则：**每个合入 `main` 的功能或修复，作者在同一个 PR 里加一条**。`CHANGELOG.md` 和 `docs/RELEASE_$ver.md` 只在发版时由 release manager 从本文件整理，不在这里写发布历史。

## 待发版摘要

- E310 inline assist T1：只读 ghost 壳 + 当前段 TB 术语前缀补全（C 类新功能）
- E311 inline assist T2：近形术语纠错（C 类新功能）
- inline assist S1：句级纯核心（最小句切、标准化/变量保护、保守配对、最近保存选择；C 类）
- E312 inline assist S2：进入译文即查句级复用、完整译文 token 插入与 Tag 跳过提示（C 类新功能）；inline assist v1 四片离线就绪，安装版 E310–E312 已由用户验证通过（2026-12-18）
- E313 状态/详情同步声明、跨文档状态隔离与 Ctrl+S 已确认段状态刷新（B 类缺陷修复）
- E314 确认自动前进后的 TMTB 原位加载、抑制状态收敛重绘与译文光标保持（B 类缺陷修复；grilling Q1–Q4 已确认）
- E315 快速切段 TM/TB 偶发漏读修复（B 类缺陷修复/优化：同 row 请求代数隔离 + 远端失效自动重开读取）
- E316 未缓存段命中 loading 收尾、同文档 TM 跳转原文匹配与“回到先前段”单按钮（B 类缺陷修复/交互优化）
- E317 同文档 TM 跳转落地补丁：jump-dialog 懒加载工厂漏传 `focusTargetLine` / `applySegmentWindow`（B 类缺陷修复）
- E318 同文档 TM 跳转仍失败：命中可见原文 `src` 优先于 symbols-derived `srcPlain`（E183 同一事实，B 类缺陷修复）
- E319 “回到先前段”按钮被左栏阅读遮罩 z-index 覆盖而几乎不可见（E316 交互修复，B 类缺陷修复）
- E320 同文档 TM 未加载段仍提示未找到：换行被 memoQ 命中显示省略/工作区 `srcLines` 拼入空格，精确匹配失败；增加忽略空白第二遍匹配（B 类缺陷修复）
- E321 同 row 对象被快照替换导致命中 loading 失去收尾与空筛选；未加载 TM 跳转按钮增加 busy/旋转、禁用并发与手动切段取消（B 类缺陷修复/交互）
- E322 单段 5000 字长文 TB 高亮/标点重绘 O(n×m) 卡顿：平面偏移区间索引 + 二分查找，保留 Range fallback（A 类性能优化）
- E323 inline assist v2 开发计划与 ADR-0017：整句前缀续写、当前段 TM 精确候选、光标上下文、排序/来源说明；B/C 仅评测（C 类设计/规划；未实现）
- E324 inline assist v2 合成评测集（60 条，日→中/中→日各 30）与 v1 基线：correct 40/60、正例覆盖 16/30、误报 6；离线运行器与结构守卫（C 类评测/守卫）
- E325 inline assist v2 第一片（A+D）：光标上下文、整句前缀续写、TM 精确命中、固定排序与来源/原因说明；v2 评测 60/60、dev smoke 与打包安装版复测通过（C 类功能）

## 条目

| 状态 | 类型 | 标题 | PR / commit | 作者 | 真机/冒烟 |
|---|---|---|---|---|---|
| — | — | （2.4.1 条目已折入 CHANGELOG.md 与 docs/RELEASE_2.4.1.md，含 #216–#219 / E306–E309） | — | — | — |
| 本 PR | C 类新功能 | E310 inline assist T1：只读 ghost 壳 + 当前段 TB 术语前缀补全 | 本 PR | agent | 离线 core/controller 守卫通过；安装版通过（2026-12-18 用户确认） |
| 本 PR | C 类新功能 | E311 inline assist T2：当前段 TB 近形纠错 + 精确替换片段 | 本 PR | agent | 离线 core/controller 守卫通过；安装版通过（2026-12-18 用户确认） |
| 本 PR | C 类新功能增量 | inline assist S1：句级纯核心（切句/标准化/变量保护/保守配对/最近保存选择） | 本 PR | agent | 离线 core 守卫通过；无界面，待 S2 接线 |
| 本 PR | C 类新功能 | E312 inline assist S2：句级 ghost、进入触发与整句 token 插入；v1 四片离线就绪 | 本 PR | agent | 离线 core/controller 守卫、Chrome headless DOM smoke 通过；安装版通过（2026-12-18 用户确认） |
| 本 PR | B 类缺陷修复 | E313 恢复状态/详情同步绑定、跨文档状态隔离、保存后左栏状态刷新 | 本 PR | agent | 离线 155/155、Electron 12/12、check_arch PASS；dev/安装版待 |
| 本 PR | B 类缺陷修复 | E314 确认自动前进后抑制非文本状态 ack 的重绘、TMTB 原位 loading、保护译文光标 | 本 PR | agent | 离线 155/155、Electron 12/12、check_arch PASS；dev/安装版待 |
| 本 PR | B 类缺陷修复/优化 | E315 快速切段 TM/TB 偶发漏读：同 row 旧请求失败/成功迟到污染新请求；远端失效后在途加载无重启 | 本 PR | agent | 离线 155/155、Electron 12/12、check_arch PASS；dev/待 |
| 本 PR | B 类缺陷修复/交互优化 | E316 命中自愈加载收尾、同文档 TM 跳转原文优先匹配、去对比面板改单“回到先前段”按钮与精确光标恢复 | 本 PR | agent | 离线 155/155、Electron 12/12、check_arch PASS；dev/待 |
| 本 PR | B 类缺陷修复 | E317 同文档 TM 跳转仍失败：懒加载 jump-dialog 工厂漏接真实导航依赖；改为真实 ensureSelected 路径回归 | 本 PR | agent | 离线 155/155、Electron 12/12、check_arch PASS；dev/待 |
| 本 PR | B 类缺陷修复 | E318 同文档 TM 跳转仍报未找到：可见 hit.src 与 srcPlain(symbols) 可能不是同一行，旧匹配优先用了 srcPlain；改为 src 优先、plain 回退，候选数组按目标/tie-break | 本 PR | agent | 离线 155/155、Electron 12/12、check_arch PASS；dev/待 |
| 本 PR | B 类缺陷修复 | E319 回到先前段按钮 DOM 已显示、文字却几乎不可见：未进入 `.segments` 阅读遮罩的 z-index 1 层；CSS 补 `.segments > .tm-return` | 本 PR | agent | 离线 155/155、Electron 12/12、check_arch PASS；dev/待 |
| 本 PR | B 类缺陷修复 | E320 同文档 TM 未加载段未找到：hit 可见原文省略换行空格而工作区 `srcLines` join 加入空格；hits-core 增加可选 ignoreWhitespace 第二遍匹配，app 先精确后忽略空白，候选顺序/目标 tie-break 保留 | 本 PR | agent | 离线 155/155、Electron 12/12、check_arch PASS；dev现场通过 |
| 本 PR | B 类缺陷修复/交互 | E321 同 no+key 行对象替换仍收尾命中加载；筛选在 loading 中不假空/不断言 0；未加载 TM 跳转冒泡旋转与禁用、手动切换取消 | 本 PR | agent | 离线 155/155、Electron 12/12、check_arch PASS；dev 现场通过 |
| 本 PR | A 类性能优化 | E322 5000 字单段长文：term-highlight 平面区间索引 + 二分 overlap，标点/术语重绘 26.1→3.3ms；输入事件中位 48→32ms | 本 PR | agent | 离线 156/156、Electron 12/12、check_arch PASS；隔离 fixture dev 基准；安装版待 |
| 本 PR | C 类设计/规划 | E323 inline assist v2 计划与 ADR-0017：本地数据、单条 ghost、A+D 第一片；评测先行，未实现 | 本 PR | agent | docs-only；v1 E310–E312 安装版通过（2026-12-18 用户确认） |
| 本 PR | C 类评测/守卫 | E324 inline assist v2 合成评测集 60 条 + 离线运行器；v1 基线 correct40/60、正例覆盖16/30、误报6；v2 尚未实现 | 本 PR | agent | 离线结构/基线守卫通过；docs-only 无运行时行为 |
| 本 PR | C 类功能 | E325 inline assist v2 第一片 A+D：上下文/整句前缀续写/TM 精确候选/排序与来源说明；新 helper 同 owner；评测60/60、157/157、dev smoke通过 | 本 PR | agent | 离线/隔离 fixture dev通过；打包安装版复测通过（win-unpacked，未跑Setup） |

## 详细记录

<!-- 发版时将此处内容整理到 CHANGELOG.md 与 docs/RELEASE_$ver.md，并清空待发版条目。-->

### 本 PR：E310 inline assist T1 术语前缀补全（C 类新功能）

- 背景：inline assist grilling 定稿并接受 [ADR-0016](adr/0016-inline-assist-layer.md) 后先交付术语片；本 PR 只实现 T1（只读 ghost 壳 + 当前段 TB 术语前缀补全），近形纠错与句级复用后续独立 PR。
- 实现：新增 `workspace-inline-assist` owner 的纯核心 `inline-assist-core.js` 与控制器 `inline-assist.js`。当前 target 光标前片段整体是当前段有效 TB `tgt` 的前缀时，在编辑根外显示只读 ghost（缺失后缀、类型/键位提示）；`Tab` 只补后缀并走既有 `insertTextAtTarget`，`Esc` 可选关闭，继续输入/移动光标/失焦/滚动/切段/命中失效即关闭；IME 组合中不显示、不计算、不拦截。显示 ghost 不写 contenteditable/model、不置 dirty、不写草稿；不保存、不确认、不写回、不新增网络/持久化。
- 守卫：`tests/test_inline_assist_core.js` 与 `tests/test_inline_assist.js` 覆盖前缀/源术语/TB 顺序/片段边界、编辑根外 overlay、显示不置脏、Tab 只补后缀、无 ghost 不拦 Tab、Esc/输入/选区/失焦失效、IME 组合、非折叠选区/锁定/跨目标、命中代次/列表变更失效。接线走模块图/index/owner 表；`docs/SMOKE.md` E310 待真机/安装版验证；未写“安装版通过”。

### 本 PR：E311 inline assist T2 近形纠错（C 类新功能）

- 背景：T1 只做正确术语前缀补全；T2 增加受控的 TB 术语近形纠错。不做语义纠错/模型/同义词，只做字面编辑距离；前缀补全仍优先，只在其未命中时检查。
- 实现：`inline-assist-core.js` 新增 `nearTermCandidate`、`editDistance`、`fragmentSelectionStart`。仅当前段有效 TB hit 且 source term 出现在当前段原文；目标术语 4–6 字允许编辑距离 ≤1、7 字及以上 ≤2、≤3 字不做；跳过正确前缀/相等文本与源术语不存在的命中；多候选仍按当前 TB hits 顺序取第一条。`inline-assist.js` 只在近形候选接受时用精确 DOM Range 选中当前片段，再走现有 `insertTextAtTarget` 替换为完整正确术语；不自动改、不写回。
- 守卫：`tests/test_inline_assist_core.js`（阈值分档、前缀/精确排除、源术语/TB/顺序、跨文本节点/span/Tag/零宽字符的替换起点）、`tests/test_inline_assist.js`（显示正确术语与“近形纠错”标签、Tab 选择当前片段后替换、4 字距离 2 不触发）。另以本机 Chrome headless DOM harness 验证真实 Range/Selection/execCommand 下 `质量检查 → 质量检测` 片段替换；非安装版回执。`docs/SMOKE.md` E311 待真机/安装版验证；未写“安装版通过”。

### 本 PR：inline assist S1 句级纯核心（C 类新功能增量）

- 范围：S1 只落 `inline-assist-core.js` 的句级纯函数与 `tests/test_inline_assist_core.js` 守卫；不接线 ghost、不读取日志或会话状态、不展示候选。S2 才接内存语料、触发、token 映射和安装版 SMOKE。
- 实现：最小句切（`。！？.!?` 连续终止符归前句 + 硬换行；无标点整段；不特判缩写/引号）；匹配键做空白/全半角/标点统一且不折叠大小写；变量占位符在白名单（`{name}`、`${name}`、`%s`、`%1$s` 等）内字面保护、不归一/替换；`pairSentenceUnits` 只在 source/target 句数相同时按同序号配对；`sentenceReuseCandidate` 仅取更小段号、非空 target 的匹配句，按最新段号（再按 target/source 顺序）选唯一候选，不做模糊/相似度匹配。
- 边界：不改变 T1/T2 术语行为；不改源/target 模型、存储、网络或写回。S1 没有界面，不单独写安装版通过；下一片 S2 负责从当前文档已加载的服务器已保存行建内存索引、句级 ghost 和 Tag token 映射。
- 守卫：`tests/test_inline_assist_core.js` 覆盖句切/连续终止符/硬换行、空白/宽度/标点规范化、大小写不折叠、变量字面不匹配、句数不等拒绝、最近保存选择、同序号 target 取句和空 target 拒绝。全量门禁与 S2/安装版证据分开记录。

### 本 PR：E312 inline assist S2 句级 ghost 与 token 映射（C 类新功能）

- 范围：S2 把 S1 的句级纯核心接到 inline assist。只在光标进入当前段 target 编辑器时评估一次；继续输入、移动光标、滚动、失焦、Esc 后本次进入不再自动弹，离开并重新进入或切到新段后才可重算。T1/T2 术语候选仍优先，输入时仍走术语评估。
- 数据源：每次进入时只用当前文档的 `getSegments()` 中已加载、非虚拟、未 dirty/未本地编辑、target 非空且 `_serverTgt` 若存在则与 `tgt` 一致的更小段号行；临时内存索引（不做持久化/不扫描全文档）随本次进入构建，切文档/离开不保留，不存储外部数据。未用 `similarSeen`（旧面板仍原样保留）。
- 句级候选：复用 S1 最小切句/归一/变量保护/同序号配对/最近保存选择，要求完整 source 句标准化后完全相等；只显示一条句级复用 ghost（完整旧译文句）。接受 Tab 经现有 `insertTokenFragmentAtTarget` 插入当前 source 身份 token，非纯文本绕过；旧 Tag 经现有 `mapHitTokensToSource` 映射，映射不过的旧 Tag 不插入并在 ghost/接受 toast 显示数量；映射结果为空不出候选。无新网络/存储/日志，显示不置 dirty、不自动保存/确认/写回。
- 触发/守卫：仅 focusin 或换段 `afterEditorRender` 触发（rAF 后评估，等选区/焦点稳定）；`onInput`/按键/滚动/失焦取消待评估并收起；IME 组合让路。`tests/test_inline_assist_core.js` 新增 token 句切/Tag 归属/多行/去边界空白断言；`tests/test_inline_assist.js` 新增加载已保存行选择、旧译文句、dirty 行排除、Tab token 插入、Tag 保留与跳过提示、空映射拒绝、focusin 不输入即出 ghost、同次进入不重弹与新段触发；Chrome headless DOM smoke 验证真实 DOM focusin/rAF/Tab 与 insertedTokens。`docs/SMOKE.md` E312 待安装版。未写整个 v1 “已实现”或安装版通过。

### 本 PR：E313 状态/详情同步绑定、跨文档状态隔离与保存后左栏状态（B 类缺陷修复）

- 范围：只处理用户报告的 (1) 从 R2 文档切到 TR/已编辑文档后段列表残留上一文档 R2 确认、(3) 编辑已确认段后 Ctrl+S 内容已写回但左栏仍显示确认。TBTM 面板重绘/光标问题仍在 grilling，未纳入本 PR。无新数据流、网络、日志、存储格式、IPC、canonical 模型或模块边界。
- 根因：① 上一次模块拆分迁走状态/详情同步控制器时，`app.js` 漏了 `statusSyncInFlight`、`statusRefreshSeq`、`detailSyncTimer`、`detailSyncInFlight` 的声明，同步定时器首次读取即抛 ReferenceError，状态刷新与详情同步实际未执行；② `applySnapshot` 的 previousStatus 按 row key 保留旧状态，切文档同 key 时可继承上一文档的 R2/确认；③ 旧文档在途状态响应没有文档代次/票据隔离；④ 保存 PUT 返回的服务端 status 没投影到本地，写前在途状态轮询还会挡住写后刷新。
- 修复：恢复 4 个 app 级状态绑定；`applySnapshot` 在 `documentChanged` 时不再继承上一文档状态；状态同步用 document generation + refresh ticket 丢弃旧文档响应并允许新文档/强制刷新新开一单；`write-back` 在普通保存成功时采用 PUT 响应 status（归一后）并调用强制状态刷新，随后仍走原有只读核对/周期同步。TBTM 的重绘与光标行为、正常新段命中拉取不在本修复内。
- 守卫：`tests/test_auto_advance_focus.js`（4 个状态绑定必须有 app 级声明；切文档 applySnapshot 参数断言）、`tests/test_status_authority.js`（旧文档 R2 响应不写入新文档、新文档刷新不被旧票据阻塞、写后强制刷新压过写前在途 poll）、`tests/test_write_flow_guards.js`（已确认段保存后 PUT status 投影、行 patch 与新状态、强制刷新调用）、`tests/test_e288_apply_snapshot_local_edits.py`（applySnapshot 新参数下的捕获/替换/恢复顺序）。全套 155/155；另未做安装版/dev 实测，未写“已修复”结论；`docs/SMOKE.md` E313 待 dev 复测。

### 本 PR：E314 确认自动前进后的 TMTB 原位加载与光标保持（B 类缺陷修复）

- 用户确认（grilling Q1–Q4）：下一段正常 TM/TB 查询/核验不变；有缓存立即原位显示，无缓存保留旧列表并显示明确 loading、不整块重建；确认后的自动前进立即聚焦下一段，之后任何响应仅原位更新、不重建 editor/不抢焦点、不覆盖已输入内容；“切段偶尔读不到术语、重点一次恢复”单独立项，不在本 PR。
- 根因：状态 ack 的 `row-action-result` 处理器直接 `renderEditor(seg)`；确认成功后 write-back 在 auto-advance 前又重建当前旧行编辑器；状态/详情同步恢复后，`rows-updated` 的 status-only 来源（`dom-status`/`row-refresh`）仍 schedule detail sync 与全工作区刷新，`applyRemoteSegment` 的纯状态变化也失效当前段 detail/再渲染；TM/TB 无缓存加载把整个 `#hitList` 以内联 loading 文本替换。这些与正常的新段命中拉取叠加成整体重绘/光标丢失。
- 修复：ack 不再 `renderEditor`，只原位更新 `#targetState`/状态文本；确认成功且有下一段时不再预渲染旧行，只有无下一段且仍在当前行时才在 auto-advance 回调中刷新状态视图；status-only `rows-updated` 不 schedule detail sync/全量 engine refresh；`applyRemoteSegment` 仅文本真正变化才失效 detail/重绘（状态变化走原有列表 patch/状态视图）；`hits-view` 加载时保留旧列表与详情为淡化禁用状态，不调用 detail 重绘，新增独立 `#hitsLoadingHint`（含当前段号）并在响应后原位更新/解除；正常查询、缓存与后台 revalidate 语义未改。
- 守卫：`tests/test_engine_events.js`（状态 ack 不重建 editor、status-only 不 schedule detail/全量刷新、非 status 路径保持）、`tests/test_engine_generation_guards.js`（纯状态远端更新不失效 detail/重绘，真实文本变化仍走原路径）、`tests/test_hits_view.js`（loading 不动旧列表与详情、段号提示/aria-busy、结束后解除）、`tests/test_write_flow_guards.js`（有下一段时确认不预渲染旧编辑器且仍 auto-advance）。全套 155/155、Electron 12/12、check_arch PASS；未做 dev/安装版实测。

### 本 PR：E315 快速切段 TM/TB 偶发漏读修复（B 类缺陷修复/优化）

- 根因（用新守卫复现）：快速切段或 A→B→A 时，旧行的 TM/TB 请求仍在途；同一 rowId 的新请求与旧请求共用 bridge 的 `_tmByRow[rowId]` 槽。旧请求迟到失败会把槽写成 `done/ok:false`（成功也会提前完成新请求），新请求的轮询于是拿到失败/被提前结束，表现为该段读不出/空态，需要再点一次同段才重新拉。App 侧 `tmHitsReq` 没有请求代数，bridge `tm_hits`/`hits_api` 也没有拒绝旧代回调。
- 另修并发自愈：`scheduleRemoteHitsInvalidation` 会 `hitsManager.invalidate()` + `hitsCache.clear()` + `hitsEpoch++`，但若当前段命中正加载，旧 request 被弃后没有人重新拉取，`hitsLoading` 会停在旧加载上直到用户手动重选；现在失效后为当前行 schedule 新的 epoch 读取。
- 修复：`tm_hits` 为每个 rowId 维护请求代数；每次 `tmHitsReq` 递增，只有当前代数的失败可写错误/发事件；`hits_api.fetchRawHits/fetchHits` 接受可选代数守卫，旧代成功不写 rawCache、不 finish 槽、不 `tm-hits`；bridge 的 `newFetchHitsApi` 转发守卫；重建 bridge bundle。正常 `prefetchHits`/首次请求无守卫时保持原行为。
- 守卫：`tests/test_hits_manager.js` 新增 `bridgeSameRowStaleFailure`（旧失败早到保持 pending；旧成功晚到不完成新请求；最新成功后旧失败不回写）；`tests/test_hits_invalidate_policy.py` 断言远端全局失效给当前行重开读取。完整门禁：155/155、Electron 12/12、check_arch PASS（app 4424/4500）；未做 dev/安装版实测，`docs/SMOKE.md` E315 待 dev 复测。

### 本 PR：E316 未缓存段 loading 收尾、同文档 TM 跳转与“回到先前段”（B 类缺陷修复/交互优化）

- Scope：用户新报的两条——(1) 点未缓存段仍可能一直显示“正在读取第 N 段…”；(2) 同文档 TM 跳转误报“同一文档中未找到对应的 TM 段”，并按 grilling 把跳转后的 `TM 跳转对比` + `恢复原左栏` 替换为单个静态 `← 回到先前段 #N` 按钮（无临时筛选）；Q1–Q4 已确认同一 PR。
- Loading 根因：E315 的远端全局失效自愈会用 `background:true` 重开当前行请求，接管仍在前台的 loading。旧前台请求被 invalidate 后不会清 loading；后台重开若失败/提前 return 时 catch/finally 只清 `hitsLoading`，不会 `renderHits()`，所以内部 loading=false 但提示仍留在 DOM。修复：后台失败若此时 `hitsLoading` 仍为 true（即它接管了 loading 面板）按可见失败收尾并展示错误；finally 记录 `wasLoading`，后台请求结束 loading 后也重绘收尾。普通后台刷新在 hitsLoading=false 时仍静默保留旧命中。新增 E315 自愈路径的 runtime 实测：前台请求在途→全局失效→新 epoch 自愈请求→loading 清空/hint 隐藏。
- TM 跳转根因：旧逻辑在 hit source 与 target 同时存在时要求两段**同时**等于当前段文本。TM 记忆的 target 可以是从前版本的译文，当前 target 已改时永远匹配失败；Engine 未给 `rowNo` 时直接报“未找到”。修复：匹配 helper 移入 owner `hits-core`，source 归一化（空/零宽/空白）后优先；target 只做同分 tie-break，源文存在时不再用 target-only 误匹配，`rowNo` 也只做同分 tie-break/最后显式兜底；普通 loaded 窗口无果才走全文 corpus 原路径。
- Return UX：移除 `#tmCompare/#tmCompareRestore/#tmCompareRows` 对比块与旧样式；在段列表上方原槽位放静态 `#tmReturn`（`← 回到先前段 #N`）。不新增/不启用任何临时筛选。按钮在普通选择、编辑、渲染时保留；点击回跳、切文档（page-meta / workspace unavailable 的 `clearTmReturn` 接线）或新一次成功 TM 跳转后更新/隐藏。跳转时记录来源段、行、caretTextOffset、该行 textContent 与左栏 scrollTop；回跳恢复原段/行/列/滚动，行文本变化退原行行首，行不存在退首行行首；锁定行只选中不抢焦点（沿用 ensureSelected）；失败回跳时保留按钮可重试。
- 守卫：`tests/test_filter_runtime.js` 新增后台接管 loading 失败必须清提示并显示错误、同源 target 已改时仍跳转、返回按钮文案/状态/普通渲染不消失、原偏移与原 scrollTop 恢复、行文本变化回行首、远端失效自愈完成后 hint 隐藏；`tests/test_hits_core.js` 覆盖 source-first 匹配/target tie-break/显式 rowNo tie-break/不误 target-only；`tests/test_e282_hits_pane.py` 更新为“普通后台失败静默、接管 loading 失败必须收敛”；`electron/tests/workspace-contract.js` 更新新按钮/无对比面板/切文档清返回锚点断言。全量 155/155、Electron 12/12、check_arch PASS（app 4435/4500）；未做 dev/安装版实测，待 `docs/SMOKE.md` E316。

### 本 PR：E317 同文档 TM 跳转懒加载依赖漏接（B 类缺陷修复）

- 用户复测 E316 后反馈“跳转依旧不能正常生效”，因此无法测到“回到先前段”。E316 的 source 优先匹配本身通过，但真实点击路径在 `ensureSegmentSelected` 才暴露下一处漏接线：`getJumpDialogController()` 通过懒加载 `factory.create({...})` 创建 jump-dialog，实参漏了 `focusTargetLine` 与 `applySegmentWindow`。
- 根因：目标段在非虚拟、未加载窗口时 `ensureSelected` 调 `deps.applySegmentWindow(...)` 为 undefined → Promise 抛错、不会选中目标段；目标已加载时 selection 同步发生后，rAF 里 `deps.focusTargetLine` 为 undefined → 抛错。之前的 module-wiring-contract 只扫描 `window.SerapiX.create({...})`，没覆盖 `factory = window.SerapiX; factory.create(...)` 懒加载写法，所以 E316 的守卫和门禁未拦截。runtime 测试当时用 stub 替换了 `ensureSegmentSelected`，也掩盖了真实路径。
- 修复：`getJumpDialogController` create 实参补上 `focusTargetLine` 和 `applySegmentWindow`；项目行为/UI 不变。`tests/test_filter_runtime.js` 的 TM jump 回归改用真实 `ensureSegmentSelected`/selectSegment 路径，不再 stub（仍 stub 聚焦/光标好记录），断言当前段真的切换到 source 匹配行且出现返回按钮。`tests/test_tm_jump_virtual.js` 增加解析 jumpDialogController 懒加载 deps 块的断言，缺任一依赖即失败（修复前会失败）。
- 验证：全量 155/155、Electron 12/12、check_arch PASS；app 4435→4437 行（<4500）。未做 dev/安装版实测，待 `docs/SMOKE.md` E317。

### 本 PR：E318 同文档 TM 跳转：可见命中原文优先（B 类缺陷修复）

- 用户复测 E317 仍报“同一文档内没有对应段”。E316/E317 的 source 优先匹配仍用 `hit.srcPlain || hit.src`：优先取的是 **symbol 负载派生的 srcPlain**，不是命中卡片显示的原文 `src`。历史 E183 已确认 memoQ 命中可能让 `segments.source.text`（`srcDisp`→`hit.src`）与 `symbols` 描述不同的行（symbols 可能是当前焦点行）；因此当可见原文指向目标段、srcPlain 指到当前焦点行时，旧匹配找到 current（或找不到），失败 / 提示当前段，且不会进入真正跳转。
- 修复：`hits-core` 新增 `tmJumpTextCandidates(...values)`（归一化、保序、去重）；`tmJumpMatchScore/tmJumpPick` 支持候选数组，source 命中优先级由调用方候选顺序决定，target 候选（可见 `hit.tgt` 优先，再看 `tgtPlain`）只做同分 tie-break。`app.js` 以 `[hit.src, hit.srcPlain]` 和 `[hit.tgt, hit.tgtPlain]` 为候选：先对每个候选 source 按顺序在 loaded 窗口找，再按同一顺序走全文 corpus；第一优先候选完全匹配即选它，只有都无果才使用 lower-priority `srcPlain`。源文存在时不启用 target-only，`rowNo` tie-break/兜底仍保留；E316 的返回按钮/光标 UX 和 E315 loading 修复不变。
- 守卫：`tests/test_filter_runtime.js` 的 jump case 改成 E183 形状——当前段=焦点行 source，`hit.src`=另一个同文档目标的 source，`hit.srcPlain`=当前焦点行 source，target 为旧译文。修复前 runtime 失败在 `tmReturnState === null`（匹配到当前段后 toast 当前段）；修复后真实 ensureSelected 切到可见 src 对应段并出现返回按钮。`tests/test_hits_core.js` 新增保序候选去重与候选数组命中分数断言。全量 155/155、Electron 12/12、check_arch PASS；app 4437→4447（<4500）。未做 dev/安装版实测，待 `docs/SMOKE.md` E318。

### 本 PR：E319 “回到先前段”按钮被阅读遮罩覆盖（B 类缺陷修复）

- 用户反馈：E318 后已加载窗口能跳转，但看不到新的“回到先前段”按钮。用户明确是 `← 回到先前段 #N`（不是旧的下方 `#segReturn` 滚动按钮）。
- 根因（在用户打开的 dev 实测）：`#tmReturn` 存在、`hidden=false`、textContent 正确、rect 288×25；但 `styles.css` 的 `.segments::before` 阅读遮罩 `position:absolute; z-index:0` 覆盖整个左栏，只有白名单 `.segments > .panel-head/.filters/.filter-info/.filter-bar/.filter-chips/.seg-list/.seg-foot` 被赋予 `position:relative; z-index:1`。新按钮不在白名单，被半透明 scrim 覆盖，文字几乎看不见，用户以为没有显示。旧 tm-compare 也不在白名单，但本次新功能必须补上。
- 修复：在 `.segments > ... { position: relative; z-index: 1; }` 列表加入 `.segments > .tm-return,`。无 JS/状态逻辑改动。`electron/tests/workspace-contract.js` 加静态守卫要求该选择器与 `.segments > .tm-return` 的 z-index 层规则存在；`docs/FONT_AUDIT.md` 已重生成。
- 用户 dev 实测记录：reload 后 computed style 为 `position:relative; z-index:1; display:block`，按钮文字 `← 回到先前段 #209` 实际可读（修复前同一 DOM 的截图肉眼几乎看不见）。同时直接测试：E318 已加载窗口内真实命中按钮可跳；把目标块移出虚拟缓存（target 行变占位）后点实际 `.hit-jump` 也能加载 block 并跳到目标；强制失效 full corpus cache 后触发真实 scanRows（约 3.8s）也成功跳到未加载 #999。E318 后“未加载段未找到”的报告在本轮 dev 上未复现，无对应代码改动；请按 SMOKE E319 再复测，若仍失败记录具体命中/提示区分匹配与加载。

### 本 PR：E320 同文档 TM 未加载段：换行空格差异的第二遍匹配（B 类缺陷修复）

- 用户重开 dev 后从 E319 现场继续复测：当前第 2 段（已加载窗口 1–100，满文档 2500）的 5 条同文档 TM 都指到未加载段；点第 2 个命中后等约 4.7s，提示仍是“同一文档中未找到对应的 TM 段”，当前段不变、`filterTextCorpus.rows` 已从 0 变 2500。**这是可稳定复现的 live 失败，不是数据缺失。**
- 根因（live 数据实测）：命中可见原文为 `[0222] Excel 单元格内换行：第一行第二行第三行`（归一化长度 29）；全量语料第 222 段的 `src` 为 `[0222] ... 第一行 第二行 第三行`（长度 31）。memoQ 命中显示把源文的换行省略成无空格拼接，而工作区 `workspace.normalize` 把 `srcLines` 用 `" ".join` 投影，换行边界变成空格。我们的 `normalizeTmJumpText` 只把连续空白压成一个空格，不能把“有空格 vs 无空格”归一。E318 的可见 `hit.src` 候选本身正确，但精确匹配不到。按压缩空白（去掉所有 whitespace）搜索 5 条分别唯一命中段 2（当前）、222、202、362、182。
- 修复：hits-core 的 `tmJumpMatchScore` / `tmJumpPick` 增加可选 `ignoreWhitespace` 参数（exact 调用完全保持）；第二遍把已归一化文本中的所有空白去掉再比较，target 候选同样享受该 fallback。app 的 `pickFrom` 对每个 source 候选先 exact、再 ignoreWhitespace 调一次，仍按 `[hit.src, hit.srcPlain]` 顺序、只在 loaded 无果后才走 corpus；target/rowNo tie-break 不变。只影响匹配，不改显示文本。
- 守卫：`tests/test_hits_core.js` 增加 `第一行 第二行 第三行` ↔ `第一行第二行第三行` 的 exact 失败/loose 命中与 pick 断言；`tests/test_filter_runtime.js` 把可见 `hit.src` 改为无空格 `VisibleTMsource`、`srcPlain` 仍等于当前行 source，修复前会回退挑中当前段失败（tmReturnState null），修复后可见 src 忽略空白命中目标并走真实 ensureSelected 切段。**live dev 验证**：reload 最新代码后对刚失败的同一命中 `.hit-jump[1]` 点击，toast「已跳到 TM 对应段 #222」，当前段 2→222，显示 `← 回到先前段 #2`；点击按钮后回当前段 2、按钮隐藏。此前的按钮遮挡 E319 修复也随现场确认可见可点。
- 验证：全量 155/155、Electron 12/12、check_arch PASS；app 4447→4448（<4500）。本次是 dev 现场实测（尚未安装版）。

### 本 PR：E321 命中 loading 收尾与未加载 TM 跳转 busy 反馈（B 类缺陷修复/交互）

- 用户凭截图报告：点未缓存段偶尔卡在「正在读取第 N 段记忆与术语…」，此时切 TM/TB 筛选会显示「没有命中」，左栏重选才恢复；未加载段 TM「跳转」等待时按钮无反馈。grilling Q1–Q5 已确认：加载状态优先于空态、按 `no+key` 认定同一段、点击后按钮 spinner+「定位中…」且全组暂时禁用、手动选段/切文档取消待定跳转、实际全文扫描性能另轮优化。
- 现场证据（dev 2500 段，current=798）：`hits` store=0、`hitsLoading=false`、`hitsLoadingKey=''`、`hitsError=''`、cache 无当前 key，但 DOM 还有 5 条旧卡与可见 loading 提示；筛选读空数组显示空态。根因是 `loadHitsForSegment` 成功与 finally 仍用 `segments[index] !== seg` 对象身份；同文档快照（`applySnapshot`）会替换当前行对象，导致成功结果被丢弃（不写 hits/cache）、finally 清掉 `hitsLoading` 却因旧对象条件跳过 `renderHits()`。`scheduleHitsRefresh`/`scheduleHitsAutoRefresh` 也用了同一对象身份检查。
- 修复：新增 `hitsRowStillCurrent(seg,index)` 以当前 index + `no+key` 判断同一段，替换 hits 请求成功/失败/finally 与刷新/自动刷新定时器的身份检查；成功路径用当前 live 段构建 AR 并刷新/通知，loading 收尾一定在逻辑当前段上 render。`hits-view` 保留 `loading && list.length===0` 时不画空态（已有 E314 的旧列表保留），计数在未完成前不写 0。
- 跳转反馈：`hits-view` 的 `.hit-jump` 改为“跳转 / 定位中…”双标签 grid（宽度不跳），点击后所有 `.hit-jump` 置 disabled（灰色），被点按钮加 `is-loading`、`aria-busy="true"`、spinner（`full-filter-spin`）与「定位中…」；Promise finally 恢复。`selectSegment`/documentChanged 调 `hitsView.cancelPendingJump`；`jump-dialog.ensureSelected` 新增可选 stillWanted，`jumpToTmHit` 在等待全文 corpus 和块加载前后检查 origin 当前 no/key/doc generation，手动切段/切文档后迟到结果直接丢弃。
- 守卫：`tests/test_filter_runtime.js` 新增同 no+key 行对象替换期间 pending request 的收尾/缓存写入/loading hint 隐藏回归，以及 jump waiting 时手动切段不调用 ensureSelected 的取消回归；`tests/test_hits_view.js` 断言新按钮 markup 与 `cancelPendingJump` API。`electron/workspace/styles.css` 新增 disabled/spinner/双标签样式。全量 155/155、Electron 12/12、check_arch PASS。
- dev smoke（2500 段，current=798）：先 reload 后正常收尾 hits=5/loading=false/hint hidden；受控在 force request 前克隆当前行并 `applySnapshot`（`replaced=true`）后等待，hits=5/loading=false/hint hidden（旧代码会在该路径卡住）；loading 中把筛选切 TB 时 hint 可见、列表不显示空态，恢复后原 hits 正常。延迟 corpus 点击 `[data-hit-jump=0]`：5 个 jump 全 disabled、1 个 active、`aria-busy=true`、idle label hidden、busy visible、spinner animation=`full-filter-spin`；手动选 799 后 active/disabled=0，2 秒后 current 仍 799，没有迟到跳段；回复到 798、hits=5。未做实际扫描性能优化、未做安装版复测。

### 本 PR：E322 5000 字单段长文 TB 高亮/标点重绘性能（A 类性能优化）

- 用户要求：最后做单段长文性能，生成 5000 字单段合成数据，测各种行为卡顿并顺带优化其他性能。本轮先做基线再改：生成 `tests/fixtures/long-segment-5000.json`（`synthetic: true`，单段单行，src/tgt 各 5000 字，包含 108 次 `攻撃力` / 122 次 `攻击力`），以隔离的 fixture-API Electron + 合成 TB hit 实测；不改写回/确认状态或换行语义。
- 根因：长段带 TB 术语时，每次输入后 `punctuation-view` 逐标点调用 `rangeOverlapsTerm`，旧 `term-highlight.overlapsTerm` 又逐条对 `allRanges` 做 `range.compareBoundaryPoints` → O(标点数 × term ranges)；5000 字样本约 230 个 range，CPU profile 中 `compareBoundaryPoints` 自耗时约 23.7ms，`renderPunctuationView` 单次 26–28ms；实际连续输入 PerformanceEventTiming.duration 稳定 48–56ms。
- 修复：`term-highlight.js` 在已有 TreeWalker 生成 CSS range 的同时，用 `WeakMap` 记录每个文本节点的 root/平面起止位置；匹配到的 term 扁平区间按 root 排序合并后存 `termIntervals`。`overlapsTerm(range)` 对两端均有索引的 range 做有序区间二分（O(log n)），非索引/跨边界仍回退旧 compareBoundaryPoints 路径，公开 API 不变。注意当 term range 自身 node/offset 没变、只是前面兄弟文本长度变化时（`sameRangeList===true`），也必须刷新平面区间索引；已用单测覆盖。
- 守卫：新增 `tests/test_term_overlap_index.js`（索引命中、重叠/间隙/端点、兄弟文本增长导致 flat offset 平移而 range 未变、范围重建后重索引；候选 range 的 compareBoundaryPoints 一旦被调用就抛错，确保走快路径）；`tests/test_api_fixtures.py` 校验合成夹具 `synthetic` 标记、单段/5000 字/无换行；新增可复现 `scripts/bench_long_segment.mjs`（只注入合成 fixture + 合成 TB hit，仅输出次数与时长，不输出正文/URL）。全量 156/156、Electron 12/12、check_arch PASS；term-highlight 216→295 行（<600），app 4448 不变。
- 实测（同机隔离 Electron dev Chromium、同一 fixture；旧 term overlap（0b593bd），after=本 PR；脚本原始 JSON 保留在未入库 working files）：标点/术语重绘 3 次中位 **26.1→3.3ms**；12 次连续单字符 input event 中位 **48→32ms**（后续重复后测中位 24ms，系统调度有波动；旧版重复稳定 48ms）；全选替换 5000 字单次 input **48→32–40ms**；方向键 keydown 40→32–48ms、Ctrl+A 24→24ms、滚动 rAF 前后同量级（噪声内，无明确收益/无回归）；CSS Highlight range 数保持 src108/tgt122。无 TB 高亮输入约 24ms，剩余是浏览器长文本重排，不宣称已压到 16ms 以下。
- Scope/Out of scope：只优化 term overlap 查询 index + 补长段合成数据/基准/文档；不改变高亮外观、标点规则、inline assist/QA、列表虚拟化或写回语义；不做安装版实测。

### 本 PR：E323 inline assist v2 开发计划与 ADR-0017（C 类设计/规划，未实现）

- grilling 定稿（2026-12-18）：v1 安装版 E310–E312 已由用户验证通过；v2 目标 A（覆盖更广）+D（更准/可解释），仍仅本地确定性规则、无模型/网络/新持久化。
- 第一片：整句前缀续写（当前目标句从句首到光标完整前缀；字面匹配、只插缺失后缀、未匹配不回退整句）；当前段已有 TM hit 的精确源句候选（非精确 TM 仅进评测）；光标上下文约束；术语（v1）> 句级续写 > 同文档旧段完全复用 > TM 精确 > 高相似（仅评测）固定排序；ghost 显示类型/来源/匹配原因，不显示伪置信度。带 Tag 候选第一片不参与前缀续写；旧“相似句”面板不动。
- 仍归 `workspace-inline-assist` owner，v2 纯逻辑拆同 owner helper 文件（现有 435/504 行接近 600 上限），`app.js` 只接线，不新增 store/Tag 模型/API。60 条日→中/中→日合成评测先行：绝不提示集 0 误报、覆盖不回归 v1、主线程 p95 额外评估目标 ≤5ms；B/C（灵活对齐/模糊相似）仅离线评测。
- 交付：先本计划 + [ADR-0017](adr/0017-inline-assist-v2-contextual-suggestions.md)，再评测运行器/基线，再单独 PR 实现第一片；v1 `docs/INLINE_ASSIST_PLAN.md` 状态与 E310–E312 只补验证回执，不改 v1 行为。`app.js` 不变；本轮 docs-only。

### 本 PR：E324 inline assist v2 60 条合成评测集与 v1 基线（C 类评测/守卫，未实现 v2）

- 新增 `tests/fixtures/inline-assist-v2/eval-cases.json`：`synthetic:true`，60 条（30 应提示/30 绝不能提示，日→中/中→日各 30），覆盖术语前缀/近形、句级完全复用、句级前缀续写、TM 精确命中、光标上下文、变量/句数不匹配、dirty 行、非精确 TM、Tag 候选不参与前缀续写。
- 新增 `scripts/eval_inline_assist_v2.mjs`（仅 `--mode v1`）：真实调用 v1 `termPrefixCandidate`/`nearTermCandidate`/`sentenceReuseCandidate`；`trigger:typing` 走术语路径，`entry` 走句级入口路径。基线：correct 40/60、coverage 16/30=0.5333、precision 16/(16+6)=0.7273、falsePositives 6。14 条正例漏报来自 v2 前缀续写/TM/上下文；6 条误报全部来自 v1 不看光标上下文。
- 基线记录与口径见 `docs/INLINE_ASSIST_V2_EVAL.md`；新增 `tests/test_inline_assist_v2_eval.js` 固定数据结构和 v1 基线（纳入全量），不改产品行为/旧测试/安装版状态。

### 本 PR：E325 inline assist v2 第一片 A+D（C 类功能，打包安装版复测通过；未跑 Setup）

- 用户 grilling 已确认并合并计划/ADR-0017（#247）与 60 条合成评测基线（#248）。本 PR 实现第一片：`inline-assist-v2-core.js` 归同 `workspace-inline-assist` owner（不新增 store/模型/网络），`inline-assist.js` 接入；`app.js` 不改。
- 行为：光标所在目标句唯一对应源句后，`句级复用` 显示 `同文档 #rowNo · 完全一致`；输入候选 target 的**整句前缀**时显示 `句级续写` 只补缺失后缀，未匹配非空输入不回退整句，退格回匹配前缀可重算；有 Tag 的候选不参与前缀续写。当前段有效 TM hit 且源句归一化后完全相等时 `TM 精确命中`（显示 TM 名、完全一致、命中率仅作匹配元数据）；非精确 TM 不显示。排序：术语 v1 > 句级续写 > 同文档旧段完全复用 > TM 精确命中；来源/原因显示在现有 ghost meta，无新面板。
- 性能/缓存：进入段构建一次 `buildSentenceIndex`；输入只走 `pickSentenceCandidate` 缓存索引（不重扫旧行），在 `afterEditorRender`/`invalidate`/`focusin` 失效。800 行合成纯函数基准：build p50 4.27/p95 4.53ms 一次，cached pick p95 0.0008ms；真实 UI 仍以 dev/安装版目测为准。
- 守卫：`tests/test_inline_assist_core.js`（v2 core 纯断言）、`tests/test_inline_assist.js`（控制器：续写/未匹配不回退/退格/上下文歧义不猜/TM 精确/带 Tag 不续写/来源文案/索引缓存）、`tests/test_inline_assist_v2_eval.js`（v2 60/60、v1 基线不变）；全量 157/157、Electron 12/12、check_arch PASS。
- 隔离 fixture dev smoke（2 段合成，9225）：空目标 focus 显示 `句级复用 · 同文档 #1 · 完全一致`；真实输入“打开”后只显示后缀“设置界面。”、meta `句级续写 · 同文档 #1 · 前缀匹配`，ghost 在编辑根外；真实 Tab 后文本=`打开设置界面。`、dirty=true、ghost 隐藏。B/C 仍仅评测，未启用；v1 E310–E312 已是用户确认安装版通过。
- 打包安装版复测（2026-12-18，通过）：从 main `8f58265` 重建侧车并用 electron-builder 26.18.0 生成本地 2.4.1 安装包；启动与安装包同 app.asar 的 `win-unpacked`（fresh `LOCALAPPDATA`、fixture 模式、CDP 9226、纯合成 2 段，不碰真实项目）验证了旧段同句 `句级复用`、真实输入“打开”→ghost 只显示 `设置界面。`/meta `句级续写 · 同文档 #1 · 前缀匹配`、真实 Tab 后 tgt=`打开设置界面。`/dirty=true/ghost hidden，以及合成 TM 精确命中→Tab 接受。**未运行 NSIS Setup 覆盖现有安装**；Setup 实装、IME/退格/带 Tag/多句歧义等余项留作清单，离线守卫已覆盖。

### 待规划（持续有效，未排期）

- 默认自带几种换行 Tag，检测项目实际出现的种类，用户选定后项目内默认应用（用户预想，明确推迟到编辑功能稳定之后）。
