# SMOKE 结果（当前窗口）

## 2026-12-22 dev P0 矩阵（当前修复后版本，仅 dev 非安装版）

> 范围为真实 memoQ 测试文档 + dev Electron；不是安装版 N1–N24。结果包含破坏性测试修改的测试文档行，不能作为清洁文档核验。

| P0 | 本次 dev 结果 | 关键证据 |
|---|---|---|
| P0-01 | 部分通过 | row20 真实插 P0MARK 保存 wrote=true，服务端仅 row20 变化、邻 row21 未变；row20 残留 marker/edited。 |
| P0-02 | 通过（成功/失败路径） | 真实 confirm pending 不报成功；离线 confirm 失败恢复原状态、dirty/userEdited/_confirmFailed、不抢焦点、自动前进；真实 reviewer2 成功回读并前进。 |
| P0-03 | 通过（已保存内容） | row21 P0DRAFT 真实保存→dev 重启→服务端/重载仍含标记；无详情基线首屏未保存 draft 不写 localStorage，仅内存 dirty。 |
| P0-04 | 部分通过 | 真实确认 reviewer2、真实拒绝 rejected，本地=服务端、同 rowId、自动前进；R1/其他终态未覆盖。 |
| P0-05 | 通过 | clean confirmed row21 save(false)→ok true wrote false，状态 confirmed、无 dirty。 |
| P0-06 | 通过（等量+额外 Enter，最终修复后真机） | row19 源 [mq:rxt<br>,mq:ch,mq:rxt \n]；等量真实写回服务端顺序一致；额外 Enter 计划 copyOfSource 最后有效模板\n；曾因 attrs.output null 致 renderSpec nodeType null，E365 修复后真实 wrote=true，服务端 4个换行Tag [rxt<br>,ch,rxt\n,rxt\n] 顺序正确。 |
| P0-07 | 通过（dev flags 注入） | row1 locked 写回拒绝；注入 editorState flags.readOnly=true 保存 → stage policy 只读拒绝；flags.tracking=true → stage policy 跟踪修改拒绝；均 wrote=false/dirty保留/服务端无新文本（E366修复嵌套flags漏读）。 |
| P0-08 | 通过（本次路径） | 真实离线保存错误 toast/reason 脱敏为 write ERR network-error，无 URL/GUID；tracked 文件真实 host/GUID 搜索无命中。注意 --enable-logging Chromium 自身控制台仍可能输出加载 URL，不属 app 错误脱敏。 |
| P0-09 | 通过（写失败路径） | 真实离线保存 ok false/wrote false，dirty/userEdited/local draft 保留，服务端无 marker；联网后保存成功清草稿；confirm 失败见 P0-02。 |

**结论（2026-12-22 dev-only）**：P0-01–P0-09 的 dev 核心成功/失败/边界矩阵完成；修复 E361–E366（锁误报、stale total 跳转、错误脱敏、额外换行 render null、editorState flags 漏读）。R1/其他审校阶段未单独覆盖；只读/tracking 用真实 bridge editorState flags 注入验证，不替代真实开关环境。安装版 N1–N24 不在本矩阵范围。可作为继续改 UI 的 dev 稳定基线，但改动 UI 后仍需回归本矩阵关键路径；测试文档保留破坏性标记（row19 P0NLQ/R/额外换行、row20 P0MARK、row21 rejected）。


> 这个文件回答：**最近版本的真机/冒烟结果是什么？还有哪些待真机？**
> 历史结果：[`archive/smoke/SMOKE_RESULTS_2026-12-08.md`](archive/smoke/SMOKE_RESULTS_2026-12-08.md)。归档只移动，不删除。
> 当前待办窗口：`v2.5.0` latest + 当前待办。v2.5.0 发布证据见 `docs/release-evidence.json` 与 [RELEASE_2.5.0.md](release/RELEASE_2.5.0.md)；v2.4.1 及更早的发布说明见 [archive/releases/README.md](archive/releases/README.md)。本文件下方保留 dev/打包版初验证据，不代替逐项 Setup 回执。

## 当前按 v2.5.0（latest）发布证据的状态

