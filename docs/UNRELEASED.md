# 未发版变更

> 基线：`v2.5.2`
> 最后更新：2026-12-24
> 维护规则：**每个合入 `main` 的功能或修复，作者在同一个 PR 里加一条**。`CHANGELOG.md` 和 `docs/RELEASE_$ver.md` 只在发版时由 release manager 从本文件整理，不在这里写发布历史。

## 待发版摘要

- **E381 确认写回单通道 + 确认后静默核验（A+C）**：确认后“前段回退编辑”的实际根因是同一行被写了两次——Engine 目标行已挂载时，`writeSegment` 先 dispatch memoQ 活 ProseMirror 编辑器（唤醒其原生 autosave），随后又手动 PUT；约 5 秒后 memoQ autosave 再 PUT 同一行，把确认后的 `reviewer2/proofread` 打回 `partiallyEdited`。现在所有保存/确认写回只走 rowId 级 `PUT /rows/{rowId}`，不再编辑 Engine 活 view；已挂载的 Engine 视图仅做只读刷新（下次显示时重载）。同时确认回执不再算最终成功：静默 6.5 秒 + 两次确认读回后才清草稿/报「已核验」；若回落为编辑则明确提示「确认未落地」、保留草稿，不自动重确认。ADR-0028；离线/dev 通过，真实安装版待真机。

- **E382 Windows 默认跟随 Electron GPU 合成（ADR-0029）**：v2.5.2 安装版欢迎/启动幕布与主页→工作区进入动画卡顿，根因是 Windows 上无条件 `app.disableHardwareAcceleration()` 强制 WARP 软件合成；同 fixture 受控 A/B 显示揭幕段从 19–21fps / 14–17 帧 >33ms 提升到 59.9–100fps / 0 长帧。现在 Windows 默认交回 Electron/Chromium（GPU 可用即硬件加速；黑名单/远程会话/GPU 崩溃回退由 Chromium 处理）；只有显式 `SERAPI_DISABLE_HW_ACCEL=1` 或 `--disable-gpu` 才强制软件渲染。**不弹窗、不加设置项/状态提示、不采样 FPS、不改 OS 设置、不改 E376 动效**；dev 通过，安装版待真机。

> 已发版基线：v2.5.2 的 E376–E380 条目见 `CHANGELOG.md` 与 `docs/release/RELEASE_2.5.2.md`。

## 条目

| 状态 | 类型 | 标题 | PR / commit | 作者 | 真机/冒烟 |
|---|---|---|---|---|---|
| 待发版 | 修复（P0-01/04/05/06/07 相邻） | E381：确认写回单通道（禁止双写）+ 确认后静默核验/回退提示（A+C） | #324（`fix/confirm-single-writer`） | lead | 离线 181/181 + Electron 12/12；真实 dev 挂载/未挂载对照通过；安装版待真机（SMOKE E381） |
| 待发版 | 性能 / 渲染 | E382：Windows 默认跟随 Electron GPU 合成 + 显式软件回退（B，ADR-0029） | 待 PR（`fix/windows-gpu-compositing`） | lead | 离线 182/182 + Electron 12/12；默认 GPU 路径 / 显式关闭 dev 实测；安装版待真机（SMOKE E382） |

## 详细记录

<!-- 发版时将此处内容整理到 CHANGELOG.md 与 docs/RELEASE_$ver.md，并清空待发版条目。-->

### E381 确认写回单通道 + 确认后静默核验（2026-12-24，待发版，安装版待真机）

