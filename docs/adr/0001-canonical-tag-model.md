# ADR-0001: Canonical Tag 与 DOM registry

- Status: accepted
- Owner: maintainer
- Date: 2026-12-07
- Supersedes: none

## Context

Tag 同时出现在 QA、F9、写回、DOM、TM/TB 和命中详情中。此前存在扁平 `displayText/attributes`、raw JSON、DOM 字符串多套表示，导致同一 Tag 在不同路径签名不一致，写回可能丢掉属性或把 `.rxt` 当成空 Tag。

## Decision

- `electron/workspace/tag-core.js` 是唯一 canonical Tag 工厂；
- canonical key 由 name、semanticType、display、canonicalAttributes 决定；
- DOM pill 只保存 `data-tag-id`，registry 保存 token，不把 raw JSON 塞进 DOM；
- F9/QA/写回共用 canonical key；写回前 hydrating 到 source canonical symbol，并用 `targetSymbols` 验真；
- 新代码不得再引入第二套 Tag 解析器。

## Consequences

- Tag 身份可跨 DOM、bridge、sidecar 比较；
- 旧 `data-token` JSON 不再兼容；
- 需要定期清理 DOM registry 上限，避免详情面板无限增长。

## Guards

- `tests/test_tag_core.js`
- `tests/test_tag_identity.js`
- `tests/test_editor_dom_core.js`
- `electron/tests/workspace-contract.js`
- `docs/P0_GUARD_INDEX.md` P0-06
