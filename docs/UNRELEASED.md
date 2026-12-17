# 未发版变更

> 基线：`v2.4.1`
> 最后更新：2026-12-17
> 维护规则：**每个合入 `main` 的功能或修复，作者在同一个 PR 里加一条**。`CHANGELOG.md` 和 `docs/RELEASE_$ver.md` 只在发版时由 release manager 从本文件整理，不在这里写发布历史。

## 待发版摘要

- E310 inline assist T1：只读 ghost 壳 + 当前段 TB 术语前缀补全（C 类新功能）
- E311 inline assist T2：近形术语纠错（C 类新功能）
- inline assist S1：句级纯核心（最小句切、标准化/变量保护、保守配对、最近保存选择；C 类）

## 条目

| 状态 | 类型 | 标题 | PR / commit | 作者 | 真机/冒烟 |
|---|---|---|---|---|---|
| — | — | （2.4.1 条目已折入 CHANGELOG.md 与 docs/RELEASE_2.4.1.md，含 #216–#219 / E306–E309） | — | — | — |
| 本 PR | C 类新功能 | E310 inline assist T1：只读 ghost 壳 + 当前段 TB 术语前缀补全 | 本 PR | agent | 离线 core/controller 守卫通过；安装版待 |
| 本 PR | C 类新功能 | E311 inline assist T2：当前段 TB 近形纠错 + 精确替换片段 | 本 PR | agent | 离线 core/controller 守卫通过；安装版待 |
| 本 PR | C 类新功能增量 | inline assist S1：句级纯核心（切句/标准化/变量保护/保守配对/最近保存选择） | 本 PR | agent | 离线 core 守卫通过；无界面，待 S2 接线 |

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

### 待规划（持续有效，未排期）

- 默认自带几种换行 Tag，检测项目实际出现的种类，用户选定后项目内默认应用（用户预想，明确推迟到编辑功能稳定之后）。
