## 基线与分叉点

<!-- 目的：让 reviewer 一眼看出补丁是否打在最新代码上；落后 >10 个提交请先 rebase，否则补丁与语义都会失效。 -->

- 分叉点 commit：`<sha>`
- 提交时 base tip：`<sha>`
- 落后提交数：`<git rev-list --count <base>..HEAD>`
- [ ] 已 rebase 到最新 base（冲突重点文件已逐个复核，不只是「能 apply」）

## 变更说明

<!-- 一句话说明本 PR 做了什么；如为重构，请写明“行为保持” -->

## 未发版记录

> 合入 `main` 的功能/修复必须在这里留痕；`CHANGELOG.md` 只在发版时更新。

- [ ] 已在 `docs/UNRELEASED.md` 增加本次变更条目（类型、摘要、PR/commit、作者、守卫、待真机）

## 守卫

- [ ] 新增/修改了回归测试：`tests/...`
- [ ] 或已写入 `docs/SMOKE.md` 冒烟编号：`N...`
- [ ] 已在 `docs/BUGS.md` 登记（如为 bug）
- [ ] 新增的平台分支已落在可 `node` 直跑的纯函数里（`docs/AGENT_CHECKLIST.md` 第 7 节）

## 三层门禁

- [ ] L0：`python tests/run_all.py --full` 通过
- [ ] L1：`tests/test_packaging.py` 通过；新增 JS/CSS/资源已加入打包清单
- [ ] L2：涉及真机行为时，已在打包安装包上按 `docs/SMOKE.md` 跑过并记录；未跑已在交付说明列出“待用户真机”

## macOS 贡献者验证

> macOS 不在本仓库 PR CI runner 上跑；涉及 macOS 行为时，请按 [docs/RELEASE_MACOS.md](docs/RELEASE_MACOS.md) 在本机验证并贴回执。

- [ ] 本次不涉及 macOS 行为
- [ ] 已在本机跑 `cd electron && npm test`
- [ ] 已在本机跑 `npm run dist:mac`（或说明为何不适用）
- [ ] 已按 SMOKE macOS 项做最低冒烟，结果已贴在本 PR


## 隐私与边界

- [ ] 未提交真实 URL / GUID / 项目名 / 文档名 / 账号 / 正文 / 注释
- [ ] 写操作经过 `WritePolicy`；未新增未经真机验证的结构写 UI
- [ ] 已同步 `docs/UNRELEASED.md` / `docs/LIMITATIONS.md`（如涉及行为或边界）

## 待真机验证

<!-- 没有就写“无” -->
