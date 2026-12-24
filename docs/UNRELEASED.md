# 未发版变更

> 基线：`v2.5.1`
> 最后更新：2026-12-24
> 维护规则：**每个合入 `main` 的功能或修复，作者在同一个 PR 里加一条**。`CHANGELOG.md` 和 `docs/RELEASE_$ver.md` 只在发版时由 release manager 从本文件整理，不在这里写发布历史。

## 待发版摘要

- **E376 启动幕布 + 短动效**：首帧纸幕（paper / mist）/ 墨玉（graphite）启动幕布，按缓存主题同步选色；`bootWorkspace()` 就绪即退（最短 650ms / 最长 2800ms / 820ms 蒙版揭开）；主页 → 工作区 280ms 退出 + 360ms 进场；右栏参考/QA 指示条 160ms `translateX + scaleX` 滑动 + 面板 6px 淡入。仅动画 `opacity / transform`（启动幕布 `mask-image` 为唯一例外）；reduced-motion / perf-lite 仅淡出或即时。

## 条目

| 状态 | 类型 | 标题 | PR / commit | 作者 | 真机/冒烟 |
|---|---|---|---|---|---|
| 待发版 | 功能 / 体验 | E376 启动幕布（纸幕 / 墨玉）+ 主页→工作区转场 + 右栏参考/QA 页签短动效 | #318（`feat/startup-and-motion`） | lead | dev 运行时已验证启动幕布/主题/指示条；主页→工作区由单测覆盖；安装版待 |
| — | — | （2.5.1 条目已折入 CHANGELOG.md 与 docs/RELEASE_2.5.1.md，含 #254–#314 / E326–E374） | — | — | — |

## 详细记录

<!-- 发版时将此处内容整理到 CHANGELOG.md 与 docs/RELEASE_$ver.md，并清空待发版条目。-->

### E376 启动幕布与短动效（2026-12-24，待发版）

- **启动幕布**：`index.html` 在 `.app` 前新增真实首帧 `#startupSplash`（默认 `data-tone="light"`）：纸幕（paper / mist）与墨玉（graphite）两套；含 logo、`Serapi` 字标、“少切几次窗口，多翻一句”、细金线进度、`正在准备你的工作区`。`ui-config.js` 应用主题时写 `localStorage["serapi:startup-tone"]` 并同步幕布；`boot-glue.js` 的 `beginStartupVeil()` 在 `bootWorkspace()` 第一行同步读取缓存，不额外等主题/侧车。`finishStartupVeil()` 在 `initHome(config)`（无文档）或 `enterWorkspaceView()` + 渲染完成（有文档）后触发：最短 650ms、最长 2800ms、退出 820ms rAF 径向 `mask-image` 揭开 + 淡出；reduced-motion / `perf-lite` 为 200ms 淡出（最短 120ms / 最长 500ms）。
- **真实落地页**：幕布后是 `#homeScreen` 主页（“把翻译放回一个窗口里”），不是 `#welcome` 连接卡片；`body.startup-booting` 期间主页 `opacity .42` / `scale 1.012`，退场时按 `opacity/transform` 过渡回清晰状态，无 `filter` 动画。
- **主页 → 工作区**：`home-view.js` 新增 `enterWorkspaceView(options)` 动画分支：`applySnapshot()` 传 `{ animate: true }` 时，`#homeScreen.is-leaving` 上浮 `-8px` 淡出 280ms → 隐藏 home、移除 `home-mode/workspace-empty`、加 `body.view-entering-workspace` → `workspace-settle 360ms`（上移 6px + 淡入）→ 420ms 清类。boot/测试/reduced-motion/启动期间路径不变，立即切换。
- **右栏参考 / QA 页签**：`.rail-tabs` 内新增 `.rail-tab-indicator`，active `::after` 改透明；`chrome-layout.js` 按 `offsetLeft/offsetWidth` 写 `translateX + scaleX`（160ms，无 `width` 过渡），监听 resize / `ResizeObserver` 并在 `home-mode` 隐藏后恢复。进入面板 `rail-pane-in 160ms` 6px 淡入；离场仍立即 `hidden`。
- **文档**：`docs/design/MOTION.md`（表格、`mask-image` 唯一例外、降级、守卫、E376 观察项）、`docs/design/WORKSPACE_CHROME.md` §10、`docs/BUGS.md`、`docs/FEATURE_GUARD_INDEX.md`、`docs/SMOKE.md` E376、`docs/SMOKE_RESULTS.md`、`CONTEXT_STATE.md`、`docs/README.md`、`docs/FONT_AUDIT.md`。
- **数据流向**：仅新增 localStorage 键 `serapi:startup-tone`（值 `light|dark`，来自已选主题，不含正文/账号/URL/GUID）；不新增网络请求、IPC、磁盘文件或遥测；不读项目正文。
- **守卫**：新增 `tests/test_startup_motion.py`；扩展 `tests/test_home_view.js`（280/420 时序、reduced-motion、startup-booting、默认即时）、`tests/test_chrome_layout.js`（指示条 `translateX + scaleX`）、`tests/test_ui_config.js`（主题 → 缓存 / 幕布）；`tests/test_motion_spec.py` 保持通过。
- **验证**：`python tests/run_all.py --full`、`cd electron && npm test`、`python scripts/check_arch.py` 见 PR 最终结果；dev Electron（隔离默认配置）实测：纸幕 88–902ms 停留 → 953ms `is-leaving`（hole 1.5% → 112%）→ 1802ms `hidden`；缓存 dark / 配置 graphite 的 dev profile 首帧为墨玉；workspace 显示后指示条 `scaleX(27)`，点击 QA 后 `translateX(42px) scaleX(43)` 对齐页签。安装版真机待测（SMOKE E376）。
- **回滚**：还原 `index.html` 的 `#startupSplash` 与指示条节点、`styles.css` / `chrome-layout.css` 的相关段、`boot-glue.js` / `home-view.js` / `ui-config.js` / `chrome-layout.js` / `app.js` 的对应接线即可；不涉及存储迁移或写回协议，旧 profile 无兼容负担（多余 localStorage key 会被忽略）。
