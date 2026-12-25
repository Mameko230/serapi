# ADR-0030: 确认核验提速、待核验徽标与剪切接入剪贴板协议（E383/E384）

- Status: accepted
- Owner: maintainer
- Date: 2026-12-24
- Supersedes: none
- Amends: ADR-0028 §B（确认后结算时序）、ADR-0009（确认/watchdog）

## Context

用户反馈三个具体问题：

1. 安装版 2.5.3 的确认后「已核验」约 9.1 s 才出现，问能否显著提速。
2. 确认后左栏「草稿」徽标停留很久，观感不好；但去掉徽标不能让人误以为已经核验完成，也不能在核验前后改动译文文本。
3. 单行复制/剪切一个 Tag 再粘贴时，原 Tag 没有出现，反而多出换行并只粘贴了 Tag 的键值。

实测（真实 memoQ 测试文档、隔离 dev、keydown=0 ms）把旧 E381 的 9.1 s 拆开：

- Ctrl+Enter → 写回完成 154 ms；确认请求结束 254 ms；bridge `row-action-result` ack 1280 ms。
- ack 之后 coordinator 固定等 6500 ms，再做两次 `rowStatuses`（间隔 1000 ms），读回在 7799–7958 ms 与 8978–9113 ms。
- 6.5 s 是 ADR-0028 为旧的「Engine 活 view dispatch 唤醒原生 autosave」保留的观察窗；E381 已改为单次 rowId PUT，不再 dispatch 活 view（该窗只在该双写路径下需要）。
- bridge ack 本身已要求**连续两次**确认态整行读回（旧间隔 350 ms，首次 poll 延后 250 ms）；coordinator 又继续等 6.5 s + 两次读回，属于重复保护。
- E384 复现：`target-selection.js` 只监听 `copy`，没有 `cut`。Chromium 默认 cut 写自己的纯文本（且选择 pill 时带前导换行），自定义 MIME/HTML metadata 被覆盖；粘贴读不到 payload，只能按纯文本插入，于是出现换行与标签键值。实验还确认：cut 事件不 `preventDefault` 时写入的三种格式会被默认动作覆盖；`preventDefault` + 写三种格式 + `execCommand("delete")` 可同时保住剪贴板 payload 与原生 input 更新。

用户直接要求：确认后核验能提速、去掉长时间停留的「草稿」徽标但不能损失判断与正文、修复单 Tag 剪切粘贴。

## Decision

### A. 确认核验提速（E383）

1. **bridge ack 仍要求连续两次 confirmed 读回**，只缩短无意义固定等待：确认动作被受理后的首次整行读回 `250 → 0 ms`；首次读到确认态后的第二次读回 `350 → 200 ms`；非确认态的 300/600 ms 重试与 30 次上限不变。**读到非确认态必须把 `confirmedSeen` 复位**，否则 `confirmed→edited→confirmed` 会伪装成连续两次；离线测试用脚本化序列固定该契约。
2. **coordinator 结算改为 ack 后一次立即只读读回**：`armSettlement` 立即调度（`SETTLE_DELAY_MS = 0`）；读到的状态 `>= ack 等级` 即 `onSettled`；低于回执等级先等 250 ms 再读一次（`SETTLE_REGRESS_RETRY_MS`，避免 metaOnly 瞬时偏低造成假回退），两次都低于才 `onRegressed`；读空/异常仍 `verification-failed`。删除 `SETTLE_CONFIRM_MS` 与旧双读循环。`statusAuthority` 结算时请求 5000 ms pin，但 `begin` 不缩短既有 confirm/ack pin（可延续到 20 s）；**所有终态/失败/异常路径显式清 pin**，结算/回退/失败回调也会在 `clear()` 时清除 `_confirmSettling`。
3. **不变量保留**：仍是单次 rowId 写回与单次确认；结算绝不自动重确认、补写正文或重新 PUT；新编辑（localSeq 变化）、文档代次变化仍使结算失效；回退保留草稿/dirty/`_confirmFailed` 并在该行可重试。
4. **风险与边界**：ack 后若服务端在>约 0.1–0.3 s 之后才发生晚到回退，单次立即读回无法像旧 7.5 s 窗那样在本地捕获；用户下一次只读刷新/重新进入会显示真实状态。此风险由 E381 移除双写后实测 33 s 稳定、ack 的两次连续确认读回 + 结算第三次读回，以及状态保护/回退回调共同约束。另对 ack 后 metaOnly 瞬时偏低增加一次 250 ms 重读（两次都低才报回退）；读空/异常仍立即失败并清 pin，不让错误状态伪装成功。若未来重新引入 view 写入或服务端出现新的晚到覆盖，必须恢复更长观察窗或改用有界重试读回，不能悄悄放宽本决定。

