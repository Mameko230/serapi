# 未发版变更

> 基线：`v2.6.1`
> 最后更新：2026-12-30
> 维护规则：**每个合入 `main` 的功能或修复，作者在同一个 PR 里加一条**。`CHANGELOG.md` 只收已发布版本；`docs/release-evidence.json` 的 `notes` 是 Release body 摘要的来源，最终正文由 `scripts/release_notes.py` 生成，不在这里写发布历史。

## 待发版摘要

（待发版：E475 段列表状态筛选横向滚动与间距；E474 Ctrl+S/Ctrl+Enter 保存后旧草稿别名与确认 watchdog 终态；E472 拒绝事务保存快照保护与草稿脏标记修正；E473 段列表新增独立「草稿」筛选。2.6.1 的 E463、E471 已折入 `CHANGELOG.md`、`docs/release-evidence.json` 与 `docs/release/RELEASE_2.6.1.md`；2.6.0 的 E460–E462、E464–E470 见归档的 `docs/archive/releases/RELEASE_2.6.0.md`；2.5.8 的 E458/E459 见归档的 `docs/archive/releases/RELEASE_2.5.8.md`；2.5.7 的 E457 与 2.5.6 的 E397–E456 见归档的 `docs/archive/releases/RELEASE_2.5.7.md` 与 `docs/archive/releases/RELEASE_2.5.6.md`；2.5.5 的 E385–E396 见 `CHANGELOG.md` 与归档的 `docs/archive/releases/RELEASE_2.5.5.md`；2.5.4 的 E383/E384 见 `CHANGELOG.md` 与归档的 `docs/archive/releases/RELEASE_2.5.4.md`；2.5.3 的 E381/E382 见 `CHANGELOG.md` 与归档的 `docs/archive/releases/RELEASE_2.5.3.md`；v2.5.2 的 E376–E380 条目见 `CHANGELOG.md` 与归档的 `docs/archive/releases/RELEASE_2.5.2.md`。）

## 条目

| 状态 | 类型 | 标题 | PR / commit | 作者 | 真机/冒烟 |
|---|---|---|---|---|---|
| 待发版 | 界面修复 | 段列表状态筛选横向滚动与间距（E475） | 待开 PR | lead | dev 目检通过 |
| 待发版 | 缺陷修复 | Ctrl+S/Ctrl+Enter 保存后旧草稿别名与确认 watchdog 终态（E474） | 待开 PR | lead | dev 受控复测，安装版待真机 |
| 待发版 | 缺陷修复 | 拒绝事务保存快照保护与旧刷新草稿脏标记修正（E472） | 待开 PR | lead | 离线通过，待真机 |
| 待发版 | 界面功能 | 段列表新增独立「草稿」筛选（E473） | 待开 PR | lead | 离线通过，待真机 |

## 详细记录

<!-- 发版时将此处内容整理到 CHANGELOG.md 与 docs/release-evidence.json（notes），并清空待发版条目；Release body 由 scripts/release_notes.py 生成。-->

### E475 段列表状态筛选横向滚动与间距（2026-12-30，A 类界面修复）

- **现象（用户反馈 + dev 测量）**：默认左栏约 306px 时，状态筛选行内容宽于容器，右侧「草稿」被裁切约 12px；筛选行与下方文本搜索的可见间距偏紧。
- **根因**：`.filters` 是没有 `overflow` 的单行 flex，父级 `.segments` 使用 `overflow: hidden`，超出内容被裁切；按钮虽然不换行，但也没有横向滚动入口。筛选行底部仅有 8px padding，没有独立的行间节奏。
- **修复**：`.filters` 改为单行横向滚动（`overflow-x: auto; overflow-y: hidden`），禁止纵向压缩，自身与筛选按钮都保持 `flex: 0 0 auto`，标签不缩小、不截断；新增 6px 主题 token 滚动条（透明轨道、`--muted` 38% 圆角滑块、hover 提亮、隐藏旧式箭头按钮），并保留 `overscroll-behavior: contain` 与 `scroll-padding-inline`。筛选行改为底部 6px + `margin-bottom: 4px`，与文本筛选的按钮到搜索框间距从 8px 拉开到 16px。新增 `:focus-visible` 青绿内描边，横向裁切下键盘焦点仍清晰可见。
- **守卫**：`tests/test_full_document_ops.py` 的 CSS/标记契约守住横向滚动、单行不收缩、细滚动条、隐藏箭头、行间间距和焦点环；实际几何由 dev 合成测试文档复测。颜色只使用既有主题 token；本轮 dev 目检为深色玻璃主题，浅色/无背景模式沿用同一 token，安装版待复测。
- **dev 验证**：1600×1000 窗口、左栏 306px 时 `scrollWidth=327`、`clientWidth=304`、最大横向滚动 23px；滚动到底后「草稿」完整可见；按钮到文本筛选间距 16px；高级筛选浮层仍在筛选行下方（`top=246`、筛选条底 `239.5`）；未改筛选语义、按钮顺序、aria-pressed 或写回/筛选逻辑。

### E474 Ctrl+S/Ctrl+Enter 后偶发旧草稿/假草稿徽标（2026-12-30，C 类缺陷修复）

- **现象（用户反馈）**：Ctrl+S 或 Ctrl+Enter 保存后，偶尔出现编辑前旧正文或「草稿」徽标；用户不确定是否之前落盘草稿重新顶上。
- **根因**：① `clearDraft` 只删除当前 `resolveDraftStorageKey` 返回的一个键，历史 v2 URL 别名、v3 srcLen 别名可残留；下次 detail 懒迁移会重新发现旧草稿。② 已打开的草稿恢复对话框在保存成功后仍可执行旧选择，恢复旧快照或删除新草稿；回调未校验 `localEditSeq` 与段对象身份。③ Ctrl+Enter 保存后 `_userEdited/_dirty` 仍为 true，watchdog 将其误判为新编辑而在读回前取消；即使读到 confirmed/reviewer2 也只 `clear(key)`，不清脏标记与草稿；确认结算也未恢复刚保存快照并向在途旧 detail 失效本地序号。
- **修复**：`persistence-core.removeDraftStorage` 按当前文档+当前 rowId 清理全部 v3/v2 草稿别名（跨 srcLen、历史 URL），不碰其它行/文档/无作用域旧键；`app.clearDraft` 接入该入口。草稿恢复对话框在打开时记录 `localSeq`，选择生效前校验段对象仍在、`_draftPending` 仍是同一项且 `localSeq` 未变；保存或新编辑后旧选择不生效。`confirm-coordinator` 的 pending watchdog 不再把刚保存的 `_userEdited` 当成新编辑，改由 `_localEditSeq` 判断；confirmed 稳定或 reviewer2 终态后走统一 `onSettled` 并清 status pin。确认保存快照随协调器状态透传，`handleConfirmSettled` 在 `localSeq` 匹配时恢复刚写入正文/runs/baseline/写回权威、清 dirty/草稿并递增 `_localEditSeq`。真实新编辑、回退与失败仍保留草稿，不自动重确认。
- **守卫**：`tests/test_draft_cleanup.js`（真实 app clearDraft + persistence owner 清理全部别名）、`tests/test_persistence_core.js`（v3/v2/历史 URL/srcLen 清理与跨行/跨文档隔离）、`tests/test_quiet_notifications.js`（保存后旧恢复/丢弃选择失效、段对象替换后不生效）、`tests/test_confirm_coordinator.js`（watchdog confirmed 稳定与 reviewer2 终态都必须走统一结算；刚保存的 `_userEdited/_dirty` 不取消，localSeq 增长仍取消）、`tests/test_confirm_settlement.js`（快照随结算回调）、`tests/test_write_flow_guards.js::confirmSettlementRestoresSavedSnapshotAndInvalidatesStaleRefresh`（旧刷新后恢复保存正文、清 draft、递增 localSeq）。
- **dev 验证（合成测试文档，dev profile）**：在当前段同时布置 3 个同文档同段草稿别名（当前 v3 + 历史 v2 查询/片段 URL 别名）后按 Ctrl+S，保存成功且别名数为 0；离开再回到该段未再弹草稿恢复。打开真实草稿恢复框后在框内重新进入脏态并 Ctrl+S，顶部提示已保存、草稿别名为 0；点击旧的「恢复草稿」后正文仍为保存内容、`_dirty=false`、旧草稿标记未进入模型。另在 dev 合成测试文档第 3 段受控消费 confirm ack 并在待核验期间模拟旧正文回灌：watchdog 在 status pin 过期后只读得到 reviewer2，自动恢复保存正文、清 dirty/userEdited、草稿别名归零并递增 localSeq；随后恢复该段为编辑状态。该演练只代表源码 dev + 合成测试文档，不代表真实网络丢回执或安装版复测。
- **边界/数据**：改动草稿存储「清理哪些别名」与确认事务的内存快照/终态投影，不改草稿 schema、PUT/确认协议、rowId、状态映射、自动前进或网络目的地；ADR-0034 统一确认 watchdog 终态与快照边界。回滚为 revert persistence-core/app/confirm-coordinator/write-back 相关改动、ADRs/守卫与文档。

### E473 段列表新增独立「草稿」筛选（2026-12-30，B 类界面功能）

- **需求（用户确认）**：退出前需要处理未保存草稿；段列表新增独立的「草稿」入口，显示当前文档所有本地草稿段（内存未保存编辑 + 已落盘但本次尚未恢复/未加载详情的草稿），排除很快结束且被筛选保留语义冻结的「待核验」段。
- **实现**：`full-filter` 的 `drafts` 分类是本地条件，不走 memoQ 原生状态过滤；`persistence-core.draftRowNumbers` 枚举当前文档 v3/v2 草稿行（支持按已加载 key 与稠密 rowId 映射），`filter-run` 汇总内存 `_dirty/_userEdited` 与落盘草稿、排除 `_confirmSettling`，并支持叠加关键词/高级条件。`segment-list` 对只有落盘草稿、尚未恢复的行显示「待恢复」标记而保持服务端摘要；应用重启/未加载段的草稿也能被筛出。筛选完成后沿用 E471 完整静态结果列表与后台只读补齐，不自动恢复草稿正文；草稿筛选在保存/确认/拒绝等状态变化后重新求值，已处理行退出工作队列。
- **守卫**：`tests/test_status_filter.js`（分类常量、草稿本地条件不读服务端/原生过滤、草稿与文本交集）、`tests/test_filter_run.js::draftsFilterUsesLocalDraftStateAndExcludesPendingVerification`（内存草稿+落盘草稿、排除待核验、状态变化重算、解决后移出队列）、`tests/test_persistence_core.js`（v3 已加载/未加载稠密行、旧 v2 草稿、其他文档隔离）、`tests/test_filter_full_list.js`（待恢复标记与待核验不显示标记）、`tests/test_full_document_ops.py`（独立草稿按钮 markup）。
- **边界/数据**：只读取本机 localStorage 草稿键与内存段状态、只对既有草稿做筛选/标记；不自动恢复/丢弃/改写草稿；不改写回/确认/状态权威或存储 schema；无新网络目的地。

### E472 拒绝已拒绝段偶发旧正文+草稿徽标（2026-12-30，B 类缺陷修复）

- **现象（用户反馈）**：对一个状态为拒绝的段编辑后立刻再次拒绝；拒绝成功自动前进，随后切去浏览其它窗口一段时间，回到 Serapi 时该拒绝段预览和编辑区都显示编辑前旧正文并出现「草稿」徽标；服务端未当场核对。
- **根因**：拒绝事务保存写入的新正文后，等待服务端 reject 回执期间仍可能收到旧的 detail/listRows 刷新；旧刷新把该段模型改回旧正文并留下脏标记，或把保存快照清掉后由迟到旧副本覆盖。`rejectCurrentSegment` 在回执后仅依据 `_dirty/_userEdited` 与 `localEditSeq` 判断是否保留新编辑，旧的脏标记会被误当成用户新编辑，于是保留旧内容草稿；同时老刷新在 reject 等待期间可覆盖保存结果。用户编辑动作才应通过 `localEditSeq` 增长表示，单纯旧刷新置脏不应算新编辑。
- **修复**：`rejectCurrentSegment` 在保存成功后捕获刚写入的正文/runs/server baseline/localWritten 权威快照；reject 等待期间若没有 `localEditSeq` 增长，回执后恢复该快照、清脏标记、保留 `_localWrittenTgt` 并递增本地序号使旧 detail 失效；真正的新编辑仍按 `localEditSeq` 保留为草稿。`engine-sync` 的远端投影/虚拟 patch、`segment-detail` 的 localEditing 与 `editor-input.reconcile` 在 `_rejecting` 期间不再覆盖保存内容。
- **守卫**：`tests/test_reject_transaction.js::staleDirtyRefreshDuringRejectKeepsSavedSnapshot`（reject 等待期间旧正文+脏标记回灌但无 localEditSeq 变化，回执后必须恢复新正文、清草稿徽标、保留写回权威并自动前进；真新编辑保留的既有守卫继续覆盖）。
- **边界/数据**：只改拒绝事务内存快照/远端覆盖保护；不改变 PUT/reject 协议、状态权威、草稿存储格式或网络目的地；回滚为 revert write-back/engine-sync/segment-detail/editor-input 相关改动与守卫/文档。

### E471 筛选结果只显示一小块且滚动卡顿：恢复完整静态结果列表与后台正文补齐（2026-12-29，B 类缺陷修复）

- **现象（用户反馈 + dev 复测）**：筛选完成后命中结果仍只显示虚窗内一小块；全文筛选 `1` 命中 1980 段时 DOM 只挂载 14 个 `.seg`，滚动到顶部/底部触发 `loadVirtualBlock`；冷启动原生状态筛选「编辑」命中 2268 段，筛选完成时绝大多数命中行仍是虚拟占位。
- **根因**：筛选激活期间 `segment-list.renderSegmentList` / `scrollSegmentListTo` 仍按 `rows.length > 500` 走虚拟窗口分支，`engine-sync.scheduleVirtualScroll` 仍随滚动触发虚拟块加载；`filter-run.prefetchFilteredBlocks` 只预取视口附近最多 6 块，未加载命中行只能等滚动/点选才补。状态/分类筛选本身已优先调用 memoQ 原生 `filterReq/filterState`；慢与卡主要来自筛选结果虚拟滚动加载及未完整渲染，不是原生命中集合计算，也不是 E465 并行取回全文语料。
- **修复**：筛选激活期间禁止虚拟窗口与滚动触发虚拟块加载，`renderSegmentList` 一次性渲染全部命中行；选段/状态补丁在列表签名未变化时只更新 active/原位 patch，不重建全列表；`filter-run` 在筛选完成后按块顺序在后台补齐全部未加载命中行正文（先当前段块，再其余块），只替换虚拟/加载占位并保留本地编辑，清除/改筛选/切文档立即取消；清除筛选恢复文档虚拟列表并 clamp 旧静态列表的超范围滚动位置，保留当前选中段。
- **守卫**：新增 `tests/test_filter_full_list.js`（900 段文档、600 条命中：筛选激活无虚拟窗口、600 行 DOM 一次完整、滚动不调用 virtualLoad/scheduleVirtual；同签名选段不重建；清除超范围滚动后虚拟窗口有有效行且无 `undefined` spacer）；`tests/test_filter_runtime.js` 等待后台补齐全部命中行；`tests/test_stable_redraw.js` 断言筛选行原位 patch 不整表重绘。
- **dev 验证**：全文筛选 `1` 命中 1980 段 → DOM 1980 行、0 spacer、滚动到底/顶 `virtualLoadedBlocks` 不变、无 long task；冷启动原生状态「编辑」命中 2268 段 → 约 517ms 完整出行列表，后台约 6.2s 补齐全部正文，期间滚动不触发虚拟加载；清除筛选恢复约 17 行虚拟窗口、当前段 3 保留。
- **边界/数据**：只改筛选结果渲染/后台读取与列表滚动；不新增写回/确认/状态权威/持久化/网络目的地；后台只读既有 `windowRows`/`workspace.normalize` 数据；回滚 = revert 本次 filter-run/segment-list/engine-sync/风格补丁及守卫。

### E470 深段跳转后立即切换文档被 15 秒刷新静默窗口阻塞（2026-12-29，A 类缺陷修复）

