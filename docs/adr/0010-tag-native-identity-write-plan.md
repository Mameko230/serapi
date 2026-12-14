# ADR-0010: Tag 原生实例身份、单一写回计划与显示投影

- Status: accepted
- Owner: maintainer
- Date: 2026-12-14
- Supersedes: none（补充 ADR-0001）
- Approval: 用户于 2026-12-14 确认四项核心决策，并再次确认项目级换行、异构顺序与明确额外副本后授权实现、验证和通过 PR 合入

## Context

Tag 的语义身份当前由 name、semanticType、display 和规范化 attributes 构成；memoQ 原生 symbol 的 output/NumID、occurrence 和顺序不在唯一身份中。workspace hydration 与 bridge `sourceTagFor()` 会分别推断 source Tag，重复同形 Tag 可能在不同阶段匹配到不同实例。序列化、F9/剪贴板和写回之间也可能丢失原生编号。

现有 readback 主要比较排序后的语义 key，不能充分证明 occurrence、顺序、output/NumID 和完整原生属性一致。view/direct 写回入口存在重复转换；显示规则保存会触发完整编辑器渲染和重复 canonicalize/配对扫描。

本决定触及 workspace、bridge、canonical Tag、P0-06/P0-09 和真实写回验真。目标是在不放宽现有权限、Tag 原子选区、换行、rowId、失败保留草稿和服务器验真语义的前提下，使编号与键值可证明对应，并将热路径冗余转换、匹配和整树渲染次数降低至少 50%。

## Decision

### 1. 一个 canonical token 持有两种身份

`electron/workspace/tag-core.js` 继续是唯一 canonical Tag 工厂，不新增第二套 Tag/Segment/store 模型。

- 语义身份：name、semanticType、display、canonicalAttributes；只用于语义比较、规则和显示。
- 原生引用 `nativeRef`：memoQ 原始 symbol、output/NumID、完整属性、source occurrence 和顺序；用于写回与严格验真。
- DOM pill 仍只保存稳定 `data-tag-id`；registry 持有 token。F9、剪贴板、序列化、写回均从 registry 获取同一引用，不靠显示文本再次猜配。
- `nativeRef` 是运行时引用，不改变现有 v2 rules/draft 持久化 schema。

### 2. 原生对应关系必须唯一且可验证

- 每个目标 Tag 必须能绑定明确的 source occurrence；F9/命中插入只能使用原文存在的原生 Tag，保持现有原子选区和“原文没有的不写入”约束。
- 重复同形 Tag 使用确定性的 source occurrence 对应，不再由不同模块分别按 name/display 猜测。
- 无法唯一对应、数量/配对不合法、原生属性不完整或 readback 不一致时，拒绝写回或报告失败并保留草稿；不得静默替换、宽松降级或伪造成功。
- 旧草稿、TM/TB 与旧 token 在运行时恢复引用；只有唯一语义匹配才可恢复，歧义时保留编辑但阻止写回并说明原因。

### 3. 单一 write plan

依赖方向为：

```text
canonical tokens / registry
  → 一次性结构、权限与 rowId 校验
  → write plan（稳定的 Tag nativeRef 序列）
  → view 或 rowId direct 传输
  → memoQ 写入
  → 逐 occurrence readback 验真
```

workspace 负责形成唯一写回计划；bridge 消费计划，不再二次决定 Tag 身份。view/direct 共享转换核心，只保留传输方式差异。权限检查、真实 rowId、服务器返回、readback 和失败保留内容均不可因性能优化删除。

readback 至少验证 Tag 数量与顺序、source occurrence、output/NumID、完整原生属性及成对开闭关系；纯文本与既有状态规则保持原语义。

真机确认 memoQ 行 API 的 `attributes` 是数组，ProseMirror 是同属性的 name-keyed object；两者只能在 bridge 视图边界转换，禁止把数组下标写入 PM 属性名。行 API 响应还可能省略 output/NumID：view 路径在服务器响应后合并 PM 的原生编号再严格验真；direct 路径只允许忽略响应中缺失的编号字段，顺序、已返回编号、canonical identity 与完整原生属性仍逐项严格比较，不回退排序语义 key。

### 4. 显示规则是独立 projection

```text
canonical identity + tag rules → pill 样式/显示投影
```

新增、编辑、快速新增规则只改变视觉投影，不创建 memoQ Tag、不改变 nativeRef、不自动写回。更新应局限于受影响 pill，保持光标、选区与草稿；不得为刷新样式执行完整 `renderEditor()`。

