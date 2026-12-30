# SMOKE 结果（当前窗口）

## 2026-12-25 v2.5.5 安装版 N1–N24 全量真机矩阵（真实 memoQ + 合成 2500 段）

> 环境：用户已打开的安装版 `C:\软件\Serapi-electron\Serapi.exe`（FileVersion `2.5.5`、ProductVersion `2.5.5.0`），真实 memoQ 已连接，打开的合成测试文档为 `serapi_smoke_2500_zh-ja_tags.xlsx`（2500 段，`zho-CN → jpn`）。未打开其他项目/文档，未把真实项目名、账号、URL、GUID、正文或截图写入仓库；下文只记段号、状态、合成文字、计数、长度和可见提示。
>
> **严重收尾事故（先读）**：这是用户当前已登录的安装 profile，**不是隔离临时 profile**，且本轮未按 SMOKE E396 前置先备份个人库。仓库上一轮记录显示真实 `~/.serapi/assets/personal.json` 为 1136B、hash `96dc9ae7…`；本轮保存合成词后镜像变成仅含该合成词的 1 条 / 483B，删除合成词后为 `entries=0` / 38B、StarDict `wordcount=0`。这说明原旧个人库镜像被本轮的非隔离写入覆盖，且未能从备份恢复；工作区 `localStorage["serapi:personal"]` 的首次出现也已是本轮合成值。**N23/N24 的功能动作可复现，但测试没有满足清理/还原前置，二者不记通过，本轮也不能作为清洁的可验收证据。**写入 `localStorage` 的只有本轮合成词；原镜像中的旧词未能保全。个人资产面板仍留一条合成测试短语的本地搜索历史（不是词条）。临时打开过的「词典卡片」已恢复关闭，「词典个人库优先」已恢复勾选；N17 的 QA 开关、N14 的 native tracking 均已恢复。N10 的合成术语留在 memoQ **测试**术语库（完整词对 `烟测词A / スモーク確認語A`；memoQ 删除接口不支持，不能假装已清）。

| 项 | 结果 | 脱敏证据 |
|---|---|---|
| N1 段列表连续/行号 | ☑ 通过 | 表头 `2500 段`；首屏 1–11、1250 附近 1244–1254、2500 附近 2490–2500 连续，无跳号/重复/错位。 |
| N2 激活/读取不同行 | ☑ 通过 | 切到 2、1250、2496、2500 等段，源/译内容对应当前行；进程重启后 2497 仍显示该行内容，无串段。 |
| N3 保存 | ☑ 通过 | 2497 target 追加合成 `[N3TEST]`：目标 19.5/30.5 → 19.5/35 字，`Ctrl+S` toast `已保存当前段`；切 2498 再回 2497 标记仍在；删标记保存后回 19.5/30.5、QA 0。 |
| N4 确认 | ☑ 通过 | 2498 target 加 `[N4TEST]`，`Ctrl+Enter` toast `第2498段 · R2 · 已核验` 并自动前进 2499，列表 2498 为 R2；删除标记后对原内容再次 `Ctrl+Enter`，2498 仍 R2、原内容恢复。 |
| N5 拒绝 | ☑ 通过 | 2499 `Shift+Enter` → toast `已拒绝当前段`、当前前进 2500、列表 2499 `拒绝`；随后在 2499 以空格+Backspace（净内容不变）后 `Ctrl+S`，列表恢复 `编辑`、长度仍 18.5/21.5、QA 4。 |
| N6 跳行/激活 | ☑ 通过 | `Ctrl+G` 到 1250、2500、2497、2498、2499、20 均出现 `已定位到第 N 段` 并加载目标；直达 2500 与未缓存行不死等。 |
| N7 过滤 | ☐ 未验证 | 核心命中成立：原文 `保留标签` → 125/2500；译文 `プレイヤー` → 499/2500；仅确认状态 → 74/2500；确认状态叠加译文关键词 → 15/2500；清除后恢复 2500 行骨架。**不完整的验收点**：未单独覆盖 Tag 字段；清除叠加条件后仍选中 17 段，没有恢复筛选前的 2497 段（只恢复全量骨架，未恢复原选择）。 |
| N8 TM/TB 命中 | ☑ 通过 | 第 1 段 `记忆与术语 7`：`全部7 TM5 TB2 AR0`；第 11 段 `5` 且为 TM；切段正常刷新，不沿用旧列表。 |
| N9 术语详情 | ☑ 通过 | 点第 1 段 TB 条目 `玩家/プレイヤー`，详情显示术语库 `Serapi测试用术语库`、源/目标、`zho-CN/jpn` 与更新来源；缺字段未伪造。 |
| N10 Ctrl+Q 快捷添加术语 | ☑ 通过 | 第 1 段拖选合成源/目标句 → `Ctrl+Q`；首次提示选择库，默认/选中 `Serapi测试用术语库`；字段改为唯一合成 `烟测词A / スモーク確認語A` 后保存，toast `术语已写入 memoQ 术语库`。**残留**：该合成术语仍在测试术语库，见上。 |
| N11 语词检索 | ☑ 通过 | `Ctrl+K` 打开 `CONCORDANCE`，查 `保留标签` 得 `共 12 条语词检索结果`，有序号/记忆字段、源译详情与插入按钮；`Esc` 关闭，未插入、未改当前段。 |
| N12 段信息/注释 | ☑ 通过 | `段信息 2 条` 展开后第 1 段显示表格位置 `ZH-JA!C2` 与 `ID-A (注释) 1`；跳 2500 后为 `ZH-JA!C2501`，随段切换；仅查看未写回。 |
| N13 锁定行 | ☑ 通过 | 第 1 段列表 `锁定`；点 target、`Ctrl+End` 输入 `X` 后仍 16.5/28.5 字；`Ctrl+Enter` toast `当前行已锁定，不能保存/确认/拒绝`；其他段可写。 |
| N14 跟踪修改保护 | ☑ 通过 | 在 native memoQ `工具 → 开启跟踪更改`（工具栏显示蓝色开关）后，2497 target 末尾加 `Z`：31 字草稿，`Ctrl+S` 被挡，toast `文档已开启跟踪修改；整段写回会制造假修订，请在 memoQ 原生编辑器中修改`；native 行 2497 仍以原文 `…発動。` 结束、无 `Z`/修订。native `工具 → 关闭跟踪更改`（开关灰）后同一草稿 `Ctrl+S` 成功 `已保存当前段`；删 `Z` 再 `Ctrl+S` 恢复 19.5/30.5 与 `编辑` 状态。最终 tracking 为关闭。 |
| N15 文档切换 | ☐ 未验证 | 任务选择器能打开（18 个在线任务、7 个项目）；当前合成项目仅 1 个任务（本文件），未发现可用的第二个同项目合成文档。重选当前任务只关闭选择器，未形成可观察的跨文档切换。为遵守“只操作此测试文档”，没有打开其他项目的测试/业务文档，故跨文档恢复与旧状态隔离未验证。 |
| N16 实时 QA | ☑ 通过 | 2497 target 追加含数字的合成标记后，QA 计数 0→1，立即显示 `数字 1处`、`第1行 译文多出数字“3”1处`、`忽略此规则`；清除标记后 QA 回 0；未自动改正文。 |
| N17 QA 规则开关 | ☑ 通过 | 设置 → 质量与限制 → 质量检查规则 → `数字：忽略年份` 勾选/关闭对话框再重开仍为勾选；再取消恢复原值，设/QA 对话框关闭。 |
| N18 QA 跳转 | ☑ 通过 | 第 20 段 QA `数字 1处`（`第1行 译文多出数字“0”1处`）；点击该项后底栏 `QA · 数字 · 第 20 段`、焦点/高亮落在当前行，当前段仍 20、状态 R2、长度 19.5/27 不变、无写回。**范围**：面板写明 `范围：当前句段`，只有段内定位，无跨段 QA 列表，不能声称跨段跳转。 |
| N19 游戏语境栏 | ☐ 未验证 | 当前实现名为设置 → 外观的 `语境卡片`（默认勾选，仅同角色前两句）。全量高级筛选 `角色 regex ^.+$` → 0/2500；负对照 `^$` → 2500/2500，说明本测试文档所有段 `speaker` 均为空。没有同角色前文可显示正例；当前实现无 speaker 时直接隐藏卡片而不是显示明确空态，和矩阵旧验收文案不一致。 |
| N20 角色既往译法 | ☐ 未验证 | 同 N19：全量角色字段为空（`^.+$` 0 命中、`^$` 2500 命中），无可用的有 speaker 段验证角色匹配、同角色既往译法列表或“—”可见态；不能把隐藏卡片记成通过。 |
| N21 个人词典查询 | ☐ 未验证 | 部分通过：完整词典查唯一合成词 `烟测词B7741` 命中 `个人库`（`1 个词库命中 / 共 1 条词条`，释义 `合成释义B7741`、标签 `烟测7741`、状态 `验证中`）；`词典个人库优先` 初始勾选，改为关闭并重开词典后该个人词条仍可查，随后恢复勾选。**局限**：本安装未装 Tomoshi 等普通词典，无第二来源可比，不能验证个人库前置/后置的相对排序。 |
| N22 活用/繁简 | ☐ 未验证 | 本安装 profile 只有个人库、没有已启用的普通词典：完整词典查 `食べる` 与 `食べた` 都显示 `未找到…` 0 词库命中；`食べた` 的候选条可见 `食べた`、`食べる`，但无命中结果。无法验证活用命中、繁简展示、候选排序/回退，环境未提供所需词典数据。 |
| N23 Ctrl+Shift+D 捕获 | ☐ 未验证 | 功能动作成功：第 1 段拖选合成短语 → `Ctrl+Shift+D` 打开 `捕获到本地词库` 并预填所选；改成唯一合成词条 `烟测词B7741`、释义 `合成释义B7741`、标签 `烟测7741`，保存 toast `已加入个人词库（本机）`，随即完整词典命中该条；删除合成词后界面 `还没有个人词条`、再查该词 `未找到`，合成词无残留。**不能验收**：保存前未备份，首次保存把原 1136B 旧个人库镜像覆盖为只有合成词的 483B，最终只剩空库；原旧数据未还原，违反“测试后清理/恢复”的收尾要求。注：本版 `Ctrl+D` 也打开同一捕获窗（与菜单/设置帮助里“Ctrl+D 打开完整词典”的旧文案不一致）；完整词典经词典卡片 `查看全部` 打开。 |
| N24 个人词典持久化 | ☐ 未验证 | 持久化动作本身通过：保存后完整退出并重新启动安装版进程，`memoQ 已连接`，文档 2500 段加载；查 `烟测词B7741` 仍命中个人库同释义/标签/状态。保存后 sidecar 镜像有 1 条、StarDict `wordcount=1` 且索引含该词；删除后 entries=0/`wordcount=0`、再查为空，本轮该路径可写未遇 ACL 拒绝；未单独注入 sidecar 不可用来回退验证。**不能验收**：未先备份且最终没有还原原个人库（原镜像 1136B/旧词被覆盖，结束仅空库），所以不记为通过。 |

**本轮汇总**：16 项 `☑ 通过`；8 项 `☐ 未验证`（N7 命中/叠加成立但原选段未恢复且 Tag 条件未单独覆盖；N15 无安全的第二个合成文档；N19/N20 测试文档无 speaker；N21/N22 本安装没有普通词典可对照；N23/N24 功能成功但个人库备份/还原失败，见上）。后续若补测，必须先备份并恢复个人库；另补齐 N7 清除后选段恢复、N15 跨文档切换、带 speaker 的合成样例、安装 Tomoshi 等普通词典后的 N21 排序与 N22 活用/繁简。

## 2026-12-25 v2.5.5 2.5.5 打包版真机冒烟（真实 memoQ 合成测试文档，用户登录）

> 环境：2.5.5 打包版 `electron/dist/win-unpacked`（本地构建：`Serapi-Setup-2.5.5.exe` 142,565,574 bytes，SHA256 `58103AEA…`）；由用户在独立 smoke profile 窗口登录真实 memoQ 并打开合成测试文档 `serapi_smoke_2500_zh-ja_tags.xlsx`（2500 段）。`LOCALAPPDATA/APPDATA/SERAPI_SESSION_DIR/SERAPI_DATA_DIR` 指向 `electron/node_modules/.smoke-e397` 独立目录；**安装版 `D:\软件\Serapi` 未运行、未触碰；真实 `~/.serapi` 个人库/app.json/背景文件 hash 冒烟前后未变**（personal `96dc9ae7…` 1136B、app.json `eb305b09…`、bgmeta `af6e1de0…`）。测试只操作合成文档 row3（可编辑）及合成个人词条，未记录正文/真实 URL/GUID/账号；结束后关闭进程、删除临时 profile/session 与合成文件。真机真实会话登录成功后先尝试直接复制 2.5.4 会话到隔离 dev 失败（落在登录页），随后用户手动在 2.5.5 打包窗口登录。

| 项 | 真机结果与证据 |
|---|---|
| E385 · 记忆段首窗 | 将 smoke profile 记忆设为 row1040 后重载工作区：首屏可见行 `1029–1043`（15 行窗口）、active=`1040`、编辑器加载 36 字/编辑、hits=7，未先显示 1–100 段；随后记忆 row3 重载回读 68 字/编辑。 |
| E386 · 确认/状态刷新 + 拖选 | row3 以原生输入（CDP `Input.insertText`）追加合成标记：68→80 字/草稿；点确认：约 152ms 时编辑器随合法自动前进切到 row4（状态 R2、len 27、toast「第 3 段 · R2 · 已核验」）；settle 后连续 2.6s `#codePane` **0 次 DOM 变更**、目标编辑器节点未再替换。鼠标拖选原文得到 21 字非折叠选区（锚点/焦点均在 `.line-text.source-text`）。移除标记保存并重载，服务端回读 row3 68 字/编辑、无标记残留。 |
| E387 · 完整词典搜索 | 打开完整词典（食べる）→搜索框输入「年中行事」提交：标题/输入值/结果更新为个人库+Tomoshi，摘要「2 个词库命中/共 2 条词条」，提交后输入框保持聚焦、overlay 保持打开；Esc/关闭恢复。 |
| E391 · TM 更新历史 | 选中 row3 TM 命中，详情实际显示「更新 2026-12-25 10:06:40 · tester10」与「创建 2026-12-25 10:06 · tester10」两行历史（与 TB 一致）。 |
| E392 · 实时 QA/高亮稳定性 | row9→row3 缓存回选：QA 面板仅 2 次 DOM 事件：初态 0（+13ms）、最终 4 个问题（+347ms，fresh hits 完成后一次），无中间闪变；随后静置 3s：QA 面板变更 0、编辑器 DOM 变更 0、`#targetEditor` 未替换、`CSS.highlights` 稳定（term-src 0、term-tgt 0、punct-full 2、punct-half 4）。 |
| E394 · TM 插入后相似度 | row3 列表率 0%（5 条 TM 命中：101%/99%/99%/99%/99%）→双击 99% TM 命中插入：列表 rate 立即 **0%→99%**、状态草稿、译文 68→31 字、toast「已插入 TM（2 个 Tag）」；工作区重载后恢复 68 字/编辑/0%（本地草稿未写回）。 |
| E396 · 个人词典保存/状态/编辑（真实 app，隔离 profile） | 通过「个人资产 → 新增」真实捕获浮窗保存合成词条（状态「已验证」）→ localStorage 3 条，toast「已加入个人词库（本机）」；完整词典查询该词：分组仅个人库、pill `dictv-status-pill is-verified / 已验证`、释义无 `[已验证]`、编辑按钮 1 个；点编辑：浮窗置顶/标题「编辑个人词条」/字段与状态预填；改「废弃」保存：完整词典保持打开并刷新为 `is-deprecated / 废弃`、toast「个人词条已更新」、本地状态 `废弃`。真实旧个人库词条亦以 `is-pending / 验证中` 独立 pill 显示、不混入释义、编辑浮窗可打开。**真实个人库文件 hash 未变**；`dictionary.personal.replace` 在当前真实会话受 ACL 拒绝，仅本地库更新（与既有 ELECTRON_PARITY 记录一致），sidecar 镜像/StarDict 仍待后续。 |
| E393 / E395 · 打包 fixture 计算样式 | 27 行合成列表+透明面板：滚动条 track `color(srgb .133 .161 .153 / .44)`、thumb `color(srgb .910 .929 .914 / .4)`；`bg-clear` 下 `.workspace-backdrop` `saturate 0.9→1`、`transform matrix(1.02)→none`、`blur(0px)`。 |
| 已知基线问题（非本轮引入） | 工作区重载后 `virtualDocumentUrl` 为空（boot 的 `enableVirtualRows` 先于 `currentDocumentUrl` 种子），手动跳转到初始加载窗口之外的行（试 row120/500/1040）会停在「加载中」且无编辑器（active 行为目标行、hitsHint 仍指第 3 段）；v2.5.4 tag 同顺序代码也存在。E385 记忆段重开路径（`jumpToRows` 首窗先于 scaffold）已真机通过。修复建议：boot 先 seed 文档 URL 或 `enableVirtualRows` 后回填 `virtualDocumentUrl`；列入下一版。 |
| 未覆盖/收尾 | 未重跑 N1–N24 全量（现行矩阵入口见 `docs/SMOKE.md` 的 N1–N24 节）；未执行真实失败注入（沿用离线守卫 + 2.5.4 真机失败证据）；E388 自然空响应/409、E390 真实注册表、E389 同文档全量快照单点注入未在本轮复测；未在安装版目录覆盖安装（真机用同一构建 win-unpacked；本地 Setup 构建成功，最终 CI Setup 见 Release）。真实登录会话/数据未提交；临时 smoke profile/session 已删除、进程已停、安装版未触碰。 |

