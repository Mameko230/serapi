# ADR-0020: Confirm 事务的 pending 草稿保留与终态失败回滚

- Status: proposed
- Owner: maintainer
- Date: 2026-12-22
- Supersedes: none
- Amends: ADR-0009 §4（确认）

## Context

ADR-0009 允许确认时乐观跳到下一行，但要求确认失败能够回到可继续处理的原文上下文，保留草稿并显示失败，不得显示假成功。

当前实现只满足前半段：`confirmSegment` 在真实服务端终态前返回 pending，`write-back` 立即把本地状态设为 confirmed、清 `_dirty/_userEdited`、删除草稿、显示“已确认”并自动前进。之后 `row-action-result` 失败只 toast，`confirmed` 状态和已经删掉的草稿不会恢复。

真机确认通常需要数百毫秒到数秒；等待终态再前进会超过 500ms 的可接受交互延迟。因此保留乐观前进，但把“用户已看到确认成功/草稿已删除”与“客户端只是提交了确认请求”分开。

## Decision

### 1. Confirm 是带草稿保留的事务

每次确认建立一个 owner 管理的 confirm transaction，至少保存：

```text
generation + rowId/rowKey + rowNo
requestId
confirm 前 canonical status
confirm 前服务端文本基线（已写入的 target/tokens）
仍可恢复的草稿快照（行文本、tokens、base、srcLen）
本地编辑序号与当前目标行身份
```

事务由 `confirm-coordinator`/`write-back` 域拥有，不能只挂在可能被快照替换的 segment 私字段上。

### 2. pending 不是成功

- 真实 POST 只返回 pending 时，可以按既有体验自动前进到下一行，但只能显示“已提交确认，处理中”，不得 toast“已确认成功”。
- pending 期间不得删除草稿，不得让 UI 把该行投影成最终 confirmed；可保留乐观的“确认中”显示，但它不是权威状态。
- 同 generation/rowId 的确认保持 single-flight；重复命令不产生第二个 POST，不推进另一个事务。
- pending 超时/暂时未读到终态只表示“状态待核对”，既不能清草稿/报成功，也不能自动第二次确认或重新 PUT 改写。

### 3. 终态成功才清草稿

只有属于当前事务的终态成功 ack/权威只读核验成立时：

- 更新该行 canonical 状态；
- 若该行没有更新的本地编辑，清 dirty/userEdited、删除草稿、清 pending 标记；
- 此时才显示成功，并结束事务。

如果用户在 pending 期间又编辑了同一行，迟到成功只更新服务端基线/状态，不得覆盖新译文、不得清 dirty/userEdited、不得删除新草稿。

### 4. 终态失败不抢焦点

终态失败或确认未生效时，按用户确认的交互：

- **不自动把焦点抢回旧行**；用户如果已在新行输入，保留其光标、内容和草稿。
- 旧行恢复为 confirm 前的 canonical 状态；保持/恢复 pending 前草稿为可恢复状态，并提供持久、可发现的“回到原行恢复”入口和失败原因。
- 若用户已回到旧行且没有更新编辑，可原地撤回乐观状态并保留草稿；若旧行已有更新输入，禁止用旧快照覆盖。
- 不自动重试确认、不自动把本地状态重置成成功。用户决定重新确认或继续编辑。

### 5. 事务归属与失效

- 事务按 document generation + rowId 隔离；切文档不能把 ack/失败应用到同段号新行，也不能删错文档的草稿。
- 用户对原行产生确认后新编辑时，旧事务不再拥有清草稿/覆盖文本的权利；文本冲突与确认终态分别处理。
- 状态权威源仍遵循 ADR-0009 §5；non-authoritative bulk 状态不能结算 pending 事务。

## Consequences

- 保留快速自动前进，同时不把“请求已提交”伪装成“服务端已确认”。
- 失败时草稿和原文上下文可恢复；用户正在输入的新行不会被打断。
- `write-back`、`confirm-coordinator`、`engine-events` 与 `status-authority` 需要共享事务状态；不能继续把确认生命周期散落在 segment 临时字段与独立 toast。
- 实现与回滚以独立 PR 进行；若失败，可撤回接线并保留 ADR-0009 既有行为，不迁移/删除用户已有草稿。

## Guards

- 事务状态机测试：pending→success、pending→failure、pending→pending 超时、重复确认 single-flight、generation 变化丢弃 ack。
- 草稿测试：pending 期间草稿仍在；success 且无新编辑才删；success 遇到新编辑不覆盖；failure 后草稿可恢复。
- 焦点测试：失败不改变当前行/光标；用户已在新行输入时新行草稿保留；用户已重新编辑旧行时旧快照不覆盖。
- 真机 SMOKE：慢确认/失败确认下不显示成功、不丢草稿、不自动前进后强行拉回；pending 超时保持待核对且不二次确认。
- 本 ADR 为 proposed 时不得按本 ADR 改运行时代码；获批并改为 accepted 后才可实施。
