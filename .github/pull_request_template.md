<!-- `变更分级`、`操作影响`、`Docs impact` 会被 CI 解析：保留小节/字段名，并替换占位内容。 -->

## 基线与分叉点

- 分叉点 commit：`<sha>`
- 提交时 base tip：`<sha>`
- 落后提交数：`git rev-list --count <base>..HEAD`
- [ ] 已 rebase 到最新 base（冲突逐文件复核）

## 关联

- Closes / Refs：

## 模块

- Module(s)：
- Source-of-truth module：
- Writable modules：
- Read-only modules：
- 公开 API / event / 跨模块依赖变化：无 / 有（说明）
- app.js 行数变化：0 / +N / -N（原因：）
- [ ] 功能逻辑落在 owner module，`app.js` 只做组合根/wiring
- [ ] 未修改 Source-of-truth module 之外的状态所有权

## 改动范围

- Scope：
- Out of scope：
- [ ] 未修改 Scope 外文件
- [ ] 一个 PR 只做一个主题
- 文件数 / 净行数：
- [ ] 超过 10 文件或 400 行净改动：已说明不能拆的原因，并由仓库主确认

## 变更分级

- [ ] A 类：只改一个 owner module，未改公开面/跨模块依赖，未碰公共模型/IPC/存储/写回语义，未在 `app.js` 加业务逻辑
- [ ] B 类：跨两个及以上模块，或新增/兼容扩展公开 API/event/跨模块依赖，未违反红线（说明两个方案和选择理由）
- [ ] C 类：触碰 P0/canonical/IPC/存储迁移/兼容层，破坏性修改既有公开契约，或新增/删除模块边界、移动状态所有权（已写 `docs/adr/NNNN-*.md` 并获批）

## 操作影响（独立于 A/B/C）

- 操作影响：无持久副作用 / 本地可逆 / 真实外部写入 / 不可逆（多个动作取最高）
- [ ] 如含真实外部写入或不可逆：已取得用户明确授权或具名人类批准，写明批准的基线/范围、隔离或备份/恢复证据；不可逆动作须写明不可逆性与为何必须执行（不适用写 N/A）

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

## 数据流向

- 读取的数据：项目正文 / 注释 / 账号 / URL / GUID / 本地文件 / 无
- 数据是否离开本机受控环境：否 / 是（目的地：）
- 是否新增网络目的地：
- 是否写入本地文件 / localStorage / profile：
- 日志是否可能包含正文或敏感字段：
- [ ] 默认无遥测、无自动上传、无第三方 API；新增外发目的地已按 C 类写 ADR
- [ ] 日志/截图/测试数据已脱敏

## ADR

- [ ] 不需要 ADR（A/B 类；B 类兼容扩展在 PR 说明兼容策略）
- [ ] 已更新/新增 ADR：`docs/adr/NNNN-*.md`
- [ ] ADR 状态为 `accepted` 后才合入 C 类

## 未发版记录

- [ ] 已在 `docs/UNRELEASED.md` 增加条目（类型、摘要、作者、守卫、待真机）

## 守卫

- [ ] 新增/修改回归测试：`tests/...`
- [ ] 模块测试文件：`tests/test_<module>.js` / `electron/tests/<module>-contract.js`
- [ ] 跨模块功能有集成测试或明确 SMOKE 编号
- [ ] 或已写 `docs/SMOKE.md` 冒烟编号：`N...`
- [ ] 已在 `docs/BUGS.md` 登记（如为 bug）
- [ ] 已在 `docs/FEATURE_GUARD_INDEX.md` 登记
- [ ] 新版平台分支已落到 `node` 可直跑的纯函数（见 `docs/AGENT_CHECKLIST.md`）
- [ ] 守卫按 `docs/GUARD_STANDARD.md` 选层：能行为测试的已行为化（执行真实生产代码）；静态仅用于接线/边界/策略/构建且最小、可辨红
- [ ] 行为守卫已做红验证（P0/bug：修复前失败、修复后通过）
- [ ] 新增静态 pin 已写明不能行为化的理由；删除/迁移的静态已给出等价行为覆盖

## 门禁

- [ ] `python scripts/check_arch.py`
- [ ] `python tests/run_all.py --full`
- [ ] `cd electron && npm test`
- [ ] 新增 JS/CSS/资源已加入打包清单

## 最小验证

- 产物形态：OFFLINE / DEV / PACKAGED / INSTALLED（见 `docs/GUARD_STANDARD.md` 第 11 节）
- 外部环境：SYNTHETIC / REAL_EXTERNAL（同上）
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

## Docs impact（文档同步闭环）

- Docs impact：已更新（列出权威文档/账本/守卫索引） / Docs: no-impact — 原因：
- [ ] 行为/P0、API/架构/模块、测试/发布流程、UI 设计规范的受影响权威源已同步
- [ ] 移动/重命名/删除文档：引用、索引、taxonomy/allowlist、归档映射已同步，无皮套文件
- [ ] 当前状态/计数/版本/ADR/测试数已刷新或改为链接/命令来源
- [ ] 历史材料已标注归档/暂停/仅追溯和现役替代入口
- [ ] 相关文档/链接/taxonomy/governance/release 守卫已运行
- [ ] 无文档影响时已在 commit/PR 写 `Docs: no-impact — 原因`
