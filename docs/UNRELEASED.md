# 未发版变更

> 基线：`v2.3.6`
> 最后更新：2026-12-16
> 维护规则：**每个合入 `main` 的功能或修复，作者在同一个 PR 里加一条**。`CHANGELOG.md` 和 `docs/RELEASE_$ver.md` 只在发版时由 release manager 从本文件整理，不在这里写发布历史。

## 待发版摘要

（无）

## 条目

| 状态 | 类型 | 标题 | PR / commit | 作者 | 真机/冒烟 |
|---|---|---|---|---|---|
| 进行中 | fix | 草稿误报根因修复（detail 干净文本基线）+ TM/TB 快速切段冷查询优化 | #TBD | agent | E294/E295 待真机 |
| 已合入 | chore | 守卫账本同步：失效断言校正、行数预算统一、owner 账本补登 | #181 | agent | 离线守卫全过；无运行时语义变化，无真机项 |
| — | — | （2.3.6 条目已折入 CHANGELOG.md 与 docs/RELEASE_2.3.6.md，含 #167–#179 / app.js 模块化拆分 + E293） | — | — | — |

## 详细记录

<!-- 发版时将此处内容整理到 CHANGELOG.md 与 docs/RELEASE_$ver.md，并清空待发版条目。-->

### #TBD 草稿误报根因 + TM/TB 冷查询优化（B 类）

- E294：sidecar `_workspace_normalize_segment` 文本投影统一为干净口径（新增 `_tokens_to_clean_lines`，tag 不占文本、runs 保留完整 token），消除 listRows/detail/编辑器三处基线不一致；未编辑切走不再误置草稿、切换文档不再被弹窗拦住。守卫 `tests/test_workspace_lines.py`、`electron/tests/sidecar-contract.js`。
- E295：`loadHitsForSegment` 普通选择不再 `invalidateHits`（只随 force/invalidate），prefetch 暖好的 bridge 60s raw 缓存不再被选择即删，快速切段不再退化为冷服务器查询。守卫 `tests/test_hits_invalidate_policy.py`。
- 测试合并批次 2：删除 workspace-contract 里与 `test_workspace_graph.py` 强顺序校验重复的弱脚本存在断言（hits-manager/full-filter/run-lines 三处）；修正 contract 中两处旧失效条件断言；修正 FEATURE_GUARD_INDEX 悬空引用 `test_save_flow.py` → `test_direct_write.js`。
- 账本：BUGS.md / FEATURE_GUARD_INDEX.md / SMOKE.md 登记 E294/E295；E293 状态流用户复测通过已标注。

### #181 守卫账本同步（B 类）

- 校正 `electron/tests/workspace-contract.js` 失效断言：detail 切片起点终点统一用 `segmentDetail`，此前终点误用 `app` 导致检查对象恒为假空。
- 新增 `tests/architecture_budget.py` 作为行数预算唯一源（bridge 650 / app.js 4500 / workspace-contract 1200）；`test_architecture_limits.py` 与 `test_module_contract.py` 改为 import，app.js 上限由 7996 降至 4500（仍高于当前 4,377 行，只收紧不放宽）。
- `module-graph.json` 如实登记 `engine-sync.js` → `local-edit-state.js` 依赖；`local-edit-state.js` 由 domain 组前移到 core 组 `engine-sync.js` 之前，`index.html` 脚本顺序同步（仅定义顺序，无行为变化）。
- `module-owners.json` / `MODULE_OWNERSHIP.md` 补登 4 个高风险模块：write-back、engine-sync、local-edit-state、segment-select；顺手修正 bridge-read 测试引用 `test_direct_write.py` → `test_direct_write.js`。
- `docs/SMOKE.md` 补登 E284–E293（只登记既有事实并标明待真机项，不改写历史结论）；`CONTEXT_STATE.md` / `MODULE_GOVERNANCE.md` / `ARCHITECTURE.md` 同步当前事实（83 scripts、app.js 4,377 行、19 个 owner 模块）。

### 待规划（持续有效，未排期）

- 默认自带几种换行 Tag，检测项目实际出现的种类，用户选定后项目内默认应用（用户预想，明确推迟到编辑功能稳定之后）。
- tag-projection 刷新路径 `data-label`/`title` 写入未转义的原始标签文本（无注入风险，仅 dataset 取值不一致），下轮随 pill 渲染统一收敛。

