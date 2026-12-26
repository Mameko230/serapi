# AGENTS.md

所有 agent 必须遵守本文件、`ARCHITECTURE.md`、`CONTEXT_STATE.md`，以及 [docs/README.md](docs/README.md) 按任务路由到的规则；触发后必须遵守对应权威文档，未触发的文档不必开工时预加载。

## 任务开始（触发路由）

始终先读本文件、`ARCHITECTURE.md`、`CONTEXT_STATE.md` 和 [docs/README.md](docs/README.md)（文档路由）；随后按任务读取：

| 触发 | 再读 |
|---|---|
| 修改代码、提交 PR | [docs/PR_COLLABORATION.md](docs/PR_COLLABORATION.md)（Scope lock / 最小验证 / 交接）；新建或修改模块、公开面或跨模块时读 [docs/MODULE_GOVERNANCE.md](docs/MODULE_GOVERNANCE.md) |
| 新增、修改或迁移守卫 | [docs/GUARD_STANDARD.md](docs/GUARD_STANDARD.md)、[docs/P0_GUARD_INDEX.md](docs/P0_GUARD_INDEX.md)、[docs/FEATURE_GUARD_INDEX.md](docs/FEATURE_GUARD_INDEX.md)、[docs/BUGS.md](docs/BUGS.md) |
| 触碰 P0 写回/确认/状态/换行 Tag/权限/隐私 | [docs/MUST_DO.md](docs/MUST_DO.md)、[docs/P0_GUARD_INDEX.md](docs/P0_GUARD_INDEX.md)、[docs/adr/README.md](docs/adr/README.md) 与相关 ADR |
| 写或改 ADR / C 类方案 | [docs/adr/README.md](docs/adr/README.md)、[docs/adr/template.md](docs/adr/template.md) |
| 多 agent、并行写入、任务卡、预算/停止、操作影响 | [docs/AGENT_PROTOCOL.md](docs/AGENT_PROTOCOL.md) |
| 需要固定执行核对清单 | [docs/AGENT_CHECKLIST.md](docs/AGENT_CHECKLIST.md)（执行辅助，不替代对应权威文档） |
| 发版、更新、签名 | [README.md](README.md#开发环境)、[electron/README.md](electron/README.md)、[docs/RELEASE_WINDOWS_PRERELEASE.md](docs/RELEASE_WINDOWS_PRERELEASE.md)、[docs/RELEASE_CHECKLIST.md](docs/RELEASE_CHECKLIST.md) 及当前版本说明 |
| 待发版变化或当前缺陷/限制 | [docs/UNRELEASED.md](docs/UNRELEASED.md)、[docs/BUGS.md](docs/BUGS.md)、[docs/LIMITATIONS.md](docs/LIMITATIONS.md)；历史证据只作追溯，不当现状 |

不要整篇加载 `HANDOFF.md`，不要全仓重读。

## Agent 任务协议（默认单写者）

- 非平凡改动先写清任务卡（见 [docs/AGENT_PROTOCOL.md](docs/AGENT_PROTOCOL.md)）；可由 agent 起草，放进 issue/PR 或任务说明，不要多处复制。
- **默认单写者**：主 agent 负责计划、集成和最终验证。仅当互不依赖的只读调查、独立复核、或接口已冻结且写集互不重叠的实现切片成立时才派子 agent；子 agent 不自合入、不扩范围、不改验收。详见 `docs/AGENT_PROTOCOL.md`。
- 同一失败门禁最多修 2 次，仍红就停；独立复核最多 3 轮；需要改验收、缺环境权限或范围升档时停手交回。达到验收即停，停手是合法交付。
- A/B/C 只描述变更边界，不代表操作安全；涉及真实数据、凭据、不可逆操作或外部写入时，先按 `docs/AGENT_PROTOCOL.md` 判断操作影响并取得所需批准、隔离/恢复证据。

## 先分级，再动手

- **A 类**：只改一个 owner module，不改模块公开面，不新增跨模块依赖，不碰公共模型/IPC/存储/写回语义，不在 `app.js` 加业务逻辑。
  直接做；结尾短 note：owner module、改动文件、触碰边界、P0、风险、测试。
- **B 类**：跨两个及以上模块，或新增/兼容扩展模块公开 API、event、跨模块依赖，或新增模块接线，但不违反红线。
  先给 2 个方案，默认推荐改动最小者；说明依赖方向、Source-of-truth module、失败归属和回滚方式。
- **C 类**：触碰 P0、canonical 模型、IPC、存储迁移、自动更新/外发数据、移除兼容层，破坏性修改既有公开 API/event 契约，或新增/删除模块边界、移动状态所有权。
  禁止直接改；先写 `docs/adr/NNNN-*.md`（proposed），等批准后再实现。

每次回答必须明确：**本次属于 A/B/C 哪一类**。

A/B/C 只定边界风险；所有 PR 还必须执行 **Scope lock** 与 **最小验证**，见 [docs/PR_COLLABORATION.md](docs/PR_COLLABORATION.md)。

## 不可违反的规则

1. 提交前跑 `python scripts/check_arch.py`、`python tests/run_all.py --full`、`cd electron && npm test`；rebase 后重跑。
2. 行为保持重构与功能/API 接线分开提交；一个 PR 一个主题，声明 Scope / Out of scope 并清理无关改动。
3. 接 memoQ 接口先查 `tests/fixtures/api/`；没有合成夹具时在代码/PR 标“待真机验证”，补 `docs/SMOKE.md` 编号；合成夹具标 `synthetic: true`，真实样本不入库。
4. 每个新功能/真机 bug 必须留守卫（离线回归或 `docs/SMOKE.md` 编号），并登记 `docs/BUGS.md`、`docs/FEATURE_GUARD_INDEX.md`；守卫选层按 `docs/GUARD_STANDARD.md`。
5. Windows Release 只构建 Windows 包；channel 由 `docs/release-evidence.json` 决定，P0 未真机复测不得 latest；细则见 `docs/RELEASE_WINDOWS_PRERELEASE.md`。
6. 真实 URL、项目/文档 GUID、项目名、账号、正文、注释一律脱敏，不进入提交、日志、截图或 fixture；数据流向按 `docs/PR_COLLABORATION.md` §12 声明，离开本机按 C 类先写 ADR。
7. 交付说明按 `docs/PR_COLLABORATION.md` §5；至少写改了什么、守卫在哪、待真机验证清单。
8. UI 字体/字号/颜色默认走 token（`--font-ui` / `--font-brand` / `--font-mono`、编辑器 `--font-src` / `--font-tgt`）；只有尺寸强绑定时才可局部显式并注明理由，字体审计见 `docs/FONT_AUDIT.md`。
9. TM/TB 修改后必须同时失效前端 hits cache 和 Engine raw hits cache（`invalidateHits`），切段或插入前强制重读。
10. 合入 `main` 的功能/修复/行为变更必须在同一 PR 更新 `docs/UNRELEASED.md`；`CHANGELOG.md` 和 Release notes 只在发版时整理。
11. PR-only：禁止直接 commit/push `main`；所有改动开 PR，由仓库主合并。
12. Scope lock 与 PR 元数据：保留并如实填写模板的 `变更分级`、`操作影响`、`最小验证`、`Docs impact`（既有 PR CI 解析；结构通过不等于分类正确）。
13. 最小验证：bug 修复必须有“修复前失败 / 修复后通过”证据，全量门禁仍必须全跑；PR `最小验证` 按 `docs/GUARD_STANDARD.md` 第 11 节分别写 `产物形态` 与 `外部环境`，证据不足只能写“已实现，待验证”。
14. **文档同步闭环（Documentation Closure）**：每个 commit/PR 检查并更新受影响的权威文档，PR 填 `Docs impact` 并说明验证方式；无文档影响时写 `Docs: no-impact — 原因`。细则见 `docs/PR_COLLABORATION.md` §11。
15. **守卫准则**：所有守卫的新增、修改、迁移按 [docs/GUARD_STANDARD.md](docs/GUARD_STANDARD.md)；行为优先、静态最小、先红后绿，不得弱化断言来过门。

token 纪律：A 类不展开架构；B 类最多两个方案；C 类才写 ADR。不要为了“优化架构”而重构；先证明没有违反红线。
