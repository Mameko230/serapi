# ADR-0016: Inline assist 层与临时建议状态

- Status: accepted
- Owner: maintainer
- Date: 2026-12-17
- Approved: 2026-12-17（用户确认接受，开做）
- Supersedes: none
- Related: [Inline assist v1 开发计划](../archive/inline-assist/INLINE_ASSIST_PLAN.md)、ADR-0013（干净文本行投影）、ADR-0015（切段仅保留本地草稿）

## Context

用户希望做一个不占空间、只在光标附近、只用键盘确认的 inline assist：同一个层里提供术语补全/纠错和跨行句级复用。两项候选来源不同，不能共享匹配算法；但必须共享 ghost 的显示、接受、关闭、IME 让路和失败关闭语义。

现有 target 编辑器把 contenteditable DOM 当真实输入值：`input`、`compositionend`、`focusout` 会把其中的文本收编进 model；普通元素里的文本也会被当作译文。因此 ghost 若写进编辑根，就会被当正文、弄脏草稿或破坏 IME 组合。现有编辑器还有自己的 Enter（建行）、Ctrl+Enter（确认）、F9（插 Tag）、Ctrl+1..9（插入命中）、上下键（移动光标）和 Escape 流程；不能把新建议硬塞进这些主流程。仓库已有“相似句”面板和按行 TM/TB hits，但前者不是 ghost、也没有可靠的句级对齐；TB 只有术语对，没有错译表或置信度。

这个功能会新增模块边界和临时状态所有权，并接入编辑器输入、选区、命中、Tag 映射和插入路径，按 `AGENTS.md` 属于 C 类。本 ADR 只定架构边界，细节行为和交付片见计划文档；ADR 为 `proposed` 时不开始实现。

## Decision

1. **新 owner，临时状态最小化。** 新建 `workspace-inline-assist` owner，承载 `inline-assist-core.js`（纯匹配、标准化、句切/配对/排序）和 `inline-assist.js`（`create(deps)` 控制器、ghost overlay、候选/收起状态和内存句级索引）。它只拥有临时的候选、遮罩和内存索引；当前 hits、segments/runs、Tag identity、草稿、输入/渲染和写回仍归原 owner。不新建第二套 Segment/Tag/store，不在 `app.js` 写业务逻辑。新模块走现有 module graph、index script、module owner 与 contract 登记。

2. **Ghost 必须在编辑根外。** 建议层是 `.b-target-editor` 外的绝对定位只读 overlay，`pointer-events: none`，不聚焦、不改变布局。显示 ghost 不写 contenteditable、不进 model、不置 dirty、不写草稿；只有用户按 Tab 接受才通过现有文本/token 插入路径产生普通用户编辑。输入、选区、组合、失焦、滚动、切段、rowId/命中代次变化都必须关闭或校验候选；失败关闭，不缓存跨段候选。

3. **两个独立 provider，共享生命周期。** 术语 provider 只消费当前段有效 TB hits，做当前片段前缀补全和有界字面近形纠错；v1 不查全局术语库。句级 provider 只读当前文档更小段号、当前会话已加载、服务器已保存 target，在模块内维护按文档失效的临时句级索引。v1 用最小句切分和保守同序号配对，只做归一化后完全相等，不引入通用对齐模型、不自动扫描全文、不跨文档、不持久化。

4. **变量与 Tag 不做等价归一。** 变量/占位符按字面相等，不归一化或替换；Tag 不属于文本匹配键，也不改 canonical Tag 模型。句级候选的 token 只能按当前原文 occurrence 映射；映射通过的原 Tag 可以插入并使用当前原文的身份，映射不通过的 Tag 不插入并明确计数提示，绝不把旧 tag 直接搬入或制造当前原文没有的 tag。换行与实义 Tag 的写回安全继续由现有守卫、write plan 和 QA 负责。

5. **接受键与 IME 边界是显式的。** 只有 ghost 可见时消费 `Tab`（接受）和 `Esc`（关闭当前 ghost）；无 ghost 时不改变原键盘行为。继续输入、光标移动、失焦、滚动、切段也自然收起，Esc 只是可选关闭。IME 组合期间不显示、不计算、不接受、不拦截；`compositionend` 收编后再评估。仅折叠光标、可编辑目标、当前 rowId 可用时接受。接受不自动保存、不自动确认、不直接调用写回。

6. **数据流保持本地、无新增目的地。** v1 只读当前段及当前会话已加载的本地/编辑器内容；不新增网络目的地、外部 API、遥测、正文日志、持久化文件或 localStorage key。句级索引是内存临时状态，文档切换即清空。全局术语库、候选列表、旧相似句面板退役和任何内置对齐模型都不在本 ADR 的 v1 中，另立 ADR。

## Consequences

- 正面：ghost 不污染 DOM/model/IME；接受动作完全复用现有编辑和写回安全边界；两项候选可独立实现、独立测试，术语交付不被句级对齐拖住；没有新的持久化数据或外发面。
- 代价：要新增 owner 登记、依赖注入、keydown/选区/IME 事件接线与守卫；句级只用保守配对，会漏合句、拆句和调序；近形纠错只做字面近似，会漏语义错译并可能误提示；带 Tag 的旧句会跳过不能映射的 Tag，用户仍需按现有 QA/F9 补缺失 Tag。
- 旧相似句面板 v1 不动，因此短期存在两个相似句入口；待 ghost 安装版验收后另开 PR 决定是否退役，不在本次顺带删除。
- 计划不改变写回、确认、权限、存储 schema 或发布通道；实现必须先过离线/contract，再按 SMOKE 条目做安装版验证，未真机前不写“已通过”。
- 回滚：ADR 未被接受时不实现；实现后若需撤回，停用新模块接线并回退相关接线/测试；无数据库、草稿 schema 或迁移要回滚，v1 不改变既有持久化格式。

## Guards

- 计划中的纯函数守卫：`tests/test_inline_assist_core.js`（前缀/近形分档、片段边界、当前源术语、TB 顺序、最小句切、变量字面保护、Tag 不参与文本 key、句数不等拒绝、旧 target 同序号取句、最近保存排序、术语优先）。
- 计划中的控制器守卫：`tests/test_inline_assist.js`（overlay 不进 contenteditable、显示不置 dirty、Tab/Esc 仅 ghost 可见时拦截、补后缀/替换/整句插入、输入/选区/失焦/滚动/切段收起、IME 不显示不拦截、rowId/命中代次失效关闭、部分 Tag 映射跳过）。
- 现有相关守卫必须保持：`tests/test_editor_input.js`、`tests/test_editor_actions.js`、`tests/test_editor_insert.js`、`tests/test_target_edit.js`、`tests/test_e283_write_guards.py`、`tests/test_e290_reconcile.py`、`tests/test_clean_text_projection.js`、`tests/test_newline_runs.js`、`tests/test_tag_write_plan.js`。
- 实现时登记 `docs/FEATURE_GUARD_INDEX.md`、`docs/UNRELEASED.md`、`docs/SMOKE.md`（新增 inline assist 编号）；按需登记 `docs/BUGS.md`/`docs/SMOKE_RESULTS.md`。`docs/P0_GUARD_INDEX.md` 按碰到的 P0-03/P0-06/P0-05/P0-09/P0-08 更新，失败路径不冒充通过。
- 相关设计边界见 [Inline assist v1 开发计划](../archive/inline-assist/INLINE_ASSIST_PLAN.md)。
