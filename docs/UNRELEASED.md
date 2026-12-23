# 未发版变更

> 基线：`v2.5.0`
> 最后更新：2026-12-23
> 维护规则：**每个合入 `main` 的功能或修复，作者在同一个 PR 里加一条**。`CHANGELOG.md` 和 `docs/RELEASE_$ver.md` 只在发版时由 release manager 从本文件整理，不在这里写发布历史。

## 待发版摘要

（无）

## 条目

| 状态 | 类型 | 标题 | PR / commit | 作者 | 真机/冒烟 |
|---|---|---|---|---|---|
| — | — | （2.5.0 条目已折入 CHANGELOG.md 与 docs/release/RELEASE_2.5.0.md，含 #222–#250 / E310–E325） | — | — | — |
| 待发版 | P0 修复（C 类） | E326/E327（ADR-0019）：保存后拒绝事务、显式 rowId/真实回执、确认 watchdog 作废 | 本分支 | agent | 离线守卫通过，待真机 |
| 待发版 | 新功能（C 类） | E328/ADR-0018：inline assist V3-lite 会话全文快照、句级对齐组（含合拆句）、字面相似、后段二级来源与纯文本替换式续写 | 本分支 | agent | 离线守卫/合成评测通过，待真机 |
| 待发版 | Bug 修复（A 类） | E329/E330/E331：V3-lite 全文快照改分页加载/逐页释放，修正真实 `scanRows`/`windowRows` 扁平 runs 与末页边界 | 本分支 | agent | dev 真机 MTPE 切换/续写通过，待安装版 |
| 待发版 | 性能优化（B 类） | E332 整体文档切换内存/性能：虚拟列表切换期间不整表重建、强制高度测量有界化、预览上下文 O(N) 与紧凑存储、目标编辑器布局批读批写 | #256 / f876646 | agent | dev 单实例切换显著改善；反向切换仍偶有 ~0.3s 间隔，待安装版 |
| 待发版 | 文档整理（无行为变更） | 文档根目录分层：无代码硬引用的文档/旧计划/原型归档到 design/release/archive，合并性能记录，刷新 README/CONTEXT_STATE 当前事实 | 文档分支 | agent | 链接检查无活跃文档断链；check_arch + full 164/164 + Electron 12/12 |
| 待发版 | Bug 修复（A 类） | E333-Mac 冷构建在打包前生成 Engine Bridge，避免干净树 `.app` 缺少 `bridge/bundle.js` | 本分支 | agent | 最新 main 复现退出0但缺资源；arm64 包与只读握手待本机验收 |
| 待发版 | Bug 修复（B 类） | E333 文档切换回退定位与字数进度：无记忆新文档回到首段顶部，已翻译统计随当前文档更新，迟到 rowMeta 不覆盖新文档 | 本分支 | agent | dev 通过（实际无记忆文档切换验证）；安装版待复测 |
| 待发版 | Bug/设计加固（B 类，P0 相邻） | E334 跨文档状态/草稿隔离、save/confirm/ack 迟到覆盖防护、筛选/虚拟块/preview 切换竞态、统一 generation 与版本化 adapter 契约 | 本分支 | agent | 离线守卫通过；待 dev/安装版复测 |
| 待发版 | 行为保持重构（B 类） | E335 app.js 只接线第一刀：限制快照/hint 归 editor-render，Tag pill 入口归 tag-profile-ui；降低 app 预算并加 shrink-only legacy allowlist 守卫 | 本分支 | agent | 离线通过 |
| 待发版 | Bug/安全修复（B 类） | E336 inline-assist 失败即关闭：隐藏 ghost 不再 active/吃 Tab；异步 verify 后重查完整接受上下文；V3 校验 Tag token 签名 | 本分支 | agent | 离线通过，待真实 Electron 几何/慢验证冒烟 |
| 待发版 | Bug 修复（B 类） | E337 autosave 程序化改写按新 model 快照排草稿：清空、多行插入、相似句采用、copySource 不再读重绘前旧 DOM | 本分支 | agent | 离线通过 |
| 待发版 | Bug/安全修复（B 类） | E338 status-sync 在途不丢新 rowIds；术语 REST 统一 HTTP/Success/Value.Result envelope 校验并移除 raw body 日志 | 本分支 | agent | 离线通过 |
| 待发版 | Bug 修复（B 类） | E339 V3 freshness：空译行写回后可补 index entry、清空移除、成功写回/远端 row update 刷新、换文档立即释放旧 snapshot | 本分支 | agent | 离线通过 |
| 待发版 | Bug 修复（B 类） | E340 confirm 轮询接受 r1Confirmed/r2Confirmed，与 row_status reviewer 别名统一 | 本分支 | agent | 离线通过 |
| 待发版 | 适配加固（B 类） | E341 preview namespace 统一用 translationBase、done cache 5 分钟 TTL | 本分支 | agent | 离线通过 |
| 待发版 | 适配加固（B 类） | E342 native filter 显式不完整/无效 rowId fail-closed；preview data-kind 语言中立字段优先 | 本分支 | agent | 真机只读取样 + 离线通过 |
| 待发版 | Bug 修复（B 类） | E343 dev 回归：uiConfig 更新原地保持引用（TM 覆盖整段恢复）；远端旧行状态不再降级 canonical status（第4段去抖动） | 本分支 | agent | 真机复现根因 + 离线通过 |
| 待发版 | Bug 修复（B 类） | E344 定向 row-status event 的 stale DOM 降级不再压过 canonical server status，先走验证 | 本分支 | agent | 真机复现并验证稳定 |
| 待发版 | Bug 修复（B 类） | E345 preview fetch 12s 超时 + 一次自动重试，避免 bridge pending 永久卡住段信息 | 本分支 | agent | 离线通过 |
| 待发版 | P0 事务改造（C 类，ADR-0020） | E348 confirm pending 不报成功、不删草稿；终态成功才清；失败保留草稿并提供恢复 | 本分支 | agent | 离线守卫通过，待真机 |
| 待发版 | 架构改造（C 类，ADR-0021） | E349 canonical docKey + generation 身份；draft v3 hash 键与 v2 读迁移；docChanged 规范化 URL 别名 | 本分支 | agent | 离线通过，待真机 |
| 待发版 | 架构改造（C 类，ADR-0022，阶段1） | E350 rows_store 引入 opaque string rowId normalize/denseRowNo，entry 不再 Number(id) 丢 opaque，保留前导零与 adapter rowNo | 本分支 | agent | 离线通过，后续阶段待做 |
| 待发版 | 架构改造（C 类，ADR-0023，初版） | E351 Bridge 注入 injectId/buildId handshake、registry 失败追踪、main 有界重试+脱敏 bridge-status；ready 去 URL | 本分支 | agent | 真机正常握手通过；负向/风控待补 |
| 待发版 | Bug 修复（B 类） | E346 大文档虚拟占位行缺 rowId 导致批量状态只刷新100行；按 rowNo-1 补 dense id 后全量收敛 | 本分支 | agent | 真机验证 |
| 待发版 | 功能/修复（B 类） | E370：静默更新可选装 Tomoshi（更新浮层/原生对话框），全新安装可选页页头独立；源码目录直接运行 Setup 的 per-user 误报边界已登记 | 本分支 | agent | 更新浮层/契约通过；完整 GUI 三路径待复测 |
| 待发版 | Bug 修复（B 类） | E371：Windows dist 重建 sidecar，修复安装版仍查不到词；旧版/静默更新不再自动补装（E373 改为纯 opt-in） | 本分支 | agent | 安装版 sidecar RPC 查询通过 |
| 待发版 | 功能（B 类） | E372：完整词典弹层正式接入——真实多来源/同来源多词条、加载/空/错三态、长释义展开收起、无编号中性来源；玻璃材质跟随主题/背景/面板透明度 | 本分支 | agent | dev 实测 + 运行时 harness/契约通过；安装版待测 |
| 待发版 | 功能/打包（B 类） | E373：移除随包日中常用词库及其资源；只保留 Tomoshi 可选词典，安装页/更新弹层默认不勾选，旧版或静默更新不自动安装 | 本分支 | agent | 契约通过；整合安装包构建 + 侧车实测；安装版 UI 待测 |
| 待发版 | UI 功能（B 类） | E374：浅色文字对比度新增柔和档（原“加深”重调为柔和，只让原文追上标准译文，不动译文/标题/高对比）；Ctrl+K 搜索栏改为三列等宽网格，相对窗口严格居中 | 本分支 | agent | 浏览器几何/计算色实测 + 契约；安装版待测 |