- v2.5.0 提升 latest：`release-evidence.json` 为 `channel=latest`、`p0_latest_ready=true`，P0-01–P0-09 均为 `pass`；用户确认 inline assist 新功能在安装版 v2.5.0 复测通过，其他写回/确认等功能沿用之前版本的真机测试证据。
- 离线 157/157、Electron contracts 12/12、check_arch PASS；inline assist v2 合成评测 60/60、正例覆盖 30/30、误报 0。E310–E312 v1 已由用户确认安装版通过；用户确认 v2.5.0 安装版新功能复测通过。
- 本版范围：inline assist v1（E310–E312）与 v2 第一片 A+D（E323–E325）、状态/确认/自动前进 E313/E314、命中请求/loading E315、同文档 TM 跳转 E316–E321、长段高亮 E322。B/C 仍仅评测，不启用。
- 尚未重跑 N1–N24 全量安装版矩阵；E307 启动首屏短暂前窗闪现仍为已知残余。**其余待真机清单**以 `docs/SMOKE.md`、`docs/P0_GUARD_INDEX.md`、`docs/BUGS.md` 为准。

### 2026-12-18 · v2.5.0 安装版用户复测（latest 提升依据）

- 用户确认：inline assist 新功能在安装版 v2.5.0 上复测通过。
- 用户确认：其他写回/确认等功能之前版本也做了真机测试，证据可沿用。用户授权将 v2.5.0 release evidence 记为 P0 全 pass、`channel=latest`、`p0_latest_ready=true`。
- 据此 v2.5.0 由 prerelease 提升为 latest；业务代码未变，只更新发布状态、证据与 release note 表述。E307 首屏短暂前窗闪现仍是已知问题。

## 上一发布：v2.4.1（latest）发布证据

- v2.4.1 发布时点：`release-evidence.json` 为 `channel=latest`、`p0_latest_ready=true`；P0-01–P0-09 均为 pass（用户在安装版 v2.4.1 复核/验收，未改动路径沿用既有真机证据）。不得把 E307 残余已知问题写成已修复。
- 离线 153/153、Electron 12/12、check_arch PASS；E304/E305 的 QA/Tag 规则 dev 抽测见 `docs/SMOKE.md`，E306/E307 的 dev 抽测见下节，E308/E309 离线与 dev 运行时分类探针通过；用户安装版复测见下节。
- v2.3.7 发布时点的 P0-01–P0-09 pass 证据记录在 [archive/releases/RELEASE_2.3.7.md](archive/releases/RELEASE_2.3.7.md)；v2.4.1 按用户安装版复核/验收与既有真机/dev 证据记 pass，未重跑 N1–N24 全量安装版矩阵。
- `docs/P0_GUARD_INDEX.md` 的逐项守卫生效范围与后续待办仍保留 🧪；latest 通道依据为 `release-evidence.json` 的 pass 记录，细节以 `docs/SMOKE.md`、`docs/P0_GUARD_INDEX.md`、`docs/BUGS.md` 为准。
- E294–E309 的逐项安装版回执以用户 v2.4.1 复核/验收、Release notes 与本文件为准；E307 首屏残余仍待后续修复。

### 2026-12-18 · E325 inline assist v2 打包安装版复测（win-unpacked，通过；未跑 Setup）

