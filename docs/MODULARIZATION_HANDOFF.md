# 模块化交接：当前状态与剩余步骤

> 更新时间：2026-12-07  
> `main`：`bdfd739`；工作分支：`refactor/workspace-modules`（基于 main + 8e3c0d8）
> 对应分支：`refactor/workspace-modules`、`refactor/bridge-modules`  
> 当前门禁：`check_arch PASS`；离线 `115/115`；Electron contracts `10/10`。

## 一、结论先行

- app.js 已完成本轮模块抽取，**已降到 8k 以内**：`7,998` 行（目标 `< 8k` 达成），仍承担 filter run、应用启动等。
- bridge 已完成 **registry**、37 个非入口模块显式导出和 **build-time bundle**；ESM 源码迁移已开始：`comments.js`、`tag_identity.js`、`symbols.js`、`row_status.js`、`editor_state.js`、`lint.js`、`terms_model.js`、`rows_store.js`、`hits.js`、`api_client.js`、`page_info.js`、`page_api.js`、`tags_api.js`、`tm_hits.js`、`concordance_api.js`、`row_focus.js`、`row_ops.js`、`segment_api.js`、`segment_view.js`、`segment_info.js`、`terms_api.js`、`new_rows.js`、`capabilities.js`、`filter_workflow.js` 已改为 `export` 源，由 `electron/bridge-esm.js` 构建时转经典脚本，其余模块仍为 classic。
- P0 写回/确认/权限没有新增语义；相关插入路径已拆分，但必须真机复测。
- 模块化收尾真机清单已备：`docs/SMOKE.md` E224；未执行前不得标记“已修复”。
- 正式版仍未发布；`checkpoint/pre-modularization-2026-12-07` 是最近检查点。

## 二、已完成 PR

### app

| PR | 内容 |
|---|---|
| #25 | `hits-core`：hit identity/排序/Tag 统计 |
| #27 | `hits-view`：命中行渲染/增量协调 |
| #28 | `filter-view`：过滤摘要/条件编辑器 |
| #29 | `qa-view`：QA 列表/空状态 |
| #31 | `qa-focus`：QA 行高亮/跳转 |
| #32 | `term-editor`：术语新增/编辑/快速添加/事件 |
| #33 | `term-highlight`：TB 术语高亮 |
| #34 | `similar-view`：相似句抽屉渲染 |
| #35 | `settings-view`：设置配置回显 |
| #36 | `confirm-dialog`：确认弹窗 |
| #37 | `editor-insert`：纯文本插入 |
| #38 | `editor-insert`：HTML/Tag 插入 |
| #39 | `editor-insert`：token fragment 插入 |
| #40 | `f9-insert`：F9 缺失 Tag 插入 |
| #41 | `hit-insert`：TM/TB 命中插入 |
| #42 | `editor-insert`：换行插入 |
| #45 | 模块化交接文档 |
| #46 | `editor-input`：target 浏览器输入归一化 |
| local 8e3c0d8 | `editor-actions`：toolbar/keyboard dispatch 抽取 |
| local 29b1b51 | `onboarding-tour`：引导状态/定位/回放入口抽取 |
| local 5126613 | `update-center`：检查/弹层/下载/延后状态抽取 |
| local d6e9839 | `assets-core`：个人词条存储/查找/导入/导出模型 |
| local 33cf6c5 | `asset-capture`：捕获弹窗编辑/保存/刷新 |
| local 89f9876 | `assets-panel`：历史/导入导出/列表详情/开关 |
| local 984bc51 | `settings-word-limits`：字数限制/紧凑浮层 |
| local 262fe73 | `font-settings`：字体设置/CSS token/脚本分段 |
| local c73927e | `window-background`：背景持久化/亮度/玻璃层 |
| local 22d06cb | `jump-dialog`：段号浮层/Engine 跳行 |
| local c4ac3ea | `settings-actions`：设置分区/事件绑定 |

### bridge

