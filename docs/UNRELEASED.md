# 未发版变更

> 基线：`v2.5.0`
> 最后更新：2026-12-18
> 维护规则：**每个合入 `main` 的功能或修复，作者在同一个 PR 里加一条**。`CHANGELOG.md` 和 `docs/RELEASE_$ver.md` 只在发版时由 release manager 从本文件整理，不在这里写发布历史。

## 待发版摘要

（无）

## 条目

| 状态 | 类型 | 标题 | PR / commit | 作者 | 真机/冒烟 |
|---|---|---|---|---|---|
| — | — | （2.5.0 条目已折入 CHANGELOG.md 与 docs/RELEASE_2.5.0.md，含 #222–#250 / E310–E325） | — | — | — |
| 待发版 | P0 修复（C 类） | E326/E327（ADR-0019）：保存后拒绝事务、显式 rowId/真实回执、确认 watchdog 作废 | 本分支 | agent | 离线守卫通过，待真机 |
| 待发版 | 新功能（C 类） | E328/ADR-0018：inline assist V3-lite 会话全文快照、句级对齐组（含合拆句）、字面相似、后段二级来源与纯文本替换式续写 | 本分支 | agent | 离线守卫/合成评测通过，待真机 |
| 待发版 | Bug 修复（A 类） | E329/E330/E331：V3-lite 全文快照改分页加载/逐页释放，修正真实 `scanRows`/`windowRows` 扁平 runs 与末页边界 | 本分支 | agent | dev 真机 MTPE 切换/续写通过，待安装版 |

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
