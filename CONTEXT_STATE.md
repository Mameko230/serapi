# Context State

> 换 agent / 压缩上下文时先读这里，再看 `ARCHITECTURE.md`、`AGENTS.md` 和 `docs/README.md`。
> 这是当前事实快照，不是路线图；逐次变更只查 `docs/UNRELEASED.md`、`docs/SMOKE.md` 和 `docs/adr/`，不在本文件堆历史流水账。

- 更新时间：2026-12-30
- 分支：`main`（以 `git branch --show-current` 与 `git log -1` 为准；v2.6.1 发布准备）
- 发布：`v2.6.1`（latest；2026-12-29，E463、E471；Release https://github.com/Mameko230/serapi/releases/tag/v2.6.1；资产 `Serapi-Setup-2.6.1.exe` **143,004,303 bytes**，SHA256 `8b2fc37c79a6bd44275d8d3a6ec955237f39ce55824258882a6b3eddcff588c6`，CI Run 52498412676）。本版为 2.6.0 的筛选体验补丁：筛选完成后完整显示全部命中行、滚动不再触发虚拟块加载、状态筛选后台补齐正文；2.6.0 及更早的 E397–E470 范围、真机证据与安装包记录见 `docs/archive/releases/`、`CHANGELOG.md` 与 `docs/release-evidence.json`。
- 文档入口：`docs/README.md`；模块开发先读 `docs/MODULE_GOVERNANCE.md` / `docs/MODULE_OWNERSHIP.md`。
- 待发版：暂无（2.6.1 的 E463、E471 已折入 `CHANGELOG.md`、`docs/release-evidence.json` 与 `docs/release/RELEASE_2.6.1.md`；详细记录保留在 `docs/UNRELEASED.md`）。

## 验证状态（2026-12-30，E474）

```text
python tests/run_all.py --full    222/222 passed（E397–E463、E464–E471、E472–E474 存量与新增行为守卫）
Electron contracts                17/17 passed（electron/package.json 的 npm test）
python scripts/check_arch.py      PASS（34 ADR；governance/arch limits/workspace graph/bridge/platform/packaging）
```

> 2026-12-30 E475：状态筛选栏在默认左栏宽度下新增 6px 横向滚动条，按钮不收缩；与文本筛选间距 8→16px；离线 CSS 守卫通过，dev 1600×1000/左栏 306px 深色玻璃主题目检通过；浅色/无背景与安装版待复测。2026-12-30 E474：离线全量 222/222、Electron 17/17、check_arch PASS（34 ADR）；修复 Ctrl+S/Ctrl+Enter 保存后全部草稿别名清理、过期恢复对话框失效，以及 Ctrl+Enter watchdog 在 confirmed 稳定或 reviewer2 终态走统一结算并恢复保存快照。dev 合成测试文档验证 Ctrl+S 清全部历史别名、保存后旧恢复选择不生效；受控消费 confirm ack 后，watchdog 只读得到 reviewer2，恢复保存正文并清 dirty/userEdited/草稿。该 dev 演练不等于真实网络回执丢失或安装版复测，安装版待真机。2026-12-30 E472/E473：离线全量 221/221、Electron 17/17、check_arch PASS（33 ADR）；E472 拒绝旧刷新保护与 E473 独立草稿筛选仅有离线行为/结构守卫（尚未 dev/真机复测）。2026-12-29 v2.6.1 发布准备：离线全量 221/221、Electron 17/17、check_arch PASS（33 ADR）；dev 合成测试文档已复测 E471（全文筛选 1980 命中完整 1980 行、滚动零虚拟加载；冷启动原生状态「编辑」2268 命中约 517ms 出行列表、后台约 6.2s 补齐正文）；其余以离线行为守卫与既有真机证据为准，完整 N1–N24 与安装版升级冒烟未重跑。既有待真机边界（完整 N1–N24、物理系统 IME、跨文档同 rowId、真实 SSO 续期、服务端主动 confirmed→edited、文档切换代次失效旧 ack、CAPTURE/CAPTURE_WRITE/REMOTE_DEBUG 打包态等）继续有效。
> 本轮 E376–E380 的 dev 合成 fixture 冒烟与离线门禁通过；真实 memoQ 长文档/安装版未逐项复跑（SMOKE_RESULTS 2026-12-24；P0 既有真机证据沿用）。
> E381（A+C，ADR-0028）与 E382（B，ADR-0029）的证据保留在 `docs/SMOKE_RESULTS.md` E381/E382 真机节（2.5.3 安装版）。
> E383（ADR-0030，修订 ADR-0028 §B）：离线通过；真实 memoQ 合成测试文档（隔离 dev + 2.5.4 打包版 win-unpacked）确认回执后立即单次只读核验，旧 9.115s → 1.31s/1.343s（约 7.0×/6.8×），徽标显示 `待核验` 后清；仍 1 次 PUT + 1 次确认、无第二次 PUT。E384：row9 单 target Tag `Ctrl+X→Ctrl+V` 恢复 1 pill/1 行/34 字、无额外换行；source-only/mixed 不删除。NSIS 静默安装本次未完成，未覆盖 `D:\软件\Serapi`；详见 `docs/SMOKE_RESULTS.md` 2026-12-24 E383/E384 节。
> E385–E396 真机：见 `docs/SMOKE_RESULTS.md`「2026-12-25 v2.5.5 打包版真机冒烟」；E392/E394/E386/E387/E391/E396 均通过；已知基线问题（工作区重载后手动深跳初始窗口外行停在加载）与未覆盖项见 `docs/archive/releases/RELEASE_2.5.5.md`。

