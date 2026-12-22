# ADR-0022: Opaque rowId 身份与适配器边界

- Status: accepted
- Owner: maintainer
- Date: 2026-12-22
- Supersedes: none
- Amends: ADR-0009 §1（rowId/rowKey 最小真相单元）；ADR-0021（文档身份不变）

## Context

当前 bridge/workspace 把 memoQ rowId 当作稠密零基整数：`Number(raw.id)`、`rowNo = id + 1`、分页用 `start..end-1`、filter ranges 用 `Number(key)`、preview 用 `Number(rowIds)+1`、虚拟占位行用 `rowNo - 1` 推导。真实当前版本恰好是 dense numeric，所以测试和真机暂时通过；这对新版本是高风险隐含契约：

- rowId 若是 GUID/字符串/带前导零/含非数字字符，`Number()` 会 NaN、碰撞或丢行。
- 排序、过滤、split/join/reorder 后 rowId 可能稀疏/非连续；`rowNo-1` 不再指向同一行。
- workspace 用 rowNo 当身份，会把同段号不同 rowId 的行写错；ADR-0021 的文档隔离仍不能防同文档重排/重号。
- 适配边界把 DOM 位置、段号、rowId 混在一起，升级时改动面扩散到全部 workspace。

本 ADR 不改变文档身份 `{docKey,generation}`，也不改变 Tag/canonical model；只把行身份改为 opaque string。

## Decision

### 1. server rowId 是 opaque string 唯一身份

- 行身份 `rowId` 从 server API 原样取得并保持为字符串；不 trim、不 Number、不 +1/-1、不 parseInt、不排序比较大小。
- 空字符串/undefined/null 不是有效身份；重复 rowId 是协议错误，fail-closed，不做“最后一行覆盖”。
- `rowNo` 仅用于显示和用户可读提示；不得用于写回、状态、过滤映射、缓存 key、选中身份或推导 rowId。
- `rowKey` 若仍需用于 DOM/视图键，必须由 adapter 提供并与 rowId 一一映射；不得用 rowNo 充当 rowKey。

### 2. adapter 是位置↔身份的唯一翻译层

- bridge adapter 输出统一 RowRef：`{ rowId: string, rowNo: number, generation? }`；workspace 只消费 RowRef，不解析原始 server payload。
- 当前 dense numeric 适配器可以在**adapter 内部**将位置索引转换为字符串 rowId；workspace 不再出现 dense fallback。
- 支持 opaque 的 adapter 必须用服务端返回的 ID 列表或显式 cursor/page token 进行分页；禁止从段号推算不透明 ID。
- API 接收 rowId 的地方传 string；接收位置窗口的 API 只返回 `(rowId,rowNo)` 对，调用方之后只用 rowId。
- split/join/reorder/insert/delete 后以服务端返回的新 RowRef 列表替换，不在本地推算邻行 ID。

### 3. 全链路去除数值化

- rows/rows_store/rows_api/filter_api/filter_workflow/preview/row_ops 不再 `Number(rowId)` 或 `rowNo = id+1`。
- filters：native rangesByRowIds 的 key 作为 string 保留；缺失/无效键按 A-06 fail-closed；全文扫描与 native 结果按 string rowId 对齐。
- 缓存、hits、detail、状态 pending/pin、confirm/reject token、V3 entries、draft key 全部以 string rowId 为键。
- 状态刷新对虚拟占位行也必须使用 adapter 提供的 rowId 映射；禁止 `rowNo - 1` fallback。
- preview 的 `rowIdsByStructuralIds` → rowId 映射由 adapter 完成；数字可能是序号只作为 legacy dense adapter 内部实现。
- URL/draft key 中 rowId 组成部分可百分号编码/hash，但解码后语义身份必须与原字符串完全一致；不得转数值。

### 4. 版本契约与 fail-closed

- adapter schema/capabilities 声明行身份模式（至少 `opaque-rowid-v1`）；bridge 不再假设字符串由十进制数字组成。
- contract 测试/脱敏 fixture 覆盖：UUID、带前导零、含连字符/下划线/Unicode 或编码字符、非零基、稀疏/乱序、重复/缺失。
- 遇到重复/缺失/不一致 rowId、无法映射的窗口/cursor、旧 dense 数值坐标被用于 opaque adapter：拒绝写回/确认/过滤并保留已有草稿，提示 adapter unsupported；不得静默回退 rowNo。

### 5. 兼容与迁移

- 旧 numeric 数据只通过 legacy dense adapter 读取；进入 canonical 模型立即归一化成 string rowId（例如 `"3"` 不是 number 3）。
- 现有 draft v3 键中 rowId 字符串格式不变（`String(rowId)`）；无需因本 ADR 重建所有草稿键。
- 不在本 ADR 更改 localStorage schema 版本；若某 adapter 的 rowId 字符串表示变化，必须提供显式迁移/不认领策略。
- 可分阶段 PR：先纯身份类型/adapter 转换与测试，再替换 rows/filter/status，再 preview/ops/cache，最后移除所有 dense fallback；每个阶段行为验证，不能一步隐藏残留 Number 强制转换。

## Consequences

- 新版本 GUID/opaque/sparse rowId 不再导致错行、漏页、过滤错配或写错行。
- 大量 `Number(id)`、`id+1`、`rowNo-1` 要删除，测试 fixture 需脱离纯 dense 数字。
- adapter 需要真正承担窗口/游标翻译；无法仅靠正则把数字转字符串敷衍。
- 当前 dense 版本行为应保持：字符串 `"0".."2499"` 与旧数字 identity 在 UI 上等价，但内部统一为 string。
- 改动面大，必须独立 C 类实现 PR/阶段；不得与后续注入握手混合。

## Alternatives considered

- 仅把 `Number` 换成 `String` 但继续用 rowNo 排序/推算：不能支持 sparse/reorder，否决。
- 保留 workspace numeric 内部并在边缘转换：opaque ID 无法转数值，否决。
- 每次写回前按 rowNo 重新查当前 rowId：用户滚动/远端重排仍可能把写入指向另一行，否决。

## Guards

- 纯 identity 测试：numeric 字符串、GUID、前导零、稀疏、乱序、重复、缺失、空值；断言无 Number coercion。
- adapter window/cursor 测试：不透明 ID 列表分页/前后翻页/末尾不满页；split/join 后按返回 RowRef 更新。
- 写回/确认/reject：请求只带 string rowId；同 rowNo 不同 rowId 不命中；迟到 ack 不串行。
- 状态/filter/preview：string key 对齐；无 `rowNo - 1`、`Number(rowId)` 残留；native/scan 结果一致。
- 草稿：v3 key 中 opaque rowId 可编码且能恢复；不同 rowId 同 rowNo 不共享草稿。
- 现有 ADR-0020/0021 guards 与 SMOKE 全部保持；新增 opaque-id synthetic contract fixture 与真实 dense 回归。
- 本 ADR 已获用户批准（2026-12-22）；实现 PR 必须按阶段补齐上述守卫。
