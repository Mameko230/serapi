# Context State

> 换 agent / 压缩上下文时先读这里，再看 `ARCHITECTURE.md`、`AGENTS.md` 和相关 ADR。  
> 这是事实快照，不是路线图；最近变更见 `docs/UNRELEASED.md`。

- 更新时间：2026-12-08
- 分支：`main` `d84cce0`（模块治理 #55/#56/#57/#58 已合入；`refactor/bridge-modules` / `refactor/workspace-modules` 保留）
- 最近提交：`d84cce0`（CSS 模块分段/字体审计；上一提交 `3a1b263` 模块契约守卫）
- 当前目标：按模块推进功能；先读 **`docs/MODULE_GOVERNANCE.md` / `docs/MODULE_OWNERSHIP.md`**，模块化历史交接见 `docs/MODULARIZATION_HANDOFF.md`
- 工作分支：模块化内容已在 `main`；两个 `refactor/*` 分支保留，不删除。

## 验证状态

```text
python tests/run_all.py --full    118/118 passed
Electron contracts                11/11 passed
python scripts/check_arch.py      PASS（治理文件 + 快速门禁）
```

## 当前架构事实

- workspace 模块图：`electron/workspace/module-graph.json`（64 scripts）；`app.js` 7,996 行；bridge 38/38 ESM 源 + 预构建 bundle。
- 已抽 workspace 模块：clipboard/hits/filter/qa/term/similar/settings/confirm/editor-insert/f9/hit-insert/editor-input/editor-actions/onboarding-tour/update-center/assets-core/asset-capture/assets-panel/settings-word-limits/font-settings/window-background/jump-dialog/settings-actions/tag-rules-editor/similar-overlay/overlay-bindings/home-view/concordance-view/punctuation-core/punctuation-view/task-picker/target-caret/target-edit/document-switch/workspace-splitter/engine-events/ui-config/workspace-preferences/filter-native/hit-menu/filter-run/segment-detail/status-sync/page-meta/virtual-block 等，完整列表见 `docs/MODULARIZATION_HANDOFF.md`。
- bridge 图：38 scripts；38/38 ESM 源经 `electron/bridge-esm.js` 构建为经典 bundle；`registry.js` 按真实 requires 启动，非入口模块通过 registry `exports` 导出；生产包只带 `bridge/bundle.js`，main 直接注入。
- 模块治理：`docs/MODULE_GOVERNANCE.md` 定义 owner/公开面/状态所有权/模块改动协议；`docs/MODULE_OWNERSHIP.md` + `docs/module-owners.json` 登记 8 个高风险模块；`tests/test_module_contract.py` 守卫 owner/测试/冒烟/依赖，`tests/test_architecture_limits.py` 锁定 app.js 7,996 行组合根预算。
- workspace 领域核心：`tag-core`、`async-core`、`row-core`、`editor-dom-core`、`persistence-core`、`cache-core`、`error-core`、`store-core`。
- 状态：`state`、`segments`、`hits`、hits loading/error/epoch、`qaIssues`、filter 状态由 store 接管；读取已有 selector。
- 异步：QA、hits、detail、context 均有 generation gate。
- Bridge：旧编辑器适配已退役；`segment_view` 显式依赖 `tagIdentity`。
- 持久化：草稿 v2、Tag rules v2、sidecar config v2。
- P0：离线守卫齐全；真实写回/确认仍按仓库约定“待真机验证”。

## 最近的冒烟修复

- 锁定行：左栏锁定标记 + 只读 editor + F9/Enter/粘贴/撤销拦截。
- Tag copy/paste：document 级 copy 监听，保留 `data-tag-id`，paste 经 registry 重建。
- TM/TB 假失败：store slice 合并 defaults，修复 `filterConditions.map`。
- F9 后标点重复：IME composition 期间延后 DOM 归一化，待真机复测。

## 已知未完成/后续

- Tag copy 已支持 target/source pill、document 捕获和 token cache；仍待真实键盘复测。若是从 memoQ 原生编辑器跨页面复制，不在当前修复范围。
- F9 后标点重复需要真实中文输入法复测。
- store 写路径仍用兼容 setter，后续逐步 action 化。
- source Tag 鼠标拖选已加 CSS/covered 样式，checkpoint 冒烟通过。
- 待修（模块化后）：复制 Tag 的编号偶发与原文不一致；复制后短时显示 `mq:rxt`。见 BUGS/SMOKE E223。
- app 仍剩：filter run 等；目标 < 8k，不靠抬 cap。
- bridge 仍剩：31 个 `window.__md*` 模块、build-time bundle、ESM/显式 import。
- workspace-contract 静态断言迁移、BUGS/SMOKE_RESULTS 归档未完成。
- `legacy_api.js` / QTermService 仅作为新版术语 REST 的服务层 fallback，不是旧编辑器 DOM 适配。
- 下一次继续前先读 `docs/MODULARIZATION_HANDOFF.md`；workspace 分支保留 8e3c0d8，bridge 分支再从最新 main reset。

## 当前治理文件

```text
ARCHITECTURE.md
CONTEXT_STATE.md
AGENTS.md
docs/adr/0001-0004
scripts/check_arch.py
.github/pull_request_template.md
.github/CODEOWNERS
```

- 2026-12-07 最新 main：模块化 #49 与清理 #50 已合入；离线 115/115、contracts 10/10、check_arch PASS。E1–E223 历史冒烟按 PASS/PARTIAL/SKIP 记录于 `docs/SMOKE_RESULTS.md`；E11–E83 历史归档未逐条重跑。

- 2026-12-07 E224 部分：bridge/过滤/跳转/浮层/target 编辑/无修改保存/锁定拦截/写回确认拒绝通过；`targetCaretController`、Enter+Tag 写回已修；测试文档状态需历史恢复。

- 2026-12-07：Enter+Tag 写回已修复 `ae2029b`，真机复测通过；E225/E226 交互修复 `0bfcdba`/`4a6ae02`/`183a4eb` 均已合入 main。
