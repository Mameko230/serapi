# ADR-0009: 行会话、自动保存、确认与状态权威共识

- Status: proposed
- Owner: maintainer
- Date: 2026-12-13
- Supersedes: none while proposed；接受后的关系见“与 ADR-0006/0008 的关系”

## Context

当前写回、确认、切行、详情、状态同步和 TM/TB 刷新分散在多个调用路径中。继续按文件抽离代码不能解决以下问题：

- 当前行缺少统一的最小真相单元和会话生命周期；
- 旧 detail、hits、prefetch 或后台状态快照可能在新选行后到达；
- 自动保存、显式保存和确认的失败语义没有统一 owner；
- ADR-0006 仍允许普通 confirmed 行的 watchdog 自动再次确认，可能把后台补偿变成隐式写操作；
- ADR-0008 提出统一 remote writer 和 revision，但仍是 proposed，且对应实现已由 #108 回滚，不能直接作为实施依据；
- TM/TB 是派生数据，不能反向决定当前行正文或权威状态。

本 ADR 固定后续模块化的状态所有权、事件时序、失败归属和迁移顺序。本提案本身不批准任何代码实现。

## Decision

### 1. 当前行最小真相单元

当前编辑行的最小真相单元是：

```text
rowId + rowKey + source + target/draft + Tag identity + status + document generation
```

- 编辑器 ready 必须以这个完整单元为准，不能只凭段号或 DOM 可见性判定。
- `rowId` 是写回和确认的目标身份；`rowKey` 用于稳定投影和跨视图关联，不能替代 `rowId` 写回。
- `target/draft`、Tag identity 和 status 不得由不同模块各自保存一套互相竞争的真相。
- 段列表、TM/TB、QA 和术语高亮均为派生数据，不得裁决当前行正文或确认结果。
- 所有异步事件和响应必须携带可校验的来源、目标 `rowId` 与 document generation；旧 generation 不得写入新会话。

### 2. 切行是新会话

所有 selection change 必须由 `row-switch-orchestrator` 统一处理：

```text
取消旧 detail / TM / TB / prefetch
→ 更新 generation
→ 明确 rowId / rowKey
→ 加载当前行 source / target/draft / Tag identity / status
→ 渲染编辑器
→ 异步刷新 TM/TB / status / list
```

- 旧会话的迟到响应只能失效，不能覆盖新会话。
- 切行可以触发自动保存，但不等待自动保存成功才建立新会话。
- 自动保存、确认和后台刷新必须按目标行身份隔离，不能借用新会话的活动 view 或旧活动行。

### 3. 自动保存

`autosave-manager` 拥有自动保存队列及其失败语义：

- 切行自动保存；自动保存不等于确认，不得改变确认级别。
- 保存以 draft snapshot 为单位；同一 row 采用 latest snapshot wins，旧快照不得覆盖新草稿。
- 队列挂在 document session 上，切文档或关闭时必须按明确策略 flush；失败必须可见并保留可恢复草稿。
- 切行不等待保存成功；失败不回滚用户的新选行，不丢弃原行草稿。
- auto-save pending 期间，non-authoritative 远端更新不得覆盖该行的 pending 内容或最终操作状态。
- ack/readback 与本地 snapshot 不一致时进入冲突；不得继续盲写、自动确认或清空草稿。
- retry/backoff 必须受同一 document generation 和 row identity 约束，不能把重试写入另一行。
- Ctrl+S 可以保留为显式命令，但不再是保存草稿的必要操作。

### 4. 确认

`confirm-coordinator` 统一拥有“写入当前文本 + confirm + readback + 跳行”的事务边界：

- 同一行确认必须 single-flight；重复命令不得并发产生第二次写回或确认。
- 写回和确认必须使用同一个明确 `rowId`，并校验目标文本与 Tag identity。
- 可以乐观跳下一行，但确认失败必须回滚到可继续处理的原行上下文，保留草稿并显示失败；不得显示假成功。
- readback 文本或状态不一致时进入冲突，停止该事务的自动保存/确认链，由用户决定后续处理。
- watchdog 只能验证和报告收敛结果，**禁止自动二次确认或补写正文**。验证失败只能保留现场、标记失败/冲突并请求明确用户操作。
- 新 target edit 必须使旧 confirm/watchdog 上下文失效；旧事务不得覆盖新编辑。