> **发布结果（2026-12-25）**：`v2.5.5` 已发布为 latest（Release <https://github.com/Mameko230/serapi/releases/tag/v2.5.5>）。最终 CI 资产 `Serapi-Setup-2.5.5.exe`：**142,951,107 bytes**，SHA256 `F834DF2D2CCDEDDEE1E25EDA74462F292651FF4FB4DA14FAF97B62185ECE2F8A`（Release API digest `sha256:f834df2d…` 一致；Release body 含 `release-channel: latest` 与 CI installer checksum 行）。Release workflow Run [51770497574](https://github.com/Mameko230/serapi/actions/runs/51770497574) 成功（离线 183/183、构建、上传）。首次 Run 51769672374 在 Offline regression 失败：E393 守卫 `test_segment_list_perf.js:309` 在调用后才取 `Date.now()`，与实现写入的 `Date.now()+400` 仅在同毫秒才通过；PR #358 仅修测试（调用前捕获时间戳，运行时不变），合并到 main `961f2ec` 后重打 `v2.5.5` 标签重跑通过。本地构建版 `58103AEA…` 只用于上述真机冒烟，与最终 CI 资产不同。

## 2026-12-25 E396 个人词典状态 pill / 编辑浮窗 / 优先设置（隔离 dev + 合成个人词条）

> 环境：隔离 dev fixture（`D:\SerapiDev\launch-isolated-dev.ps1 -Fixture`，无真实登录）。sidecar 的 `dictionary.info.personal` 在本轮仍指向真实 `~/.serapi/assets/personal.json`（启动器 `SERAPI_DATA_DIR` 生效于 Electron main，但未覆盖 sidecar 的 assets 路径）；为保护真实数据，本轮 dev **不执行个人库保存/迁移写操作**：仅通过 CDP 注入合成本地词条 `食べる`（已验证、备注/例句/标签）与 `古語`（验证中）并预先设置迁移标记，另用公有 Tomoshi 词典作普通词典对照。真实 `personal.json` 前后 hash 均为 `96dc9ae7…`（1136B，mtime 未变）；合成词条未入库，测试后 dev localStorage 已清除。个人库迁移/保存/镜像链路由离线行为测试覆盖。

| 项 | 结果与证据 |
|---|---|
| E396 · 完整词典渲染 | 查询合成词 `食べる`，CDP：分组顺序 `["个人库","Tomoshi 日中词典"]`；pill 仅 1 个且为 `dictv-status-pill is-verified / 已验证`；编辑按钮 `["食べる"]`；HTML 无 `[已验证]`/`[验证中]` 状态文本；备注「常用义」作为独立注意项、例句「ご飯を食べる」独立显示；摘要「2 个词库命中 / 共 2 条词条」。 |
| E396 · 编辑浮窗 | 点击词条「编辑」后：`#assetCaptureOverlay.hidden=false`，标题「编辑个人词条」，预填词条/读音/释义/备注/标签/状态/例句均正确；计算 `z-index`：捕获浮窗 82 > 完整词典 80；完整词典保持打开。按 Esc：捕获浮窗 hidden=true、完整词典仍 hidden=false（词典忽略后台 Esc）。未点击保存（避免在本 dev 触发 sidecar 真实个人库写入）。 |
| E396 · 优先设置 | 设置 → 术语与记忆出现「词典个人库优先」行与 `#dictPersonalFirst`，默认 checked=true；行文案说明关闭后普通词典优先（下次查词/打开完整词典生效）。界面截图与 `getBoundingClientRect` 布局正常。 |
| E396 · 资产面板/后端 | 离线行为测试覆盖：旧 `personal.json` 合并（本地状态优先、旧独有词条/译法保留）、一次性标记、镜像 payload、迁移失败可重试；`dictionary.add` 转发并校验状态/标签/例句/来源；`dictionary.personal.export/replace` 往返与保存失败回滚；定义文本/StarDict 不含状态；资产面板状态 pill、删除改走 `assets-core.remove` 并镜像。 |
| E396 · 门禁/变异 | 离线全量 183/183；Electron 12/12（含 I18N/MODULE_WIRING/SYNTAX）；check_arch PASS；`git diff --check` clean。5 个临时变异均红并 byte-exact 还原：个人库顺序固定前置、状态 pill 固定「验证中」、禁用编辑入口、迁移不镜像、sidecar add 状态改回硬编码。 |
| E396 · 收尾/待真机 | dev 已停止（dev/installed 进程 0，无遗留 repo sidecar）；dev 背景/资产原始备份已还原、合成 localStorage 已清除；真实个人库文件 hash 未变。真实安装版的个人库保存/状态回显、旧 `personal.json` 合并、sidecar 写入 ACL/持久化与重启保留待按 SMOKE E396 复测。 |

## 2026-12-25 E395 壁纸清晰度 / 清晰模式（隔离 dev + 合成明暗壁纸）

> 环境：隔离 dev fixture（`D:\SerapiDev\launch-isolated-dev.ps1 -Fixture`，无真实登录），程序启动前临时将 `D:\SerapiDev\data` 背景替换为 Pillow 生成的 2400×1500 合成壁纸：暮色湖面（暗调、星空/山脊/细线）与明亮山丘（亮调、云/山丘/草叶）；未使用真实用户壁纸、真实项目或安装版。测试后已 stop dev 并把原背景图片与 meta byte 还原（Hash 相等）。

| 项 | 结果与证据 |
|---|---|
| E395 · 柔和基线 | graphite/dark：`blur 12px`、`saturate(0.9)`、`scale(1.02)`、强度 24%、暗化 18%、面板/编辑器 86%/96%、阅读遮罩 top 0.42–0.54；全页截图里高清合成壁纸只剩很淡的模糊底色（用户反馈的「不够高清」）。 |
| E395 · 清晰预设 | 点击设置「清晰壁纸」后 CDP：body 含 `bg-clear`；`--window-bg-blur=0px`、`--window-bg-opacity=0.72`、`--window-bg-dim=0.06`、`--panel-alpha=0.7`、`--editor-alpha=0.9`；`--glass-scrim-top` 0.42→0.195（亮壁纸）/0.54→0.249（暗壁纸）；backdrop 计算样式 `filter: blur(0px) saturate(1)`、`transform: none`；控件/状态文案显示 72% / 0px / 6% / 70% / 90% 与「清晰模式」。 |
| E395 · 四组合目视 | 1600×1000 全页对照（graphite×暮色、graphite×明亮、paper×暮色、paper×明亮，另存清晰前后柔和图）全部由隔离 dev 截图；清晰模式下星点/山脊线/草叶细节可辨、无块状模糊；段列表、编辑器、右栏正文与标签保持可读，深色主题+明亮壁纸时面板为半透明深色（主文字可读、次要灰字对比度偏低，作为清晰模式取舍记录）；浅色主题+明亮壁纸整体偏亮但正文可读。 |
| E395 · 切换/还原 | 「柔和毛玻璃」后 CDP：blur 12px、opacity .24、dim .18、panel .86、editor .96、`bg-clear` 移除、遮罩 top 恢复 0.54、状态无「清晰模式」、clear 复选框 false；单独勾选/取消清晰模式时 `bg-clear` 与遮罩 0.243↔0.540 往返，滑杆值不变。 |
| E395 · 收尾 | 关闭隔离 dev；安装版 Serapi/electron 进程 0；`D:\SerapiDev\data` 原 `background-image` / `background-meta.json` 已还原且 Hash 与备份相等；合成壁纸与截图仅存 `%TEMP%`（未入库）。本隔离 dev 的 Electron 写 `D:\SerapiDev\data` 受限，host `saveBackground` 未落盘，跨重启持久化/真实用户壁纸/安装版目检待 SMOKE E395。 |

## 2026-12-25 E393 段列表滚动条可见性（隔离 dev + 合成列表/壁纸）

> 环境：隔离 dev（`D:\SerapiDev\launch-isolated-dev.ps1 -Fixture`，无真实登录）fixture 页面；CDP 注入 27 行合成 `.seg` 克隆（仅合成文本）+ 合成渐变壁纸（`linear-gradient`），把面板/编辑器 alpha 设为 0、`has-window-bg`；非真实壁纸/非真实文档。安装版未运行/未触碰。

| 项 | 结果与证据 |
|---|---|
| E393 · 计算样式 | `#segList` 的 `::-webkit-scrollbar-track` 背景 `rgba(34,41,39,.44)`（主题 panel 44%）、border 2px、圆角；thumb 背景 `rgba(232,237,233,.40)`（主题 ink 40%）、border 3px、圆角 999px、min-height 36px；宽 11px（改造前标准 `scrollbar-width: thin` 走原生箭头滚动条）。 |
| E393 · 目视 | 1600×1000 全页 + 左侧裁剪 2× 截图：左栏右侧显示细胶囊轨道与浅色 thumb（滚动到中段），无原生上下箭头/灰块，与合成壁纸/透明面板对比可辨；未做真实亮/暗壁纸矩阵。 |
| E393 · 收尾 | 关闭隔离 dev 进程；安装版 Serapi/electron 进程 0；临时截图仍在 `%TEMP%` 供本轮查看（未入库），未写真实项目/配置。真实壁纸/安装版目检待 SMOKE E393。 |

## 2026-12-25 E388 quick-add 空响应体诊断真机验证（真实 memoQ 合成测试文档 + 页面响应注错）

> 环境：隔离 dev Electron（main `527dd36` + E388，源码 `bridge/bundle.js`），临时 `LOCALAPPDATA`/`SERAPI_DATA_DIR` + 会话副本，`SERAPI_REMOTE_DEBUG=9224`。打开真实 memoQ 上的合成测试文档 `serapi_smoke_2500_zh-ja_tags.xlsx`（2500 段），workspace 加载 2500 段。**未操作安装版窗口或其当前真实用户文档；安装版 7 个 Serapi + 1 sidecar 保持运行。** 真实服务器一般不会自然返回空 body 的 500/409，因此错误分支在真实页面的 `window.fetch` 层仅对 `/terms/quick-add` 的响应做合成注错；`/translation/.../info` 与真实成功调用仍走真实 memoQ。只记录合成文档名、合成术语前缀、状态/布尔与脱敏日志，不记录真实 URL/GUID/正文。

| 项 | 结果与证据 |
|---|---|
| E388 · 真实 `/terms/quick-add` 成功路径 | 修复版 bridge 在真实页面调用 `__md.api.termQuickAddReq(req, {source,target})`（不带 tbGuid，走 `/terms/quick-add`）5 次，均返回 `term-quick-result` / `ok:true` / `tbName:"主术语库"`，成功路径可用。**副作用**：向合成测试项目的主术语库写入 5 条 `E388-*` 合成术语（未清理）；未触碰真实用户项目/文档。 |
| E388 · 真实页面响应注错（5/5） | 仅替换 `/terms/quick-add` 的 Response：空 500 → `term-quick-err` err=`HTTP 500 · 空响应体`、toast=`添加失败：HTTP 500 · 空响应体`；空 409 → err=`术语已存在`、toast=`术语已存在`；500 + `ErrorMessage` → err 原样 `E388 synthetic server message`、toast=`添加失败：E388 synthetic server message`；502 非空 HTML → err=`HTTP 502`、toast=`添加失败：HTTP 502`；200 成功 → `term-quick-result`、toast=`术语已添加到 memoQ：主术语库`。 |
| E388 · 日志/脱敏 | 4 个错误分支日志均为 `[serapi:term-add] terms/quick-add HTTP <status> url=https://example.test/terms/quick-add`（合成 URL 的 `?token=secret-value` 被剥离；不含 synthetic 术语正文）；成功 200 不产生错误日志。 |
| E388 · 限制 | 空 500/空 409 是真实页面响应注错，不是 memoQ 服务器自然返回的空 envelope；自然空响应/真实 409 仍待真实故障窗口复现（SMOKE E252）。首次 CDP Fetch 层拦截未命中，4 个故障用例 + 1 个真实成功用例先到达服务器并写入 5 条合成术语；随后改用页面 fetch 层注错完成 5/5 验证。 |
| E388 · 收尾 | 关闭隔离 dev 进程树（含 sidecar），9224 释放；安装版仍 7 个 Serapi + 1 sidecar；临时 profile/data/session 清理。 |

## 2026-12-25 E387 完整词典浮窗搜索栏（离线行为/契约 + 隔离 Electron fixture；待真实 memoQ/安装版）

> 环境：隔离 dev Electron（main `35e95bf` + 本 PR），`SERAPI_ENGINE_FIXTURE_API=1 SERAPI_WORKSPACE_ONLY=1`，临时 profile/data（`%TEMP%\serapi-e387-fixture`），原始合成 fixture（`攻撃力が上がった。` 等）。**未登录/未连接真实 memoQ；安装版 7 个 Serapi 进程保持运行、配置未动。** 临时 profile 没装词典，因此 `dictionary.query` 返回无命中；命中结果渲染由 `tests/test_dictionary_view.js` 的合成 sidecar 响应覆盖。截图仅包含合成源文/界面（`%TEMP%\serapi-e387-search.png`）。

| 项 | 结果与证据 |
|---|---|
| E387 · 离线行为 harness（`tests/test_dictionary_view.js`） | 选区 `ABC` → 触发 `selectionchange` → 模拟点击收起选区、`#dictTerm` 仍 `OLD`、无命中响应 → `openFromCard()` 后 input=`ABC`、`calls[0]=['dictionary.query',{word:'ABC'}]`、空态含 `ABC` 不含 `OLD`、输入框聚焦/caret=[3,3]。输入 `  食べる  ` + Enter → 查询 `食べる`、input=`食べる`、分组 `dictv-source-group` 命中渲染、`dictCount=1`、焦点仍在输入框。IME composing Enter 不查询；空 Enter 不查询且 toast「请输入要查询的词」；表单 submit 同链路；无选区回退 `CARDWORD`；`openForWord('候補')` 同步 input。 |
| E387 · 离线契约/门禁 | `python tests/test_dictionary_view.py` → `DICTIONARY_VIEW_CONTRACT: PASS`（新增 `dictSearchForm`/`dictSearchInput` 目标）；`python tests/run_all.py --full` → 183/183；`npm --prefix electron test` → 12/12；`python scripts/check_arch.py` → PASS；`docs/FONT_AUDIT.md` 已按新 CSS 重新生成。 |
| E387 · 隔离 Electron fixture（真实 workspace DOM/sidecar） | 选中编辑器原文 `攻撃力` 时 `#dictTerm` 仍 `—`（220ms 防抖尚未返回）、`getSelection()='攻撃力'`、anchor 在 `#codePane`；收起选区并调用已绑定的 `#openDict` 处理器后：`#dictOverlay.hidden=false`、`#dictSearchInput.value='攻撃力'`、`activeElement.id='dictSearchInput'`、selectionStart/End=3、`#dictTitle='攻撃力'`、`#dictSummary='未找到词条'`、`#dictEntries` 空态含「未找到「攻撃力」的词条」与候选 `攻撃力`。真实键盘输入 `食べる` 后按 Enter：input=`食べる`、title=`食べる`、空态更新为「未找到「食べる」的词条」、`aria-busy=false`、**activeElement 仍为 `dictSearchInput`**（可继续改词再搜）。截图 1600×1000 显示搜索栏在标题/结果区上方，标签/输入框/搜索按钮布局正常、不遮挡关闭按钮。 |
| E387 · fixture 限制 | 临时隔离 sidecar 的 `config.get` 回 `show_dict_card:false`（未读到临时 app.json 的 true），因此 `#dictSection` 在 fixture 中隐藏；用已绑定 `#openDict` 点击处理器程序化触发（真实用户启用词典卡片时按钮可见/可点）。未向 sidecar `config.update` 写入任何配置，避免误写真实 profile。真实卡片可见路径与真实词典命中/变形查询待安装版/真实 memoQ 复测。 |
| E387 · 高亮/边界 | 不改 `dictionary.query` 协议、`renderResult` 来源分组、条目展开/候选/重试、错误态；不改编辑器/高亮/写回/确认；无新存储 key、网络目的地、遥测；`dictionary-view.js` 不新增 deps。搜索栏只读本地已导入词典。 |

## 2026-12-25 E386 确认后核验/状态刷新不重建编辑器 + 原文可拖选（离线 + 隔离 fixture；待真实 memoQ/安装版）

> 环境：隔离 dev Electron（main `427c813` + 本 PR），`SERAPI_ENGINE_FIXTURE_API=1 SERAPI_WORKSPACE_ONLY=1`，临时 profile/data（`%TEMP%\serapi-e386-fixture`）；CDP 注入合成 Engine API（行内容为 `Source one./Target one.` 等，`rowId=r1..r3`）；确认/写入/状态均为合成。**未登录/未连接真实 memoQ，未触碰安装版进程（7 个 Serapi 进程保持运行）和用户真实会话。** 记录仅段号/时间/布尔/合成文本，不含真实项目数据。