## 当前架构事实

- workspace 模块职责与依赖顺序以 module graph 与 `docs/MODULE_GOVERNANCE.md` / `docs/MODULE_OWNERSHIP.md` 为准；以下事实块由 `scripts/sync_docs.py` 生成，不要手改。
<!-- BEGIN GENERATED:workspace-facts -->
- `electron/workspace/module-graph.json` 登记 **92** 个 scripts；`app.js` **4,217** 行（预算 **4,318**）；bridge **39/39** 个 ESM 源；高风险 owner **21** 个。
<!-- END GENERATED:workspace-facts -->
- 确认写回（E381/E383，ADR-0028/0030）：`writeSegment` 只走一次 rowId `PUT /rows/{rowId}`（不 dispatch Engine 活 ProseMirror）；挂载 view 只读，写后发 `row-view-stale`，main 下次显示 Engine 时只读 reload。bridge ack 仍要求连续两次 confirmed 整行读回（非确认态复位 streak）；coordinator 在 ack 后立即单次只读 `rowStatuses` 结算（低于先 250ms 重读一次，两次都低才 `onRegressed`；读空/异常 `verification-failed` 并清 pin），不自动重确认。确认受理即 `_confirmSettling` 显示「待核验」替代「草稿」，结算通过才清草稿；回退/失败/新编辑/新保存退回草稿；正文核验前后不变。
- 筛选状态保留（E459）：设置「筛选结果保留」默认开启（`filter_keep_on_status_change: true`，sidecar config 持久化）；开启时筛选期间本地/远端状态变化只更新行状态与译文投影，不增删命中集合、不触发状态重算，直到用户清除或修改筛选条件；关闭后立即重算当前筛选并恢复旧实现（状态不符合筛选即移出/新符合即加入）。守卫 `tests/test_filter_run.js`、`tests/test_filter_runtime.js`、`tests/test_ui_config.js`、`tests/test_settings_view.js`、`tests/test_settings_actions.js`、`tests/test_hit_order_config.py`、`electron/tests/workspace-contract.js`；`docs/SMOKE.md` E459。
- 筛选/虚拟骨架（E468）：`filter-run.applyDocumentFilterResult` / `clearAppliedFilter` 在渲染或切回全部前按权威 `documentRowTotal` 扩展虚拟骨架（不再仅在未开启虚拟时扩展）；`engine-sync` 在权威总数到达或文档刷新完成后异步校准骨架并仅重绘一次，避免切回「全部」时长文档全量重建卡死。守卫 `tests/test_filter_run.js`、`tests/test_engine_generation_guards.js`、`tests/test_filter_runtime.js`、`tests/test_segment_memory.js`；`docs/SMOKE.md` E468。
- bridge 跳行等待（E469）：`bridge/rows_runtime.js::newRowsApiJumpAndWait` 用显式非空有限数值判断 `windowStart/windowEnd`，合法接受 `windowStart=0`（目标 1–33 段）并优先处理本次 `st.error`；`bridge/rows_api.js::jump` 开始时清空旧 error。dev 复测 `jumpToRows(3)` 约 8.05s 超时→0.23s，`jumpToRows(1300)` 冷加载约 0.46s；守卫 `tests/test_rows_jump_wait.js`；`docs/SMOKE.md` E469。
- 文档切换与跳行静默（E470）：`engine-sync.beginDocumentSwitch` 在建立显式文档切换事务时清零 `engineRefreshQuietUntil`，避免深段跳行设置的 15 秒后台刷新静默窗口阻塞用户主动切换文档；跳行期间普通后台刷新仍保留静默保护。dev 深段互切实测修复前约 14.3–14.8 秒，修复后约 0.6–1.2 秒；守卫 `tests/test_engine_generation_guards.js::documentSwitchClearsJumpRefreshQuietWindow`；`docs/SMOKE.md` E470。
- 筛选完整列表（E471）：筛选激活期间 `segment-list` 不使用虚拟窗口，全部命中行一次性渲染；`engine-sync.scheduleVirtualScroll` 在筛选激活时直接返回，滚动不加载块；状态筛选原生命中后 `filter-run` 按块顺序后台补齐未加载命中行正文并原位 patch（保留本地编辑，清除/改筛选/切文档取消）；清除筛选恢复虚拟文档列表并 clamp 旧静态滚动位置。守卫 `tests/test_filter_full_list.js`、`tests/test_filter_runtime.js`、`tests/test_stable_redraw.js`；`docs/SMOKE.md` E471。
- 拒绝事务快照保护（E472）：`write-back.rejectCurrentSegment` 保存成功后捕获刚写入正文/runs/baseline/localWritten 权威快照；reject 等待期间无 `localEditSeq` 增长时，回执后恢复快照、清脏并保留写回权威、递增本地序号；真正新编辑按草稿保留。`engine-sync`/`segment-detail`/`editor-input` 在 `_rejecting` 期间不覆盖保存内容。守卫 `tests/test_reject_transaction.js::staleDirtyRefreshDuringRejectKeepsSavedSnapshot`；`docs/SMOKE.md` E472。
- 独立草稿筛选（E473）：筛选栏新增 `drafts` 本地分类（不走 memoQ 原生状态过滤）；`persistence-core.draftRowNumbers` 枚举当前文档 v3/v2 落盘草稿行，`filter-run` 合并内存 `_dirty/_userEdited` 与落盘草稿并排除 `_confirmSettling`，支持文本交集，状态变化后重算并移出已处理行；落盘未恢复行显示「待恢复」并保持服务端摘要。守卫 `tests/test_status_filter.js`、`tests/test_filter_run.js`、`tests/test_persistence_core.js`、`tests/test_filter_full_list.js`、`tests/test_full_document_ops.py`；`docs/SMOKE.md` E473。
- 保存后旧草稿与确认终态（E474，ADR-0034）：`persistence-core.removeDraftStorage` 清理当前文档当前行全部 v3/v2 别名（跨 srcLen/历史 URL，不影响其他行/文档）；`app.clearDraft` 接入该入口。草稿恢复对话框在打开时记录 `localSeq`，恢复/丢弃选择生效前校验段对象仍在、`_draftPending` 为同一项且 localSeq 未变；保存或新编辑后旧选择不生效。`confirm-coordinator` 的 pending watchdog 不再把刚保存仍为 true 的 `_userEdited/_dirty` 当成新编辑，改按 localSeq 判断；confirmed 稳定或 reviewer2 终态通过统一 `onSettled` 结算并清 status pin；确认保存快照随状态透传，`write-back.handleConfirmSettled` 在 localSeq 匹配时恢复刚写入正文/runs/baseline/写回权威、清 dirty/草稿并递增 localSeq，真实新编辑与回退/失败仍保留草稿且不自动重确认。守卫 `tests/test_draft_cleanup.js`、`tests/test_persistence_core.js`、`tests/test_quiet_notifications.js`、`tests/test_confirm_coordinator.js`、`tests/test_confirm_settlement.js`、`tests/test_write_flow_guards.js::confirmSettlementRestoresSavedSnapshotAndInvalidatesStaleRefresh`；`docs/SMOKE.md` E474。
- 段列表状态筛选栏（E475）：`.filters` 单行横向滚动，自身与按钮 `flex: 0 0 auto` 防止标签压缩；6px 透明轨道/`--muted` 滑块滚动条、隐藏箭头按钮；底部 6px padding + 4px margin 将按钮到文本搜索间距从 8px 拉开到 16px；`:focus-visible` 青绿内描边。守卫 `tests/test_full_document_ops.py`；dev 1600×1000、左栏 306px、`scrollWidth=327/clientWidth=304`、最大滚动 23px 目检；`docs/SMOKE.md` E475。
- 清除筛选落点（E460）：`filter-run.clearAppliedFilter` 不再恢复筛选前记录的 `filterOriginNo`，清除后保留取消筛选时当前选中的段（包括筛选后重新选中的命中段）并 reveal 到可见位置；在途整快照刷新仍按实时选择 key 保留（E458）。守卫 `tests/test_filter_run.js::clearKeepsSelectedFilteredRow`、`tests/test_filter_runtime.js` 清除与 E458 竞态段、`tests/test_engine_generation_guards.js::selectionChangedDuringSnapshotRefreshWins`；`docs/SMOKE.md` E460。
- 首次全文筛选（E461）：`filter-run.loadFullTextCorpus` 改为 `scanRows([chunk,start])` 分页 + 逐页 `workspace.normalize`（保留完整性/缓存/in-flight/代次取消）；`bridge/filter_workflow.startNew` 每次响应建一次 rowId→rowNo 索引，去除 O(hits×cachedRows) 遍历。冷启动总耗时仍受真实网络/整篇扫描成本约束（E105 历史约 2.8s），目标为消除整包处理卡顿并保留 UI 可交互。守卫 `tests/test_filter_run.js::fullTextCorpusLoadsInPages`、`tests/test_new_editor_filter.js`、`tests/test_filter_runtime.js`、`tests/test_bridge_bundle.js`；`docs/SMOKE.md` E461。
- 权威总段数（E464）：`engine-sync` 按 `/rows/meta` 的 `counts.all` 解析并缓存文档权威总段数（按文档 URL+代次，去重在途请求），`app.js` 仅一行委托；筛选总数未确认时先显示确认提示并等待，拿不到则 fail-closed；`scanRows(count,start,total)` 显式总数覆盖暂态 rowTotal（过滤全文语料与 inline assist 分页扫描均携带），防止刚打开文档立即筛选只覆盖前 100 段。守卫 `tests/test_filter_run.js`、`tests/test_rows_scan.js`、`tests/test_filter_runtime.js`、`tests/test_inline_assist_v3_memory.js`、`tests/test_app_wiring_only.py`；`docs/SMOKE.md` E464。
- 筛选分页并行（E465）：`filter-run.loadFullTextCorpus` 使用默认 3（上限 4）有界并发 worker 池并行请求/归一化分页，保留权威总数完整性校验、段号排序、缓存/in-flight 共享、代次取消；失败停止派发、清 in-flight、不发布部分缓存。仅改筛选读取，不动编辑器/inline assist/写回。守卫 `tests/test_filter_run.js::fullTextCorpusUsesBoundedConcurrency`/`fullTextCorpusFailureClearsInFlight`。
- GPU 合成（E382，ADR-0029）：Windows 不再无条件 `app.disableHardwareAcceleration()`，默认跟随 Electron/Chromium（GPU 可用即硬件加速；黑名单/远程会话/GPU 崩溃回退由 Chromium 负责）；仅显式 `SERAPI_DISABLE_HW_ACCEL=1` 或 `--disable-gpu` 走软件 WARP（纯函数 `electron/gpu-policy.js`）。不弹窗、不加设置项/状态提示、不采样 FPS、不改 OS/驱动/注册表设置；不改 E376 动效与视觉。2026-12-24 安装版 2.5.3 真机验证通过；真实重文档启动仍有少量长帧，待后续启动任务分片优化。
- 剪贴板（E378/E384）：编辑器复制/剪切按列裁剪（原文 `.source-text` / 译文 `.b-target-line`），排除行号、网格、目标计数、另一列与右侧字数；跨行保留普通 Tag 与换行 Tag 身份；混合跨列只复制纯文本并 toast。payload 为 v2 自包含（`application/x-serapi-fragment` + 带 metadata 的 `text/html` + `text/plain`），不依赖 30s 内存缓存/blur，不写盘/localStorage/网络。`cut` 仅可编辑译文选区 `preventDefault` + 写三格式 + `execCommand("delete")` 走原生 input；只读原文/mixed/锁定只复制不删除。粘贴（仅译文编辑器）按当前目的地原文用 `TagCore.sourceOccurrences`/`bindSourceTags` 校验：未匹配普通 Tag 跳过、无目的地模板的换行 Tag 退化为普通换行，N>0 toast `跳过 N 个当前原文没有的 Tag`；外部纯文本/HTML 不猜 Tag。粘贴后刷新右侧行列统计；守卫 `tests/test_clipboard_e378.js`、`tests/test_confirm_badge_e383.js`。
- 记忆段首窗（E385）：`rememberedRowForDocument(doc)` 读记忆 `{no,key}`；`engine-sync.jumpToRememberedRows` 在首个 snapshot 前用既有 `jumpToRows(no)` 取目标中心窗口（boot 走 `readInitialRowsForDocument`），规范化后 `snapshot.current`=记忆段（no+key 校验）；`enableVirtualRows` 扩脚手架按段号保留当前行；`restoreRememberedRow` 先于首次列表/编辑器渲染，暂态 total/缺块先 key 校验预取；jump 失败回退 listRows 首窗 + pending restore。不改写回/确认/存储 schema；fixture 2500 段 E2E 见 `docs/SMOKE_RESULTS.md`。
- 确认后刷新/光标（E386）：同文档非虚拟 3 s `listRows` 轮询先 `liveRowsMatchListed` 比对 raw/live 内容（允许 240 字摘要对更长 detail 文本）；仅 status/rate 变化由 `applyStatusOnlyRefresh` 原位投影 live segment 对象，不 `applySnapshot`/不 `renderEditor`/不重读 detail；新确认当前段仍 `refreshHitsAfterAction`（右栏 TM/TB 独立刷新）。`row-changed` 不排 detail/全量刷新；末行确认不重绘；自动前进 focus recovery 遇 pointerdown 让位；`renderEditor` 在 contenteditable 根持焦时按 selection anchor 恢复 caret；状态原位投影统一 `normalizeStatus`（raw `partiallyEdited` 不再丢 badge class/颜色）。真实文本变化/切文档/force/虚拟路径仍原全量逻辑；2026-12-25 2.5.5 真机通过（确认后自动前进新行、settle 后 2.6s 0 次编辑 DOM 变更、原文拖选 21 字）。
- Workspace chrome：右栏参考/QA tabs、三栏拖拽、无底栏；QA 统一问题清单并按规则卡片；TM 当前原文干净、TM 行统一差异、只看差异为明细列表；折叠详情默认最大高度 `clamp(260px, 38vh, 420px)`；账户/服务器连接页保留返回工作区，Esc 返回并收起引擎页，Ctrl+Shift+W 在连接页同样返回（E368）；Ctrl+K 搜索栏三列等宽严格窗口居中（E374）。
- 高亮渲染：`editor-render` 拥有编辑 DOM，`term-highlight` 拥有术语 CSS ranges，`punctuation-view` 拥有标点/引号/空格绘制与唯一合并 rAF 入口 `scheduleHighlightView`（`schedulePunctuationView` 为别名）；E380 修复 `_detailLoading` 清除后不 `renderEditor` 的失败/本地编辑路径不补发标点高亮（详见 `docs/design/PERFORMANCE.md` E380）。
- 文字对比度：标准 / 柔和 / 高对比（E374）；浅色柔和只把 `--source-ink` 提到标准译文 `--ink`，不改译文/标题，高对比与深色保持；旧 `strong` 配置兼容。
- 词典：不再随包内置常用词库（`dictionaries/ja-zh-thesaurus` 已删除，安装包/配置不再出现）；只保留 Tomoshi 全量日中词典作为可选组件（`installer-assets/tomoshi` → `%USERPROFILE%\.serapi\dictionaries\tomoshi`），全新安装页与更新弹层默认不勾选，旧版/静默更新不自动安装（E373 取代 E369 的随包常用词库部分与 E371 的自动补装）；E370 更新浮层/原生对话框可选复选框保留，E371 的 Windows dist 先重建 sidecar 保留。个人库旧 `.memodesk` 路径迁移后在 `dictionary.info`/config 中回报 `.serapi` 实际路径；用户 StarDict 仍放用户词典目录。完整词典弹层由 `dictionary-view.js` 承接（E372）：全部来源/同来源多词条、加载/空/错、逐条展开；来源不用编号/专属颜色，材质跟随主题/背景/面板透明度；侧车不再截断 `entries`/`hits`。
- 词典搜索（E387）：完整词典浮窗新增 `#dictSearchForm`/`#dictSearchInput`/`#dictSearchSubmit`；`openFromCard` 优先级：当前窗口选区 → `selectionchange` 记住的最近 `#codePane` 选区 → 卡片词 → `currentLookupWord()`（点击收选区竞态仍保留选中文本）；`openForWord` 同步输入框并复用既有 `dictionary.query`/`renderResult`/`renderEmpty`；Enter/表单共用 `submitSearch`，IME Enter 不查询，空提交只提示；打开聚焦输入框 caret 末尾，重复搜索保持焦点；Tab trap 含 input；不改 sidecar/存储/网络。
- 启动与短动效（E376，v2.5.2）：`index.html` 首帧真实 `#startupSplash`（纸白/雾青→纸幕，石墨→墨玉；主题缓存 `localStorage["serapi:startup-tone"]`，`ui-config` 写、`boot-glue` 首帧同步读）；`bootWorkspace()` 就绪即退，最短 650ms / 最长 2800ms / 820ms rAF 蒙版揭开，reduced-motion 与 `perf-lite` 仅 200ms 淡出。真实落地页是 `#homeScreen`（不是 `#welcome`）。`applySnapshot()` 的 `enterWorkspaceView({ animate: true })` 做主页 280ms 退 + 工作区 360ms 进（顺序交接，无 filter 动画）；`chrome-layout.js` 的 `.rail-tab-indicator` 用 `translateX + scaleX` 160ms + 面板 6px 淡入；`mask-image` 是 MOTION 规范唯一例外。守卫：`tests/test_startup_motion.py`、`test_home_view.js`、`test_chrome_layout.js`、`test_ui_config.js`、SMOKE E376。
- 模块治理：`docs/MODULE_OWNERSHIP.md` + `docs/module-owners.json` 登记高风险 owner；`tests/test_module_contract.py`、`tests/test_architecture_limits.py` 共用 `tests/architecture_budget.py` 预算源；新业务逻辑必须落 owner module，`app.js` 只做组合根/wiring。
- ADR：以 `docs/adr/` 与 [docs/adr/README.md](docs/adr/README.md) 索引为准（数量由 `check_arch` 枚举）；关键现役决策见 ADR-0032 单一语义路径、ADR-0033 本地数据最小化/隐私默认值与诊断边界。V3-lite 当前决策是 ADR-0018；E332 性能实现登记在 `docs/UNRELEASED.md`、`docs/BUGS.md`、`docs/SMOKE.md` 与 `docs/design/PERFORMANCE.md`。E382 的 GPU 合成决策见 ADR-0029；E383/E384 见 ADR-0030。
- 文档切换与状态：`documentGeneration`、切换锁和 `engine-sync` 负责快照/切换事务；`local-edit-state` 捕获/恢复本地编辑；`segment-select` 只读消费门闩。虚拟块/详情/hits 请求按代次或 rowId 请求 token 丢弃迟到响应。
- 虚拟列表：E332 后只有视口附近 `.seg` DOM；高度测量 rAF 合并、批量读→写并缓存。进一步合并编辑区布局/滚动调度等未验证试验未保留。切换回深段仍有约 0.3s 残余间隔，GC 后常驻内存未明显下降，详见 `docs/design/PERFORMANCE.md` E329–E332 与 `docs/SMOKE.md` E332。
- 持久化：草稿 v2、Tag rules v2、sidecar config v2；用户数据目录 `~/.serapi/`。P0 状态与写回规则以 `ARCHITECTURE.md`、`docs/MUST_DO.md`、`docs/P0_GUARD_INDEX.md` 为准。
- Bridge：旧编辑器适配已退役；生产包只带 `bridge/bundle.js`，由 `bridge-inject.js` 注入。

