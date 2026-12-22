# ADR-0025: memoQ DOM/ProseMirror/React 适配器隔离（A-03）

- Status: accepted
- Owner: maintainer
- Date: 2026-12-22
- Supersedes: none
- Amends: ADR-0022 row adapter；ADR-0024 schema/capability contract

## Context

当前 bridge 中大量 memoQ 私有实现细节与业务 API 混在一起：__reactFiber$ 遍历、ProseMirror view/state、DOM selectors、row table、editor flags、target token 读写、confirm/reject 等分散在 bridge.js/new_rows/rows_runtime/tag 相关模块。memoQ 升级 React/ProseMirror 或改 class/层级会同时打断检测、读取、写回、状态与测试，成本高且难定位。A-01 已有 contract manifest，A-08 已有 handshake，但私有 DOM 耦合仍未收口。

## Decision

### 1. 唯一 adapter 层拥有私有实现知识

- 新增/整理 build-in bridge adapter 边界（按领域拆小模块而非单个巨型 adapter）：editor-detect、rows-dom、editor-fiber、target-dom、write-dom、row-ops-dom。
- 只有这些模块可以读 __reactFiber$/__reactProps$、ProseMirror view、memoQ 私有 DOM selector、EditorState flags、memoQ 内部事件。
- 业务模块（bridge.js、rows_runtime、rows_api、tag_identity、workspace）只消费稳定 adapter API/规范化 snapshot；不得 import/读取 React fiber 或 memoQ selector。
- workspace 无 DOM 访问之外的 memoQ 私有依赖；现有 workspace DOM 仅是 Serapi 自己的 UI。

### 2. 规范化快照/命令契约，不暴露私有对象

- 读：detect() -> editor kind；readRowTable() -> RowRef/rowNo 等；readActiveEditor() -> {rowId,source,target,tags,status,locked,tracking,readOnly} 规范化值；write adapter 接受规范化 target tokens/command intent。
- 禁止把 React fiber、ProseMirror state/view/raw node 返回给业务层或跨 IPC 传输；adapter 内部临时引用不可外泄。
- 写命令经 adapter 的 writeTarget/confirm/reject/lock/rowStatus 等方法，由 adapter 负责 memoQ 原生命令/API 或 DOM 事件；业务层不 dispatch 私有事件。

### 3. 稳定失败语义

- adapter 方法返回显式 {ok,errorCode,...}；私有结构缺失/超时/不支持 => unsupported/degraded，不静默写错行。
- fiber walk 必须 bounded depth/节点数/cycle guard；禁止用异常文本/真实正文做诊断，只记安全 errorCode/结构计数。
- A-01 capability probe 成为 adapter 自检；schema/contract 变化走 fail-closed 写与只读降级，禁止 fuzzy selector 猜写回。

### 4. 迁移与边界

- 分阶段 PR（每阶段可回滚、行为保持）：(1) selector/fiber访问清单+静态禁止门禁；(2) 读侧 snapshot adapter 提取并让现有调用点消费；(3) write/confirm/reject/row-ops DOM 提取；(4) 删除业务层私有访问残留与兼容 fallback。
- 不重写 ProseMirror schema、不伪造 memoQ 内部对象、不改变 canonical Tag/model 语义；只移动适配技术和稳定 API。
- 新 adapter 文件按 module-graph/index/守卫登记；旧模块暂留接口壳，迁移完成才能删除。
- A-09 真实13.0 fixtures仍暂缓；先 synthetic fixtures + 当前真实版本回归证据。

## Consequences

- memoQ 新版升级只主要改 adapter 层；业务逻辑/状态/写回事务可复测复用。
- adapter 提取初期可能有性能/DOM 快照差异，需保持现真实行为与防护。
- 禁止门禁可能先暴露大量散落访问，按阶段清理而非一次性大重写。

## Guards

- 静态：业务模块中禁止 __reactFiber$/__reactProps$/memoQ selector；允许只出现在登记的 adapter 模块。
- 合约：adapter snapshot/command schema 测试；异常/缺失结构 fail-closed；fiber cycle/depth bounded。
- 回归：真实当前版本 detect/read rows/read-write target/confirm/reject/status 与现有 E343-E354 守卫全部通过；迁移阶段每步保留旧路径可回滚。
- 性能上界：DOM/fiber 只读快照不得引入全文档 O(N) 额外扫描超过既有基线；记录脱敏计数。
- 本 ADR 已获用户批准（2026-12-22）；实现 PR 按阶段补齐上述守卫。
