# 未发版变更

> 基线：`v2.2.2` / `b8dbc78`
> 最后更新：2026-12-04
> 维护规则：**每个合入 `main` 的功能或修复，作者在同一个 PR 里加一条**。`CHANGELOG.md` 和 `docs/RELEASE_$ver.md` 只在发版时由 release manager 从本文件整理，不在这里写发布历史。

## 待发版摘要

- 同一文档的 TM 命中显示“跳转”；跳转后左栏保留原段/跳转段对比，可一键恢复原左栏。
- 上下方向键跳过 source-only scaffold 行，减少切行/切段误跳。

## 条目

| 状态 | 类型 | 标题 | PR / commit | 作者 | 真机/冒烟 |
|---|---|---|---|---|---|
| 待发版 | feat | 同一文档 TM 命中跳转与左栏对比 | 702cf19 | lead | E177 待验 |
| 待发版 | fix | 上下键跳过 source-only 行 | 702cf19 | lead | E178 待验 |

## 详细记录

### feat: 同一文档 TM 命中跳转与左栏对比（702cf19）

- 改了什么：TM 命中带 `documentName` 时显示“跳转”；先按原文/译文匹配当前文档段，必要时按需读全文语料；跳转后左栏显示“原段/跳转段”对比卡。
- 恢复：对比卡提供“恢复原左栏”，回到查询前段、行和段列表滚动位置。
- 边界：只在 `hit.doc` 与当前文档名相同的时候显示；不自动插入、不改写、不抢当前编辑草稿。
- 守卫：`tests/test_hits.js`、sidecar-contract、workspace-contract；SMOKE E177。
- 待真机：真实 memoQ TM 的 `documentName` 字段、重复句、跨窗口。

### fix: 上下键跳过 source-only 行（702cf19）

- 改了什么：`moveTargetCaret` 持续向方向键方向找下一个可编辑 `.target-text`，跳过 `.source-only` scaffold 行；没有可编辑行时才进入相邻段。
- 行为影响：原文比译文多行时，上下键不再把 source-only 行当段边界。
- 守卫：workspace-contract；SMOKE E178。
- 待真机：折行、原文多行/译文单行、段首段尾连续按上下键。

## 贡献者填写模板

```markdown
| 待发版 | feat/fix/perf/docs | 一句话标题 | `PR #` / `commit` | 作者 | E编号/无 |
```

并在“详细记录”补：改了什么、用户可见影响/P0 影响、守卫、待真机、需要同步的文档。

## Release manager 收尾

发版时：

1. 从本文件整理 `## 待发版摘要` 到 `docs/RELEASE_$ver.md`；
2. 把用户可见条目移入 `CHANGELOG.md` 的对应版本；
3. 清空本文件的待发版条目，保留模板；
4. 更新 `HANDOFF.md` 的当前版本、Release 和待真机；
5. 确认 `tests/test_release_ready.py` 通过。