- **现象（用户反馈 + dev 复测）**：开启段记忆后，两份文档分别记住深段（dev 中一份第 1400 段、一份第 1900 段），执行深段跳转后立即切换文档耗时约 14.3–14.8 秒；等静默窗口过期后切换恢复到约 0.6–1.2 秒。
- **根因**：`jump-dialog.performJumpToSegment` 为防后台轮询/刷新打断深段定位，设置 `engineRefreshQuietUntil = now + 15000`。该状态被 `engine-sync.refreshWorkspaceForDocumentSwitch` 共用；用户主动从任务选择器切换文档时仍会等待静默窗口过期，最多被挡住 15 秒。跳行本身仅约 11–48ms，问题不在 bridge/段记忆恢复。
- **修复**：`engine-sync.beginDocumentSwitch` 在建立显式文档切换事务时立即 `setEngineRefreshQuietUntil(0)`，让主动切换优先于旧跳行的后台静默窗口；跳行期间普通后台刷新仍保留静默保护，文档切换仍受事务/代次守卫。
- **守卫**：`tests/test_engine_generation_guards.js::documentSwitchClearsJumpRefreshQuietWindow`（初始静默到 `now+15000`，断言 `beginDocumentSwitch` 清零且 `refreshWorkspaceForDocumentSwitch` 在 500ms 内完成并安装快照；移除修复后先红）。`tests/test_document_switch.js`、`tests/test_jump_dialog.js`、`tests/test_task_picker.js`、`tests/test_segment_memory.js` 回归。
- **边界/数据**：只改 workspace 文档切换/刷新静默状态；不改 bridge、筛选、编辑器、写回/确认/状态、持久化或段记忆存储；回滚 = revert 本次 `engine-sync.js` 改动与守卫/文档。

### E469 bridge jumpToRows 近开头行 8 秒超时：windowStart=0 被真值判断误判（2026-12-29，A 类缺陷修复）

- **现象（用户反馈 + dev 复测）**：开启段记忆后切回记忆段在文档开头的文档明显变慢。dev 当前测试文档（2500 段，记忆段为第 3 段）实测 `jumpToRows(1300)` 约 248–283ms 成功，`jumpToRows(3)` 约 8048–8057ms 返回「跳行请求超时」；修复后重建 bridge bundle 重载 Engine 复测：`jumpToRows(3)` 约 231ms、`jumpToRows(1300)` 约 463ms（冷加载后首次深段窗口）。
- **根因**：`bridge/rows_api.js::jump` 对靠近开头的目标行（`chunk=100` 时目标 1–33）计算 `startAt=0`，成功后写 `st.windowStart=0`；`bridge/rows_runtime.js::newRowsApiJumpAndWait` 用 `st.windowStart && st.windowEnd` 真值判断，把合法的 `0` 当成未就绪，轮询 80×100ms 后超时。`engine-sync.jumpToRememberedRows` 等待该结果后才继续切换/恢复，造成约 8 秒额外延迟。另 `jump` 未清旧 `st.error`，等待器先检查旧窗口再检查错误，失败时可能把旧窗口当成功。
- **修复**：`newRowsApiJumpAndWait` 改为显式非空有限数值判断 `windowStart/windowEnd`（保留 `0` 为合法窗口起点），并优先处理 `st.error`；`rows_api.jump` 开始时清空旧 `st.error/errorAt`。不改跳行协议、不新增 API、不改 workspace/筛选/编辑器/持久化。
- **守卫**：新增 `tests/test_rows_jump_wait.js`（真实 bridge bundle + 可手动推进轮询：目标行 3 首次轮询即成功且 `windowStart=0`；目标行 1300 保持 `windowStart=1266`；先成功跳 1300 后失败跳 5 必须报 HTTP 500 而不是用旧窗口冒充成功）；临时恢复旧真值判断后该测试失败，恢复后 PASS。
- **边界/数据**：仅 bridge 行跳转轮询与错误清理；无存储/网络目的地/日志正文变化；回滚 = revert `bridge/rows_runtime.js`、`bridge/rows_api.js` 与本守卫/文档。

### E468 筛选/清除后虚拟列表骨架与权威总数失配导致切回「全部」卡死（2026-12-29，A 类缺陷修复）

- **现象（用户反馈）**：启用段记忆打开 2,000+ 段文档，点击「拒绝」筛选正常显示命中；再切回「全部」出现约 7 秒无响应，期间编辑器点击无效。
- **根因**：`jumpToRows` 在首次行信息不完整时可能把总段数截断为目标段号（如 1300），已开启的虚拟骨架只按暂存总数建立；后续 `rowMeta.counts.all` 权威总数（如 2500）更新 `documentRowTotal` 后，`filter-run` 只在 `!virtualRowsEnabled` 时才扩展骨架，已开启虚拟模式但长度不足的骨架不会扩展；切回「全部」时 `clearAppliedFilter` 直接关闭筛选并切换完整列表渲染/刷新，骨架与权威总数失配，触发长时间同步重建与后续整文档刷新。
- **修复**：`filter-run.applyDocumentFilterResult` 与 `clearAppliedFilter` 在渲染前按权威 total 扩展虚拟骨架，不再以“虚拟模式是否已开启”作为跳过条件；`engine-sync` 统一 `ensureVirtualScaffoldForTotal`，在可信总数到达/文档刷新完成后异步校准骨架并仅重绘一次，保留当前选中段、筛选命中与编辑器。
- **守卫**：`tests/test_filter_run.js::filterLifecycleExpandsProvisionalVirtualScaffold`（已开启虚拟但骨架只有 4 段、权威 total=6 时 apply/clear 都必须扩展）；`tests/test_engine_generation_guards.js::authoritativeTotalExpandsProvisionalScaffold`（行窗口总数 100、rowMeta 权威 250 时后台扩展并重绘一次）；`tests/test_filter_runtime.js`、`tests/test_segment_memory.js` 回归。全量门禁结果见 PR。
- **边界/数据**：只改 workspace 筛选/虚拟骨架内存状态；不改写回/确认/状态权威、canonical Segment/Tag、草稿、存储、网络或日志；回滚 = revert 本次 `filter-run`/`engine-sync` 改动与对应守卫。

### E467 文档切换后段记忆恢复与列表视口不一致（2026-12-29，A 类缺陷修复）

- **现象（用户反馈，dev）**：切换文档再切回后无法记住上次选中的段；即使当前选中段为 1300 段，列表视口仍停在首屏/前 100 段，而“返回当前段”按钮却正常生效。
- **根因**：`segment-select.restoreRememberedRow` 及预取/首可见行查找用 `segments[no - 1]` 假设列表是完整稠密数组，但文档切换后的首窗是 `jumpToRows` 返回的目标居中窗口/缓存快照，下标不等于段号；误判 key 不一致会删除段记忆并回退首可见行。恢复完成后文档切换路径还会继续重建脚手架与列表/编辑器，而 `restoreRememberedRow` 仅在 120ms 后调用一次 `scrollSegmentListTo(center)`，没有像返回当前段按钮那样在最终布局后反复 `ensureSegmentVisible`，因此可能出现 `state.current=1299`（显示 1300）但 `scrollTop` 仍在首屏的视口错位。
- **修复**：`segment-select` 新增 `findSegmentByNo`，预取判断、恢复查找、首可见行判断统一按 `seg.no` 身份查找；恢复选中后改为在 0/120/260/520ms 多次执行 `scrollSegmentListTo(no,"center")` + `ensureSegmentVisible(no)`，保证文档切换最终脚手架/列表渲染完成后视口与当前段一致。不改段记忆存储格式、默认开关、文档切换总数逻辑、筛选或编辑器功能。
- **守卫**：`tests/test_segment_memory.js` 新增居中窗口（第 17–116 段中找到第 50 段）与超出窗口数组长度（第 1250–1349 段中找到第 1300 段）的身份恢复断言，并断言恢复后会执行 `ensureSegmentVisible`；既有 boot 预取与无窗口下恢复守卫保持。
- **待真机**：在真实 memoQ 合成测试文档（2500 段）选中 1300 段，切换文档再切回，确认当前段为 1300 且列表实际视口显示 1300 附近，无需点击“返回当前段”；步骤见 `docs/SMOKE.md` E467。

### E466 设置页补齐“记住上次打开的文档及所在段”开关（2026-12-29，B 类界面修复）

- **现象（用户反馈）**：dev 切换文档再切回时无法恢复上次选中的段；检查“记住上次打开的文档及所在段”时发现设置页没有该开关。该开关原先只在连接页（welcome）出现，且按 ADR-0033 默认关闭。
- **修复**：在设置 → 术语与记忆新增同一开关 `#rememberDocumentSetting`，复用既有 `serapi:rememberLastDocument` 存储键，经 `home-view` 的 `rememberDocumentEnabled`/`setRememberDocumentEnabled` 与连接页共享 owner；开启/关闭行为沿用既有逻辑（关闭时清除本机文档地址、段记忆和项目 Tag 规则，不删草稿）。不改变默认值（仍为显式 opt-in），不改文档地址/段记忆存储格式或数据最小化约束。
- **守卫**：`tests/test_settings_view.js`（设置页开关反映共享存储状态）、`tests/test_settings_actions.js`（开关写入共享 owner）、`tests/test_home_view.js`（owner 开关读写与默认关闭）、`tests/test_audit_privacy_clear.js`（设置页开关存在且默认不勾选）；`docs/SMOKE.md` E466。

### E465 筛选全文语料分页扫描有界并行（2026-12-29，A 类性能优化）

- **背景**：E461 已把首次全文筛选改为分页 `scanRows` + 逐页归一化；但页面仍逐页串行 await，冷扫描总耗时受每页网络往返串行叠加影响。用户确认当前冷筛选可接受，但要求单独做一轮性能优化，且不得影响编辑器功能。
- **修复**：仅改 `filter-run.js::loadFullTextCorpus`：使用有界 worker 池并行请求/归一化分页（默认并发 3，可通过 deps `FILTER_PAGE_CONCURRENCY` 配置并限制 1–4），`Promise.allSettled` 等所有 worker 收尾后再汇总；保留权威总数完整性校验、段号排序、缓存/TTL、in-flight 共享、文档代次取消；任一页失败时停止派发新页、释放 in-flight 且不发布部分缓存。未触碰编辑器、inline assist、写回/确认/状态、page-meta 或 bridge。
- **守卫**：`tests/test_filter_run.js::fullTextCorpusUsesBoundedConcurrency`（1500 段/5 页，实测并发峰值 3、结果完整排序、二次读取命中缓存不再扫描）、`fullTextCorpusFailureClearsInFlight`（一页失败时拒绝、清 in-flight、不发布部分缓存）；`tests/test_filter_run.js::fullTextCorpusLoadsInPages` 保持分页与显式权威总数断言。真实网络耗时仍按 E461/E465 记录，不把离线并发行为写成真实速度结论。

### E464 刚打开文档立即筛选只覆盖前100段：权威总段数先行（2026-12-29，B 类缺陷修复）

- **现象（用户反馈）**：刚打开长文档后立即点击筛选，筛选动作会打断全文扫描，筛选范围从整个文档变成前 100 段；取消筛选、等全文信息到位后再筛选才正常。
- **根因**：工作区 `documentRowTotal` 在文档刚打开时可能先来自暂态 `listRows`/row window 的 100，`runDocumentFilter` 立刻把它当作全文总数；全文状态/语料扫描和 bridge `scanPage` 的分页边界都使用这个暂态值。同时原生状态过滤激活后 `engine-sync` 暂停基于 `listRows` 的整文档刷新，防止把命中数当总段数，导致错误总数在过滤期间无法修正，必须清除筛选才恢复。
- **修复**：`electron/workspace/engine-sync.js` 以 `/rows/meta` 的 `counts.all` 作为权威总段数（`authoritativeDocumentTotal`/`ensureDocumentTotal`，按文档 URL + 代次缓存并去重在途请求），`app.js` 只保留一行委托；`filter-run.runDocumentFilter` 在总数未确认时先显示「正在确认文档总段数…」并等待权威总数，拿不到则 fail-closed 提示重试而不是用 100 开始；确认后写入 `ctx.documentRowTotal` 与筛选元数据。`bridge/rows_api.js::scanPage` 支持显式总数覆盖，`bridge/rows_runtime.js`/`bridge/bridge.js` 的 `scanRows(count,start,total)` 透传；过滤全文语料、inline assist V3 逐页扫描均显式携带权威总数，避免筛选/原生过滤重置行缓存后回落到 100。
- **守卫**：`tests/test_filter_run.js::filterWaitsForAuthoritativeTotal`（暂态 100 下等待权威 650，未确认前不发原生过滤/不应用结果）、`filterFailsClosedWithoutAuthoritativeTotal`（拿不到权威总数时保持筛选未激活并提示）、`fullTextCorpusLoadsInPages`（第三参权威总数 650）；`tests/test_rows_scan.js`（显式总数覆盖暂态 rowTotal 100）；`tests/test_filter_runtime.js`（rowMeta counts.all=250 覆盖暂态 100，立即点击状态筛选仍得到全文 250 段）；`tests/test_inline_assist_v3_memory.js`（V3 分页扫描携带权威总数）；`tests/test_app_wiring_only.py` 保持 app.js 只做一行委托。真机验收见 `docs/SMOKE.md` E464，当前待真机。
### E463 发布准备脚本：版本/evidence/CHANGELOG 自动同步（2026-12-29，A 类发布工具改进）

- **需求/现象**：每次发版需要手工同步 `serapi_shared/version.py`、`electron/package.json`、`electron/package-lock.json`、`docs/release-evidence.json` 的 version/channel/notes 和 `CHANGELOG.md` 新版本小节，重复且容易漏填或与 `docs/UNRELEASED.md` 摘要漂移。
- **实现**：新增 `scripts/release_prepare.py`，默认 dry-run；读取 `docs/UNRELEASED.md` 的 `## 发布摘要`（或 `--notes-file`），复用 `release_notes.validate_notes` 与 `release_channel.validate_evidence` 校验，`--write` 时同步版本单源/package/lock、evidence 的 version/channel/notes 与 CHANGELOG 小节（优先插入/更新当前版本小节）。脚本不提交、不打 tag、不推送、不改 GitHub Release，也不自动清空 UNRELEASED 或归档旧说明；`--check` 校验当前版本一致性与 notes/changelog。
- **守卫**：`tests/test_release_prepare.py`（dry-run 不写、版本/锁文件更新且不误改依赖版本、evidence 保留 P0 证据、CHANGELOG 插入/重复更新不重复、latest 未通过 P0 时 fail-closed、缺发布摘要/非法 notes 失败、保留 CRLF、版本不一致 `--check` 失败、CLI dry-run/`--write`）。针对性测试通过。
- **边界/数据**：只读写仓库本地发布配置/文档文件，不访问网络或真实用户数据，不改变应用行为/写回/存储/发布 workflow。

### E460 清除筛选保留筛选后选中的段（2026-12-29，A 类缺陷修复）

- **现象（用户反馈）**：筛选前选中第 200 段，筛选「拒绝」后选中命中段第 700 段，再清除筛选，当前落点是第 200 段；期望落点是清除前选中的第 700 段。落点应根据筛选后实际选中的段决定，而不是锁死打开筛选前的段。
- **根因**：`filter-run.js::applyDocumentFilterResult` 在进入筛选时记录 `filterOriginNo`（筛选前段号），`clearAppliedFilter` 清除时无条件 `selectSegment(originNo,"filter-clear")`，覆盖了筛选期间用户重新选中的命中段。E458 只保留了在途刷新不覆盖实时选择，没有修正这个落点策略。
- **修复**：移除 `filterOriginNo` 的记录/恢复；清除筛选后保持 `ctx.state.current` 指向的当前段不变，恢复完整骨架并把当前段滚到可见位置，仅重绘当前编辑器。E458 的在途整快照刷新保护保留（快照安装时使用实时 `liveActive` key）。
- **守卫**：`tests/test_filter_run.js::clearKeepsSelectedFilteredRow`（模拟旧实现记录 `filterOriginNo=1`、当前选中筛选命中行 4，断言清除后不调用 `selectSegment` 回到 1、保留当前行 4 并只 reveal 4）；`tests/test_filter_runtime.js` 更新清除落点断言与 E458 竞态段（筛选前 200 → 命中 240 → 选 240 → 清除/在途刷新后仍 240）。离线通过；真实 memoQ/安装版 E460 待复测。

### E461 首次全文筛选冷扫描卡顿与过滤行号映射优化（2026-12-29，B 类性能修复）