- 构建：`main` `8f58265` package 2.4.1；PyInstaller 重建 sidecar；electron-builder 26.18.0 生成 `Serapi-Setup-2.4.1.exe`（130,045,822 bytes）与同资源 `win-unpacked`；`verify-clean-package.cjs` = 无本地 profile/user data。用干净 Electron runtime 副本绕过运行中 dev 的锁定 `SerapiSession`，不打包用户配置。
- 环境：`electron/dist/win-unpacked/Serapi.exe`（app.asar 含 v2 helper，2,710,321 bytes），fresh 隔离 `LOCALAPPDATA`，fixture 模式，CDP 9226；合成 2 段，无真实项目/正文/URL/GUID。**未运行 NSIS Setup 覆盖现有安装，因此不是 Setup 安装回执。**
- 通过证据：旧段同源句为空目标显示 `句级复用 · 同文档 #1 · 完全一致 · Tab 接受 · Esc 关闭`；真实 CDP `Input.insertText("打开")` → ghost 只显示 `设置界面。`，meta `句级续写 · 同文档 #1 · 前缀匹配 · Tab 接受 · Esc 关闭`，ghost 父节点 BODY/编辑根外；真实 Tab 后 target/tgt=`打开设置界面。`、dirty=true、ghost hidden/candidate null。注入一条源句完全相等、rate=99% 的合成 TM hit 并清空旧段同句目标后 → `TM 精确命中 · 合成TM-A · 完全一致 · 命中率 99% · Tab 接受 · Esc 关闭`，kind=`tm-reuse`；真实 Tab 后同样新值、dirty=true、ghost hidden。
- 产物指纹：`win-unpacked/Serapi.exe` SHA-256 `A16E1EE1553951C170ADD0B18B787322FBD561977D2A85BC86A59D0BEEB25948`；`Serapi-Setup-2.4.1.exe` SHA-256 `F5D73C00C5A2E8F55BF9E0B5AEF6BF5F994FACD83A4A1E4DB41D269C7BC8FE89`。
- 未覆盖/边界：Setup 安装向导及默认安装目录实装；IME/退格/带 Tag/多句歧义等其余 E325 清单由离线 controller 守卫覆盖，本轮安装版二进制只抽测了复用、前缀续写和 TM 精确三条。自动化窗口 rAF 未 tick，首条复用候选在焦点/选区就绪后由 `evaluateSentence()` 触发；focusin→rAF 定时由离线测试守卫。
### 2026-12-17 · v2.4.1 安装版用户复测/验收（latest 提升依据）

- E306：用户在安装版 v2.4.1 反馈已修复；E308/E309：用户反馈未见问题。
- E307：用户在安装版 v2.4.1 复测仍会短暂显示前窗口，未出现骨架；用户表示不影响功能、可以就先这样，接受为已知问题，后续继续修复。
- P0：用户确认在安装版 v2.4.1 复核/验收 P0 项，授权将 release evidence 记为 P0 全 pass、channel=latest；既有 v2.3.7 真机证据与 2.4.0/2.4.1 dev 证据作为支撑。
- 据此 v2.4.1 由 prerelease 重发为 latest；业务代码未变，E307 残余保留在 `docs/BUGS.md`。

### 2026-12-16 · dev 冒烟复测（E302/E303/E284/E288；非安装版回执）

环境：dev Electron（CDP 9224）+ 真实 memoQ 测试文档，只用 2500 段 A、2150 段 B；只记录段号/布尔/计数/时序，不含 URL、GUID、项目名、正文。E302/E303/E284/E288 探针未做服务端写回；E288 受控探针的合成脏行/草稿已清理并刷新复原。随后追加的 P0 写回/确认在受控测试行做了可恢复的服务端写回，见下。

| 项 | 结果 | 脱敏证据 |
|---|---|---|
| E302/E303 A↔B 切换 | dev 通过 | A（2500 段，current 1040）↔ B（2150 段，current 1061）。点击任务后 `engineSync.isDocumentSwitching()===true` 且 picker 仍开；立即点击旧列表 1032/1060、程序 `selectSegment` 均不改变 current；commit 后 rows、current 与 memory 一致，A/B 记忆互不覆盖。两次运行 A→B 为 4295/1252ms、B→A 为 244/717ms（第二次在进程重启后）。 |
| E303 同文档重选 | dev 通过 | 重选当前 2500 段任务：switching=true、picker 打开；旧列表点击不改变 current；约 185ms 完成，仍同 doc/current 1040，picker 关闭。 |
| E302 页面重载 | dev 通过 | workspace Page.reload 后同 doc、rows=2500、current 1040，`_dirty/_userEdited=false`。 |
| E302 进程重启 | dev 通过 | dev Electron 完全退出并重启后：同 doc A、rows=2500、current 1040 且与 memory 匹配，`_dirty/_userEdited=false`，virtualRowsEnabled=true。 |
| E284 IME 根目标 | dev CDP 路径通过；物理 IME 待测 | `Input.imeSetComposition`：`compositionstart` isTrusted、target=`DIV.target-editor.b-target-editor`（根）、isTargetLine=false；`editorInput.isComposing()===true`；`_dirty/_userEdited=false`；取消后 composing=false、preedit 消失、标记仍 false。 |
| E288 非虚拟窗口滑动 | 受控 dev 探针通过；自然非虚拟文档/安装版待测 | #209 修复前真实 `workspace.normalize` result 无 `ok` 字段，`applySegmentWindow(900,1040)` 返回 false、rows 仍 2500；#209 后返回 true、rows=300；受控非活动脏行的 tgt/tgtLines/`_dirty`/`_userEdited`/`_serverTgt`/`_localEditSeq` 均保留；清理合成草稿并刷新后 rows=2500、current=1040、干净。探针把 virtualRowsEnabled 强制 false，属受控路径，不是自然非虚拟文档验收。 |

