# Inline assist v2 评测集与 v1 基线（2026-12-18）

> 范围：仅评测集、运行器与 v1 基线，不代表 v2 已实现。  
> 计划与门禁：[INLINE_ASSIST_V2_PLAN.md](INLINE_ASSIST_V2_PLAN.md)；架构：[ADR-0017](adr/0017-inline-assist-v2-contextual-suggestions.md)。

## 数据

- `tests/fixtures/inline-assist-v2/eval-cases.json`：`synthetic: true`，60 条合成/脱敏样例；
  - **30 条应提示 / 30 条绝不能提示**；
  - **30 条 日→中 / 30 条 中→日**；
  - 场景包括：术语前缀、近形纠错（阈值内外）、同文档精确复用、句级前缀续写、TM 精确命中、光标上下文、无精确前缀/整句回退边界、变量/句数不匹配、dirty/未保存行、非精确 TM、带 Tag 候选不参与前缀续写等。
- 每条 case 只含合成文本、`trigger`（`typing` / `entry`）、当前目标光标前文本、当前段号和旧段/hits 数据；不含真实项目、正文、URL 或 GUID。
- 所有中文目标串均只用于评测；评测不写任何文档或用户数据，也不产生遥测。

## 运行

```powershell
node scripts/eval_inline_assist_v2.mjs --mode v1
```

运行器在 Node `vm` 中加载 `electron/workspace/inline-assist-core.js`，用 v1 真实的
`termPrefixCandidate` / `nearTermCandidate` / `sentenceReuseCandidate` 做候选判断：

- `trigger: typing` 只走 v1 的术语前缀/近形路径（与 v1 `onInput → evaluate` 一致）；
- `trigger: entry` 只走 v1 的 `sentenceReuseCandidate`（与 v1 进入段时的句级路径一致）；
- `saved:false` 的行不进入句级语料；这是 v1 controller 注入前已做的过滤。

评测分数按 expected 的 kind / targetText / suffix（句级再核 rowNo）逐项比对；
`sentence-continuation` 与 `tm-reuse` 是 v2 新类型，v1 尚不认识。

## v1 基线结果（2026-12-18）

```text
correct            40 / 60
positiveHits       16 / 30   coverage 0.5333
positiveMisses     14
negativePasses     24 / 30
falsePositives     6
precision          0.7273
```

| 类别 | 正确 / 总数 | 说明 |
|---|---:|---|
| term-prefix | 6 / 6 | v1 术语前缀全通过 |
| term-correct | 4 / 4 | v1 近形纠错阈值内全通过 |
| sentence-reuse | 6 / 6 | 单句完全复用通过 |
| sentence-continuation | 0 / 6 | v1 无输入前缀续写路径 |
| tm-exact | 0 / 4 | v1 未把当前段 TM 精确 hit 作为句级候选 |
| context-reuse | 0 / 4 | v1 不看光标上下文：返回了最新旧段的其他句候选 |
| term-negative | 4 / 4 | 错前缀/源术语缺失不提示 |
| term-correct-negative | 4 / 4 | 短词/超阈值不提示 |
| context-negative | 0 / 6 | v1 的任意源句复用误报：多句为空/不匹配/映射不明时仍提示 |
| prefix-negative | 6 / 6 | v1 在 typing 路径本就不会给句级回退 |
| boundary-negative | 10 / 10 | 变量/句数不匹配、dirty 行、非精确 TM、带 Tag 不进前缀续写均不提示 |

基线解读：

1. 14 条正例漏报来自 v2 才有的前缀续写、TM 精确候选和上下文选择；
2. 6 条误报全部来自 v1 不区分光标上下文——当前段多句、目标句为空或当前上下文句无候选时，
   v1 仍按“最新旧段/任意源句”弹建议；
3. 基线是 **v1 候选能力的真实记录**，不把 v2 应新增的能力当成 v1 bug；目标仍是第 5 节门禁：
   绝不提示集新增规则 0 误报、覆盖提升、v1 已正确场景不回归。

## 守卫

- `tests/test_inline_assist_v2_eval.js`：固定 60/30/30/30/30 结构、`synthetic:true`、字段完整性和 v1 基线分数；纳入 `tests/run_all.py --full`。
- `scripts/eval_inline_assist_v2.mjs`：当前仅 `--mode v1`；v2 实现 PR 再加 `--mode v2` 并验证同一评测集。
- 基线数据/运行器不改变产品行为，不改 inline assist 现有测试和 v1 安装版验证状态。