- **现象**：安装版首次打开长文档后进行筛选卡顿约 3 秒（用户反馈）。
- **根因（代码与既有真机基线）**：首次文本/叠加条件筛选没有语料缓存，`filter-run.js::loadFullTextCorpus` 原先以 `scanRows([300])` 不带 start 调用 bridge `rows_api.scan`，在 Engine renderer 里串行拉取所有 `entireRow` 页并累计整份文档，随后整包 IPC 到 workspace 再一次性调用 sidecar `workspace.normalize`；在 2,150 段长文档上既有 E105 真机冷扫描基线约 2.8s，且整包归一化/IPC 会让 UI 出现明显卡顿。另 `bridge/filter_workflow.js::startNew` 对每个过滤命中都遍历整份 `rowsState().rows` 做 rowId→rowNo 映射，命中多、缓存大时为 O(hits × cachedRows) 同步循环，会加重首次状态筛选/筛选后的引擎响应卡顿。
- **修复**：`loadFullTextCorpus` 改为分页 `scanRows([chunk,start])`（bridge `scanPage`）并按页 `workspace.normalize`，保留原有总数完整性校验、缓存、in-flight 共享和切换代次取消；每页 await 让出事件循环，避免整份文档一次性阻塞。`filter_workflow.startNew` 每次响应先建一份 rowId→rowNo 索引再做 O(hits) 映射。未改变筛选结果语义、原生 filter 协议、写回/确认/状态路径或持久化。
- **守卫**：`tests/test_filter_run.js::fullTextCorpusLoadsInPages`（真实 `filter-run` + 分页 host/sidecar stub，断言 650 段按 `[300,0]/[300,300]/[300,600]` 三页读取、段号完整排序且不重绘列表）；`tests/test_new_editor_filter.js` 维持 filterState rowIds/rowNos 映射与过期响应丢弃；`tests/test_filter_runtime.js` 维持全文过滤命中与缓存复用。冷启动总耗时仍受真实网络/整篇扫描成本约束（历史 E105 约 2.8s），本轮目标是消除整包处理造成的主线程卡顿并保留可交互进度；真实 memoQ 冷/热耗时待 E461 冒烟复测。

### E462 Release notes Markdown 排版与 P0 证据折叠（2026-12-29，A 类发布工具改进）

- **现象（用户反馈）**：Release notes 的「更新摘要」是一整段长文本，GitHub Release 页面阅读费力；P0 证据表默认展开且单元格很长。
- **修复**：`docs/release-evidence.json` 的 `notes` 改为 Markdown 列表（新增/修复/验证/边界分条）；`scripts/release_notes.py` 将 P0 证据表放入 `<details>`，默认折叠，`<summary>` 显示条目数与是否全部通过，同时保留完整表格内容；`docs/RELEASE_EVIDENCE.example.json`、`docs/release/RELEASE_TEMPLATE.md`、`docs/AGENT_CHECKLIST.md`、`docs/RELEASE_CHECKLIST.md` 同步说明 notes 用 Markdown 列表排版、不含 `## ` 标题。
- **守卫**：`tests/test_release_notes.py` 增加 `<details>`/`<summary>` 输出、notes Markdown 原样保留、pending 证据 summary 文案断言；针对性测试通过。
- **兼容性/边界**：`## 更新摘要` 仍由主进程 `releaseSummary` 正则提取，应用内更新弹窗继续读取同一字段；`installer:` checksum 行、`release-channel:` 行、P0 证据条目与 `release-evidence.json` schema 不变。已发布 v2.5.8 Release body 可按新 evidence/生成器重新生成并编辑。

### E459 筛选后编辑并改变段状态，默认保留该段在筛选结果中（2026-12-29，B 类新功能）

- **需求/现象**：筛选「拒绝」后编辑其中一段并确认，该段因新状态不再符合拒绝筛选而从结果列表消失，用户看不到操作后的译文与状态。希望新增 UI 设置：筛选结果状态变化后不消失，默认开启；在用户手动取消/修改筛选前保留已操作段；关闭后与旧实现一致，状态不符合筛选即消失。
- **实现（owner `filter-run`，设置 `filter_keep_on_status_change`）**：默认 `true`（缺省归一为开、可持久化到 sidecar config）。开启时 `noteFilterStatusChange` 仍更新全文状态/语料缓存与行投影，但不按新状态增删原生状态命中和筛选命中集合，也不触发状态重算；行状态/译文仍由既有 `patchSegmentListRow`/`renderSegmentList` 原位更新。清除或修改筛选条件仍按当前状态生成新一轮结果。关闭设置时立即重新应用当前筛选（`ui-config` 的 on-to-off 回调 → `workspace-panels` → `filter-glue` → `filter-run`），恢复旧行为：状态不符合筛选立即移出，新符合的段也会加入。设置 UI 位于「设置 → 编辑器 → 筛选结果保留」。
- **守卫与先红后绿**：`tests/test_filter_run.js` 新增默认保留（状态变化不删/不加、命中快照冻结、关闭立即重算）与关闭后旧语义（状态变化移出/加入）行为用例；`tests/test_filter_runtime.js` 更新默认行为并验证保留行在列表中的译文状态投影；`tests/test_ui_config.js`、`tests/test_settings_view.js`、`tests/test_settings_actions.js` 覆盖默认值/持久化/控件绑定；`tests/test_hit_order_config.py` 覆盖 sidecar 配置默认/读写；`electron/tests/workspace-contract.js` 最小接线断言。最小验证：`python tests/run_all.py --only test_filter_run.js --only test_filter_runtime.js --only test_ui_config.js --only test_settings_view.js --only test_settings_actions.js --only test_hit_order_config.py` 6/6 PASS；Electron `npm test` 17/17 PASS；`python scripts/check_arch.py` PASS。
- **边界/数据**：只改筛选命中集合的保留策略与一个 UI 配置键；不改写回/确认/状态权威、canonical Segment/Tag、草稿、网络或日志；读取/更新的仍是本机现有全文状态/语料缓存与 sidecar config，无新网络目的地。回滚 = 移除该配置键/设置控件与 `filter-run` 保留分支及对应守卫/文档。

### E458 清除筛选恢复原选段被在途整快照刷新拉回命中段（2026-12-28，A 类缺陷修复）

- **现象（用户反馈；离线真实模块复现）**：筛选后选中命中段（如原文 NEEDLE 命中 240，筛选前在 200），清除筛选时编辑区/列表先正确回到 200；若同文档整快照刷新已在 `listRows`/`workspace.normalize` 等待中，返回后又会把选择/编辑器拉回命中段 240，表现为“清除筛选不会自动选中前面那段”。真实安装版 2.5.7 的原登录会话已过期，无法在本轮用真实 memoQ 复测；在 `tests/test_filter_runtime.js` 的真实 app+filter-run 环境中以 deferred normalize 复现同一路径。
- **根因**：`electron/workspace/engine-sync.js` 的 `refreshWorkspaceFromEngineInner` 在 `await workspace.normalize` 前捕获 `preservedKey = getSegments()[state.current].key`；`normalize` 等待期间用户清除筛选（`filter-run.js::clearAppliedFilter` → `selectSegment(originNo, "filter-clear")`）或另选段后，快照安装仍按旧 key 恢复 `state.current`，且窗口守卫也使用更早的 `activeKey`。刷新把实时选择覆盖回旧命中行。
- **修复**：移除在 `normalize` 等待前捕获的 `activeKey`/`preservedKey`；在 `applySnapshot` 前（所有异步等待完成、同步安装的边界）读取 `liveActive` 作为 `preservedKey`，窗口守卫与 `!docChanged` 恢复都使用这个实时 key。筛选 origin 记录、筛选命中逻辑、写回/确认/状态/存储/网络均未改；无新公开 API/event。
- **边界/数据**：只读既有内存段模型并更新本地 `state.current`/DOM；不读取正文新字段、不落盘、不联网、无日志新增。仅影响同文档整快照刷新路径（虚拟列表 patch 路径本就不改 `state.current`）。回滚 = 撤销 `engine-sync.js` 该处改动与两条回归断言。
- **守卫（行为，先红后绿）**：`tests/test_engine_generation_guards.js::selectionChangedDuringSnapshotRefreshWins`（真实 `SerapiEngineSync` + deferred `workspace.normalize`；修复前 `AssertionError: E458 ... 0 !== 2`，修复后 PASS）；`tests/test_filter_runtime.js` 的 E458 段（加载真实 app 模块：筛选前选 200 → `NEEDLE` 命中 240 → 选 240 → 清除后回 200 时释放挂起的强制刷新 → 断言仍为 200；修复前失败 `got 240 instead of previous row 200`，修复后 `FILTER_RUNTIME_TEST: PASS (offline only)`）。相关 `test_filter_run.js`、`test_filter_native.js`、`test_engine_refresh_timing.js` 通过。
- **待真机**：真实 memoQ 有效会话下，在 ≤100 段的非虚拟文档（或刷新走整快照的文档）用文本/条件筛选，选中命中段后等待 3s 刷新或让 Engine 状态变化触发刷新，再点清除，应回筛选前原段且刷新返回后不跳回命中段。本轮真实会话登录已过期，故不写“真机通过”。

### E457 settings-actions 漏传 storage：安装版清理入口只删段记忆、草稿/项目 Tag 未清（2026-12-27，B 类缺陷修复）

- **现象（真实已安装 2.5.6 profile 副本复现）**：主页/设置 → 术语与记忆 →「清除本机文档痕迹」→ 确认危险弹窗；删除后 `lastSegmentByDocument` 被清，但 5 个 `serapi:draft:*` 仍在（项目 Tag 规则也没清），toast「部分本机文档数据未能清除，请重试」。直接对同一 Storage 调用 `SerapiPersistenceCore.clearLocalDocumentData(localStorage,{drafts:true})` 可 `ok:true` 删 5 草稿，说明核心逻辑正常、接线丢参。取消弹窗则 29 keys/5 草稿保持不变（取消路径正常）；首次在已加载文档里点隐藏按钮也复现，属真实入口问题。
- **根因**：`settings-actions.js` 定义 `const storage = deps.storage`（用于清理、settings 分区、TB detail 偏好）；`boot-glue.js::getSettingsActionsController()` 的 `factory.create({...})` 未传 `storage`。清理 handler 先调 `clearSegmentMemory()`（直接操作真实 `localStorage`，所以段记忆被删），随后 `clearLocalDocumentData(undefined,{drafts:true})` 返回 `{ok:false,errors:1}`；toast 部分失败。settings 分区/TB detail 的 `storage.setItem` 因 undefined 在 try/catch 中静默失败。
- **修复**：`boot-glue.js` 的 settings-actions factory.create 实参加 `storage: localStorage,`（其余已传依赖不变）；不改清理核心/弹窗文案/存储格式。
- **守卫**：`tests/test_audit_privacy_clear.js` 增加 E457 boot-glue 接线断言（settings-actions factory 必须收到 `storage`）；修复前运行失败（E457 断言），修复后 `AUDIT_PRIVACY_CLEAR_TEST: PASS`；`AUDIT_PRIVACY_WORKSPACE_TEST`、`module-wiring-contract`、`workspace-contract`、`syntax-contract` 通过。真实已安装 2.5.6 pre-fix 已复现；2.5.7 重建安装包复测见 release PR/SMOKE_RESULTS。
- **边界/数据**：只补回原本应注入的 localStorage 依赖；使确认清理按文案删除草稿/项目 Tag 规则，并恢复 settings 分区/TB 偏好的正常持久化；无新存储/网络/日志；回滚 = 移除这一行依赖并回退守卫/文档。

### E456 未挂载 Engine view 时保存未发 stale，readSegment 读到旧内容（2026-12-27，B 类缺陷修复）

- **现象（真实 2.5.6 打包版 win-unpacked 冒烟发现，隔离 smoke profile）**：Engine 在后台 reload 后目标行未挂载（隐藏态），workspace 用 `listRows`/provisional 正文编辑第 3 段并 Ctrl+S。保存后 workspace model/DOM 与 `listRows` 均为 baseline（68 字、无临时标记），但 `readSegment` 仍返回 Engine 页中的旧 `P2CONFIRM` 标记；workspace 重载后 `readSegment` 仍旧，`showEngine` 后也仍旧，与 E455 同类但发生在“写时没有挂载 view”的路径。
- **根因**：`bridge/segment_api.js` 的 `writeSegment` 仅在 `if (view)`（`findViewByRow`/activeView 命中）时 push `row-view-stale`。Engine 后台 reload 后目标行未挂载时 `view=null`，workspace 保存成功也不会置 `engineViewStale`；E455 的 workspace `did-finish-load` helper 与“下次显示 Engine reload”因此都不触发，Engine 页面继续保留旧行/缓存快照，`readSegment` 读旧内容。
- **修复**：直接写成功（`putRow` 成功）后**无论是否找到挂载 view** 都 `deps.push('row-view-stale', {rowNo,rowId})`；main/E455 的刷新语义不变（隐藏态记录 stale，下次 workspace load 或 Engine 显示时只读 reload；可见时按既有路径立即 reload）。不改变单次 PUT、不向活 ProseMirror dispatch、不改写回/确认/状态/存储/IPC。
- **守卫**：`tests/test_direct_write.js` 首段改为断言未挂载写入也发 `row-view-stale`（修复前断言失败，先红）；挂载 view 段仍断言单 PUT、零 dispatch、stale 请求存在（后绿）；`test_audit_bridge_privacy.js`、`test_audit_write_path.js`、`electron/tests/security-contract.js` 通过。真实 2.5.6 打包版 pre-fix 已复现上述旧标记；修复后的 2.5.6 重建包复测结果见 `SMOKE_RESULTS.md` / release PR。
- **边界/数据**：只多一个既有 stale 事件，使未挂载写入后下一次 Engine 显示/workspace reload 走既有只读 reload；无新存储/网络/日志/API；不丢弃草稿；回滚 = revert `bridge/segment_api.js` 与该测试断言/文档。

### E455 保存后重载 workspace 显示 Engine 旧视图（2026-12-26，B 类缺陷修复）

- **现象（真实 dev 测试文档发现）**：第 3 段追加临时标记并 Ctrl+S 后，workspace model/DOM 与 `listRows` 均为带标记的新文本；执行 workspace 页面重载（Page.reload，等价用户刷新）后重新选第 3 段，`readSegment` 返回旧译文（baseline），workspace model/DOM 也回到旧文本，而 `listRows` 仍显示已保存的新标记。先显式 `reloadEngine()` 再重载 workspace 后，`readSegment`、`listRows` 与 workspace model 一致恢复为新标记；数据未丢失，属于显示/读取一致性缺陷。
- **根因**：直接写行后 main 收到受信 `row-view-stale`，只置 `engineViewStale=true`（E381：等下次 Engine 显示才 reload）；Engine 隐藏期间 workspace 重载只做窗口 chrome/显示状态，没有刷新已挂载的旧 Engine 视图。workspace 重载后选段，详情的 `readSegment` 从 stale Engine DOM 读取，旧译文覆盖了新 `listRows` 快照。
- **修复**：在 `reloadEngineNow` 之后新增 `reviveStaleEngineAfterWorkspaceReload()`：仅在 `engineViewStale` 为真时清标记并调用既有 `reloadEngineNow()`（重置注入握手并 reload Engine）；在 workspace 创建处注册 `workspace.webContents.on('did-finish-load', reviveStaleEngineAfterWorkspaceReload)`，让每次 workspace 重载都处理 stale，而首次加载/视图新鲜时为 no-op。不改变写回路径、缓存内容、存储/IPC/网络或 E381 的“Engine 显示时 reload”行为。
- **守卫**：`electron/tests/security-contract.js::testWorkspaceReloadRevivesStaleEngineView`，以真实 main.js 切片行为验证：视图新鲜时不 reload；stale 时清标记、经 `reloadEngineNow` reload 恰好一次、重置 injection/bridge 状态；并静态断言 workspace `did-finish-load` 接线。**先红后绿**：对修复前 main.js 运行新测试在 helper 缺失处失败，恢复修复后 `SECURITY_CONTRACT: PASS`；Electron contracts 与全量结果见 PR。**真实 dev 主进程重启后复测通过**：第 3 段追加标记并 Ctrl+S（`listRows` 新内容）→ 重载 workspace → 重选第 3 段，model/DOM 保留已保存标记，`readSegment`/`listRows` 随后均为新内容，不再回退 baseline；清理标记后同流程回到 68 字 baseline。重载瞬间 Engine 正在 reload，详情先为 `row-not-mounted` pending（workspace 用 listRows provisional 可编辑正文，未见旧文本），显示 Engine 让行挂载后 `readSegment` 正常载入，无数据丢失。详见 `SMOKE_RESULTS.md`。
- **边界/数据**：仅宿主视图生命周期与既有 reload 入口；不读取/新增项目正文或敏感数据，无新增存储/日志/网络目的地/IPC；stale 时刷新隐藏 Engine 是页面重载后重新注入既有 bridge 的正常路径，可能带来一次 Engine 页面重载；重载后挂载行/详情恢复沿用现有 provisional/`row-not-mounted` 机制（显示 Engine 可重新挂载），本修复不强制 focus Engine 行、不改变写回。回滚 = revert 两处 main.js 改动与对应守卫/文档。