#### 2026-12-17 追加 · P0 写回/确认/权限/状态受控 dev 抽测

测试文档 A（2500 段）的两个测试行，只记段号/布尔/长度/哈希/状态；未把正文写入日志或仓库。写回/确认后已恢复原正文与状态。

| 项 | 结果 | 脱敏证据 |
|---|---|---|
| P0-01/P0-02 写入回读 | dev 抽测通过 | 行1041（单行、无 Tag、edited、unlocked）附加临时标记后保存：本地/服务器回读长度 32→36、内容哈希一致、服务器 rowId 与 `seg.key` 匹配、状态 edited；随后 Backspace 移除标记并保存：长度回 32、哈希回原值、服务器状态 edited。两步服务端回读按 rowNo 1041 取值。 |
| P0-04 确认同一 rowId | dev 抽测通过 | 行1041 `saveCurrentSegment(true)`：服务器状态 edited→reviewer2，server rowId 与 `seg.key` 匹配，正文保持原值；本地先乐观 confirmed，随后自动前进到行1042。随后行1041 做一次编辑+保存：服务器状态 reviewer2→edited；移除临时编辑并保存后正文长度 32/哈希回原值，最终 local/server 同为 edited、dirty/userEdited=false，current 回1040。 |
| P0-05 无编辑不改状态 | dev 抽测通过 | 选中行11（confirmed，无编辑）执行保存动作：toast/状态栏「无修改，未写回」；本地与服务器状态仍 confirmed，dirty/userEdited=false（后查服务器 row11 仍 confirmed）。 |
| P0-07 锁定权限 | dev 抽测通过 | 行1（locked=true、edited，无改动）尝试确认动作：toast「当前行已锁定，不能保存/确认/拒绝」；本地/服务器状态 edited、内容哈希不变、dirty/userEdited=false。 |

#### 2026-12-17 继续 · P0 扩展 dev 抽测

| 项 | 结果 | 脱敏证据 |
|---|---|---|
| P0-06 Tag 行写入 | dev 抽测通过 | 行1040（edited，目标 3 Tag/3 pill）：追加临时标记 → 保存 → server readback 长度 26→30、哈希一致、tag 数 3、rowId 匹配、status edited；移除标记并保存 → 长度 26/原哈希、tag 3、status edited。 |
| P0-04/P0-05 R2 行写回确认 | dev 抽测通过 | 行7（reviewer2，无 Tag）：编辑保存 → server status edited；确认 → reviewer2，3 秒后仍 reviewer2；移除临时编辑保存 → edited；再次确认 → reviewer2，最终正文恢复原哈希，local dirty/userEdited=false，确认后本地自动前进到行8。 |
| P0-09 写入失败保留本地编辑 | dev 部分通过；完整回滚待测 | 行1041 临时编辑后，将 Engine 页面 CDP 置离线再保存：server 内容未变（原 32 字/原哈希），local 仍 dirty/userEdited、临时文本保留，toast/状态栏提示「…草稿已保留」。恢复网络后清理合成草稿并刷新，rows=2500、current 回1040、行1041 干净。该未加载 detail 基线的行未生成 localStorage 草稿槽，故未验证“失败后切走再回来”；确认失败见下、安装版状态稳定仍待。 |
| P0-09 确认失败 | dev 抽测通过 | 行1041 临时编辑后，Engine 页面仅阻断 confirm endpoint 而保留 write：write 成功（server 内容 36 字/含临时标记、status edited、rowId 匹配）；异步确认结果失败，toast/状态栏「确认未生效」，local status edited、dirty/userEdited=false、正文 36 字保留、current 自动前进到1042。解除阻断后重选行1041、移除临时编辑并保存 → server 内容回原32字/原哈希、status edited、rowId 匹配。 |