## 治理与文档入口

- 当前治理文件、文档目录与归档规则由 [docs/README.md](docs/README.md) 统一导航；历史 PR 流水查 `docs/UNRELEASED.md`、`docs/SMOKE.md`、`docs/archive/`，不在本文件复制。
- 治理校验入口：`python scripts/check_arch.py`；ADR 以 `docs/adr/` 与 `docs/adr/README.md` 索引为准，不在本文手抄编号范围或数量。

## 当前未完成 / 后续

- N1–N24 的现行矩阵入口已恢复到 `docs/SMOKE.md`；v2.5.7 全量仍未重跑，旧版归档通过不能当成本轮通过；E307 的 accepted 已按 E385 收口（`docs/BUGS.md` 的 accepted/revisit 表）。
- E332 反向切回深段仍有约 0.3s 最大间隔（>250ms 目标），GC 后常驻内存也没有明显低于初始；用户已接受当前改善并合入 PR #256，残余作为后续专项，不在本轮继续堆未验证补丁。
- E329–E332 的真机结果目前仍是 dev/离线证据；安装版复测清单见 `docs/SMOKE.md` E329–E332，未完成项不得写成已修复。
- v2.5.3 已发布；E381/E382 已通过 2026-12-24 安装版 2.5.3 真机关键路径（真实 memoQ 合成测试文档）；启动重文档仍有少量长帧、Engine 旧视图需显示一次 Engine 后只读 reload，RDP/VM/多屏/高 DPI/录屏/其他显卡与 N1–N24 全量仍待后续观察。
- P0 写回/确认、状态与发布证据的未闭环项以 `docs/BUGS.md`、`docs/SMOKE_RESULTS.md`、`docs/release-evidence.json` 为准；本文件只保留当前事实与入口，不复述历史流水。