### E454 跨行选区粘贴后 Ctrl+Z 被 render 的 DOM custody reconcile 覆盖（2026-12-26，B 类缺陷修复）

- **现象（真实 dev 测试文档发现）**：第 239 段（`edited`、2 行、含 `<br>`/`\n` Tag）跨行选区粘贴 `P2PASTE` 后文本正确合并为 1 行；随后 Ctrl+Z 提示「已撤销上一步删除」、`hasUndo=false`，但 model/DOM 仍保留粘贴后的 1 行文本，未恢复 baseline。
- **根因**：`target-edit.restoreTargetUndo` 先恢复 `tgt/tgtLines/tgtRuns` baseline 再调用 `deps.renderEditor(seg)`；此时 `seg.tgt` 又等于 editor-render 的 `renderedModelText`（上次渲染 baseline），而 DOM 还是粘贴后的内容。`renderEditor` 的 E297/E290 custody 分支据此判定“model 自上次渲染未变、DOM 有未提交编辑”，调用 `editorInput.reconcile(seg)` → `handle()` 把旧 DOM 收编回模型，覆盖刚恢复的撤销结果。普通结构删除的撤销也可能走同一路径；此前的 target-edit 假 render harness 未经过 renderEditor，所以旧守卫没发现。
- **修复**：`editor-render.renderEditor(seg, options)` 支持 `options.skipReconcile`；app `renderEditor` wrapper 透传 options；`target-edit.restoreTargetUndo` 调用 `deps.renderEditor(seg, { skipReconcile: true })`，声明该次 render 是程序化模型恢复、model 权威，跳过 DOM→model custody。不改变常规 input/focusout reconcile；不改变渲染 HTML、Tag 身份或持久化。
- **守卫**：`tests/test_editor_render_guard.js` 新增 skipReconcile 行为（custody 条件下传 skip 不调用 reconcile）；`tests/test_target_edit.js` 的 undo-route-b 断言 undo 的 render 带 `skipReconcile:true`；既有 `test_editor_render_guard.js`/`test_target_edit.js`/`test_audit_editor_multiline_paste.js`/`test_audit_editor_reconcile.js` 全 PASS；全量结果见 PR。**真机 dev 复测**：同第 239 段跨行 paste→Ctrl+Z 后 model `tgt` 与 baseline 相等、DOM 重新为 2 行、`tgtLines` 相等、tgtRuns 内容 deep-equal（仅对象属性键顺序不同）、dirty=true；reload 丢弃 dirty 后 baseline 两行且无 P2PASTE、status=edited。安装版/物理输入尚未复测。
- **边界/数据**：仅本地 DOM/model 状态与内部 render 选项；无新存储/网络/日志；不丢弃未保存内容（undo 后 dirty=true 由调用方保存或丢弃）；回滚 = revert 该改动与两处测试断言。

### E405 译文含原文不存在的 tag 时在编辑器内直接警示（2026-12-26，A 类 UI 修复）

- **现象**：测试文档第 10 段的译文含 `tag 警告`；网页端把它显示为错误 Tag，右侧 QA 也报了“译文包含原文不存在的 tag”，但编辑器里的目标 Tag pill 和普通 Tag 外观一致，用户看不出这一枚 Tag 原文没有。
- **根因**：`bridge/lint.js` 已按 canonical Tag 身份计算 `foreignOnly`（原文完全没有该 Tag 种类）并生成提示，但 `qa-intelligence.js` 的 `qaIssuesFromLint` 丢弃了 foreign 标志和目标 Tag 的 canonical 身份；`tag-projection.js` 也只按 Tag 样式规则投影，没有可匹配编辑器 pill 的警告状态。
- **修复**：lint 的目标多出 Tag warning 补 `tagForeign`/`tagCanonical`；QA issue 原样携带；`qa-view.render()` 每次（包括 QA 列表 signature 相同的跳过重绘路径）调用同一个 `tag-projection.applyQaIssues`，只匹配译文 target pill 的 canonicalKey 并设 `data-tag-warning=foreign`；`tag-projection.refresh()` 统一输出 `tag-foreign` 类、说明 `title`/`aria-label`，改 Tag 规则后保留警示。`editor-render.renderEditor()` 替换 DOM 后重新投影当前 QA issues；忽略规则/关闭检查/切段清空 QA 时同一投影清除标记。目标 Tag pill 显示红色 `!` 徽标、红色高亮/下划线和中文说明；不改 Tag token、canonicalKey、nativeRef、写回计划、公开 API、存储或网络。
- **守卫与先红后绿**：新增 `tests/test_foreign_tag_hint.js`，以真实 `lint.js → qa-intelligence → renderQA → tag-projection` 链路和合成 pill 跑回归；修复前在 `tagForeign` 丢失处失败，修复后验证仅 foreign target pill 标记、匹配原文的 target/source pill 不标记、非 foreign 的多出副本不标记、同结果重复不重写 pill DOM、Tag 风格投影保留警示、清除/切换可逆。另扩充 `tests/test_lint.js`（foreign 字段/身份与非 foreign 副本）、`tests/test_qa_view.js`（QA 列表重绘跳过仍同步编辑器提示）、`tests/test_editor_render_guard.js`（重渲染后重新应用）。全量 **194/194**、Electron contracts **12/12**、`check_arch` PASS、`git diff --check` clean。
- **边界/数据**：只复用既有 QA 结果中的 canonical Tag 身份，在本地 DOM 的 pill 上加临时视觉属性/class/title，不新增持久化、网络目的地或日志，不写回。真实 memoQ 安装版提示外观/忽略与切段清理由用户目检确认（`docs/SMOKE.md` E405，尚未真机通过）。

### E406–E442 单一语义路径与安全加固批次（2026-12-26）

- **分类/决策（B+C；ADR-0032 accepted）**：先补 ADR-0032（单一语义路径、行事务单写者、model-first、版本化缓存、边界一次归一、单一持久化 owner、产品减法）并写入 `ARCHITECTURE.md` §2.1 与 `AGENTS.md` 模块硬规则；本批次是第一批按该 ADR 做行为加固的存量修复。没有新增网络目的地/遥测/存储字段；唯一新增持久化内容是草稿既有 `tokens` 字段对非当前行也带真实值。
- **写回/状态权威（E406–E410，owner write-back/status-sync/engine-sync/document-switch）**：
  - E406 `snapshotStillCurrent` 改为「仍在 segments + `_localEditSeq` 相同」，不再把用户切行当 superseded；写成功/确认事务在后台继续收尾，statusNote 只写当前行。
  - E407 confirm ack 增加当前 confirm token 与编辑代次校验；被取代/过期 ok/pending ack 不投影旧状态、不清 `_confirmSettling`、不改 pin；当前 tx 仍正常 arm settlement。
  - E408 `statusDowngradeAllowed` 在 bulk、targeted、virtual、status-only 以及 `app.applySnapshot`/legacy 状态的首次权威观测后消费（含同状态）；被 pin 阻塞不消费；本机写回自身降级仍放行。
  - E409 `scheduleLoadedStatusRefresh` 改用 `window.serapiHost`（旧代码每次 `ReferenceError: host is not defined`），按快照行列表迭代并每步检查文档代次，finally 仅同代次排 status sync。
  - E410 `document-switch.saveDraftsForSwitch` 对非当前脏行用 `local-edit-state.tokensFromRuns(seg.tgtRuns)` 重建 tokens（无 runs 才保留 null 回退）；`module-graph.json` document-switch 增加 local-edit-state requires，恢复后草稿正文与 Tag 不被服务器旧 runs 遮蔽。
- **编辑器一致性（E411–E416，owner editor-input/render/insert、target-edit/selection/caret）**：DOM→model 的 `tgtRuns` 改为按行 wrapped runs（E411）；merge/deleteRange/多行 TM 插入补 locked 门且零副作用（E412）；`placeCaretInTarget` 按含 pill 的完整文本 offset 落点，与 preserveCaret/tmReturn 对齐（E413）；`editor-render` 用 generation+文档 URL 判定同一 DOM，跨文档同 rowId 不继承 scroll/caret，同文档强制重载仍保留（E414）；reconcile 收编委托 `handle`，统一走草稿/watchdog/待核验/状态/高亮事务（E415）；`insertHtmlAtTarget`/`insertLineBreak`/`insertText` 对跨行非折叠选区统一先 `deleteTargetRange` 结构删除再插入，正反向锚点/单行/折叠/locked 均有行为断言（E416）。`app.js` 仅新增 3 行 deps 接线。
- **Bridge/sidecar 适配层（E417–E425，owner bridge/electron/sidecar.py）**：canonical 状态词表对齐（`proofread→reviewer2`、reviewerNConfirmed/rNConfirmed/notStarted 等；未知非空状态原样保留）（E417）；缺 rowId 跳过、重复 rowId fail-closed（E418）；rows 分页改按请求位置窗、不再 `parseInt(rowId)+1`（E419）；row_fetch/comments/filter 按字符串身份保留 opaque rowId（dense 旧 wire 形状在注释/过滤处保留）（E420）；rows 非数组显式失败、windowRows 校验前不改状态（E421）；statuses 仅整份无 id 且等长才位置兜底（E422）；entries/create 两路径补 SessionExpired/Success:false/Value.Result 校验、termEntryReq 查 HTTP（E423）；termDelete 不回显 raw body、空 body 标记、200 信封校验（E424）；在线任务缺 ongoingTaskInfos 显式失败（E425）。生成物 `bridge/bundle.js` 用项目脚本重建（被 .gitignore 忽略，CI 打包时仍会重建）。
- **剩余功能/资产（E426–E430）**：过滤态导航遇 locked 命中停住、确认前进跳过（E426）；过滤条件删除按 DOM 行位置一次性重建剔除，前面未应用空白行不再导致删错（E427）；选定 TM 片段映射后为空时提示 Tag/换行不对应、不调用空插入、不回落整句（E428）；inline assist V3 `sentenceTail` 连续消费相邻文本节点前导终止符并返回完整 Range（E429）；`assets-core.update` 改名撞名时在任何修改前返回 false，`asset-capture` 先提示并保留浮窗、仅 legacy-only 缺失才回落 save（E430）。
- **宿主/构建（E431–E437，owner electron/main、sidecar-client、engine-events、package.json/build）**：清空/替换背景移除 legacy 导入文件并如实报错（E431）；原生更新对话框按 canInstall 分支、失败 warning、非 Windows 不下载安装包（E432）；安装包文件名版本必须等于 release tag（E433）；`dist:zip` 走 build:sidecar+prepare-app-build+verify-clean-package（E434）；SidecarClient 监听 child/stream error、立即 reject、释放死 child、旧 child 事件隔离、buffer 重置（E435）；workspace bridge-status/ready 按 injectId 数字后缀代次丢弃旧事件（E436）；`SERAPI_NET_LOG` #BODY 先脱敏（URL/query/GUID/长 hex；base64 先解码）后截断，CONTRIBUTING 更正“可直接贴 issue”（E437）。
- **安全 P1（E438–E441，owner host + sidecar，基于 `docs/design/SECURITY_PRIVACY_AUDIT_2026-12-26.md`）**：workspace 只允许加载入口 URL，禁止外部 will-navigate/will-redirect/window.open/drag-drop 导航，SSO 弹窗不继承 engine preload（E438）；更新下载绑定 main 最近一次官方 feed 检查的 `{version,url,digest}`，拒绝其他 GitHub repo/伪造 digest/错版本且零请求（E439）；Engine 仅在配置/历史的受信 origin 注入，`engine:bridge` 校验 sender 必须是主/额外 Engine 且 mainFrame origin 受信、事件类型白名单；页面推送 bridge-ready/status 不再改健康（E440）；`sidecar:call` 限 workspace sender 与 12 个必要方法，sidecar 移除 cookie.load/save/load_secure/save_secure 且保留函数返回 method-not-allowed（E441）。
- **TM 跳转残余（E442，lead 修复）**：`tmJumpNeedsFullSearch(picked,currentNo,explicitNo)` 在已加载命中非当前行、但 hit 的 explicit rowNo 指向窗口外时也返回 true；`jumpToTmHit` 传 explicitNo，全文搜索后再选目标，避免多同源相似段跳错。
- **守卫与最小验证**：新增行为测试 20+ 个（`tests/test_audit_*`、`tests/test_audit_bridge_*`、`tests/test_audit_editor_*`、`electron/tests/security-contract.js`、`sidecar-client-contract.js`、`engine-event-order-contract.js`），均先红后绿；既有 `test_editor_input.js`/`test_f9_insert.js`/`test_document_switch.js` 的旧断言迁移为更正确的按行 runs/带 tokens 契约；`tests/test_auto_advance_focus.js`/`test_filter_runtime.js`/`test_hits_core.js` 增补 E408/E442 回归。全量门禁结果见下（最终在集成后重跑）。
- **待真机**：本批次全部先写“已实现，待真机验证”，重点见 `docs/SMOKE.md` 的 E406–E442 批次节；真实 memoQ 下受信 origin/SSO、真实更新下载/安装、真实 Windows 打包 zip、真实 memoQ 响应信封与 opaque rowId wire 兼容、物理 IME 与跨行粘贴、带 Tag 行光标/滚动、写回/确认飞行中切行、确认后状态轮询都需复测。
- **回滚**：各 E 组可独立回滚对应 owner 文件与新增测试；E410 不影响旧草稿读取（旧 tokens:null 仍按旧语义，只是不再生成）；E438–E441 为高安全收益，不建议回滚；如真实 memoQ 需要额外 origin，应扩展可信来源白名单而非恢复任意 http(s) 注入。

### E443–E453 P2-01…P2-11 隐私/诊断/资源上限收口（2026-12-26）

