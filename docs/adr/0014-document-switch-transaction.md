# ADR-0014: 文档切换事务与旧选择隔离

- Status: accepted
- Owner: maintainer
- Date: 2026-12-16
- Approved: 2026-12-16
- Supersedes: none
- Related: ADR-0002、ADR-0009、ADR-0012、E302

## Context

2.3.7 的 E302 按文档恢复上次所在段。真机复现显示，问题不只是一个性能问题，也不只是“缓存里存了旧内容”：

1. 用户在长文档 A 中选中深段，切到长文档 B。
2. 任务选择界面关闭时，新文档的 rows 还没有安装到工作区，旧文档的 `segments` 和段列表仍在界面上且可交互。
3. 此时点击旧段列表的任意一行，会启动一次旧文档（或切换中的混合状态）的 `selectSegment` 会话，并递增 `selectionGeneration`。
4. 新文档随后才执行 `applySnapshot` 和 `restoreRememberedRow`。恢复深段要等待虚拟块；恢复期间的选择代次变化会被恢复逻辑当作“用户又选了别的段”而中止，或使旧选择、旧 detail 的迟到结果进入当前显示。
5. 用户可见的结果是：当前段文本来自上一个文档，或显示的段号与记忆目标不一致。清空缓存只是让第 2 步到第 4 步的窗口变长；热缓存窗口更短，但同样存在，不能作为正确性依赖。

代码层缺少一个统一的文档切换事务边界：

- `document-switch.openTaskDocument` 在取得 preloaded rows 后先 `closeTaskPicker()`，再 `await refreshWorkspaceFromEngine(...)`；整个 await 期间旧工作区可交互。
- `refreshWorkspaceFromEngine` 的 `docChanged` 分支先清理缓存、调用 `rowSwitch.invalidate()`，随后仍要 await 规范化、安装新 rows，最后才调用 `restoreRememberedRow`；这段窗口内没有禁止选择。
- `restoreRememberedRow` 用局部 `restoreGeneration` / `selectionGeneration` 保护自己的 await 周期，但它只覆盖恢复已经开始后的选择变化，不能覆盖整个文档切换；旧列表点击可以在更早的窗口中开启选择会话。
- `rowSwitch.invalidate()` 只在 `docChanged` 开头调用；新文档安装时没有再来一次统一作废。
- 异步虚拟块、远端行补丁等路径也缺少统一的文档 generation 校验。它们不是本次点击复现的首要触发点，但只要响应能跨越文档写入当前显示，就属于同一类风险。

任何让“当前选中的段”和实际显示的段内容分离的路径，至少触及 P0-01、P0-03、P0-05。按仓库规则，这属于 C 类，先写 ADR，批准后才实施。

## Decision

### 1. 文档切换是一个事务，只有一个 owner

- 文档切换的“进行中/已提交”状态和 document generation 由 **engine-sync** 持有。终态按 ADR-0009 迁到 `document-session`，本次按用户决定不新建、不迁移该模块。
- `document-switch` 负责选择目标任务和显示过渡界面，但不得在事务提交前关闭任务选择器或让旧工作区恢复可交互；它不得另存一份“正在切换”状态。
- `segment-select`、段列表、键盘和菜单命令只读取同一个只读闸门，不拥有切换状态，也不各自补 `if (switching)` 判断。
- `app.js` 仍只做组合根注入；不把切换规则写进 `app.js`。

### 2. 事务边界与提交顺序

事务从用户确认打开/切换文档（以及自动打开文档等会改变当前文档的入口）开始，到目标文档安装并完成一次性段选择决定为止：

```text
进入切换态（旧工作区不可选段/编辑）
  → 旧文档 dirty 冲刷（保持现有语义）
  → 新文档 rows 安装
  → 段列表和编辑器同步到 current
  → restoreRememberedRow 的一次性结果（恢复 / fallback / unavailable）
  → 提交事务
  → 释放任务选择器和旧工作区的交互
```

- 任务选择器或等价的阻塞式过渡界面在 commit 前不得关闭。
- 切换入口在导航前向 engine-sync 登记目标任务与任务列表总段数；事务内用该 total 建立目标骨架并作恢复判定，避免等待首次 listRows 的暂态 total 或被丢弃的自动刷新。该值只存在于内存，不写 localStorage，也不改变 bridge/sidecar 订阅或状态语义。
- 恢复目标有效时，commit 时 current 已经是目标段；不得先显示第 1 段，再由用户点击或二次恢复跳到目标段（保持 E302 Q5 的直接落地要求）。
- 用户点击、键盘上下移动、跳转、自动恢复和列表选择都不得在事务期间建立新的行选择会话。
- 事务失败或超时要保留可见的失败状态，不能把半新半旧的内容当作新文档提交，也不能静默丢弃旧文档的 draft。

### 3. 用 document generation 隔离旧响应

