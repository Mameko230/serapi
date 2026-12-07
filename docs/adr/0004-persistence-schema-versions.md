# ADR-0004: 持久化 schema 版本化

- Status: accepted
- Owner: maintainer
- Date: 2026-12-07
- Supersedes: none

## Context

草稿、Tag rules、sidecar UI config 都是长期保存在本机的数据。过去只有草稿有 schema，Tag rules 和 config 直接存裸对象；字段变更时没有明确迁移/拒绝策略。

## Decision

- 草稿使用 `DRAFT_SCHEMA_VERSION=2`，兼容 v1，拒绝未来版本；
- Tag rules 使用 `{v:2,rules}`，兼容旧裸对象；
- sidecar config 使用 `schema:2`，旧配置读入升级，未知旧键保留；
- 任何新持久化字段必须定义版本、读取兼容和迁移测试；未来版本不得静默覆盖。

## Consequences

- 升级不会静默丢配置；
- 旧客户端写回的新版本数据会被明确拒绝而不是部分解析；
- 新增缓存若持久化，也必须补 schema，而不是复用内存缓存假设。

## Guards

- `tests/test_persistence_core.js`
- `tests/test_hit_order_config.py`
- `tests/test_userdata_migration.py`
- `docs/P0_GUARD_INDEX.md` P0-03
