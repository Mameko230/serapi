# Serapi 交接文件（2.3.2 主线）

> 给新工作区/新会话用。**不要**把真实 memoQ URL、项目/文档/术语库 GUID、用户名、原文/译文、抓包样例写进本文件、提交、Issue 或 fixture。
>
> 1.x/PyQt 历史交接、路线、限制和需求已归档到 [docs/archive/1.x-pyqt/](../1.x-pyqt/README.md)，不要从旧文档继续开发。

## 身份与状态

- 项目：**Serapi**，GitHub 仓库 `Mameko230/serapi`（public）
- 当前版本：`2.3.2`（prerelease），单一来源 `serapi_shared/version.py` 的 `APP_VERSION`
- 未发版变更账本：[docs/UNRELEASED.md](../../UNRELEASED.md)（贡献者必填；CHANGELOG 只收已发版）
- 最新 Release/tag：准备 `v2.3.2`（Windows Setup-only，prerelease）
- 当前 `main`：2.3.2 右栏可读性、跨节点术语高亮、TM/TB loading 稳定性（以 `git log -1` 为准）
- 技术栈：Electron 45 宿主 + 本地 workspace + memoQ Engine BrowserView + Python stdio sidecar
- PyQt6 / 1.x 源码：已归档到 `archive/1.x-pyqt` 分支和 `archive-1.x-pyqt-2026-12-01` tag；main 不再包含 `app/`。

## 2026-12-08 2.3.2 当前状态

- Release/tag：`v2.3.2`（Windows Setup-only，prerelease，不自动更新稳定版）。
- Setup：`Serapi-Setup-2.3.2.exe`；大小与 SHA256 以 Release body 的 `installer:` 行和 CI artifact 为准。
- 本版包含：TM/TB 详情三段 diff、详情字号设置、相似句宽布局、跨节点术语高亮、切段高亮/TM/TB 刷新稳定性、冷启动/切段 loading 超时。
- 验证：128/128 离线、11/11 contracts、check_arch PASS；P0 真机矩阵未全跑，只发 prerelease。

## 2026-12-08 2.3.1 状态

- Release/tag：`v2.3.1`（Windows Setup-only，latest）。
- Setup：`Serapi-Setup-2.3.1.exe`；大小与 SHA256 以 Release body 的 `installer:` 行和 CI artifact 为准。
- 本版包含：修复 2.3.0 安装版 `noteEngineNavigation` TDZ（连接 memoQ 后不打开工作区）；优化文档打开后自动进入工作区（in-flight 刷新 120ms 重试、home-mode 750ms 探测、document-opened 60ms 刷新）。
- 验证：119/119 离线、11/11 contracts、check_arch PASS；未重跑完整 N1–N24 真机冒烟。
- 本版 macOS 暂停，不包含 macOS 包。

## 2026-12-08 2.3.0 当前状态

- Release/tag：`v2.3.0`（Windows Setup-only，上一版）。
- Setup：`Serapi-Setup-2.3.0.exe`；大小与 SHA256 以 Release body 的 `installer:` 行和 CI artifact 为准。
- Release：<https://github.com/Mameko230/serapi/releases/tag/v2.3.0>。
- 本版包含：workspace/bridge 模块化收尾、模块治理/owner 表/模块契约守卫、app.js 7,996 行组合根预算、更新弹窗状态、bridge 未挂载行读取守卫、慢网确认 pending、Tag canonical/data-tag-id 写回验真、切换文档缓存/两阶段渲染、锁定行/Tag 剪贴板/IME 标点。
- 验证：118/118 离线、11/11 contracts、check_arch PASS；完整 N1–N24 真机冒烟未全部重跑，`docs/SMOKE_RESULTS.md` 中 E92/E94/E101/E102 仍为 PARTIAL，多个条目 SKIP。
- 本轮 macOS 暂停，不包含 macOS 包；open issues：#8/#16/#18/#22/#24 不随本版关闭。

## 2026-12-07 2.2.3 历史状态

- Release/tag：`v2.2.3`（Windows Setup-only，latest）。
- Setup：`Serapi-Setup-2.2.3.exe`，`130,793,413 bytes`，SHA256 `9FEB69D8319044D8DD59AFBA51C6FB0FEB31C94C16201720BDFB5EB6A69784F4`。
- Release：<https://github.com/Mameko230/serapi/releases/tag/v2.2.3>；body 保留机器可读 `installer:` 行。
- 本版包含：跨行选择 B、标点长尾覆盖/NBSP/粘贴刷新、全屏 overlay 同步、TM 详情 Tag、TM 插入 Tag 映射、bridge canonical Tag attributes、TM 右栏稳定刷新、QA Tag 行定位、F9 修复、TB/TM 插入隔离、精确检索移除。
- 真机待验：E189–E196；本 patch 未覆盖全部 N1–N29。

