# Serapi 测试工作流

目标：兼顾稳定性和开发速度。**不要求每次保存都跑全部测试**；按改动风险分层。

## 三层

| 层级 | 何时 | 跑什么 | 目标时间 |
|---|---|---|---|
| L0 快速自检 | 每次改代码 | `tests/run_all.py --fast`，或只跑受影响测试 | 10–30 秒 |
| L1 提交前 | 一组改动完成 | `tests/run_all.py --full` | 约 1 分钟 |
| L2 发版前 | 准备 Release | 全量 + Electron contracts + sidecar/Windows 构建 + 一次真实 WebTrans 手工冒烟 | 约 10 分钟 |

真实 memoQ 页面探针只在**桥接/选择器/版本适配**改动时做，不进入 CI，不提交任何真实内容。

桥接选择器契约：`tests/test_bridge_contract.js` 对比 `bridge/bridge.js` 的 PAGE 表与 `tests/fixtures/bridge_selectors.json`。memoQ 改版导致选择器漂移时测试会失败；更新真实页面选择器后必须同步 fixture，禁止只改 JS 不留下契约记录。

## 命令

```bash
python tests/run_all.py --fast
python tests/run_all.py --full
python tests/run_all.py --only test_i18n.py --only test_workspace_lines.py
python tests/run_all.py --list
```

Node 不在 PATH 时：

```powershell
$env:SERAPI_NODE = "C:\path\to\node.exe"
```

## 改动 → 测试映射

| 改动区域 | 至少跑 |
|---|---|
| `bridge/bridge.js` 选择器/能力/指纹 | `test_bridge_contract.js`、`test_capabilities.js` |
| `bridge/bridge.js` 过滤 | `test_filter.js`、`test_workspace_lines.py` |
| `bridge/bridge.js` 术语/详情 | `test_term_edit.js`、`test_tb_metadata.js` |
| 写回/确认/状态 | `test_direct_write.js`、`test_row_actions.py`、`test_row_statuses_api.js` |
| 长文档行模型/滚动 | `test_rows_scan.js`、`test_hits_prefetch.js`、workspace-contract |
| 段信息 / 命中 | `test_preview_context.js`、`test_hits_prefetch.js` |
| i18n / 错误码 / 语法 | `test_i18n.py`、`error-codes-contract.js`、`i18n-contract.js`、`syntax-contract.js` |
| 打包 / 发布流程 | `test_packaging.py`、`test_release_ready.py`、`test_release_workflow.py`、`packaging-contract.js` |
| 文档/README | 不需要跑全量；做一次启动/编译检查 |

**红线改动**（切行、写回、确认、过滤、草稿冲突）完成后跑一次 `--full`，不要只看快速子集。

## CI 与真实页面

- CI 跑全量离线测试，不访问 memoQ。
- 契约测试使用**合成 DOM/Angular shim**：假 GUID、假文本、假行数据；不提交真实页面快照。
- 真实页面冒烟由维护者本机执行；只记录“是否支持/选择器是否命中”，不记录内容。
- 工作区显示的真实 DOM 守卫：用**新建空白 profile** 的 headless Chromium 打开 `electron/tests/workspace-display-dom.html` 的本地文件 URL，传 `--allow-file-access-from-files --disable-background-networking --virtual-time-budget=2500 --dump-dom`。输出的 `#verdict` 必须是 `WORKSPACE_DISPLAY_DOM_PASS`；含 `FAIL` 或仍为 `PENDING` 均不算通过。不启动 Serapi 宿主或已登录实例。

## L2 发版前检查清单

1. 版本号：`serapi_shared/version.py` 的 `APP_VERSION` 改成目标版本，提交；tag 必须为同名 `vX.Y.Z`（CI 会校验两者一致）。
2. 离线全量 + 发版就绪：`python tests/run_all.py --full`、`python tests/test_release_ready.py`。
3. 本地打包自检（可选但推荐）：
   ```powershell
   cd electron
   npm run build:sidecar
   npm run dist:dir
   # 产物：electron/dist/win-unpacked；发布包由 tag 触发的 Windows workflow 构建
   ```
4. 真实 WebTrans 手工冒烟：按 `docs/SMOKE.md` 当前 Electron 条目执行；PyQt6/1.x 历史步骤只保留在归档。
5. 确认没有把真实 URL/GUID/文本/截图提交进仓库；推送 tag 后由 Windows CI 生成 Setup 并挂到 Release。

## 输出与 token

`tests/run_all.py` 只打印失败详情和一行汇总，屏蔽 Qt/组件库提示；调试单个测试时再直接运行对应文件。
