# Serapi 2.5.4（稳定版 / Latest）

Windows x64 稳定版（2026-12-24）。本版让确认后的「已核验」明显更快，用「待核验」替代长时间停留的「草稿」徽标，并修复 Ctrl+X 剪切 Tag 再粘贴时丢失原 Tag、多出换行的问题。无新模块边界、无 IPC/存储 schema 变更、无新网络目的地或遥测。

## 更新摘要

- **确认后核验更快**：确认请求被受理后立即只读核验，不再固定等待 6.5 秒；实测「已核验」从约 9.1 秒缩短到约 1.3 秒（约 7 倍）。仍只写回一次、仍要求连续确认读回，回退时保留草稿且不自动重确认。
- **不再长时间挂「草稿」徽标**：确认后左栏显示「待核验」，核验通过即消失；回退或失败时回到草稿并可恢复。核验前后不重建、不改变正文。
- **修复 Ctrl+X 剪切 Tag**：剪切单个 Tag 与复制使用同一套自包含剪贴板数据；粘贴后恢复原 Tag 身份与位置，不再多出换行或只粘贴 Tag 键值。剪切只读原文/跨列选区不会删除内容。

## 重点变化

### 性能与体验：确认核验提速 + 待核验徽标（E383，ADR-0030；P0-01/02/04/05/09 相邻）

- bridge 的确认 ack 仍要求**连续两次** confirmed 整行读回，只把首次轮询 250→0 ms、第二次读回间隔 350→200 ms；读到非确认态会复位连续计数，避免 `confirmed→edited→confirmed` 被误当连续。
- `confirm-coordinator` 在 ack 后立即做一次只读 `rowStatuses`，不再固定等 6.5 秒 + 两次 1 秒读回；低于 ack 等级先 250 ms 重读一次、两次都低才报回退；读空/异常仍 `verification-failed` 并清保护 pin。仍不自动重确认/补写，回退保留草稿/dirty，新编辑/代次切换仍作废旧结算。
- 确认被受理即显示「待核验」替代「草稿」（`#targetState` 同步 `· 待核验`），成功结算后移除徽标并清草稿；回退/失败/新编辑/新保存退回草稿。核验前后不重建编辑器正文。

### 修复：Ctrl+X 剪切接入 E378 剪贴板协议（E384，ADR-0030；P0-06/Tag 身份相邻）

- `target-selection.js` 新增 `cut` 监听，与 copy 共用列裁剪/`buildPayload`，写 `text/plain`、`text/html`、`application/x-serapi-fragment` 三种格式；Tag 粘贴仍按当前目的地原文绑定，未匹配跳过并计数。
- 仅可编辑译文选区 `preventDefault` 后用 `execCommand("delete")` 走原生 input 编辑事务；只读原文、跨列 mixed、锁定段按复制处理不删除（mixed 只写纯文本并提示未删除）；`execCommand` 失败保留 payload 并提示已按复制处理。
- 只读原文/mixed/锁定不删除，避免误删原文；`execCommand` 依赖 Chromium 编辑事务，真机已覆盖 row9 单 target pill 与只读/mixed，锁定段/pill-only 行/多行剪切留作后续补测。

## 验证