- **类型/分类**：P0 写回/确认相邻，C 类（ADR-0028 accepted；用户确认 A+C 实施）。
- **现象**：用户反馈 v2.5.2 确认后“前段回退编辑”。逐帧核对视频：确认后约 0.8–1.0 s 上一行从 R2 变编辑（无草稿），当前行稍后才变 R2；网页端复核回退行确实是编辑态，即确认未落地。
- **受控 dev 证据（ADR-0028）**：同一文档/操作只差 Engine 目标行是否挂载：未挂载 → `direct:true`、一次 PUT，R2 稳定 1 分半以上；已挂载 → `direct:false`、手动 PUT 后约 5.0 s 出现 memoQ 原生 autosave 的第二次 PUT，返回 `partiallyEdited`，随后 `rowStatuses` 读回 edited，左栏显示编辑。根因是 `writeView` dispatch 唤醒原生 autosave + 手动 PUT 的双写；与状态刷新/E377 无关，E377 的单调保护只是把真实回退藏起来。
- **A（单写回通道）**：`bridge/segment_api.js` 的 `writeSegment` 改为始终走 rowId 级 `PUT /rows/{rowId}`（`directWrite`）；目标 view 只读用于锁定/权限 flags 与源段 `mq:ch` output 补齐，不再调用 `writeView`/dispatch。已挂载 Engine 视图不伪造编辑刷新：写成功若当时有挂载 view，桥接发 `row-view-stale {rowNo,rowId}`（非读取正文），main 记录 stale，下次显示 Engine 时只读 reload Engine 页拉取服务端最新内容（重载期间若用户已在 Engine 也会立即刷新）。
- **C（静默核验）**：`confirm-coordinator.js` 新增 `armSettlement` / settle phase：确认成功回执只置 `_confirmSettling=true`，保留 `_dirty/_userEdited/草稿` 与状态保护窗，不报成功；6.5 s 静默后读取 `rowStatuses`，连续两次（间隔 1 s）≥ 回执等级才回调 `onSettled` 最终清草稿/报「已核验」；任一次低于回执（如 edited）→ `onRegressed`，投影真实服务端状态、保留草稿、`_confirmFailed=true`、提示「确认未落地」；读空/失败按 verification-failed。新编辑（localSeq 变化）或文档代次变化立即取消；从不自动重确认或补写（ADR-0009/0020）。
- **状态/提示**：回执后侧栏 R2 徽标可先显示但草稿徽标保留，toast 为「待核验」；最终成功 toast「R2 · 已核验」；回退 toast/状态提示「确认未落地：memoQ 已回到「编辑」，草稿已保留；回到该行可重新确认」。回落行不抢焦点、不拉回旧行。`app.js` 仅新增 `onSettled/onRegressed` 两行接线 + `armConfirmSettlement` 一行委托（4,275→4,280 行，预算 4,318）；UI 投影方法位于 `write-back.js`。
- **数据流向**：无新网络目的地/遥测/持久化格式。仅新增本机 bridge→main 事件 `row-view-stale`（只含 rowNo/rowId）与 main 布尔 stale 标记；Engine 重载只读取服务端既有页面；settlement 只调用既有只读 `rowStatuses`（失败回退既有 `listRows`）；不记录正文/URL/GUID/Token。诊断期间的临时 trace 只在本地 `.dev-runtime`（不入库）。
- **守卫**：`tests/test_direct_write.js`（挂载 view 仍只 PUT 一次、`direct:true`、`writeView` 零调用、`row-view-stale` 与 main 只读刷新静态契约）、`tests/test_newline_write_attrs.js`（单通道下 newline/Tag 身份与 direct readback）、`tests/test_confirm_settlement.js`（静默窗口→两次读回→onSettled；首次/第二次回退→onRegressed 零重确认；pin 保持/清理；新编辑/代次/读空）、`tests/test_write_flow_guards.js`（ack 保留草稿→settled 清草稿/已核验；回退保留草稿并提示）、`tests/test_new_editor_actions.js`、`test_engine_generation_guards.js`、`test_engine_events.js`、`electron/tests/*`。
- **验证**：`python tests/run_all.py --full` → **181/181 passed**；`electron/npm test` → **12/12**；`python scripts/check_arch.py` PASS；`node tests/test_confirm_settlement.js`、`test_direct_write.js`、`test_newline_write_attrs.js`、`test_write_flow_guards.js` 通过。
- **真实 dev 实测（memoqweb 测试文档；非安装版）**：目标 view 挂载 + 隐藏 Engine 下编辑第 20 段并 Ctrl+Enter → 只 1 次 `PUT /rows/19`、`row-write-result direct:true`；R2 + 草稿保留约 7.7 s（1.2/3.7/7.7 s 轮询），随后 toast「R2 · 已核验」并清草稿；20 s 内无第二次 PUT、状态持续 R2；Engine 旧视图被标记 stale，`showEngine` 后约 4 s 自动重载并读到新译文（len 44→45），工作区状态不变。另：direct 对照（未挂载）此前已实测 1 分半稳定 R2。真实安装版/完整 N1–N24 待真机。
- **回滚**：回退 `bridge/segment_api.js`、`electron/main.js` stale 刷新、`confirm-coordinator.js` settle、`write-back.js`/`app.js` 接线与 `bridge/bundle.js` 即可；无数据/协议迁移。