- 每个文档切换产生一个单调递增的内存态 document generation；当前文档的 segment、current row、编辑器、列表和 detail/hits/context/QA 状态都必须能判定自己属于哪一代。
- 启动和切文档都使用同一个判定；旧代的选择会话、迟到的 detail/hits/context/QA/restore 结果只能丢弃，不得写新文档的当前行、编辑器、段列表或状态。
- 任何在切换到新文档后才完成的异步结果（包括虚拟块加载、远端行补丁等会写当前显示/模型的路径）必须使用同一 generation 闸门，或证明自己不可能跨文档写入；不得再建第二套 identity/代次开关。
- 保留现有 `rowSwitch` / `selectionGeneration` 作为纵深防御，但文档切换事务不能只依赖它们。

### 4. 与另两个问题的边界

- 启动时首次 `listRows` 的 total 尚未稳定导致深段记忆记录被清理并永久丢失，是单独的 B 类问题（`no > total` 清理、没有 total 稳定后的重试）。它不在本 ADR 的实现范围内，另开修复 PR，不能与本 PR 混在一起；该 B 类修复已独立合入（#199）。
- 本 ADR 不实现 document-session 全量迁移，不修改 bridge/sidecar 写回、确认、权限或 state authority 语义，也不调整持久化 schema。
- 不新增 localStorage key、不写新文件、不新增网络目的地、不新增日志/遥测。document generation 和切换闸门都是纯内存运行态；真实 URL、GUID、项目名、正文和注释不得进入测试、日志或报告。

## Consequences

- 切换过程会出现明确的不可交互窗口或加载遮罩，冷缓存时可能变长；这是正确性代价。后续若优化切换速度，只能减少目标加载时间，不能重新放开旧工作区交互。
- 不再依赖“缓存热、切换够快”来避免点击竞争；测试需要人为拉长切换窗口。
- 旧的迟到响应更可靠地失效，减少同类“旧文档文本进入新段”的补丁。
- 不涉及持久化迁移；回滚只需 revert 对应实现 PR，不得回滚成“无闸门切换”。
- 如果实现新增只读切换闸门 API，必须同步更新 `docs/MODULE_OWNERSHIP.md`、`docs/module-owners.json` 和 `electron/tests/module-wiring-contract.js`。

## Alternatives considered

- **只清缓存或只做性能优化**：拒绝。缓存热时窗口会缩小但不会消失，问题仍是正确性竞争。
- **只让任务选择器多停留一会**：不足。它只保护任务选择器入口；键盘命令、自动打开、原生路由变化和迟到的异步响应仍可能穿透。
- **只依赖现有 `selectionGeneration` 校验**：不足。校验从恢复开始后才生效，旧列表点击可以在它之前开始，且旧选择会话缺少文档级作废。
- **用 CSS/pointer-events 禁用点击**：不足。键盘、程序化调用和迟到的异步结果不走指针事件。
- **立即迁入 document-session**：按 ADR-0009 这是终态，但本轮按用户决定不做模块迁移；先以 engine-sync 作为临时 owner 固定事务和 generation 边界。

## Guards

- 切换事务回归由 owner 模块测试覆盖：
  - `tests/test_document_switch.js`：导航前登记事务/任务 total；等待期间任务选择器不关闭；切换失败/超时保持可重试；目标已由 document-opened 自动刷新安装时不重复 listRows。
  - `tests/test_segment_memory.js`：暂态 total 不清理深段记忆并重试；事务期间非 `restore` 来源的 `selectSegment` 被拒绝，内部恢复仍可维持；恢复目标在行骨架到达后 commit。
  - `tests/test_virtual_block_generation.js`：虚拟块响应跨 generation 时丢弃且不合并。`tests/test_jump_dialog.js`：跳转入口收到闸门拒绝时不得绕过 selectSegment、不得残留 jump lock。旧 detail/hits/context 的迟到响应继续由 `tests/test_row_switch_orchestrator.js`、`tests/test_segment_detail.js`、`tests/test_e282_hits_pane.py` 的 rowSwitch/hitsManager/段对象身份守卫保护；新事务不再允许旧列表在切换中建立新会话。
- 现有 P0 守卫回归：`tests/test_row_switch_orchestrator.js`、`tests/test_editor_input.js`、`tests/test_direct_write.js`、`tests/test_local_edit_state.js`、`tests/test_write_flow_guards.js`、`tests/test_status_authority.js`；在 `docs/P0_GUARD_INDEX.md` 补登记 P0-01/P0-03/P0-05 对应行。
- 全量门禁：`python scripts/check_arch.py`、`python tests/run_all.py --full`、`cd electron && npm test`。
- 真机/安装版：按用户的“清缓存，文档 A 选深段，切文档 B，切换界面关闭后点旧段列表”路径复测；必须在冷缓存和热缓存下各跑一次，并核对当前段号、段内容身份、记忆目标和段信息。只记录脱敏后的段号、代数、时序和结果，不记录真实 URL、GUID、项目名、正文或注释。
- 实现 PR 同步更新 `docs/UNRELEASED.md`、`docs/BUGS.md`、`docs/FEATURE_GUARD_INDEX.md`、`docs/SMOKE.md`（新增编号）和 `docs/P0_GUARD_INDEX.md`。

## Links

- E302 按文档记住所在段（2.3.7）
- ADR-0009 行会话、自动保存、确认与状态权威共识
- ADR-0002 Workspace store 与 generation gate
- 运行验证：冷缓存下的文档切换过渡期点击复现（仅记录结构状态）