## 详细记录

<!-- 发版时将此处内容整理到 CHANGELOG.md 与 docs/RELEASE_$ver.md，并清空待发版条目。-->

### 待规划（持续有效，未排期）

- 默认自带几种换行 Tag，检测项目实际出现的种类，用户选定后项目内默认应用（用户预想，明确推迟到编辑功能稳定之后）。

### 本分支：E326/E327 保存后拒绝事务与确认 watchdog 生命周期（ADR-0019）

- 背景：用户报告编辑已确认/R1/R2/edited 段后 Shift+Enter 偶发“状态 rejected 但正文未同步”；随后用“先确认再拒绝”时又报“确认状态未收敛”。近期复测不再复现，但代码上 save 失败无返回值、拒绝不看失败、只按段号重解析 rowId、只等受理不等真实回执、watchdog 只被编辑清，仍是明确的失败路径缺陷。
- 实现：`write-back` 的 `saveCurrentSegment` 增加显式结果；`rejectCurrentSegment` 改为保存成功才拒绝、固定目标行身份、显式 rowId + requestId、等匹配真实 `row-action-result` 才投影 rejected/清 dirty/自动前进；提交中防重复，较新编辑保留，拒绝失败不冒充成功，拒绝走 WritePolicy。`engine-events` 把匹配拒绝回执交由 reject 事务处理；`bridge/row_ops` 拒绝入口接受显式 rowId/requestId 并回传；save/reject 开始作废同行旧确认 watchdog。`app.js` 只留一行接线，行数 4484→4447（净减）。
- 守卫：`tests/test_reject_transaction.js`、`tests/test_new_editor_actions.js`、`tests/test_write_flow_guards.js`、`tests/test_editor_actions.js`、`tests/test_engine_events.js`、`tests/test_confirm_coordinator.js`、`electron/tests/workspace-contract.js`；`docs/SMOKE.md` E326/E327 待真机；`docs/BUGS.md`、`docs/FEATURE_GUARD_INDEX.md`、`docs/P0_GUARD_INDEX.md` 已登记。
- 数据流向：仍只用本机 memoQ 页行接口与 sidecar WritePolicy；不新增网络目的地/持久化/遥测；日志与 fixture 不含真实正文/GUID。
- 范围外：实时自动写回（Q15–Q17）、远端 row revision 同步、自动低频全文重扫均不在本轮；ADR-0015 继续有效。

### 本分支：E328 inline assist V3-lite（ADR-0018）

- 范围：在不做远端同步、自动定时全文重扫、实时自动写回的前提下，扩展现有 `workspace-inline-assist` owner。新增同 owner 的 `inline-assist-v3-core.js`（纯函数：软换行句元、保序对齐组含 1:1/1:N/N:1/N:M、字面相似/变量数字字面保护、排序与后段标签、纯文本句尾范围）与 `inline-assist-v3.js`（仅内存会话快照生命周期、按需 rowId 校验与 token 映射）。
- 行为：首次进入译文时异步只读全文快照（每次 `scanRows` 只取256行页，经轻量 `runsFor` 适配后分块构建；不调用 `workspace.normalize`/`loadFullTextCorpus`；逐页释放、不阻塞输入，未就绪保持 v2）；精确/前缀续写覆盖未加载旧段；合句组绑定整个源句组；推断组/相似候选带“对齐推断/相似”说明；后段只在前缀匹配时给，标“后续段 #N · 服务端状态”，同档排前段之后；模糊只在已有非空目标前缀匹配时出现，要求数字/变量字面相等与最短长度，模糊候选零 Tag 跳过；Tab 前只读重取候选来源行（按稳定 rowId/key）校验，失配/读取失败取消；纯文本单句目标组才使用“Tab 替换句尾”，删到当前目标句末（含标点），走普通编辑/撤销；ghost 遮住编辑区正文或替换旧尾时降级紧凑徽标并把完整候选放状态栏，不压住正文。不新增持久化/模型/网络目的地。
- 守卫：`tests/test_inline_assist_v3_core.js`、`tests/test_inline_assist_v3.js`、`tests/test_inline_assist_v3_memory.js`、`tests/test_inline_assist_v3_eval.js`、`tests/test_rows_scan.js`、`scripts/eval_inline_assist_v3.mjs`（synthetic fixture 13 条：7 正/6 负、0 误报）；`tests/test_inline_assist_core.js`、`tests/test_inline_assist.js`、`tests/test_filter_runtime.js` 既有语义不回退。模块接线 `module-graph.json`（90 scripts）/`index.html`/`docs/module-owners.json`/`MODULE_OWNERSHIP` 已登记；`docs/SMOKE.md` E328/E329/E330/E331。
- 范围外（与 ADR-0018 一致）：远端 row revision 同步、实时自动写回、自动低频全文重扫、语义/嵌入/LLM、跨文档/持久化。真机前不写“已修复/安装版通过”。

### 本分支：E329/E330/E331 V3-lite 快照分页内存优化与真实行形状适配

- E329（用户真机报障）：真实 MTPE 文档切到新文档时整个电脑接近无响应，占用约1GB。根因一：`loadFullDocument` 走 `loadFullTextCorpus()`，为 V3 强制产生并常驻 `workspace.normalize` 整文语料缓存，再复制整个 `rows`、同步全量 `buildIndex`，切文档旧快照保留到新扫完，峰值叠加。第一次修复（直接 raw scan）仍通过一次 `scanRows` 返回全部3618行 IPC 到 renderer，renderer 一次复制/遍历仍造成明显峰值/长任务。最终修复：新增 `scanRows(count,start)` 可选分页（`rows_api.scanPage`，每次256行，不改可见窗口/cache），不再调用 `loadFullTextCorpus`；每页只在收到时存在，经 `runsFor` 适配后按96行块构建并清空该页引用，页面之间/块之间主动 yield；代次变化立即丢旧 snapshot/废弃旧页循环。仅保留紧凑 entries/byRow；`refreshRow` 按 byRow 单行替换；`getSnapshot().rows` 不再存在。
- E330（dev 真机发现）：真实 `scanRows`/`windowRows` 的 runs 是“单行扁平 token 数组”，与工作区 `getRuns` 的按行数组不同；未适配使旧代码 `buildIndex` 得0条（永不出候选），Tab 校验回包也会误取消合法候选。修复：`scanDocumentPage` 与 `verifyRow` 接线均先用 `runsFor(row,"src"/"tgt")` 适配（含换行 Tag 归一），排序/匹配/映射语义不变；`inline-assist` 的 V3 启用 gate 改为 `deps.scanDocumentPage`。守卫 `tests/test_inline_assist_v3_memory.js` 检查逐页释放/分块/代次/按行 refresh/两处接线。
- E331（分页实现 dev 真机发现）：`scanPage` 原先未按总行号限制末页，3618行文档请求第3585行起的256 id，memoQ 返回 HTTP 500，paged snapshot 在第15页中止（14页成功但0索引）。修复：用 `rowTotal`/`state.total` 夹紧页尾；`done` 在 `end>=total` 时置真（整页到文档尾也停）。守卫 `tests/test_rows_scan.js`（fake 对越界id返回500；末页、整页到尾、超过尾页、不改可见窗口）。
- dev 实测（同机同口径，真实 MTPE 3618段 ↔ 合成2500段，仅元数据）：V2+bugfix old baseline switch：WS 峰值约1386MB/private842MB，主线程计时器最大间隔524ms，静置并强制GC后 WS 981/private494MB；paged V3 switch：WS峰值约1398→1293MB（同一轮范围有GC噪声），整轮最大主线程间隔397ms + 索引174ms级、静置GC后 WS 970/private495MB；聚焦触发 paged 索引阶段单独采样：WS 984→1035MB、private492→539MB，主线程最大间隔约64–172ms，索引完成后保留开销≈个位数~十余MB（JS heap22–28MB）。结论：V3 额外峰值已降到约50MB级瞬态、静置后基本不增加；切文档的1GB级绝对值来自 Electron/应用基线（V2也981），不是V3独有。仍需继续优化整体基线（另项）；V3不再作为性能阻断。
- 真实业务行通过只读元数据校验：仍复测到 `sentence-v3-continuation`（同文档 #1 · 完全一致 · suffix 2字），分页后 Tab 经 `verifyRow` rowId/内容校验仅补2字（7→9 dirty），Ctrl+Z 恢复文本/runs，清 draft后服务端回读与备份一致、状态 reviewer2；当前段回到996，dirtyCount0。另曾临时关闭 #255 后经此优化复测再恢复；最终保留本分支。
- 守卫：`tests/test_inline_assist_v3_memory.js`、`tests/test_rows_scan.js`、`tests/test_inline_assist_v3.js`、`tests/test_inline_assist_v3_core.js`、`tests/test_inline_assist_v3_eval.js` 全部通过；docs/SMOKE E329/E330/E331。
- 数据流向：只在 renderer 内存处理本机 memoQ 返回原始行；不新增网络目的地/持久化/正文日志；验证仅输出计数、段号、候选类型/来源、长度与状态等元数据。