边界：以上都是 dev/CDP 结果，不是 Setup 安装版通过。已补 dev 抽测：Tag 行写入回读、R2 行编辑/保存/确认与 3 秒状态稳定、写入网络失败保留内存编辑、确认 endpoint 失败时写回成功但确认未生效且正文保留（未验证草稿槽/切走恢复）。仍需安装版/用户复测：只读/跟踪修改权限、写入失败后的切走恢复/草稿持久化、安装版确认状态稳定、E284 物理系统 IME、E288 自然非虚拟文档。P0 行状态继续 🧪。

### 2026-12-17 · E306 IME 上屏后收编 dev 探针（CDP 合成，非物理 IME/安装版）

测试文档 A 第 2 段（2500 段测试文档），仅记录布尔、长度、段号、计数；未输出正文。无服务端写回；测试行经 reload 恢复，草稿集合恢复原值。

| 项 | 结果 | 脱敏证据 |
|---|---|---|
| E306 修复前 | 复现吞字 | CDP `imeSetComposition` 1 个合成字符：compositionend 后 DOM 第 0 行 22→23、model 仍 57、`dirty/userEdited=false`；切到第 1 行按 Enter 后第 0 行回 22 字。 |
| E306 修复后 | dev CDP 通过 | compositionend 后 `model=58`、DOM 第 0 行 23、`dirty/userEdited=true`、`localEditSeq=1`、composing=false；切到第 1 行按 Enter 后第 0 行仍 23、新行建立、`localEditSeq=2`。 |
| 事件顺序 | 证实缺口 | CDP 事件顺序探针确认 Chromium 最终 `input` 早于 `compositionend` 且 `isComposing=true`；dev 真实编辑器上复现了对应的上屏后 model 未更新。 |
| 回归 | 通过 | 离线 153/153、Electron 12/12、check_arch PASS；compositionend 空组合不置脏、非当前段拒绝收编、Tag 徽章不进 Enter 后文本、组合中拒绝行合并/插入。 |

边界：这是 dev CDP 合成输入验证，不等同于物理输入法或 Setup 安装版通过。用户当前物理中文 IME 的 MTPE 填字/改字→换行/续写/数秒后回看，以及真实 Tag 行的 Enter 拆分仍需按 `docs/SMOKE.md` E306 复测。P0-03 状态继续 🧪。

### 2026-12-17 · E307 深段启动首屏 dev 探针（非安装版）

测试文档 A（2500 段），记忆深段 1040；测试前将 Engine 窗口回到首行（只重置窗口，无服务端写回），同一进程内禁用缓存重载 3 次。只记录段号、计时、计数，不记录正文。

| 项 | 结果 | 证据 |
|---|---|---|
| 改前 main `5f8e336` | 首窗口闪现 | 首次可见为首窗口行 1..6（281/355/408ms）；记忆段 1040 到 427/440/510ms 才可见。错误窗口可见约 85–146ms。 |
| 改后本 PR | dev 首屏通过 | 首次 DOM 渲染仍为首窗口，但被 `workspace-booting` 隐藏（147/280/335ms）；首次可见为记忆段附近窗口（397–437ms，首屏段号由 1030 起且含 1040），未再出现首窗口。 |
| 目标时延 | 同量级 | 记忆段可见时间与改前接近（样本 n=3）；消除错误首屏是确定收益，本轮不宣称大幅提速。 |
| 回归 | 通过 | 离线 153/153、Electron 12/12、check_arch PASS；预取 key 校验、暂态脚手架扩展、已加载行跳过、虚拟目标、记住开关与代次丢弃有离线守卫。 |

边界：这是 dev 页面重载探针，不是安装版通过；只覆盖已有工作区快照的启动路径。Engine 未就绪进入空分支的冷启动、安装版冷/热启动与弱网回落仍需按 `docs/SMOKE.md` E307 复测。不新增持久内容缓存。

## 2.3.3（历史 prerelease；保留 dev 证据）

- 2.3.2 遗留 dev 人工观察：E256/E257/E258/E259/E260 均未再复现；E260 冷启动/频繁切段 loading 已退出。
- 未在 2.3.3 Setup 安装包上逐项复测；仍按 E247/E249–E260 待真机。

