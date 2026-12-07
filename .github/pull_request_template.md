## 基线与分叉点

- 分叉点 commit：`<sha>`
- 提交时 base tip：`<sha>`
- 落后提交数：`git rev-list --count <base>..HEAD`
- [ ] 已 rebase 到最新 base（冲突逐文件复核）

## 关联

- Closes / Refs：

## 改动范围

- Scope：
- Out of scope：
- [ ] 未修改 Scope 外文件
- [ ] 一个 PR 只做一个主题
- 文件数 / 净行数：
- [ ] 超过 10 文件或 400 行净改动：已说明不能拆的原因，并由仓库主确认

## 变更分级

- [ ] A 类：单模块局部改动，未触碰公共模型/IPC/存储/写回语义
- [ ] B 类：跨模块或新增依赖，未违反红线（说明两个方案和选择理由）
- [ ] C 类：触碰 P0/canonical/IPC/存储迁移/兼容层（已写 `docs/adr/NNNN-*.md` 并获批）

## 变更说明

一句话说明本 PR 做了什么；重构请写明“行为保持”。

## 边界与依赖

- 是否跨边界：是/否
- 触碰边界：workspace / bridge / sidecar / electron host / persistence / IPC / P0
- 是否新增跨层依赖：
- 是否新增 IPC/Engine API：
- 是否修改 canonical Tag/Segment/store：
- 是否修改持久化 schema：
- 回滚方式：

## ADR

- [ ] 不需要 ADR（A 类）
- [ ] 已更新/新增 ADR：`docs/adr/NNNN-*.md`
- [ ] ADR 状态为 `accepted` 后才合入 C 类

## 未发版记录

- [ ] 已在 `docs/UNRELEASED.md` 增加条目（类型、摘要、作者、守卫、待真机）

## 守卫

- [ ] 新增/修改回归测试：`tests/...`
- [ ] 或已写 `docs/SMOKE.md` 冒烟编号：`N...`
- [ ] 已在 `docs/BUGS.md` 登记（如为 bug）
- [ ] 已在 `docs/FEATURE_GUARD_INDEX.md` 登记
- [ ] 新版平台分支已落到 `node` 可直跑的纯函数（见 `docs/AGENT_CHECKLIST.md`）

## 门禁

- [ ] `python scripts/check_arch.py`
- [ ] `python tests/run_all.py --full`
- [ ] `cd electron && npm test`
- [ ] 新增 JS/CSS/资源已加入打包清单

## 最小验证

- 命令：
- 修复前失败证据：
- 修复后通过证据：

## 隐私与真机

- [ ] 未提交真实 URL / GUID / 项目名 / 文档名 / 账号 / 正文 / 注释
- [ ] 写操作经过 `WritePolicy`；无未验证的结构写 UI
- [ ] 涉及真实行为时已按 `docs/SMOKE.md` 验证；未跑已列“待真机”
- [ ] 涉及真实写回时已记录测试段范围，并恢复内容/状态；未恢复项已写明
- [ ] 临时 CDP/perf/备份文件已清理

## 待真机验证

<!-- 没有就写“无” -->