### E382 Windows 默认跟随 Electron GPU 合成 + 显式软件回退（2026-12-24，待发版，安装版待真机）

- **类型/分类**：性能 / 渲染后端，B 类（ADR-0029 accepted；用户选定 B：GPU 可用就用，显式关闭优先；不弹窗、不加替代提示/设置 UI；本轮不追求 120fps）。
- **现象/根因**：v2.5.2 安装版欢迎/启动幕布与主页→工作区进入动画卡顿。`electron/main.js` 在 win32 无条件 `app.disableHardwareAcceleration()`，GPU 进程走 `--use-angle=d3d11-warp-webgl`（WARP 软件光栅），renderer 带 `--disable-gpu-compositing`；E376 的径向 mask、毛玻璃与入场动画在软件合成下逐帧重绘。显示器为 1920×1080@100Hz（最大 100Hz，故不追求 120fps）。
- **受控 dev A/B（合成 fixture，同窗口前台）**：HW off 启动幕布整体 17.4–26.7fps、揭开段 19–21fps（14–17/17–19 帧 >33ms）；HW on 整体 56fps（当时 60Hz 节奏）、揭开段 59.9fps（0/51 帧 >33ms）；主页→工作区 3 行 25–37fps → 93–100fps，300 行 32.9 → 85.5fps。CSS-only 在 HW-on 收益小，HW-off 下须删掉 mask/毛玻璃/动画才有效，不作为主方案。
- **实现**：新增无依赖纯函数 `electron/gpu-policy.js` 的 `shouldDisableHardwareAcceleration(env, argv)`；仅 `SERAPI_DISABLE_HW_ACCEL=1|true|yes|on` 或 `--disable-gpu` 为真。`electron/main.js` 删除 win32 无条件关闭，保留既有 `disable-features`；默认跟随 Electron/Chromium，显式关闭才在 ready 前调用 `app.disableHardwareAcceleration()`；`gpu-policy.js` 加入 `electron/package.json` 的 `build.files`。**不弹窗、不加设置项/状态提示、不做 FPS 采样、不自动切换或迁移选择、不改 OS/驱动/注册表、不改 E376 动效与视觉。**
- **dev 实测（非安装版，合成 3 行 fixture，窗口置前）**：
  - 默认路径（plain 启动，无任何开关，2 次）：启动幕布整体 **91.1–93.3fps**（avg 10.7–11.0ms），揭开段 **100fps、0/83 帧 >33ms、max 10.1–10.2ms**；整段仅 2–3 帧 >33ms（max 40–50ms，均在揭开之前）。
  - 主页→工作区（临时用合成 rows 切换触发真实 `applySnapshot` 动画；已还原 fixture）：3 行主页退出 100fps / 0 长帧，进入 90.7fps（0/39 >33ms、max 30ms），整段 94.6fps；300 行退出 100fps，进入 93.2fps（0/41 >33ms、max 30ms），整段 96.1fps。
  - 进程标志：默认 GPU 进程 `use-angle=default`、renderer 无 `--disable-gpu-compositing`；`SERAPI_DISABLE_HW_ACCEL=1` 与 `--disable-gpu` 均回到 `use-angle=d3d11-warp-webgl` + renderer `--disable-gpu-compositing`。
  - 默认路径工作区 CDP 截图无黑屏/错位，3 行列表/编辑器正常渲染；未加载真实 memoQ。
- **残余/边界**：启动幕布揭开前仍有 2–3 帧 40–50ms（HW-on 既有）；300 行进入在本轮默认路径 max 30ms，但上一轮另一 HW-on 运行曾出现 2×60ms，仍有随机 hitch 风险；本轮不宣称 120fps（显示器 100Hz 上限）。安装版真机、RDP/虚拟机/多屏/高 DPI/录屏与真实 memoQ Engine 叠加待验证。
- **回滚**：恢复 `electron/main.js` 的无条件 `disableHardwareAcceleration()`，或运行时设置 `SERAPI_DISABLE_HW_ACCEL=1` / 传 `--disable-gpu`；无数据/协议/设置迁移。