### 本分支：E332 整体文档切换内存/性能（Q1–Q4 已确认）

- 范围（2026-12-21 用户确认 Q1–Q4）：先治文档切换主线程卡顿和瞬态内存峰值，再追 GC 后常驻内存；保留现有虚拟列表架构，不换第三方库/不加常驻 worker/不手动 GC/不改 Electron 底层参数。行为契约、写回/状态权限不变。
- 问题证据（单实例、同口径；之前有多实例残留造成绝对数偏高，已清掉后重测）：修复前 V2+V3 main 单实例 GC 后约 WS951MB/private446MB；3618→2500 切换未 GC 峰值 WS1529MB/private997MB、8秒后1439/962；采样确认 `virtualRowsEnabled` 曾为 false、最多同时挂载 **3618** 个 `.seg`、DOM 节点峰值 **34,898**（稳定后约9行/数千节点）。CPU profile：首次切换 READY约6.0s，50ms timer最大间隔约1037ms；`renderSegmentList` self约606ms，`getBoundingClientRect` 多次合计>700ms，`applyPreviewContext`+`segments.find` 回调约250–300ms；反向切回也复现 `applyPreviewContext`/大量 rect 测量。
- 修复1（虚拟切换）：`engine-sync` 在 `docChanged` 时不再先关虚拟列表；保持旧虚拟窗口直到替换 snapshot 安装后才重设虚拟状态并建立新骨架，因此过渡期间任何渲染都只画可视窗口，不再重建整份3618/2500行 HTML。`segment-list` 的高度测量合并到有界rAF：同一帧多个 render 只排一次；`measureSegmentWindow` 先批量收集 reading、再统一写高度，最多一次修正重画，修正重画不再排下一轮 measure；缓存高度无变化零重画。
- 修复2（预览上下文）：`applyPreviewContext` 首次使用时建一次 `rowNo→seg` Map，替换每行 linear `segments.find`（O(行×段)）；`previewRows[no]` 只保留 `maxLen`/`previewTextLines` 两个下游读取字段，丢弃 extras/speaker/src/tgt 等重复对象；`maxLen/previewTextLines/speaker` 对当前 seg 的投影结果保持原语义并保留render once。
- 修复3（目标编辑器布局）：`syncTargetEditorLayout` 原来每行读取 row/line rect 后立刻写 height，造成 70+ 次 read→write layout thrash（trace 显示一次切换内约900次 rect 调用/229ms JS耗时）。改为先全部设 auto、批量读 natural heights、计算合并高度后一次写 row/line/number/editor height，编辑器高度用已算的 heights 求和无第二轮读取。布局错误/null/缺行行为保持。未保留无效的 rAF 合并试验（无实测收益）。
- 修复后实测（单实例，业务3618↔合成2500，仅元数据）：主方向 `READY≈393ms`（前约6.0s）、50ms timer最大间隔159ms（前约1037ms），`renderSegmentList` 606→约6ms、`applyPreviewContext`约250–300→3ms、rect总计约700→<100ms量级；虚拟化全过程保持有效，最多挂载 **14** 个 `.seg`，DOM节点峰值 **2811**（前34898）。无profiler的切换内存：GC后前置950/436→峰值1212/650→等10秒1132/643；加布局批处理后一次clean run为前961/465→峰值1145/598→强制GC后1043/552（finalGC含新文档缓存/V3索引，绝对值未明显低于初始，整体常驻优化仍需后续）。反向切回：READY约0.44s，最大间隔仍有约322–340ms（前约488ms，未稳定达≤250ms目标），需继续作为已知残余优化项；核心卡顿/大量DOM峰值已消除。
- 守卫：`tests/test_segment_list_perf.js`（rAF合并/批量读→写/最多一次修正/缓存无变化零重写）、`tests/test_workspace_perf_guards.js`（docChanged虚拟延迟关闭、preview Map/紧凑字段/O(N)行为提取测试、editor batch read→write静态守卫）、`tests/test_filter_runtime.js`补加载生产 `local-edit-state.js`依赖；既有 virtual-block/document-switch/editor/punctuation 测试和全量门禁保持。`docs/SMOKE.md` E332。
- 回滚：本轮改动分在 `engine-sync.js`/`segment-list.js`（虚拟切换+测量）、`app.js`（预览索引）与`editor-render.js`（布局批处理）三组，可独立回退；不涉及持久化 schema/写回/状态权限。真机结果仍为 dev，安装版待复测。

### 本分支：文档分层与入口刷新（2026-12-21，无代码行为变更）

- Q1–Q4 用户确认后执行保守整理：根目录保留被 AGENTS、脚本、测试或发布流程按路径引用的活文档（BUGS/UNRELEASED/SMOKE/P0/FEATURE_GUARD/MODULE_GOVERNANCE/FONT_AUDIT/MOTION、module-owners.json、release-evidence.json、RELEASE_CHECKLIST/RELEASE_WINDOWS 等）；只移动无代码/测试硬引用的文档。
- 移动 20 份根文档：8 份到 `docs/design/`（UI_TAG_SPEC、TAG_PROFILE_DESIGN、i18n、ELECTRON_PARITY、DEV_PITFALLS_AND_TASTE、PERFORMANCE、REQUIREMENTS_AND_PROCESS_COMPARISON、TASK_LIST_API）；8 份到 `docs/release/`（RELEASE_2.5.0、RELEASE_MACOS、RELEASE_TEMPLATE、SIGNING_SIGNPATH、UPDATE_POLICY、UPDATES、COMMUNITY、THIRD_PARTY_DICTIONARIES）；3 份 inline assist v1/v2 计划/评测到 `docs/archive/inline-assist/`；旧 Ctrl+Enter 性能专项归档到 `docs/archive/performance/`。
- 旧设计原型目录（tag-design-options、quote-design、selection-design）与 tag-display-preview.html 移入 `docs/archive/design-iterations/`；FONT_AUDIT 因脚本/测试按路径读取而留根目录。相对 Markdown 链接已按移动后的新旧位置批量重算并校验：活跃文档 0 断链；归档目录既有历史断链保留不改写历史正文。
- `CTRL_ENTER_PERFORMANCE.md` 旧结论并入 `docs/design/PERFORMANCE.md` 的 2.0.6–2.0.7 历史专项，同时补当前虚拟列表架构与 E329–E332 结论/残余；`docs/README.md` 重写为唯一导航和目录分层规则，`CONTEXT_STATE.md` 去掉 157/157、ADR17、旧 #247–#251 等过期事实流水，改为当前 main 164/164、Electron12/12、ADR19、V3-lite/E329–E332 与残余项。历史变更仍只在账本/ADR/归档查。
- 守卫/验证：`python scripts/check_arch.py` PASS（19 ADR）、`python tests/run_all.py --full` 164/164、`electron npm test` 12/12；临时链接检查活跃 docs 0 断链。无代码/测试行为变更，无数据流向变化。


### 本分支：E333 无记忆文档切换视图回退与底部字数更新（2026-12-21）

