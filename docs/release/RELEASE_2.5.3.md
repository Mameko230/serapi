# Serapi 2.5.3（稳定版 / Latest）

Windows x64 **稳定版**（2026-12-24）。本版修复确认写回被二次写入打回“编辑”的问题，并让启动幕布、主页→工作区进入动画恢复显卡合成；同时保留显式软件兼容路径。无新模块边界、无 IPC/存储 schema 变更；不改变 E376 动效参数与视觉，logo 保持现状。

## 更新摘要

- **确认更可靠**：保存/确认写回统一为按行号的一次保存，不再二次触碰 memoQ 编辑器；确认回执后静默等待并连续读回两次状态，才显示「已核验」；若回落为「编辑」，会保留草稿并明确提示「确认未落地」，不自动重确认。
- **启动与进入动画更流畅**：Windows 不再强制关闭硬件加速，默认跟随 Electron 的 GPU 合成；启动幕布、主页→工作区进入与右栏短动效在支持的显卡上明显更顺滑。
- **显式兼容优先**：系统/显卡不允许时 Chromium 仍会回退软件渲染；需要强制软件渲染可设 `SERAPI_DISABLE_HW_ACCEL=1` 或启动参数 `--disable-gpu`。本版**没有**新增硬件加速设置、弹窗或帧率探测，也不改系统/显卡设置。
- **Engine 视图按需刷新**：写入后已挂载的 memoQ 视图只在下次显示 Engine 时只读重载，以换取不会误触 memoQ 自动保存；工作区保留本地已写内容。

## 重点变化

### 修复：确认写回单通道 + 确认后静默核验（E381，ADR-0028；P0-01/02/04/05/09 相邻）

- 旧流程在 Engine 已挂载目标行时，先 dispatch memoQ 活 ProseMirror，随后又手动 `PUT /rows/{rowId}`；约 5 秒后 memoQ 原生 autosave 再次 PUT 同一行，把已确认行打回「编辑」。
- 现在所有保存/确认写回只走一次 rowId `PUT /rows/{rowId}`；挂载 view 只读（权限 flags、源 `mq:ch` output）；写后发 `row-view-stale`，main 在下次显示 Engine 时只读 reload。
- 确认回执只算候选：6.5 秒静默后连续两次 `rowStatuses` ≥ ack 等级才清草稿/报「已核验」；回落则投影真实状态、保留草稿、提示「确认未落地」，**不自动重确认或补写**。
- 守卫：`tests/test_direct_write.js`、`tests/test_newline_write_attrs.js`、`tests/test_confirm_settlement.js`、`tests/test_write_flow_guards.js`、`tests/test_new_editor_actions.js`、`tests/test_engine_generation_guards.js` 等。

### 性能：Windows 默认跟随 Electron GPU 合成（E382，ADR-0029）

- 旧版在 win32 无条件 `app.disableHardwareAcceleration()`，GPU 进程走 WARP 软件光栅（`d3d11-warp-webgl`）且 renderer 带 `--disable-gpu-compositing`；启动幕布的径向 mask 揭开、毛玻璃与入场动画在软件合成下逐帧重绘。
- 现在默认交回 Electron/Chromium（GPU 可用即硬件加速；OS 策略、GPU 黑名单、远程会话与 GPU 进程崩溃回退由 Chromium 负责）；只在显式 `SERAPI_DISABLE_HW_ACCEL=1` 或 `--disable-gpu` 时强制软件渲染（纯函数 `electron/gpu-policy.js`）；不改 E376 的时长、`mask-image`、视觉与降级。
- 受控 dev A/B（同一合成 fixture）：启动幕布揭开段 19–21fps → 59.9–100fps（合成 fixture 0 长帧）；3 行主页→工作区 25–37fps → 90.7–93.2fps。
- 打包/安装版 2.5.3 实测（见“验证”）：默认 GPU 路径生效；真实 2500 段测试文档安装版启动幕布整段 56–72fps、揭开段 84.5–96.4fps；显式关闭回到 WARP。

## 验证