### 5. 项目级换行与有序原生身份

全局只内置空键值 `mq:ch` 换行；`\n` 是同一语义的文字表现，不是另一种原生 Tag。`<br>` 等其他换行必须由当前“服务器＋项目”的 Tag 方案显式定义，不得由旧全局 `serapi:tagRules` 或 `display=br` 隐式升级。旧全局自定义规则只在用户点击“导入到本项目”后复制为项目规则，不自动扩散，也不再直接参与显示。

原始 run 中的换行必须保留原生 token/symbol；视觉换行只是 projection。workspace 在写回前按译文视觉顺序消费原文换行队列，并把每个换行恢复为带 `nativeRef` 的 canonical `t:tag`。因此原文为 `<br> → mq:ch` 时，两次换行严格写回同一顺序，bridge 不再按 name/display 另选换行。

原文范围外的 Enter 不弹窗：默认复制原文中最后一个由当前项目显式定义的换行类型；没有项目自定义换行时复制原文 `mq:ch`。原文没有可用模板时不得伪造原生身份，保留草稿并拒绝写回。上例的第三次换行因此是 `<br>` 的明确额外副本，最终为 `<br> → mq:ch → <br>`，不重排前两项。

### 6. 明确额外副本与未知重复

用户从有效原文或已绑定译文 Tag 复制时，剪贴板 token 必须保留完整 `nativeRef`，并标记 `copyOfSource`。额外副本共享被复制实例的原生编号和键值模板，但不消耗 source occurrence；F9 仍只选择全局第一个尚未使用的原文 occurrence，不生成额外副本。

`copyOfSource` 不是语义白名单：只有 sourceIndex、完整原生 symbol 与当前原文精确匹配时才有效，且不能使其他无证据 token 获得身份。外部粘贴、旧草稿或未知重复无法证明来源时继续无编号、零 PUT 并保留草稿。readback 对额外副本仍逐项验证数量、视觉顺序、canonical identity、编号和完整属性，但不要求 copy 与首份的 source occurrence 唯一。

`nativeRef.sourceIndex` 统一表示原始 source Tag 序列的零基索引，普通 Tag 与换行共用同一坐标；bridge 只消费该写回计划。旧运行时引用只有完整原生 symbol 同时匹配时才可按旧普通 Tag 坐标兼容恢复，禁止仅凭索引放行。

### 7. 性能验收与实施顺序

先记录相同操作的 canonicalize/序列化、source 匹配、配对扫描、整树渲染和同步写回阶段计数。目标为热路径冗余转换、匹配与整树渲染次数合计至少下降 50%，不承诺未经测量的绝对延迟。

按独立 PR 实施：

1. 失败表征与计数基线；
2. canonical nativeRef 与运行时兼容；
3. 单一 write plan 与严格 readback；
4. 规则局部 projection 与缓存。

行为保持重构与功能/API 接线分开提交。每个阶段运行针对性测试、全部离线门禁和相关真实 memoQ 冒烟；未验证的 P0 行为不得宣称已修复。

## Consequences

- 重复同形 Tag 的编号、属性和 occurrence 可由同一条链路追踪，消除双重猜配。
- 旧数据遇到歧义时会更明确地阻止危险写回，而不是尽量猜测；这是有意的安全行为变化。
- registry 需要维护原生引用生命周期；运行时恢复增加少量初始化工作，但热路径不再重复匹配。
- 严格 readback 可能暴露过去未被发现的 server 规范化差异，必须按真实 fixture/真机证据处理，不能放宽为排序后语义比较。
- 若某阶段验证失败，revert 对应 PR；ADR-0001 的语义 key 仍保留，可独立回退显示 projection 或 write plan 接线。

## Guards

- `tests/test_tag_core.js`
- `tests/test_tag_identity.js`
- `tests/test_tag_write_plan.js`
- `tests/test_f9_occurrence.js`
- `tests/test_tag_profile.js`
- `tests/test_tag_projection.js`
- `tests/test_editor_dom_core.js`
- `tests/test_newline_runs.js`
- `tests/test_newline_write_attrs.js`
- `tests/test_newline_tags.py`
- `tests/test_workspace_lines.py`
- `electron/tests/workspace-contract.js`
- `docs/P0_GUARD_INDEX.md` P0-06、P0-09
- `docs/SMOKE.md` 既有 Tag/写回条目及本轮新增脱敏条目