- 用户截图报告：从 A 文档1000多段切到没有选中段记忆的新文档，选中段已第1段，但列表仍停在1000+加载位置；底部已翻译字数不更新。
- 根因：`restoreRememberedRow` 无记忆直接 false，未经过 `selectSegment` 滚动；`applySnapshot` 换文档后仍保留旧 `#segList.scrollTop`/`segWindowState`，虚拟窗口从旧深处开始。进度 `page-meta.refreshPageMeta` 在文件变化分支写错 `ctx.ctx.nativeProgressAt/AttemptAt` 抛错，后续 projectInfo/清空进度/渲染/刷新未执行；旧 rowMeta 在途响应无文档身份校验。
- 修复：`segment-list.resetSegmentListForDocumentChange` 清 scrollTop=0/虚拟锚点/用户及程序化滚动时间戳；`engine-sync` 在 docChanged snapshot 安装后、`ensureVirtualScaffold` 前调用，并主动 `refreshPageMeta()`；`page-meta` 修为 `ctx.nativeProgressAt/AttemptAt`，按 `currentDocumentUrl`（兼容文件变化）判切文档、清旧 nativeProgress/nativeCounts、强制刷新、丢弃迟到 pageMeta；`app.refreshNativeProgress` 校验请求文档，旧响应不写新文档，强制刷新排队到在途结束后。
- dev 验证（只读元数据，先备份后原样恢复 synthetic 行的选中记忆；不记录正文/URL/GUID）：从业务文档996（底部126,363 / 199,076字）切到临时无记忆2500段目标，1秒与4秒均为 `current=1, scrollTop=0, firstRow=1, lastRow=14, rows=14`，底部 `2,999 / 56,855 字`；恢复备份切回业务文档 `current=996, scrollTop=63358, firstRow=988, lastRow=1001, rows=14, dirty=0`，底部126,479 / 199,076字。
- 守卫：新增 `tests/test_page_meta_progress.js`；扩充 `tests/test_segment_list_perf.js`（reset清 scroll/window anchor/stamps）与 `tests/test_workspace_perf_guards.js`（reset在 scaffold 前、主动 refreshPageMeta）。`app.js`最终4,498行（≤4,500）。P0 写回/确认/状态权限未触及；dev 结果待安装版按 `docs/SMOKE.md` E333 复测。


### 本分支：E334 跨文档状态与迟到异步结果加固（2026-12-22）

- 本地状态/草稿隔离：`engine-sync` 只在 `!docChanged` 时 restore `local-edit-state`，切换前仍 capture 以把旧文档草稿落到旧文档 key。`persistence-core.draftStorageKey(seg, documentKey)` 给草稿 key 加文档身份 `serapi:draft:v2:<encodedDoc>:<rowId>:<srcLen>`；旧无文档 key 不自动认领（来源无法证明），保留原数据不删除。
- 迟到写回/确认/ack：`write-back` 加 save single-flight（同 generation+key）、请求起始 generation/`_localEditSeq` 快照；await 后若文档切换或用户继续输入，迟到响应不覆盖文本/dirty/draft/server baseline，只记录旧快照实际写入的基线。confirm 请求带唯一 `confirm:<gen>:<key>:<seq>` token；`row_ops` 透传 requestId；`engine-events` 校验 rowId/requestId 且 dirty/userEdited 时不清草稿。reject pending 改 owner set（跨段对象替换仍忙），waiters 仅当前 map owner 可删；reject 结果与 watchdog 以 generation/localSeq 失效；watchdog 在换文档/新编辑时清掉不再读新文档。
- 切文档竞态：`filter-run.runDocumentFilter` 在任何 await 前预定 seq，preflight 后不复用已取消 run；`engine-sync` 清 `virtualDocumentUrl` 后以 URL-ready 闸门拒绝切换中的 load/timer，防新文档 windowRows 混入旧列表；preview bridge 请求 token + doc、workspace `applyPreviewContext` 只接受当前 generation 前缀的 push，旧请求完成不写 cache/push/状态；filter命中 corpus row 改为浅拷贝，避免草稿污染保存语料。
- 统一 generation/状态清理：page-meta 与 nativeProgress 使用 engine documentGeneration 判 stale（A→B→A 也安全），页面切换触发同步 reset progress + force refresh；E333 reset 改为先标 programmatic 窗口再 scrollTop=0，避免异步 scroll 事件冒充用户滚动；同时清 `segRowHeights`（文档相关），修 B-11/B-12/B-13。
- 版本化 adapter 契约：`capabilities()` 加法暴露 `adapter:{id:"memoq-webtrans-new",schemaVersion:1,contract:"capabilities-v1",editorVersion}`；bridge `writeSegment`/行操作在 capabilities 可用时要求 schemaVersion=1 且 writePolicy truthy，否则 fail-closed `memoQ adapter schema unsupported`。未改变旧 capabilities 原有字段；mapping/状态词表/opaque rowId 等更大改造列入 BACKLOG 后续。
- 守卫：`test_persistence_core`（草稿 key 文档隔离）、`test_write_flow_guards`（single-flight/stale response保留新编辑）、`test_engine_events`（rowId/requestId/dirty ack）、`test_confirm_coordinator`（generation/localSeq watchdog）、`test_workspace_perf_guards`（localEdit restore / virtual gate / filter preflight / preview token）、`test_capabilities`（adapter contract）及既有过滤/虚拟/页面进度测试。
- 范围说明：E332/E333 的残余性能/非本组 inline-assist/乐观确认回滚等语义项未在 E334 冒进改变，登记于 `docs/BACKLOG.md` 后续审查清单；真机安装版待复测。


### 本分支：E335 app.js 只接线第一刀（2026-12-22）

- 行为保持：将 app.js 的 `weightedLength/limitNumber/formatLimit/limitSettings/computeLimitSnapshot/limitChipText/applyLimitSnapshot/updateEditorLimitHint` 移入既有 `editor-render.js`（limit 函数与 UI 反馈归渲染 owner），`weightedLength` 归 `tag-render.js` 并通过 deps 注入 editor-render；`openTagProfileFromPill` 与 source pill 点击监听移入既有 `tag-profile-ui.js`，Tag token/TagCore 经 deps 传入。app.js 只保留 deps 注入与一行委托。
- app.js：**4,499 → 4,318 行**；`tests/architecture_budget.py` 的 APP_MAX_LINES 同步降至 **4,318**（只降不升）。
- 新门禁 `tests/test_app_wiring_only.py` + `tests/app_wiring_allowlist.json`：登记 470 个 legacy app 顶层函数并冻结各自最大行数（只许缩短/移除），任何新顶层函数只有一行 delegate 才可通过；新业务逻辑必须落 owner module。提取函数需同步缩短 allowlist。
- 守卫：`test_editor_render_guard.js` 直接验证 limit 快照/超限行/chip；`test_tag_label_limit.js` 验证 weightedLength；Electron `workspace-contract.js` 改为检查 editor-render/tag-profile-ui owner 与 app 一行接线；`test_app_wiring_only.py`、`test_architecture_limits.py`。


### 本分支：E336 inline-assist 失败即关闭（2026-12-22）

- B-14：`showGhost` compact 仍与正文重叠时隐藏 root 并清 statusbar preview、返回 false，不再留下 active 候选；`activeIsValid` 与 Tab 接受都要求当前 ghost 真正可见（root 非 hidden 且 visibility 非 hidden）。
- B-15：Tab 的 `verifyCandidate` await 后重新执行完整 `activeIsValid`（caret/container/offset、prefix/tail、hits epoch、segment/lock/composing、重新计算的 candidate/tokens），并拒绝已有新 active 的状态；旧候选不再因仅 caret 位置相同窗口而插入。
- B-17：V3 entries 增加 source/target token signature；verify 除归一化可见文本外也比 token 结构，Tag-only 增删/移动/改名（可见文字相同）会使缓存候选失效并取消 Tab，不插入旧 nativeRef tokens。
- 守卫：`test_inline_assist.js`（重叠隐藏 ghost 不显示/不消费 Tab）、`test_inline_assist_v3.js`（deferred verify 期间前缀变化；同文本不同 Tag 身份失败）。已通过既有 V3 eval/core/memory 与 inline core 测试。真实 Electron 下几何布局和慢网络 verify 体验待安装版冒烟。


### 本分支：E337 autosave 模型快照（2026-12-22）

- `autosave-manager.saveSoon(seg, lines, tokens)` 接受调用点传入的新 model 快照；`local-edit-state` 导出 `tokensFromRuns` 供 model runs → tokens。
- `target-selection.clearAllTargetText` / 多行 `insertTokensAtTarget`、app `setCurrentTargetFromTokens`（相似句采用/模板）、`copySourceToTarget` 都在修改 model 后以新 `seg.tgtLines`/`tokensFromRuns(seg.tgtRuns)` 排草稿，不再让 280ms 定时器读重绘前 DOM。copySource 补排草稿。
- 守卫：`test_autosave_manager.js` 明确 model snapshot 胜过 stale DOM；`workspace-contract` 锁四个调用点传显式快照。


### 本分支：E338 status-sync 在途队列 + 术语 envelope（2026-12-22）

- B-21：status-sync 定时 drain 遇到同代 in-flight 时不消费 pending ids，保留并 120ms 重试；新事件期间继续合并 Set，旧请求完成不再丢后续 rowIds。
- A-05：terms_api 统一 `responseFailure` / `readResponse`：HTTP 错误、SessionExpired、`Success:false`、`Value.Result !== 0` 都失败；新术语读取/保存、quick-add、语言 /info 都先检查 HTTP 与 envelope；成功仅在通过后 push。quick-add 与 entries/create 诊断日志移除 raw response body，仅保留 endpoint/status/url（无正文/术语）。
- 守卫：既有 term quick-add/new/duplicate/diagnostics、filter runtime、bridge 合约；待真机验证新 REST envelope 字段在目标 memoQ 版本的实际形状。