### B. 待核验徽标替代草稿徽标（E383）

1. 确认请求被受理（`confirmSegment` 返回 pending 且 rowId 一致）即在 row 上设置 `_confirmSettling`；左栏该行显示「待核验」而不是「草稿」，`#targetState` 同步为 `<状态> · 待核验`。草稿与 `_dirty/_userEdited` **不提前清除**，失败/回退时可恢复。
2. 核验通过（`handleConfirmSettled`）才清草稿/dirty/flags 并移除整个待核验徽标；回退（`handleConfirmRegressed`）或结算失败（新增 `handleConfirmFailure`）移除待核验徽标、保留草稿并显示草稿/失败提示；新的本地编辑、新的保存或拒绝同样清除过期的待核验标记。`confirm-coordinator.clear()` 是所有取消路径（新编辑/代次切换/ack 丢失/终态）的统一投影：它删除对应段的 `_confirmSettling`，避免非 input 编辑路径让徽标永久停留；失败回调携带 `localSeq` 供 `handleConfirmFailure` 过期守卫。
3. 核验前后不重建编辑器正文；结算回调只做状态/草稿投影与 `patchSegmentListRow`。待核验徽标使用共享 `--jade`/`--jade-soft` token，title 明确说明「确认已提交，正在只读核验；通过前本地草稿仍保留」。
4. pending 超时（bridge 30 次轮询仍未确认）按原有「确认处理中」路径保留草稿并把徽标退回草稿，避免永久停留在待核验。

### C. Ctrl+X 剪切接入 E378 剪贴板协议（E384）

1. `target-selection.js` 增加与 `copy` 相同的选区提取/`buildPayload`：剪切必须写入 `text/plain`、`text/html`、`application/x-serapi-fragment` 三种格式，Tag 身份沿用 E378 的自包含 v2 payload 与粘贴目的地绑定/跳过规则。
2. 选区只在可编辑译文列时：`preventDefault()` 后写入 payload，再用 `execCommand("delete")` 执行原生删除事务，让 `beforeinput/input` 事件驱动 workspace 模型重建；不直接用 `range.deleteContents()` 绕过模型。
3. 只读原文列与跨列 mixed 选区：按 copy 的纯文本/复制语义处理，**不删除任何内容**；混合选区只写 `text/plain`（不含 Tag），toast 说明未删除。锁定段同样只复制不删除。若 `execCommand("delete")` 失败，保留已写入的 payload 并提示「剪切未生效，已按复制处理」，不静默毁掉剪贴板。
4. 不改动 `copy` 的 E378 语义、`paste` 的绑定跳过规则与 pill 聚焦 Ctrl+C 快捷复制。

## Alternatives considered

- **只把 6.5 s 降为 1–2 s，仍保留两次结算读回**：更保守，但 ack 后仍额外 1–2 s，用户明确要显著提速；ack 已包含连续两次确认读回，立即第三次读回已满足「不凭单次读回结算」的意图（三次合计）。
- **ack 后直接结算、不再读回**：最快，但会失去 ack 后的独立只读核验与回退/失败回调，违反 ADR-0028「ack 只是候选」原则；不采用。
- **把「草稿」徽标整个删掉、不改状态文案**：会隐藏本地草稿仍可恢复的真实状态，也无法区分已核验/待核验；不采用，改为「待核验」并在结算后移除。
- **cut 不 `preventDefault`，只额外写自定义 MIME**：实测 Chromium 默认 cut 会覆盖自定义 MIME 与 HTML metadata，仅剩纯文本；不采用。
- **cut 后直接 `range.deleteContents()`**：DOM 可能改动而模型不更新，造成后续 render 丢字/多行结构错；不采用。

