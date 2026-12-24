# Serapi 动效规范（MOTION）

> 状态：本地未发布，代码与规范同步验证中。
> 目标不是“加动画”，而是让状态变化可理解、可预期，并且在高频工作中不打扰用户。

## 1. 三条原则

1. **动效解释状态，不装饰界面**：没有状态变化，就没有动画。
2. **不同功能区不共用同一个时长**：反馈、表面变化、大空间变化使用不同档位。
3. **能不动就不动**：高频操作、长列表、输入、布局变化默认 `0ms`。

参考：UI/UX Pro Max 的 Animation / Reduced Motion / Motion Sensitivity 规则。
动画优先使用 `opacity`、`transform`、颜色和边框；不允许用动画改变会影响布局的属性。

---

## 2. 时长与缓动 token

`electron/workspace/styles.css` 的 `:root` 是唯一来源：

| Token | 值 | 用途 |
|---|---:|---|
| `--motion-instant` | `0ms` | 选段、输入、滚动、布局变化、结果替换 |
| `--motion-fast` | `120ms` | hover、focus、按钮反馈、状态徽标、tooltip |
| `--motion-base` | `160ms` | 小型状态变化、菜单打开 |
| `--motion-surface` | `230ms` | popover、详情/表面变化 |
| `--motion-overlay` | `320ms` | 设置层、确认框、大浮层 |
| `--motion-tour` | `380ms` | 首次引导 |
| `--ease-out` | `cubic-bezier(.2, .7, .3, 1)` | 默认进入/反馈 |
| `--ease-in` | `cubic-bezier(.4, 0, 1, 1)` | 退出 |
| `--ease-in-out` | `cubic-bezier(.4, 0, .2, 1)` | 可逆空间变化 |

规则：

- 默认使用 `--ease-out`；
- 退出比进入快约 20–30%；
- 不使用 spring / bounce；
- 只动画 `opacity`、`transform`、`color`、`background-color`、`border-color`；
- **禁止**动画 `width`、`height`、`max-height`、`margin`、`top`、`left` 等布局属性。
- **唯一例外（E376）**：启动幕布退出时在固定覆盖层上动画 `mask-image`（径向渐变，经 inline `--startup-hole` 推进）并叠加 `opacity`；它不改变任何布局、不参与日常交互，其他场景不得使用 `mask-image` 过渡。

---

## 3. 按功能区的动效表

