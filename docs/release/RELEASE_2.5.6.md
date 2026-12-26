# Serapi 2.5.6（稳定版 / Latest）

Windows x64 稳定版（2026-12-27）。本版集中收口写回/确认/状态与编辑器的残余一致性问题，补齐原文不存在 Tag 的编辑器警示、跨行粘贴撤销与 stale Engine 视图刷新；同时完成 P1/P2 隐私与安全加固，清理语境卡片和冗余提示，改进相似句与 TM 跳转体验。无新网络目的地、无遥测、无自动上传；不改写回/确认协议与 canonical 状态/Tag 语义。

## 更新摘要

- **写回/状态更稳**：写回/确认飞行中切行不再误判 stale；被取代/晚到 ok/pending confirm ack 不再覆盖新事务或清草稿；确认后刷新不重建编辑器；R2 保存降 edited 后再由 Engine 外部确认可正确回到并保持 R2。
- **编辑器一致性**：原文不存在的 target Tag pill 直接红色 `!` 警示（E405）；跨行选区粘贴/插入/Enter 结构一致，跨行粘贴后 Ctrl+Z 恢复 baseline（E454）；含 Tag pill 光标/锁定段/跨文档同 rowId 不继承 caret/scroll 等加固（E411–E416）。
- **视图与恢复**：保存后 workspace 重载不再显示 Engine 旧视图（E455）；Engine 后台重载后未挂载 view 的写入也标记 stale，`readSegment` 不再返回旧标记（E456）；冷启动登录后自动回工作区（E404）。
- **界面与导航**：整体删除语境卡片（E401）；底部冗余 toast 收敛（E398）；Ctrl+R 重载后连接标签正确（E397）；过滤清除回原选段（E400）；TM 两段相似往返回跳与相似句计数/卡顿修复（E403/E442/E399/E402）。
- **隐私与安全**：Cookie 只提升受信 memoQ host；日志结构脱敏且默认不写 body（显式 `SERAPI_NET_LOG_BODY=1` 才 opt-in，仍需人工检查）；perf 白名单；证书错误日志仅 8 位 origin/subject tag；workspace CSP；诊断 env 收窄；本地文档/Tag/记忆 key hash 化、记住上次文档默认 opt-out、设置新增“清除本机文档痕迹”危险确认；词典读取有界；删除 `host:capture`（E443–E453，ADR-0033）。安全 P1：禁止 workspace 任意导航、SSO 弹窗不带 engine preload、更新下载绑定官方检查的 version/URL/digest、Engine 仅受信 origin 注入并校验 sender/frame/事件、`sidecar:call` 12 方法白名单（E438–E441）。
- **适配与构建**：状态词表/未知状态/opaque rowId/术语与在线任务信封校验补齐（E417–E425）；更新对话框/背景清理/包版本校验/`dist:zip`/SidecarClient 错误恢复/旧 injectId 忽略（E431–E437）。

## 重点变化

### 写回 / 确认 / 状态权威（E406–E410、E404、E454–E456）

- E406–E410：`snapshotStillCurrent` 以 `_localEditSeq` 判定，切行不再把成功事务判为 superseded；confirm token + 编辑代次校验丢弃被取代/晚到的 ok/pending ack；`statusDowngradeAllowed` 一次性消费覆盖 bulk/targeted/virtual/status-only 与 app 快照；loaded-status 刷新改用 `window.serapiHost` 并按文档代次；文档切换保存草稿时由 `tgtRuns` 重建非当前脏行 tokens。
- E454：`target-edit.restoreTargetUndo` 的 render 传 `{skipReconcile:true}`（app wrapper 透传），避免撤销恢复后的旧 DOM custody reconcile 覆盖刚恢复的模型；`editor-render` 常规 reconcile 不变。真机：跨行粘贴→Ctrl+Z 后 model/lines 回到 2 行 baseline、fresh DOM 2 行、文本/Tag/newline token 语义相等。
- E455：workspace 每次 `did-finish-load` 时若 `engineViewStale`，调用既有 `reloadEngineNow()` 刷新 offscreen Engine（新鲜视图 no-op）；修复保存后重载 workspace 显示 Engine 旧内容。
- E456：`bridge/segment_api.js` 直接写成功后无论目标 view 是否挂载都发 `row-view-stale`；E455 的 workspace 重载/下次显示刷新因此覆盖“后台 reload 后未挂载行”的写入；单次 PUT、不 dispatch 活 ProseMirror 不变。
- E404：`listRows` 与 `jumpToRows` 成功后的一次性自动返回统一；尊重 `engineAutoClose` 设置。

