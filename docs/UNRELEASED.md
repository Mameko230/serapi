# 未发版变更

> 基线：`v2.3.6`
> 最后更新：2026-12-16
> 维护规则：**每个合入 `main` 的功能或修复，作者在同一个 PR 里加一条**。`CHANGELOG.md` 和 `docs/RELEASE_$ver.md` 只在发版时由 release manager 从本文件整理，不在这里写发布历史。

## 待发版摘要

（无）

## 条目

| 状态 | 类型 | 标题 | PR / commit | 作者 | 真机/冒烟 |
|---|---|---|---|---|---|
| 已合入 | chore | 守卫账本同步：失效断言校正、行数预算统一、owner 账本补登 | #TBD | agent | 离线守卫全过；无运行时语义变化，无真机项 |
| — | — | （2.3.6 条目已折入 CHANGELOG.md 与 docs/RELEASE_2.3.6.md，含 #167–#179 / app.js 模块化拆分 + E293） | — | — | — |

## 详细记录

<!-- 发版时将此处内容整理到 CHANGELOG.md 与 docs/RELEASE_$ver.md，并清空待发版条目。-->

### #TBD 守卫账本同步（B 类）

- 校正 `electron/tests/workspace-contract.js` 失效断言：detail 切片起点终点统一用 `segmentDetail`，此前终点误用 `app` 导致检查对象恒为假空。
- 新增 `tests/architecture_budget.py` 作为行数预算唯一源（bridge 650 / app.js 4500 / workspace-contract 1200）；`test_architecture_limits.py` 与 `test_module_contract.py` 改为 import，app.js 上限由 7996 降至 4500（仍高于当前 4,377 行，只收紧不放宽）。
- `module-graph.json` 如实登记 `engine-sync.js` → `local-edit-state.js` 依赖；`local-edit-state.js` 由 domain 组前移到 core 组 `engine-sync.js` 之前，`index.html` 脚本顺序同步（仅定义顺序，无行为变化）。
- `module-owners.json` / `MODULE_OWNERSHIP.md` 补登 4 个高风险模块：write-back、engine-sync、local-edit-state、segment-select；顺手修正 bridge-read 测试引用 `test_direct_write.py` → `test_direct_write.js`。
- `docs/SMOKE.md` 补登 E284–E293（只登记既有事实并标明待真机项，不改写历史结论）；`CONTEXT_STATE.md` / `MODULE_GOVERNANCE.md` / `ARCHITECTURE.md` 同步当前事实（83 scripts、app.js 4,377 行、19 个 owner 模块）。

### 待规划（持续有效，未排期）

- 默认自带几种换行 Tag，检测项目实际出现的种类，用户选定后项目内默认应用（用户预想，明确推迟到编辑功能稳定之后）。
- tag-projection 刷新路径 `data-label`/`title` 写入未转义的原始标签文本（无注入风险，仅 dataset 取值不一致），下轮随 pill 渲染统一收敛。

