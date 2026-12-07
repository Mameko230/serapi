## 基线与分叉点

- 分叉点 commit：`<sha>`
- 提交时 base tip：`<sha>`
- 落后提交数：`git rev-list --count <base>..HEAD`
- [ ] 已 rebase 到最新 base（冲突逐文件复核）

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

## 隐私与真机

- [ ] 未提交真实 URL / GUID / 项目名 / 文档名 / 账号 / 正文 / 注释
- [ ] 写操作经过 `WritePolicy`；无未验证的结构写 UI
- [ ] 涉及真实行为时已按 `docs/SMOKE.md` 验证；未跑已列“待真机”

## 待真机验证

<!-- 没有就写“无” -->
