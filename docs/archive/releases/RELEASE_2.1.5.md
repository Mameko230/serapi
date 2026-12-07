# Serapi 2.1.5

Windows x64 正式 Release。macOS 暂停，不包含 macOS 包。

## 更新摘要

- 修复从 2.1.3 / 2.1.4 升级时下载安装包报 `EPERM: operation not permitted` 的问题。
- 更新包改用唯一临时文件名，并按 `Temp → 用户数据/updates → Downloads` 顺序回退；临时目录不可写时直接打开 Release 页面。
- 下载/安装失败不再误报为“检查失败”，会保留可读错误和手动下载入口。
- 包含 2.1.4 的写回 rowId 直写修复。

## 重点变化

### 更新

- 不再使用固定的 `Temp/Serapi-Setup-<version>.exe`，避免旧文件残留、被杀软锁定或并发写入导致 EPERM。
- 先下载到唯一 `.part` 文件，校验 SHA256 后再改名为安装包。
- 临时目录不可用时自动尝试用户数据目录和 Downloads，不要求用户手动清理 Temp。
- 所有自动下载路径都失败时，界面提示“自动下载失败”并打开 GitHub Release 页面。

### 写回

- Engine 活动 view 停留在旧行或目标行未挂载时，按目标 rowId 直接取行并 PUT，不再激活/轮询 Engine。
- 无法确认目标 rowId 时阻止写入并保留草稿。

## 验证

- 全量离线：`60/60 passed`（18 py + 42 js）
- Electron contracts：`10/10 passed`
- 更新下载路径有 workspace-contract 守卫；正式包自动更新路径仍需发布后真机复测。

## 安装包

- Windows portable：`Serapi.2.1.5.exe`
- Windows installer：`Serapi-Setup-2.1.5.exe`

CI 会在 Release body 末尾追加最终大小与 SHA256。
