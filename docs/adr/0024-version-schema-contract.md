# ADR-0024: Version/schema 契约与真实 capabilities

- Status: accepted
- Owner: maintainer
- Date: 2026-12-22
- Supersedes: none
- Amends: ADR-0023 handshake payload；ADR-0022 adapter rowIdentity schema

## Context

当前真实 memoQ fingerprint.version=2，但 capabilities.features.version 与 adapter.editorVersion 为空；文件名版本推断失效。adapter.schemaVersion=1 只证明形状/声明存在，not 证明端点、响应结构、状态词表、rowId 模式仍兼容。历史上 E343-E349 等问题 synthetic 未暴露。A-08 已建立 __serapiBridgeReady（buildId/protocolVersion/adapterSchema/modules/errorCode）与 bridge-status。

memoQ 13.0 尚未发布，用户决定 A-09 真实版本 fixtures 暂缓到 13.0。

## Decision

1. 声明单一 adapter contract manifest：id、contractVersion、min/max bridge protocol、schemaVersion、rowIdentity、statusVocabulary、supported capabilities/probes。bridge handshake 或 capabilities 返回此 manifest，main/workspace 消费；版本文件名/DOM文案推断失效。
2. 版本未知不是错误：editorVersion/fingerprint.version 只作展示；兼容性按 schema/contractVersion 与 probe 结果。未知字符串不当作支持版本，但也不能阻止明确的当前 schema。
3. capabilities fail-closed：feature=true 必须来自验证过的 contract 或当次只读 probe；来源为 unknown 时为 false/unknown，写功能（write/confirm/reject/term write）仅 exact schema supported + probe成功才开。
4. schema 不匹配：workspace 显示 unsupported/degraded、禁用写回；读取能力按明确 probe 可继续。禁止乐观启用旧 schema。
5. statusVocabulary/rowIdentity 必须版本化；未知 status A-04 独立处理。A-09 真实 13.0 fixtures 暂缓，先 synthetic/contract tests 与当前真实版本证据。
6. 不新增网络/遥测，不记录真实版本 URL/GUID；只记 contractVersion/schemaVersion/buildId。

## Consequences

- 新版本同 API 形状漂移会因 schema/probe 失败降级，不再猜。
- 需要 contract manifest 生成/校验与 capability provenance 测试；真实 13.0 验证留待 A-09。

## Guards

- 未知 schema fail-closed；version空仍可凭已验证 schema运行；伪造 feature=true 无 probe 不通过；capabilities/status/rowIdentity 声明一致性；SMOKE 记录脱敏 schema/contract 值。
- 本 ADR 已获用户批准（2026-12-22）；实现 PR 必须补齐上述守卫。
