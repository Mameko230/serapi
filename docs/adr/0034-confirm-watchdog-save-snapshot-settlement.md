# ADR-0034: 确认 watchdog 终态与保存快照结算保护

- Status: accepted
- Owner: maintainer
- Date: 2026-12-30
- Supersedes: none
- Amends: ADR-0028 §B（确认终态与 watchdog）、ADR-0030（待核验与结算）

## Context

用户反馈 Ctrl+Enter 后偶发仍显示「草稿」徽标，且偶尔呈现保存前的旧正文。已有确认事务在两个终态细节上不一致：

1. 确认回执丢失时，pending watchdog 只读核验到连续稳定的 confirmed 状态或直接读到 reviewer2 高终态后，仅调用 `clear(key)` 删除 `_confirmSettling`。它不会走 `onSettled`，因此 `_dirty/_userEdited` 与草稿继续保留；服务端已经确认成功（含 R2）的行会从「待核验」退回「草稿」。更糟的是，确认保存后 `_userEdited` 仍为 true，watchdog 又把 `_userEdited` 当成“用户新编辑”在读取前直接取消，使 confirmed/reviewer2 终态分支实际不可达。
2. 确认保存成功会记录刚写入的正文与 `_localWrittenTgt`，但确认结算只清 dirty/草稿，不恢复这份保存快照，也不递增 `_localEditSeq`。结算前已发出的旧 detail/listRows 请求在结算后返回时可能以旧正文覆盖新正文；旧响应还可能把 `_serverTgt` 写回旧基线。

该问题只在回执丢失、慢 Network/Engine 响应或旧详情晚到时出现，属于 P0-02 不假保存、P0-03 不丢译文与 P0-05 不无意改状态的交叉边界。拒绝事务已有 E472 保存快照保护；确认事务缺少同等终态保护。

## Decision

1. **watchdog 的 confirmed/reviewer2 终态走统一结算，并按 localSeq 判断新编辑。** `confirm-coordinator` 在 pending 阶段连续只读确认稳定或直接读到 reviewer2 后，不再静默 `clear`，而是与 ack 后的 settle 一样通过 `onSettled` 回调终止事务。`_userEdited/_dirty` 是刚保存内容的保护标记，不能单独当成“保存后的新编辑”；只有 `_localEditSeq` 增长才取消结算。它仍只读、不重发 PUT/确认、不改变状态映射；新编辑、文档代次变化与读回失败/回退的取消与保留草稿语义不变。
2. **确认保存捕获精确快照。** 确认保存成功后，在 confirm transaction/coordinator 状态中保存刚写入的 `tgt/tgtLines/tgtRuns/_serverTgt/_localWrittenTgt/_hasTags` 与对应 `localSeq`。快照随确认状态跨段对象替换传递，不增加新的持久化字段。
3. **结算只有在 localSeq 仍匹配时恢复快照并失效在途旧响应。** `handleConfirmSettled` 恢复保存快照、清除 `_writeDiverged`、保持写回权威、清除 dirty/草稿并递增 `_localEditSeq`。这样结算前发出的旧 detail/listRows 因编辑序号不匹配而不能再覆盖已确认正文；真实新编辑因 localSeq 不匹配而保留草稿，回退/失败仍保留草稿并明确提示。
4. **不改变写回协议。** 仍是一次 rowId `PUT` + 一次确认 + 确认后只读核验；不新增网络目的地、存储 schema、状态等级或自动重试。

## Alternatives considered

- **只在 watchdog 分支清 dirty/草稿，不恢复快照**：能消除假草稿徽标，但无法阻止已结算行被旧 detail 顶回旧正文；拒绝事务已有 E472 教训，不采用。
- **确认回执丢失时一直保留待核验/草稿**：会让已确认行永久显示本地草稿，用户无法区分确认成功与待处理；不采用。
- **把确认快照持久化到 localStorage**：本轮只需覆盖内存中的在途响应窗口，持久化会引入新的恢复冲突与隐私面；不采用。
- **重新确认或补写正文来修复收敛**：违反 ADR-0009/0028 的只读 watchdog 与零自动重确认原则；不采用。

## Consequences

- 确认成功（ack 或只读稳定确认）后，草稿徽标与 dirty 会由同一个终态路径清理；回执丢失不再制造永久的假「草稿」。
- 结算前在途的旧详情/列表响应不再能把已确认正文覆盖为旧内容；真实新编辑仍保留为草稿。
- 仍不保证捕获服务端在结算之后才发生的真实回退；该情况下一次只读刷新会显示真实状态并按既有回退路径保留草稿。
- 回滚：撤销 confirm-coordinator 的 terminal settlement 分支与快照透传、恢复 write-back 仅清状态/草稿的旧行为；不改存储格式，无需数据迁移。

## Guards

- `tests/test_confirm_settlement.js`：pending watchdog 连续 confirm 读数最终触发 `onSettled`，快照随终态回调传递；零重确认。
- `tests/test_confirm_coordinator.js`：confirmed 读数稳定与 reviewer2 高终态都通过统一回调结束，不再只 `clear` 留下 dirty；刚保存的 `_userEdited/_dirty` 不取消 watchdog，而 localSeq 增长仍取消。
- `tests/test_write_flow_guards.js`：确认保存快照进入确认状态；结算恢复刚写入正文/runs/基线、清 dirty/草稿并递增 localSeq；旧 localSeq 不结算；回退/失败继续保留草稿。
- `tests/test_reject_transaction.js`、`tests/test_direct_write.js`、`tests/test_e283_write_guards.py`：既有 P0 写回/拒绝/旧响应保护不回归。
- `docs/SMOKE.md` E474：dev 合成测试文档验证 Ctrl+S/Ctrl+Enter 后旧草稿不重新出现、确认回执丢失/旧详情晚到不产生旧正文或假草稿；安装版待复测。

> 本 ADR 依据用户 2026-12-30 对 Ctrl+S/Ctrl+Enter 偶发旧正文/草稿徽标修复方案的直接批准，先于实现落盘；保留 ADR-0028/0030 的单写回、只读核验、回退保留草稿与零重确认原则。
