# 未发版变更

> 基线：`v2.3.7`
> 最后更新：2026-12-16
> 维护规则：**每个合入 `main` 的功能或修复，作者在同一个 PR 里加一条**。`CHANGELOG.md` 和 `docs/RELEASE_$ver.md` 只在发版时由 release manager 从本文件整理，不在这里写发布历史。

## 待发版摘要

- E302 深段记忆暂态 total 丢失修复（B 类）
- E303 文档切换事务与旧选择隔离（C 类）
- E303 离线守卫与真机步骤已登记
- E284 IME compositionstart 根目标保护修正（待真机）

## 条目

| 状态 | 类型 | 标题 | PR / commit | 作者 | 真机/冒烟 |
|---|---|---|---|---|---|
| — | — | （2.3.7 条目已折入 CHANGELOG.md 与 docs/RELEASE_2.3.7.md，含 #181–#197 / E294–E302） | — | — | — |
| 本 PR | B 类修复 | E302 深段记忆暂存 total 不误清并退避重试 | 本 PR | agent | dev 通过；待真机 E302 |
| 本 PR | C 类修复（ADR-0014） | E303 文档切换事务与旧选择隔离：engine-sync 切换锁/代次、任务期望 total、选择闸门、虚拟块/远端补丁隔离 | 本 PR | agent | dev 通过；待真机 E303 |
| 本 PR | B 类修复 | E284 IME 组合保护：contenteditable 根上的 compositionstart 也能置位，远端更新推迟到组合结束 | 本 PR | agent | 合成事件通过；真实 IME 待真机 |

## 详细记录

<!-- 发版时将此处内容整理到 CHANGELOG.md 与 docs/RELEASE_$ver.md，并清空待发版条目。-->

### 待规划（持续有效，未排期）

- 默认自带几种换行 Tag，检测项目实际出现的种类，用户选定后项目内默认应用（用户预想，明确推迟到编辑功能稳定之后）。
- tag-projection 刷新路径 `data-label`/`title` 写入未转义的原始标签文本（无注入风险，仅 dataset 取值不一致），下轮随 pill 渲染统一收敛。
