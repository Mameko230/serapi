# 设计与技术规范

本目录是**当前有效**专题规范、领域设计、性能与评测的唯一归处；入口与文档分层规则见 [docs/README.md](../README.md)。已完成的历史计划、旧原型与旧规范放 `docs/archive/`，不在本目录保留第二份正文。

| 主题 | 文档 |
|---|---|
| memoQ Bridge 稳定契约、DOM adapter contract | [BRIDGE_CONTRACT.md](BRIDGE_CONTRACT.md)、[bridge/adapter-contract.json](../../bridge/adapter-contract.json) |
| 全文操作（过滤/查找替换/相似/状态刷新/写回） | [FULL_DOCUMENT_OPS.md](FULL_DOCUMENT_OPS.md) |
| 性能、虚拟列表、长任务与评测 | [PERFORMANCE.md](PERFORMANCE.md) |
| 动效 token 与降级规则 | [MOTION.md](MOTION.md) |
| Tag 视觉/交互规范与 profile 设计 | [UI_TAG_SPEC.md](UI_TAG_SPEC.md)、[TAG_PROFILE_DESIGN.md](TAG_PROFILE_DESIGN.md) |
| Workspace 顶栏、三栏拖拽、右栏页签与 TM 差异阅读 | [WORKSPACE_CHROME.md](WORKSPACE_CHROME.md) |
| i18n、任务列表 API、跨平台 parity | [i18n.md](i18n.md)、[TASK_LIST_API.md](TASK_LIST_API.md)、[ELECTRON_PARITY.md](ELECTRON_PARITY.md) |
| 开发坑位、口味与需求对照 | [DEV_PITFALLS_AND_TASTE.md](DEV_PITFALLS_AND_TASTE.md)、[历史需求对照（归档）](../archive/legacy-entry/REQUIREMENTS_AND_PROCESS_COMPARISON_2026-12-04.md) |
| 安全与隐私审计（2026-12-26，P1 修复与残余 P2 风险） | [SECURITY_PRIVACY_AUDIT_2026-12-26.md](SECURITY_PRIVACY_AUDIT_2026-12-26.md) |

修订规则：规范正文只改本目录对应文档；历史决策只在 `docs/adr/` 追加/修订，已废弃计划只移 `docs/archive/`，不得复制成第二份“当前规范”。测试/脚本按路径读取的治理入口、账本与发布约束保留 `docs/` 根目录（见根目录入口表）。