### 编辑器 / Tag / 导航（E405、E411–E416、E426–E430、E442）

- E405：lint 保留 target foreign Tag 的 canonical 身份与 `tagForeign`，QA/Render/Editor 同一投影；仅原文不存在的 target pill 标 `tag-foreign` 红色 `!` 与中文说明，忽略/关闭/切段清除；不改 Tag token/写回。
- E411–E416：DOM→model 按行 wrapped runs；锁定段 merge/deleteRange/多行插入零副作用；含 pill 光标 offset 空间对齐；跨文档同 dense rowId 不继承 scroll/caret；reconcile 走 `handle` 单一事务；跨行选区（正向/反向）统一先结构删除再插入。
- E426–E430：过滤态导航跳过/停住 locked；过滤条件删除按 DOM 位置；TM 片段映射为空不回落整句；inline assist 句尾终止标点跨文本节点完整覆盖；个人词条改名撞名显式失败且零修改。
- E403/E442/E399/E402/E400：TM 两段相似往返全文匹配；相似句隐藏时仍更新计数、缓存/预计算避免切段卡顿；过滤清除恢复原选段。

### 界面收敛与删除（E397、E398、E401）

- E401：整体删除右栏语境卡片及设置/状态/逻辑/测试/冒烟项（N19/N20 移除），保留 `speaker` 作为筛选/预览元数据；不改写回/存储。
- E398：底部 toast 收敛为只在必要提醒（核验失败、写回失败/冲突、动作阻断等）显示；bridge health 与自动更新检查结果不再弹 toast。
- E397：Ctrl+R 重载后由 `workspaceSource` 计算并更新连接标签，不再因已删除的 `#dataSource` 提前 return。

### 隐私 / 安全 / 资源上限（E438–E453，ADR-0033）

- E443 Cookie 只提升当前 memoQ 受信 host（配置/历史 origin 派生 allowlist，未知 fail-closed）；第三方 SSO/OAuth Cookie 不续期。
- E444/E453 日志结构脱敏：host/project/doc/query/GUID/长 hex/URL 占位；`SERAPI_NET_LOG` 默认不写 body，只有 `SERAPI_NET_LOG_BODY=1` 才记录经结构脱敏并截断的 4xx/5xx body，仍需人工检查。
- E445 本地持久化：row memory/文档/Tag/quick-term key hash 化并旧数据迁移；remember last document 默认 opt-out；`forget_server`/取消勾选清 URL/记忆/项目规则但不删草稿；设置新增“清除本机文档痕迹”危险确认（确认后含草稿）。
- E446/E447/E448/E450/E451/E452：workspace CSP；诊断 env 仅 dev loopback/安全 shape；bridge 事件默认不带 pathname；perf 白名单与坏 payload 拒绝；删除 `host:capture`；证书错误日志 8 位 hash tag。
- E449 词典读取上限：StarDict ifo/idx/dict/dz 与 JSON 大小、解压/压缩比/条目数、offset 校验；流式 gzip 拒绝炸弹；错误走明确通道。
- E438–E441：workspace 禁止任意导航/window.open/拖放；更新下载只接受官方 feed 绑定的 version/URL/digest；Engine 仅受信 origin 注入并校验 sender/frame/事件；`sidecar:call` 12 方法白名单、移除遗留 cookie 方法。

### 适配层、构建与性能（E417–E425、E431–E437、E397–E402）

- E417–E425：raw 状态词表对齐 canonical、未知状态保留；缺/重 rowId fail-closed；分页按位置窗而非 parseInt(rowId)+1；opaque rowId 在注释/过滤保留；非数组/混合状态显式失败；术语/在线任务信封校验与错误脱敏。
- E431–E437：背景 legacy 清理、更新对话框失败分支、包文件名版本=tag、`dist:zip` 走 prepare/verify、SidecarClient spawn/stream 错误恢复、旧 injectId bridge 状态隔离。
- 性能/导航：E402 相似句候选预计算与缓存（2500 行冷启动约 0.2s、相邻切段中位约 20ms，离线）；E399 记忆段视口/跳转与相似句计数修复；dev `prestart` 重建 bridge bundle 修复术语 Bridge 未就绪。