### 2026-12-14 · dev 真实 memoQ 文档（E264–E271）

测试使用 5 段脱敏文档；仅记录段号、状态、请求次序和布尔结果。正文、URL、GUID、项目名与账号未进入记录。延迟、空读取和读取失败使用注入场景，不冒充服务器自然故障。

| 项 | 结果 | 脱敏证据与未覆盖项 |
|---|---|---|
| E264 | 通过 | 立即切行、连续输入和最新草稿快照通过；无服务端写回，原内容已恢复。 |
| E265 | 可执行分支通过 | 未收敛提示、继续编辑失效、读取失败、pending 延迟和内容保留通过；真实 R2 行 watchdog 未覆盖。 |
| E266 | 通过 | 真实保存/确认各 1 次；pending 阻塞较低/较高等级的非权威状态，ack/readback/user-action 可投影，过期后恢复。确认读回为 `reviewer1`（高于 `confirmed`）。 |
| E267 | 通过 | A→B→A、同段强制刷新和清空后的迟到响应隔离通过。 |
| E268 | 通过 | 并发 hits、乱序响应、旧错误隔离及显式 rowId 校验通过。 |
| E269 | 通过 | 8 次注入空读取后第 9 次目标读取成功；rows/total/docUrl 直接投影一次，保存/强制退出分支通过，无写回。另有 1 次并行后台读取，不是 fallback 的额外投影读取。 |
| E270 | 通过 | 连续输入、target-only 高亮、QA、统计、双行 cache、locked/IME 和恢复通过；`tmHitsReq`/`invalidateHits` 均 0 次。实际 AR 插入未覆盖。 |
| E271 | 部分通过 | 新增、编辑、快速新增、当前行双 cache 失效、相邻行 cache/timer 保留和旧响应隔离通过；删除 API 未成功，删除路径不记通过。2 个合成测试条目待从 memoQ 术语库 UI 按 `serapi-smoke-` 前缀清理。 |

恢复与边界：第 4 段正文/行结构已与服务端初始快照核对一致，状态恢复 `edited`；其他段状态未变，4 项原有本地草稿恢复。插桩已移除，正常轮询和 dev 保持运行。以上为 dev 真机结果，不代表 Setup 安装包复测完成。

### 2026-12-14 · dev 真实 memoQ 文档（E272–E273）

| 项 | 结果 | 脱敏证据与未覆盖项 |
|---|---|---|
| E272 | 部分通过 | 第 4 段两个普通 Tag 的历史退化属性已恢复，普通 Tag 写回/恢复通过。第 5 段 7 个视觉与 output 均相同的 Tag：F9 连续插入绑定 occurrence `0–6`，7 个 output=`1` 的 Tag 写回及 PM readback 属性一致；TM 整句插入绑定 `0、1、2`，片段原子选区插入 2 个同形 Tag＋1 个换行并绑定 `0、1`。整句/片段请求均保留完整属性且 HTTP 200，服务端读回逐序一致；每轮后均恢复为 0 个测试 Tag、正文长度 `15`、摘要 `7e063324`，状态保持 `edited`。 |
| E273 | 部分通过 | 颜色规则新增并保存后 2 个 pill 正确标色；完整 `renderEditor()` 0 次、局部投影 1 次、服务器写回 0 次。DOM host、Tag ID、registry token、nativeRef 和光标均保持；原规则和项目语义 profile 已恢复。 |

E272 已覆盖相同视觉且相同 output 的重复 occurrence、F9、TM 整句和含换行的片段原子选区；不同 output/NumID 的同形组合与 direct 写回仍未覆盖。第 5 段 view 保持挂载，两次 direct 尝试均返回 `direct:false`，未强拆 view 或伪造 direct 结果。行 API 真机响应省略 output，view 已在服务器响应后结合 PM 编号验真；direct 仅对响应缺失编号使用受限比较，顺序和完整属性不放宽。E273 仅覆盖颜色规则新增/保存，编辑、快速新增、删除及其他规则类型未做真机组合验证。以上不代表 Setup 安装包复测完成。

### 2026-12-14 · dev 真实 memoQ 文档（E275，v2.3.3 发布后 Tag 修复）

