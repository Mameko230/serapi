# ADR-0026: Workspace chrome layout 模块边界（retro-ADR）

- Status: accepted
- Owner: workspace-chrome
- Date: 2026-12-23
- Supersedes: none
- Amends: none

## Context

PR #307 把顶栏密度、右栏参考/QA tab、三栏可拖拽宽度与布局持久化从 `app.js` / 全局样式里拆出，新增 `electron/workspace/chrome-layout.js` 与 `chrome-layout.css`。该文件在 `module-graph.json` 与 `index.html` 登记并接入 `tests/test_chrome_layout.js`，但当时未补模块边界 ADR。按 `docs/MODULE_GOVERNANCE.md` 第 9 节，新增模块边界应记录决定；本 ADR 为审计后补齐的 retro-ADR，固定 #307 已落地的边界。

## Decision

### 1. 唯一 owner：workspace-chrome

- `chrome-layout.js` 拥有 workspace chrome 的**交互与本地布局偏好**：右栏 `reference`/`qa` tab 切换与键盘切换、三栏拖拽/键盘/双击复位、窗口缩小时的宽度 clamp、`serapi:paneWidths:v1` 的读取与保存。
- `chrome-layout.css` 拥有该区域样式；布局尺寸 token 仍遵循 `styles.css` 的现有 token/规则。
- 不拥有 canonical Segment / Tag / store、正文、写回/确认/状态、词典或更新状态。右栏 QA 的内容/计数来源仍由 QA owner 提供，本模块只读 `#qaCount` 等 DOM 投影并同步 tab 可见性。

### 2. 显式公开面

- 加载时自初始化；公开 `window.SerapiChromeLayout = { tabs, resizers }`。
- `tabs` 只提供只读交互与 `select` 供测试/其他 chrome 触发；`resizers` 只提供 `get()`（当前左右宽）与 `reset()`（恢复默认）。
- 布局偏好只写 `localStorage["serapi:paneWidths:v1"]`，不写 profile/config、不读取项目正文、不发网络请求、不新增遥测。
- `module-graph.json` 的 `chrome-layout.js` 无前置依赖（`[]`）；模块只消费浏览器 DOM 与 localStorage，不读取 `app.js` 内部状态。

### 3. 初始化与回滚

- `index.html` 在既有 chrome 脚本组加载 `chrome-layout.js`；DOMContentLoaded（或就绪后）初始化；加载顺序由 module graph 守卫。
- 回滚：删除 `chrome-layout.js/.css` 与其 `module-graph`/`index.html`/`workspace-contract` 接线，把交互恢复到 `app.js` + `styles.css`；无需数据迁移（只是可选布局偏好 key）。
- 该边界不改变 P0 写回/确认/状态语义；不做第二套 store 或事件总线。

## Consequences

- Chrome 布局逻辑从 `app.js` 组合根与全局脚本分离，可由 `tests/test_chrome_layout.js` 独立验证拖拽/键盘/持久化/约束；不会把布局偏好混入 P0 页面状态。
- 右栏 QA 状态仍需消费既有 DOM 投影；若未来 QA owner 改为正式 API，应通过 deps 显式传入，不能在本模块自行读取内部变量。
- `module-owners.json` 只强制登记高风险模块；本模块 p0=false，不要求进入高风险表，但三登记（module graph / index / FEATURE_GUARD 的 Workspace chrome 行）与测试/设计文档保持同步。

## Guards

- `tests/test_chrome_layout.js`：tab 键鼠切换、resize clamp、键盘 16px、双击复位、localStorage 持久化与恢复。
- `electron/tests/workspace-contract.js`：顶栏无品牌、低频动作、右栏 tab、拖拽/阅读模式结构与模块接线。
- `docs/FEATURE_GUARD_INDEX.md` 的 Workspace chrome 行；`docs/design/WORKSPACE_CHROME.md`；`docs/UNRELEASED.md` 的 Workspace UI 密度条目。
- 本 ADR 由 #314 发布前合规审计补齐（2026-12-23）；#307 的验收仍以当时 `test_chrome_layout` + dev 1100/1440/1920 视觉记录为准。