### 5. 状态权威源

| 分类 | 来源 | 权限 |
|---|---|---|
| authoritative | 写回/确认 ack、针对目标行的 readback、明确用户操作结果 | 可完成对应操作并驱动权威投影；仍须校验 rowId、generation 和文本 |
| non-authoritative | `rowStatuses`、`listRows`、`refreshRowCacheByRow`、后台轮询与 bulk reconciliation | 只作观察、诊断和非 pending 行投影，不得裁决 pending 操作结果 |

- pending auto-save / confirm 期间，后台状态源不得覆盖当前行的最终操作状态或本地新草稿。
- 后台观察发现不一致时，可以标记需要 readback 或冲突，但不能自动补确认、自动覆盖正文或伪造成功。
- UI 只显示 memoQ 行状态以及必要的 pending、失败、冲突提示，不创建第二套业务状态。
- 状态或文本诊断必须能追溯 source、rowId、document generation 和 timestamp；诊断不得记录真实正文、项目名、账号、URL 或 GUID。

### 6. TM/TB 与术语高亮

- `hits-manager` 统一拥有 TM/TB 请求生命周期、generation gate、触发矩阵和 hits cache invalidation。
- 切行、恢复、有效远端更新和 TB 变化可以触发相应刷新。
- **target edit 不默认触发全量服务端 TM/TB refresh**。
- TB/术语编辑只失效受影响的当前行局部结果；不得借局部编辑重建全文档状态。
- `term-highlight-manager` 负责本地高亮和局部刷新，不拥有服务端段数据。
- TM/TB 修改后仍需同时失效前端 hits cache 与 Engine raw hits cache，遵守既有 `invalidateHits` 约束。

### 7. 目标 owner 与依赖方向

核心 owner 按以下职责收敛，而不是按 UI 文件名机械拆分：

- `document-session`：文档打开/切换/关闭、document generation、selected row restore、文档级 save queue 挂载点。
- `row-switch-orchestrator`：selection lifecycle、旧行请求取消、当前行装配和派生请求触发。
- `autosave-manager`：draft snapshot、保存队列、retry/backoff、save_failed 和 flush。
- `confirm-coordinator`：写回、确认、readback、single-flight、跳行与失败回滚。
- `status-authority`：状态来源分类、pending 抑制和状态投影。
- `segment-store` / `draft-store` / `tag-store`：分别拥有服务端段投影、本地草稿和 canonical Tag identity，不互相复制真相。
- `conflict-manager`：本地 draft、pending 操作和远端 readback 的冲突标记与用户选择。
- `hits-manager` / `term-highlight-manager`：派生数据生命周期和局部失效。
- `diagnostics`：脱敏的来源、行身份、generation 和时序证据。

UI 只负责 render、user command 和 display state；不得自行决定写回时机、修改权威状态或裁决本地/远端冲突。`bridge-adapter` 只适配 memoQ DOM/Engine API、row snapshot 和 event normalization，不产生业务真相；`host-adapter` 只负责窄 IPC、文件、sidecar 和更新，不进入 renderer 业务逻辑。

`app.js` 最终只 create deps、wire modules、start workspace 和 route minimal UI commands；`main.js` 最终只 create window、wire host adapters、start sidecar/update 和 register IPC。不得为了降低行数把业务规则移到另一处全局状态。

### 8. 实施前置审计与顺序

开始核心迁移前，先用现有实现和守卫查清：

1. 切行是否存在隐式服务端 writeback；
2. `scheduleHitsRefresh(seg, "edit", 700)` 是否必要；
3. TM/TB 的 rowId 是否全链路显式；
4. 快速切行时旧 detail/hits 是否真正 generation-gated；
5. document-switch fallback 后空 `preloaded` 的风险；
6. status-sync 多源状态是否仍会写 pending 行；
7. TB/术语编辑后的局部失效链是否完整。