### 本分支：E339 V3 freshness（2026-12-22）

- `inline-assist-v3.refreshRow` 新增/更新/删除 entry：缺失 old 不再 return false；空 nextEntries 删除 byRow；首次写回后的原空译段可进入索引。
- `inlineAssist.refreshRow(seg)` / `invalidateDocument()` 公开给组合根：write-back 成功后刷新该行（含 confirm 旧行，不等 render）；engine-sync `applyRemoteSegment` 在模型更新后通知 V3 refresh；docChanged 通知立即 `v3Layer.invalidate()`，不再把旧快照留到下次 prepare。
- 既有 `invalidate()`（hits 面板重绘）仍不清 V3，避免自动刷新使整份索引失效。
- 守卫：`test_inline_assist_v3.js` 首次写回补 missing entry、清空移除、invalidateDocument 触发重新扫描；write-back/engine-sync hooks 由既有 runtime/contract 覆盖。


### 本分支：E340 status 词表别名对齐（2026-12-22）

- A-04 部分：确认轮询成功白名单补 r1Confirmed/r2Confirmed（row_status 早已映射 reviewer1/2）；新增 test_status_vocabulary 防止再次分叉。未知状态 fail-open 的更大语义改动仍未做，继续保留在 BACKLOG/ADR 后续。


### 本分支：E341 preview cache/namespace hardening（2026-12-22）

- A-07 部分：preview_context 使用 api_client translationBase 生成 /preview namespace（旧字符串替换作 fallback）；done cache 增加 5 分钟 TTL，过期强制重新取 preview meta/html；pending/done/error 都记录 at。
- 仍保留的 A-07 后续：本地化 label 关键词与硬编码 td.left/right/cellheader/data-labIdx；真实版本 HTML 新结构仍需 fixture/ADR 范围。


### 本分支：E342 真机取样驱动收窄（2026-12-22）

- 真机只读（dev 打开测试文档 2500 行）：rowStatuses 返回 edited2274/reviewer2 132/confirmed77/reviewer1 16/rejected1，无未知状态；native 编辑器过滤“编辑”2274、“确认”77，与状态扫描计数一致，未复现 ranges 缺失。当前真实 preview 2500 行全部解析，每行2条 metadata（表格位置、ID注释），maxLen=0、无 speaker；未复现本地化/class 缺口。
- A-06：`filter_api.post` 检查 SessionExpired/Success:false；若响应显式 `isComplete:false`/`complete:false`/`truncated:true` 则 error（workspace 回退全文状态扫描）；无效/负 rowId 也 error，不再静默丢行。真实 mocks 更新 `isComplete:true`，新增不完整结果 error 用例。
- A-07：`parseExtras` 优先 `data-kind`/`data-field-kind`（speaker/comment/context/maxLen/other；source/target 跳过），本地化关键词继续 fallback；E341 已用 translationBase + 5min TTL。当前真实文档解析覆盖全 2500 行。
- A-04：E340 别名对齐 + 本次真实状态分布确认当前支持版本只出现5种已知归一化状态；未知状态 fail-open 仍未改语义，留待状态模型决定。


### 本分支：E343 dev 真机回归（2026-12-22）

- TM 覆盖整段却光标插入：`ui-config.apply` 生成新对象，app 旧 setUiConfigState 直接替换；`target-selection` 在 create 时捕获旧 uiConfig 引用（hit_insert_mode 仍是启动时 caret）。改为 app 原地清空+Object.assign 保留对象 identity，target-selection/tag-render/segment-list 等已捕获引用同步更新；test_ui_config 验证 captured.hit_insert_mode/outer_theme 更新。
- 第4段状态抖动：真机 CDP 捕获状态 setter stack，`edited→untranslated` 来自 `applyRemoteSegment`（Engine DOM 行事件），`untranslated→edited` 来自 `refreshVisibleStatuses`（rowStatuses/listRows）。真机 rowStatuses/listRows 对 row4 返回 edited，windowRows 原始 Engine 缓存返回 untranslated，二者冲突；每约400ms 循环。engine-sync applyRemoteSegment 现在用 statusRank 禁止远端镜像降级 canonical server status（仍允许升级及文本更新），并在 downgrade 时跳过 status 字段/状态通知。test_engine_generation_guards 增 stale untranslated 不覆盖 edited 用例。
- 段信息不显示：当前 dev 重启后 CDP 查 previewCount5、currentPreview maxLen10+previewTextLines2、infoBody hidden:false、text3条，未复现；同一版本旧窗口探测也可见。暂未改 preview，继续等待复现步骤/或用户确认是否旧进程症状。


### 本分支：E344 status 定向事件去抖动（2026-12-22）

- E343 后真机 stack 复查：`applyRemoteSegment` 已不再写状态；剩余抖动来自 `refreshStatusesForRowIds` 的 `applyEventStatus` 把 Engine DOM 定向事件 untranslated 直接覆盖 canonical edited，随后 `refreshVisibleStatuses` 又写回 edited。
- `applyEventStatus` 对非本地授权（ctx.statusDowngradeAllowed）降级调用现有 `scheduleStatusVerification` 只读重核，不直接写入；升级仍即时应用。
- 真机重启后 5 秒×250ms 轮询 5 段状态 changes=[]；wholeInsertMode()=replace；行4 mq:rxt tagRuleFor=normal（当前 resolved 仅 mq:ch newline，未复现所有 tag 当换行）。


### 本分支：E345 preview 请求超时/重试（2026-12-22）

- 实机：切到2500行文档后 `_previewCtx` pending>31s，meta/doc0等已返回但 Promise.all 被某个 preview html/fetch 挂住，段信息长期为空。
- preview_context：meta/html 统一 `timedFetch` 12s 超时，超时进入 error；error 后同一 requestToken 自动重试一次（600ms），保留 token 代次校验，旧/新文档不串。workspace 的唯一 retry 仍存在，可在 bridge 自动重试后消费结果。


### 本分支：E346 虚拟占位行状态收敛（2026-12-22）

- 真机诊断：refreshVisibleStatuses 实际 ids.length=100（loaded blocks），虚拟占位 segmentRowId 为 null 被过滤，fresh lookup 也拿不到，因此只改100行，其余保留 stale untranslated。
- status-sync 新增 statusRowId：已加载行用 rowId；虚拟占位行在当前 dense 约定下用 rowNo-1；ids 构造与 fresh 匹配统一使用。
- 真机手动 force refresh 返回 true，workspace 从 edited5/.../untranslated2400 收敛为 canonical edited2274/rejected1/reviewer2 132/confirmed77/reviewer1 16。
- E345 preview：12s timeout 已部署但实机仍见 pending>21s（per-html catch/重试仍需继续查）。


### 本分支：E348 ADR-0020 Confirm 回滚事务（2026-12-22）

- confirm pending：保留 dirty/草稿并显式 saveDraft 新快照，状态保持确认前，toast/status 只报“已提交确认，处理中”，仍可自动前进；终态 ack 更新 targetState/statusNote。
- confirmTransactions(owner map by requestId)：成功终态才清 dirty/draft；若 localSeq 已变化则不清新编辑/新草稿。失败终态恢复原状态、dirty/userEdited、`_confirmFailed` 标记，不抢焦点、不强制写回；toast/状态提示草稿保留可在原行重试。
- 测试 test_write_flow_guards 新增 pending 不删草稿、失败保留、成功清一次。


### 本分支：E349 ADR-0021 文档身份统一（2026-12-22）

- persistence-core：canonicalDocumentKey（origin+规范化 pathname，忽略 query/hash/尾斜杠，非法 URL fail-closed）；documentKeyHash 双 FNV；draftStorageKey v3 hash；resolveDraftStorageKey 读迁移 v2→v3（仅可证明归属当前 canonical doc，写成功才删旧，失败保留；不认领 unscoped）。
- app draftKey 走 resolve；saveDraft 需要有效 key；当前 draft key 变为 v3。
- engine-sync：docChanged 改 canonical docKey 比较，URL 尾斜杠/query/hash 不再触发生成代次；新增 getDocumentKey/getDocumentIdentity；app previewContextDoc 改用 canonical key。
- 测试：persistence-core 增加 canonical alias、非法 URL、v3 key、v2 迁移/其他文档不认领；既有 engine generation/filter/draft 守卫通过。