## Consequences

- 真实 dev 实测（合成 2500 段测试文档，keydown=0 ms）：写回完成 151 ms、确认 POST 结束约 247 ms、ack 1079 ms、「已核验」1310 ms；旧 E381 同文档基线 9115 ms，**总延迟约 7.0× 加速**。左栏 171 ms 已显示 `R2|待核验`（无「草稿」闪现），1079 ms ack 仍待核验，1310 ms 只剩 `R2`。自动前进与交互响应不变，草稿在结算前仍受保护。
- 真实耗时取决于 confirm 动作 + 两次 bridge 整行读回 + 一次 metaOnly 读回；离线可验证顺序/次数，数字记录在 `docs/SMOKE_RESULTS.md` E383 节。
- 左栏确认后看到「待核验」→ 徽标消失，不再长时间挂「草稿」；回退/失败时仍回到草稿并可恢复；不改变正文 DOM。
- 剪切单个 Tag 的粘贴结果与复制一致（原 Tag 绑定到当前原文，找不到则跳过并计数），不再出现前导换行或仅键值文本。
- 风险：只读原文/混合选区按复制处理（不删除），与部分编辑器「剪切只读区」的直觉不同，但避免误删原文；`execCommand("delete")` 依赖 Chromium 编辑事务，真机需覆盖单 pill、pill-only 行与多行选区。
- 回滚：恢复 ADR-0028 的 6500/1000 常量与双读循环、移除 `_confirmSettling` 提前置位/徽标映射、移除 `cut` 监听；不改写回协议或数据模型。

## Data flow

无新增网络目的地、遥测、外发或持久化字段。剪贴板仍只使用本机系统剪贴板，写入既有 `text/plain`/`text/html`/`application/x-serapi-fragment`；不读取或记录真实项目正文/URL/GUID/账号到日志或提交。结算只读取既有 `rowStatuses`/`listRows` 接口。

## Guards

- `tests/test_confirm_settlement.js`：ack 后 0 ms 立即单次只读读回 → 结算；单次瞬时低读 → 250 ms 重读恢复成功；连续两次低读→`onRegressed`；读空/读异常→`verification-failed` 且清 pin；新编辑/代次变化取消；全程零 `confirmSegment`/写回；`clear()` 清待核验标记。
- `tests/test_new_editor_actions.js`：确认 ack 仍需要两次连续整行确认读回（另有一次 ack 后 refreshRow），延迟缩短不减少读回次数；脚本化 `confirmed→edited→confirmed→confirmed` 序列必须 4 次读回才 ack（证明非确认态复位 streak）。
- `tests/test_write_flow_guards.js`：受理即待核验、结算前保留草稿、结算/回退/失败分别清理徽标与保留草稿；不报假成功。
- `tests/test_confirm_badge_e383.js`：待核验替代草稿、结算后只剩状态徽标、真实脏行仍显示草稿、核验前后源/目标文本 HTML 相同、`targetStateText` 待核验/锁定标签；E384 `cut` 行为由 `tests/test_clipboard_e378.js` 的真实 DOM 事件覆盖（三格式 MIME、mixed 提示、`execCommand("delete")` 与失败回退），另有 fixture 行为实测与真实 memoQ 单 Tag 剪切→粘贴证据（`docs/SMOKE_RESULTS.md`）。
- `tests/test_clipboard_e378.js`：E378 copy/paste 语义保持通过。
- `electron/tests/workspace-contract.js` 与全量离线/Electron 契约；`docs/SMOKE.md` E383/E384 真机步骤与 `docs/SMOKE_RESULTS.md` 实测记录。

> 本 ADR 依据用户 2026-12-24 对本轮三项体验问题的直接要求；保留 ADR-0028 的单写回、连续确认读回、回退保留草稿与零重确认/补写不变量。