| 功能区 | 触发/动作 | 时长 | 缓动 | 设计目的 | 禁止 |
|---|---|---|---|---|---|
| 左栏 · 段行 hover | 指针进入/离开 | `--motion-fast` | ease-out | 指出当前指向，不抢焦点 | 行高、位移、缩放 |
| 左栏 · 选段/当前行 | 点击、键盘、跳行 | `--motion-instant` | none | 立即确认操作对象 | 滑动高亮、整行渐变 |
| 左栏 · 状态徽标 | 确认/拒绝/编辑刷新 | `--motion-fast` | ease-out | 可感知但不过度闪动 | 整行重播动画 |
| 左栏 · 状态分类切换 | 五分类点击 | `--motion-instant` 结果替换 | none | 结果必须立即对应新条件 | 旧结果交叉淡化 |
| 左栏 · 虚拟滚动 | 滚动、块加载、skeleton | `--motion-instant` 行挂载 | none | 保证滚动稳定，避免测量抖动 | 行淡入、行高动画、滚动动画 |
| 编辑器 · 切段/聚焦 | 选段、Ctrl+Enter | `--motion-instant` 正文；`--motion-fast` focus | ease-out | 文本先到位，反馈随后 | 正文交叉淡化、编辑器高度动画 |
| 编辑器 · 选区/高亮 | 鼠标/键盘选择、QA/Tag 高亮 | `--motion-instant` | none | 选区必须跟手 | 选区背景过渡、光标位移动画 |
| 编辑器 · 动作按钮 | hover/按下/聚焦 | `--motion-fast` | ease-out | 图标按钮需要可点击反馈 | 弹跳、超过 1.02 缩放 |
| 编辑器 · tooltip | 悬停延迟后出现 | `--motion-fast` | ease-out | 延迟出现，扫过时不乱弹 | 跟随鼠标复杂运动 |
| 编辑器 · 主题切换 | 纸白/雾青/石墨 | `--motion-base` 仅颜色 | ease-out | 平滑换色，不整页闪烁 | 同帧改布局/字号/透明度曲线 |
| 编辑器 · 行样式/密度 | 斑马行、当前行、密度 | `--motion-instant` | none | 立即重排，滚动位置优先 | 高度过渡、骨架重播 |
| 过滤栏 · 弹层 | 打开/关闭叠加筛选 | `--motion-surface` 入 / `--motion-fast` 出 | ease-out | 说明浮层从筛选处出现 | 推动列表布局、弹性 |
| 过滤栏 · 输入/条件 | 输入关键词、增删条件 | `--motion-instant` | none | 输入必须跟手，结果由 debounce 控制 | 逐字动画、输入时过渡 |
| 右栏 · 命中选中 | 点击 TM/TB 命中 | `--motion-fast` | ease-out | 明确当前命中 | 整列 stagger、重复淡入 |
| 右栏 · 详情展开 | 展开/收起 | `--motion-instant` 布局 + `--motion-fast` opacity | ease-out | 内容先到位，避免高度抖动 | `height/max-height` 动画 |
| 右栏 · 异步详情回填 | TB 详情、术语库名称返回 | `--motion-instant` | none | 防止异步刷新造成阅读位置丢失 | 淡入掩盖 re-render |
| 弹层 · 设置 | 打开/关闭 | `--motion-instant` | none | 全屏 backdrop-filter 很重，动画收益低于卡顿成本 | 不做入场动画；其他浮层可轻微入场 |
| 弹层 · 术语/确认 | 打开/关闭 | `--motion-overlay` 入 / `--motion-base` 出 | ease-out / ease-in | 建立浮层空间关系 | 超过 8px 位移、弹跳 |
| Toast/状态提示 | 保存、确认、失败 | `--motion-fast` 入 / `--motion-base` 出 | ease-out | 可见但不打断 | 横向滑入、长时间停留 |
| 引导 tour | 下一步、高亮目标 | `--motion-tour` | ease-in-out | 理解功能在页面中的位置 | 自动连续播放、遮挡正文 |
| 加载态 | skeleton、过滤 spinner | `1.2s` / `0.8s` 循环 | linear | 解释等待，不伪装完成 | 推动布局；减少动效下循环 |
| 设置项/分段控件 | 标准/舒适、主题选择 | `--motion-fast` | ease-out | 确认选择已生效 | 滑块位移导致面板抖动 |
| 更新进度 | 下载进度 | `--motion-fast` transform | ease-out | 进度变化可读 | 宽度动画、频繁重排 |
| 背景/玻璃层 | 背景/透明度变化 | `--motion-base` opacity | ease-out | 氛围变化柔和 | blur 过渡、性能模式运行 |
| 启动幕布 · 纸幕 / 墨玉 | 首帧显示 → 工作区就绪 | 最短 `650ms`、最长 `2800ms`；退出 `820ms`（蒙版揭开 + 淡出） | ease-out（蒙版）/ linear（淡出） | 首帧即品牌纸感，就绪立即让位 | 额外 IPC 等待、空壳首帧、布局属性、第二套深色加载流程 |
| 启动幕布 · 降级 | reduced-motion / perf-lite | 最短 `120ms`、最长 `500ms`；退出 `200ms` 仅淡出 | linear | 不做蒙版/缩放循环 | 无限循环、蒙版 |
| 主页 → 工作区 | 打开文档的快照交接 | home `280ms` 退出；workspace `360ms` 进入（`420ms` 清理类） | ease-out | 交代入口让位，避免两页同时铺开 | 同帧硬切返回、缩放布局、双页并排 |
| 右栏 · 参考/QA 页签 | 点击、方向键、尺寸变化 | 指示条 `160ms`；面板 `160ms` 6px 淡入 | ease-out | 当前页签位置可追踪 | `width` 过渡、离场延迟 hidden、重复面板 |

---

## 4. 禁止与降级

以下场景一律 `0ms` 或直接跳到最终状态：

- 长段列表滚动中；
- 过滤/搜索输入中；
- 虚拟行挂载、块加载、骨架替换；
- 段数、行高、密度、字号变化；
- 编辑器正文切换；
- 异步详情回填；
- `prefers-reduced-motion: reduce`；
- `body.perf-lite` 性能模式。

降级必须发生在 CSS 层，不能依赖 JS 记忆：