- 离线：`python tests/run_all.py --full` **182/182 passed**（40 py + 142 js）；`cd electron && npm test` **12/12 contracts PASS**；`python scripts/check_arch.py` PASS（29 ADR、app.js 4,280 行）。
- 真机（2026-12-24，安装版 2.5.3，本地 Setup 装入 `D:\软件\Serapi`；用户真实配置/session 保留；测试使用独立临时 profile + 复制会话，未打开/修改用户真实项目；测试文档为合成 `serapi_smoke_2500_zh-ja_tags.xlsx`）：
  - **E381**：编辑第 3 段（行内真实输入）→ Ctrl+Enter：请求 trace 只有 **1 次 PUT `/rows/<id>`**、1 次确认；约 0.28s 提交、1.46s 第 3 段 R2「待核验」且草稿徽标保留、**9.13s「第 3 段 · R2 · 已核验」并清草稿**。显示一次 Engine 触发只读 reload 后回读：正文 74 字含测试标记、状态 R2；删掉标记保存（PUT 请求正文 68 字）后再强制 Engine reload，回读 68 字无标记。另一次仅确认（正文未变）实测 33 秒后仍 R2、期间只 1 次 PUT。
  - **E382**：安装版 GPU 进程 `use-angle=default`、renderer 无 `--disable-gpu-compositing`；真实 2500 段测试文档启动（2 次，窗口前台）：整段 56.4–72.0fps、揭开段 84.5–96.4fps；打包版合成 3 行 fixture：整段 84.8–95.9fps、揭开段 98.8fps（0/83 帧 >33ms）。显式 `SERAPI_DISABLE_HW_ACCEL=1` 与 `--disable-gpu` 在打包版均回到 WARP。
  - 证据记录于 `docs/SMOKE_RESULTS.md` 2026-12-24 E381/E382 节；未跑完整 N1–N24 安装版矩阵。
- 测试文档状态：第 3 段已删除测试标记并保存回原正文（状态 edited）；第 2 段仅做过一次正文不变的确认，当前 R2。两者均为合成测试文档，不是真实项目。

## 数据流向

- E381：无新外部目的地/遥测/持久化格式；新增本机 bridge→main `row-view-stale {rowNo,rowId}`（不含正文）与 main 布尔 stale 标记；只读 `rowStatuses` 沿用既有接口；临时诊断不入库。
- E382：只读本机 `process.env.SERAPI_DISABLE_HW_ACCEL` 与 `process.argv --disable-gpu`；无网络/文件/localStorage/遥测/日志；不改 OS/驱动/注册表。
- 无新增第三方 API、自动上传或遥测。

## 未覆盖与已知边界

- **启动仍有残余长帧**：真实 2500 段测试文档的安装版启动幕布整段 56–72fps、揭开段 84.5–96.4fps，但两次测量仍有少量长帧（首轮整段 max 约 230ms、次轮 max 约 90ms；揭开段分别为 2 帧 >33ms / 0 帧 >33ms）——比 v2.5.2 的 WARP 软件合成明显改善，但不是零卡顿。这些长帧主要在启动首屏/文档加载时段，后续需另做启动任务分片优化。**不宣称 120fps**（本机显示器最大 100Hz）。
- **Engine 视图刷新**：写后已挂载的 Engine 视图不会立即变，只在下次显示 Engine 时只读 reload；在 reload 前若从工作区重读该行，可能拿到旧视图并提示「远端副本与本地写回不一致，已保留本地」，本地内容与服务端保存正确；显示一次 Engine 后恢复一致。这是 ADR-0028 接受的设计取舍，仍需在日常使用中观察是否造成困惑。
- 未在 RDP/虚拟机/多显示器/高 DPI/录屏/不同显卡（Intel/NVIDIA）上验证 GPU 路径；显式关闭与 GPU 默认路径已在当前 AMD + 100Hz 机器验证。
- 未重跑完整 N1–N24 安装版矩阵；真实用户项目未在测试中打开/修改。
- 既有已知边界沿用：E332 反向切换约 0.3s、E307 启动首屏短前窗（如有）、macOS 本轮不构建、logo 未改。

## 安装包

- Windows Setup 由 `v2.5.3` tag 触发的 Windows release workflow 构建并附加资产；Release body 由本说明与 CI 生成的 installer checksum 组成。channel=`latest`。
