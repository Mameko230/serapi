# 模块 Owner 表

> 模块契约和变更协议见 `docs/MODULE_GOVERNANCE.md`。  
> 机器可读版本：`docs/module-owners.json`；CODEOWNERS 只做 GitHub review 路由，不替代本表。  
> 先登记高风险模块；新模块或公开面/状态所有权变化时同步更新，不做 69 个模块的一次性回填。

## 1. Owner 角色

当前只有仓库主一个 GitHub review 账号，owner 先用**责任域角色**表示；角色可以对应人或 agent：

```text
workspace-filter   过滤条件、原生过滤、全文过滤运行
workspace-hits     TM/TB 命中身份、顺序、渲染、预取
workspace-detail   段详情/上下文读取与缓存
workspace-status   行状态投影、刷新、页面元数据
workspace-status-authority 状态来源分类、pending 生命周期与投影闸门
workspace-row-switch 切行选择会话、请求代际与失效
workspace-hits-manager TM/TB 行关联、请求 token、当前行术语局部失效与刷新
workspace-term-editor 术语编辑请求与新增/编辑/快速新增/删除结果处理
workspace-document 文档打开/切换、fallback rows 与草稿选择
workspace-tag      canonical Tag 身份与 token 转换
workspace-editor   target 输入、本地编辑反馈、光标、行编辑、插入
workspace-inline-assist 只读 inline assist 的幽灵提示与临时候选状态
workspace-autosave 草稿快照、逐行防抖计时器、立即保存与取消
workspace-confirm  确认 watchdog 生命周期与只读验证
workspace-update   更新检查、弹层、下载进度
workspace-write-back 写回决策链、Tag attrs 预检、写后 symbol 校验
workspace-engine-sync 远端行补丁、虚拟块加载、周期刷新与整快照保护编排
workspace-local-edit-state 替换前本地编辑态快照与草稿尽力落盘
workspace-segment-select 选段请求生命周期、切段冲刷编排、状态同步 glue
bridge             bridge registry 与页面读/写契约
```

角色不是“文件所有者”；owner 负责该模块的公开面、状态边界、测试和 review。 实际人员/agent 分配可在任务板上用同名 owner 字段。

## 2. 高风险模块

