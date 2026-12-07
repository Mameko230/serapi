# Serapi 2.0.7

Windows x64 Prerelease。仅构建 Windows；macOS 包不包含在本轮。

## 重点变化

### 高亮与选区

- 术语改为点状下划线，标点弱化为细下划线，超限行不再铺整行背景；
- QA 当前问题改为波浪下划线；进入 QA 聚焦时暂时压掉术语/标点环境高亮；
- 移除编辑器上方“选区”bar，避免正文区域跳动；
- 保留原文/译文选区高亮和 Ctrl+E/Ctrl+Q 的双选区记忆。

### 正文优先 + 环境延后

- 切段先渲染正文并自动聚焦译文框；
- 标点、术语高亮、右侧 TM/TB、QA、段信息统一进入 `requestIdleCallback` 环境任务；
- 切段时取消旧环境任务，旧行结果不会串入新行；
- 有写入的 Ctrl+Enter dev 实测切段约 206ms、聚焦约 285ms；无写入约 144ms 聚焦。

### 段信息

- 修复虚拟行替换后当前行丢失 `previewTextLines`，段信息直接读取 `previewRows[段号]`；
- 缓存详情再次选中时也会重新加载预览表格；
- 预览表格只显示非原文/翻译字段（ID 等），不把正文写入段信息。

## 验证

- 全量离线：59/59 passed
- Electron contracts：10/10 passed
- 真机记录：`docs/SMOKE_RESULTS.md`
- 高亮方案来源：`docs/HIGHLIGHT_STRATEGY.md`
- Ctrl+Enter 记录：`docs/CTRL_ENTER_PERFORMANCE.md`

## 安装包

- Windows portable：`Serapi.2.0.7.exe`（150,436,093 bytes，SHA256 `ADBFB4E7D96A18B980F9EC41604648768EF0AA4D4AAA06D1F5B5AAA7B906A351`）
- Windows installer：`Serapi-Setup-2.0.7.exe`（194,870,399 bytes，SHA256 `00CAD6CE7B7CFDBC924D92B5BFDD9EA78209E02111E78B39CC92B634C163C400`）

以上为 tag `v2.0.7` 触发的 Windows workflow 最终产物。