## 验证

- **离线门禁**：`python tests/run_all.py --full` → **218/218 passed**（48 py + 170 js）；`npm --prefix electron test` → **17/17 contracts PASS**；`python scripts/check_arch.py` → **CHECK_ARCH: PASS**（ADR 33）；`git diff --check` clean；`sync_docs.py --write` PASS。
- **真实 memoQ dev 真机（2026-12-26，真实 2500 段合成测试文档，默认 dev profile）**：见 `docs/SMOKE_RESULTS.md` 2026-12-26 节。
  - E405 foreign Tag pill：第 10 段目标 Tag pill 带 `tag-foreign`、title「原文不存在的 tag：tag。此 Tag 不符合原文，请检查译文。」；QA 同步提示。
  - E454：第 239 段跨行选区粘贴→Ctrl+Z 后 model/tgtLines 回 baseline 两行、DOM 重新 2 行、`tgtRuns` 文本/Tag/newline 语义相等（仅派生元数据差异）、dirty=true；reload 丢弃 dirty 后恢复 baseline。
  - E455：第 3 段保存标记→workspace 重载→重选第 3 段，model/DOM 保留标记，`readSegment`/`listRows` 随后一致；清理后 68 字 baseline。重载瞬间详情为 `row-not-mounted` pending，provisional 正文可编辑且保持正确，显示 Engine 挂载后正常载入。
  - 同段反复 confirm→edit→save→confirm：约 1.5s R2、编辑保存降 edited、再次确认约 1.3s R2，无状态回退/事务丢失。
  - 被取代/晚到 confirm ack（Engine `__md.push` 真实事件暂扣注入）：旧 ok 与旧 pending ack 均被忽略，新草稿/新 reqId/新待核验保留；释放当前 ack 后 R2 已核验；21s 长延迟 ok ack 释放后正常结算。
  - 本机 R2→保存 edited 后 Engine 外部 `confirmSegment`：workspace/listRows 在 t+2/6/11s 回到并保持 R2，未降回 edited。
  - E412/E415/E411 等：Tag pill 光标 offset 19 保持；跨行选区替换符合 E415；锁定段 Backspace 零修改（2026-12-26 dev 记录）。
  - 诊断 env：`SERAPI_NET_LOG` 默认 0 `#BODY` 且 URL/GUID/长 hex/query 脱敏；`SERAPI_NET_LOG_BODY=1` 写入结构脱敏+截断的 body（957B→458 字符行），自由文本按文档声明仍保留；`SERAPI_PERF` 白名单/`perf-bad-payload`、`SERAPI_DEBUG`/`SERAPI_ENGINE_INVOKE=listRows` 无正文/URL/GUID。
  - E452 证书错误（真实自签证书站点，Engine 导航被拒）：结构化日志两次均为 `originTag 77bfd648`、`subjectTag 75a0646b`、issuer `*.badssl.com`、`ERR_CERT_AUTHORITY_INVALID`、`trusted=false`，同主机 tag 一致；结构化行不含 path/query/token/真实主机名。**边界**：Electron 自带 stderr 失败导航警告可能包含原始 URL/query，分享终端 stderr 需人工脱敏。
  - 诊断 env 与 ack 注入脚本/日志均在忽略目录，未提交；测试后恢复干净 dev（无诊断 env）与测试文档 baseline。
