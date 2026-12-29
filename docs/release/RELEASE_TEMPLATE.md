# Serapi X.Y.Z

## 更新摘要

- 面向用户的一句话变化；
- 面向用户的第二项变化；
- 需要用户知道的行为变化或迁移提示。

> “更新摘要”会直接显示在应用内更新弹窗中，保持 2–5 条、短句、无内部编号。
> 写入 `docs/release-evidence.json` 的 `notes` 时使用同样的 Markdown 列表（每行 `- `）与空行排版，不要写 `## ` 二级标题。
> Release body 的其余部分仍可写详细验证、限制和安装包校验。

## 重点变化

### 功能

- …

### 修复

- …

### 已知限制

- …

## 验证

- 全量离线：N/N passed
- Electron contracts：N/N passed
- 真机/冒烟：`docs/SMOKE_RESULTS.md`
- 守卫：`electron/tests/workspace-contract.js`、`docs/BUGS.md`

## 安装包

- Windows Setup：`Serapi-Setup-X.Y.Z.exe`
