# ADR-0002: Workspace store 与 generation gate

- Status: accepted
- Owner: maintainer
- Date: 2026-12-07
- Supersedes: none

## Context

workspace 的 segments、hits、QA、filter、detail 曾是散落全局变量；异步请求没有统一代际控制，旧响应可能覆盖新段。直接依赖 DOM 回读会让状态和行为测试难以复现。

## Decision

- `electron/workspace/store-core.js` 提供可观察 store 和 slice；
- `state`、`segments`、`hits`、`hitsLoading/error/epoch`、`qaIssues`、`filterHits/meta/active` 由 store 接管；
- 读取使用 selector，写回逐步改为 action/setter；
- QA、hits、detail、context 使用 `async-core.js` 的 generation gate；
- DOM 只做投影，不作为唯一状态源。

## Consequences

- 状态可订阅、可测试，迟到响应不会污染新段；
- store slice 必须合并默认值，避免已存在对象缺字段；
- 仍保留兼容 global accessor，后续迁移写路径时需要继续收紧。

## Guards

- `tests/test_store_core.js`
- `tests/test_async_core.js`
- `tests/test_filter_runtime.js`
- `electron/tests/workspace-contract.js`
