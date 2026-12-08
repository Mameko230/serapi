# 未发版变更

> 基线：`v2.3.0`
> 最后更新：2026-12-08
> 维护规则：**每个合入 `main` 的功能或修复，作者在同一个 PR 里加一条**。`CHANGELOG.md` 和 `docs/RELEASE_$ver.md` 只在发版时由 release manager 从本文件整理，不在这里写发布历史。

## 待发版摘要

- 暂无。

## 条目

| 状态 | 类型 | 标题 | PR / commit | 作者 | 真机/冒烟 |
|---|---|---|---|---|---|
| 待发版 | fix | 修复 2.3.0 安装版连接 memoQ 后 noteEngineNavigation TDZ，工作区不打开 | PR #61 / 5084899 | lead | E247 待真机 |

## 详细记录

<!-- 发版时将此处内容整理到 CHANGELOG.md 与 docs/RELEASE_$ver.md，并清空待发版条目。 -->

### fix: 2.3.0 安装版连接 memoQ 后无工作区（待提交）

- 根因：`did-finish-load` 回调调用 `noteEngineNavigation` 时，`const noteEngineNavigation` 尚未初始化，主进程抛 TDZ ReferenceError；route/document 事件未发出，工作区停在 home。
- 改了什么：改为函数声明（提升）；host contract 禁止回退为 const。
- 守卫：`electron/tests/host-contract.js`；SMOKE E247。
- 真机：修复后安装包 `Serapi-Setup-2.3.0-fix1.exe` 已构建；待安装复测，当前不得写成“已修复”。

## 贡献者填写模板

```markdown
| 待发版 | feat/fix/perf/docs | 一句话标题 | `PR #` / `commit` | 作者 | E编号/日期 |
```

并在“详细记录”补：改了什么、用户可见影响、P0 影响、守卫、待真机、需要同步的文档。

## Release manager 收尾

发版时：

1. 从本文件整理 `## 待发版摘要` 到 `docs/RELEASE_$ver.md`；
2. 把用户可见条目移入 `CHANGELOG.md` 的对应版本；
3. 清空本文件的待发版条目，保留模板；
4. 更新 `HANDOFF.md` 的当前版本、Release 和待真机。