先包薄接口和测试，让调用点收敛，再迁移实现。模块实施顺序固定为：

```text
autosave-manager
→ confirm-coordinator
→ status-authority
→ row-switch-orchestrator
→ hits-manager / term-highlight-manager
→ document-session / segment-store / draft-store
→ UI / host 拆分
→ app.js / main.js 收口为 composition root
```

每一步单独 PR，声明 owner、公开接口、失败归属、数据流向、最小验证和回滚；行为保持接口抽取与功能/API 接线分开。新 P0 regression、canonical/IPC/storage/写回约束、owner 冲突或错误依赖方向可以阻塞后续步骤，但不能借插队扩大 Scope。

本 ADR 不批准 file mode、术语/TM 多人同步、Office 文档导入或大型 UI 重构。

## 与 ADR-0006/0008 的关系

- 本 ADR 为 proposed 时，ADR-0006 仍是 accepted，ADR-0008 仍是 proposed；本提案不预先改变它们的状态，也不改变现有实现。
- 本 ADR 被接受后，ADR-0006 中“普通 confirmed 行可由 watchdog 自动再次确认”的口径被取代；其“不覆盖新编辑、R2 不自动补确认、文本不一致退出”的保护原则保留并纳入新 coordinator/watchdog 验证语义。ADR-0006 的状态变更应在接受本 ADR 的同一决策流程中明确记录。
- 本 ADR 被接受后，ADR-0008 作为整体实施方案由本 ADR 取代，不得直接按 #108 之前的实现恢复。revision/单 writer 等概念只有在符合本 ADR 的权威源、pending、冲突和模块顺序时才能另行设计复用。

## Consequences

- 后续工作先收核心时序和状态所有权，再拆 UI/host；短期不会以文件数量或行数下降作为完成标志。
- 自动保存和确认会引入明确的队列、pending、冲突与恢复语义，实现和测试成本高于继续增加轮询补丁。
- 禁止 watchdog 自动二次确认会失去一个后台补偿捷径，但消除隐式写操作和旧内容重确认风险。
- 非权威后台源在 pending 期间受到抑制，需要 readback、冲突提示和脱敏诊断来保证可恢复性。
- 回滚以每个实施 PR 为单位：先撤回接线并恢复上一 owner 的调用路径，保留兼容草稿与守卫；不得用回滚覆盖用户草稿或伪造服务端状态。本 ADR 文档本身的回滚为 revert 对应文档提交。

## Guards

本 ADR 自身只有文档守卫，不构成“已实现”或真机通过证据。后续实施 PR 必须按阶段提供：

- 纯状态机/reducer：同 row latest snapshot wins、旧 generation/rowId 拒绝、single-flight、pending 抑制、冲突与失败回滚。
- 自动保存：切行不等待、失败保留草稿、retry 不跨行、切文档/关闭 flush、自动保存不改变确认级别。
- 确认：写回与确认同 rowId、readback 失败不假成功、乐观跳行失败恢复、watchdog 只验证且零自动二次确认。
- 行会话：旧 detail/TM/TB/prefetch 响应不能写入新行，编辑器 ready 必须包含完整最小真相单元。
- 状态来源：ack/readback/明确操作与后台快照的分类测试，pending 行不被后台状态覆盖。
- 派生数据：target edit 不触发默认全量服务端 TM/TB refresh；局部失效与双 hits cache invalidation 可验证。
- 集成与真机：沿用并更新相关 P0 guard、workspace contract 和 SMOKE；至少覆盖 P0-01/02/03/04/05/06/07/09。现有 ADR-0006 守卫为 `tests/test_status_watchdog.js` 与 SMOKE E250，ADR-0008 相关真机项为 E261/E262；实施时不得删除旧失败场景，只能按获批语义更新断言。
- 每个模块完成必须具有唯一状态写入口、稳定公开面、行为测试或 contract、最小验证、文档账本更新，以及明确的真实 memoQ 待验证项。