| Module | Owner role | 文件 | 拥有状态/行为 | Public surface | 测试 | 冒烟 | P0 |
|---|---|---|---|---|---|---|---|
| filter | workspace-filter | `filter-run.js`, `filter-native.js`, `filter-query.js` | 过滤条件、原生状态过滤、全文过滤运行/缓存 | `create(deps)` | `test_filter_run.js`, `test_filter_native.js`, `test_filter_query.js` | E104/E105 | 否 |
| hits | workspace-hits | `hits-core.js`, `hits-view.js` | 命中身份/排序、渲染、预取时序 | `create(deps)` | `test_hits_core.js`, `test_hits_view.js`, `test_hits.js` | E101 | 否 |
| segment-detail | workspace-detail | `segment-detail.js` | 段详情/上下文缓存、当前响应投影与同语义源身份保护 | `create(deps)`, `mergeSourceSnapshot(...)` | `test_segment_detail.js`, `test_row_switch_orchestrator.js` | E92/E94/E274/E294 | 是 |
| status | workspace-status | `status-sync.js`, `page-meta.js` | 行状态投影/刷新、页面元数据 | `create(deps)` | `test_status_filter.js`, `test_row_status.js` | E104 | 是 |
| status-authority | workspace-status-authority | `status-authority.js` | 状态来源分类、pending 生命周期、投影闸门 | `create(deps): begin/get/clear/clearAll/canProject/classify/pendingDelay` | `test_status_authority.js`, `test_filter_runtime.js` | E266 | 是 |
| row-switch-orchestrator | workspace-row-switch | `row-switch-orchestrator.js` | 切行选择会话、请求代际与文档失效 | `create(): begin/capture/beginRequest/isCurrent/invalidate` | `test_row_switch_orchestrator.js`, `test_segment_detail.js` | E267 | 是 |
| hits-manager | workspace-hits-manager | `hits-manager.js` | TM/TB 行关联、请求 token、当前行术语局部失效与刷新 | `create(): begin/isCurrent/matches/invalidate/afterTermMutation(deps)` | `test_hits_manager.js`, `test_filter_runtime.js` | E268/E271 | 是 |
| term-editor | workspace-term-editor | `term-editor.js` | 术语编辑请求及 add/edit/quick-add/delete 结果处理 | `create(deps)` | `test_term_editor.js` | E271 | 是 |
| document-switch | workspace-document | `document-switch.js` | 文档打开/切换事务入口、fallback rows 与未保存草稿选择 | `create(deps)` | `test_document_switch.js`, `test_segment_memory.js` | E269/E303 | 是 |
| tag | workspace-tag | `tag-core.js`, `tag-write-plan.js`, `tag-profile.js`, `tag-projection.js`, `tag-render.js` | canonical Tag 身份、项目规则、有序原生写回计划、局部视觉投影、长标签显示限长与唯一干净文本行投影（ADR-0013） | canonical helpers / write plan / project profile / projection / clean-text line projection | `test_tag_core.js`, `test_tag_write_plan.js`, `test_tag_identity.js`, `test_tag_profile.js`, `test_tag_projection.js`, `test_clean_text_projection.js`, `test_tag_label_limit.js` | E218/E223/E274/E294/E300 | 是 |
| target-editor | workspace-editor | `target-edit.js`, `target-caret.js`, `editor-insert.js`, `editor-input.js`, `editor-render.js` | target 输入规范化、本地编辑反馈、光标/行编辑/token 插入、渲染前 DOM→model 收编域判定、折行行内原生上下键 + 跨行 DOM hit-test 落点 | `create(deps)` | `test_target_edit.js`, `test_target_caret.js`, `test_editor_insert.js`, `test_editor_input.js`, `test_editor_render_guard.js`, `test_e301_arrow_caret.py` | E224/E225/E270/E299/E301 | 是 |
| inline-assist | workspace-inline-assist | `inline-assist-core.js`, `inline-assist-v2-core.js`, `inline-assist-v3-core.js`, `inline-assist-v3.js`, `inline-assist.js` | 只读 ghost、临时候选、术语前缀/近形、句级上下文/前缀续写、V3-lite 会话全文快照/对齐组/字面相似/按需行校验（ADR-0018）与 Tag 映射；不拥有 canonical Segment/Tag/store | `create(deps): evaluate/evaluateSentence/afterEditorRender/hide/invalidate/handleKeydown/getCandidate/isVisible`；V3 helper 同 owner 内部公开 `sentenceUnitsSoft/buildIndex/pickCandidate/sentenceTail` 与 `prepare/candidateFor/verifyCandidate` | `test_inline_assist_core.js`, `test_inline_assist.js`, `test_inline_assist_v3_core.js`, `test_inline_assist_v3.js` | E310/E311/E312/E325/E328 | 是 |
| autosave-manager | workspace-autosave | `autosave-manager.js` | 输入时草稿快照、逐行防抖计时器、立即保存与取消 | `create(deps): saveSoon/saveNow/cancel` | `test_autosave_manager.js` | E264 | 是 |
| confirm-coordinator | workspace-confirm | `confirm-coordinator.js` | 确认 watchdog timer 生命周期、只读状态/文本验证、终态快照传递（ADR-0034） | `create(deps): arm/armSettlement/clear/watchdogDecision`（arm/armSettlement 可选保存快照） | `test_confirm_coordinator.js`, `test_confirm_settlement.js`, `test_status_watchdog.js` | E250/E265/E474 | 是 |
| update | workspace-update | `update-center.js` | 更新检查/弹层/下载进度 | `create(deps)` | `test_update_center.js`, `test_update_overlay.js` | E246 | 否 |
| bridge-read | bridge | `bridge/segment_api.js`, `bridge/row_ops.js` | 挂载 view 读写、rowId 身份守卫 | `readSegment` / `writeSegment` | `electron/tests/bridge-contract.js`, `test_direct_write.js` | E84 | 是 |
| write-back | workspace-write-back | `write-back.js` | 写回决策链、Tag attrs 预检、写后 symbol 校验、确认分阶段失败处理与保存-拒绝事务（ADR-0019） | `hydrateTargetTagTokens` / `missingTagAttrs` / `writeFailureText` / `saveCurrentSegment(confirm,options?)` / `rejectCurrentSegment()` / `handleRowActionResult(data)` | `test_direct_write.js`, `test_e283_write_guards.py`, `test_newline_write_attrs.js`, `test_tag_write_plan.js`, `test_write_flow_guards.js`, `test_reject_transaction.js` | E286/E293/E326/E327 | 是 |
| engine-sync | workspace-engine-sync | `engine-sync.js` | 远端行补丁队列、虚拟块加载、周期刷新、整快照本地编辑态保护编排与文档切换事务/代次闸门（ADR-0014） | `create(deps): applyRemoteSegment/queueRemoteContentRows/loadVirtualBlock/scheduleEngineRefresh/refreshWorkspaceFromEngine/pollEngineForRealRows/beginDocumentSwitch/endDocumentSwitch/isDocumentSwitching/getDocumentGeneration/refreshWorkspaceForDocumentSwitch` | `test_e282_hits_pane.py`, `test_e283_write_guards.py`, `test_e288_apply_snapshot_local_edits.py`, `test_filter_runtime.js`, `test_virtual_block_generation.js`, `test_engine_generation_guards.js` | E148/E283/E288/E294/E303/E377 | 是 |
| local-edit-state | workspace-local-edit-state | `local-edit-state.js` | 替换前本地编辑态快照与草稿尽力落盘 | `SerapiLocalEditState.capture/restore` | `test_local_edit_state.js`, `test_e288_apply_snapshot_local_edits.py` | E288/E293/E294 | 是 |
| segment-select | workspace-segment-select | `segment-select.js` | 选段请求生命周期、切段冲刷编排、按文档行记忆恢复与切换闸门消费、状态同步 glue | `create(deps): scheduleStatusSync/segmentRowId/.../restoreRememberedRow/hasPendingRestore/clearRememberedRows/selectSegment` | `test_autosave_manager.js`, `test_row_switch_orchestrator.js`, `test_e290_reconcile.py`, `test_segment_memory.js` | E264/E290/E302/E303 | 是 |