| 项 | 结果 | 脱敏证据与未覆盖项 |
|---|---|---|
| E275-Bug1 | 修复前复现通过，修复后 dev 部分通过 | 弱快照（已绑定源 occurrence、output/NumID 未载入）：修复前 F9 toast「Tag 原生编号尚未载入」、pill 2→2 零插入，Ctrl+S 发送前拒绝、零 PUT；修复后 F9 插入成功、token 保留完整 nativeRef（文档二第 5 段 output 在、NumID 空的部分弱场景），写回预检推进至 occurrence 绑定阶段（该段原有目标 Tag 为重复同 ID 的合法歧义拒绝，决策 3 语义不变）。修复前后对照实验确认源 Tag 显示变化系服务端段内容变化，与修复无关。 |
| E275-Bug2 | dev 复现通过 | 文档二第 5 段（单行、7 个 display=`<br>` 的 mq:rxt 行内 Tag）：修复前保存 pattern=`<br>` 换行规则后 pill 12→0、源行碎化；修复后换行分类只按内部名匹配，同一操作不再误判，pill 保持。测试规则 rules/deleted 已归零，插入的 Tag 已删除，草稿恢复。 |

未覆盖：output/NumID 均空的文档当前不可用（段内容已变化），全空编号的写回与 view 服务端补编号真机路径待复测；direct:true 路径未覆盖。以上不代表 Setup 安装包复测完成。

### 2026-12-14 · dev 真实 memoQ 文档（E274 弱快照修复复测）

- 修复前：弱快照下 7 个普通源 Tag 虽有 `nativeRef`，但 output/NumID 均为空；F9 生成的 4 个 Tag 在 PUT 前被既有预检拒绝，草稿保留。
- 修复后：真实行列表刷新前后普通源 Tag 均为 7 个、可写回身份均为 `7/7`，语义序列一致且本地无修改。仅弱证据时 F9 为 0 次 DOM 插入。
- 完整详情下连续 F9 插入 4 个 Tag，occurrence=`0,1,2,3`、sourceIndex=`0,2,4,6`；写回后行接口重新读取为 4 个，属性名与正文摘要一致。恢复后再次行接口读取为 0 个，正文长度 `15`、摘要 `7e063324`、状态 `edited`，本地 clean。
- Engine 采集证明本轮写回 `direct:false`：5 段小文档的目标 view 始终挂载，激活相邻段不构成 direct 场景，因此 direct 仍未覆盖。一次确认返回已受理，但状态回读未收敛为 confirmed，本次不记确认通过；既有 E266 的独立确认证据不被此次结果替代。
- 仅记录脱敏段号、计数、编号次序、摘要和布尔结果；未记录正文、真实 URL、GUID、项目名或账号。以上不代表 Setup 安装包复测完成。

## 2.3.1

- TDZ：用户真机确认 2.3.0 安装版连接 memoQ 后工作区可打开；待 2.3.1 安装包复测 E247。
- 自动进入工作区：dev 长文档已测，待安装包计时 E248。
- R2 watchdog、TM 跳转、筛选草稿提示、术语诊断、自动跳转焦点、稳定高亮：dev 有验证，安装包待复测。
- 详情/相似句可读性：dev 人工观察 E256 待回执。

## 当前待真机

- E247 TDZ 安装版复测；
- E248 自动进入工作区耗时记录；
- E249 TM 同文件跳转；
- E250 R2 确认行编辑写回；
- E251 筛选草稿提示；
- E252 术语 500 日志/权限；
- E253 自动跳转高亮/光标；
- E254 加载完成后段列表/TM 不重绘；
- E255 鼠标移动不触发段列表重绘；
- E256 TM/TB 详情与相似句可读性；
- E257 详情字号、深色 diff、相似句默认布局、延迟刷新；
- E258 符号术语高亮与 TM/TB 加载耗时；
- E259 切段/自动跳段刷新与高亮抖动；
- E260 冷启动/切段 TM/TB 永久 loading；
- E261 R2 行编辑/确认写回；
- E262 网页端编辑/确认实时刷新；
- E263 长文档术语检测；
- E271 术语删除 API/清理，以及 Setup 安装包复核；
- E272 不同 output/NumID 的同形组合与 direct 写回；
- E273 其他规则类型及编辑、快速新增、删除的组合真机验证；
- E274 direct:true 场景与确认状态收敛复测。