| PR | 内容 |
|---|---|
| #26 | ADR-0005：bridge bundle/ESM（accepted） |
| #30 | `bridge/registry.js` + 38 模块按真实 requires 启动 |
| #43 | `comments.js` 通过 registry `exports` 导出 |
| #44 | `tag_identity.js` 通过 registry `exports` 导出 |
| local dfa0e57 | `symbols.js` 通过 registry `exports` 导出 |
| local 62d71db | `lint.js` 通过 registry `exports` 导出 |
| local 3fea53e | `terms_model.js` 通过 registry `exports` 导出 |
| local 0487f19 | `editor_state.js` 通过 registry `exports` 导出 |
| local 4f4a307 | `row_status.js` 通过 registry `exports` 导出 |
| local f053e61 | `editor_detect.js` 通过 registry `exports` 导出 |
| local 41f8864 | `row_fetch.js` 通过 registry `exports` 导出 |
| local a46cbce | `legacy_api.js`/`page_helpers.js` 通过 registry `exports` 导出 |
| local 68fee7d | 5 个 factory 模块通过 registry `exports` 导出 |
| local 3decd62 | 16 个 row/hit/term factory 通过 registry `exports` 导出 |
| local 6fd1cf5 | 新增 5 个导出，非入口 bridge 模块导出完成 |
| local 6a89fc0 | 打包生成预构建 `bridge/bundle.js` 并由 main 注入 |
| local 6aafc41 | `tag-rules-editor`：规则构建器/建议/保存 |
| local 5c5976f | 打包仅带预构建 `bridge/bundle.js` |
| local 8b1f279 | `similar-overlay`：浮动面板几何/拖拽/缩放 |
| local 102443b | `overlay-bindings`：浮层/Concordance/资产/Tag 事件绑定 |
| local 73d62ef | `home-view`：首页/welcome/记住文档/Engine 路由展示 |
| local c400636 | `concordance-view`：检索/高亮/详情/插入 |
| local 81926f7 | `punctuation-core`：标点表/引号配对/转换 |
| local 7e5649c | `punctuation-view`：标点渲染/偏好/提示 |
| local 92cec5c | `task-picker`：在线任务分组/角色进度/刷新 |
| local 2b526a3 | `target-caret`：target 光标测量/跨行导航 |
| local cb887c1 | `target-edit`：行合并/结构化删除/单步撤销 |
| local 6cd8742 | `document-switch`：草稿选择/任务文档打开/切换对话框 |
| local ebba0c8 | `workspace-splitter`：分栏比例/拖拽/句柄几何 |
| local ce60ee8 | `engine-events`：Engine 事件路由/状态补丁 |
| local 3ba0a3c | `ui-config`：主题/字号/卡片显示配置应用 |
| local 71d1d89 | `workspace-preferences`：项目级快捷术语/Engine 自动关闭 |
| local 1a8ac03 | `filter-native`：原生状态过滤/清除/全文回退 |
| local 8e64aef | `hit-menu`：命中右键菜单/复制/术语编辑删除 |
| local 2b67011 | `filter-run`：全文过滤评估/扫描/应用/状态补丁 |
| local 974f884 | `segment-detail`：详情读取/缓存/预取 |
| local b30818d | `status-sync`：状态校验/批量刷新/可见行同步 |
| local 4d2dddb | `page-meta`/`virtual-block`：页面元数据、虚拟块加载 |
| local 6ce3781 | bridge `comments.js` 改为 ESM 源（build-time transform） |
| local 79f9c95 | bridge `tag_identity.js` 改为 ESM 源 |
| local 31039c9 | bridge `symbols.js` 改为 ESM 源 |
| local 9104ea0 | bridge `row_status.js` 改为 ESM 源 |
| local 47af6bf | bridge `editor_state.js` 改为 ESM 源 |
| local d128ae1 | bridge `lint.js` 改为 ESM 源 |
| local 04b9560 | bridge `terms_model.js` 改为 ESM 源 |
| local b29b898 | bridge `rows_store.js` 改为 ESM 源 |
| local 719435f | bridge `hits.js` 改为 ESM 源 |
| local 8cc209c | bridge `api_client.js` 改为 ESM 源 |
| local d206ac0 | bridge `page_info.js` 改为 ESM 源 |
| local 5b49ae5 | bridge `page_api.js` 改为 ESM 源 |
| local 613de6e | bridge `tags_api.js` 改为 ESM 源 |
| local aafe785 | bridge `tm_hits.js` 改为 ESM 源 |
| local 87f6387 | bridge `concordance_api.js` 改为 ESM 源 |
| local 7341c8c | bridge `row_focus.js` 改为 ESM 源 |
| local e8e9a59 | bridge `row_ops.js` 改为 ESM 源 |
| local 21eb921 | bridge `segment_api.js` 改为 ESM 源 |
| local 82d4f2b | bridge `segment_view.js` 改为 ESM 源 |
| local 43c9a72 | bridge `segment_info.js` 改为 ESM 源 |
| local 0ccf2cc | bridge `terms_api.js` 改为 ESM 源 |
| local 61b4617 | bridge `new_rows.js` 改为 ESM 源 |
| local c884772 | bridge `capabilities.js` 改为 ESM 源 |
| local 5d1f0fb | bridge `filter_workflow.js` 改为 ESM 源 |
| local 83b8a70 | bridge `legacy_api.js` 改为 ESM 源 |
| local 338f26d | bridge `row_fetch.js` 改为 ESM 源 |
| local c2ef8ae | bridge `task_list_api.js` 改为 ESM 源 |
| local 25f1e0c | bridge `editor_detect.js` 改为 ESM 源 |
| local c4c57c1 | bridge `page_helpers.js` 改为 ESM 源 |
| local 10c9569 | bridge `new_rows_dom.js` 改为 ESM 源 |
| local af4d783 | bridge `filter_api.js` 改为 ESM 源 |
| local 4d0430c | bridge `hits_api.js` 改为 ESM 源 |
| local 6188862 | bridge `terms_add.js` 改为 ESM 源 |
| local 9398f3c | bridge `rows_runtime.js` 改为 ESM 源 |
| local 29f13a3 | bridge `preview_context.js` 改为 ESM 源 |
| local aded19a | bridge `rows_api.js` 改为 ESM 源 |
| local 4a3a8a8 | bridge `i18n.js` 改为 ESM 源（37/37 非入口完成） |
| local 4f07be1 | bridge 入口改为 ESM 源（38/38） |
| local 34e592f | 移除运行时 bridge 拼接，main 只读预构建 bundle |
| local cec533d | bridge 入口改为 registry-only 模块查找 |
| local 2d6832c | 移除模块间 window.__md* API 查找 |
| local 7b5c319 | 生产 bundle 只暴露入口 window.__md.api |
| local 0bd926d | workspace-contract 静态断言迁移 + observer 行为测试 |
| local 62dee64 | workspace-contract preview/term 源码断言迁移（1184→1170） |
| local 9e0a441 | workspace-contract similar/settings 源码断言迁移（1170→1163） |
| local a20d433 | splitter 几何行为测试替换源码断言 |
| local a8e0c49 | target-edit 行合并回归修复 + 行为测试（contract 1163→1157） |
| local 24b5dd6 | target-caret 几何行为测试（contract 1157→1155） |