- **分类/决策（C；[ADR-0033](adr/0033-privacy-minimization-and-diagnostic-boundaries.md) accepted，修订 ADR-0023/0031/0032）**：本轮只收窄本地数据、日志、诊断与资源边界，不新增网络目的地/遥测，不改草稿 schema/wire 协议。
- **E443 P2-01**：`sessionCookiesToPromote(cookies, allowedHosts)` 只提升 host 精确匹配当前 memoQ 受信 origin（`memoq_url`/`SERAPI_ENGINE_URL`/`server_history`/受信 `lastEngineDocumentUrl` 派生）或 `.memoqworld.com` 租户父域的 Cookie；未传 allowlist 返回空（fail-closed）；第三方 SSO/OAuth Cookie 不再被续期 30 天。守卫 `electron/tests/session-cookies-contract.js`。
- **E444 P2-02**：新增 `electron/log-redact.js` 纯模块：把 `/memoqweb/editor/projects/<任意>/docs/<任意>` 结构替换为 `<project>`/`<doc>`（非 GUID 名称/短 id 也脱敏），处理绝对/相对 URL、GUID、长 hex、query/userinfo/fragment；`redactSourceUrl` 只留 basename/脱敏 URL；main 复用该模块并加入打包 files。守卫 `electron/tests/log-redact-contract.js` + `host-contract.js`。
- **E445 P2-03**：`persistence-core` 新增 canonical URL hash/alias/migrate/clear 纯函数；`lastSegmentByDocument` key 改文档 hash（读写/恢复/删除/清除统一，旧 URL key 读时迁移，写失败不丢）；`tagProfile` 落盘 key 与 body `projectKey`、`quickTermMemoryByProject` map key 改 `h:<hash>` alias，旧明文迁移（先验证新写成功再删旧）；remember 默认 opt-out（无 key=关闭，HTML 不默认 checked，仅显式 `'1'` 才写/恢复 `lastDocumentUrl`）；toggle off 与 `forget_server` 成功清 lastDocumentUrl+row memory+全部项目 tag profile（不碰草稿）；设置→术语与记忆新增“清除本机文档痕迹”危险确认，确认后同时清全部 `serapi:draft:*`（明示未保存译文，取消/失败不谎报）；不改草稿 key/schema，`app.js` 0 行变化；README/页面文案说明登录态清理/profile 迁移不清 localStorage。守卫 `tests/test_audit_privacy_workspace.js`、`tests/test_audit_privacy_clear.js` + 相关回归。
- **E446 P2-04**：`electron/workspace/index.html` 首个脚本前加 CSP meta（`default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'`）；扫描 92 个外链脚本/0 inline script/0 on* 事件/4 inline style/data+blob 图后确认兼容依据。守卫 `electron/tests/privacy-hardening-contract.js::testWorkspaceCsp`；待真实 Electron 启动复测。
- **E447 P2-05**：`SERAPI_REMOTE_DEBUG` 仅 `!app.isPackaged` 生效，`remote-allow-origins` 仅 `http://127.0.0.1:<port>`/`http://localhost:<port>`；`SERAPI_ENGINE_INVOKE` 只打印安全 shape（ok/error 码/valueType/白名单 keys/size），不打印结果内容；`SERAPI_DEBUG` 的文本/源 URL 结构脱敏；`SERAPI_CAPTURE_WRITE`/CAPTURE 文档警告必须隔离 profile + 合成文档（会真实写回/截图）。守卫 `privacy-hardening-contract.js::testDiagnosticEnv`；electron/README 同步。
- **E448 P2-06**：`bridge.__md.push` 默认不附 `location.pathname`（显式 `url:null` 保留、字符串 url→null、pathname/URL 型 `doc` 剥离）；main `engine:bridge` 转发到 workspace 前再 `delete data.url` 与 pathname 型 `data.doc`；`filterState().doc` 不再返回真实 pathname。守卫 `tests/test_audit_bridge_privacy.js`（全桥真实推送：无 project/doc GUID/pathname；ready/status 不变）；main defense-in-depth 由 `security-contract`/`test_audit_bridge_privacy` 覆盖静态+行为。
- **E449 P2-07**：`serapi_shared/assets.py` 设置 StarDict `.ifo` ≤1MiB、`.idx` ≤64MiB 且 ≤1,000,000 条、`.dict`/`.dz` 解压后 ≤64MiB、`.dz` 压缩 ≤64MiB、压缩比 ≤64、JSON 词典/个人库 ≤16MiB 且 ≤200,000 条；`.dz` 用 `gzip.GzipFile` 流式计数（禁止全量 `gzip.decompress`），idx offset/size 校验；超限/畸形给出 `dictionary-*`/`personal-*` 清晰错误，`add` 不覆盖坏文件；Tomoshi 实测 idx 11.9MB/495,646 条、dict 解压 23.1MB/ratio 3.09 在限内。sidecar `dictionary.query/info/personal.export/add` 透传错误。守卫 `tests/test_audit_bridge_dictionary_limits.py`；docs/LIMITATIONS.md 写明上限。
- **E450 P2-08**：main `sanitizePerfPayload` 只允许固定顶层键 `at/hidden/focused/buckets/longTasks/longFrames`、有限数值/布尔/安全短 key；未知字符串/对象/数组/长文本丢弃，坏 payload 返回 `perf-bad-payload`；`perf:log` 先 sanitize 后写。守卫 `privacy-hardening-contract.js::testPerfLogSchema`。
- **E451 P2-09**：删除 main 未使用的 `host:capture`（任意 target 写 PNG）handler；preload 仍不暴露 capture。守卫 `privacy-hardening-contract.js::testCaptureHandlerRemoved`（preload 无 capture 仍暴露 serapiHost 断言）。
- **E452 P2-10**：`net-trust.originTag/textTag` 提供稳定 8 位 sha256；`certificate-error` 日志写 `origin`/`originTag`、`subject`/`subjectTag` hash（issuer/error/trusted 保留），不再写真实客户主机名/subject；README/net-trust 测试更新。守卫 `electron/tests/net-trust-contract.js` + `privacy-hardening-contract.js::testCertificateLogTags`。
- **E453 P2-11**：`SERAPI_NET_LOG` 默认不 attach CDP body debugger、不写 `#BODY`（所有账号/项目名/正文都不落盘）；只有 `SERAPI_NET_LOG_BODY=1` 才用原结构脱敏+400 字符截断写 body（仍警告需人工检查）；CONTRIBUTING/AGENT_CHECKLIST/electron/README 删“可直接贴 issue”，明确 opt-in 与人工检查。守卫 `host-contract.js::testEngineBodyLogRedaction` 分默认零 body 与 opt-in 脱敏两段 + `privacy-hardening-contract.js::testBodyOptInDocs`。
- **待真机**：全部离线行为通过，真实 memoQ/Windows 安装版下的 SSO Cookie/登录续期、CSP 下 92 脚本与动态样式/背景、dev CDP loopback 客户端、真实证书错误日志 hash、真实 400 默认无 body/opt-in 脱敏、真实升级迁移 hash 的 localStorage 与清理入口、Tomoshi 大词典加载与错误 UI 均待见 `docs/SMOKE.md` 的 P2 节。
- **回滚/兼容**：安全默认变更不建议回滚；本地 key hash 迁移是单向的，降级旧版本会看不到记忆/Tag 规则（草稿 key 不变、服务端不受影响），回滚前应导出/备份 profile；draft 正文按 P0-03 仍是本机 localStorage 明文，仅显式“清除本机文档痕迹”会删除，不做伪加密。词典超限会明确拒绝而非静默成功。

### E404 冷启动登录后打开带记忆段文档不自动回工作区（2026-12-26，A 类缺陷修复）

- **现象**：启动时没有可用登录态，用户进入 memoQ 登录、输入账号密码并选择文档后，即使默认开启“引擎自动关闭”，Engine 页面仍留在前面，不会自动回到工作区。
- **根因**：E385 在 `docChanged` 时优先调用 `jumpToRememberedRows` → bridge `jumpToRows` 取得记忆段所在窗口；目标行存在时直接安装该窗口，不再调用 `listRows`。`electron/main.js` 的自动收起只监听 `listRows` 成功并带回非空 rows，因此首次登录后打开一个有历史记忆段的文档时这个一次性返回根本不会触发。另：`engineAutoClose` 偏好由设置页保存到主进程，但原实现从未读取它，关闭自动关闭时 `listRows` 仍会收起 Engine。
- **修复**：宿主把 `listRows` 与 `jumpToRows` 两种带回真实行的一次性取行结果都纳入同一 auto-return；首次成功后清除本次 armed，仅在 `engineAutoClose` 为 true 时延迟 350ms 收起可见 Engine，关闭时保持 Engine 可见。渲染层记忆段恢复、桥接 API 返回结构、文档/草稿/写回与持久化均未改动。
- **守卫**：`electron/tests/host-contract.js` 新增 `testEngineAutoReturn`，用真实 `main.js` 的 engine API/auto-close 片段与假定时器验证：默认开启时 `jumpToRows` 成功返回行后收起（旧代码不调度，先红）；`listRows` 原路径仍收起；关闭设置后两个 API 都不收起（旧代码 `listRows` 仍收起，先红）；重新开启不会追溯收起已查看的 Engine。全量门禁 193/193、Electron 12/12、check_arch PASS。
- **边界/数据**：只改主进程可见性一次性状态；不新增登录凭据处理、网络、存储、抓取或日志；本轮未使用真实登录态，待隔离或安装版真机登录场景复测（见 `docs/SMOKE.md` E404）。

### E403 同文档 TM 两段相似结果往返跳转误判当前段（2026-12-26，A 类缺陷修复）

- **现象**：当前段有当前段和另一个相似段的 TM 结果；跳转去相似段后，在该段点跳转想回最开始的段，提示「TM 结果就是当前段」。
- **根因**：`jumpToTmHit` 先在已加载 `segments` 窗口 `pickFrom`。两段的 source 归一化相同，当原段不在已加载窗口时，该窗口只有当前段可匹配；它被当成最终命中，随后 `targetNo === current.no` 提前 toast，不再执行已经设计好的 `loadFullTextCorpus` 全文匹配。不是 TM 结果错误，也不是跳转按钮没绑定。
- **修复**：`hits-core.tmJumpNeedsFullSearch(picked,currentNo)` 判定已加载命中是否仍需全文搜索；`jumpToTmHit` 在已加载窗口命中当前段时也不提前结束，继续 `loadFullTextCorpus` 并按同一 `tmJumpPick` 选全文命中；若全文仍只有当前段才保留原来的「TM 结果就是当前段」。原目标不存在的旧提示路径保持。
- **守卫**：`tests/test_filter_runtime.js` 增加同 source 两行回归——已加载窗口含当前段（no=2）与另一无关 row（no=3），原段 no=1 只在全文语料中返回；旧代码对 `loadFullTextCorpus` 零调用并停在当前段（先红），修复后调用全文、选择 no=1、保留 origin no=2（后绿）。全套 193/193、Electron 12/12、check_arch PASS。
- **边界/数据**：只改内存里同一文档 TM 跳转候选选择，不涉及写回/状态/持久化/网络；仍需用户安装版或 dev 现场复测确认同场景。

### E402 切段卡顿：隐藏的相似句徽标每次选择都全量重算（2026-12-26，A 类性能修复）

- **现象/根因**：E399 为解决“相似句数字不点击不更新”，去掉了 `similar-view.render()` 在抽屉隐藏时的提前返回，于是每次选段（`selectSegment` → `scheduleSimilarRefresh(100)`）都会同步对 `similarSeen` 全量执行 `buildCandidates`。该算法逐个窗口反复调用 `signature()`（`Intl.Segmenter`）与 `signatureSimilarity`（DP）；实测合成 800 行约 1.44s、2500 行约 4.72s（Node 24.22.3，当前机器），每次切段都会冻结主线程。
- **修复**：`similar-patterns.js` 在一次计算内预计算每行 signature 和每个当前窗口行与全表相似度，避免重复分词/DP；`similar-view.js` 在实例内复用可选 `options.cache`，按当前行 signature 缓存与所有候选的相似度行，缓存仅在行对象/原文变化时重建，相邻切段复用。仍保留隐藏时更新徽标/计数与不触碰抽屉 DOM 的行为；候选排序/筛选语义不变。
- **最小验证**：`tests/test_similar_patterns.js` 增加缓存复用（相邻段只新增至多 1 个当前签名表且 2500 行 <500ms）、修改原文后缓存失效且结果与无缓存一致；`tests/test_similar_view.js` 断言隐藏路径仍计算并传入可复用 cache。对同一合成数据，修复前每次全量约 1.44s/800 行、4.72s/2500 行；修复后冷启动 2500 行约 0.2s，相邻切换中位约 20ms（Node 24.22.3 本机）。全量 193/193、Electron 12/12、check_arch PASS。
- **边界**：只改内存中相似句候选计算缓存，不改持久化/网络/正文读取范围，不修改 `similar.js` 或旧行为；仍需真实安装版长文档切段目测（见 `docs/SMOKE.md` E402）。

### E401 整体删除语境卡片及关联设置/逻辑/测试/冒烟/守卫（2026-12-26）

- **用户决定/范围（B，跨 workspace 多个既有模块与 sidecar）**：语境卡片在实际翻译中用不到，不保留隐藏开关，整体删除右栏 `#contextPanel`（语境前文、角色 chip、角色既往译法、收起/展开）；删除 `app.js` 的 `formatContextText`、`contextSpeaker`、`speakerTranslations`、`renderSpeakerTranslations`、`renderContext` 及 ambient/list/tag/boot/click 调用与依赖；删除 `state.contextCollapsed`、`contextLines` 快照字段、`#ctxToggle` 事件、`design/promo` 语境展示；删除全部 `.context-*`/`.ctx-*`/`.speaker-chip` 与相关响应式/布局样式；引导“资料区”改为直接指向 `#infoSection` 并去掉语境文案。
- **设置/数据/边界**：删除设置行 `#settingContextCard` / `#showContextCard`、`settings-actions` 监听与 `settings-view` 同步；从 `app.js` 默认 `uiConfig`、`ui-config.js` 归一化和 sidecar 公开配置/`config.update` 删除 `show_context_card`。旧保存值被忽略且不进入新公开配置；不新增存储迁移/网络/IPC/遥测。删除 sidecar 仅剩测试调用的 `workspace.normalize_context`、`contextLines` 快照/示例 fixture；保留通用 `speaker` 字段用于角色筛选与预览元数据（与语境卡片无关）。未改真实 profile。
- **关联测试/守卫清理**：删除 `tests/test_preview_context.js` 的整段语境卡片渲染/空态/设置断言与 `renderContext` 依赖，保留预览元数据/段信息/重试测试；删除 `test_filter_runtime.js` 语境显隐断言、`test_ui_config` / `test_settings_view` / `test_settings_actions` / `test_hit_order_config.py` 的语境设置往返断言、`test_qa_view` / `test_tag_profile` / `test_segment_memory` / `test_workspace_perf_guards` 等的 `renderContext` 回调期待与桩；删除 `electron/tests/sidecar-contract.js` 的 `workspace.normalize_context` 契约、`source-smoke` 的 `contextSpeaker` 输出。`workspace-contract` 改为断言语境 DOM 已不存在且词典卡片开关仍在；`test_ui_config` / `test_hit_order_config.py` 仅保留“旧设置字段被忽略/不暴露”的删除回归。SMOKE 矩阵删除 N19/N20 两行，`test_smoke_matrix.py` 改守剩余 22 项；当前文档/功能守卫索引/字体审计同步删除。
- **验证**：删除后 `run_all --full` **193/193 PASS**、Electron contracts **12/12 PASS**、`check_arch` PASS、脱敏扫描 PASS、`git diff --check` 干净；`app.js` 从 4300 降至 4200 行并已运行 `scripts/sync_docs.py --write` / `font_audit.py --write` 同步生成事实（预算内）。最终 `main ccb27f1` 重建的 Setup（142,111,483B，SHA256 `12B5A8BF66AD2E2D5FAE70732FEFA568A417A52CF916BAF31D19545E8A5DBC9C`）同构建 `win-unpacked` + 隔离 profile：语境栏/角色 chip/收起/既往译法区 DOM、`#settingContextCard/#showContextCard`、5 个全局函数均不存在；设置页可见无“语境卡片”，词典卡片开关仍在；向 packaged sidecar `config.update` 发旧字段不入公开配置/uiConfig；切测试文档再回 smoke 不复现语境 UI。N15/N21/N22/N24 最终包复核通过，详见 `SMOKE_RESULTS.md` 最终重建包复验。

### E400 N7 清除过滤恢复原选段（2026-12-26）

- **问题/根因（A，owner `filter-run.js`；从旧版 N1–N24 失败项复测发现）**：N7 的原文/译文/Tag/状态及叠加命中都正确，但过滤会把当前段移到首个命中；`clearAppliedFilter` 只保存并恢复滚动位置，没有保存过滤前选段，清除后停在此前的命中段而不是原段。
- **修复**：首次进入过滤时保存当前段号 `filterOriginNo`；清除时消费此值，恢复完整列表/网格、清掉命中且关闭摘要后，若原段仍存在则调用既有 `selectSegment(originNo, "filter-clear")` 回到原选段；无有效原段时保留原最近可见行回退。未改数据模型、公开 API、写回、存储或网络。PR #386 最初附带的语境空态改动已按用户决定随 E401 整体删除，不进入最终版本。
- **数据流向/边界**：只读既有内存段模型并更新本地 DOM/选择；不新增存储、IPC、遥测或外发。复测只用合成测试文档；N23/N24 的合成词条只写仓库内独立隔离 profile 的 localStorage、镜像 `assets/personal.*` 与手工拷入的 Tomoshi，未写真实用户 profile。
- **守卫**：`tests/test_filter_runtime.js` 在首次状态过滤前记录原选段，清除后断言当前段回到它；定向测试与 `run_all --full` **193/193 PASS**、Electron contracts **12/12 PASS**、`check_arch` PASS、脱敏扫描 PASS。最终 `ccb27f1` 重建包真机复验：原文 125、译文 499、Tag+R2 13 命中后三次清除均回原段 2497 且可见，完整 2500 骨架/筛选状态清空。
- **真机证据与边界**：见 [SMOKE_RESULTS.md](SMOKE_RESULTS.md) 的 2026-12-26 v2.5.5 补测与最终重建包复验节。修复前 `7a29f69` 新构建的 `win-unpacked` 上复现 N7 清除后停在 20/19 而非原 2497；N15/N21/N22/N23/N24 在新构建/最终 E401 包通过，原语境卡片相关记录随 E401 从当前文档移除。

### E397 Ctrl+R 重载后连接标签误显示未连接（2026-12-26）

