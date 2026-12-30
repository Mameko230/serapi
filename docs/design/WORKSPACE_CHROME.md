# Workspace 布局与信息层级

> 适用范围：Electron workspace 顶栏、三栏工作区、右侧参考/QA 页签、TM 差异与阅读模式。
> 视觉基线仍是 `UI_TAG_SPEC.md` 的玻璃、背景图与青绿强调色；本规范只约束布局、信息层级和交互。

## 1. 顶栏（48px）

- 从“更多 → 账户/服务器”打开连接页时始终保留“返回工作区”（仅首页时为“返回首页”）；Esc 返回工作区并收起引擎页，Ctrl+Shift+W 在连接页同样返回，不再只切换引擎。

- 不显示品牌字标或品牌图标；完整品牌只出现在启动/主页/About。
- 从左到右：当前任务上下文（项目、文档、语言）→ 搜索/命令 → 高频动作。
- Ctrl+K 搜索栏以**窗口中心**为准严格居中：三列网格 `minmax(0,1fr) / minmax(0,420px) / minmax(0,1fr)`，项目上下文与动作区各占等宽侧列，搜索宽度 420px 不随左右内容变化；≤1360 隐藏项目上下文时仍保持居中。
- 常驻动作只保留：切换文档、memoQ 引擎页、更多、memoQ 连接状态。
- 低频入口收进“更多”：个人资产/词典、账户/服务器、主题与背景、Tag 规则、设置、快捷键、查找替换、检查更新。
- 窄窗口上下文文字可截断，搜索框弹性收缩，但主要动作不换行、不隐藏。

## 2. 底部状态栏

- 工作区不再保留全局 statusbar（原 32px + gap 8px）。
- `statusNote` 移到编辑区 footer，不新增行高；它是动作反馈和 aria-live 区域。
- 当前段/进度/草稿状态由左栏列表、编辑区标题、编辑区 footer 的 autosave 承担。
- build/version 等诊断信息不常驻；设置页/About 保留入口。

## 3. 三栏可拖拽宽度

- 两个 gutter 手柄：左/中之间、中/右之间；中栏自动填满剩余宽度。
- 默认宽度保持：大屏约 `306 / 1fr / 424`；≤1360 宽默认 `280 / 1fr / 390`；≤1140 宽默认 `250 / 1fr / 340`。
- 约束：左 `220–420px`，右 `330–700px`，中栏至少 `440px`。
- 窗口缩小只临时 clamp 实际显示宽度，不覆盖用户保存的偏好；恢复窗口后回到偏好宽度。
- 双击手柄恢复该侧默认宽度；手柄可聚焦，左右方向键每次调整 16px；带 separator ARIA 与可见焦点。
- 偏好存 `serapi:paneWidths:v1`（全局，不按文档分开）。

## 4. 右栏：参考（默认）与 QA

- 顶部两个 tab：`参考`（默认）、`QA`。`参考` 包含记忆与术语、语境、词典；`QA` 只包含质量检查。
- 不自动切到 QA。QA 徽标数字**等于该页签实际展示的全部问题数**：有错误用实心红、只有提醒用实心琥珀；无问题显示低调 0 + 绿点。
- 页签支持点击和左右方向键切换；`aria-selected` 与 panel 的 `hidden` 同步。
- 右栏词典卡片“查看全部”打开完整词典弹层：按来源分组展示全部命中词条；来源只以完整名称 + 许可标识（不用编号/专属颜色），主词条与释义用字体、位置与中性色阶区分；长释义逐条展开收起；加载/空/错三态；材质跟随主题 token 与背景/面板透明度设置（`--panel-alpha`、blur、`bg-edge-only`/`perf-lite` 降级）。详见 E372 / `docs/SMOKE.md`。
- QA 只用一套严重度：`错误`（数字、Tag 等确定性不一致）/`提醒`（术语未采用、全半角、行长）。术语未采用归提醒，不再按 confidence 分层或出现“待确认”折叠桶。
- QA 按规则卡片分组：组头 = 图标 + 规则名 + 数量 + 组级“忽略此规则”；子行只显示行号 + 原因，单条也保持同结构。组级忽略仍按 ruleKey 忽略本段当前正文。
- QA 汇总、页签徽标和列表来自同一份 `qaIssues + quoteIssues` 扁平数组；引号提醒也计入总数但不提供规则忽略。

## 5. TM 详情：列表 / 阅读模式

- 列表模式选中详情默认最大高度为 `clamp(260px, 38vh, 420px)`；常见 1–2 行条目及差异摘要应可直接看完，不再为少量内容强制内部滚动；阅读态仍占满。

- 默认是列表模式：命中列表 + 紧凑选中详情；阅读模式不跨会话保存。
- `展开详情` 进入阅读模式：隐藏命中列表，详情占满参考页正文高度并可内部滚动；`收起详情` 返回列表。
- 切换段或选择另一个命中会回到列表模式；保留选中命中，不切页签、不跳段。
- 旧 `serapi:hitDetailExpanded` 持久化状态废弃，不再读取/写入。

## 6. 当前原文干净 + TM 行统一差异