## 三、当前文件与事实

### workspace

```text
electron/workspace/app.js                 13,073 行（硬上限 14,500）
electron/workspace/module-graph.json      31 scripts
```

已抽出的 workspace 模块：

```text
autoreplace.js
filter-query.js
full-filter.js
run-lines.js
async-core.js
store-core.js
tag-core.js
row-core.js
editor-dom-core.js
persistence-core.js
cache-core.js
error-core.js
clipboard-core.js
hits-core.js
hits-view.js
filter-view.js
qa-view.js
qa-focus.js
term-editor.js
term-highlight.js
similar-view.js
settings-view.js
confirm-dialog.js
editor-insert.js
f9-insert.js
hit-insert.js
editor-input.js
editor-actions.js
onboarding-tour.js
update-center.js
assets-core.js
asset-capture.js
assets-panel.js
settings-word-limits.js
font-settings.js
window-background.js
jump-dialog.js
settings-actions.js
tag-rules-editor.js
similar-overlay.js
overlay-bindings.js
home-view.js
concordance-view.js
punctuation-core.js
punctuation-view.js
task-picker.js
target-caret.js
target-edit.js
document-switch.js
workspace-splitter.js
engine-events.js
ui-config.js
workspace-preferences.js
filter-native.js
hit-menu.js
filter-run.js
segment-detail.js
status-sync.js
page-meta.js
virtual-block.js
tag-profile.js
similar-patterns.js
similar.js
app.js
```

### bridge

```text
bridge/bridge.js                  623 行（硬上限 650）
bridge/module-graph.json          38 modules + exports
bridge/registry.js                define/require/start
bridge-scripts.json               38 scripts
```

目前通过 registry 导出：

