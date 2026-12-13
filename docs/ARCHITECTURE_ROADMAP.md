# 架构改造路线与状态

> 架构红线见 `ARCHITECTURE.md`；当前事实快照见 `CONTEXT_STATE.md`；跨模块决策见 `docs/adr/`；统一门禁 `python scripts/check_arch.py`。

> 只记录当前阶段和剩余项，不发版。详细变更见 `docs/UNRELEASED.md`。  
> 模块职责与 owner 见 `docs/MODULE_GOVERNANCE.md`、`docs/MODULE_OWNERSHIP.md`；模块化决策见 `docs/adr/`。

## 已完成

- `electron/workspace/tag-core.js`：canonical Tag schema、attributes、key、symbol key、visual key。
- `electron/workspace/async-core.js`：generation gate；QA 与 TM/TB 请求已接入。
- `electron/workspace/row-core.js`：token → 视觉行投影。
- `electron/workspace/editor-dom-core.js`：target 行/根结构规范化与 Tag DOM 读回。
- `electron/workspace/persistence-core.js`：草稿 schema v2、v1 兼容、未来版本拒绝。
- `electron/workspace/cache-core.js`：文档行窗口 TTL/LRU。
- `electron/workspace/error-core.js`：统一 err/error/reason/code 形状与 retryable。
- `electron/workspace/clipboard-core.js`：Tag 剪贴板 token/HTML 解析（source/target 通用）。
- `electron/workspace/module-graph.json`：workspace 30 脚本顺序/依赖契约。
- app 已抽视图/动作：`hits-core`、`hits-view`、`filter-view`、`qa-view`、`qa-focus`、`term-editor`、`term-highlight`、`similar-view`、`settings-view`、`confirm-dialog`、`editor-insert`、`f9-insert`、`hit-insert`、`editor-input`、`editor-actions`、`onboarding-tour`、`update-center`、`assets-core`、`asset-capture`、`assets-panel`、`settings-word-limits`、`font-settings`、`window-background`、`jump-dialog`、`settings-actions`、`tag-rules-editor`、`similar-overlay`、`overlay-bindings`、`home-view`、`concordance-view`、`punctuation-core`、`punctuation-view`、`task-picker`、`target-caret`、`target-edit`、`document-switch`、`workspace-splitter`、`engine-events`、`ui-config`、`workspace-preferences`、`filter-native`、`hit-menu`、`filter-run`、`segment-detail`、`status-sync`、`page-meta`、`virtual-block`。
- bridge：`registry.js` 按真实 requires；37 个非入口模块已通过 `exports` 显式导出（bridge 显式导出完成） 启动；`comments.js`/`tag_identity.js`/`symbols.js`/`lint.js`/`terms_model.js`/`editor_state.js`/`row_status.js` 已通过 registry `exports` 导出。
- `electron/workspace/store-core.js`：可观察 store slice；`state`、`segments`、`hits`、`hitsLoading/error/epoch`、`qaIssues`、`filterHits/meta/active` 已由 store 接管。
- `bridge/tag_identity.js`：source-Tag canonical 查找。
- `bridge/module-graph.json`：bridge 4 组加载顺序 + 关键模块 requires 契约。
- 旧编辑器适配已全面退役：38 个 bridge 脚本，只识别新版 WebTrans；旧模块/测试/fixture 删除。
- `data-tag-id` registry、写回 targetSymbols 验真、Tag/QA canonical 身份。
- QA/hits/detail/context generation gate。

## 下一步（按顺序）

1. **app-shell / 剩余视图**：editor action dispatch 已抽（8e3c0d8）；下一步 settings actions、jump/filter run；目标 `app.js < 8k`。
2. **bridge build-time bundle / ESM**：build-time bundle 已接入打包，发布包只带预构建 bundle；ESM 源码迁移已开始：`comments.js`、`tag_identity.js`、`symbols.js`、`row_status.js`、`editor_state.js`、`lint.js`、`terms_model.js`、`rows_store.js`、`hits.js`、`api_client.js`、`page_info.js`、`page_api.js`、`tags_api.js`、`tm_hits.js`、`concordance_api.js`、`row_focus.js`、`row_ops.js`、`segment_api.js`、`segment_view.js`、`segment_info.js`、`terms_api.js`、`new_rows.js`、`capabilities.js`、`filter_workflow.js`、`legacy_api.js`、`row_fetch.js`、`task_list_api.js`、`editor_detect.js`、`page_helpers.js`、`new_rows_dom.js`、`filter_api.js`、`hits_api.js`、`terms_add.js`、`rows_runtime.js`、`preview_context.js`、`rows_api.js`、`i18n.js` 38/38 模块（含入口 `bridge.js#startBridge`）已改为 export 源，构建时转经典脚本；运行时拼接已移除，`main.js` 只读预构建 `bundle.js`；入口/模块间查找已 registry-only；生产 bundle 已删除模块兼容全局，只暴露入口 `window.__md.api`。
3. **bridge 剩余 window 模块迁移**：随 bundle/ESM 一并收口。
4. **测试去静态化**：持续把 `workspace-contract` 的源码字符串断言迁到纯函数/DOM 行为测试；本轮已迁移 lint 术语匹配、row observer、row refresh、tag identity、direct-write fallback 并新增 observer 行为测试（contract 1200→1184 行）。
5. **文档/发布收尾**：BUGS/SMOKE_RESULTS/FEATURE_GUARD_INDEX 归档；复核版本（旧编辑器退役不建议 patch）。
6. **P0 真机复测**：Tag 插入、F9、Enter 换行、TM 片段、锁定段、写回/确认、bridge-ready；收尾清单见 `docs/SMOKE.md` E224。

## 其他优化（不阻塞当前模块化）

- Workspace store 写路径 action 化，逐步迁 `segments/state`。
- Document/detail request coordinator 接入统一 generation/cancel。
- Persistence cache schema 版本化迁移。
- 合并 packaging/release/architecture 重复静态检查。

## 约束

- 不改 P0 不变量语义；
- 每阶段跑 `tests/run_all.py --full` + 10 个 Electron contracts；
- 真实行为仍标“已实现，待真机验证”；
- 不为通过测试提高 `bridge.js` 行数上限。

> Round 50：离线模块化收尾完成（app < 8k、bridge 38/38 ESM、运行时拼接移除、生产仅入口 API）；剩余 P0 真机 E224、分支推送/PR、contract 剩余静态断言。