## 2026-12-04 2.2.2 当前状态

- Release/tag：`v2.2.2`（Windows Setup-only，latest）。
- Setup：`Serapi-Setup-2.2.2.exe`，`130,783,364 bytes`，SHA256 `1BEFF00529213B0218483701F9CD9F49BC43182362EEF849EBD5E17C3955C599`。
- Release：<https://github.com/Mameko230/serapi/releases/tag/v2.2.2>；body 保留机器可读 `installer:` 行。
- 本版包含：脚本感知字体、段内引号配对/QA 找另一头、Ctrl+Shift+K 精确检索、TM/TB 插入方式、QA 返回恢复文档、切换文档跳转修复、F9 方向键修复。
- 真机待验：E170–E176；本 patch 未覆盖全部 N1–N29。
- 后续独立任务：issue #17（XLSX/CSV/ZIP 双语资产导入）。

## 2026-12-04 2.2.1 历史状态

- Release/tag：`v2.2.1`（Windows Setup-only）。
- Setup：`Serapi-Setup-2.2.1.exe`，`130,779,577 bytes`，SHA256 `76C24764D1D021F30038424F16D42C2F1B7FCD76EFF644E1C16FF24789F5B904`。
- Release body 保留机器可读 `installer:` 行。
- 本版包含：F3-B Tag 展示、TM 片段插入、项目 Tag 映射、`\n` 换行识别、F9 行快照标签、个人词库 JSON 格式提示、QA 分工入口、Tag 写回预检、更新 ETag。
- 真机待验：E164、E166、E167、E168；本 patch 未覆盖全部 N1–N29。
- 后续 2.2.2 已包含：QA 返回恢复文档路由（E170）、F9 后方向键修复（E171）、切换文档跳转（E172）、TM 插入方式（E173）、精确检索（E174）、字体/引号（E175/E176）。
- 后续独立任务：issue #17（XLSX/CSV/ZIP 双语资产导入）。

## 2026-12-03 历史交接（2.2.0 后，用户已暂停开发）

### 已发布状态

- `v2.2.0` 已重新 force push 到 `4a51ddb`（包含 updater API asset digest fallback）；当前 `main` 为 `61258d8`。
- Release body 已修回 UTF-8，并保留机器可读行 `installer: Serapi-Setup-2.2.0.exe ...`；旧客户端更新检查可重新识别。
- 最终 Setup：`Serapi-Setup-2.2.0.exe`，`130,775,040 bytes`，SHA256 `3B92603EDA16E79A89E0819D319AC30C74E417850B7D67081449492A626009E8`。
- 只发 Setup，不打包 portable，不捆绑词典。
- 最近验证：全量离线 `62/62`，Electron contracts `10/10`；`test_release_ready.py`、`test_release_workflow.py` 通过。
- 真机/冒烟仍待补：E161（术语方向/增量/Setup）、E162（段列表 hover/滚动）、E163（旧客户端更新校验）、E164（Tag 展示/片段插入，需先实现）。

### 待做 1：TM/编辑框 Tag 展示

用户最终选择 **F3-B Highlighter / scrim-only**：Tag 默认全部中性、不预分配颜色；hover / Tab / click 只给当前一对一个强调色；闭合 Tag 保留完整名称；只有真正换行 Tag 用 `↵`。编辑器依赖现有羽化层，不默认加 88% 纸底。

**展示已接入（2026-12-04）**：编辑器和 TM 详情使用 F3-B renderer；片段插入仍按旧路径，待做。最新设计预览：

- [docs/tag-design-options/option-f3-scrim-only.html](../design-iterations/tag-design-options/option-f3-scrim-only.html)
- [docs/tag-design-options/option-f3-scrim-only.png](../design-iterations/tag-design-options/option-f3-scrim-only.png)
- [纸底 vs scrim 对比](../design-iterations/tag-design-options/option-f3-scrim-comparison.png)

落地要求：

- 抽统一 token renderer，TM 详情用 full 模式，编辑框用 compact 模式；
- 原文/译文都从 `srcTokens` / `tgtTokens` 渲染，缺失 token 才回退纯文本；
- 默认中性 marker + 2px 下划线 + 配对点；不预分配永久颜色；active pair 才用一个强调色；
- 闭 Tag 不可只显示 `/` 或隐藏，必须保留完整 `</size>` / `{/align}` / `{/font}`；
- hover / Tab / click 成对点亮；单独闭合 Tag 只点亮自身；支持 `prefers-reduced-motion`；
- 编辑器使用现有 `.editor::before` 羽化层；不加 88% 纸底；仅极端背景/高对比模式加 30–40% 局部纸色 fallback；
- 不给每颗 Tag 开 `backdrop-filter`；不改 token 数据、光标、选区和插入逻辑。

