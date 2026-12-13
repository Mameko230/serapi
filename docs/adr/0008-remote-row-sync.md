# ADR-0008: Remote row revision 与单一同步 writer

- Status: superseded
- Owner: maintainer
- Date: 2026-12-09
- Supersedes: none
- Superseded-by: ADR-0009（2026-12-13）

## Context

当前行状态/正文有多个写入者：

- `engine-events.js` 应用 bridge 的 `row-content-updated`；
- `status-sync.js` 用只读 `rowStatuses` 轮询修改 `seg.status`；
- `segment-detail.js` 的详情返回 `Object.assign(seg, detail)`；
- `saveCurrentSegment` 写回后做本地乐观更新；
- app 的自动刷新用旧 `listRows` 快照覆盖 segments。

这些路径没有统一的 revision/所有权，导致：

- 网页端确认后，旧 row 缓存可把 R2 降级为 edited（#98）；
- 新正文已到但被旧快照/旧状态覆盖，编辑器停在旧版（#98）；
- 已确认行文本已变化却被 save 判定为无修改（#97 的 `_userEdited` 丢失分支）；
- 每加一个“补丁式”轮询/降级保护，就多一条写路径，重复 render 造成确认闪两次、highlight 抖动（已撤销的 #102）。

## Decision

### 1. 新增 workspace owner：`remote-sync`

`electron/workspace/remote-sync.js` 是新模块，只负责：

```text
applyRemoteRow({ rowId, rowNo, rev, src, tgt, tokens, status, source })
  -> none / stale / conflict / applied(one render)
```

规则：

- 每行维护单调 `appliedRev[rowId]`；
- `rev <= appliedRev` 直接丢弃，不 render；
- 内容与 status 在同一事务内 apply；不允许 status-sync 单独改 `seg.status`；
- 无实际 diff 直接返回，不触达 render；
- 本地 `dirty/_userEdited` 且远端内容不同：标记 conflict，保留本地，不覆盖；
- 应用成功后只调用一次 row 级 render（列表 patch + 当前编辑器 render + hits 失效/刷新），通过既有 keyed/signature 短路避免重复 DOM 写；
- 任何 `listRows`/`readSegment`/`rowStatuses` 的旧快照都走同一个 `applyRemoteRow`，不能直接 `Object.assign(seg, ...)`。

### 2. Bridge 产生 row revision

- `rows_api.refresh` 已拿到的 row 生成 `rev`：使用服务端内容/状态 hash + row cache 读取时间，确保同一版本多次 observation 得到同一 rev；
- `row-content-updated` 只发送内容/status 实际变化的行，并带 `rev`；
- 网页端 active row 的输入/确认由 bridge 侧 observation 触发同一个 `refresh`，不依赖 workspace 轮询；
- 事件重复到达时由 `remote-sync` 的 `appliedRev` 去重。

### 3. 本地写回的 revision lease

- `saveCurrentSegment` 写回前记录 `localMutationId` 和当前 `appliedRev`；
- 写回成功/确认 pending 期间，允许本地乐观状态；
- 写回确认后的服务端 readback 使用新 rev 应用；旧 rev 不能覆盖本地；
- lease 到期或失败时，由服务端状态收敛，不长期保留“降级许可”。

### 4. 移除补丁式机制

- 删除 `statusDowngradeAllowed` 这种跨路径布尔许可；
- 删除 workspace 当前行 1.2s 轮询；
- 删除重复的 `Object.assign(seg, remote)` 直接写入路径；
- `status-sync` 只负责获取/订阅状态，不直接写 `seg.status`，改调用 `remote-sync.applyRemoteStatus`。

## Consequences

- 多一个 owner 模块和少量接线，但所有行同步只有一个 writer；
- 旧快照/迟到事件/重复事件不会再造成闪烁或状态回退；
- 需要 bridge 和 workspace 同时升级，旧 bridge 缺 `rev` 时使用保守的单调 fallback（本地递增 revision）；
- 需要真实 memoQ 复测网页端编辑/确认、本地写回、长文档切段。

## Guards

- 纯 reducer 测试：stale rev、重复 rev、内容/状态原子性、dirty conflict、无变化不 render；
- bridge 测试：一次网页编辑只产生一个 rev；重复 mutation 不产生新 rev；
- workspace contract：只允许 `remote-sync` 写 `seg.status`（除本地写回 lease）；
- 集成 DOM 测试：一次远端确认只发生一次 render/一次状态更新，不出现 highlight 重建抖动；
- SMOKE E261/E262、P0-01/02/04/05。

## Migration

1. 先合入 ADR（proposed → accepted）；
2. 新增 `remote-sync` 与纯 reducer 测试，不改现有路径；
3. bridge 增加 `rev` 并双写到事件；workspace 切到 coordinator；
4. 删除旧 `statusDowngradeAllowed`、轮询和直接 `Object.assign` 路径；
5. 真机验证后再删除兼容 fallback。