```text
comments.js        -> __mdComments
tag_identity.js    -> __mdTagIdentity
symbols.js         -> __mdSymbols
lint.js            -> __mdLint
terms_model.js     -> __mdTermsModel
editor_state.js    -> __mdState
row_status.js      -> __mdRowStatus
editor_detect.js   -> __mdDetect
row_fetch.js       -> __mdRowFetch
legacy_api.js      -> __mdLegacyApi
page_helpers.js    -> __mdPageHelpers
page_info.js       -> __mdPageInfo
capabilities.js    -> __mdCapabilities
page_api.js        -> __mdPageApi
new_rows.js        -> __mdNewRows
new_rows_dom.js    -> __mdNewRowsDom
rows_runtime.js    -> __mdRowsRuntime
hits_api.js        -> __mdHitsApi
segment_view.js    -> __mdSegmentView
filter_workflow.js -> __mdFilterWorkflow
row_focus.js       -> __mdRowFocus
tags_api.js        -> __mdTagsApi
row_ops.js         -> __mdRowOps
segment_api.js     -> __mdSegmentApi
preview_context.js -> __mdPreviewContext
terms_api.js       -> __mdTermsApi
terms_add.js       -> __mdTermsAdd
segment_info.js    -> __mdSegmentInfo
concordance_api.js -> __mdConcordance
tm_hits.js         -> __mdTmHits
task_list_api.js   -> __mdOnlineTasks
rows_api.js        -> __mdRowsApi
i18n.js            -> serapiT
api_client.js      -> __mdApiClient
hits.js            -> __mdHits
rows_store.js      -> __mdRowsStore
filter_api.js      -> __mdFilter
```

其余 29 个仍直接使用 `window.__md*`。

## 四、下一步顺序（建议）

### 1. app：编辑器动作/分发（已完成 8e3c0d8）

- `editor-actions.js` 已承接工具条 tooltip/点击 dispatch 和全局快捷键分类；`app.js` 只保留 `initEditorActions` / `getEditorActionController` 薄包装。
- 下一步做原第 2 项 app-shell / 剩余视图。

### 2. app-shell 与剩余视图（settings/assets/jump/filter）

```text
settings actions / update overlay / onboarding / assets / jump/filter run
app 启动与事件 wiring
```

目标：`app.js` 只保留启动、依赖注入、少量路由，尽量降到 **< 8k**；最终目标仍是真正模块化，不靠抬 14,500 上限。

### 3. bridge：纯模块继续显式导出

按低风险顺序：

```text
# 低风险 bridge 显式导出批次已完成（symbols/lint/terms_model/editor_state/row_status）
# 下一阶段：bridge build-time bundle / ESM
```

每加一个：

1. `module-graph.exports` 增加映射；
2. `bridge-inject` factory 返回该 API；
3. `bridge.js` 用 `require`，保留无 registry 的测试回退；
4. 加 bundle/API 断言。

### 4. bridge：build-time bundle / ESM

ADR-0005 已 accepted。下一阶段：

- 建立 build-time bundle（优先复用现有 `buildBundle` 或引入 bundler）；
- 纯模块改 ESM/显式 import；
- 最后移除运行时 38 模块拼接和 `window.__md*` 查找；
- 保持 `window.__md.api` 与 `window.__mdLint` 宿主边界不变。

### 5. 收尾

- 真机复测：Tag 插入、F9、Enter 换行、TM 片段、锁定段、写回/确认；
- 迁移 `workspace-contract` 剩余静态断言到行为测试；
- BUGS/SMOKE_RESULTS/FEATURE_GUARD_INDEX 归档；
- 再决定 `v2.3.0`（旧编辑器退役是兼容性变化，不建议 patch 版本）。

## 五、Known issues（未修）

见 `docs/BUGS.md` / `docs/SMOKE.md E223`：

1. 复制 source Tag 到 target 后，memoQ 网页 Tag 编号偶发与原文不一致；F9 正常。
2. 复制 Tag 后短时显示 `mq:rxt`，随后恢复；memoQ 网页正确。

用户要求：**模块化完成后再修**，不要现在插入 bug 修复。

## 六、分支与恢复方式

当前参考：

```text
main                        bdfd739
refactor/workspace-modules  当前本地工作分支（基于 bdfd739，已含 8e3c0d8）
refactor/bridge-modules     待从最新 main reset
```

`refactor/workspace-modules` 当前已含 `8e3c0d8`，不要重置到 main；`refactor/bridge-modules` 仍待从最新 main reset。恢复流程：