| 项 | 结果与证据 |
|---|---|
| E386 · 离线门禁 | `python tests/run_all.py --full` → **183/183 passed**（60.3s）；`npm --prefix electron test` → 12/12；`python scripts/check_arch.py` → PASS。新增/扩展：`test_engine_generation_guards.js`（status-only 轮询原位投影不 apply/render/detail、live 对象保留、status 更新、hits 刷新、签名短路、真实文本变化仍全量）、`test_write_flow_guards.js`（末行确认不重绘）、`test_engine_events.js`（row-changed 不排 detail/全量）、`test_segment_memory.js`（pointerdown 不抢焦点/重绘丢焦恢复）、`test_editor_render_guard.js`（root 持焦恢复 caret）。 |
| E386 · 修复前对照（隔离 fixture，`#codePane .b-target-editor` 节点身份变化计重建） | 单段（确认后无下一行）：确认后约 **43 ms** 一次、约 **3.8 s** 一次（3.8 s 那次实际是 2 次 `renderEditor`：全快照 + loadSegmentDetail），光标/焦点丢失。多段（自动前进到第 2 行）：仅自动前进换新行时约 7–35 ms 的初始渲染；约 **3.8 s** 的 3 s 轮询再替换 DOM 2 次，**光标 offset 2→0**。模拟 `row-changed`：除自动前进外，约 **2.5 s、2.8 s** 又重建（含 detail sync），之后轮询再重建。 |
| E386 · 修复后（同一 fixture/流程） | 单段：确认后到观察结束 **0 次**重建，`#targetState` R2、待核验/已核验文字更新；无外部交互时放置的光标（offset 3）未被刷新链重置。多段：仅自动前进到新行的首轮 2 次渲染（约 8–25 ms，属于切到新行）；之后 **3.8 s 轮询、`row-changed`、`rows-updated`/`row-content-updated` 均 0 次重建**；无外部交互时光标 offset 2 保持，在行中插入 `Z` 后 offset 3、状态「草稿」正常。（fixture 窗口可见，人工点击/移焦会改变 activeElement，不纳入“重置”判定；以 DOM 节点身份重建计数为准。） |
| E386 · 原文拖选（可信 CDP 鼠标，行首→行尾） | 修复前：确认后 1–3 秒内前三次拖选，`getSelection()` 为空、`activeElement` 仍是 `targetEditor`（5 s `focusout` 恢复器抢回焦点）；5 s 后 control 拖选才得到 `Source two.`。修复后：确认后第一次拖选即得到 `Source two.`（activeElement 回到 body），后续两次同样成功；pointerdown 后 recovery 让位，未见选区被抢。 |
| E386 · 颜色核查（用户截图） | fixture 假 API 直接返回 raw `partiallyEdited`，旧 `status-sync.patchStatusRow` 未归一化，原位 patch 后 `class="badge "`、`data-status="partiallyEdited"`、颜色默认墨色、indicator 无状态色。真实 bridge `bridge/row_status.js fromMeta` + `rows_runtime`/`rows_api` 会把 raw 状态映射为 canonical（`partiallyEdited→edited`、`reviewer2Confirmed→reviewer2` 等），安装版 real path 不应出现；本次同时在 `status-sync` 状态原位投影统一 `normalizeStatus`，fixture 复测 `badge edited`、颜色 `rgb(180,83,9)`、indicator amber；R2 violet 保持。 |
| E386 · 范围/不变量 | 不改写回/确认/核验协议、P0 状态权威规则、存储/网络目的地/遥测；真实文本变化、切文档、force 刷新、虚拟列表仍走既有全量/虚拟路径；高亮（term-highlight/punctuation-view）代码不改，只消除触发强制重绘的根因；右栏 TM/TB 在 status-only 原位更新时对新确认当前段调用 `refreshHitsAfterAction`（守卫断言），真实文本变化仍照旧。 |
| E386 · 边界 | 真实 memoQ 的 `row-changed` 频率/时序与 fixture 不完全相同；fixture 只注入了一个合成 `row-changed`。未复测安装版/真实 memoQ；发布前需在真实测试文档复核（不占用真实登录会话）。v2.5.4 仍为 latest，E386 进入待发版。 |

## 2026-12-25 E385 记忆段首窗根治（离线 + fixture 2500 段 E2E；待真实 memoQ/安装版）

> 环境：隔离 dev Electron（worktree `Serapi-wt-reopen`，基于 main `e6e12f3` + 本 PR），`SERAPI_ENGINE_FIXTURE_API=1 SERAPI_WORKSPACE_ONLY=1`，临时 profile/data。fixture Engine 通过 CDP 注入 2500 段合成行（`SYNTHETIC-SRC/TGT-N`，`rowId=synthetic-row-N`），`listRows` 先返回 1..100、`jumpToRows` 返回目标中心窗口模拟真实 bridge；记录仅段号/时间/布尔。未触碰用户安装版或真实会话。**真实 memoQ/安装版待验证。**

| 项 | 结果与证据 |
|---|---|
| E385 · fixture 2500 段重开 E2E | 种子：`serapi:lastSegmentByDocument[doc]={no:1040,key:'synthetic-row-1040'}`；在 `Page.addScriptToEvaluateOnNewDocument` 里逐 rAF 记录 body/veil/workspace opacity/active/first。时间线：`t≈90ms` workspace-booting、opacity 0、幕布未退（此时 hidden DOM `first=1`，不可见）→ `t≈143ms` `active=1040`、`first=1029`、幕布未退 → 幕布 `t≈1560ms` 才撤下，撤下时 active=1040、首行 1029。结论：**工作区第一次可见就是记忆段**；不再先可见第 1 段/前 100 段再跳。最终 `active=1040`，列表 1031..1128 附近。 |
| E385 · 离线守卫 | `tests/test_engine_generation_guards.js`：docChanged 时先 `jumpToRows`（`listRows` 0 次），首 snapshot 为目标窗口且 current=记忆段索引，`restoreRememberedRow` 早于首次 renderList/renderEditor，首次 renderEditor 即 42；jump 失败回退 listRows；boot `readInitialRowsForDocument()` 也先走 jump。`tests/test_segment_memory.js`：暂态 total 下先预取目标块并立即恢复、无 150ms 等待。相关 `test_workspace_perf_guards.js`、`test_virtual_block_generation.js`、`test_auto_advance_focus.js`、`test_document_switch.js`、`test_tm_jump_virtual.js`、`module-wiring-contract`、`test_app_wiring_only` 通过。 |
| 登录态核查（2026-12-25，用户报“更新后登录态丢失”） | 证据：`profile-version.json` 仍是 2026-11-30 写入的 Chromium 156 标记；2.5.4 未触发 `profile migration`/`clearStaleLoginState`；`main.js` 在 v2.5.3..v2.5.4 无 diff。真实 session 的 Cookies 文件在更新前最后一次写入为 2026-12-24 18:26:21；而我在 18:31、18:42 用**复制会话**（`real-session-full5`）启动隔离 dev/打包版并登录了 memoQ，与用户随后安装 2.5.4 的时间线重合。结论：高度怀疑是**并发复制会话登录使 memoQ 服务端失效了真实会话**（测试副作用），不是 2.5.4 清理 profile/登录态；本次未再使用真实会话，也未改登录相关代码。 |

## 2026-12-24 E383/E384 离线 + dev + 2.5.4 打包版验证（ADR-0030）

> 环境：dev Electron 来自 worktree `Serapi-wt-383`（基于 main `a4e1a2b` + PR #328 改动），独立临时 profile/data。真实 memoQ 会话：隔离会话副本（cookie 导出中途失效过一次，后从完整 session 目录重制 `real-session-full5` 成功；只用测试文档）；只记行号/状态/请求计数/时长/布尔，不记正文/URL/GUID。fixture：`SERAPI_ENGINE_FIXTURE_API=1 SERAPI_WORKSPACE_ONLY=1` 合成 3 行。**NSIS 交互安装未在本次复测；2.5.4 `win-unpacked` 打包版已测。**

> **2026-12-24 2.5.4 打包版复测（win-unpacked，2.5.4.0）**：同一合成 2500 段测试文档、同一真实 memoQ 会话（`SERAPI_SESSION_DIR` 隔离副本，`SERAPI_ISOLATED_PROFILE=1`），sidecar 为打包版 `resources/sidecar`。E383：写回 244 ms、ack 1225 ms、「已核验」**1343 ms**（旧 9115 ms，约 **6.8×**）；353 ms 起 `编辑|待核验`（无「草稿」）、1225 ms `R2|待核验`、1343 ms 仅 `R2`；1 次 PUT + 1 次确认。E384 row9 单 target pill Ctrl+X→Ctrl+V：pill 1→0→1、1 行、34→24→34 字、提示已插入 TM 片段（无跳过/无额外换行）；之后 row3 恢复 68 字/edited、row9 重新确认回 R2/34 字/1 原生 pill；清本地草稿并强制 reload 后复核一致。本地 NSIS Setup 2.5.4 已构建成功（142,543,501 bytes，SHA256 `E368066CBEF106859C801511ADBCA7DD0F65AF6FA6D28C2C624E731DE69A68CF`）；本次静默安装进程卡在 NSIS 初始化未完成，未在 `D:\软件\Serapi` 覆盖安装；打包版验证覆盖 app.asar/resources/sidecar，安装脚本未改动。最终 CI 发布资产：142,940,504 bytes，SHA256 `0168B897086E0AEECC8E79622787A0DCFFBE7A9B8E7274CCD98A56D94CEA28AB`，Release v2.5.4 latest。

| 项 | 结果与证据 |
|---|---|
| E383 · 旧基线（改动前，真实 dev） | 同一测试文档第 3 段：`row-write-result` 154 ms；确认 POST 162→254 ms；`row-action-result` ack 1280 ms；旧 coordinator 在 7799–7958 ms 与 8978–9113 ms 两次 `metaOnly` 后 9115 ms 才「已核验」。DOM：176 ms 起「草稿」、1297 ms 起 R2+草稿、9115 ms 才清徽标。 |
| E383 · 提速后（真实 memoQ dev，合成 2500 段测试文档） | 第 3 段编辑后 Ctrl+Enter：`row-write-result` 151 ms；确认 POST ~247 ms 结束；`row-action-result` ack **1079 ms**；「已核验」**1310 ms**（旧基线 9115 ms → 约 **7.0×**）。DOM：171 ms 起第 3 段 `R2\|待核验`（不再闪现长时间「草稿」），1079 ms ack 仍待核验，1310 ms 只剩 `R2`；核验前后无正文重建/改动（73/74/80 字实验编辑与最终 68 字恢复分别核对）。期间仅 1 次 PUT + 1 次确认，无第二次 PUT。离线守卫验证：ack 仍两次 confirmed 整行读回（中间非确认态复位 streak；之后跟一次 refresh），coordinator ack 后 0 ms 立即单次只读读回结算；单次瞬时低读 250 ms 重读；连续两次低读 `onRegressed`；读异常 `verification-failed` 且清 pin；零重确认。安装版 2.5.4 Setup 待构建后复测（若仅 dev 证据则发 prerelease）。 |
| E384 · fixture 实测（真实 dev 前） | 只选中原文 Tag pill → Ctrl+X：原文 pill 仍在（只复制不删除）；剪贴板有 `application/x-serapi-fragment`（1 个 tag token，`text/plain` 干净无前导换行）且 HTML metadata 存在。fixture 缺 nativeRef，粘贴按 E378 跳过并 toast「跳过 1 个当前原文没有的 Tag」（预期）；不产生额外换行。目标文本选区 Ctrl+X：DOM 删除所选 2 字、状态提示「草稿 · 有未保存修改」、剪贴板 fragment 含 1 个 text token；Ctrl+V 还原该文本。 |
| E384 · 真实 memoQ dev（合成 2500 段测试文档 row9） | 只选中 target 的一个 Tag pill → Ctrl+X：pill 1→0，行数仍 1，长度 34→24，提示「草稿 · 有未保存修改」；在行尾 Ctrl+V：pill 0→1（原 Tag 绑定到当前原文，提示「草稿 · 已插入 TM 片段」，无「跳过」），长度 24→34，行数仍 1，无额外换行/仅键值文本。原文只读：选 source pill Ctrl+X 后 source pill 仍 1、target 1 pill/34 字不变，toast「原文只读，已复制所选内容」。跨原文+译文选区 Ctrl+X：source/target 均未删除、target 34 字不变，toast「选区跨原文/译文两栏，已按纯文本剪切（不含 Tag，未删除内容）」。测试后清本地草稿：row9 回到服务端 34 字/1 原生 pill/R2；row3 恢复 68 字/无测试标记/edited（Engine 重载 + 工作区重载回读）。 |
| 离线门禁 | `npm --prefix electron test` → 12/12 PASS；`python scripts/check_arch.py` → PASS（30 ADR）；`python tests/run_all.py --full` → 见 PR / v2.5.4 发布说明。 |

## 2026-12-24 v2.5.3 安装版真机验证（E381 + E382，ADR-0028/0029）

> 环境：Windows x64 本机，AMD Radeon，1920×1080@100Hz（最大 100Hz）；本地构建的 `Serapi-Setup-2.5.3.exe` 覆盖安装到 `D:\软件\Serapi`（FileVersion 2.5.3）。用户保存并退出安装版后，以**独立临时 profile/data + 复制的已登录测试会话**启动安装目录 `Serapi.exe`（不打开/不修改真实用户项目；真实用户配置与会话文件保留）。测试文档：真实 memoQ 上的合成 `serapi_smoke_2500_zh-ja_tags.xlsx`。只记录行号/状态/请求时序/字数/布尔，不记录正文/URL/GUID。**安装版实测为本轮本地构建 2.5.3；正式 Release 资产由 v2.5.3 tag workflow 重新构建。**

| 项 | 结果与证据 |
|---|---|
| E382 · 默认 GPU 路径 | 安装版（无任何开关）：GPU 进程 `--use-angle=default`、renderer 无 `--disable-gpu-compositing`；真实测试文档可正常编辑/确认/回读与渲染。 |
| E382 · 安装版启动（真实 2500 段测试文档，2 次，窗口前台，probe reload） | 整段 56.4fps（avg 17.7ms，p95 59.8ms，>33ms 9 帧，max 229.9ms）/ 72.0fps（avg 13.9ms，p95 40ms，>33ms 6，max 90ms）；揭开段 84.5fps（2 帧 >33ms，max 50ms）/ 96.4fps（0 帧 >33ms，max 30.1ms）。仍偶发启动长帧；比 v2.5.2 WARP 明显改善但不是零卡顿。 |
| E382 · 打包版合成 3 行 fixture 启动（同构建） | 整段 84.8/95.9fps；揭开段 98.8fps×2、0/83 帧 >33ms、max 19.9ms；第一次整段有 1 帧 199.7ms（揭开前）。 |
| E382 · 显式关闭（打包版） | `SERAPI_DISABLE_HW_ACCEL=1` 与 `--disable-gpu` 启动均回 `d3d11-warp-webgl` + renderer `--disable-gpu-compositing`（旧软件路径）。 |
| E381 · 写回 + 确认（安装版，真实 memoQ） | 第 3 段行内真实追加测试标记后 Ctrl+Enter：请求 trace 仅 **1 次 PUT `/rows/<id>`**（符号编码 body 1706B，解码正文 74 字）+ 1 次确认 POST；约 0.28s「已提交…」并前进到第 4 段；1.46s 第 3 段 R2 + 草稿徽标「待核验」；9.13s「第 3 段 · R2 · 已核验」并清草稿；无第二次 PUT（观察至约 14s 后重载 Engine）。 |
| E381 · 服务端落库/回读 | 显示一次 Engine 触发只读 reload 后刷新工作区并选第 3 段：正文 74 字、末尾含标记、状态 R2 → 写入已落库。删除标记→Ctrl+S：trace 1 次 PUT（请求正文解码 68 字、无标记、200）→ 强制 Engine reload + 工作区重载后回读 68 字无标记、edited。 |
| E381 · 仅确认对照（安装版） | 另一轮只确认不改正文：33 秒后第 2 段仍 R2、无第二次 PUT（观察期内 1 次 PUT）；约 1.4s 待核验 / 约 9.1s 已核验。 |
| E381 · 只读视图刷新与限制 | Engine 未重载前从工作区重读该行可能显示旧正文（readSegment 读 Engine view）；写后仅 `row-view-stale` 记录，下次显示 Engine 才只读 reload；期间曾出现提示「远端副本与本地写回不一致，已保留本地」（本地保留、服务端正确）。强制 Engine reload 后一致。属 ADR-0028 已知取舍。 |
| 测试文档状态 | 合成文档第 2 段由 edited 经一次无正文变更的确认成为 R2；第 3 段测试标记已删除、正文恢复原 68 字、状态 edited（原为 edited）。真实用户项目未打开/修改。 |
| 离线门禁 | `python tests/run_all.py --full` → 182/182；`npm --prefix electron test` → 12/12；`python scripts/check_arch.py` → PASS（29 ADR）。 |
| 冒烟限制 | 未跑完整 N1–N24 安装版矩阵；未在 RDP/VM/多屏/高 DPI/录屏/Intel/NVIDIA 显卡上验证；真实失败注入未在真机重做（离线/既有证据沿用）；安装版启动仍有少量长帧；不宣称 120fps。正式 Release 资产待 v2.5.3 tag workflow 构建。 |

## 2026-12-24 E382 默认 GPU 合成 / 显式软件回退 dev 验证（非安装版）

> 环境：`Serapi-wt-hw` 分支源码 dev Electron 45.5.0（基于 `040c550` + E382 改动），隔离 `.dev-runtime` 临时 profile/data（`SERAPI_ENGINE_FIXTURE_API=1 SERAPI_WORKSPACE_ONLY=1`，合成 3 行 fixture），窗口置前；显示器 1920×1080@100Hz（Win32_VideoController：Current=Max=100）。未登录/未连接真实 memoQ、未读取真实正文/URL/GUID。**安装版待真机。**

