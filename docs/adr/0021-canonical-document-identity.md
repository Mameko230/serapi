# ADR-0021: Canonical 文档身份、单一代次与草稿键迁移

- Status: proposed
- Owner: maintainer
- Date: 2026-12-22
- Supersedes: none
- Amends: ADR-0014 §3（generation 闸门）；ADR-0004 旧草稿键兼容

## Context

ADR-0014 已规定 engine-sync 持有内存态 document generation，且任何跨文档异步结果必须走同一个 generation 闸门。后续 E334 给写回、确认、watchdog、filter、virtual、preview、progress 等路径补了 generation/token 守卫，但文档身份本身仍不统一：

- `engine-sync` 的 `docChanged` 直接用原始 URL 字符串比较；预加载的 URL、host info URL、当前 URL 只要尾部斜杠/query/hash/编码不同，就可能被当成另一个文档。
- 草稿键 `serapi:draft:v2:<encoded raw URL>:<rowId>:<srcLen>` 用原始 URL 做长期身份。同一个文档因为 URL 规范化差异会产生不同草稿空间。
- 其他路径有的按规范化 pathname 比较，有的按 generation，有的按 requestId/token；身份门存在第二套语义。
- A→B→A 快速切换时只比 URL 又会把旧 A 响应误认成新 A；必须同时绑定单调 generation。
- 草稿是跨重启的本地用户内容，不能因迁键丢失；真实 URL/GUID 不得进入日志、fixture 或报告。

本 ADR 只统一文档身份与代次，不改变 rowId 是否是 opaque string（由后续 A-02 ADR 决定），也不改变状态/Tag canonical model。

## Decision

### 1. 一个 canonical document key

engine-sync 暴露只读 `documentIdentity`：`{ docKey, generation }`。

- `docKey` 是从当前 engine URL 推导的稳定 canonical key：同源 + 规范化 pathname（去掉尾部 `/`；忽略 query/hash；必要的百分号编码统一）；无法解析的 URL fail-closed，不回退到 `"current-document"` 之类可碰撞常量。
- 真实 `docKey` 只在内存和本地 storage key 派生使用，不写日志/报告/fixture；需要展示只显示脱敏 hash 或段号。
- 同一 canonical `docKey` 的 URL 别名（尾斜杠、query、hash、等价编码）视为同一文档，不触发文档切换。
- canonicalization 函数只有一个纯实现（persistence/identity helper），engine-sync、draft store、progress/preview gate 消费同一结果，不再各自写 URL 比较。

### 2. generation 仍由 engine-sync 单一 owner 产生

- 文档内容/会话实际替换（打开另一文档、强制重新载入当前文档、文档关闭）只递增一次 `generation`；同文档普通刷新不递增。
- 所有异步写当前模型/UI/状态的结果使用 `{docKey, generation}` 双校验：同 docKey 但旧 generation 也必须丢弃；同 generation 但 docKey 不同不可能成立，视为失效。
- 修改包括但不限于：save/confirm/reject ack、watchdog、generic row-action-result、filter preflight、virtual block、remote row patch、preview push/pageMeta/nativeProgress、detail/tagProfile/QA/TM/TB 异步结果。已使用 request token/localSeq 的路径继续保留深度防御，但最终写当前状态前仍检查同一代次。
- 禁止再用原始 URL 字符串直接充当 generation；URL 只用于推导 docKey。

### 3. 草稿存储身份

- 新草稿键为 v3：`serapi:draft:v3:<hash(canonical docKey)>:<rowId>:<srcLen>`；hash 仅压缩/脱敏，不参与语义判断，语义身份仍是 canonical docKey。
- generation 不进入草稿键：同一文档重新载入/重启后草稿仍可恢复。
- 草稿 payload 增加可选 `docKeyHash` 供一致性校验；缺失时由键提供。不得把真实 URL/GUID 写入 payload。
- 旧 v2 键保留“读迁移”兼容：首次打开该文档时，扫描/匹配 v2 键中 raw scope canonicalize 后等于当前 docKey 的项，迁到 v3 键；成功写入 v3 后才删除旧键。无法证明归属的旧键不自动认领、不删除。
- legacy unscoped `serapi:draft:` 键维持 E334 策略：不自动恢复，保留原数据。

### 4. Draft identity 是文档级，不是代次级

- 文档切换不向新文档恢复本地编辑（维持 E334/E337）。
- 草稿查询、待恢复提示、清除/保存、跨标签恢复全部只接受当前 canonical docKey 的 v3 键；不因 generation 变化把同一文档的草稿判为别人的草稿。

### 5. 统一接线与 owner

- 唯一 canonical identity 计算与 generation 读取通过 engine-sync 暴露的只读 getter；app.js 只做 deps 接线。
- Draft store/persistence helper 只接收显式 document key，不直接读全局 location/currentDocumentUrl。
- 不在本 ADR 新建 document-session 模块或迁移状态所有权；后续若迁移，保持接口 `{docKey,generation}` 不变。

## Consequences

- 同一文档的 URL 尾斜杠/query/hash 不再引起 generation 乱增、重复 reset/恢复、草稿空间分裂。
- A→B→A 快速切换仍由 generation 区分，不依赖 URL 相等。
- v2→v3 迁移增加一次性本地扫描/复制成本；必须在旧键删除前确认 v3 写入成功，失败则保留旧键。
- 所有异步路径需要审查并统一到双校验；这是跨模块 C 类改动，必须单独 PR、先契约测试后逐路径迁移。
- 不改 rowId 形态；A-02 opaque rowId 仍后续独立处理。

## Alternatives considered

- 继续用原始 URL 精确比较：无法消除同一文档别名和长期草稿键分裂，否决。
- 只用 generation 做草稿键：重载后 generation 变，草稿丢失，否决。
- 只把 URL 规范化而不迁 v2 草稿：会丢现有可恢复草稿，否决；必须读迁移。
- 顺便把 rowId 改 opaque string：范围过大且需独立 ADR，留作 A-02。

## Guards

- 纯 canonicalization 表单：尾斜杠、query、hash、大小写/编码、无法解析 URL fail-closed；不得在断言消息打印真实 URL。
- engine-sync 身份测试：同文档 URL 别名不递增 generation、不 reset；真实换文档只递增一次；强制 reload 当前文档明确递增一次。
- A→B→A：旧 A 的 progress/pageMeta/preview/ack/filter/virtual/detail 等响应到达时，即使 docKey 又等于 A，generation 不同也必须丢弃。
- 草稿迁移：v2 当前文档键可迁 v3；v2 其他文档/不可证明归属键不认领；v3 写失败保留 v2；迁移成功后重复打开无重复迁移。
- 回归：E334/E337/E341/E344/E346/E347 的现有守卫与 SMOKE 全部保留；新增 v2→v3 草稿恢复真机检查。
- 本 ADR proposed 时不得按此改运行时代码；获批 accepted 后才开始实现 PR。
