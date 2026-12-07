# Context State

> 换 agent / 压缩上下文时先读这里，再看 `ARCHITECTURE.md`、`AGENTS.md` 和相关 ADR。  
> 这是事实快照，不是路线图；最近变更见 `docs/UNRELEASED.md`。

- 更新时间：2026-12-07
- 分支：`refactor/workspace-modules`（从 `main` reset）
- 最近提交：`24b5dd6`（target-caret 几何行为测试）
- 当前目标：完成 app.js / bridge 的真正模块化；**详细交接见 `docs/MODULARIZATION_HANDOFF.md`**
- 工作分支：`refactor/workspace-modules`（当前含 8e3c0d8）、`refactor/bridge-modules`（待从最新 main reset）

## 验证状态

```text
python tests/run_all.py --full    115/115 passed
Electron contracts                10/10 passed
python scripts/check_arch.py      PASS（治理文件 + 快速门禁）
```

## 当前架构事实

- workspace 模块图：`electron/workspace/module-graph.json`（64 scripts）；`app.js` 7,998 行。
- 已抽 workspace 模块：clipboard/hits/filter/qa/term/similar/settings/confirm/editor-insert/f9/hit-insert/editor-input/editor-actions/onboarding-tour/update-center/assets-core/asset-capture/assets-panel/settings-word-limits/font-settings/window-background/jump-dialog/settings-actions/tag-rules-editor/similar-overlay/overlay-bindings/home-view/concordance-view/punctuation-core/punctuation-view/task-picker/target-caret/target-edit/document-switch/workspace-splitter/engine-events/ui-config/workspace-preferences/filter-native/hit-menu/filter-run/segment-detail/status-sync/page-meta/virtual-block 等，完整列表见 `docs/MODULARIZATION_HANDOFF.md`。
- bridge 图：38 scripts；`registry.js` 按真实 requires 启动；`comments.js`/`tag_identity.js`/`symbols.js`/`lint.js`/`terms_model.js`/`editor_state.js`/`row_status.js`/`editor_detect.js`/`row_fetch.js`/`legacy_api.js`/`page_helpers.js`/全部 37 个非入口模块已通过 registry `exports` 导出，仅 `bridge.js` 入口仍用 `window.__md*`；打包产物只带 `bridge/bundle.js`，main 直接注入；ESM 源码尚未迁移。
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

- Round 50 最终状态：离线门禁全绿（115/115、contracts 10/10、check_arch PASS）；P0 真机 E224 部分执行（见下），分支未推送/未开 PR。详见 `docs/MODULARIZATION_HANDOFF.md` 第八节。

- 2026-12-07 真机冒烟（E224 部分）：bridge/过滤/跳转/浮层/target 编辑/无修改保存/锁定拦截/写回确认拒绝通过；发现 `targetCaretController` 未声明（已修 `2e1f9ad`）与“Enter 换行 + Tag 写回失败”（待处理）。测试文档第 4/5 段被修改，建议从 memoQ 历史恢复；dev 已停止。

- 2026-12-07：Enter+Tag 写回已修复（`ae2029b`）并在真实测试文档复测通过；测试段内容已回写备份，状态仍 edited，需在 memoQ 历史恢复。