```text
prefers-reduced-motion / perf-lite
→ animation-duration: .001ms
→ animation-iteration-count: 1
→ transition-duration: .001ms
→ scroll-behavior: auto
→ 显式覆盖新入场动画为 none
```

`prefers-reduced-motion` 下不能保留无限 shimmer/spinner 循环。

---

## 5. 代码落地

- `:root` 定义所有 motion/easing token；
- 现有交互 transition 使用 fast 档；
- 段行/hit hover 只改背景色；
- 大浮层、设置、popover、tooltip、tour 使用轻量入场动画；
- **设置层例外：立即显示，不做入场动画**，避免整屏 backdrop-filter 重绘卡顿；
- 进度条改用 `transform: scaleX()`，不再动画 `width`；
- 右栏页签的独立指示条 `.rail-tab-indicator` 固定 `width: 1px`，只通过 `transform: translateX(offsetLeft) scaleX(offsetWidth)` 定位与伸展；active `::after` 保留透明占位，面板 `rail-pane-in` 只做 `opacity + translateY(6px)`，离场立即 `hidden`；
- 启动幕布（E376）：`index.html` 中 `#startupSplash` 位于 `.app` 之前，默认 `data-tone="light"`；`ui-config.js` 应用主题时写 `localStorage["serapi:startup-tone"]`（`graphite` → `dark`，其他 → `light`）并同步已挂载幕布；`boot-glue.js` 的 `beginStartupVeil()` 在 `bootWorkspace()` 第一行同步读取缓存色调，最短 `650ms`、最长 `2800ms`，`finishStartupVeil()` 在工作区/主页就绪后以 `820ms` rAF 推进 `--startup-hole`（`mask-image` 从中心打开）并淡出；reduced-motion 与 `body.perf-lite` 只做 `200ms` 淡出；
- 启动幕布出现时 `body.startup-booting` 让真实 `#homeScreen` 处于轻微 `scale(1.012)` / `opacity: .42`，幕布退场时通过 `.home-screen` 的 `opacity/transform` 过渡回到原位；不设 `filter` 动画；
- 主页 → 工作区（E376）：`home-view.js` 的 `enterWorkspaceView({ animate: true })` 给 `#homeScreen` 加 `.is-leaving`（上浮 `-8px` 淡出），`280ms` 后隐藏 home 并加 `body.view-entering-workspace`，由 `workspace-settle 360ms` 上移 `6px` 淡入，`420ms` 后移除类；只有 `app.js` 的 `applySnapshot` 传入 `animate: true`，boot / 测试 / reduced-motion / `startup-booting` 走原即时路径；
- 渲染后端（E382 / ADR-0029）：Windows 默认跟随 Electron/Chromium GPU 合成（不再强制软件渲染）；显式 `SERAPI_DISABLE_HW_ACCEL=1`/`--disable-gpu` 仍走软件 WARP 与既有 `reduced-motion`/`perf-lite` 降级。本轮不改任何动效时长、`mask-image` 例外或视觉参数；验收以动画窗口长帧/满刷新节奏为准（100Hz 屏不宣称 120fps）。
- 不允许新增未登记的 duration 字面量；新增动效前先查本文件。

对应 keyframes：

```text
motion-overlay-in
motion-card-in
motion-popover-in
motion-tooltip-in
startup-mark-in
startup-rise
startup-sweep
startup-breathe
workspace-settle
rail-pane-in
```

---

## 6. 验证

- 离线守卫：`tests/test_motion_spec.py`、`tests/test_startup_motion.py`；
- 行为单测：`tests/test_home_view.js`（280/420 交接与降级）、`tests/test_chrome_layout.js`（指示条 `translateX + scaleX`）、`tests/test_ui_config.js`（启动色调缓存）；
- 真机：`docs/SMOKE.md` E146、E376；
- 观察项：
  1. 切段、选段、过滤结果无延迟动画；
  2. 弹层/设置出现有轻微空间感，不推动布局；
  3. 长列表滚动没有行淡入或行高动画；
  4. 减少动效/性能模式下没有 shimmer、spinner 循环或入场动画；
  5. 主题切换只换色，不改变布局。
  6. 启动：浅色纸幕 / 石墨墨玉、首帧无空壳、就绪即退（最短 650ms、最长 2800ms、820ms 揭开）；主页→工作区 280/360ms 不重排；右栏指示条不拉伸布局，`home-mode` 进入工作区后仍对齐当前页签。

未做真机验证前只能写“已实现，待真机验证”。