- `当前原文` 始终保持干净真实文本，不染色、不加缺/多标记。
- `TM 原文文本` 统一承载两种差异：TM 多出（当前原文没有）用**轻青绿 tint 实心底**；当前原文有而 TM 缺少用**红色虚线轮廓**。行内不插入“＋多 / −缺”等文字徽标，不另加顶部图例；shape + 颜色自解释，辅助语义只进 title/aria-label。
- 相同文本保持普通正文色；摘要 chip 保留 `TM 缺少 N 处` / `TM 多出 N 处`（按变化片段计数）；完全相同/100% 显示“完全一致”且不标色，也不显示“只看差异”。
- `只看差异` 默认关；手动开启后不再显示全文行，而是切换为**差异明细列表**：按 `TM 缺少（当前原文有，TM 没有）` / `TM 多出（TM 有，当前原文没有）` 分组，每个变化片段一条；短句也一定有可见变化。状态仅为当前详情阅读辅助，不跨重启/命中保留。
- 文本全部转义输出；长文只对当前选中命中计算 diff，不批量预计算整列。

## 7. 守卫

- `tests/test_chrome_layout.js`：右栏 tab 键鼠切换、拖拽/键盘/双击复位、约束/持久化。
- `tests/test_hits_view.js`、`tests/test_hits_detail.js`：干净当前原文、TM 统一差异、摘要、差异明细、无文字徽标、阅读模式默认与作用域。
- `tests/test_qa_view.js`：统一问题清单、无 confidence 分层、规则卡片、计数同源、组级忽略与引号提醒。
- `electron/tests/workspace-contract.js`：顶栏无品牌、低频动作、底部栏移除、页签默认参考、拖拽结构、阅读模式样式。
- `tests/test_architecture_limits.py`：模块接线与预算。

## 8. 实现位置

- `electron/workspace/chrome-layout.js` / `chrome-layout.css`：workspace chrome（tabs、列宽、拖拽与布局偏好持久化；模块边界见 ADR-0026）。
- `electron/workspace/hits-view.js`：diff 计算与 HTML；`hits-detail.js`：阅读模式与差异切换。
- `electron/workspace/qa-view.js`、`qa-intelligence.js`：统一 QA 分组/计数/忽略与 severity。
- `electron/workspace/index.html`：顶栏/三栏/右栏/底部布局结构。

## 9. 文字对比度

- 三档：标准 / 柔和 / 高对比（配置值 `standard / strong / high`；旧 `strong` 兼容为柔和）。
- 浅色“柔和”只把原文专用 `--source-ink` 提到标准译文的 `--ink`；译文、标题、图标、右栏不变；不把 `--ink` 推到近黑。高对比档保持原强度作为无障碍上限；深色模式保持原逻辑。
- 守卫：`tests/test_ui_contrast_search.py`、`electron/tests/workspace-contract.js`。

## 10. 启动幕布与短动效（E376）

- **启动幕布**：`#startupSplash` 是 `.app` 之前的真实首帧节点，不是 boot 完成后才插入的空壳；浅色系（paper/mist）用**纸幕**，深色系（graphite）用**墨玉**。`ui-config.js` 在应用主题时把 `light|dark` 写入 `localStorage["serapi:startup-tone"]`，`boot-glue.js` 在 `bootWorkspace()` 同步读取，所以不需要为读主题多等侧车/配置；首次无缓存默认纸幕，配置到达后随 `ui-config` 切换。最短显示 `650ms`、最长 `2800ms`，就绪即退；退出为 `820ms` 径向蒙版揭开 + 淡出。`prefers-reduced-motion` 与 `perf-lite` 只淡出（`200ms`，最短 `120ms` / 最长 `500ms`）。启动时真实落地页始终是 `#homeScreen`（无文档时的主页），不是 `#welcome` 连接卡片。
- **主页 → 工作区**：`applySnapshot()` 传入 `enterWorkspaceView({ animate: true })` 时，`#homeScreen` 上浮 `-8px` 淡出 `280ms`，随后隐藏 home 并加 `body.view-entering-workspace`，工作区 `360ms` 上移 `6px` 淡入，`420ms` 后清理；boot、测试、reduced-motion、`startup-booting` 均走原即时切换。只动 `opacity + transform`，不重排布局。
- **右栏参考 / QA 页签**：`.rail-tabs` 内的独立 `.rail-tab-indicator` 是唯一指示条；active `::after` 保持透明占位。指示条固定 `width: 1px`，只通过 `transform: translateX(offsetLeft) scaleX(offsetWidth)` 在 `160ms` 内滑动与伸展（不动画 `width`）。进入面板用 `rail-pane-in 160ms` 从 `translateY(6px)` + `opacity: 0` 淡入；离场继续立即 `hidden`，保证无重复/过期面板。窗口尺寸变化与 `ResizeObserver` 会重新对齐；主页模式隐藏 rail 时指示条可为 0，进入工作区后自动恢复。
- 动效 token、禁止项和降级规则以 [MOTION.md](MOTION.md) 为准；`mask-image` 仅用于启动幕布固定覆盖层。
- 守卫：`tests/test_startup_motion.py`、`tests/test_home_view.js`、`tests/test_chrome_layout.js`、`tests/test_ui_config.js`；SMOKE E376。

## 11. 段列表状态筛选栏（E475）

- 状态筛选保持单行，不换行、不压缩标签；内容超出左栏宽度时使用固定 6px 的横向滚动条，轨道透明、滑块用 `--muted` 语义 token，hover 提亮；不显示旧式箭头按钮。筛选按钮和滚动容器均不参与纵向压缩。
- 筛选栏底部保留 6px padding 与 4px margin，与下方文本搜索栏形成独立间距；滚动条不挤压标签、不改变分类顺序。
- 筛选按钮保留原生 button、`aria-pressed` 与可见 `:focus-visible` 青绿内描边；横向裁切不得移除键盘焦点指示。
- 滚动条、间距与焦点环由 `tests/test_full_document_ops.py` 的 CSS 契约守住，视觉/几何由 dev 合成文档目检；`docs/SMOKE.md` E475。