| 项 | 结果与证据 |
|---|---|
| 默认路径 · 进程标志 | 无任何开关 plain 启动：GPU 进程 `--use-angle=default`，renderer 无 `--disable-gpu-compositing`；与旧版 WARP 不同。 |
| 默认路径 · 启动幕布（plain，2 次） | 整体 91.1–93.3fps（avg 10.7–11.0ms）；揭开段 100fps、0/83 帧 >33ms、max 10.1–10.2ms；整段仅 2–3 帧 >33ms（max 40–50ms，均在揭开前）。 |
| 默认路径 · 主页→工作区（临时合成 rows，已还原 fixture） | 3 行：退出 100fps / 0 长帧，进入 90.7fps（0/39 >33ms、max 30ms），整段 94.6fps。300 行：退出 100fps，进入 93.2fps（0/41 >33ms、max 30ms），整段 96.1fps。 |
| 默认路径 · 渲染 | CDP 截图 1600×1000：三行列表、编辑器、毛玻璃面板正常，无黑屏/错位；未加载真实 memoQ。 |
| 显式关闭 · 环境变量 | `SERAPI_DISABLE_HW_ACCEL=1` 启动：GPU 进程 `--use-angle=d3d11-warp-webgl`、renderer 带 `--disable-gpu-compositing`（旧软件路径）。 |
| 显式关闭 · 启动参数 | `--disable-gpu` 启动：同上 WARP 软件路径。 |
| 修复前对照（上一轮同机 dev 合成 fixture） | WARP 默认：启动幕布整体 17.4–26.7fps、揭开段 19–21fps（14–17/17–19 帧 >33ms）；主页→工作区 3 行 25–37fps，300 行 32.9fps。上一轮 HW-on A/B 使用主进程实验开关，非最终实现。 |
| 残余 | 揭开前 2–3 帧 40–50ms（HW-on 既有，不是 veil）；300 行进入本轮默认 max 30ms，但上一轮另一 HW-on 运行曾见 2×60ms，需真机观察。100Hz 上限，不宣称 120fps。 |
| 离线门禁 | `python tests/run_all.py --full` → 182/182 passed（40 py + 142 js）；`npm --prefix electron test` → 12/12 contracts PASS；`python scripts/check_arch.py` → PASS（29 ADR，126 源文件）。 |
| 冒烟限制 | 仅隔离 dev + 合成 fixture；未测真实 memoQ Engine 叠加、RDP/VM/多屏/高 DPI/录屏、N1–N24；安装版待真机（SMOKE E382）。 |

## 2026-12-24 E381 真实 memoQ dev 挂载/未挂载对照（A+C，非安装版）

> 环境：`Serapi-wt-write` 分支源码 dev Electron，独立 temp profile/data（仅复制 `app.json`，不复制草稿/正文；登录会话为本地已有测试会话）。测试文档为合成 `serapi_smoke_2500_zh-ja_tags.xlsx`；测试前第 18 段 R2、第 19/20 段 edited（上一轮已修改）。只记录行号、rowId、状态、请求时序与字数长度，不记录正文/URL/GUID。**安装版待真机。**

| 阶段 | 结果与证据 |
|---|---|
| 修复前对照（v2.5.2 源码，临时只读 trace） | row19 未挂载 view：`row-write-result direct:true`，15:41:14.141 仅一次 PUT `/rows/18`，confirm 后 reviewer2，1 分半后仍 R2；row20 已挂载 view：`direct:false`，15:42:07.500 手动 PUT `/rows/19`、confirm，09.369 ack reviewer2，随后 12.545 出现 memoQ 原生 autosave 第二次 PUT `/rows/19`（首次 PUT 后 5.0 s）→ 服务端 `partiallyEdited`，左栏显示编辑。 |
| E381 A（单写回） | 挂载第 20 行 view（Engine 网格滚到 18–24 行）且已隐藏 Engine；编辑第 20 段（追加测试字符）后 Ctrl+Enter：`row-write-result direct:true`、仅一次 PUT `/rows/19`（08:02:40.085，响应 partiallyEdited）；20 s 内**无**第二次 PUT。 |
| E381 C（静默核验） | 同一确认：ack reviewer2 后约 1.2/3.7/7.7 s 轮询，左栏第 20 段一直 R2 且草稿徽标保留，toast「reviewer2（待核验）」；随后 toast「R2 · 已核验」、草稿徽标消失（约 8 s 终态）；状态保持 R2 超过 60 s，无回退。另一轮重复（row20 再次编辑 Z 并确认）同样在约 7.7 s 后「已核验」，无回退。 |
| E381 Engine 只读刷新 | 写时 Engine 第 20 行 view 挂载：写后隐藏视图文字仍为旧长度 44；`showEngine` 后约 4 s 主进程自动只读 reload 完成并挂载行，滚到 18–24 行读到新长度 45（与写入一致）；工作区当前段/状态不变。未向活 ProseMirror dispatch。 |
| 离线门禁 | `python tests/run_all.py --full` → **181/181 passed**（含新 `tests/test_confirm_settlement.js` 等）；`npm --prefix electron test` → **12/12 contracts PASS**；`python scripts/check_arch.py` PASS。 |
| 冒烟限制 | 仅 dev 真实 memoQ + 合成测试文档；非安装版、非 N1–N24 全矩阵；回退路径未在真实服务端人为制造（由 `tests/test_confirm_settlement.js` / `test_write_flow_guards.js` 合成覆盖）。测试文档 row20 正文追加了测试字符并确认；row19 已是 R2。 |

## 2026-12-24 v2.5.2 本日改动 dev 冒烟（E376–E380，用户指定 dev，不是安装版真机）

> 环境：release 分支源码 dev Electron 45.5.0，隔离临时 profile/data（SERAPI_ENGINE_FIXTURE_API=1、SERAPI_WORKSPACE_ONLY=1、临时 LOCALAPPDATA/SERAPI_DATA_DIR + 合成 fixture）；没有读/改真实项目，也没有构建/安装 Setup。仅记录计数、状态、token 结构；测试用合成文本，无真实正文/URL/GUID。用户随后自行在 dev 复测动画并确认可发版。

| 项 | 结果与证据 |
|---|---|
| E376 启动幕布/转场/页签 | 通过（dev fixture）：Page.reload 后 125ms #startupSplash 可见（startup-veil、opacity 1）、232ms startup-booting、约 1049ms is-leaving，随后工作区出现（300 段虚拟脚手架、代码行就绪）；指示条 translateX(0px) scaleX(27)，参考 27px / QA offset 42 width 43 → QA translateX(42px) scaleX(43) 对齐。未做帧率级 profiling；用户 dev 观感由用户复测。 |
| E377 确认状态不回退 | 通过（dev fixture，300 段虚拟列表 + 注入 capabilities.features.rowStatuses=true）：初始第 1 段 manuallyConfirmed / 徽标「已确认」、virtualRowsEnabled=true、freshStatusAvailable=true；仅把 listRows 的第 1 行改成 partiallyEdited、rowStatuses 保持 manuallyConfirmed，并让测试用 refreshRowCacheByRow 把缓存同步为 meta 后，4.5s 与 7.5s 后第 1 段仍「已确认」。补充观察：若把 rowStatuses 也改成 edited（双源一致）则按既有规则降为「编辑」。另：在 fixture 的 refreshRowCacheByRow 完全 no-op 的不真实模型下，2.4s 验证会把 list 当 tie-breaker 短暂降级、下一轮 poll 又恢复；真实 bridge 的 refresh 会 POST /rows 刷新缓存，这提示真实慢刷新场景仍值得日常观察（见 release notes 未覆盖）。 |
| E378 剪贴板单列/绑定/回退 | 通过（dev fixture，原文/译文合成行含普通 Tag、换行）：Ctrl+C 真实复制原文两行 → text/plain 2 行、无译文列/无行号/无空行，fragment v2 的 tokens 为 text×3 + tag:mq:rxt*×1 + newline×1；复制译文只含译文 2 行（text×2 + newline）；混合跨列只写 text/plain（html/fragment 长度 0）且 toast「选区跨原文/译文两栏，已按纯文本复制（不含 Tag）」。失焦后贴回同段原文：目标插入 1 个 Tag pill，tgtLines/.b-target-line 均 3、#editorStat「3 行 · 30 / 46 字」。复制原文行 2 贴到原文无该 Tag 的行 1：目标 pill 0、toast「跳过 1 个当前原文没有的 Tag」、文字与普通换行仍插入、tgtLines/DOM 均 2、统计「2 行 · 9 / 38 字」。>30s/剪贴板管理器只保留 text/plain 仅由无内存缓存/离线测试覆盖，未做实际长等待。 |
| E379 单字中文术语 | 通过（dev fixture）：注入 TB 命中「力」（单字 Han）及「が」/「3」（单字符非 Han，排除）；CSS.highlights 中 serapi-term-src=1、serapi-term-tgt=1，ranges 文本均为「力」；punct-full=2 同时存在。 |
| E380 标点首屏自动高亮 | 通过（dev fixture）：正常选中且已 detail loaded 时、不输入任何字符 punct-full=2；将 fixture readSegment 改为返回 {ok:false} 后重载，_detailUnavailable=true、_detailLoading=false、_detailLoaded=false，临时正文仍显示（1 行）且未输入时 punct-full=2。 |
| 离线门禁 | python tests/run_all.py --full → 180/180 passed（40 py + 140 js）；cd electron && npm test → 12/12 contracts PASS；python scripts/check_arch.py → PASS（27 ADR；92 scripts；21 modules；app.js 4,275）；node --check bridge/bridge.js 通过（release 分支）。 |
| 冒烟限制 | 以上为隔离 dev + 合成 fixture；不是安装版 N1–N24，不是真实 memoQ 长文档确认/回读；E377/E378 的真实 memoQ 语义与慢刷新仍应在使用中观察。Setup 由 v2.5.2 tag 触发的 Windows workflow 构建；本地曾构建但未使用、未安装。 |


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
> 历史窗口：[archive/smoke/README.md](archive/smoke/README.md)（含 2026-12-08 与 2026-12-18 归档）。归档只移动，不删除。
> 当前窗口：`v2.6.2` latest（2026-12-30）。发布证据见 `docs/release-evidence.json` 与 [RELEASE_2.6.2.md](release/RELEASE_2.6.2.md)；2.6.1 及更早的发布说明见 [archive/releases/README.md](archive/releases/README.md)。本文件只保留当前版本与当前待办窗口；12-22 前证据已归档，见 `archive/smoke/`。

## E376 启动幕布与短动效 dev 运行时记录（2026-12-24，仅 dev，安装版待）

> 环境：源码目录 dev Electron 45.5.0，隔离配置目录（`SERAPI_DATA_DIR` / `SERAPI_CONFIG_PATH` 指向临时目录，无真实项目数据），窗口 1600×1000；**不是安装版**。未写入提交的截图；无项目正文/账号数据。

| 项 | 结果与证据 |
|---|---|
| 纸幕首帧与时间线 | 通过（dev）：`localStorage["serapi:startup-tone"]` 为 `light`、默认 paper 配置重载。采样：88ms 起 `#startupSplash` 可见（`startup-veil`、无 mask、opacity 1）；`body.startup-booting`；`#homeScreen.hidden=true`；902ms 仍停留；953ms 进入 `is-leaving`（`--startup-hole` 1.51%，mask 已建立），1065ms 43.43%、1203ms 71.06%、1342ms 92.70%，1481ms hole 106.16% / opacity .849，1620ms opacity .572，1760ms opacity .017，**1802ms `hidden=true`**。停留约 0.9s（就绪晚于最短 650ms），退出约 0.85s 与 rAF 820ms 一致。 |
| 墨玉（dark）首帧 | 通过（dev 真实 dev profile，缓存 `dark` + 实际 graphite）：首帧 `#startupSplash[data-tone=dark]`，body 随后为 `theme-graphite dark`；`ui-config` 同步保持 `cache=dark`。另一次缓存 `light` 但配置 graphite 的采样：102–1037ms 纸幕 → 1145ms 起 `tone=dark` 并 `is-leaving`，说明首次无缓存时配置到达会切墨玉且不额外等待。 |
| 真实落地页 | 通过（dev 无文档）：退场后 `home-mode`、`#homeScreen.hidden=false`、`#welcome.hidden=true`；主页是“把翻译放回一个窗口里”，不是连接卡片。 |
| 主题缓存写入 | 通过（dev + `tests/test_ui_config.js`）：`graphite → dark`、`paper/mist → light`；同步已挂载幕布的 `data-tone`。 |
| 右栏指示条 | 通过（dev 运行时 DOM/几何）：`home-mode` 下 rail 未布局，指示条 `scaleX(0)`；工作区显示后 `ResizeObserver` 恢复为 `translateX(0px) scaleX(27)`（参考 tab offsetWidth=27）；点击 QA 后指示条 `translateX(42px) scaleX(43)`，与 QA tab `offsetLeft=42 / offsetWidth=43` 一致；`qaPane.hidden=false / referencePane.hidden=true`。页面刷新后当前页签 `aria-selected` 与面板同样同步。 |
| 主页 → 工作区动画 | 未在 dev 用真实文档打开路径触发（本轮隔离配置无连接/文档）；由 `tests/test_home_view.js` 假时钟单测覆盖 280ms / 420ms、`is-leaving`、`view-entering-workspace`、reduced-motion、`startup-booting` 即时路径。安装版/联机文档真实路径待复测。 |
| 降级 | 静态与单测：`prefers-reduced-motion` / `body.perf-lite` 走 200ms 淡出与即时切换；CSS 全局硬门已有。dev 未切换系统 reduced-motion 实测。 |

**结论（dev-only）**：E376 启动幕布的真实首帧、纸/墨玉主题同步、650ms/2800ms 边界、820ms 揭开时间线，以及右栏指示条的显示/对齐已在 dev 运行时验证；主页→工作区动画与降级为单测 + 静态守卫覆盖。安装版真机清单见 `docs/SMOKE.md` E376，未验证项不得写成已通过。

## 2026-12-23 UI 后 P0 关键回归（dev，仅本轮关键路径）

> 范围：在 QA 统一列表 + TM 统一差异 + 三栏拖拽等 UI 改动后，于最新 dev / memoQ 测试文档复跑关键写回、确认失败、草稿恢复、额外换行路径。不是新的全量 P0-01–09 或安装版矩阵。

| 路径 | 结果与证据 |
|---|---|
| 写回单行 + 回读 | 通过：row3 追加 UIR1 保存返回 ok/wrote=true、rowId=2；服务端 row3 为 edited 且含 UIR1，邻 row4 文本/状态未变；本地 dirty=false。 |
| 草稿恢复 | 通过：row3 编辑 UIDRAFT 后本地 dirty/draft 保存；切 row4 再回 row3 内容仍在。dev 重启后以引擎激活 row3（detail 到达）出现本地草稿对比，点击“恢复草稿”后 dirty/userEdited/_draftRestored=true、内容含 UIDRAFT；后续保存 wrote=true、服务端含 UIDRAFT。 |
| 额外换行 | 通过：row19 6行；追加额外 Enter 写前计划为 [rxt<br>, mq:ch, rxt\n, rxt\n copy, rxt\n copy]；保存 ok/wrote=true rowId=18，服务端 tags 5 个、显示顺序 <br>/br/\n/\n/\n，文本含 P0NLQ/R；状态 edited。 |
| 确认失败 | 首先发现并修复 E367（快速失败 toast 被自动前进待定 toast 覆盖，状态正确）。修复后 row5 真实离线 confirm：返回 pendingConfirm=true，最终本地 reviewer2 + dirty/userEdited/_confirmFailed=true，草稿保留，服务端仍 reviewer2；toast 最终为“第 5 段确认未生效，草稿已保留；回到该行可恢复”。确认事务不假成功。 |

**结论**：本轮 UI 改动后关键 P0 路径通过（E367 已修）；其余 P0-04/07/08 等细项未在本轮重新全跑，因此仍以 2026-12-22 dev 矩阵 + 本回归为准，不作新的全量通过声明。测试文档为破坏性测试副本；当前 dev 的草稿/标记状态不代表生产文档。

## 2026-12-23 词典内置 / 个人库迁移 / Tomoshi 可选安装（dev + 构建；历史：常用词库部分已由 E373 移除）

| 项 | 结果与证据 |
|---|---|
| 内置常用词库 | 通过：dev sidecar `dictionary.info` 中 `ja-zh-thesaurus` exists/ready=true；`dictionary.query 食べた` → hit 日中常用词库（Unlicense），entry 为 `食べる` + 简体释义；`確認` 词头保留日文汉字。 |
| 旧个人库路径迁移 | 通过：实际 `assets/config.json` 的 personal path 从 `.memodesk\assets\personal` 改写为 `.serapi\assets\personal`；`dictionary.info` 报告 `.serapi` 路径，personal 仍可回退读取。 |
| Tomoshi 载荷 | 通过：`scripts/build_tomoshi_dictionary.py` 从 Zenodo 开放数据重新生成，217,538 词条 / 495,646 词形 / 23,092,698 dict bytes；`tomoshi.dict.dz` 7,472,683 bytes；只含 entries/forms/zh_defs(zh-CN)，未包含 Tomoshi 其他表与例句。 |
| 安装器构建 | 通过：`npm run dist` 编译 NSIS 成功；安装包含 `resources/dictionaries/ja-zh-thesaurus`；Setup 约 142.7 MB，含可选 Tomoshi 载荷；自定义页默认不勾选，检测已有安装/已有 tomoshi 时跳过（静态编译与代码守卫）。 |
| 待真机 | 尚未实际跑 GUI 全新安装三种选择（不勾/勾选/更新），待安装版验证；不把本轮“构建通过”当成安装 UI 通过。 |

## 2026-12-23 E370 静默更新 Tomoshi 选项与安装器复测（历史）

| 项 | 结果与证据 |
|---|---|
| 更新浮层/原生更新对话框 | 通过（离线）：`tests/test_update_overlay.js` 覆盖可选复选框默认不勾、隐藏条件（已装/仅浏览器）与 `tomoshi` 参数；`packaging-contract` 覆盖主进程 `/tomoshi` 与原生 `checkboxLabel`；`workspace-contract` 覆盖 HTML/JS 接线。 |
| 静默更新 | 通过（当时构建）：不勾选时 `/S` 不创建 Tomoshi；勾选时 `/S /tomoshi` 将六个文件（ifo/idx/dict.dz/README/LICENSE/NOTICE）复制到用户词典目录；全新安装可选页页头为“可选词典 / Tomoshi 完整日中词典”。 |
| 已知边界 | 从源码仓库 `electron/dist` 直接运行 Setup 时，electron-builder per-user 运行检测会误报“Serapi 无法关闭”；把同一 exe 复制到下载/临时目录后安装成功。正式用户从 Release 下载路径运行；源码目录路径待上游修复。 |
| 历史策略 | E371 曾在旧版/手动更新无 `/update-choice` 时自动补装 Tomoshi；该行为已由 E373 撤销，改为纯 opt-in。 |

