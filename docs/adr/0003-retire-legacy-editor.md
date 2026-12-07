# ADR-0003: 退役旧编辑器适配

- Status: accepted
- Owner: maintainer
- Date: 2026-12-07
- Supersedes: none

## Context

旧版 `Translation.aspx` 适配依赖自绘 grid、Angular scope、隐藏 input 和旧 DOM；memoQ 即将停止该路径。维护两套适配会让 bridge 加载顺序、测试 fixture、旧 API fallback 和 UI 能力判断持续膨胀。

## Decision

- `detectEditor()` 只识别新版 `/memoqweb/editor/`；
- 删除 `old_editor.js`、`old_rows.js`、`row_list_old.js` 及旧测试/fixture；
- bridge 脚本固定为 38 个；
- capabilities/page/filter/concordance/hits/segment 信息只走新版 API；
- `legacy_api.js` 仅保留为**新版术语 REST 不可用时的服务层 fallback**，不恢复旧编辑器 DOM 适配。

## Consequences

- 旧编辑器用户不再被支持；Release notes 必须明确写出；
- bridge 行数和加载顺序风险下降；
- 后续若要恢复旧编辑器，必须新 ADR，不得直接加回旧模块。

## Guards

- `tests/test_capabilities.js`
- `tests/test_bridge_graph.py`
- `tests/test_architecture_limits.py`
- `docs/SMOKE.md` E213/E218