```powershell
git switch main
git pull --ff-only origin main

# workspace 分支已含 8e3c0d8，执行前先确认本地提交；不要在这里 reset。
git switch refactor/bridge-modules
git reset --hard main
```

之后按“一个模块一个 PR”，**不要直接提交 main**。

## 七、门禁命令

```powershell
python scripts/check_arch.py
python tests/run_all.py --full

cd electron
node tests/host-contract.js
node tests/platform-contract.js
node tests/sidecar-contract.js
node tests/workspace-contract.js
node tests/packaging-contract.js
node tests/net-trust-contract.js
node tests/session-cookies-contract.js
node tests/error-codes-contract.js
node tests/i18n-contract.js
node tests/syntax-contract.js
```

当前基线：

```text
85/85 passed
10/10 contracts
check_arch PASS
```

## 八、Round 50 收尾状态（2026-12-07）

已完成（离线可验证）：

- `app.js` 7,998 行，达成 `< 8k`；workspace 64 scripts。
- bridge 38/38 模块为 ESM 源；`main.js` 只读预构建 `bundle.js`，运行时不再拼接。
- bridge 入口 registry-only；生产 bundle 在模块 factory 后删除 `window.__md*` 兼容全局，只保留入口 `window.__md.api`。
- `workspace-contract` 从 1,200 行降到 1,155 行；target caret/edit、splitter、settings、similar、preview、term、row/lint/tag 等静态断言已迁到行为测试。
- 离线门禁：`check_arch PASS`、`tests/run_all.py --full` 115/115、Electron contracts 10/10。

仍未完成 / 不能由当前环境销项：

1. **P0 真机 E224 未执行**：需要真实 memoQ/公司环境；未执行前相关 P0 项只能写“已实现，待真机验证”。
2. **分支未推送、未开 PR**：`refactor/workspace-modules` 仅本地；`main` 未合入。仓库文字已要求 B/C 类通过 PR、模块化按“一模块一 PR”，但“所有贡献者所有改动必须 PR”尚未写成通用硬规则，`main` 的 GitHub branch protection 也不在仓库内可验证。
3. **workspace-contract 仍有静态断言**：已迁移高价值/行为可验证部分，剩余实现性守卫需逐个判断是转行为测试还是保留为架构守卫。
4. **源码模块仍写 `window.__md*` 兼容全局**：仅供经典离线测试直接加载；生产 bundle 已删除，但若要求源码也不再写，需要继续改测试加载方式。

下一轮/下一阶段建议顺序：

```text
1. 在真实 memoQ 环境执行 docs/SMOKE.md E224，回填 SMOKE_RESULTS/BUGS
2. 推送 refactor/workspace-modules 并按模块拆 PR；开启 main branch protection
3. 继续 contract 去静态化
4. 视需要移除源码兼容全局
```

## 九、真机冒烟记录（2026-12-07）

- 已执行 E224 的部分真机项：bridge-ready、任务切换、长文档骨架/滚动/跳转、状态/文本过滤、浮层、target 行导航/合并/跨行删除 undo、F9、无修改保存、锁定拦截、TM 插入写回、confirm/reject。
- 发现并修复：`targetCaretController` 未声明（`2e1f9ad`）。
- **已修复**：含 Tag 文档插入换行后保存失败。根因是 `SerapiTagCore.symbolKeys` 未过滤空名换行占位，且 `hydrateTargetTagTokens` 未从 `src.attrs/raw` 复用属性；`ae2029b` 修复后真机 Enter+save 通过（dirty=false，server=edited）。测试文档第 5 段内容已写回原备份，状态仍为 edited，需从 memoQ 历史恢复。详见 `docs/SMOKE_RESULTS.md` 与 `docs/BUGS.md`。
- 未覆盖：打包版启动、未保存草稿切换、E1–E223 全量历史冒烟。
- 2026-12-07 真机 E225（B 类）：表单焦点快捷键隔离、设置面板实时回显、跳转上界修复；离线 115/115、contracts 10/10、check_arch PASS；dev 保持运行供验收。
- 2026-12-07 真机 E226（B 类）：虚拟行状态刷新、Ctrl+Shift+S Tag 复制、Tag undo 显示修复；离线 115/115、contracts 10/10、check_arch PASS；dev 保持运行。