### 本分支：E350 ADR-0022 阶段1（2026-12-22）

- rows_store：normalizeRowId 保留 string/有限数字字符串，不接受空/NaN；denseRowNo 优先 adapter supplied rowNo，仅 legacy dense canonical decimal 才 id+1；entry 用 string id，opaque/前导零不再 Number 丢行，rowNo 可用 adapter 提供；rowId 原样保留。
- 新增 rows_store 测试：opaque `row-a:β`、`007` 前导零、adapter rowNo=7、空 id 拒绝；numeric 既有测试通过。
- 阶段2：rows_api statuses 接受 opaque string row id/rowId/请求 ids，按 string rowId 查缓存而非 id+1；refresh 不再 parseInt，按 string rowId 找 previous，body 发送 string rowIds；legacy dense response 仍仅以规范十进制判断显示 rowNo。更新 new_editor_rows_api 请求体断言为 string。真机 dense 当前版 refreshRowCacheByRow("9") 接受并成功回读，preview2500/状态自动收敛保持。阶段3：rows_api.statuses 请求 ids 归一化为 opaque string 并去重（不再 Number/过滤非数字字符串）；row_ops confirm/reject 批量 body 与 readback/poll body 改 string rowIds（不再 Number(rowId)），刷新继续传 string。更新 row_statuses/actions 测试断言。真机 dense confirm rowId"9" 发送 string rowIds 后 reviewer2 收敛并自动前进。阶段4：filter_workflow 的 rangesByRowIds 归一化为 opaque string rowIds；rowNos 仅在 rows cache 有同 string rowId 时取 adapter 的 rowNo，legacy canonical decimal 才 dense +1；bridge.js filter_workflow deps 接 rowsState。更新 filter 测试请求体/快照 rowIds 为 string。阶段5：preview_context 的 rowIdsByStructuralIds 值保留 opaque string rowId，输出 row 增加 rowId；rowNo 优先按 string rowId 从 rows cache（adapter rowNo）查，仅 legacy canonical decimal 才 +1；bridge preview deps 接 rowsState。真实 dense 重启后 previewRows=2500。阶段6：adapter row identity 声明 `{schema:"opaque-rowid-v1", mode:"dense-positional"}`；rows_api 新增 rowIdentityMode/idsForPositions：opaque mode 仅允许 server-supplied `st.rowIdCatalog` 或 cursor/catalog，不再按位置猜 ID，缺 catalog fail-closed；legacy dense 声明才可按位置生成 ids。start/jump/prev 统一走 idsForPositions。新增 test_opaque_row_identity（dense、opaque 无 catalog 拒绝、catalog opaque slice），真机 dense 重启 capabilities 模式正确、2500行预览正常。阶段7：RowCore.rowId 改为 opaque string，不再 Number/rowNo-1 推算；status-sync 的虚拟占位 dense fallback 改为仅当 capabilities.adapter.rowIdentity.mode === "dense-positional" 才启用，按 string rowId；opaque/未知模式虚拟行无 mapping 返回 null 跳过，不猜 ID。真机强制 refreshVisibleStatuses(true) 2500行收敛正常。仍待真实 opaque catalog provider/前端虚拟行映射与完整 opaque fixtures，本 PR 仍为 staged A02 Draft。


### 本分支：E351 ADR-0023 Bridge ready 握手初版（2026-12-22）

- registry 加 fail/status 记录模块失败；build wrapper catch 调 fail；bridge ready 前校验核心 API + failed 空，发布 window.__serapiBridgeReady（injectId/buildId/protocolVersion/adapterSchema/modules/errorCode），成功才 md.ready/push bridge-ready，无 URL。
- main injectBridge 生成 injectId + bundle hash buildId；executeJavaScript resolve 后必须校验 handshake injectId/buildId/ok；失败发脱敏 bridge-status 并按300/1000/3000ms同导航最多3次重试；导航 epoch 失效旧；保留 SERAPI_ENGINE_INVOKE smoke hook。
- 真机正常启动：__serapiBridgeReady.ok=true, injectId=inj-1, modules loaded37 failed[], buildId匹配当前bundle；md.ready=true；启动稳定后2500行/preview2500/状态canonical。新增 test_bridge_ready_handshake 离线守卫；全量169/169。
- 负向半就绪 bundle 真机：handshake ok=false failed bridge.js md.ready=false；但观察9秒仍inj-1；代码审查发现 did-start-navigation 对子 frame 也清空 attempts/increment epoch，导致重试被取消；已改为仅主 frame 重置；重新故障注入确认 boot.injectId 从 inj-1→inj-2，重试触发有效；但 inj-2 重执行已定义模块 duplicate module 顶层抛错，ready=null/md.ready=false，未达 inj3/4，仍待实现幂等重置/清理或降级策略。
- 策略修订：fail 分支查询 window.__md，仅未建立时允许自动整包重试；已建立后 handshake/模块失败不再注入，保持 ready=false/failed。坏 bundle 真机8秒后仍inj-1 failed 未重注入、未误报 ready。ADR-0023 增补修订说明。
- 预启动顶层 throw 真机：修正 retry timer 不被 nav epoch 取消、并改用目标级 __serapiInjectRetries 预算后，观察到 inj1→inj2→inj3→inj4 后停止，md=false/ready=false，有界重试通过（最多3次重试）。
- workspace bridge-status consumer：engine-sync 保存脱敏 bridgeHealth，engine-events 收 bridge-status 并 toast 失败原因/手动刷新提示；write-back save/confirm/reject 入口在 failed/timeout/degraded 时 fail-closed 返回 stage:bridge/reason:bridge-not-ready。静态守卫加入 test_bridge_ready_handshake。仍待：TM/TB 写入口统一 gate、手动重载按钮、handshake超时/导航竞态真机与 A-01 schema。

### 本分支：E352 ADR-0023 后续收尾（2026-12-22）

- main injectTimeout：bundle execute 12s、ready probe 2s、__md probe 800ms；超时返回 handshake-timeout/probe-timeout，不把 pending Promise 当 ready。
- term-editor 普通新增/编辑、quick-add 入口接 bridgeHealth gate，failed/timeout/degraded 拒绝写并 toast。
- engine-events 失败时显示可点击 Reload Engine 按钮；preload reloadEngine -> main engine:reload IPC 重置 flags/重试预算并 reload Engine。
- IPC bridge-ready 只接受已由 main handshake 校验（validated + injectId/buildId 匹配）的事件；main 校验成功后自己向 workspace 转发脱敏 bridge-ready。真机重启正常：8秒时仍在加载，再等待后 bridge ok=true/2500行/preview2500。全量 serapi 169/169、Electron contracts 通过、check_arch PASS。

### E353 reload 缓存修复

- engine:reload 清 bridgeBundle 缓存，恢复 good bundle 后无需重启 app，点击按钮可重新读取 bundle 并恢复 ready。

### 本分支：E354 ADR-0024 version/schema 契约初版（2026-12-22）

- capabilities adapter 增 contractVersion=1/protocolVersion=1/editorVersion空改unknown/capabilitiesSource=probe/schemaSupported=kind new；保留 rowIdentity schema。
- workspace bridgeHealth 保存 adapterSchema；ready 但 schema!=1 归一为 degraded/errorCode adapter-schema-unsupported；write-back save/confirm/reject 同时拒绝非1 schema。
- capabilities 测试更新；全量169/169、Electron contracts/check_arch通过。
- 补齐 capabilityEvidence per-feature probe/unavailable、min/maxProtocolVersion、statusVocabulary；term gate 也检查 adapterSchema；真机 schema=2 模拟：save stage bridge 拒绝、quick-add toast 禁用，随后恢复 ready。仍待每feature独立probe函数细化、真实13.0 fixtures（A09暂缓）。

### 本分支：E355 ADR-0025 阶段1 适配器访问基线（2026-12-22）

