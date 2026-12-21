# ADR-0017: Inline assist v2 的上下文句级续写与 TM 精确候选

- Status: accepted
- Owner: maintainer
- Date: 2026-12-18
- Approved: 2026-12-18（用户 grilling 确认）
- Supersedes: none
- Related: [Inline assist v2 计划](../archive/inline-assist/INLINE_ASSIST_V2_PLAN.md)、[ADR-0016](0016-inline-assist-layer.md)、[ADR-0013](0013-clean-text-line-projection.md)

## Context

v1 已由用户在安装版验证通过，但能力刻意保守：术语只用当前段 TB hits；句级只用当前文档已有内存的服务器已保存旧段，源句完全相等且句数相同；同一时刻一条 ghost，无模糊/模型。用户希望 v2 “更智能”，同时保留本地、可解释、低误报、不新增网络或模型边界。

可直接利用的现有数据还有：用户已输入的 target 前缀、当前光标所在的句级上下文、当前段已返回的 TM hits（含原本来自其他文档的 TM）。v2 需要把这些数据用于更准确的单条建议，并区分“完全复用”“前缀续写”“相似”等不同可信程度。

## Decision

1. **继续归 `workspace-inline-assist` owner**。v2 的候选来源/上下文/排序/说明等纯逻辑拆到同 owner 的 helper 文件，controller 只拥有临时 ghost 状态并复用现有插入路径；新增文件按仓库规则登记 module-graph/index/owner/守卫。不新增第二套 Segment/Tag/store，不在 `app.js` 写业务逻辑。
2. **第一片只做 A+D**：句级整句前缀续写、当前段已有 TM hit 的精确候选、光标上下文约束、主建议排序及来源/匹配原因说明。仍是一条只读 ghost、`Tab` 接受、`Esc` 关闭，不自动保存/确认/写回。
3. **句子前缀续写**：以当前目标句从句首/硬换行后到光标前的完整文字为前缀；只有字面前缀匹配的候选才显示后缀，`Tab` 只插缺失后缀。未匹配的非空输入不得回退到整句复用；继续输入/退格时按新前缀重算或收起；只有纯文本候选参与第一片前缀续写，带 Tag 候选只保留 v1 整句复用。
4. **上下文约束**：句级候选必须对应光标所在目标句；目标句为空或多个源句候选无法唯一对应时，不主动弹任意源句建议。句界沿用最小句切分与 v1 的保守句序配对，不引入模糊对齐。
5. **TM 精确候选**：仅当前段有效、type 为 TM、`hit.src` 经同一规范化后与当前源句完全相等、`hit.tgt` 非空的 hit 进入产品候选；来源展示已有 TM 名/命中率（仅作匹配率，不作正确概率），含 Tag 时走现有 source occurrence 映射/跳过规则。非完全相等 TM hit 只进离线评测，不直接显示。
6. **固定优先级**：术语前缀/近形（v1） > 句级前缀续写 > 同文档旧段完全复用 > TM 精确命中 > 高相似候选（仅评测通过后）。同优先级按质量/相似度、再按较新旧段或原 hits 顺序。ghost 元信息只显示类型、来源、可验证匹配原因，不显示伪置信度百分比。
7. **B/C 只离线评测**：更灵活句级对齐、高相似模糊复用先以合成/脱敏评测集验证，不默认进入产品 UI；启用需另行过门禁并更新 ADR/计划。旧“相似句”面板保持不动，仅复用其离线算法作评测起点。
8. **数据边界**：继续本地确定性、无模型/嵌入/LLM/云端 API/遥测/正文日志/新持久化；不新增全文扫描、全局术语库查询或跨文档历史检索；只读当前会话已有 hits、已加载且服务器已保存的较小旧段、当前段和选区。
9. **评测先于实现**：先建 60 条合成/脱敏评测，日中与中日均有，绝不提示集 0 误报、覆盖提升、不回归 v1、p95 额外耗时控制在几毫秒量级（目标 ≤5ms，按实测校准）。不采集用户真实接受日志。

## Consequences

- 正面：覆盖更多来自已有 TM/已加载旧段和用户当前输入；建议与光标上下文、来源和匹配原因一致；不会因引入模型或全量扫描改变性能/隐私边界。
- 代价：严格上下文/前缀规则可能减少 v1 中“任意源句匹配”的主动建议；TM 只支持精确源句时覆盖率有限；模糊/灵活对齐仍受门控，可能需要独立评测和设计。
- 回滚：v2 为独立切片，可停用新增候选来源/前缀续写接线并回退相关文件；不涉及存储 schema、草稿、Tag 或写回迁移。

## Guards

- 纯函数：`tests/test_inline_assist_core.js`（或 v2 同 owner helper 测试）覆盖上下文对应、整句前缀、退格/未匹配不回退、TM 精确准入/规范化、排序及来源说明；带 Tag 不参与前缀续写。
- 控制器：`tests/test_inline_assist.js` 覆盖输入重算、Tab 只补后缀、来源/原因字段、残留清理、IME/选区/锁定/命中失效边界、不新增持久化。
- 合成评测：60 条日→中/中→日场景，先测 v1 基线，再测 v2 第一片和 B/C 候选；绝不提示集 0 误报，覆盖不回归 v1，p95 额外评估耗时以实测为准。
- 现有 `tests/test_inline_assist_core.js`、`tests/test_inline_assist.js`、`tests/test_editor_input.js`、`tests/test_editor_actions.js`、`tests/test_clean_text_projection.js`、`tests/test_tag_write_plan.js` 不得回退；实现后全量门禁与 Electron contracts 通过。
- 证据记账：实现 PR 更新 `docs/UNRELEASED.md`、`docs/FEATURE_GUARD_INDEX.md`，必要时 BUGS/SMOKE；v1 E310–E312 已由用户确认安装版通过（2026-12-18）。
