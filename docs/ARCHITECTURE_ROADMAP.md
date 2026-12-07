# 架构改造路线与状态

> 架构红线见 `ARCHITECTURE.md`；当前事实快照见 `CONTEXT_STATE.md`；跨模块决策见 `docs/adr/`；统一门禁 `python scripts/check_arch.py`。

> 只记录当前阶段和剩余项，不发版。详细变更见 `docs/UNRELEASED.md`。

## 已完成

- `electron/workspace/tag-core.js`：canonical Tag schema、attributes、key、symbol key、visual key。
- `electron/workspace/async-core.js`：generation gate；QA 与 TM/TB 请求已接入。
- `electron/workspace/row-core.js`：token → 视觉行投影。
- `electron/workspace/editor-dom-core.js`：target 行/根结构规范化与 Tag DOM 读回。
- `electron/workspace/persistence-core.js`：草稿 schema v2、v1 兼容、未来版本拒绝。
- `electron/workspace/cache-core.js`：文档行窗口 TTL/LRU。
- `electron/workspace/error-core.js`：统一 err/error/reason/code 形状与 retryable。
- `electron/workspace/clipboard-core.js`：Tag 剪贴板 token/HTML 解析（source/target 通用）。
- `electron/workspace/module-graph.json`：workspace 17 脚本顺序/依赖契约。
- `electron/workspace/store-core.js`：可观察 store slice；`state`、`segments`、`hits`、`hitsLoading/error/epoch`、`qaIssues`、`filterHits/meta/active` 已由 store 接管。
- `bridge/tag_identity.js`：source-Tag canonical 查找。
- `bridge/module-graph.json`：bridge 4 组加载顺序 + 关键模块 requires 契约。
- 旧编辑器适配已全面退役：38 个 bridge 脚本，只识别新版 WebTrans；旧模块/测试/fixture 删除。
- `data-tag-id` registry、写回 targetSymbols 验真、Tag/QA canonical 身份。
- QA/hits/detail/context generation gate。

## 后续可选优化（不阻塞本轮架构目标）

1. **Workspace store 深化**：hits/qa/filter 读路径已使用只读 selector；后续把写路径改成 action，并逐步迁 `segments/state`。
2. **Document/detail request coordinator**：文档打开、预取、状态刷新也接入统一 generation/cancel（detail/context 已接）。
3. **Bridge 显式依赖**：逐步把 `window.__md*` 模块改成显式依赖/打包模块（旧编辑器适配器已退役）。
4. **测试去静态化**：把 `workspace-contract` 的注释/变量名断言转成 Tag/row/editor 纯函数或 DOM 行为测试。
5. **文档归档**：2.2.1 及以前的 Release 已移入 `docs/archive/releases/`；SMOKE E11–E103 已移入 `docs/archive/SMOKE_E11_E103.md`；BUGS/SMOKE_RESULTS/FEATURE_GUARD_INDEX 仍待按活跃项归档。
6. **Persistence**：Tag rules 与 sidecar UI config 已升级 schema v2；cache schema 待纳入版本化迁移。
7. **发布脚本**：合并 packaging/release/architecture 重复静态检查，保留一个资源清单来源。

## 约束

- 不改 P0 不变量语义；
- 每阶段跑 `tests/run_all.py --full` + 10 个 Electron contracts；
- 真实行为仍标“已实现，待真机验证”；
- 不为通过测试提高 `bridge.js` 行数上限。