- 新增 tests/adapter-access-baseline.json：当前 bridge 私有 React/ProseMirror/DOM selector 访问清单，10 files / 21 occurrences（querySelector/querySelectorAll/reactFiber/reactProps/pmViewDesc/div.ProseMirror）。
- 新增 test_adapter_boundary.py 静态门禁：新文件/任一文件计数增长即失败，后续提取阶段只降不升；这是迁移台账，不声称 adapter 提取已完成。
- 新增 bridge/adapter_dom.js 唯一承担 __reactFiber$/div.ProseMirror 查询：reactFiberKey/isReactFiberKey/proseMirrorSelector/queryProseMirror/closestProseMirror；capabilities/segment_view/row_ops/new_rows/new_rows_dom/bridge 调用改走 adapter require。module-graph/bridge-scripts/esm/exports、_page_source 测试harness 登记。
- 静态门禁改为全局 private tokens 仅允许 adapter_dom.js；querySelector 行为基线降到 6 files/adapter_dom 共5+其他 等（见 baseline）。全量170/170、Electron contracts、check_arch PASS；重启真机 bridge ready/2500行/preview2500。仍待提取 DOM row table/detect/target/write 等私有选择器。
- E355 基线正则修正：原正则 querySelectorAll? 只匹配 querySelectorAl/All 遗漏 querySelector；改为 querySelector(?:All)? 后真实访问基线 8 files / 30 occurrences（此前17为低估）。门禁与基线已更正，不影响产品代码；后续提取必须从30向下。
- E355 阶段3：adapter_dom 增 query/queryAll，剩余 bridge/editor_detect/new_rows_dom/page_helpers/page_info/preview_context/row_status 的 querySelector/querySelectorAll 全改走 adapter require；基线从 8 files/30 降到仅 adapter_dom.js 8 处。更新 preview_context/row_status 测试 harness 注入 adapter。全量170/170、Electron contracts/check_arch PASS；重启真机 bridge ready、2500行、preview2500。仍待读/写领域 snapshot/command 规范化与移除 adapter require 的广泛耦合。

### 本分支：E356 ADR-0025 bounded Fiber view 提取（2026-12-22）

- adapter_dom 新增 findView（原 segment_view React Fiber hook/state/props 查找全部移入，depth50/hook40/总budget400 防 cycle/爆炸）、activeProseMirror、viewRow。
- segment_view newFindView/newActiveView/newViewRow 只调用 adapter；业务模块不再遍历 Fiber。
- 全量170/170、Electron contracts/check_arch PASS；真机重启 bridge ready、md=true、2500行、preview2500、gen2。

### 本分支：E357 ADR-0025 规范化 View snapshot/写命令（2026-12-22）

- adapter_dom 新增 anyView/viewAttrs/viewTokens/writeView：React/PM view 选择、attrs/tokens 读取、schema/tr/replaceWith/dispatch 写入全部留在 adapter；业务 segment_view 的 newAnyView/newReadSegment/newWriteSegment/newSegmentTokens 只做依赖包装。
- 写入返回稳定错误 tag attrs missing；newline_write_attrs/preview/editor tests 注入 adapter；全量170/170、Electron contracts、check_arch PASS。真机重启 ready/md/2500/preview2500。仍待写回真实 confirm 回归、row-ops DOM 命令层收尾与去 require 耦合。

### 本分支：E358 ADR-0025 native command 与依赖声明（2026-12-22）

- row_ops.api_openFindReplace 的 Ctrl+F 原生 keyboard dispatch 移入 adapter_dom.openFindReplaceShortcut(document,window)；row_ops 只调用 adapter。
- module-graph requires 为所有 adapter_dom 消费者声明依赖（bridge/capabilities/segment_view/row_ops/row_status/new_rows_dom/page_helpers/page_info/preview_context/editor_detect/new_rows）。
- 真机 adapter 提取后回归：row6 select+saveCurrentSegment(true) 返回 pendingConfirm=true，等待约6秒后 local 变 reviewer2、dirty=false、confirm token清、自动前进row7，服务端 rowStatuses reviewer2。
- 全量170/170、Electron contracts/check_arch PASS。

### 本分支：E359 ADR-0025 adapter contract/interface cleanup（2026-12-22）

- 新增 bridge/adapter-contract.json（id/version/protocol/methods/normalizedModels/private patterns）；test_adapter_contract.js 验证 owner 导出集合、consumer 单次绑定。
- 11 个消费模块顶层一次绑定 __adapterDom，移除函数内散落 require；module-graph requires 保持显式依赖。
- 测试 harness 注入 adapter；全量171/171、Electron contracts/check_arch PASS。

### 本分支：E360 文档分类整理（无行为变更）

- 当前设计类文档归入 docs/design：MOTION.md、FULL_DOCUMENT_OPS.md、BRIDGE_CONTRACT.md，旧根路径引用及 Markdown 相对链接全部更新；electron styles 注释同步。
- 新增 docs/design/README.md、docs/release/README.md 作为分类索引；根 docs/README 继续唯一总入口。根保留治理/账本/脚本测试路径契约，design=当前专题规范、release=发布分发、archive=历史，不复制第二份现行正文。
- 新增 tests/test_docs_taxonomy.py：锁定根允许清单、已移动文档仅存在design、分类README存在。全量172/172、check_arch PASS。

### 本分支：E361 ADR-0025 Fiber budget 回归修复（2026-12-22）

- 用户报告第19段三种换行tag配置后写回误报“该段已锁定”。真机查源/目标 PM view：source locked=true、target locked=false。确认写回 view 选择存在不安全回退：requestedRid findViewByRow 未命中时会选中 activeView（可能是 locked source）并在校验 rowId/segmentType 前报 locked，正是报告的错误文本。
- 修复：requestedRid 写回只在 findViewByRow 命中，或 activeView 的 rowId 相同且 segmentType=target 时使用；否则走 rowId-scoped directWrite，绝不以 source/别的行代替。
- 同时将 findView bounded 预算调为 depth60/hooks80/total4000（仍防cycle/爆炸）作为复杂真实 Fiber 的鲁棒性，新增 deep-fiber 回归；没有证据证明400是本次根因。
- 真机 showEngine 后 row19 target view found/locked=false；真实 focusTargetLine+insertTextAtTarget X+saveCurrentSegment(false) 返回 ok/wrote=true/已保存当前段；源/目标值成功写回。

### 本分支：E362 筛选取消后跳转只有100段（2026-12-22 真机）

- 原因：首次文档仅100行未滚动时 documentRowTotal/桥 total 可停在100；跳转超已知总数时原探测 windowRows[0,1] 只能验证旧100窗口，永远不能扩张，错误 toast 文档只有100段。
- 修复：jump-dialog 探测 windowRows[target-1,1]，以返回行是否包含 target 判断存在；存在才推进 total，至少保留 target，不把 fake probed total当上限；不存在提示文档没有第N段且不伪造总数。
- 真机：设置 documentRowTotal=100 后跳1500 -> total=2500、current=1500、toast已定位到第1500段；test_jump_dialog 更新通过。

### 本分支：E363 额外换行复用最后有效原文模板（2026-12-22）

- tag-write-plan extraTemplate 改为 sourceNewlines 最后一个有效换行模板；全局/项目换行规则与 mq:ch 同等有效，不再只优先 project-custom。等量仍按原文顺序逐个绑定；缺原文模板仍保留裸 newline 路径。
- test_tag_write_plan 更新：source [custom br,mq:ch] 额外第三换行复用最后 mq:ch(copyOfSource)；P0-06守卫通过。

### 本分支：E364 P0-08 写回错误脱敏（2026-12-22 真机发现）

- 真机网络离线写回失败时 toast/reason 暴露完整 memoQ URL、项目和文档 GUID/API 路径。新增 segment_api.safeWriteError：网络类异常统一 network-error；其他错误移除 URL/GUID并截断，仅返回 write ERR + 安全文本。
- 静态守卫在 test_bridge_ready_handshake。原 P0-09 失败保留 dirty/userEdited/draft 行为不变。

### 本分支 E365 P0-06 extra newline nodeType null

- 根因 memoQ tag toDOM 渲染 attrs.output=null。adapter writeView 缺失 output 归一为空串；真机 row19 额外 Enter 保存 wrote=true，服务端 4 个换行 Tag [mq:rxt br, mq:ch, mq:rxt newline, mq:rxt newline] 顺序符合 last-effective copy。

- P0 dev 矩阵汇总已写入 docs/SMOKE_RESULTS.md（含部分通过/未覆盖边界，不等同安装版 N1-N24）。

### 本分支 E366 P0-07 readOnly/tracking 策略漏读（2026-12-22 真机）

- 根因：page_api.editorState 真实返回 flags 嵌在 value.flags；write-back 只读 value.tracking/readOnly，漏掉 flags.flags，导致只读/跟踪写入策略可被绕过。
- 修复 editorStateFlags 同时兼容真实 value.flags 与旧 flat；save/confirm 与 rejectAllowed 共用。
- 真机注入真实 editorState flags.readOnly=true -> save stage policy 当前文档为只读；flags.tracking=true -> stage policy 文档已开启跟踪修改；均 wrote=false、dirty 保留，服务端无新文本。

