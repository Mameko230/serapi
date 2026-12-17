# 未发版变更

> 基线：`v2.4.1`
> 最后更新：2026-12-17
> 维护规则：**每个合入 `main` 的功能或修复，作者在同一个 PR 里加一条**。`CHANGELOG.md` 和 `docs/RELEASE_$ver.md` 只在发版时由 release manager 从本文件整理，不在这里写发布历史。

## 待发版摘要

- E310 inline assist T1：只读 ghost 壳 + 当前段 TB 术语前缀补全（C 类新功能）
- E311 inline assist T2：近形术语纠错（C 类新功能）
- inline assist S1：句级纯核心（最小句切、标准化/变量保护、保守配对、最近保存选择；C 类）
- E312 inline assist S2：进入译文即查句级复用、完整译文 token 插入与 Tag 跳过提示（C 类新功能）；inline assist v1 四片离线就绪，安装版待
- E313 状态/详情同步声明、跨文档状态隔离与 Ctrl+S 已确认段状态刷新（B 类缺陷修复）

## 条目

| 状态 | 类型 | 标题 | PR / commit | 作者 | 真机/冒烟 |
|---|---|---|---|---|---|
| — | — | （2.4.1 条目已折入 CHANGELOG.md 与 docs/RELEASE_2.4.1.md，含 #216–#219 / E306–E309） | — | — | — |
| 本 PR | C 类新功能 | E310 inline assist T1：只读 ghost 壳 + 当前段 TB 术语前缀补全 | 本 PR | agent | 离线 core/controller 守卫通过；安装版待 |
| 本 PR | C 类新功能 | E311 inline assist T2：当前段 TB 近形纠错 + 精确替换片段 | 本 PR | agent | 离线 core/controller 守卫通过；安装版待 |
| 本 PR | C 类新功能增量 | inline assist S1：句级纯核心（切句/标准化/变量保护/保守配对/最近保存选择） | 本 PR | agent | 离线 core 守卫通过；无界面，待 S2 接线 |
| 本 PR | C 类新功能 | E312 inline assist S2：句级 ghost、进入触发与整句 token 插入；v1 四片离线就绪 | 本 PR | agent | 离线 core/controller 守卫、Chrome headless DOM smoke 通过；安装版待 |
| 本 PR | B 类缺陷修复 | E313 恢复状态/详情同步绑定、跨文档状态隔离、保存后左栏状态刷新 | 本 PR | agent | 离线 155/155、Electron 12/12、check_arch PASS；dev/安装版待 |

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

### 待规划（持续有效，未排期）

- 默认自带几种换行 Tag，检测项目实际出现的种类，用户选定后项目内默认应用（用户预想，明确推迟到编辑功能稳定之后）。