- **2.5.6 打包版 win-unpacked 真机冒烟（2026-12-27；本地构建 `Serapi-Setup-2.5.6.exe`，隔离 smoke profile + 真实登录会话；真实 memoQ 合成 2500 段测试文档）**：
  - 最终重建包（含 E456 修复）：`142,131,654 bytes`，SHA256 `A8CC60BCA2DED9BCE3495490BB6C009229B56CEEC8515CCC76EB11983C3E4895`；`PACKAGE_CLEAN` 通过；packaged sidecar 启动成功。E456 修复前同版本构建 `7B219DD5…` 已复现未挂载写入后 `readSegment` 旧标记问题，见 `SMOKE_RESULTS.md` 2026-12-27 节。
  - 真实 sidecar `config.get` ok、`dictionary.query('プレイヤー')` ok 且有 entries；E405 第 10 段 2 枚 target pill `tag-foreign` + QA foreign 提示 1 项；第 3 段编辑保存标记→workspace 重载保留标记且 listRows tgt/tgtRuns 一致；Ctrl+Enter 确认：自动前进 row4，5s/10s 均 `reviewer2`、dirty/userEdited/settling/false、reqId null、toast「第 3 段 · R2 · 已核验」；第 239 段跨行粘贴→Ctrl+Z 后 model/lines 回 baseline、fresh DOM 2 行、token 语义相等；E456：Engine 后台 reload 未挂载 view 时 workspace provisional 保存标记→workspace 重载保留新标记，`readSegment` 不再返回旧标记，显示 Engine 重挂行后返回新标记；清理后第 3 段 68 字/edited、第 4 段 23 字/reviewer2、第 239 段 25 字/edited，无 P2 标记、dirty=false、连接标签「memoQ 已连接」。
  - **已知边界/未覆盖**：未重跑完整 N1–N24（2.5.5 安装版矩阵为旧版证据，本轮仅补测/冒烟）；本地未在安装目录覆盖安装（Setup 构建成功、使用同构建 win-unpacked；安装器实际安装/升级未跑）；物理系统 IME（仅 CDP 合成 IME 通过）、跨文档同 rowId（无第二个安全合成文档）、真实 SSO 续期、服务端主动 confirmed→edited、文档切换代次失效旧 ack、CAPTURE/CAPTURE_WRITE/REMOTE_DEBUG 打包态、安装版升级 localStorage hash 迁移/清理入口确认及安装版 Ctrl+R 读取顺序均未直接验证；`SERAPI_NET_LOG_BODY=1` 的自由文本仍需人工检查；E452 的 Electron 自带 stderr 噪声见上。
  - 测试文档最终 baseline：第 3 段 `edited`/68 字/无 P2 标记；第 4 段 `reviewer2`/23 字；第 239 段 `edited`/25 字；model/DOM、`readSegment`、`listRows` 一致，详情已载入。

## 数据流向

- 不新增网络目的地、遥测、自动上传或第三方 API；不把真实项目正文/账号/URL/GUID 写入提交、日志、fixture 或 release notes。
- E443–E453 收窄本地数据边界：Cookie 仅受信 host 延长；本地文档/Tag/quick-term key hash 化（旧数据读时迁移）；草稿正文仍按 P0-03 本机 localStorage 明文驻留，仅显式“清除本机文档痕迹”危险确认后删除；诊断日志仅本地/忽略目录，`SERAPI_NET_LOG` 默认无 body，`SERAPI_NET_LOG_BODY=1` opt-in 仍需人工检查。
- 真实冒烟仅使用合成测试文档/合成标记/只读 `dictionary.query`；未写个人词典/配置/壁纸；隔离 smoke profile 的会话副本与日志均在忽略目录，未提交；脚本临时包裹仅在测试进程内存中，测试后卸载/恢复。

## 安装包

- Windows Setup 由 `v2.5.6` tag 触发的 Windows release workflow 构建并附加资产；Release body 由 `docs/release-evidence.json`（`channel: latest`，9 条 P0 evidence 全 pass）与 `scripts/release_notes.py` 生成。macOS 本轮不打。
- 本地最终构建（含 E456 修复）：`electron/dist/Serapi-Setup-2.5.6.exe`，**142,131,654 bytes**，SHA256 `A8CC60BCA2DED9BCE3495490BB6C009229B56CEEC8515CCC76EB11983C3E4895`；用于 win-unpacked 打包版冒烟。CI 将重新构建并生成最终资产 checksum。
- **最终发布资产（2026-12-27 CI 构建，Run 51976906021）**：`Serapi-Setup-2.5.6.exe`，**143,000,206 bytes**，SHA256 `c9c0be6b79bb9d34af7b726f6268215d8651fc9cea9535219ccc53f3a84ef934`；Release：<https://github.com/Mameko230/serapi/releases/tag/v2.5.6>（latest，非 prerelease；`release-channel: latest`；API asset digest 与 SHA256 一致）。本地构建的 `A8CC60BC…` 包（142,131,654 bytes）仅用于同构建 win-unpacked 冒烟；最终发布使用 CI 构建资产。
