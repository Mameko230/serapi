# Context State

> 换 agent / 压缩上下文时先读这里，再看 `ARCHITECTURE.md`、`AGENTS.md` 和相关 ADR。  
> 这是事实快照，不是路线图；最近变更见 `docs/UNRELEASED.md`。

- 更新时间：2026-12-07
- 分支：`main`
- 最近提交：以 `git log -1` 为准（本次为治理提交，之前是 `db29844` Tag copy 修复）
- 当前目标：把架构约束、ADR、任务分级和自动门禁固化到仓库；不改变运行时行为。

## 验证状态

```text
python tests/run_all.py --full    83/83 passed
Electron contracts                10/10 passed
python scripts/check_arch.py      PASS（治理文件 + 6 个快速门禁）
```

## 当前架构事实

- workspace 模块图：`electron/workspace/module-graph.json`（30 scripts），source/target Tag 剪贴板已抽到 `clipboard-core.js`。
- bridge 图：`bridge/module-graph.json` 已为全部 37 个依赖模块声明 requires，`hits.js` 先于 `hits_api.js`；注入由 `bridge/registry.js` 按图启动；`comments.js`/`tag_identity.js` 已通过 registry `exports` 导出，bridge.js 用 require 获取。

- workspace 领域核心：`tag-core`、`async-core`、`row-core`、`editor-dom-core`、`persistence-core`、`cache-core`、`error-core`、`store-core`。
- 状态：`state`、`segments`、`hits`、hits loading/error/epoch、`qaIssues`、filter 状态由 store 接管；读取已有 selector。
- 异步：QA、hits、detail、context 均有 generation gate。
- Bridge：38 个脚本，旧编辑器适配已退役；`module-graph.json` 有分组和 `requires`；`segment_view` 显式依赖 `tagIdentity`。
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
- bridge 真正打包、workspace-contract 静态断言继续迁移、BUGS/SMOKE_RESULTS 归档未完成。
- `legacy_api.js` / QTermService 仅作为新版术语 REST 的服务层 fallback，不是旧编辑器 DOM 适配。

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