### 待做 2：TM 片段插入的 Tag 语义（已实现 2026-12-04）

用户已明确纠正：Tag 是原子图形，不能拆分；不要自动扩选、不要因为“看起来不完整”直接拒绝。

**已接入**：TM 详情选区、语词检索片段/整条共用 token 路径；原文没有的 Tag 跳过，跨行按当前译文选区拆行。剩余为真机 E164 复核。

目标：

- 整句插入和选区片段插入共用同一条 token 路径；
- 用户选区覆盖到的 Tag 整个写入，没覆盖的不写；
- 选区从开/闭 Tag 中间开始时，按选区包含的原子 Tag 写回，合法性交给 memoQ 校验；
- 当前原文存在同类/同空值 Tag 才写入，原文没有则不写入；
- 多行 newline tag 不要求与原文逐行位置对齐；只要同类空值 Tag 成立即可；
- 跨行按换行 token 拆行；覆盖范围由用户在**当前译文**的选区决定，caret 则插入，不要默认整段覆盖；
- 必须保持 P0-06（换行 Tag 不丢不多），补离线 token 守卫 + E164 真机冒烟。

现有相关代码：`mapHitTokensToSource`、`insertTokensAtTarget`、`insertConcordance`、`insertHit`（`electron/workspace/app.js`）。

### 待做 3：更新检查限流（ETag 已实现 2026-12-04）

已认可方向：

- 检查更新优先 Atom；
- 只有 Atom 缺可校验资产时才请求 GitHub API；
- API 加缓存 / ETag，降低未认证 60 次/小时消耗；**ETag / If-None-Match 已接入**；
- 镜像只服务安装包下载，不参与 API 限流。

安装包下载目前**没有断点续传**：没有 `Range` / `If-Range`，失败会换源并从 0 重下。是否要做另开任务，不与上述 Tag 工作混在一起。

### 当前未提交文件

- `.agents/`：已安装 UI UX Pro Max 及 6 个配套 skill（`ui-ux-pro-max`、`design`、`design-system`、`ui-styling`、`banner-design`、`brand`、`slides`），当前会话已能加载。第三方 skill，是否提交/加入 `.gitignore` 由用户决定。
- `docs/tag-design-options/`：Tag 设计探索（A–F、F3-B 最终选型、纸底对比），未接入应用代码。

下次接手先看本节，不要直接把设计稿当已实现；不要把真实项目内容写进截图或 fixture。

开发坑位与审美索引见：[docs/DEV_PITFALLS_AND_TASTE.md](../../design/DEV_PITFALLS_AND_TASTE.md)。
用户要求与仓库流程对照见：[docs/REQUIREMENTS_AND_PROCESS_COMPARISON.md](./REQUIREMENTS_AND_PROCESS_COMPARISON_2026-12-04.md)。
Tag 视觉/交互规范见：[docs/UI_TAG_SPEC.md](../../design/UI_TAG_SPEC.md)；更新与下载边界见：[docs/UPDATE_POLICY.md](../../release/UPDATE_POLICY.md)。


## 2026-12-03 2.1.7 改动

- **启动页**：不再自动弹出连接页；无文档时进入可操作首页，顶栏设置、更多、检查更新可用。
- **自动恢复**：连接页“记住上次打开的文档”默认勾选；启动时按已保存服务器后台加载上次文档或服务器页。文档行到达后进入工作区；登录过期/失败回首页提示，不自动弹连接页。
- **上次文档**：只写本机 `localStorage`，不写日志/Release；取消勾选立即清除；服务器 origin 不一致不自动恢复。
- **空态**：个人词库（导入/新增/示例格式）、QA 规则（A：打开现有规则面板）、命中区（loading/空/失败重试）、语词检索（缩短/切方向/清空）、无文档由首页承接。
- **QA 自定义规则构建器（B）**：本次不做，已记录 `docs/BACKLOG.md`。
- **守卫**：`electron/tests/workspace-contract.js`、`tests/test_lint.js`、SMOKE E150–E154；当前全量离线 61/61，Electron contracts 10/10。
- 2.1.7 已进入发布流程；正式包真机仍需验证首页、cookie 自动恢复、上次文档、更新弹窗和空态（E150–E154）。

## 当前架构

- `electron/main.js`：窗口、Engine BrowserView、单实例、托盘/菜单、配置、更新检查、打包入口
- `electron/workspace/`：编辑工作区（段列表、原文/译文、TM/TB、术语、QA、设置、语词检索、相似句）
- `electron/preload.js`：workspace 唯一 host API
- `electron/sidecar.py`：Python JSON-RPC sidecar（无 PyQt）
- `bridge/`：注入 memoQ 页面的 JS（行 API、读写、过滤、命中等）
- `serapi_shared/`：版本、用户数据、个人资产等共享 Python 模块
- `tests/`、`electron/tests/`：离线测试与 Electron contracts
- `.github/workflows/release.yml`：tag 触发的 Windows Setup-only 发布流水线