- 根文档清理：删除纯入口 ROADMAP.md；TESTING.md 合并入 docs/PR_COLLABORATION.md §10 后删除；桌面端UI规范归档 docs/archive/1.x-pyqt/DESKTOP_UI_SPEC.md；README/CONTRIBUTING/引用同步；taxonomy守卫扩展防回根；当前测试/ADR计数刷新。

- docs 内部去重与归档：UPDATES 摘要归档（UPDATE_POLICY 唯一源）；完成的历史需求审计归档 legacy-entry；MACOS 发布步骤标注暂停；AGENT_CHECKLIST 冲突优先级/主版本修正，DEV_PITFALLS 历史快照标识；SMOKE_RESULTS 旧窗口归档 archive/smoke；README 导航收拢。

- 文档收尾：SMOKE_RESULTS 顶部归档指针更新；RELEASE_MACOS 底部判定明确仅在恢复 macOS 发布后适用，当前暂停不要求 macOS 回执。

- 文档治理：新增 AGENTS 规则 14 文档同步闭环，PR_COLLABORATION §11、AGENT_CHECKLIST §14、PR 模板 Docs impact 同步；修复全部47处历史归档 Markdown 失效链接并新增活跃/归档链接与皮套防回流守卫。

- Workspace UI 密度优化：顶栏去品牌改48px并合并低频入口；移除底部 statusbar（状态反馈迁到编辑区 footer）；右栏改为默认参考 + QA tab（QA 徽标提示）；TM 详情列表/阅读模式 + 双向真实文本差异与只看差异；左中右三栏可拖拽宽度并持久化。设计规范见 docs/design/WORKSPACE_CHROME.md，守卫 test_chrome_layout / test_hits_view / workspace-contract。

- Workspace UI 二次打磨：QA 取消 confidence/待确认分层，统一为按规则分组的全部问题清单（错误/提醒），徽标/顶部/列表同一计数，组级忽略，术语归提醒；TM 差异改为当前原文干净、TM 行统一标新增（轻青绿实心）与缺少（红色虚线），去掉行内文字徽标和顶部图例；只看差异改为差异明细列表。规范见 docs/design/WORKSPACE_CHROME.md。

- E367 确认失败反馈竞态（dev 真机回归发现）：快速失败事件早于 auto-advance 定时器时，待定 toast 会覆盖最终失败提示；仅在事务仍打开且未失败时显示待定 toast，并补 `tests/test_write_flow_guards.js` 回归。UI 后 P0 关键回归（写回/草稿恢复/额外换行/确认失败）记录见 SMOKE_RESULTS。

- UI：TM 详情折叠态高度由 `clamp(130px, 30vh, 230px)` 放宽到 `clamp(260px, 38vh, 420px)`，常见条目无需为底部摘要滚动；E368 修复账户/服务器连接页返回：welcomeBack 不再因未定义 helper 隐藏，Esc 返回工作区并收起引擎页，Ctrl+Shift+W 在连接页也返回，帮助/连接页/README 文案与行为一致，回归见 `tests/test_home_view.js`、`tests/test_hits_view.js`。

- 词典：内置 Japanese-Chinese-thesaurus 简体中文常用词库（Unlicense，来源/许可随包）；修复旧 `.memodesk` 个人库路径显示与配置迁移；全新安装可勾选 Tomoshi 全量日中词典（CC BY-SA 4.0，217,538 词条 StarDict），已有安装或本地词典时不显示该页；保留用户 StarDict 入口。详见 `docs/release/THIRD_PARTY_DICTIONARIES.md` 与 `docs/SMOKE.md` E369。**（随包常用词库部分已由 E373 撤销：常用词库移除；Tomoshi 仅显式勾选安装。）**

- E370 静默更新入口：老用户自动更新仍走 `/S` 静默安装、不弹安装器页面；在应用内更新浮层和原生“检查更新”对话框新增“同时安装 Tomoshi 完整日中词典（约 19 MB，可选）”复选框（默认不勾；已装 Tomoshi 或无静默安装包时隐藏）。勾选后主进程给安装器追加 `/tomoshi`，NSIS `customInit` 解析并在 `customInstall` 复制到用户词典目录。全新安装可选页页头改为“可选词典 / Tomoshi 完整日中词典”。已知边界：从源码仓库 `electron/dist` 直接运行 Setup 时，electron-builder 26.18 的 per-user 运行检测会误报“Serapi 无法关闭”；同一 exe 复制到下载/临时目录后安装成功，正式用户从 Release 下载路径运行不受源码目录影响。守卫：`tests/test_update_overlay.js`、`electron/tests/packaging-contract.js`、`electron/tests/workspace-contract.js`；详见 `docs/SMOKE.md` E370。

- E371 安装版词典查不到词：根因是 Windows `dist`/`dist:installer` 未重建 sidecar，安装包带的是 2026-12-16 的旧 `serapi-sidecar.exe`（不认识新词典格式与 Tomoshi）；Windows dist 脚本现统一先执行 `npm run build:sidecar`（CI 原有 release workflow 也已单独重建），并在 packaging-contract 守卫。E371 当时为旧版应用静默更新自动补装 Tomoshi 的逻辑已由 E373 撤销：Tomoshi 只由用户显式勾选安装；`/S` 不带 `/tomoshi` 时不装任何词典。安装版新 sidecar 实测 `tomoshi` ready，`食べる`、`確認`、`珍しい` 均返回词条。守卫：`electron/tests/packaging-contract.js`、SMOKE E371/E373。

- E372 完整词典弹层（owner `dictionary-view.js` / `workspace-dictionary`）：右侧词典卡片“查看全部”改为打开完整词典（不再重新查询选中词）；按来源分组渲染全部命中和同一来源的全部词条（侧车移除 `entries[:2]`/`hits[:3]` 截断，`かける` 的 5 条 Tomoshi 全部可见）。来源不使用编号或颜色区分，只保留完整来源名 + 许可标签 + 中性来源栏；主词条用明朝体/衬线体大字、释义用无衬线正文右列。加载中骨架、空态候选、失败重试三态；长释义按实际溢出提供“展开其余 N 个义项 / 收起”（逐条独立）。玻璃材质复用 workspace 的 `--panel*` token 与规则：`has-window-bg` 时 `--panel-alpha` + blur 22px saturate、dark/theme-graphite 边框阴影、`bg-edge-only`/`perf-lite` 降级；`--font-dict-head` 使用统一字体 token。Esc/遮罩/关闭按钮关闭，焦点陷阱与关闭回焦。详见 `docs/SMOKE.md` E372。

- E373 只保留 Tomoshi 可选词典（owner 仍为 `serapi_shared/assets.py` 的词典加载 + `electron/installer/installer.nsh` / `electron/main.js` 安装链）：删除仓库内 `dictionaries/ja-zh-thesaurus` 数据与声明，安装包 `extraResources` 不再带词典资源；`DEFAULT_DICTS`/`DICT_LABELS`/自动发现只保留 Tomoshi，搜索仍支持个人库与用户自放 StarDict（JSON 自定义结构仍兼容）。安装策略回到纯 opt-in：全新安装页默认不勾选；应用内更新弹层默认不勾选且仅在缺少 Tomoshi 时出现；移除 `update-choice`/旧版自动补装逻辑，旧版或静默 `/S` 更新不安装 Tomoshi。守卫：`tests/test_assets.py`、`tests/test_packaging.py`、`tests/test_release_ready.py`、`electron/tests/packaging-contract.js`、`tests/test_update_overlay.js`、SMOKE E373。

- E374 浅色柔和文字与搜索栏严格居中：文字对比度三档改为 **标准 / 柔和 / 高对比**（配置值仍为 `standard / strong / high`，旧 `strong` 直接兼容）。浅色主题下柔和档只设 `--source-ink: var(--ink)`，让原文追上标准译文的暖黑；`--ink` 不改，所以译文/标题/图标不变成近黑；深色模式保持原逻辑，高对比档保持 `#141210/#24201c` 作为无障碍上限。移除旧的浅色 `text-tone-strong` 全局 body/muted/faint 加深。顶栏 `.topbar` 从 `flex + command-wrap flex:1` 改为 `grid-template-columns: minmax(0,1fr) minmax(0,420px) minmax(0,1fr)`，crumb/command/actions 各占一列；搜索宽度仍 420px，三列等宽使搜索中心等于窗口中心（1602/1440/1361/1360/1147/1100 实测 delta 0）。守卫：`tests/test_ui_contrast_search.py`、`electron/tests/workspace-contract.js`、SMOKE E374；详见 SMOKE_RESULTS。