E257–E260 有 dev 观察，但未在 2.3.3 Setup 安装包上逐项复测；E261–E263 待 2.3.3 Setup 复测。E264–E270 已完成上述 dev 真机验证，E265 的真实 R2 分支、E270 的实际 AR 插入和 E271 删除路径仍未闭环。

## 历史

- [SMOKE_RESULTS_2026-12-08.md](archive/smoke/SMOKE_RESULTS_2026-12-08.md)：E1–E256 及更早完整记录。
- 冒烟步骤仍看 [SMOKE.md](SMOKE.md)，不要从历史结果复制过期步骤。

### 2026-12-14 · dev 真实 memoQ 文档（E277，Tag 写回 memoQ 语义）

| 项 | 结果 | 脱敏证据与未覆盖项 |
|---|---|---|
| E277-写回 | 通过 | 修复前同段写回被「Tag 无法唯一对应原文 occurrence」拒绝（E276 复现）；修复后 Enter 加视觉换行再 Ctrl+S：toast「已保存」，目标 6 行（5 行+新增），源 7 个同名同号弱编号 Tag、目标 4 pill，readback 校验通过。再次保存（新 bundle 桥接路径）同样通过，实时 QA 列出 9 条段内警告（数字缺失等真实内容）。 |
| E277-恢复 | 部分通过 | Backspace 删除新增空行再保存：5 行、4 pill、状态已保存。行数/pill 与基线一致；正文渲染长度 41→53（+12），来源未完全定位，已请用户目检第 5 段。状态保持 edited。 |
| E277-lint | 通过 | lintEngine 端到端恢复（此前真实页面恒 missing-lint）：受控 7 源/4 目标同种类 token 流返回 2 条「缺少 tag」警告；外来种类单测覆盖「译文包含原文不存在的 tag」。 |

未覆盖：direct 写回路径；恢复后正文与用户原始内容的逐字对比（待用户目检）。以上不代表 Setup 安装包复测完成。


### 2026-12-15 · dev 真实 memoQ 文档（E278）

仅记录段号、计数、布尔结果；正文、URL、GUID 与项目数据未进入记录，测试全程未写回任何段。

| 项 | 结果 | 脱敏证据与未覆盖项 |
|---|---|---|
| E278 | 通过 | 533 段基线 19 源 pill/19 译文 pill/36 个 br 内容 pill。点 br pill 打开新增表单：pattern 预填家族名、显示内容条件预填 br、作用域选择可见且默认本项目；分类换行时颜色/图标/关闭/字数/行数字段隐藏。保存后规则列表 2 行（「项目 · 内容 br」+「全局」种子）；重分类后仅 img 内容 Tag 保留 pill（源/译文各 1），18 个 br pill 全部变视觉换行——19 行末尾内容不同的 Tag 未被误伤（修复前全家族被覆盖）。列表编辑打开编辑模式：层标识「项目规则」可见、作用域选择隐藏。恢复默认后回到 1 行（全局种子），计数与基线完全一致。附带观察：tag-projection 刷新路径 data-label 未转义（属性经 DOM 写入无注入风险，仅 dataset 值不一致），已登记 BUGS。 |


### 2026-12-15 · dev 真实 memoQ 文档（E279）

仅记录段号、计数、字符码点与布尔结果；正文、URL、GUID 与项目数据未进入记录。

| 项 | 结果 | 脱敏证据与未覆盖项 |
|---|---|---|
| E279-emoji 写回 | 通过 | 修复前同段插入非 BMP 字符（码点 128561）写回整体 400（`symbols[122]` 无法转 UInt16）；修复后代理对按码元拆分，写回保存成功，删除后再次保存恢复原状（文本长度与基线一致）。 |
| E279-全选删除 | 通过 | 修复前 Ctrl+A+Backspace 内容清空但 37 行结构残留；修复后折叠为单一空行，Ctrl+Z 一步恢复（行数/文本长度/尾部码点与基线完全一致）。附带修复 Ctrl+A 门对 contenteditable 根恒失效的问题（真机拦截从未生效）。 |

未覆盖：macOS 与 Setup 安装包路径；其他非 BMP 字符变体（数学符号等按同一码元路径处理）。以上不代表发版安装包复测完成。
