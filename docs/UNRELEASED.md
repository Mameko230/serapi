# 未发版变更

> 基线：`v2.3.5`
> 最后更新：2026-12-15
> 维护规则：**每个合入 `main` 的功能或修复，作者在同一个 PR 里加一条**。`CHANGELOG.md` 和 `docs/RELEASE_$ver.md` 只在发版时由 release manager 从本文件整理，不在这里写发布历史。

## 待发版摘要

- 重构：app.js 拆分——hits 详情渲染块（#167）、选择/剪贴板/插入路径块（#168）、Tag pill/f3 配对/runs 投影块（#169）、段列表渲染/虚拟窗口滑动块（#170）纯移动至新模块，零行为变化。

## 条目

| 状态 | 类型 | 标题 | PR / commit | 作者 | 真机/冒烟 |
|---|---|---|---|---|---|
| 已合并 | 重构 | app.js 拆分第一批：hits 详情渲染 → hits-detail.js（纯移动，B 类） | #167 | Kimi | 离线门禁全过（check_arch / 144/144 / electron 11 套） |
| 已合并 | 重构 | app.js 拆分第二批：选择/剪贴板/插入路径 → target-selection.js（纯移动，B 类） | #168 | Kimi | 离线门禁全过（check_arch / 144/144 / electron 11 套） |
| 已合并 | 重构 | app.js 拆分第三批：Tag pill/f3 配对/runs 投影 → tag-render.js（纯移动，B 类） | #169 | Kimi | 离线门禁全过（check_arch / 144/144 / electron 11 套） |
| 已合并 | 重构 | app.js 拆分第四批：段列表渲染/虚拟窗口滑动 → segment-list.js（纯移动，B 类） | #170 | Kimi | 离线门禁全过（check_arch / 144/144 / electron 11 套） |
| 已合并 | 重构 | app.js 拆分第五批a：远端补丁/虚拟块加载/引擎刷新 → engine-sync.js（纯移动，B 类，ADR-0012） | #171 | Kimi | 离线门禁全过（check_arch / 144/144 / electron 11 套） |
| 已合并 | 重构 | app.js 拆分第五批b：状态同步 glue + 选段 → segment-select.js（纯移动，B 类，ADR-0012） | #172 | Kimi | 离线门禁全过（check_arch / 144/144 / electron 11 套） |
| 已合并 | 重构 | app.js 拆分第六批a：Tag 规则 + 配置 UI → tag-profile-ui.js（纯移动，B 类） | #173 | Kimi | 离线门禁全过（check_arch / 144/144 / electron 11 套） |
| 已合并 | 重构 | app.js 拆分第六批b：编辑器渲染（codeRows/renderEditor 等 10 函数）→ editor-render.js（纯移动，B 类） | #174 | Kimi | 离线门禁全过（check_arch / 144/144 / electron 11 套） |
| 已合并 | 重构 | app.js 拆分第六批c：写回流程（hydrate/missingTagAttrs/writeFailureText/saveCurrentSegment）→ write-back.js（纯移动，B 类，P0 相邻） | #175 | Kimi | 离线门禁全过（check_arch / 144/144 / electron 11 套） |
| 已合并 | 重构 | app.js 拆分第六批d：筛选胶水（filterRun 控制器壳/filterView 包装/筛选事件监听）→ filter-glue.js（纯移动，B 类） | #176 | Kimi | 离线门禁全过（check_arch / 144/144 / electron 11 套） |
| 已合并 | 重构 | app.js 拆分第六批e-1：面板/对话框/caret/target-edit 胶水 → workspace-panels.js（纯移动，B 类） | #177 | Kimi | 离线门禁全过（check_arch / 144/144 / electron 11 套） |
| 已合并 | 重构 | app.js 拆分第六批e-2：启动胶水（bootWorkspace/boot/initHome/maybeRestoreSession 等）→ boot-glue.js（纯移动，B 类） | #178 | Kimi | 离线门禁全过（check_arch / 144/144 / electron 11 套）；CI ✅；待真机冒烟 |
| 已合并 | 修复 | E293：Tag pill 徽章文本污染编辑器文本提取（切走误报草稿 / 写回基线永不收敛 / 状态抖动回已编辑）——reconcile、写回 changed 检测、草稿落盘、E283 分歧比较统一改用 pill-aware 干净文本；旧污染按 runs 推导文本自愈 | #179 | Kimi | 离线门禁全过（check_arch / 144/144 / electron 11 套）；CI ✅；dev CDP 实测污染行自愈、干净行切走无误报；待真机复测状态流 |
| — | — | （2.3.5 条目已折入 CHANGELOG.md 与 docs/RELEASE_2.3.5.md，含 #157–#166 / E287–E292） | — | — | — |

## 详细记录

<!-- 发版时将此处内容整理到 CHANGELOG.md 与 docs/RELEASE_$ver.md，并清空待发版条目。-->

### 待规划（持续有效，未排期）

- 默认自带几种换行 Tag，检测项目实际出现的种类，用户选定后项目内默认应用（用户预想，明确推迟到编辑功能稳定之后）。
- tag-projection 刷新路径 `data-label`/`title` 写入未转义的原始标签文本（无注入风险，仅 dataset 取值不一致），下轮随 pill 渲染统一收敛。