## 2026-12-23 E371 安装版 sidecar 重建与词典查询恢复（历史：自动补装已由 E373 撤销）

| 项 | 结果与证据 |
|---|---|
| 根因 | `electron/vendor/serapi-sidecar/serapi-sidecar.exe` 仍为 2026-12-16 旧构建，`npm run dist` 未重建 sidecar；安装版查询使用旧 sidecar，不识别新词典格式/Tomoshi。 |
| 修复 | Windows dist 脚本先 `npm run build:sidecar`，`packaging-contract` 守卫；安装版 sidecar 重建后查询命中 Tomoshi。 |
| 安装版 sidecar 实测 | 通过：`dictionary.info` 中 `tomoshi` 为 ready；`食べる`/`確認`/`珍しい` 等返回 Tomoshi 简体中文词条；E373 之后不再自动发现/安装常用词库。 |
| 旧版自动补装 | E371 当时验证过 `/S`（无 `/update-choice`）自动补装 Tomoshi、`/update-choice` 保留取消权；E373 起该行为已删除，旧版/静默 `/S` 不安装 Tomoshi。 |

## 2026-12-23 E372 完整词典弹层正式接入（dev + 运行时 harness）

| 项 | 结果与证据 |
|---|---|
| 真实数据：`見る` | 移除常用词库前的历史验证：2 个来源（日中常用词库 / Tomoshi）、2 条词条；长释义“展开其余 3 个义项”展开/收起正常。E373 后只剩 Tomoshi；新构建 sidecar 实测 `見る` 返回 1 hit / 1 entry（完整弹层渲染逻辑未变，安装版 UI 待复测）。 |
| 真实数据：`かける` | live dev 通过：1 个来源、5 条词条（掛ける/駆ける/欠ける/賭ける/翔る）全部渲染；侧车已移除 `entries[:2]`/`hits[:3]` 截断，`5 条词条` 来源栏与“展开其余 9 个义项”按钮正常。 |
| Loading / Empty / Error + Retry | 运行时 harness 通过：加载骨架 + `aria-busy=true`；空态显示候选词并可点击再次查询；错误态显示失败原因与重试按钮，首次失败后重试可成功渲染 2 个来源。 |
| 关闭/焦点 | 运行时 harness 通过：关闭按钮、遮罩、Esc 均可关闭；Tab 焦点留在弹层内。live dev 在 workspace 隐藏时编程打开后退回焦点停留在隐藏弹层（无可见 opener，测试态）；正常从卡片打开时回焦 `#openDict`。 |
| 玻璃材质 | 运行时 harness 在 `theme-graphite + dark + has-window-bg` 下截图核对：暗色面板、模糊背景、来源栏/卡片对比正常；CSS 复用 `--panel*` token、`--panel-alpha`、blur(22px) saturate 及 `bg-edge-only`/`perf-lite` 降级。live dev 也在自定义背景 + graphite + glass-low-alpha 下截图核对。 |
| 契约/测试 | `tests/test_dictionary_view.js`、`tests/test_dictionary_view.py`、`workspace-contract`、`packaging-contract`、`syntax-contract`、`test_style_modules`（含 font audit）通过；全量结果见最终交付。 |
| 安装版 | 18:11 整合包已包含 E370/E371/E372/E373；用户已安装 18:11 构建并确认 2026-12-23 真机冒烟证据齐全。 |

## 2026-12-23 E373 只保留 Tomoshi 可选词典（移除常用词库 + 不强制安装）

| 项 | 结果与证据 |
|---|---|
| 移除随包常用词库 | 通过：`dictionaries/ja-zh-thesaurus` 已从仓库删除；`electron/package.json` 的 `extraResources` 无 `dictionaries`；17:31 Setup（142,534,469 bytes）隔离 per-user 安装后 `resources/dictionaries` 不存在、asar 无 `ja-zh` 资源；`tests/test_assets.py`、`test_packaging.py`、`test_release_ready.py`、`packaging-contract` 通过。 |
| 只留 Tomoshi 自动发现 | 通过：`DEFAULT_DICTS`/`DICT_LABELS`/自动发现无 `ja-zh-thesaurus`；隔离安装 sidecar `dictionary.info` 为 `personal, tomoshi(ready), ja-zh, ja-ja, zh-ja, jmdict`（后四项为空用户扩展槽，不随包）；`かける` → 1 hit / 5 entries（Tomoshi），`見る` → 1 hit / 1 entry（Tomoshi），`食べる` → 1 hit / 1 entry；个人库与用户自放 StarDict 仍可用。 |
| 不强制安装 | 代码/契约通过：`installer.nsh` 无 `/update-choice` 与旧版自动补装分支；`main.js` 仅更新浮层勾选时传 `/S /tomoshi`，否则 `/S`；`tests/test_update_overlay.js`（默认不勾、已装/仅浏览器隐藏）、`packaging-contract` 通过。未在“缺失 Tomoshi + 旧版 `/S`”的真实用户环境重跑（测试机已有 Tomoshi 且不移动用户数据），该路径由静态守卫覆盖，完整 GUI/更新实机待复测。 |
| 全新安装可选页 | 策略保持：默认不勾选；本机已有 Tomoshi 时跳过；安装器页面本身未改，未重跑 GUI 截图。 |
| 安装版 | 18:11 Setup 已安装到 `D:\软件\Serapi`：`resources/dictionaries` 不存在、asar 含 `dictionary-view.js`、无 `ja-zh` 资源；用户确认 2026-12-23 真机冒烟证据齐全。 |

## 2026-12-23 E374 浅色柔和对比度与 Ctrl+K 搜索栏严格居中（浏览器 harness + 契约）

| 项 | 结果与证据 |
|---|---|
| 搜索栏居中 | 通过：用真实 workspace `index.html` 顶栏 markup + 完整 `styles.css` 在无头 Chrome 测量 1602 / 1440 / 1361 / 1360 / 1147 / 1100 六档：`.command` 宽均 420px，`cmdCenter` 与 `innerWidth/2` 差值全部为 `0`（此前 1602 宽约右偏 90px）；≤1360 crumb 隐藏，actions 仍在右列，不推动搜索中心。 |
| 柔和档计算色 | 通过：paper 标准 source `rgb(62,57,49)` / target `rgb(40,36,30)`；柔和 source/target 均为 `rgb(40,36,30)`（译文/标题不变）；高对比 source `rgb(36,32,28)` / target `rgb(20,18,16)`（保持原强度）；mist 同样 source 由 `rgb(52,65,63)` 提到 `rgb(29,41,40)`，target 不变。 |
| 配置/标签 | 通过：HTML 三档按钮为 标准 / 柔和 / 高对比；`data-texttone="strong"` 与 ui-config class 不变，旧 `strong` 配置兼容；`tests/test_ui_config.js` PASS。 |
| 深色/高对比不变 | 通过：`body.text-tone-strong:not(.dark)` 仅浅色生效；`body.dark.text-tone-strong` / `body.text-tone-high` 保留；高对比 source/target 计算色与改前一致。 |
| 守卫 | `tests/test_ui_contrast_search.py`（新增）、`electron/tests/workspace-contract.js`、`tests/test_ui_config.js`；全量门禁见最终交付。 |
| 安装版 | 18:11 已与 E370–E373 一起重打一体化测试包（本地仍以 2.5.0 版本号命名，`Serapi-Setup-2.5.0.exe`，142,533,143 bytes；2.5.1 版本号由本次 release 提交更新）；用户已安装 18:11 构建并确认 2026-12-23 真机冒烟证据齐全。 |


## 当前 v2.5.1（latest）发布证据状态（2026-12-23）

- 发布范围：v2.5.0..v2.5.1（E326–E374）；离线 **177/177**、Electron contracts **12/12**、`check_arch PASS`（ADR 27）；用户确认 2026-12-23 真机冒烟证据齐全；安装版 18:11 构建已安装。
- 安装版核验：`D:\软件\Serapi\Serapi.exe` 时间 2026-12-23 18:11；`resources/dictionaries` 不存在；`app.asar` 含 `dictionary-view.js`、`--source-ink` 与三列网格；sidecar `dictionary.info` 无 `ja-zh-thesaurus`、`tomoshi` ready；`かける` 1 hit/5 entries、`見る` 1 hit/1 entry、`食べる` 1 hit/1 entry。
- P0：`docs/release-evidence.json` 记 `channel=latest`、`p0_touched=true`、`p0_latest_ready=true`、9 项 evidence 全 pass；依据为既有安装版 P0 证据沿用 + 2026-12-22 dev P0 矩阵 + 2026-12-23 UI 后关键回归 + 用户确认；未重跑 N1–N24，已知边界见 `docs/archive/releases/RELEASE_2.5.1.md`。
- 未覆盖：全新安装 GUI 可选页三路径与旧版缺失 Tomoshi 的 `/S` 更新未逐项手测（E370/E371 历史安装包记录 + E373 静态/脚本守卫覆盖）；E370 源码目录误报、E307 启动首屏短前窗仍为已知问题；macOS 暂停。

## 上一版 v2.5.0（latest）发布证据（历史）

- v2.5.0 提升 latest：`release-evidence.json` 为 `channel=latest`、`p0_latest_ready=true`，P0-01–P0-09 均为 `pass`；用户确认 inline assist 新功能在安装版 v2.5.0 复测通过，其他写回/确认等功能沿用之前版本的真机测试证据。
- 离线 157/157、Electron contracts 12/12、check_arch PASS；inline assist v2 合成评测 60/60、正例覆盖 30/30、误报 0。E310–E312 v1 已由用户确认安装版通过；用户确认 v2.5.0 安装版新功能复测通过。
- 本版范围：inline assist v1（E310–E312）与 v2 第一片 A+D（E323–E325）、状态/确认/自动前进 E313/E314、命中请求/loading E315、同文档 TM 跳转 E316–E321、长段高亮 E322。B/C 仍仅评测，不启用。
- 尚未重跑 N1–N24 全量安装版矩阵；E307 启动首屏短暂前窗闪现仍为已知残余。**其余待真机清单**以 `docs/SMOKE.md`、`docs/P0_GUARD_INDEX.md`、`docs/BUGS.md` 为准。

### 2026-12-18 · v2.5.0 安装版用户复测（latest 提升依据）

- 用户确认：inline assist 新功能在安装版 v2.5.0 上复测通过。
- 用户确认：其他写回/确认等功能之前版本也做了真机测试，证据可沿用。用户授权将 v2.5.0 release evidence 记为 P0 全 pass、`channel=latest`、`p0_latest_ready=true`。
- 据此 v2.5.0 由 prerelease 提升为 latest；业务代码未变，只更新发布状态、证据与 release note 表述。E307 首屏短暂前窗闪现仍是已知问题。

## 2026-12-26 E399 全功能回归/dev 冒烟（PR #385）

- **自动化**：`run_all --full` 193/193、Electron contracts 12/12、`check_arch` PASS、脱敏扫描 PASS；修正后的 `smoke:source` 11/11 PASS（segments/header/tagBuilder/rules/settings/termBases/filterBar/AR/assetHistory/engineReady/engineMeta/tabStrip）。
- **dev 真机（合成 `serapi_smoke_2500_zh-ja_tags.xlsx`，允许破坏性验证）**：
  - fresh boot：当前记忆段1500，视口1495–1503；连接已连接，virtualDocumentUrl匹配，相似句徽标自动6（未点击）。
  - 受控文档切换（同一合成文档临时合成URL映射并恢复，不触业务文档）：修复前 active1500→1467、可见232–240、scrollTop14796；修复后 active1500保持、可见1496–1504、scrollTop95749；随后真实段跳1500→2000，active2000、可见1995–2003、无busy。
  - 编辑/保存/确认：第1491段用真实输入追加 `[DEVSMOKE-20261226]`；保存返回 ok/wrote true，服务端返回含标记；确认请求先 pending，随后自动前进1492并 toast「第1491段 · R2 · 已核验」。
  - 相似句：隐藏抽屉 count=6；点击打开6卡片、scope「已看300段」；关闭正常。
  - 术语：prestart 自动 rebuild 后日志 `engine bridge ready (handshake)`，bridge ready/schema1/writeBlocked=false；在 `Serapi测试用术语库` 实际添加 `回帰確認用語_20261226 / 回归验证术语_20261226`，toast「术语已写入 memoQ 术语库」。
  - 词典：`食べる` 查询命中，`dictReading`/`dictv*` IDs 各1，浮层显示结果并正常关闭。
  - 其他：source smoke 覆盖设置、Tag 规则构建器（2规则）、术语库下拉、过滤栏、AR构建、个人词条历史、Engine/Tabstrip；`npm start` 日志实际执行 prestart build bridge。
- **说明**：全量自动化测试覆盖所有模块；本轮 dev 实机矩阵覆盖核心用户流程与所有本次回归，不把业务文档作为试验对象。PASS 判定基于真实 DOM/引擎响应/状态字段，未读取或记录业务正文/URL/GUID。

## 2026-12-26 v2.5.5 N7/N15/N21–N24 补测（E400）

- **构建与运行**：从 `main` 的 `7a29f69`（含 E397–E399）执行 `npm.cmd run dist:installer`，生成 `Serapi-Setup-2.5.5.exe`（142,112,876 字节，SHA256 `7A72735B4D881181A1FAB002E70ABCA119F8C011C9676CCF33CC9927F6F0CB6B`，ProductVersion 2.5.5）。安装器构建/完整性校验通过；静默安装到仓库内独立目录没有生成安装结果，未反复执行 NSIS，也未触碰系统现有 `C:\软件\Serapi`。真机项使用同一构建的 `dist/win-unpacked/Serapi.exe --no-sandbox --remote-debugging-port=9224`。
- **隔离与素材**：独立 profile 在仓库 `.dev-runtime/n1n24-profile`，`LOCALAPPDATA/APPDATA/SERAPI_SESSION_DIR/SERAPI_DATA_DIR` 全隔离；只从真实 profile 只读复制 `session` 用于恢复登录，其余为空。Tomoshi 从构建器 `electron/build/installer-dictionaries/tomoshi` 手工拷入隔离 `data\dictionaries\tomoshi`。仅打开允许破坏性验证的 `serapi_smoke_2500_zh-ja_tags.xlsx`、`测试用.xlsx` 与 `测试项目.xlsx`，且任务名过滤只列出这三份，未打开其他任务/业务正文。新包加载合成 smoke 后 segments=2500、memoQ 已连接、bridge ready、相似句徽标自动 6、虚拟文档 URL 匹配。
- **本轮范围**：只补测旧结果中仍未通过的 N7、N15、N21、N22、N23、N24；上次已通过的 16 项本轮没有重复执行，不把旧证据改记成新版真机复跑。原游戏语境/角色既往译法两项随后按用户决定随语境卡片整体删除（E401），相关补测记录、测试与守卫不再保留在当前文档。

| 项 | 本轮观察（先在新构建 `7a29f69` 上） | 处置/结论 |
|---|---|---|
| N7 过滤 | 原选段 2497；原文「保留标签」125/2500、译文「プレイヤー」499/2500、Tag 条件 `<br>` 250/2500；Tag+R2 13/2500，再叠加文本仍 13。清除后完整 2500 骨架/空筛选状态恢复，但当前段停在 19/20，未回原 2497。 | **新包复测命中全部正确、清除恢复原选段失败**，不是仅文档措辞问题。源码记录过滤前段号并在清除时恢复，离线运行时回归通过；最终重打包后复验此验收点。 |
| N15 文档切换 | `serapi_smoke…`（2500 段）→ `测试用.xlsx`（5 段、active 1、连接正常）→ smoke（2500 段、virtual=true、docMatch=true、active 19、无 switching/dirty）；未见旧文档段/状态串入。只有测试文档间切换。 | **通过**（在该新构建上）。 |
| N21 个人词典查询 | 隔离 profile 保存合成 `食べる` 与 `N23検証語` 后，实际调用完整词典控制器查询 `食べる`：个人库优先开 → 分组 `[个人库, Tomoshi 日中词典]`；关闭 → `[Tomoshi 日中词典, 个人库]`；恢复开。两组/共 2 条一致，设置 checkbox 与 uiConfig 同步。 | **通过**（实际 UI 分组顺序）；只写隔离 profile。 |
| N22 活用/繁简 | 经运行中 packaged sidecar `dictionary.query`：`食べた/食べます/見た` 候选均回退至 `食べる/見る` 辞书形并命中 Tomoshi，`食べる` 直接命中；结果无残留 HTML、抽查常见繁体字未出现在简体释义中。 | **通过**（查询/候选回退/简体输出；已在隔离 profile 有 Tomoshi 时实测）。 |
| N23 Ctrl+Shift+D 捕获 | 在隔离 profile 用 packaged 工作区真实快捷键处理器（document keydown）打开捕获浮层，标题「捕获到本地词库」，仅手工填合成的两条（含 `食べる / 合成个人释义_N23 / N23検証` 与 `N23検証語 / 合成個人釋義_N23 / N23検証`），点保存均 toast「已加入个人词库（本机）」；localStorage `serapi:personal` 恰 2 条，状态分别「已验证/验证中」；完整查询分别命中个人库与个人库+Tomoshi。 | **通过**（隔离 profile；未验收 OS 级物理键盘，也未测试从选区自动预填）。 |
| N24 个人词典持久化 | 完全结束该新构建的 7 个 `Serapi.exe` 与 sidecar（确认 CDP 下线），同隔离 profile 再启动：登录/文档恢复，localStorage 仍 2 条且词条/状态一致；查询 `食べる` 为个人库+Tomoshi，`N23検証語` 为个人库；UI 分组仍个人库优先。`personal.json` 918B、`.dict` 210B、`.idx` 39B、`.ifo` 111B，四个 SHA256 重启前后逐一一致。 | **通过**（隔离 profile 本地权威、磁盘镜像一致；未对真实 profile/系统 ACL 做写入测试）。 |

