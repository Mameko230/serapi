# 未发版变更

> 基线：`v2.5.1`
> 最后更新：2026-12-24
> 维护规则：**每个合入 `main` 的功能或修复，作者在同一个 PR 里加一条**。`CHANGELOG.md` 和 `docs/RELEASE_$ver.md` 只在发版时由 release manager 从本文件整理，不在这里写发布历史。

## 待发版摘要

- **E379 单字中文术语高亮**：TB 命中里的单字汉字术语（常见汉字、扩展 A、兼容汉字及增补平面汉字）现在会进入 CSS Custom Highlight；单 ASCII 字母/数字/标点/空白及其他单字符仍排除，双字及以上术语、去重、最长优先与每侧 80 条上限不变。
- **E376 启动幕布 + 短动效**：首帧纸幕（paper / mist）/ 墨玉（graphite）启动幕布，按缓存主题同步选色；`bootWorkspace()` 就绪即退（最短 650ms / 最长 2800ms / 820ms 蒙版揭开）；主页 → 工作区 280ms 退出 + 360ms 进场；右栏参考/QA 指示条 160ms `translateX + scaleX` 滑动 + 面板 6px 淡入。仅动画 `opacity / transform`（启动幕布 `mask-image` 为唯一例外）；reduced-motion / perf-lite 仅淡出或即时。

## 条目

| 状态 | 类型 | 标题 | PR / commit | 作者 | 真机/冒烟 |
|---|---|---|---|---|---|
| 待发版 | 修复 | E379 单字中文术语高亮（TB 命中仅一个汉字时也高亮；单字母等仍排除） | #319（`fix/single-char-term-highlight`） | term-fixer | 离线单测 + fake DOM apply 通过；真实应用/安装版待真机 |
| 待发版 | 功能 / 体验 | E376 启动幕布（纸幕 / 墨玉）+ 主页→工作区转场 + 右栏参考/QA 页签短动效 | #318（`feat/startup-and-motion`） | lead | dev 运行时已验证启动幕布/主题/指示条；主页→工作区由单测覆盖；安装版待 |
| — | — | （2.5.1 条目已折入 CHANGELOG.md 与 docs/RELEASE_2.5.1.md，含 #254–#314 / E326–E374） | — | — | — |

## 详细记录

<!-- 发版时将此处内容整理到 CHANGELOG.md 与 docs/RELEASE_$ver.md，并清空待发版条目。-->

### E379 单字中文术语高亮（2026-12-24，待发版）

- **根因**：`electron/workspace/term-highlight.js` 的 `termsForSide()` 只收 `term.length >= 2` 的 TB 术语，单字汉字在构造 CSS Custom Highlight range 之前就被丢弃。核查 `bridge/hits.js` / `bridge/hits_api.js`、`electron/sidecar.py` 的 TB 命中归一化，以及 `termsForSide`/`terms`/`apply` 全链路：没有其他术语长度门槛，这是唯一闸门。
- **修复**：新增 `isHighlightableTerm()`：按 `Array.from(term)` 的 Unicode 码点计数，`>= 2` 保持不变；恰好 1 个码点时仅放行 `\p{Script=Han}`（常见汉字、扩展 A、兼容汉字、增补平面/astral 汉字均覆盖）。单 ASCII 字母/数字/标点/空白及其他单字符（假名、谚文、emoji 等）仍排除。`termsForSide` 与派生的 `terms()` 共用该规则；去重、最长优先排序、每侧 80 条上限和 ranges/overlaps 逻辑未改。
- **数据流向**：仅在本地渲染进程内对已有 TB 命中文本做字符判定与高亮，不新增读取、网络、IPC、存储、日志或遥测。
- **守卫**：`tests/test_term_highlight.js`（纯 `termsForSide`/`terms`：单字常见/扩展 A/兼容/增补平面汉字通过，单字母/数字/标点/空白/假名/谚文/emoji 排除，重复去重、最长优先、80 条上限；另以 fake DOM 断言单字汉字生成 CSS Custom Highlight range、同文本单字母不生成）、`tests/test_term_highlight_cross_node.js`、`tests/test_term_overlap_index.js`、SMOKE E379。
- **最小验证**：修复前 `node tests/test_term_highlight.js` 失败（`termsForSide('src')` 实际 `[]`，期望 `['猫','㐀','\uF900']`）；修复后同一命令通过。
- **全量门禁**：`python scripts/check_arch.py`、`python tests/run_all.py --full`、`cd electron && npm test` 见 PR 最终结果。
- **待真机**：真实 memoQ 页面/安装版确认单字中文 TB 术语出现高亮、单 Latin 字母不出现（`docs/SMOKE.md` E379）；当前仅离线单测 + fake DOM。
- **回滚**：还原 `term-highlight.js` 的 `isHighlightableTerm()` 为原 `term.length >= 2` 判断，并回退测试与账本即可；无数据/存储/协议迁移。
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