- 离线：`python tests/run_all.py --full` **183/183 passed**（40 py + 143 js）；`npm --prefix electron test` **12/12 contracts PASS**；`python scripts/check_arch.py` PASS（30 ADR）。
- 真机（2026-12-24；真实 memoQ 合成测试文档 `serapi_smoke_2500_zh-ja_tags.xlsx`；隔离 dev + **2.5.4 打包版 win-unpacked 复测**）：
  - **E383（dev）**：第 3 段编辑后 Ctrl+Enter：`row-write-result` 151 ms；确认 POST ~247 ms 结束；ack 1079 ms；「已核验」**1310 ms**（旧基线 9115 ms，约 **7.0×**）。DOM：171 ms 起 `R2|待核验`（无长时间「草稿」），1079 ms 仍待核验，1310 ms 只剩 `R2`；1 次 PUT + 1 次确认，无第二次 PUT。
  - **E383（2.5.4 打包版 win-unpacked）**：写回 244 ms、ack 1225 ms、「已核验」**1343 ms**（旧 9115 ms，约 **6.8×**）；353 ms 起 `编辑|待核验`（无「草稿」）、1225 ms `R2|待核验`、1343 ms 仅 `R2`；1 次 PUT + 1 次确认。测试后 row3 恢复 68 字/无标记/edited（Engine 重载 + 工作区重载回读）。
  - **E384（dev + 2.5.4 打包版 win-unpacked）**：row9 只选一个 target Tag pill → Ctrl+X：pill 1→0、行数仍 1、字数 34→24、提示「草稿 · 有未保存修改」；行尾 Ctrl+V：pill 0→1（绑定当前原文，提示「已插入 TM 片段」，无跳过）、行数仍 1、字数 24→34，无额外换行/仅键值文本。source-only 剪切与跨列剪切均未删除；toast 正确。清理后 row9 恢复 34 字/1 原生 pill/R2。
  - 证据详见 `docs/SMOKE_RESULTS.md` E383/E384 节；未重跑完整 N1–N24 矩阵。
- 守卫：`tests/test_confirm_settlement.js`（立即单读、单次低读 250 ms 重读、连续低读回退、读异常清 pin、取消/零重确认）、`tests/test_new_editor_actions.js`（仍两次连续 confirmed 读回 + 非确认复位 streak）、`tests/test_write_flow_guards.js`、`tests/test_confirm_badge_e383.js`、`tests/test_clipboard_e378.js`、`electron/tests/*`。

## 数据流向

- E383：无新增网络/遥测/持久化；只读既有 `rowStatuses`/`listRows`；`_confirmSettling` 只是内存瞬态投影，不写 localStorage；剪贴板仍为本机系统剪贴板。
- E384：剪贴板只写既有三种格式（plain/html/`application/x-serapi-fragment`）；不写盘、不写 localStorage；不读取/记录真实正文、URL、GUID、账号到日志或提交。
- 无新增第三方 API、自动上传或遥测；测试使用合成 `serapi_smoke_2500_zh-ja_tags.xlsx`。

## 未覆盖与已知边界

- 真实失败注入未在 2.5.4 真机重跑；沿既有安装版失败证据 + 离线 write_flow/reject/status/confirm_settlement 守卫（读异常、回退、取消均覆盖）。
- E384 真机覆盖 row9 单 target pill、只读原文与跨列；锁定段、pill-only 行、多行剪切为离线静态/语义守卫，待后续真机补测。
- 既有边界沿用：E383 改为 ack 后立即单次结算，服务端在 ack 后 >0.1–0.3 s 才晚到回退不在本地捕获（下次只读刷新显示真实状态），因此保留单写回、连续确认读回与零重确认；E381 Engine 视图按需只读 reload；启动残余长帧；未重跑完整 N1–N24；macOS 本轮不构建。

## 安装包

- Windows Setup 由 `v2.5.4` tag 触发的 Windows release workflow 构建并附加资产；Release body 由本说明与 CI 生成的 installer checksum 组成。channel=`latest`。
- 本地构建的 `Serapi-Setup-2.5.4.exe`：142,543,501 bytes，SHA256 `E368066CBEF106859C801511ADBCA7DD0F65AF6FA6D28C2C624E731DE69A68CF`（CI 将重新构建并给出最终 checksum）。本次 NSIS 静默安装进程卡在初始化，未在 `D:\软件\Serapi` 覆盖安装；改用同一构建的 `win-unpacked\Serapi.exe`（ver 2.5.4.0）完成上述真机复测，安装脚本未改动。
- **最终发布资产（2026-12-24 CI 构建）**：`Serapi-Setup-2.5.4.exe`，142,940,504 bytes，SHA256 `0168B897086E0AEECC8E79622787A0DCFFBE7A9B8E7274CCD98A56D94CEA28AB`；Release：<https://github.com/Mameko230/serapi/releases/tag/v2.5.4>（latest，非 prerelease）。