- **修复前/后最小证据**：N7 修复前真机清除为 active 20/19，离线新增断言在旧代码会期望 2497 而失败；保存 `filterOriginNo` 后 `node tests/test_filter_runtime.js` PASS、`node tests/test_filter_run.js` PASS。
- **门禁**：`run_all --full` 193/193、Electron contracts 12/12、`check_arch` PASS、脱敏扫描 PASS、`git diff --check` 干净、app.js 4300 行。最终重打包后的 N7/重启持久化复验与矩阵状态见后续最终包记录。
- **未冒充通过**：N7 的源码修复在 `7a29f69` 新包上尚无修复结果；其它已通过项没有在本轮全部重跑；安装器未实际覆盖安装到系统现有版本。以上边界由后续最终包记录或后续发布验收继续跟踪。

### 最终重建包复验（main `ccb27f1`，E400+E401，2026-12-26）

- **最终产物**：PR #387 合并后的 main `ccb27f1b42884f5825d6efb9f99b64bb302a9c4e` 重新执行 `npm.cmd run dist:installer`，生成 **`electron/dist/Serapi-Setup-2.5.5.exe`**：**142,111,483 字节**、SHA256 **`12B5A8BF66AD2E2D5FAE70732FEFA568A417A52CF916BAF31D19545E8A5DBC9C`**、FileVersion/ProductVersion **2.5.5**。同次构建的 `electron/dist/win-unpacked/Serapi.exe` 时间 `2026-12-26T12:14:28`；构建日志无 error 标记，`verify-clean-package.cjs` 退出 0 / `PACKAGE_CLEAN`。此前 `7a29f69`（142,112,876 字节）与中间修复包 `029c0c6`（142,114,628 字节）的 Setup 均被本次最终产物取代；未再次尝试 NSIS 静默安装到系统，也未覆盖 `C:\软件\Serapi`。
- **最终包 E401 删除验收（通过）**：沿用仓库隔离 profile 启动最终 `win-unpacked`。packaged workspace 中 `#contextPanel`、`.context-rail`、`#ctxSpeaker`、`#ctxToggle`、`#ctxTmList`、`#settingContextCard`、`#showContextCard` 全部不存在；`#showDictCard` 仍在。全局 `formatContextText/contextSpeaker/speakerTranslations/renderSpeakerTranslations/renderContext` 均为 `undefined`；`uiConfig` 无 `show_context_card`、`state` 无 `contextCollapsed`，页面文本不含「语境卡片」。打开设置（`#settings` 可见）：无“语境卡片”文字/开关，仍有词典卡片 `#settingDictCard` 且 `showDictCard` 选中。经 packaged sidecar `config.update` 发送旧字段 `{show_context_card:false}` 返回 ok，但公开 config 不含该键、本地 uiConfig 也不含。无旧 UI/设置复活；测试页与返回 smoke 后同样无语境 DOM。
- **最终包 N7（通过）**：切到 `测试用.xlsx`（5 段、memoQ 已连接）再回合成 smoke：2500 段、`virtual/docMatch=true`、bridge ready、active 2497、可见 2488–2496，未见旧状态串入。跳转 2497 后基线可见 `2492–2500`。原文「保留标签」**125/2500**（active 20，125 行）；实际点清除后 `active=2497`、可见 `2489–2498`、完整 2500 骨架、`activeFilter=false/hits=0/status=all/text=""/conditions=0`。译文「プレイヤー」**499/2500**，清除后同样 `active=2497`。Tag 条件 `<br>` **250/2500**（conditions=1）；点 R2 后 **13/2500**（status=r2）；第二次清除仍 `active=2497` 可见。最终 E401 包上原文、译文、Tag+R2 三次清除的 `selectionRestored=true`、`visibleIncludes2497=true`。中间 E400 包 `029c0c6` 上另已确认 Tag+R2 后再叠加文本仍为 13、清除后回 2497；最终包未重复叠文本。
- **最终包 N21/N22/N23/N24（通过/边界）**：最终 E401 packaged UI 查 `食べる`：关闭个人库优先 → `[Tomoshi, 个人库]`，恢复开启 → `[个人库, Tomoshi]`，两次均「2 个词库命中 / 共 2 条词条」。packaged sidecar：`食べた→[食べた,食べる]`、`食べます→[食べます,食べる]`、`見た→[見た,見る]`、`食べる→[食べる]`；含合成 `食べる` 时来源为个人库+Tomoshi，`見た` 命中 Tomoshi；无残留 HTML、抽查常见繁体字未出现在简体释义。最终 E401 包启动同一隔离 profile：localStorage 仍有 2 条 `[食べる,N23検証語]`、状态 `[已验证,验证中]`、`dictPersonalFirst=true`；sidecar 查询个人库+Tomoshi 共 2 条，UI 分组个人库优先。`personal.json` 918B、`.dict` 210B、`.idx` 39B、`.ifo` 111B，四 SHA256 与捕获/重启/中间包/最终包一致。N23 的快捷键捕获与保存证据在 `7a29f69` 新构建隔离 profile（合成词条，未验收 OS 级物理键盘/选区自动预填）；最终 E401 包未再新增词条，只复验继承读取与持久化。
- **矩阵同步**：`docs/SMOKE.md` 现有 22 行（N19/N20 随 E401 删除）；本日只将 N7、N15、N21、N22、N23、N24 六项记 `☑ 通过`，其余 16 项本轮未重跑继续 `☐ 未验证`。`tests/test_smoke_matrix.py` 断言保留编号为 `1..18,21..24`、N19/N20 行不得返回、通过集合恰为 `{7,15,21,22,23,24}` 且余 16 项未验证，防止沿用旧证据或把删除/未跑项写成通过。

## 2026-12-26 P2 后 dev fixture 冒烟（main `bf83a5f`，PR #395）

- **环境/隔离**：Windows，源码 Electron dev（`electron/node_modules/electron/dist/electron.exe`，`--no-sandbox --remote-debugging-port=9225`）+ `.venv314` Python 3.14.10；`SERAPI_DATA_DIR` / `SERAPI_SESSION_DIR` 指向 `.dev-runtime/p2-smoke/{data,session}`，`SERAPI_ISOLATED_PROFILE=1`、`SERAPI_ENGINE_FIXTURE_API=1`、`SERAPI_WORKSPACE_ONLY=1`、`SERAPI_DISABLE_SINGLE_INSTANCE=1`。全程合成 fixture，未打开安装版、未连接真实 memoQ、未读取真实 profile/项目/个人词典。
- **工作区加载（通过）**：隔离实例启动后 workspace 页面显示 3 个合成段；首段译文可见「攻击力提升了 3。」；点击列表第 2 段后当前段切到「第 2 段」、编辑器译文变为「这是第二行。用于检查」、状态「第 2 段 · 已载入译文」。窗口前台显示后截图确认：三栏、段列表（3 段/状态徽标/100%/76%/91%）、原文/译文、Tag（`#1 color`）、字数与底部状态正常；`startupSplash.hidden=true`、`startup-booting` 已移除。CDP 检查：`document.readyState=complete`，92 个 `script[src]`，`window.SerapiEditorInput/StatusSync/WriteBack` 均为 object，`.b-target-editor` 存在；重载抓取 0 个 CSP violation、0 个 error/warning console/log。
- **P2-04 CSP（dev 通过）**：`meta[http-equiv="Content-Security-Policy"]` 存在且为 `default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'`；画面与编辑交互正常。
- **P2-03 本地数据（dev 通过）**：默认 `serapi:rememberLastDocument` 为 null（未勾选），`serapi:lastDocumentUrl` 为 null；localStorage 仅 `serapi:engineAutoClose`、`serapi:onboardingTourSeen`、`serapi:startup-tone`、`serapi:tagProfile:global`、`serapi:tagProfile:global:legacyMigrated`、`serapi:updateLastCheck`，无 `lastSegmentByDocument`、无真实 URL/GUID；点击/切换段后仍无 row memory（默认 opt-out 不写）。`#rememberDocument.checked=false`；`#clearLocalDocumentData` 存在可见且文案「清除本机文档痕迹」。
- **P2-05/sidecar 面（dev 通过）**：在隔离实例用 `serapiHost.sidecar.call`：`config.get` 返回 ok；`dictionary.query`（合成词「攻撃力」）经 `.venv314` sidecar 返回 `{ok:true,...}`；`cookie.load` 被安全白名单拒绝为 `{code:'method-not-allowed', params:{}, detail:''}`。未设置 `SERAPI_NET_LOG_BODY` 等敏感 env；未触发真实登录/HTTPS。
- **P2-06 bridge fixture（通过）**：另起隔离实例（独立 `.dev-runtime/p2-smoke-bridge`、`SERAPI_ENGINE_FIXTURE=1`、`SERAPI_ENGINE_SHOW=1`、`SERAPI_ENGINE_SMOKE=1`、`SERAPI_SMOKE_EXIT=1`），stdout 日志：`[serapi] engine bridge ready (handshake)`、`[serapi] ENGINE_SMOKE: ready (login page loaded, bridge injected)`、`[sidecar] exited ... signal=SIGTERM`；握手/退出正常。
- **已知非 P2 限制**：`fixture-api.html` 只实现 `listRows`（README 说明），所以 dev fixture 右栏 TM/TB 显示「记忆与术语读取失败 读取超时」是 fixture 能力边界，不是 P2 回归；源码启动 stderr 仍有 `[serapi] fixture lint injection failed`（`main.js` 以 classic executeJavaScript 注入含 `export` 的 `bridge/lint.js`，在上一版 `858a9d1` 已相同），本轮未修，离线 lint/QA 测试仍全绿；真实 memoQ 页面 QA 不受影响（bundle 走正常 bridge）。
- **未覆盖/待真机**：未验证真实 SSO/Cookie 续期、CSP 下安装版真实登录、真实证书错误日志、真实 400 body opt-in、物理 IME、真实 Tomoshi 大词典/压缩炸弹、Windows 安装版升级 localStorage 迁移与 `forget_server`/清理入口真实确认流程；这些仍按 `docs/SMOKE.md` E443–E453 节待真机。dev 冒烟结束后已终止 9225 实例与另一个 `SERAPI_SMOKE_EXIT` 实例（无残留 electron 进程）。

## 2026-12-26 P2 后真实 smoke 测试文档 dev 验证（main `bf83a5f`）