- **问题/根因（A，用户报告；owner `app.js` 既有 `updateDataSource`）**：Ctrl+R 后 2500 段数据、记忆段、`virtualDocumentUrl` 都恢复，但顶栏连接标签停在 HTML 默认的 `memoQ 未连接`。`updateDataSource()` 先查询 `#dataSource`，该节点已不在 `index.html`，于是提前 `return`，后面的 `setConnectionState(true)` 永远不执行。全新启动因稍后收到 `bridge-ready` 事件而看似正常；重载的新 renderer 收不到之前的事件，所以暴露。
- **实现**：由 `workspaceSource === "engine-listRows"` 计算连接状态，先调用 `setConnectionState(connected)`，再尝试更新仅为兼容旧 DOM 外壳保留的可选 `#dataSource`；删除不再可达的旧“已加载 memoQ 实时数据”成功 toast（不复活浮窗）。未改数据来源、桥接状态机、写回、存储或网络。
- **数据流向/边界**：无新增网络/存储/IPC；只根据现有内存状态更新可见连接标签，不记录或输出正文、URL、GUID、账号。
- **守卫与验证**：新增 `tests/test_workspace_connection_state.js`（真实 app 函数；缺失/存在旧节点，engine-listRows 显示已连接、非 engine 显示未连接，且无成功 toast）；`run_all --full` 191/191、Electron 12/12、`check_arch` PASS。dev 真机合成测试文档严格重载：timeOrigin 变化且旧 marker 消失后，`memoQ 未连接 → memoQ 已连接`、offline class 移除、segments=2500、记忆段保留、`virtualDocumentUrl` 匹配、无 loading/booting 标志、无运行时异常。
### E399 记忆段视口/跳转、相似句计数、dev bridge 与全功能冒烟（2026-12-26）

- **用户报告**：切文档记住当前段但视图漂到约200段；跳转失效；相似句数字不点击不更新；术语 `Bridge 未就绪`。授权在合成测试文档上破坏性验证并可实际添加测试术语。
- **根因/修复**：
  - `segment-list.js`：`docChanged` 暂时关闭虚拟列表时，滚动重置可启动旧的非虚拟 `loadMoreSegments(windowRows,300)`；其回复在虚拟脚手架已恢复后覆盖状态，当前段从1500被改成1467，scrollTop映射到232–240。新增文档切换/虚拟模式闸门，请求回复后重新校验并丢弃；真机受控深段切换修复后保持当前段1500可见1496–1504。
  - `boot-glue.js` / `segment-select.js`：fresh boot 没有浏览器上次 scroll 恢复，初次中滚可能在布局未稳时丢失。boot 移除 `workspace-booting` 后显式 `revealSegmentInList(current,"center")`；remembered restore 在主导航后120ms 再中滚一次。fresh dev 实测1500可见1495–1503。
  - `similar-view.js`：抽屉隐藏时提前 return，导致不调用 `rememberSegments()`/不构建候选项，徽标一直为旧值。现在始终基于已加载队列更新 count/tooltip/候选状态，但隐藏时仍不改抽屉 DOM/详情状态。dev 中隐藏时徽标自动为6，打开显示6张卡片。
  - `electron/package.json`：dev `npm start` 复用旧 `bridge/bundle.js`（缺 `__serapiBridgeReady`），主进程握手 mismatch，旧 md 仍可读数据，故 UI 已连接但术语被禁。加入 `prestart: npm run build:bridge` 并测试生成物含握手字段；真机重启日志 handshake ready，健康 ready/schema1/writeBlocked=false；在测试术语库实际添加 `回帰確認用語_20261226 / 回归验证术语_20261226` 成功。
  - `electron/tests/source-smoke.js`：修正陈旧 Tag 规则选择器/关闭函数、await `pageMeta()` 与当前 `engineMeta` 检查，使全功能源码冒烟继续执行。
- **数据流向/边界**：无新增网络目的地/遥测/持久缓存；自动重建的是现有被忽略 bridge 生成物。dev 破坏性验证只在合成测试文档：第1491段追加 `[DEVSMOKE-20261226]` 并真实保存/确认；测试术语只写入 `Serapi测试用术语库`。业务文档未读写或上传。
- **守卫**：新增 `tests/test_segment_window_race.js`；更新 `test_segment_memory.js`、`test_similar_view.js`、`test_bridge_build.js`、`test_startup_motion.py`。`run_all --full` **193/193 PASS**、Electron contracts **12/12**、`check_arch` PASS、脱敏扫描 PASS；修正后 source smoke 11/11 PASS。
- **证据记录**：[SMOKE_RESULTS.md](SMOKE_RESULTS.md) 2026-12-26 E399 全功能回归/dev 冒烟节（含改动与验证汇总）。

### E398 底部浮窗收敛（2026-12-26）

- **问题/决定（B，用户反馈）**：底部全局 toast 过于频繁，包括后台 bridge handshake 未就绪、自动更新检查提示“已是最新版本”、文档就绪/成功确认等不需要用户处理的代码层状态。用户要求只在有必要提醒时弹，例如核验失败。
- **实现（owner `engine-events.js`、`engine-sync.js`、`update-center.js`；`app.js` 只删现有 toast 调用）**：`bridge-status` 的 failed/timeout/degraded 只记录桥接健康并保持写操作阻断，不再 toast，也不再动态插入 `bridgeReloadBtn` 调试按钮；自动更新检查的失败/已是最新版本结果只更新设置页状态，手动检查仍用自带结果面板、发现新版本仍打开更新浮层；移除文档就绪、实时数据加载、确认成功/待处理、草稿恢复/丢弃后的重复 toast。核验失败、确认未生效、写回/保存失败且草稿保留、远端冲突/写回不一致以及动作触发的阻断原因全部保留。
- **数据流向/边界**：无新增网络、存储、IPC 或写回语义；只移除 UI 通知和动态临时调试 DOM。不读取/记录文档正文、URL、GUID 或账号。保留写操作策略及 `Bridge 未就绪` 的按动作阻断提示（如术语写入尝试）。
- **守卫与验证**：`tests/test_engine_events.js`（后台 health 变化无 toast/无按钮，仍阻断写入；确认成功/待处理静默，失败仍提示）、`tests/test_update_center.js`（自动检查静默、手动结果保留）、`tests/test_engine_generation_guards.js`（文档就绪无 toast）、`tests/test_quiet_notifications.js`（草稿选择仍生效且无重复 toast）；`run_all --full` 191/191、Electron 12/12、`check_arch` PASS。dev 真机见 PR #384 验证记录。

### Release body 从 evidence 生成（ADR-0031）

- `scripts/release_notes.py` 先复用 `release_channel.validate_evidence()`，再从 `release-evidence.json` 渲染 `## 更新摘要`、channel、P0 证据表和 installer checksum 行；tag workflow 不再读取手写 `RELEASE_$ver.md`。
- `tests/test_release_notes.py` 覆盖 latest/prerelease、notes/证据变化、错误 version/installer、notes 含 `##` 失败关闭；`tests/test_release_workflow.py` 改为要求 workflow 调用生成器并禁止读手写正文。

### 治理文档机器事实块（2026-12-25）

- `docs/MODULE_GOVERNANCE.md` 与 `CONTEXT_STATE.md` 中的 workspace 计数改成标记块，由 `scripts/sync_docs.py --write` 从 module graph、`app.js`、owner map 和 `architecture_budget.py` 生成；手改生成块会让 `--check` 失败。
- 守卫 `tests/test_sync_docs.py` 已纳入 `scripts/check_arch.py`；覆盖生成一致、漂移失败和标记缺失 fail-closed，不生成叙事正文、不增加新依赖。

### CPU 性能预算（2026-12-25）

- `tests/test_perf_budget.js` 用真实纯模块 `filter-query.js`/`hits-core.js` 在合成数据上测全文过滤、TM 跳转匹配、命中身份 3 条 CPU 路径；阈值集中在 `tests/perf_budgets.json`，超预算让 `tests/run_all.py --full` 失败。
- 真实 memoQ 网络/启动/确认延迟不在本预算内，仍按 `docs/SMOKE_RESULTS.md` 记录；离线替代指标不冒充真机通过。

### 依赖治理配置（2026-12-25）

- `electron/package.json` 的 `electron-builder`、`ws` 改为精确版本，lockfile 根规格同步；`.github/dependabot.yml` 按 electron-builder、ws、普通 dev patch/minor 和 Actions 分组，每周检查且不自动合并；CI/release workflow 的 Actions 固定到 commit SHA 并保留版本注释。
- `ci.yml` 在安装后运行 `npm audit --omit=dev --audit-level=high`；本机实测 runtime audit 为 0，仓库仍存在的 dev 依赖告警不混入运行时门。

### E383 确认核验提速 + 待核验徽标（ADR-0030；已折入 2.5.4）

- **问题**：真实 memoQ 测试文档一次确认约 9.1 s 才「已核验」；其中 ack 本身 1.28 s，ack 后还固定等 6.5 s 静默窗 + 两次 1 s 间隔读回。确认后左栏长期挂着「草稿」徽标。用户要求提速、去掉长时间草稿徽标，且不能影响状态判断或核验前后正文。
- **改动**：`bridge/row_ops.js` 仍要求连续两次 confirmed 整行读回，只把首次 poll 250→0 ms、第二次读回间隔 350→200 ms；`confirm-coordinator.js` 在 ack 后立即做一次只读 `rowStatuses`，≥ ack 等级即 `onSettled`，低于即 `onRegressed`，读空/异常 `verification-failed`，保护 pin 改为 5 s；删除 6500/1000 常量。`write-back.js` 在确认受理即置 `_confirmSettling`，`segment-list.js` 用「待核验」替代「草稿」并新增 `.seg-verify`；`targetStateText` 显示 `· 待核验`；结算/回退/失败/新编辑/新保存清除该标记。仍不自动重确认/补写；回退保留草稿。
- **守卫**：`tests/test_confirm_settlement.js`（立即单读结算/回退/空读/取消/零重确认）、`tests/test_new_editor_actions.js`（ack 仍两次连续整行读回 + 后置 refresh）、`tests/test_write_flow_guards.js`（受理即待核验、失败清徽标、结算前不清草稿）、`tests/test_confirm_badge_e383.js`（徽标替换、结算后移除、正文 HTML 不变）、`electron/tests/*`、SMOKE E383。
- **真机**：真实 memoQ dev 实测 1.31s（旧 9.115s，约 7.0×）；安装版 2.5.4 复测见 `docs/SMOKE_RESULTS.md` / `RELEASE_2.5.4.md`。

### E384 Ctrl+X 剪切接入 E378 剪贴板协议（ADR-0030；已折入 2.5.4）

- **问题**：`target-selection.js` 只有 `copy` 监听；Ctrl+X 走浏览器原生 cut，只写纯文本（选择 pill 时含前导换行），丢弃 E378 的 HTML metadata / 自定义 MIME。粘贴读不到 Tag payload，于是只粘贴出换行与 Tag 键值，原 Tag 不再出现。
- **改动**：新增 `cut` 监听，与 copy 共用 `copySelection` + `buildPayload`，写 `text/plain` / `text/html` / `application/x-serapi-fragment`。仅译文可编辑选区 `preventDefault` 后用 `execCommand("delete")` 走原生 input 事务；只读原文、跨列 mixed、锁定段按复制处理不删除（混合只写纯文本并提示未删除）；`execCommand` 失败时保留 payload 并提示已按复制处理。复制、粘贴绑定与跳过规则不变。`docs/design/UI_TAG_SPEC.md` §4.6 已同步。
- **守卫**：`tests/test_clipboard_e378.js`（真实 `target-selection` DOM 事件行为：`cut` 三格式 MIME、mixed 提示、`execCommand("delete")` 与失败回退）、`tests/test_confirm_badge_e383.js`（状态/待核验行为）、SMOKE E384 覆盖单 pill、pill-only 行与多行剪切粘贴。
- **真机**：真实 memoQ dev row9 实测单 target pill `Ctrl+X→Ctrl+V` 1→0→1 pill、1 行、34→24→34 字，无额外换行/仅键值；source-only/mixed 不删除。记录见 `docs/SMOKE_RESULTS.md`。

### E385 重开/切换文档首个窗口直接定位记忆段（2026-12-25）

- **问题**：关闭文档后再打开，记忆了上次选中的段，但先显示前 100 段，约 1 秒后才跳到记忆段；这 1 秒内用户操作会打乱顺序。E307 只在“冷启动时已有首屏 snapshot”的 boot 路径隐藏首窗口并预取目标块，`engine-sync` 的 `docChanged`（home 自动恢复 / 任务选择器 / 引擎内切文档）仍先按 `listRows` 首窗口 `applySnapshot` 并渲染，再 `restoreRememberedRow`。
- **根因修复（非遮罩）**：`segment-select.rememberedRowForDocument(doc)` 提供该文档记忆 `{no,key}`；`engine-sync.jumpToRememberedRows(doc)` 在首个 snapshot 前调用既有 `jumpToRows(no)`，让 bridge 原子返回以记忆段为中心的窗口（验证 payload 含目标行），并把该窗口作为首 snapshot；`loadEngineSnapshot` 冷启动同样走 `readInitialRowsForDocument()`。规范化后把 `snapshot.current` 设为记忆段（no+key 同时校验）；`applySnapshot` 的初始 current 即记忆段；`enableVirtualRows` 扩脚手架时按段号保留当前行；`restoreRememberedRow` 在首次列表/编辑器渲染之前完成，且对暂态首窗/缺失目标块先用 E307 同款 key 校验预取（失败回落既有 pending restore）。若 `jumpToRows` 不可用/失败（旧适配器、残留过滤等），回退 `listRows` 原首窗路径，不丢记忆。
- **不变量**：单写回/确认/状态语义未改；不自动激活 Engine 行；不新增 localStorage key、内容缓存、网络目的地或遥测；优先沿用既有 bridge API。
- **守卫**：`tests/test_segment_memory.js`（暂态 total 先预取记忆块再恢复，不等待 150ms 重试）、`tests/test_engine_generation_guards.js`（docChanged：`jumpToRows` 先于 listRows；首 snapshot 是目标窗口且 current=记忆段；restore 先于首次列表/编辑器渲染；jump 失败回退；boot 读取路径）、`tests/test_workspace_perf_guards.js`（虚拟切换保持旧窗口不回归）、`tests/test_virtual_block_generation.js`、`tests/test_auto_advance_focus.js`、`electron/tests/*`、SMOKE E385。
- **实测**：fixture 2500 段、记忆第 1040 段重开：`t≈90ms` 首屏 DOM 仍隐藏（workspace-booting/opacity 0、启动幕布未退；`first=1` 但不可见），`t≈143ms` 已 `active=1040`、首行 1029 起目标窗口，幕布到 `t≈1560ms` 才退；首次可见时活动段已是 1040。详见 `docs/SMOKE_RESULTS.md`。

### E386 确认后核验/状态刷新不重建编辑器 + 原文可拖选（2026-12-25）