## 测试与门禁

在仓库根目录：

```powershell
python tests/run_all.py --full
```

在 `electron/`：

```powershell
npm test
```

门禁要求：

- 全量离线测试通过；
- Electron contracts 全部通过（当前主线 10 个 contract，具体以 `electron/package.json` 和 `.github/workflows/` 为准）；
- 新增/修改打包资源必须过 `tests/test_packaging.py` / packaging contract；
- 真实 bug 必须留下守卫，并登记 `docs/BUGS.md`、`docs/SMOKE.md`；
- 真实行为改动没有真机结果时只能写“已实现，待真机验证”。

## 当前功能边界

以 [docs/LIMITATIONS.md](../../LIMITATIONS.md) 为准，重点：

- 新版编辑器写回/确认走 rowId + HTTP 行接口，非合成快捷键；
- 段列表按行数据 API 分页，长文档行号连续；过滤/相似句/角色历史等只覆盖已加载窗口；
- TM/TB、术语编辑/快捷添加、语词检索、实时 QA、相似句、双选区、背景持久化已接；
- 新编辑器 Ctrl+E 术语添加浮层仍缺；
- TB 条目删除受 memoQ HTTP 405 限制，UI 隐藏删除入口；
- macOS 产物未签名/未公证，真实登录、写回、菜单栏交互仍待真机验证。

## 当前 P0 红线

见 [docs/MUST_DO.md](../../MUST_DO.md) 与 [docs/P0_GUARD_INDEX.md](../../P0_GUARD_INDEX.md)。摘要：

- 不写错行、不假保存、不丢译文；
- 确认与写回使用同一 rowId；
- 无编辑不无意改状态；
- 换行 Tag 不丢不多；
- 不绕过只读/锁定/跟踪修改/WritePolicy；
- 不泄露真实 URL/GUID/项目内容/账号；
- 写回/确认失败保留本地内容。

改动涉及以上任何一项，必须补对应守卫并跑必要测试。

## 下一步优先级

1. **Tag 展示接入**：按 F3-B 预览抽统一 renderer，先 TM 详情，再编辑框 compact；详见本节上方。
2. **TM 片段插入**：原子 Tag 选区 + 原文 tag 校验 + 跨行按当前译文选区拆行；详见本节上方。
3. **更新检查限流**：Atom 优先、API 缺 digest 才回退、缓存/ETag；详见本节上方。
4. **i18n 文案迁移**：骨架已合入；按界面分批迁移，维持 known-debt 只减不增。
5. **新编辑器 Ctrl+E 术语添加**：当前只支持旧版，是直接功能缺口。
6. **长文档性能**：先按 `docs/PERFORMANCE.md` 测量 500/1000/2500 段，再优化；不要盲改。
7. **macOS 发布信任**：签名/公证、Gatekeeper 首次打开、真实登录/写回/菜单栏验证。
8. **10,000 段性能**：当前是完整骨架 DOM + 100 段块缓存，未做 10k 冒烟；下一步按 `docs/PERFORMANCE.md` 测量后再决定是否做真正虚拟 DOM。

## 发版流程

1. 用户明确说“准备发版 x.y.z”，才提升版本号并准备 Release；
2. 更新 `serapi_shared/version.py`、`electron/package.json`、README 版本、CHANGELOG/Release notes；
3. 跑全量测试 + Electron contracts；构建 Setup 并做真机冒烟；
4. 本地 commit + tag `vX.Y.Z`；
5. 用户明确确认后才推送 `main` 和 tag；当前本机使用 SSH remote；
6. tag 推送后仅 Windows workflow 构建 **Setup-only 正式 Release** 并标记 latest；本轮 macOS 包不打；详见 `docs/RELEASE_WINDOWS_PRERELEASE.md`。

没有用户明确指令：不 commit tag、不建 Release、不推版本号、不擅自跑全量测试。

## 接手时先看

1. `README.md`、`TESTING.md`
2. `docs/MUST_DO.md`、`docs/P0_GUARD_INDEX.md`、`docs/LIMITATIONS.md`
3. `electron/main.js`
4. `electron/workspace/app.js` / `index.html` / `styles.css`
5. `bridge/rows_api.js`、`bridge/segment_api.js`、`bridge/row_ops.js`
6. `electron/sidecar.py`、`serapi_shared/version.py`
7. `docs/archive/releases/RELEASE_2.0.4.md`、`docs/SMOKE_RESULTS.md`、`docs/BUGS.md`

本文件不要整篇塞进上下文；按索引取节。