- **环境**：默认 dev profile（未使用 fixture / workspace-only / 隔离 data/session；用户已在 dev 登录并打开合成 2500 段 smoke 测试文档），Electron dev + CDP 9225；连接状态「memoQ 已连接」。未写真实个人词典、未改登录/服务器配置。操作仅限测试文档第 3 段（原有 `edited` 测试段）并恢复 baseline。
- **真实文档交互（通过）**：2500 段文档加载；第 1 段锁定、状态显示正常；选中第 3 段后原文/译文与状态切换，段列表 `seg[data-no=3]` 激活。选择第 3 段后 `localStorage` 无 `serapi:lastDocumentUrl`、无 `serapi:lastSegmentByDocument`；`serapi:rememberLastDocument` 为 null，`#rememberDocument.checked=false`；`#clearLocalDocumentData` 可见；真实文档 CSP violation 数组始终为空。
- **P2-06 真实事件（通过）**：从选段/编辑/保存/TM 跳转全过程捕获 26 个 engine 事件（`tm-hits` 10、`preview-context` 12、`row-write-result` 2、`row-view-stale` 2）——所有事件 `url` 属性=false，`doc` 无 pathname/绝对 URL 型；`row-write-result`/`row-view-stale` 仅含 row/editor/status 等预期字段，不含真实项目/文档路径。
- **Cookie/allowlist（dev 通过，非完整登录矩阵）**：登录后 engine target cookie jar 仅 memoQ 目标 host 的 3 个持久 Cookie（无第三方 SSO/OAuth 域；未打印 value）；`config.get` ok、`cookie.load` 返回 `method-not-allowed`、真实 dev sidecar `dictionary.query('プレイヤー')` ok（1 hit，约 456ms，无 error）——说明 P2-01/P2-07 的正常路径与白名单未破坏真实词典查询。
- **锁定段（E411）**：第 1 段 `locked=true`、`contenteditable=false`；程序化选区 + Backspace keydown 后 model `tgt`、DOM 文本、`_dirty/_userEdited`、`_localEditSeq` 全部不变（无 error），随后切回第 3 段。
- **保存往返（E405–E409 相关，部分）**：记录第 3 段 baseline 后通过 contenteditable `execCommand('insertText')` 追加一次性标记（`dirty=true`、`_userEdited=true`、`_localEditSeq=1`、targetState「草稿」、statusNote「草稿 · 有未保存修改」）；派发 Ctrl+S 后 `dirty=false`、`_userEdited=false`、`_serverTgt` 与 `_localWrittenTgt` 含标记、statusNote「已保存」、targetState「编辑」。随后删除标记并再次 Ctrl+S，model 与 `_serverTgt` 均与进入前 baseline **完全相等**、dirty=false、toast「已保存当前段」；再切到第 1 段再回第 3 段触发服务端 detail 重读后仍与 baseline 完全相等且无 dirty。**观察项**：第一次保存后瞬时出现一次 toast「远端副本与本地写回不一致，已保留本地」，但检查时 `_serverTgt===_localWrittenTgt` 且后续无残留，第二次保存/恢复无该 toast；未把它当 P2 回归，若复现需按 E283 写回权威窗口单独排查。
- **TM 跳转（E403/E441 相关真实路径，通过）**：当前第 3 段点击 TM 命中跳转后经历全文搜索，最终 active=203、状态「第 203 段 · R2」、toast「已跳到 TM 对应段 #203；点“回到先前段”可返回」、`#tmReturn` 显示「← 回到先前段 #3」；点击返回后 active 回到 3、target 回到原第 3 段且 `tmReturn` 隐藏。
- **后续真机补测（同一天，Ctrl+Enter / IME / Tag pill / 跨行粘贴）**：
  - **Ctrl+Enter 后立即切行（E405/E406 相关，通过）**：第 3 段 `edited` baseline 追加一次性标记 → `dirty=true`、`_localEditSeq=5`；派发 Ctrl+Enter 并约 60ms 后点击第 4 段。5s/10s 后第 3 段：`status=reviewer2`、`dirty=false`、`_userEdited=false`、`_confirmSettling=false`、`_confirmFailed=false`、`_confirmRequestId=null`，`_serverTgt` 含标记，toast「第 3 段 · R2 · 已核验」，active=4、statusNote 为第 4 段。未出现假成功/事务丢失。**清理/恢复**：之后对第 3 段再编辑+Ctrl+S 将状态恢复回 `edited`，删标记+Ctrl+S 恢复 baseline；最终 `refreshRowCacheByRow(3)` 后 `listRows` 第 3 段无 P2 marker、`tgt`/`tgtRuns` 均 baseline、status=`edited`。
  - **CDP IME（合成输入，非物理输入法）**：第 241 段 `edited` len=32，`Input.imeSetComposition('P2IME')` 时 `editorInput.isComposing()=true`、`_dirty=false`、`_userEdited=false`、model `tgt` 不含 P2IME、DOM 有 P2IME、statusNote「编辑」；`Input.insertText('P2IME')` 提交后 composing=false、dirty/userEdited=true、`_localEditSeq=1`、model 与 DOM 均含标记、statusNote「草稿 · 有未保存修改」。之后 workspace reload 丢弃未保存 dirty；重选第 241 段恢复 len=32、无 marker、dirty=false、status=`edited`。物理系统 IME 仍未测。
  - **Tag pill 后光标（E412，通过）**：第 239 段（`edited`、2 行、目标含 `<br>`/`\n` Tag pill）在 pill 后文本节点「2」offset=0；调用真实 `renderEditor(seg)` 后（用新 DOM root 重新测量）Range 文本 offset 仍为 **19**、anchorOffset 仍 0、dirty=false。修正掉测量时拿旧 detached root 的误报后前后相等。
  - **跨行选区粘贴（E415 替换本身通过；Ctrl+Z 问题由 E454 修复）**：第 239 段 baseline `tgt` 两行，选区从第 1 行「行目…」到第 2 行末，触发真实 paste 处理器（ClipboardEvent text/plain=`P2PASTE`）→ 选区被替换、2 行合并为 1 行，model/DOM 均为 `…1P2PASTE行目`，dirty/userEdited=true、localSeq=3、statusNote「草稿 · 已粘贴纯文本」，`hasTargetUndo()=true`；替换/结构删除本身符合 E415。**修复前**派发 Ctrl+Z：`defaultPrevented=true`、statusNote「第 239 段 · 已撤销上一步删除」、`hasUndo=false`，但 model/tgtRuns/tgtLines 仍非 baseline（仍含 P2PASTE、仍 1 行）。根因：`restoreTargetUndo` 恢复旧模型后调用 renderEditor，此时 model 又等于上次渲染文本、DOM 仍是粘贴后内容，renderEditor 的 DOM custody reconcile 把旧 DOM 收编回模型，撤销被自己覆盖。**E454 修复**：`target-edit.restoreTargetUndo` 传 `renderEditor(seg,{skipReconcile:true})`（app wrapper 透传 options），renderEditor 跳过这次 DOM→model custody。**修复后 dev 真机复测**：同一跨行 paste → Ctrl+Z 后 model `tgt`/`tgtLines` 与 baseline 相等、DOM 重新渲染为 2 行、statusNote「已撤销上一步删除」，tgtRuns 内容 deep-equal（仅对象属性键顺序导致 JSON 字符串不同），dirty=true（未保存）；reload 丢弃 dirty 后第 239 段恢复 2 行、无 P2PASTE、status=`edited`。不是服务端数据丢失（本轮未保存）。
  - **保存后重载 workspace 显示旧内容（E455，已定位修复并真机复测通过）**：原观察为写回/确认后 `readSegment` 可能返回已挂载 Engine view 的旧内容。**修复前真机复现**：第 3 段追加一次性 `P2SAVE` 标记并 Ctrl+S 后，workspace model/DOM 与 `listRows` 均为带标记新文本；执行 workspace 页面重载后重选第 3 段，`readSegment` 返回旧译文（baseline），workspace model/DOM 被旧内容覆盖，而 `listRows` 仍为带标记的新内容（服务端未丢）；先 `reloadEngine()` 再重载 workspace 则三处一致。根因：写后 `row-view-stale` 仅置 `engineViewStale=true`，E381 等下次显示 Engine 才 reload；workspace 重载时 Engine 仍隐藏，旧挂载 DOM 被 `readSegment` 取用。**修复**：main 新增 `reviveStaleEngineAfterWorkspaceReload()` 并在 `workspace.webContents.on('did-finish-load', …)` 调用——仅当 `engineViewStale` 时清标记并走既有 `reloadEngineNow()`，新鲜时 no-op。**重启真实 dev 主进程后复测**：第 3 段追加标记并 Ctrl+S（`listRows` 新内容）→ workspace 重载 → 重选第 3 段，model/DOM 保留已保存标记（不再回 baseline），`listRows` 的 `tgt`/`tgtRuns` 也为新内容；清理标记并 Ctrl+S 后，再走 workspace 重载 → Engine 挂载行/重选第 3 段，`readSegment`、`listRows`、model/DOM 均为 68 字 baseline、无 P2 标记、status=`edited`、dirty=false。**验收备注**：workspace 重载瞬间 offscreen Engine 正在 reload，详情接口会先返回 `row-not-mounted` pending，此时 workspace 以 `listRows` provisional 正文显示（正确新内容、可继续编辑保存，无旧正文），显示 Engine 使目标行挂载后 `readSegment` 正常载入；非数据丢失，不清除 dirty。回归守卫 `electron/tests/security-contract.js::testWorkspaceReloadRevivesStaleEngineView` 已先红后绿。安装版 Ctrl+R 的 detail 读取顺序仍待复测。
  - **同一段反复 confirm→edit→save→confirm（E406/E407/E405 相关，通过）**：第 3 段 `edited` baseline（68 字）追加临时标记 `P2REP1` → Ctrl+Enter：约 1.5s 后 `status=reviewer2`、`dirty=false`、`_userEdited=false`、`_confirmSettling=false`、`_confirmFailed=false`、`_confirmRequestId=null`、`_serverTgt` 含标记，toast「第 3 段 · R2 · 已核验」，自动前进 active=4。重新选回第 3 段：仍为 R2，`readSegment`/model/server 均含 `P2REP1`（无过期 ack 回退）。在 R2 行追加第二个标记 `P2REP2`：`dirty=true`、`_userEdited=true`、`_localEditSeq=3`、statusNote「草稿 · 有未保存修改」；Ctrl+S 约 252ms 后 `dirty/userEdited=false`、status 降为 `edited`、server 含两标记。再次 Ctrl+Enter：约 1.3s 后 status 回到 `reviewer2`（R2 已核验）、dirty/userEdited/settling 均 false、`_confirmRequestId=null`、server 与 model 含两标记、自动前进到第 4 段。**清理恢复**：删除两处标记及前导空格并 Ctrl+S 后，第 3 段回 `edited`、68 字 baseline；第 4 段保持 `reviewer2` 原 baseline（`[0004] 文字列入力行：1行目2行目3行目`）；第 1/2/5/6/7 段状态与内容无变化。最终刷新 Engine 后重选第 3 段：model/DOM、`readSegment`、`listRows` 均无 P2 标记，`edited`、dirty=false，详情已载入。**观察**：确认成功后自动前进，若紧接着输入第二处修改需重新选回目标行；这不是丢失或状态错误。
  - **被取代/晚到 confirm ack（真实 Engine 事件暂扣注入，通过）**：在 Engine 页面临时包裹 `window.__md.push`，仅暂扣 `row-action-result` 的 confirm 事件（不改服务器协议/写回），由 workspace Ctrl+Enter 触发真实 confirm。第 3 段 baseline 追加 `P2ACKA` → Ctrl+Enter（请求 `confirm:0:2:1`）→ 自动前进 active=4；立即选回第 3 段追加 `P2ACKB` → 再次 Ctrl+Enter（请求 `confirm:0:2:2`）。**ok 旧 ack 场景**：暂扣两次真实 ok ack；在请求2待核验时先释放旧请求1的 `{ok:true,mappedStatus:'reviewer2'}` ack：第 3 段仍保持 reqId `confirm:0:2:2`、`dirty=true`、`_userEdited=true`、model/server 含 `P2ACKB`，未被旧 ack 应用或清草稿；释放请求2 ack 后第 3 段 `reviewer2`（R2 已核验）、dirty/userEdited/settling 均 false、reqId null、toast「第 3 段 · R2 · 已核验」。**旧 pending ack 场景**：再次暂扣真实 ok ack1/ack2，将旧请求1的事件改为真实 pending 形状（`ok:false,pending:true,status:edited,requestId confirm:0:2:1`）后在请求2待核验时释放：第 3 段仍 `status=edited`、dirty/userEdited=true、reqId `confirm:0:2:2`、model/server 含 `P2ACKB`、`_confirmSettling=false`、`_confirmFailed=false`；旧 pending ack 未清草稿/未改新待核验标记；释放请求2 ack 后 R2 已核验、dirty/userEdited/reqId 清、server/model 保留 `P2ACKB`。两轮均清理标记并恢复：第 3 段 `edited`/68 字、第 4 段 `reviewer2` 原 baseline、无 P2 标记、dirty=false、详情已载入。**长延迟 21s 真实 ok ack**：单独暂扣第 3 段一次真实 ok ack 21s；t+1.5s…t+21s 第 3 段保持 `edited`、dirty/userEdited=true、localSeq=2、reqId 仍为 `confirm:13:2:1`、server/model 含 `P2ACKA`、`settling=false`、`failed=false`，无假失败、无草稿误清（active=4，第 4 段未受影响）；释放后状态回到 `reviewer2`（R2 已核验）、dirty/userEdited/settling/reqId 清，server/model 保留标记；清理后恢复 baseline。**边界**：本轮验证被取代/晚到 ok/pending ack 与 21s 长延迟 ack；未单独测文档切换/重载后请求代次失效的旧 ack。
  - **本机 R2→保存降 edited 后，Engine 外部重新确认（E406/E407/状态权威相关，通过）**：第 4 段 `reviewer2` baseline（23 字）在 workspace 追加临时 `P2CONFIRM` 标记 → Ctrl+S：`status=edited`、dirty/userEdited=false、localSeq=2、`_serverTgt` 含标记（本机写回自身降级正常投影）。随后在 Engine 页面直接调用 `__md.api.confirmSegment(4,'3','ext-confirm-…')`（外部确认，无 workspace confirm 事务）：t+2s workspace 第 4 段 `status=reviewer2`、`listRows` 同 `reviewer2`、dirty/userEdited=false、`_confirmRequestId=null`、`_confirmSettling=false`、model/list 均含标记；t+6s、t+11s 仍 `reviewer2` 且 listRows `reviewer2`，未被滞后 listRows/status-only/虚拟补丁降回 `edited`。期间出现一次已知 E283 提示「远端副本与本地写回不一致，已保留本地」，状态最终正确收敛。**清理恢复**：删除标记+前导空格并 Ctrl+S → `edited`，再用 workspace Ctrl+Enter 重新确认 → `reviewer2`、23 字 baseline、无标记、dirty=false、toast「第 4 段 · R2 · 已核验」。**边界**：验证的是“本机降级后外部重新确认”；未模拟服务端主动把 confirmed→edited 降级。
  - **诊断 env（E444/E447/E450/E453 部分，真实 dev 通过）**：用受控重启分别跑“默认（无 `SERAPI_NET_LOG_BODY`）”与“显式 `SERAPI_NET_LOG_BODY=1`”，同时开 `SERAPI_NET_LOG=<忽略目录路径>`、`SERAPI_PERF=1`、`SERAPI_PERF_LOG=<忽略目录路径>`、`SERAPI_DEBUG=1`、`SERAPI_ENGINE_INVOKE=listRows`。日志只在忽略目录，未提交。**默认无 body**：`e2e-net.log` 159 行（17 条 `#REQ`，0 条 `#BODY`）；同源合成 POST（可读项目/文档名+token+body marker）日志行为 `POST https://<host>/memoqweb/editor/projects/<project>/docs/<doc>/rows/SYNTHROW/confirm?<query>`，无真实 host/项目/文档/query/token/body marker；合成 GUID/长 hex URL 变为 `/<guid>/<id>?<query>`，原文不落盘。**显式 body opt-in**：默认/空 404 与合成 400 都出现 `#BODY`；合成 400 响应含 GUID/长 hex/嵌 URL/自由文本/pad，日志中嵌 URL→`https://<host>/path?<query>`、GUID→`<guid>`、长 hex→`<id>`，原始 957 字节响应截断为 458 字符的 `#BODY` 行；自由文本 `note`/`freeText` 按文档声明仍保留（因此“需人工检查”警告是必要的）。**perf**：真实 IPC `perfLog` 合法 payload 返回 `{ok:true}`，日志只保留数值/布尔白名单字段（allowed buckets/count/avg/max/slow、meta 数值/布尔）；顶层字符串/URL、`longTasks.text`、meta 字符串、非法 bucket 名均未落盘；数组 payload 返回 `{ok:false,error:'perf-bad-payload'}`；perf/DEBUG 输出均无真实文档 host/path/标记文本。**ENGINE_INVOKE**：日志仅安全 shape（`ok/error/valueType/valueKeys/size`），如 `valueKeys:["ok","err"],size:50`，无行正文。**DEBUG**：114 条 debug 行无原始 `http(s)://` 或 GUID；out/err 不含当前文档 host/path 或已知基线/临时正文。测试后关闭本地合成服务并重启**不带诊断 env** 的 dev，baseline 复核：第 3 段 `edited`/68 字、第 4 段 `reviewer2` 原 baseline、无 P2 标记、dirty=false、readSegment/listRows/model 一致。
  - **真实证书错误结构化日志（E452，dev 通过，带边界）**：Engine 导航到自签证书站点（两次不同 path/query，token 合成）被拒绝；产品结构化日志两次均为 `[serapi] net: certificate-error` 且 `originTag=77bfd648`、`subjectTag=75a0646b`、issuer `*.badssl.com`、`ERR_CERT_AUTHORITY_INVALID`、`trusted=false`；同主机两次 tag 一致，结构化行无 path/query/token/真实主机名。**边界**：Electron 自带 stderr 会输出「Failed to load URL: https://…?… with error: ERR_CERT_AUTHORITY_INVALID」含原始 URL/query（非产品结构化日志）；分享终端 stderr 需按敏感日志处理。测试后通过 `loadEngine` 恢复测试文档，无数据变化。
- **仍未直接验证（待专项/真机）**：文档切换/重载后请求代次失效的旧 ack（已测被取代/晚到 ok+pending 与 21s 长延迟 ack）、服务端主动 confirmed→edited 降级（已测本机降级后外部重新确认）、真实 SSO 续期、CAPTURE/CAPTURE_WRITE/REMOTE_DEBUG 打包态（`SERAPI_CAPTURE_WRITE` 需隔离 profile+合成文档，未在真实 dev profile 跑）、跨文档同 rowId（无第二个安全合成文档）、物理系统 IME、安装版升级 localStorage hash 迁移与清理入口确认及安装版 Ctrl+R；未在安装版复跑（2.5.6 使用同构建 win-unpacked 隔离 smoke）。真实测试文档只做第 3/4/239/241 段临时标记并恢复 baseline，无最终内容/状态差异；dev profile 仅因只读 `dictionary.query` 新增 `serapi:assetHistory`/`serapi:personal:legacyMerged` 本地键。

## 2026-12-27 v2.5.6 打包版功能冒烟（真实 memoQ 合成 2500 段，隔离 smoke profile）

- **环境**：最终重建包（含 E456）`Serapi-Setup-2.5.6.exe` **142,131,654 bytes**，SHA256 `A8CC60BCA2DED9BCE3495490BB6C009229B56CEEC8515CCC76EB11983C3E4895` 同构建 `win-unpacked\Serapi.exe`；隔离 LOCALAPPDATA + 真实登录会话副本（未写个人词典/配置）；packaged sidecar 启动正常（`[serapi] sidecar: packaged`）。
- **基础/资产（通过）**：2500 段加载；packaged `config.get` ok、`dictionary.query('プレイヤー')` ok 且返回 hits；E405 第 10 段 2 枚 target pill `tag-foreign`（title「原文不存在的 tag：tag。此 Tag 不符合原文，请检查译文。」），QA 6 项中 1 项 foreign 提示；连接标签「memoQ 已连接」。
- **保存/重载 E455（通过）**：第 3 段编辑保存临时 `P2SAVE` 标记 → workspace 重载 → 重选第 3 段，model/DOM 保留标记，`listRows` 的 tgt/tgtRuns 也为新标记；清理后回 68 字 baseline。
- **确认（通过）**：第 3 段追加 `P2CONFIRM` → Ctrl+Enter，约 60ms 内点第 4 段：5s/10s 后 `status=reviewer2`、dirty/userEdited/confirming/failed 清、`_confirmRequestId=null`、server 含标记、toast「第 3 段 · R2 · 已核验」、active=4；测试后清理恢复。
- **E454（通过）**：第 239 段跨行选区粘贴→Ctrl+Z：model/lines 回 baseline 2 行、fresh DOM 2 行、文本/Tag/newline token 语义相等（`tgtRuns` 带派生元数据，JSON 非字节相等）；dirty=true，reload 丢弃后第 239 段 25 字/edited。
- **E456（修复前复现 → 最终重建包复测通过）**：
  - 修复前（首个 2.5.6 构建：142,131,179 bytes，SHA256 `7B219DD5…`）：Engine 后台 reload 后目标行未挂载（隐藏态），workspace provisional 保存 baseline 后，model/DOM 与 `listRows` 均 baseline，但 `readSegment` 仍返回旧 `P2CONFIRM` 标记；重载 workspace / `showEngine` 后仍旧。根因：`segment_api.writeSegment` 仅在 `view` 挂载时发 `row-view-stale`，未挂载写入不触发 E455 重载。
  - 最终重建包（含 E456）：同样隐藏、后台 reload、未挂载 view 的状态下 provisional 保存 `P2SAVE` 标记（直接写成功后无条件发 `row-view-stale`）→ workspace 重载 → model/DOM/`listRows` 保留新标记；`readSegment` 先为 `row-not-mounted` pending（不再返回旧 baseline/marker），显示 Engine 重挂目标行并重选后 `readSegment` 返回新 `P2SAVE` 标记、detailLoaded=true；清理后第 3 段 68 字/edited、无 P2 标记，read/listRows/model 一致。
- **最终 baseline**：第 3 段 `edited`/68 字、第 4 段 `reviewer2`/23 字、第 239 段 `edited`/25 字、第 1 段锁定原样；无 P2 标记、dirty=false、详情已载入；隔离 smoke profile 的日志/脚本均在忽略目录、未提交。
- **已知边界**：未在安装目录覆盖安装（使用同构建 win-unpacked）；未重跑 N1–N24；物理系统 IME、跨文档同 rowId、SSO 续期、服务端主动 confirmed→edited、文档切换代次失效旧 ack、CAPTURE/CAPTURE_WRITE/REMOTE_DEBUG 打包态、安装版升级迁移未覆盖；详见 `docs/archive/releases/RELEASE_2.5.6.md`。
- **发布结果（2026-12-27）**：`v2.5.6` 已由 tag workflow 发布为 **latest**（非 prerelease），Release <https://github.com/Mameko230/serapi/releases/tag/v2.5.6>；最终 CI 资产 `Serapi-Setup-2.5.6.exe`：**143,000,206 bytes**，SHA256 `c9c0be6b79bb9d34af7b726f6268215d8651fc9cea9535219ccc53f3a84ef934`（API digest 一致；Run 51976906021）；Release body 含 `## 更新摘要`、`P0 证据`、`installer:` 行；本地 `A8CC60BC…` 包仅用于冒烟。

## 2026-12-27 安装版真实升级、localStorage hash 迁移、E457 清理修复与 Ctrl+R（2.5.5→2.5.6→2.5.7）