- **问题**：安装版 2.5.4 确认后，核验和状态刷新会反复重建编辑器并重置译文光标（fixture 可稳定看到 2 次置换）；用户还反馈确认后有时无法在原文拖选，鼠标点击没反应，要多点几下消掉译文光标才行。
- **根因**：同文档 3 s `listRows` 轮询的 `rowsSignature` 含 status；确认/核验改状态后签名变化 → `applySnapshot` → `renderEditor` → `loadSegmentDetail` 再 `renderEditor`（2 次）。末行确认定时器也主动 `renderEditor`；`row-changed` 被当成内容变更排 detail/全量刷新；自动前进挂的 5 s `focusout` 恢复器在用户 pointerdown 选原文时仍把焦点抢回译文。
- **改动**：`engine-sync.refreshWorkspaceFromEngineInner` 在非虚拟同文档轮询中先以 `liveRowsMatchListed` 比较 raw `listRows` 与 live rows（允许 listRows 的 240 字摘要对更长 detail 文本）；仅 status/rate 变化时由 `applyStatusOnlyRefresh` 原位投影到 live segment 对象（保留 statusAuthority、单调降级、legacy 无 fresh 状态语义），不 `applySnapshot`、不 `renderEditor`、不重读 detail；新确认当前段仍 `refreshHitsAfterAction` 刷新右栏 TM/TB。`engine-events` 不再让 `row-changed` 排 detail/全量刷新（仍 `scheduleStatusSync`）。`write-back` 确认受理时原位更新 `#targetState`，不再为了 pending 状态重绘旧行，并移除末行确认的 `renderEditor`。自动前进 focus recovery 新增 pointerdown 判定：用户主动移焦（如拖选原文）时不让位；仅无 pointerdown 的迟到重绘丢焦才恢复。`editor-render` 在 contenteditable 根持焦时用 collapse selection 的 anchor 恢复 caret。`status-sync` 扫描/detail 状态原位投影统一 `normalizeStatus`，修复 raw `partiallyEdited` 丢 badge class/颜色（真实 bridge `row_status.fromMeta` 已规范化；fixture 假 API 暴露了该硬化缺口）。
- **不变量**：不改写回/确认/核验协议或 P0 状态语义；不新增存储、网络目的地或遥测；真实文本变化、文档切换、`force` 刷新、虚拟列表路径仍走原全量流程；高亮（CSS Custom Highlight/overlay）代码不改，避免重建后不再被强制重绘；右栏 TM/TB 仍独立刷新。
- **守卫**：`tests/test_engine_generation_guards.js`（`periodicStatusOnlyRefreshKeepsLiveEditor`：status-only 轮询不 `apply`/不 `renderEditor`/不 detail、保留 live segment 对象、status 更新、当前段 hits 刷新、下一轮签名短路、真实文本变化仍全量）；`tests/test_write_flow_guards.js`（`confirmedLastRowDoesNotRebuildTheEditor`）；`tests/test_engine_events.js`（row-changed 不排 detail/全量但 status sync 仍在）；`tests/test_segment_memory.js`（pointerdown 移焦不抢回、repaint-only 丢焦仍恢复）；`tests/test_editor_render_guard.js`（contenteditable root 持焦时恢复 caret、无编辑区焦点不抢）；`tests/test_status_authority.js`、`tests/test_stable_redraw.js`、`electron/tests/*`、SMOKE E386。
- **实测（隔离 dev fixture，无真实 memoQ/登录会话）**：修复前单段确认后 43 ms 与约 3.8 s 各发生 DOM 置换（约 3.8 s 那次是 2 次 renderEditor），光标丢失；修复后单段 0 次、光标 offset 3 稳定。多段仅自动前进换新行时的首轮渲染（约 8–25 ms，2 次），约 3.8 s 的核验/状态轮询与模拟 `row-changed` 之后 0 次重建；无外部交互时放置的光标（offset 2）保持，输入后 caret 3 保持（fixture 窗口的人工点击/移焦不计入重置）。原文拖选：修复前前三次拖选选区为空、activeElement 在 targetEditor，5 s 恢复器移除后才选中；修复后第一次即选中 `Source two.`。详见 `docs/SMOKE_RESULTS.md` E386 节。
- **真机/安装版**：待真实 memoQ/安装版复测；本次未触碰安装版进程或真实登录会话。v2.5.4 仍为 latest；E386 仅进入待发版。

### E387 完整词典浮窗搜索栏（默认带入选区，Enter 搜索）（2026-12-25）

- **需求**：完整词典浮窗增加搜索栏；在已导入词典中按 Enter 搜索，结果复用现有 `dictionary.query` + 分组/空态/错误渲染。搜索框默认内置用户选区文本——即使词典未命中，选中 ABC 打开后 input 仍应为 ABC，便于用户只改动词变形后再搜。
- **实现**：`index.html` 在 `#dictEntries` 前加入 `#dictSearchForm`/`#dictSearchInput`/`#dictSearchSubmit`；`dictionary-view.js`（owner workspace-dictionary）新增当前/最近编辑区选区记录、`setSearchValue`、`focusSearchInput`、`submitSearch`。`openFromCard` 的默认词优先级：当前窗口选区 → `selectionchange` 记住的最近 `#codePane` 内非折叠选区 → 卡片 `#dictTerm` → `currentLookupWord()`；点击导致选区收起的竞态由最近选区覆盖。`openForWord` 同步搜索框并继续调用既有 sidecar `dictionary.query` 与 `resetForLoading`/`renderResult`/`renderEmpty`/`renderError`；Enter（keydown）与表单提交都走 `submitSearch`，空输入只 toast 提示；IME 组合中 Enter 不查询；打开时输入框聚焦、caret 置末尾；从搜索框/候选/重试再次搜索时保持当前焦点便于连续改词；Tab focus trap 纳入 input。`styles.css` 在 dictionary-view 模块段新增搜索栏样式（仅现有 token，无写死字体/颜色）；重新生成 `docs/FONT_AUDIT.md`。
- **不改/边界**：不改 sidecar 查询协议、结果解析/分组/来源/高亮、账号/网络/存储；不新增 deps 或跨模块 API；不新增持久化或遥测。仅 A 类 owner 文件 + index/CSS + 测试/文档。
- **守卫**：`tests/test_dictionary_view.js` 新增行为 harness：选区 ABC 后点击已收选区且卡片仍是 OLD、词典无命中 → input=ABC、查询 `dictionary.query{word:'ABC'}`、空态渲染 ABC、输入框聚焦且 caret 在末尾；改为 `食べる` 按 Enter → 查询 `食べる`、复用分组渲染命中、焦点仍在输入框；IME Enter 不查询；空 Enter 只提示；表单提交同链路；无选区回退卡片词；`openForWord`（candidate/retry）同步 input。`tests/test_dictionary_view.py` 增补 `dictSearchForm`/`dictSearchInput` 目标 token。`electron/tests/*`、`SMOKE E387`。
- **实测（隔离 dev fixture）**：选中原文 `攻撃力`（当时 `#dictTerm` 仍为 `—`）、收起选区后调用既有 `#openDict` 处理器：浮窗打开，输入框值 `攻撃力`、activeElement=`dictSearchInput`、caret 末尾 3，标题 `攻撃力`，空态显示「未找到「攻撃力」的词条」且候选含 `攻撃力`（临时 profile 无已安装词典，命中为空）；把输入改为 `食べる` 按 Enter：标题/结果更新为 `食べる`，输入框 `食べる`，activeElement 仍为 `dictSearchInput`；`#dictOverlay` 搜索栏布局截图正常（1600×1000）。fixture 的隔离 sidecar 未读到临时 `show_dict_card:true`（config.get 回 false），因此以已绑定的事件处理器程序化触发隐藏的 `#openDict`（用户真实开启词典卡片时该按钮可见）；未使用真实登录会话，未修改安装版。
- **边界**：真实 memoQ/安装版与真实已导入 Tomoshi 词典命中展示待验证；本轮 fixture 无词典数据，验证的是预填/无命中/二次搜索/布局，命中渲染由行为测试的合成 sidecar 响应覆盖。v2.5.4 仍 latest；E387 进入待发版。

### E388 Ctrl+Q quick-add 空响应体诊断（2026-12-25）

- **问题**：`bridge/terms_api.js` 的 `termQuickAddNew` 在 HTTP 错误时先用 `responseFailure()` 生成错误文本；它在空 body 时也会返回非空标签 `术语快速添加 HTTP 500`。因此紧随其后的 `if (!err)` 分支永远不执行：空 500 永远显示泛化标签，空 409 也不会归一为「术语已存在」，与 Ctrl+E `entries/create` 的「空响应体」诊断不一致。
- **修复（A，owner bridge/terms_api）**：仅在 `termQuickAddNew` 错误分支内，对 HTTP 失败且没有显式服务端消息（`ErrorDetails` / `ErrorMessage` / `Value.ErrorMessage`）的响应重建稳定错误文本：空 409 → `术语已存在`；其余 → `HTTP <status>`，trim 后 body 为空时追加 ` · 空响应体`。有显式服务端消息时保留原文（duplicate 关键词仍归一到「术语已存在」）；HTTP 200 的 `SessionExpired`/`Success:false`/`Value.Result` 业务错误继续由 `responseFailure` 原样给出。日志格式不变：`[serapi:term-add] terms/quick-add HTTP <status> url=<去 query>`，仍不记录 raw body。
- **不改/边界**：不改 API/协议/网络目的地、不改 `terms_add.js`、不改成功路径或术语模型；`bridge/bundle.js` 为构建产物（gitignored），由 `npm --prefix electron run build:bridge` 重新生成，不纳入提交。
- **守卫**：`tests/test_term_add_diagnostics.js` 行为测试驱动真实 bridge + 假 fetch：空 500 → `HTTP 500 · 空响应体`；服务端 `ErrorMessage` 原样保留；空 409 → `术语已存在`；非空 HTML 502 → `HTTP 502`（不带空响应体后缀）；HTTP 200 + `Success:false` 业务错误仍保留服务端消息；日志含 `[serapi:term-add]`/endpoint/status 且剥离 query string。修复前该测试在空 500 断言失败（实际 `术语快速添加 HTTP 500`），修复后通过。
- **真机/状态（2026-12-25）**：隔离 dev（`527dd36`）加载真实 memoQ 上的合成 `serapi_smoke_2500_zh-ja_tags.xlsx` 测试文档（2500 段），真实 `/terms/quick-add` 调用 5 次均为 `term-quick-result`/主术语库，成功路径未回归。真实页面 `window.fetch` 层仅对 `/terms/quick-add` 响应注错 5/5：空 500 → `HTTP 500 · 空响应体`、空 409 → `术语已存在`、显式 `ErrorMessage` 原样、非空 HTML 502 → `HTTP 502`、200 成功 toast 正常；错误日志均为 `[serapi:term-add] terms/quick-add HTTP <status>` 且去除合成 query/不含术语正文。**空 500/空 409 为页面响应注错，非 memoQ 服务器自然返回的空 envelope；真实服务器自然空响应/真实 409 仍待故障窗口复现（SMOKE E252）。** 真实用户项目/文档与安装版窗口未触碰（安装版 7 个 Serapi 保持运行）；测试副作用仅为合成测试项目主术语库新增 5 条 `E388-*` 合成术语。v2.5.4 仍 latest；E388 进入待发版。详见 `docs/SMOKE_RESULTS.md` E388 节。

### E389 sidecar normalize 快照误清空命中面板（2026-12-25）

- **问题（守卫迁移 batch 8 发现）**：`electron/sidecar.py::_workspace_normalize` 的快照固定带 `"hits": []`；`app.js applySnapshot` 只要 `Array.isArray(snapshot.hits)` 就覆盖可见命中列表。因此真实同文档全量快照刷新（内容变化、任何未走 status-only 快路径的刷新）都会把当前命中面板清空，绕过 E282 的“快照缺 hits 才保留”设计；状态-only 快速路径不受影响。此前`tests/test_e282_hits_pane.py` 等行为测试使用“snapshot 无 hits 字段”的合成形状，未覆盖真实 sidecar envelope。
- **修复（A，owner electron/sidecar.py 快照形状）**：`_workspace_normalize` 快照省略 `hits` 字段（不再伪造空数组）；同文档 `applySnapshot` 因而保留现有 hits；`docChanged` 路径保持原有显式清理（engine-sync 在替换前清 hits/cache、重置 loading/error/token，再 `applySnapshot`）。
- **不改/边界**：不改 `applySnapshot` 的保留/显式 hits 契约、不改真实写入/确认/状态语义、不改 `normalize_hits` 端点/缓存、不改网络/隐私/存储；仅移除 normalize 快照中多余的 `hits: []` 字段。
- **守卫**：`tests/test_e282_hits_pane.py` 驱动真实 `sidecar._workspace_normalize` 处理合成行，断言结果无 `hits` 字段且 E282 设计契约仍由 `tests/test_filter_runtime.js`（缺 hits 保留、显式 hits 替换、docChanged/窗口滑动重载）与 `tests/test_engine_generation_guards.js` 覆盖。离线全量 183/183、Electron 12/12、check_arch PASS。
- **真机/状态**：仅离线合成行验证；真实 memoQ/安装版同文档全量快照刷新待真机复测（SMOKE E282）。v2.5.4 仍 latest；E389 进入待发版。

### E390 旧版 HKCU CookieSnapshot 注册表清理键名（2026-12-25）

- **问题（守卫迁移 batch 9 发现）**：`electron/main.js::removeCookieSnapshots` 里 `const key = 'HKCU\Software\Serapi';` 是单反斜杠 JS 字面量；字符串中的 `\S` 被转义为 `S`，实际传给 `execFile('reg', ...)` 的键变成 `HKCUSoftwareSerapi`。因此升级/退出时对旧版 `HKCU\Software\Serapi\CookieSnapshot` 的 best-effort 清理静默失败（回调忽略错误），旧注册表快照可能残留。文件快照清理、profile 迁移与登录 cookie 主路径不受影响。
- **修复（A，owner `electron/main.js`）**：把键名改为 `'HKCU\\Software\\Serapi'`（运行时 `HKCU\Software\Serapi`）；清理调用形状（`delete`、`/v CookieSnapshot /f`、`windowsHide: true`、win32-only、best-effort 不阻塞）保持不变。
- **不改/边界**：不改 cookie 存储/恢复/登录逻辑，不改文件快照候选与 profile 自愈，不改网络/隐私/存储；只修正传给 `reg` 的键名参数。
- **守卫**：`electron/tests/host-contract.js` 在假 `reg`/fs/child_process 下执行真实 `removeCookieSnapshots`，断言实参精确为 `HKCU\Software\Serapi` 且仍带 `/v CookieSnapshot /f`、`windowsHide`、仅 Windows 调用。修复前红（`actual: 'HKCUSoftwareSerapi'`）/修复后绿；全量 183/183、Electron 12/12、check_arch PASS。`docs/SMOKE.md` E390 记录真机步骤。
- **真机/状态**：仅离线假 `reg` 行为验证，未写真实注册表；真实 Windows 安装版旧键清理待真机按 SMOKE E390 复测。v2.5.4 仍 latest；E390 进入待发版。

### E391 TM 命中详情“更新”历史（2026-12-25）

- **问题（守卫迁移复核发现）**：Engine TM 命中样例带 `creator/created/modifier/lastModified`；`bridge/hits.js` 的 TM 映射只写 `user/time`，丢弃 `modifier/lastModified`；`electron/sidecar.py` 的 TM 分支只读显式 `modifiedBy/modifiedTime`，没有 `modifier/lastModified` 回退。结果 TM 详情只显示“创建”行，更新者/更新时间永远为空，和 TB 的“更新 + 创建”不一致。影响仅限 TM 详情历史元数据；不影响 TM 正文、匹配率、Tag 映射、插入/写回或缓存。
- **修复（B，owner `bridge/hits.js` + `electron/sidecar.py` 字段映射；两模块但只增加响应字段，不新增依赖/不改变消费者 API 形态）**：bridge TM push 增加 `modifiedBy: String(h.modifier || '')`、`modifiedTime: String(h.lastModified || '').slice(0, 19)`（与 TB 的 19 位截断一致）；sidecar TM 分支改为 `modifiedBy || modifier`、`modifiedTime || lastModified`（显式 `modified*` 优先，与 TB 对齐）。不改 hit 正文/Tag/插入/缓存/网络/存储。
- **守卫**：`tests/test_new_editor_hits.js` 的 TM push 断言 `modifiedBy='user-a-updated'`、`modifiedTime='2026-01-04T10:00:00'`（并保留 user/time 断言）；`tests/test_sidecar_hit_tokens.py` 增加 TM 旧键归一化与显式优先两组断言；`tests/test_hits_detail.js` 已覆盖真实 `renderHitDetail` 的 TM/TB 更新+创建历史渲染。修复前红（bridge `actual: undefined`，sidecar `modifiedBy: ''`）/修复后绿；全量 183/183、Electron 12/12、check_arch PASS。
- **待真机**：真实 memoQ TM 响应是否稳定提供 `modifier/lastModified` 仍待隔离 dev 合成测试文档确认（见 SMOKE E391）；本轮只做离线合成响应验证，未登录/未触碰安装版。v2.5.4 仍 latest；E391 进入待发版。

### E392 实时 QA 0ms 触发 + 不产生高亮抖动（2026-12-25）

