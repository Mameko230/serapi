# ADR-0029: Windows 默认跟随 Electron GPU 合成与显式软件回退（E382）

- Status: accepted
- Owner: maintainer
- Date: 2026-12-24
- Supersedes: none
- Amends: E376 启动/主页动效的渲染基线（不改动效时长与视觉）

## Context

v2.5.2 用户反馈安装版欢迎/启动幕布与主页→工作区进入动画卡顿。隔离 dev 的受控 A/B（同一合成 fixture、同一窗口、只切换强制软件渲染开关）确认：

- Windows 上 `electron/main.js` 无条件调用 `app.disableHardwareAcceleration()`，GPU 进程实际走 `--use-angle=d3d11-warp-webgl`（WARP 软件光栅），renderer 带 `--disable-gpu-compositing`；机器有可用 AMD Radeon Graphics，显示器为 1920×1080@100Hz。
- 启动幕布揭开段：HW off 19–21fps、14–17/17–19 帧 >33ms；HW on 59.9fps、0/51 帧 >33ms（重复 3 次）。
- 主页→工作区（3 行）：HW off 25–37fps；HW on 93–100fps。300 行整段：32.9fps → 85.5fps。
- HW-on 下只剩启动首屏 3–5 帧 33–80ms 与 300 行进入起点 2×60ms 的残余 hitch；CSS 简化在 HW-on 收益很小，在 HW-off 下必须删掉 mask/毛玻璃/入场动画才有效。

用户明确决定：

1. **不弹窗，也不增加设置页/状态提示等替代 UI**；
2. 不追求 120fps（当前显示器 100Hz 上限；后续另议）；
3. 采用 **B**：默认跟随 Electron/Chromium，GPU 可用就用；**如果用户显式关了，就绝不改用户设置**。

事实澄清：当前应用没有“硬件加速”用户设置；[`index.html`](../../electron/workspace/index.html) 现有的“性能模式（关模糊/背景）”只切 CSS 毛玻璃，与 GPU 合成无关。当前关闭状态是代码写死的，不是用户选择。

## Decision

1. Windows 不再调用 `app.disableHardwareAcceleration()`；保留既有 `disable-features`（`NetworkServiceSandbox,CalculateNativeWinOcclusion`）不变。默认交由 Electron/Chromium 判断：GPU 可用则硬件加速；OS 策略、GPU 黑名单、远程会话与 GPU 进程崩溃回退由 Chromium 负责。Serapi 不写 Windows/显卡/注册表设置。
2. 只有**显式关闭**才强制软件渲染，且只认两条入口：
   - 环境变量 `SERAPI_DISABLE_HW_ACCEL=1`（也接受 `true`/`yes`/`on`，大小写不敏感）；
   - Chromium 标准 `--disable-gpu` 启动参数。
   判定集中在无依赖纯函数 `electron/gpu-policy.js` 的 `shouldDisableHardwareAcceleration(env, argv)`；main 在 ready 前仅在它为真时调用 `app.disableHardwareAcceleration()`。
3. **不加用户 UI**：不弹窗、不加设置项、不加主页/设置状态提示、不做 FPS 采样、不自动切换或迁移任何显式选择；不因低帧率引导用户开 GPU（低帧率也可能来自启动重活/遮挡/远程会话，且会打断编辑心流）。
4. 不改 E376 的时长、`mask-image`、毛玻璃与入场动画；`prefers-reduced-motion` / `perf-lite` 既有降级保持原样。本轮不把 120fps 作为目标，验收看动画窗口长帧/满刷新节奏。
5. 若未来新增应用内 GPU 设置（本 ADR 不新增），显式关闭必须跨升级持久且优先级最高；本轮不预埋任何 UI。

## Alternatives considered

- **A 保持软件渲染为默认，仅提供 opt-in**：最保守，但默认体验不改善，且需要设置 UI；用户选择 B。
- **C 默认跟随 + 一次性非模态提示**：用户明确拒绝弹窗与替代提示。
- **CSS 简化（去 mask / 毛玻璃 / 缩短动画）**：HW-on 下收益很小；HW-off 下必须牺牲视觉才有效，用户要的是保留动效的流畅；保留为既有手动降级，不替代 GPU 路径。

## Consequences

- 默认启用 GPU 合成后，E376 启动幕布/主页→工作区动画应恢复满刷新节奏；显式关闭或 GPU 不可用时仍走软件 WARP 路径。
- 风险：部分显卡/驱动、RDP/虚拟机、多屏/高 DPI/录屏、Engine BrowserView 叠加可能出现渲染异常或崩溃；Chromium 的 GPU 黑名单/崩溃回退是最后防线，需安装版真机矩阵验证。真机验证前只能写“已实现，待安装版真机验证”。
- 启动首屏 33–80ms、300 行进入 2×60ms 的剩余 hitch 不在本 ADR 范围，单独跟进。
- 当前 100Hz 显示器下最高可验证 100fps（幕布阶段为 60Hz 节奏）；不宣称 120fps。
- 回滚：恢复 main.js 的无条件 `disableHardwareAcceleration()`，或运行时设置 `SERAPI_DISABLE_HW_ACCEL=1` / `--disable-gpu`；无数据、协议或设置迁移。

## Data flow

无新增网络目的地、遥测、持久化或日志字段；只读取本机环境变量与进程启动参数。不读取/记录文档正文、URL、GUID、账号；不修改 OS/驱动/注册表设置。无数据离开本机。

## Guards

- `tests/test_gpu_compositing.js`：纯策略（默认不关、env/CLI 显式关闭、不误伤 `--disable-gpu-compositing`）、main.js 无 win32 无条件关闭且唯一调用位于显式 guard 内、打包清单包含 `gpu-policy.js`、ADR/账本记录。
- `electron/tests/packaging-contract.js`：main 所需的本地模块必须进入打包 `files`（覆盖新模块）。
- 既有启动动效守卫 `tests/test_startup_motion.py`、`tests/test_motion_spec.py`、`tests/test_home_view.js` 保持通过。
- `docs/SMOKE.md` E382 + `docs/SMOKE_RESULTS.md` 的 dev 证据；安装版真机矩阵待复测。
