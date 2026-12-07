# Serapi 2.1.6

Windows x64 正式 Release。macOS 暂停，不包含 macOS 包。

## 更新摘要

- WebTrans/另一客户端编辑后，工作区会按目标 rowId 单行刷新正文和状态，不再整表刷新或轮询全文。
- 已加载段块增加 4 秒新鲜度；滚回块时会重新取最新数据，本地 dirty 草稿不被覆盖。
- 远端确认后失效 TM/TB 命中缓存；当前确认行立即重查，其他行延迟到切段后再读。
- 欢迎页不再显示“memoQ 已连接”、假段号或演示计数；无连接时明确显示“memoQ 未连接”。

## 重点变化

### 协作刷新

- Engine 行观察器把编辑器正文变化纳入行事件，文本节点也能正确映射到 rowId。
- bridge 只对内容或状态真正变化的行发 `row-content-updated`；工作区按 rowId patch，不重渲列表。
- 已加载块使用 4 秒 TTL + 远端事件 stale；未挂载行在进入视口时重新加载，不做全文高频轮询。
- 本地 dirty 行、当前编辑器和写回 rowId 优先；冲突只提示，不自动覆盖草稿。
- 远端确认递增 hits epoch、清理前端/Engine raw hits 缓存；当前确认行立即刷新 TM/TB，其他行懒刷新。

### 空状态与连接

- 顶部连接指示从静态“已连接”改为动态三态：未连接/已连接/导航失败。
- 清除欢迎层后的静态演示内容：段号、段数、检查数、命中数、跳转计数、语言和统计占位。
- 欢迎页明确显示“memoQ 未连接”，不再与底部“数据：未连接”矛盾。

### 包含的既有修复

- 2.1.5：更新安装包下载使用唯一 `.part` 文件，Temp → 用户数据 → Downloads 回退，EPERM 时打开 Release 页面。
- 2.1.4：Engine 切段后写回按目标 rowId 直写，不依赖旧活动 view。

## 验证

- 全量离线：`61/61 passed`（18 py + 43 js）
- Electron contracts：`10/10 passed`
- 双客户端真实同步、长文档块刷新、正式包更新下载仍列为待真机复测项（SMOKE E148/E149）。

## 安装包

- Windows portable：`Serapi.2.1.6.exe`
- Windows installer：`Serapi-Setup-2.1.6.exe`

CI 会在 Release body 末尾追加最终大小与 SHA256。