- **问题**：`scheduleLiveQaLint(seg, delay)` 末尾用 `Math.max(0, Number(delay) || 320)`，调用方传 `0`（缓存 hits 显示后、hits 响应后、detail 就绪/缓存重入、QA 选项切换）也实际变成 320ms 去抖，QA 面板与问题计数最多少更新约 320ms。直接把 `0` 改成立即执行又会让被 320ms 合并掉的两类触发拆成两次 lint：缓存命中（旧 TB terms）→150ms 后台重验证（fresh terms）；首次 detail（provisional 正文）→hits 返回。虽然 QA rail 不写 `CSS.highlights`/编辑器 DOM（不会造成术语/标点高亮抖动），但 QA 列表可能先显示旧结果再刷新。
- **实现（A，owner `qa-intelligence` / `qa-view`，`app.js` 仅 deps 接线与既有 hits 路径调用）**：`qa-intelligence` 的 0ms 真正在下一 macrotask 执行（缺省/非法 delay 仍 320ms，负值夹 0）；`delay===0` 时若 `isHitsPending(seg)`（hits 请求在飞/待重验证）或当前段 detail 未 loaded 且未 unavailable，则跳过本次，由 hits 成功/失败或 detail 就绪路径再次调度；`app.js` 对 `qaIntelligence` 增加一行 `isHitsPending` dep，缓存命中快速路径不再立即 lint（等 150ms 后台重验证成功/失败后再调度），成功/失败分支在调度前清对应 `hitsLoadingKey`；`qa-view.render()` 用当前 segment/key + activeRuleCount + 可见 issue 字段签名短路，相同结果不重写右栏 DOM。输入/切段（320ms）与 `qa.config` 读取、lint 请求形状、编辑器/术语/标点高亮通道均不变。
- **不改/边界**：不改 `lint()`/QA 规则/术语高亮/标点/选区高亮/`CSS.highlights` 写入；不新增网络/存储/遥测；不改变 `renderQA` 的 issue 数据结构；只去掉无意义重绘和旧结果闪烁窗口。
- **守卫**：`tests/test_qa_view.js`（0ms 定时器为 0ms、hits/detail 未就绪跳过、ready 后一次 lint、相同 QA 结果不重写右栏、QA render 零 `CSS.highlights` 变更）；`tests/test_filter_runtime.js`（真实 app：缓存选择 0ms 不 lint 旧缓存 TB terms →后台重验证后仅一次 fresh lint；detail 未就绪跳过→detail-ready 一次 fresh lint）。临时变异：0ms 改回 320、签名短路关闭、hits 网关关闭、detail 网关关闭、缓存路径提前 lint 均按预期红并 byte-exact 还原。
- **验证/待真机**：全量 183/183、Electron 12/12、check_arch PASS；隔离 dev（`D:\SerapiDev\launch-isolated-dev.ps1 -Fixture`，无真实登录）启动/CDP 9224 通过、写入只落 gitignored runtime session（安装版 profile / `~/.serapi` 最近写入 0）。真实 memoQ 长文档/连续输入手感与视觉待按 SMOKE E392 复测；v2.5.4 仍 latest，E392 进入待发版。

### E393 段列表滚动条 0% 玻璃可见性（2026-12-25）

- **问题**：段列表 `#segList` 原滚动条 7px、thumb `--line` 75%、轨道全透明、hover 才到 `--line`，并同时写了标准 `scrollbar-width/scrollbar-color` 与 `::-webkit-scrollbar`；面板玻璃透明度 0% 时 `--line`/面板几乎消失，thumb 融进壁纸，hover/拖动也不明显。`.seg-list` 基础规则里的 `scrollbar-width: thin` 还会让 Chromium 走标准滚动条（原生箭头），自定义 thumb/track 不生效。
- **实现（A，仅段列表样式）**：`.seg-list` 移除 `scrollbar-width`；`#segList` 使用 `::-webkit-scrollbar` 自定义：11px 命中区、`scrollbar-gutter: stable`；轨道 7px 胶囊（`color-mix(in srgb, var(--panel) 44%, transparent)`），thumb 5px（`var(--ink)` 40% → 列表 hover 58% → thumb hover/active 72%，`min-height: 36px`，透明 border + `background-clip: content-box`）。颜色在使用处直接 `color-mix` 主题 token，随 paper/mist/graphite/dark 主题解析，不依赖 `--panel-alpha`/`--line`（不新增会影响其它滚动条）。
- **守卫/验证**：`tests/test_segment_list_perf.js` 新增结构/稳定视觉 token 断言（主题派生 track/thumb 不使用 `--line`、宽命中区 + content-box 细 thumb、最小长度、hover/active 分级、`scrollbar-gutter: stable`、不得恢复标准 `scrollbar-color/width`）；隔离 dev fixture 注入 27 行合成列表 + 合成渐变壁纸 + 面板 alpha 0，CDP 计算 track `rgba(34,41,39,.44)` / thumb `rgba(232,237,233,.40)`，裁剪截图可见胶囊轨道与浅色 thumb、无原生箭头。真实用户壁纸/安装版目检待按 SMOKE E393 复测。

### E394 插入 TM 后段列表相似度不更新（2026-12-25）

- **问题（用户反馈；截图文档 3618 段）**：memoQ 中插入 TM 后行相似度会变化，但 Serapi 长文档段列表不跟随。定位到四处：① 长文档走虚拟列表，周期 `listRows` 补丁只同步 status/文本/locked/maxLen，**未复制 rate/tmRate**；② `bridge/rows_api.js` 单行刷新 payload 读 `entry.rate`（rows_store 字段是 `tmRate`），且只按 src/tgt/status 判断内容事件，rate-only 变化被丢；③ `applyRemoteSegment` 在文本/状态未变时提前 return，rate-only 更新无法应用；④ 插入 TM 只改本地模型不写 Engine，未保存前 Engine `meta.matchRate` 仍是旧值（原生 memoQ 会本地即时更新）。
- **修复（A/B，owner `engine-sync.js` + `hit-insert.js` + `bridge/rows_api.js`；`app.js` 仅一行 delegate + deps 接线）**：虚拟补丁读取原始 `row.tmRate`（兼容 `rate`）并纳入 `before` 比较，rate-only 变化只 `patchSegmentListRow` 不重建编辑器/不 reload detail；`rows_api.refresh` payload 发 `tmRate`（兼容 `rate`）且 rate-only 也发 `row-content-updated`/`rows-updated`；`applyRemoteSegment` 增加 `rateChanged` 支持；`hit-insert` 在 TM 成功插入（片段/整句/caret）后调用 `onHitInserted(seg,h)` → `engineSync.noteHitInserted` 解析 `h.rate` 乐观设置 `seg.rate` 并 patch；TB/失败/非法 rate/相同 rate 不动作。保存后 PUT 响应 `meta.matchRate` / 后续 `listRows` 的 Engine 值仍为权威（虚拟补丁与 `applyStatusOnlyRefresh` 会覆盖乐观值）。
- **不改/边界**：不改写回语义/状态机/文本模型/搜索/筛选；只更新段 `rate` 与列表行；不覆盖 dirty/本地写回行的远端文本；不改 `hits` 缓存。
- **守卫**：`tests/test_engine_generation_guards.js`（真实 engine-sync：虚拟 listRows rate-only 只 patch 该行、编辑器/detail 0 次；远程 rate-only；`noteHitInserted` TM 乐观更新/TB/非法/幂等）、`tests/test_row_refresh.js`（真实 rows_api.refresh：`tmRate` 转发、rate-only content event）、`tests/test_hit_insert.js`（TM 成功插入通知 similarity owner，TB/失败不通知）；app wiring/module wiring PASS。临时变异红验证另行记录。
- **验证/待真机**：离线全量 183/183、Electron 12/12、check_arch PASS。隔离 dev 尝试用备份登录 cookie 启动真实模式时只到 memoQ 登录页（会话副本未认证），因此未做真实 memoQ 插入验证；真实 memoQ 合成测试文档 / 安装版手感待按 SMOKE E394 复测。v2.5.4 仍 latest，E394 进入待发版。

### E395 壁纸清晰度 / 清晰模式 / 快速预设（2026-12-25）

- **问题/目标（用户反馈）**：壁纸显示不够高清。默认柔光参数（强度 24% / 模糊 12px / 暗化 18% / 面板 86% / 编辑器 96%）叠加面板与编辑器阅读遮罩，让高分辨率壁纸在界面内主要呈现为模糊底色；也缺少在「清晰壁纸」与原「柔和毛玻璃」风格间一键切换的手段。
- **实现（B，owner `window-background.js` + `settings-actions.js` + `index.html/styles.css`；不改 `app.js`/模块图/存储格式）**：背景配置新增布尔 `clearMode`（默认 false、`normalizeWindowBgConfig` 保留、原 `serapi:windowBackgroundConfig` 持久化）；状态文案与 `#bgClearMode` 勾选同步；`applyWindowBackgroundConfig` 仅在存在背景图时加/移除 body `bg-clear`；`refreshGlassScrim` 在 clearMode 下将面板/编辑器阅读遮罩 alpha 乘 `0.45`（仍严格非零），不修改不透明度、主题与低透明度策略。`settings-actions` 增加「清晰壁纸」/「柔和毛玻璃」按钮与清晰模式 change handler：以当前控件配置为底，保留 `fit`/`edgeOnly`；清晰预设写入 `{intensity:72, blur:0, dim:6, panelOpacity:70, editorOpacity:90, clearMode:true}`，柔和预设写入默认 `{24,12,18,86,96,clearMode:false}`，均持久化并 toast。设置背景区新增「快速预设」行（`#bgPresetClear`、`#bgPresetSoft`、`#bgClearMode`）；`.workspace-backdrop` 改用 `saturate(var(--window-bg-saturate,.9))`，`body.bg-clear` 设 `--window-bg-saturate:1` 并取消 `.workspace-backdrop` 的 `transform:scale(1.02)`（减少重采样），配合预设 `blur:0` 保持原始像素清晰。
- **数据流向/边界**：不改图片读取、8MB 上限、Blob 显示或保存路径（仍 localStorage + `serapiHost.saveBackground` 写入 `background-image`/`background-meta.json`）；不重编码/裁剪/上传，无新网络目的地、遥测或日志；不读写项目正文/注释/URL/GUID；不触碰安装版或真实用户数据。
- **守卫**：`tests/test_window_background.js`（默认 `clearMode:false`、从 `#bgClearMode` 读入、持久化、仅在有图时加 `bg-clear`、清晰模式降低但保持正阅读遮罩、关闭恢复、保留面板/编辑器 alpha；CSS 饱和 token / 取消放大 / HTML 控件结构）；`tests/test_settings_actions.js`（清晰与柔和预设的完整参数、持久化、保留 fit/edgeOnly、toast、clear 勾选变更转发）。临时变异 4 个均红并 byte-exact 还原（bg-clear class 开关、遮罩折扣、预设面板值、CSS 取消放大）。离线全量 183/183、Electron 12/12、check_arch PASS。
- **验证/待真机**：隔离 dev（`D:\SerapiDev\launch-isolated-dev.ps1 -Fixture`，无真实登录）用 Pillow 生成的 2400×1500 合成暮色/明亮壁纸（非真实用户壁纸），在 graphite/dark 与 paper/light 两主题下做 1600×1000 截图核对：清晰预设下壁纸 0px 模糊、满饱和、无 1.02 放大，正文/列表/编辑器仍可读；柔和预设恢复默认参数与柔和遮罩；单独勾选/取消清晰模式时 `bg-clear`、遮罩值与状态文案正确。临时替换的隔离 dev 背景数据已 byte 还原备份；安装版未运行/未触碰。本隔离 dev 的 Electron 写 `D:\SerapiDev\data` 受限，host `saveBackground` 未落盘，因此跨重启持久化、真实用户壁纸与安装版目检待按 SMOKE E395 复测；v2.5.4 仍 latest，E395 进入待发版。

### E396 个人词典状态 pill / 编辑与优先设置（2026-12-25）

- **问题（用户反馈 + 附件）**：① 保存时选「已验证」，完整词典的个人库词条仍显示「验证中」；② 状态被拼进释义文本（`[验证中]`）而非独立标识；③ 个人库命中词条没有编辑/改状态入口；④ 无法配置个人库是否优先显示。根因：Electron 工作区的个人词库实际是 `localStorage["serapi:personal"]`（sidecar 写入在实机上也受 ACL 限制），完整词典却只读 sidecar 的 `personal.json`；`dictionary.add` 硬编码 `验证中`；捕获编辑/导入/删除只写 localStorage，sidecar 不更新；`format_personal`/StarDict 把状态拼进释义；个人资产面板删除分支还引用了未定义的 `PERSONAL_KEY`；查询顺序固定为个人库优先。
- **实现（B，owner `dictionary-view.js` + `assets-core.js` + `asset-capture.js` + `assets-panel.js` + `serapi_shared/assets.py` + `electron/sidecar.py` + `ui-config/settings-*`；`app.js` 只做闭包 deps 接线，未增业务函数）**：
  - `dictionary-view` 以工作区个人库为权威：按 `word + sidecar candidates` 匹配本地词条，过滤并重建 sidecar 的个人库命中组（结构化 `items`）；按 `dict_personal_first`（默认开）个人库前置/后置；右栏卡片同样遵守（关闭时不再短路到本地个人词条）；sidecar 缺失/失败时本地个人词条仍可显示。本地词条以 `verified/pending/deprecated` 独立 `dictv-status-pill` 渲染，释义只保留义项/备注；新增「编辑」按钮（`data-dict-edit`）通过注入的 `openAssetCapture` 复用词条浮窗。
  - `asset-capture` 保存后刷新打开中的完整词典（`refreshAfterPersonalChange`）并调用 `syncHost` 镜像；编辑旧 sidecar-only 词条时，若本地 `update` 未命中则走同一 `save` 链路落成本地可编辑词条。`#assetCaptureOverlay` 层叠高于完整词典，编辑浮窗打开时完整词典忽略 Esc/Tab。`assets-panel` 状态显示同样改为 pill，删除改走 `assets-core.remove`，导入/删除后镜像。
  - `assets-core` 新增一次性 `ensureLegacyMerged(host)`（标记 `serapi:personal:legacyMerged`）：导出旧 `personal.json` 合并进工作区库（本地字段/状态优先，旧独有词条与译法保留，翻译并集），再 `syncHost` 全量 `dictionary.personal.replace`；失败不置标记可重试；sidecar 写入失败不阻塞本地编辑。
  - `PersonalLibrary` 新增结构化 `export_entries()/replace_entries()`（保存失败回滚内存），`dictionary.add` 转发并校验 `status`/`tags`/`example`/`source`；定义文本（`format_personal`）与 StarDict 编译不再写入状态；sidecar 新增 `dictionary.personal.export` / `dictionary.personal.replace`。
  - 设置 `dict_personal_first`（默认 true）：`app.js` 初始配置、`ui-config` 归一化、sidecar 默认/归一化/`config.update`/`_public_config`、`#dictPersonalFirst` 复选框与 `settings-actions` 保存；右栏词典卡片副标题按当前顺序显示「个人库优先 / 词典优先」。
- **数据流向/边界**：个人词库仍只在本机（`localStorage["serapi:personal"]` + 一次性合并标记；`~/.serapi/assets/personal.json` 与 StarDict 为兼容镜像）；无新增网络/遥测/日志，不读取项目正文/账号/URL/GUID；镜像失败只影响 sidecar/StarDict 兼容副本，不影响完整词典、右栏或面板；回滚 = revert 单 commit；不改写回/确认/状态机/词典算法（deinflect 等）。
- **守卫**：`tests/test_dictionary_view.js`（保存状态 pill、状态不再混入释义、编辑按钮/回调、保存后刷新、个人库优先/后置、卡片顺序、无普通词典命中仍显示个人词条、sidecar 失败本地兜底）；`tests/test_assets_core.js`（迁移本地状态优先、旧独有词条保留、镜像 payload、标记短路、失败可重试）；`tests/test_asset_capture.js`（新建/编辑同步与词典刷新、旧词条回退新建）；`tests/test_assets_panel.js`（状态 pill、修复删除走 core、删除/导入镜像）；`tests/test_assets.py`（export/replace 往返、`dictionary.add` 状态、sidecar handler、定义/StarDict 不含状态）；`tests/test_hit_order_config.py`（`dict_personal_first` 持久化）；`tests/test_ui_config.js` / `test_settings_view.js` / `test_settings_actions.js`（设置默认/读写）；`test_dictionary_view.py`（pill/浮窗层叠/设置控件稳定 token）。临时 5 个变异均红并 byte-exact 还原（个人库顺序、状态 pill、编辑入口、迁移镜像、sidecar add 状态）。
- **验证/待真机**：全量 183/183、Electron 12/12、check_arch PASS。隔离 dev fixture 用合成本地词条 + 公有 Tomoshi 词典实测：完整词典分组为 `个人库` → `Tomoshi`，pill 为 `is-verified / 已验证`，无 `[验证中]` 文本，备注/例句独立显示；点编辑弹出复用浮窗（`z-index 82 > 80`、字段预填、标题「编辑个人词条」）；Esc 先关编辑浮窗且完整词典保持打开；设置页开关显示为勾选。**未在 dev 保存/迁移个人库**：本隔离 dev 的 sidecar 仍将 `dictionary.info.personal` 解析到真实 `~/.serapi/assets/personal.json`（启动器 `SERAPI_DATA_DIR` 只被 Electron main 使用），因此本轮不在 dev 做个人库写操作；真实个人库文件 hash 前后一致（`96dc9ae7…`）。真实安装版的个人库写入/ACL/迁移与完整词典编辑保存待按 SMOKE E396 复测；v2.5.4 仍 latest，E396 进入待发版。