- **环境/准备**：已安装目录 `C:\软件\serapi` 原为 2.5.5（DisplayName「Serapi 2.5.5」）；先完整备份安装目录（`installed-2.5.5` 398,879,867 bytes）与本地 profile（`local-Serapi` 70,072,652 bytes）到忽略目录。先用本地最终 2.5.6 Setup `/S /D=C:\软件\serapi` 静默升级（exit 0），后用 2.5.7 最终构建（`142,133,042 bytes` SHA256 `91289A0B…`）同法覆盖升级到 2.5.7（exit 0；`Serapi.exe` 2.5.7.0、注册表「Serapi 2.5.7」）。升级前实际已安装 2.5.5 的 profile 有 31 个 localStorage key（含明文 URL `serapi:lastDocumentUrl`、URL-keyed `lastSegmentByDocument`、`quickTermMemoryByProject`、项目 Tag profile、5 个草稿、`serapi:personal=[]`）。
- **实际安装/升级（通过）**：2.5.6/2.5.7 启动均 `[serapi] sidecar: packaged`、真实 memoQ 合成 2500 段测试文档打开、workspace 显示对应版本；2.5.6 为 `Serapi-Setup-2.5.6.exe` 142,131,654 bytes SHA256 `A8CC60BC…`；2.5.7 为 `Serapi-Setup-2.5.7.exe` 142,133,042 bytes SHA256 `91289A0B…`（本地构建；Release CI 最终资产见发布结果）。
- **localStorage hash 迁移（真实安装 profile，通过）**：升级后默认 profile 29 个 key。`serapi:lastDocumentUrl` 已移除（remember opt-out/无 key）；`lastSegmentByDocument` 变为 2 个 16 位 hex hash key（无 URL/GUID）；`quickTermMemoryByProject` 变为 3 个 `h:<hash>` key（无 URL；value 保留 `guid/name` 为既有设计）；`tagProfile:global` 保留且无 URL/GUID；5 个 `serapi:draft:*` 与 `serapi:personal=[]` 原样保留。旧 URL key 未复活。说明旧 key 迁移在真实安装 profile 生效。
- **清理入口取消路径（通过）**：真实默认 profile 打开 设置→术语与记忆，`#clearLocalDocumentData` 可见；弹窗含「将删除本机保存的上次文档地址、全部文档的段记忆、全部项目 Tag 规则和全部本地草稿（包括未保存的译文）。此操作不可撤销；不会退出登录，也不会删除词典、服务器列表和其他设置。」；取消后 29 keys/5 草稿/段记忆/personal 均不变。
- **E457（2.5.6 pre-fix 发现 → 2.5.7 修复后通过）**：
  - 2.5.6 在 profile 副本正常入口确认清理：`lastSegmentByDocument` 被清，但 5 个草稿与项目 Tag 未清，toast「部分本机文档数据未能清除，请重试」；直接对同一 Storage 调 `SerapiPersistenceCore.clearLocalDocumentData(localStorage,{drafts:true})` 可 `ok:true` 删 5 草稿。根因 `boot-glue.js` 创建 settings-actions 时漏传 `storage`；已安装 2.5.6 的 settings 分区/TB 偏好持久化也静默失效。
  - **2.5.7 已安装修复后（profile 副本，正常可见入口）：确认清理 29→24 keys、5 草稿清零、段记忆移除、`personal`/engineAutoClose/global Tag 保留、toast「已清除本机文档痕迹」。**
- **安装版 Ctrl+R（2.5.7 已安装 exe，真实 profile 29 keys/5 草稿；Page.reload 等价 Ctrl+R）**：第 3 段保存临时 `P2SAVE` 标记→reload→重选第 3 段：model/DOM 保留标记，`listRows` 的 tgt/tgtRuns 含标记；`readSegment` 先为 `row-not-mounted` pending（未返回旧 baseline；Engine 停留在记忆的 row2497），无旧内容覆盖。随后清理标记+保存、`reloadEngine` 后第 3 段 68 字/edited、listRows 无 P2 标记，真实 profile 仍 29 keys/5 草稿/personal 未损。安装版 E454/E455/E456 主路径见 2.5.6 打包版/安装版记录。
- **已知边界**：真实 Release 资产下载在本机网络下卡住未完成，故实际升级使用本地同源码最终构建（checksum 与 CI 不同）；最终 Release 资产以 GitHub API digest 核对。profile 与安装目录备份保留在忽略目录，未提交。
- **发布结果（2026-12-27）**：`v2.5.7` 已由 tag workflow 发布为 **latest**（非 prerelease），Release <https://github.com/Mameko230/serapi/releases/tag/v2.5.7>；最终 CI 资产 `Serapi-Setup-2.5.7.exe`：**143,000,917 bytes**，SHA256 `a3e9600040e87f6ab9e648f83efb3328992d755c3d7de4ae6f9325336c3bf639`（API digest 一致；Run 51985217033）；Release body 含 `## 更新摘要`、`## P0 证据`、`installer:` checksum 行。

## 2026-12-29 v2.5.8 发布准备（离线行为通过，真实环境待真机）

- **E459 筛选结果保留**：离线行为测试覆盖默认开启时状态变化不删/不加命中、关闭设置立即重算恢复旧语义；`filter_keep_on_status_change` 设置 UI 与 sidecar config 读写测试通过。真实 memoQ 筛选「拒绝」后编辑确认保留该段、关闭设置后移出的验收见 `docs/SMOKE.md` E459，当前 ☐ 待真机复测。
- **E458 清除筛选竞态**：真实模块离线测试覆盖 deferred normalize 期间清除筛选恢复原选段；联合分支全量 218/218、Electron 17/17、check_arch PASS（33 ADR）。真实 memoQ 非虚拟整快照刷新与清除筛选竞态验收见 `docs/SMOKE.md` E458，当前 ☐ 待真机复测。
- **本轮 P0 说明**：未改 P0 写回/确认/状态权威协议与存储语义；P0 真机证据沿用 2.5.7，不把本轮离线通过写成真机通过。
- **发布结果（2026-12-29）**：`v2.5.8` 已由 tag workflow 发布为 **latest**（非 prerelease），Release <https://github.com/Mameko230/serapi/releases/tag/v2.5.8>；最终 CI 资产 `Serapi-Setup-2.5.8.exe`：**143,000,901 bytes**，SHA256 `a66aa53c8b97f2002c00f5d1b22730095978b261933dd168030a2572dcd178c5`（API digest 一致；Run 52433291268）；Release body 含 `## 更新摘要`、`## P0 证据`、`installer:` checksum 行。
- **E470 dev 复测（2026-12-29）**：两份合成测试文档分别恢复第 1400/1900 段；跳行后立即切换约 14,340–14,354ms，静默窗口过期后约 626–661ms。修复并重载 workspace 后，跳行后立即切到另一份约 **661ms**/切回约 **556ms**，当前段分别为 1900/1400；仅 dev 验证，安装版待复测。

## 2026-12-29 v2.6.0 发布准备（离线行为通过；dev 复测，安装版待验证）

- **本轮范围（E460–E462、E464–E470）**：筛选保留/清除反馈、权威总段数先行、首次全文筛选分页与有界并行、虚拟骨架校准、段记忆设置与恢复、bridge 跳行等待、深段跳行后切换文档静默窗口、Release notes 排版。
- **离线门禁**：全量 **219/219 PASS**、Electron contracts **17/17 PASS**、`python scripts/check_arch.py` PASS（33 ADR）。
- **dev 合成测试文档复测**：启用段记忆，两份文档记忆第 1400/1900 段；修复前深段跳行后立即切换约 14.34 秒，修复后约 0.66 秒/0.56 秒并恢复到 1900/1400 段；近开头行 `jumpToRows(3)` 由约 8.05 秒超时降至约 0.23 秒，`jumpToRows(1300)` 约 0.46 秒冷加载。
- **未覆盖/边界**：本轮未重跑完整 N1–N24、真实安装版升级冒烟、物理系统 IME、跨文档同 rowId、真实 SSO 续期、服务端主动 confirmed→edited、文档切换代次失效旧 ack、CAPTURE/CAPTURE_WRITE/REMOTE_DEBUG 打包态、`SERAPI_NET_LOG_BODY` 人工检查；P0 写回/确认/状态事务与存储 schema 未改，P0 真机证据沿用 2.5.7。
- **发布结果（2026-12-29）**：`v2.6.0` 已由 tag workflow 发布为 **latest**（非 prerelease），Release <https://github.com/Mameko230/serapi/releases/tag/v2.6.0>；最终 CI 资产 `Serapi-Setup-2.6.0.exe`：**143,002,155 bytes**，SHA256 `4a8459d1991c723d99c2b40fa0630a8b64d9fb9cb9f46358702c53c3c4716943`（API digest 一致；Run 52469422297）；Release body 含 `## 更新摘要`、`## P0 证据`、`installer:` checksum 行。

## 2026-12-29 E471 筛选完整结果列表 dev 复测（安装版待复测）

- **全文筛选**：dev 2500 段合成文档输入 `1`，命中 **1980 段**，筛选完成后 DOM 挂载 **1980 行**、0 spacer；滚动到底部/顶部 `virtualLoadedBlocks` 保持为空（不触发虚拟块加载），无 long task。
- **原生状态筛选**：冷启动 workspace 后点击「编辑」，原生 `filterReq/filterState` 约 **517ms** 完成并得到 **2268** 命中；列表立即完整挂载 **2268 行**，后台按块补齐正文，约 6.2s 后虚拟占位 0；补齐期间滚动无虚拟加载。
- **清除筛选**：从完整静态筛选列表（滚过底部）点「全部」后恢复约 **17 行**虚拟文档窗口、无 `undefined` spacer，当前段 3 保留。
- **边界**：仅 dev 合成测试文档验证，安装版/真实 memoQ 长文档与 N1–N24 未重跑。

## 2026-12-29 v2.6.1 发布准备（离线行为通过，安装版待真机）

- **E471 筛选完整结果列表**：离线全量 221/221、Electron 17/17、check_arch PASS（33 ADR）；dev 2500 段合成测试文档已验证全文筛选 1980 命中完整 1980 行、滚动零虚拟加载；冷启动原生状态「编辑」2268 命中约 517ms 出行列表、后台约 6.2s 补齐正文；清除筛选恢复虚拟列表并保留当前段。安装版/真实 memoQ E471 与完整 N1–N24 未重跑，当前仅 dev 证据。
- **E463 发布准备脚本**：`python scripts/release_prepare.py --check` PASS；本次 2.6.1 版本/evidence/CHANGELOG 由脚本同步后人工复核，`tests/test_release_prepare.py` 通过。
- **P0 说明**：本轮未改 P0 写回/确认/状态事务、canonical Tag 或存储 schema；P0 真机证据沿用既有真机证据，不把本轮离线/dev 结果写成真机通过。
- **发布结果（2026-12-29）**：`v2.6.1` 已由 tag workflow 发布为 **latest**（非 prerelease），Release <https://github.com/Mameko230/serapi/releases/tag/v2.6.1>；最终 CI 资产 `Serapi-Setup-2.6.1.exe`：**143,004,303 bytes**，SHA256 `8b2fc37c79a6bd44275d8d3a6ec955237f39ce55824258882a6b3eddcff588c6`（API digest 一致；Run 52498412676）；Release body 含 `## 更新摘要`、`## P0 证据`、`installer:` checksum 行。

## 2026-12-30 E472/E473 离线守卫（dev/安装版待复测）

- **E472 拒绝旧刷新保护**：`tests/test_reject_transaction.js::staleDirtyRefreshDuringRejectKeepsSavedSnapshot` 模拟 reject 等待期间旧正文+脏标记回灌但无 `localEditSeq` 变化，回执后恢复保存正文、清草稿徽标、保留写回权威并自动前进；既有“真新编辑保留”守卫继续通过。仅离线行为验证，未在 dev/真实 memoQ 复测该偶发时序。
- **E473 独立草稿筛选**：`tests/test_status_filter.js`（草稿本地条件不读服务端/原生过滤、文本交集）、`tests/test_filter_run.js`（内存+落盘草稿、排除待核验、状态变化重算、处理完移出队列）、`tests/test_persistence_core.js`（v3/v2 草稿行与文档隔离）、`tests/test_filter_full_list.js`（待恢复标记）、`tests/test_full_document_ops.py`（独立按钮 markup）通过；全量 221/221、Electron 17/17、check_arch PASS。仅离线，待 dev/安装版目检与恢复对话框路径复测。
- **边界**：未改 P0 写回/确认/状态事务、canonical Tag 或存储 schema；不把本轮离线结果写成真机通过。

## 2026-12-30 E474 Ctrl+S/Ctrl+Enter 草稿与确认终态（离线全量 + dev 部分证据）

- **离线**：离线全量 **222/222**、Electron contracts **17/17**、`check_arch` PASS（34 ADR）。新增/更新守卫覆盖：当前文档当前行全部 v3/v2 草稿别名清理且跨行/跨文档不误删；保存后旧恢复/丢弃选择不生效；Ctrl+Enter 回执丢失时 watchdog 的 confirmed 稳定或 reviewer2 终态走统一结算；结算恢复保存快照、清 dirty/草稿并递增 localSeq；真实新编辑/回退仍保留草稿。
- **dev 合成测试文档（2500 段，隔离 dev profile）**：在当前段布置 3 个同文档同段草稿别名（当前 v3 + 2 个历史 v2 URL 别名）后按 Ctrl+S，保存成功、该行草稿别名为 0；离开再回该段未弹旧草稿恢复。制造真实草稿恢复对话框后，在框仍打开时进入脏态并按 Ctrl+S，再点「恢复草稿」：正文保持保存值、无 dirty、旧草稿标记未进入模型，草稿别名为 0。
- **Ctrl+Enter watcher 受控演练**：在 dev 合成测试文档第 3 段暂时消费掉 confirm ack 以强制走只读 watchdog，并在「待核验」期间把目标段模型改成旧正文。status pin 过期后 watchdog 只读得到 reviewer2，自动恢复刚保存正文、清 `_dirty/_userEdited`、草稿别名归零并递增 localSeq；随后通过真实保存恢复该段为编辑状态。该演练证明源码 dev 的终态回调链，不代表真实网络回执丢失、真实 detail 响应乱序或安装版复测。
- **边界**：本次改动清理既有草稿别名的删除范围并增加确认事务内存快照/终态保护；不改草稿 schema、PUT/确认协议、rowId、自动前进或网络；未在真实 memoQ 文档/安装版复测。

## 2026-12-30 E475 段列表状态筛选横向滚动与间距（dev 目检通过，安装版待复测）

- **现象与修复**：默认左栏 306px 时状态筛选 `scrollWidth=327`、`clientWidth=304`，右侧「草稿」被父级 `overflow:hidden` 裁切；`.filters` 现为单行横向滚动，按钮 `flex:0 0 auto` 不压缩，6px 自定义滚动条（透明轨道、`--muted` 38% 滑块、hover 提亮、隐藏箭头按钮），底部 6px padding + 4px margin 将按钮到文本搜索间距由 8px 拉开到 16px，并补 `:focus-visible` 青绿内描边。
- **dev**：1600×1000 dev 合成测试文档、深色玻璃主题、左栏 306px；滚动条可见，最大横向滚动 23px，滚到底「草稿」完整可见；高级筛选浮层 `top=246`、筛选条底 `239.5`，未被新间距遮挡；筛选按钮顺序、`aria-pressed` 与筛选行为不变。
- **未覆盖**：本轮只目检深色玻璃主题；浅色/无背景模式依赖同一主题 token，未安装版/窄至 220px 左栏复测。离线 CSS 契约由 `tests/test_full_document_ops.py` 覆盖。

## 2026-12-30 v2.6.2 安装版 Setup P0 复测（E472/E474）

- **环境/隔离**：Windows 11 x64；本地构建 `electron/dist/Serapi-Setup-2.6.2.exe`（142,592,343 bytes，SHA256 `CE022E39F0E265479FF38A94C289ADB9C92E85760C4B474A2771A9DF0FE7DDB4`），以 .NET `ProcessStartInfo.UseShellExecute=false` 执行 `/S /D=%TEMP%\serapi262smoke\app` 静默安装到 `%TEMP%\serapi262smoke\app`；安装版 exe 文件版本 `2.6.2.0`。`LOCALAPPDATA`/`APPDATA`/`SERAPI_SESSION_DIR`/`SERAPI_DATA_DIR` 指向 `%TEMP%\serapi262smoke` 下独立目录，`SERAPI_ISOLATED_PROFILE=1`、`SERAPI_DISABLE_SINGLE_INSTANCE=1`；启动时移除父进程遗留的 `ELECTRON_RUN_AS_NODE`。使用既有 2500 段合成测试文档（只操作第 3、7 段），未启动或修改用户真实安装版目录与真实 `~/.serapi` 个人库；未记录真实 URL/GUID/项目名/账号/正文。
- **E474 确认路径（第 3 段，编辑态）**：追加合成测试标记 `P0INST262` → `Ctrl+Enter` → 约 1.2s 出现「第 3 段 · R2 · 已核验」并自动前进到第 4 段；等待 5s 后重新选回第 3 段，仍为 R2、标记保留、无「草稿」徽标；移除标记后 `Ctrl+S` 恢复编辑态与测试前正文，保存后无旧草稿/假徽标。
- **E472 拒绝路径（第 7 段，拒绝态）**：追加合成测试标记 `P0REJ262` → `Shift+Enter` 保存并拒绝，自动前进到第 8 段；等待约 4s 后重新选回第 7 段，标记保留、状态仍为「拒绝」、无旧正文或「草稿」徽标；随后选中测试标记删除并再次 `Shift+Enter` 拒绝，恢复测试前正文与拒绝态基线。
- **边界**：安装版未注入真实网络 ack 丢失、真实 detail 乱序或写入失败；E474 watchdog 终态、确认保存快照与真实新编辑保留由离线守卫及此前 dev 受控演练覆盖（见上 E474 节），失败回退沿用既有真机证据。E473 草稿筛选与 E475 状态栏横向滚动/浅色主题未在本轮安装版目检；完整 N1–N24 未重跑。
- **收尾**：测试窗口与进程已关闭；卸载器已执行，HKCU `Uninstall` 注册项已移除，桌面/开始菜单无新增 `Serapi*.lnk`；挂起的 NSIS `Un_A.exe` 进程已停止，`%TEMP%\serapi262smoke` 临时目录已清理。该节点只写本地临时验证记录，不提交真实用户数据。
- **发布结果（2026-12-30）**：`v2.6.2` 已由 tag workflow 发布为 **latest**（非 prerelease），Release <https://github.com/Mameko230/serapi/releases/tag/v2.6.2>；最终 CI 资产 `Serapi-Setup-2.6.2.exe`：**143,006,253 bytes**，SHA256 `339711f34551049795c3e14d4067dfe95adfc096c58bda49b5b2550fab7789ae`（API digest 一致；Run 52724731759）；Release body 含 `## 更新摘要`、`## P0 证据`、`installer:` checksum 行。

历史窗口（v2.4.1 及更早、2026-12-18 前证据）见 [archive/smoke/SMOKE_RESULTS_2026-12-18.md](archive/smoke/SMOKE_RESULTS_2026-12-18.md)。