## 3. 变更规则

1. 功能 PR 先选 owner module，在 PR 模板写 `Module(s)` / `Source-of-truth module`。
2. 改模块公开面、状态所有权、允许依赖时，同步更新 `docs/module-owners.json` 和本表。
3. 新增模块时补：owner、files、public、state、deps、tests、smoke、P0；没有 owner 的模块不得合入新功能。
4. 跨模块功能写清消费者模块和失败归属；不允许把失败吞在最后一个 UI 模块。
5. 同一 owner module 同时只允许一个主要写入 PR；冲突时由仓库主排序。
6. CODEOWNERS 对高风险文件做路径保护；所有 review 仍按本表和 `docs/MODULE_GOVERNANCE.md` 执行。
7. 模块拆分/合并、破坏性公开 API 变更、状态迁移按 C 类先写 ADR；只新增兼容公开面按 B 类并同步模块契约。

## 4. 后续扩展

- 下一批优先：`editor-actions`、`filter-view`、`qa-view`、`assets-core`。
- `docs/module-owners.json` 已接入 `tests/test_module_contract.py`，检查 owner/文件/测试/冒烟/依赖和 app.js 组合根预算。
- 不要求一次性覆盖全部模块；先保证高风险功能不会再回到 `app.js`。
- 完整词典视图由 `workspace-dictionary` owner 的 `dictionary-view.js` 拥有（p0=false，已登记于 module-owners.json；E372；ADR-0027）。
- Workspace chrome 布局交互（右栏 tab、三栏拖拽/宽度偏好）由 `chrome-layout.js` 拥有（owner `workspace-chrome`，p0=false；ADR-0026）；它不拥有 QA 内容或 P0 状态。
