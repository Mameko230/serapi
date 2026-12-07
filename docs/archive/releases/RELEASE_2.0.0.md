# Serapi 2.0.0 发布说明

- 日期：2026-11-29
- 平台：Windows x64
- 版本：2.0.0
- 代码：`main` / tag `v2.0.0`

## 下载

### 便携版

```text
electron/dist/Serapi 2.0.0.exe
size   118,381,250 bytes
SHA256 21752E710CE7F35632E700F459FACA1BE7FE71B648C8E76F6CA6DB3B70AAFF59
```

### 安装版（推荐）

```text
electron/dist/Serapi-Setup-2.0.0.exe
size   162,461,624 bytes
SHA256 1A9199BC4B1E82AEAE8E2E9B14DE40177AE4791DE938A017728CF9D9F2F664D0
```

安装版包含可选日语词典；安装到用户选择的父目录时会自动创建 `Serapi` 子目录。已有本地词典时升级会自动跳过词典选择页，不覆盖旧词典。

## 更新内容

### Electron 工作区
- Electron 45 工作区正式版：三栏布局、Engine 多标签 BrowserView；
- 真实项目名/文件名/语言对 header；
- TM 原文差异、TB 术语详情/编辑、术语高亮、安静命中卡片；
- 段列表长文档分页、跳行、锁定/跟踪写保护、确认/拒绝状态同步；
- 保存、确认、拒绝、写回失败提示与恢复。

### 稳定性修复（2.0.0 正式构建）
- 跳转入口移到段列表标题旁，改为贴着左栏的紧凑浮层；保留 Ctrl+G；支持当前段/总段数、快捷段号、越界校验、超时和防止重入；
- 修复冷启动不自动出段列表、打开 Engine 后才读取的问题；切段前激活原生行，修复新段被上一固定段覆盖；

- 冷启动不再依赖手动打开 Engine：Engine BrowserView 保持离屏附着、关闭后台节流，工作区自动拿到 `listRows`；
- 切段前先 `activateRow` 再 `readSegment`，修复“点新段仍显示上一固定段”；
- Ctrl+G 改为应用内跳转框，支持已加载段和 `jumpToRow` 拉取未加载段。

### 表面与交互
- **成对主题**：Paper / Mist / Graphite；编辑器默认跟随界面，可单独覆盖；旧主题值自动迁移；
- **Tag 配色**：跟随主题/中性/桑青/雾蓝/紫灰/暖砂/玫瑰；Tag 保持行内样式，颜色 Tag 保留真实颜色；
- **背景系统**：独立环境层、玻璃面板、强度/模糊/暗化/面板透明度/仅面板外显示；
- **叠加筛选**：原文/译文/Tag/角色/全文条件按顺序 AND 过滤，条件 chips 可删可清；
- **TM/TB 右栏**：长命中选中高亮覆盖整行，取消横向滚动条，改为主题细滚动条；长文本省略、详情区显示全文；
- **图标**：新版 Serapi 图标应用到 exe、窗口、任务栏、tray 和安装器；
- **编辑器细节**：单根渐隐列分隔线、主题滚动条、术语只用背景高亮、Tag 基线对齐。

### 数据 / 安装 / 更新
- 用户数据目录统一为 `~/.serapi/`；旧 `~/.memodesk/` 首次启动自动迁移配置、草稿、个人资产，不迁移 Chromium 缓存和 cookie 快照；
- 安装器现代化，带品牌 header/sidebar、可选日语词典、自动创建 `Serapi` 目录；
- 安装器检测已有词典文件，升级时跳过词典询问并保留本地词典；
- 便携版不带内置词典，可手动指定词典目录。

### 词典 / TM / 术语
- TM 插入剔除 `[tag]`/`[mark]` 占位，原文没有对应 Tag 时不把 Tag 写成字面文本；
- 日语 StarDict 词典（日-日、日-汉、汉-日）随安装版可选分发；
- TB 术语详情/编辑正常；删除入口隐藏。

### 工程与验证
- 离线全量：**82/82 passed**；
- Electron 契约：host / platform / sidecar / workspace / packaging 全部通过；
- 打包版：登录、真实文档、5 段列表、Tag、TM/TB、叠加筛选、主题/背景通过；
- N1–N29 矩阵重跑：除 N13/N14 由用户自测、N25 约定跳过外，其余通过；详见 `docs/SMOKE_RESULTS.md`；
- 感谢贡献者 **Mameko230** 与 **Guan Wei** 的代码、测试与真机反馈。

## 发布包隐私

发布包在构建前会清理本地 Chromium profile，并在打包后校验不含 `SerapiSession`、`Cookies`、`Local State`、`Preferences`；不会携带开发者 memoQ URL、登录 Cookie 或项目内容。用户首次使用时使用自己的登录态。

## 已知限制

- **TB 条目删除不适用于 memoQ WebTrans 新版**：DELETE 接口返回 HTTP 405；Serapi 已隐藏删除入口，请在 memoQ 自己的术语库 UI 删除；
- N13 锁定行、N14 跟踪修改由用户按其环境自测；
- N25 只读 TB 命中插入按约定暂不处理；
- 真实 SSO / Mac 真机 / 签名安装包待外部条件；
- 角色既往译法全文范围、段信息部分字段受 memoQ API 限制；
- 新版 memoQ 不提供 contextId；部分注释/上下文只能从预览 HTML 读取。

## PyQt6 退役

见 `docs/PYQT6_RETIREMENT.md`：保留到 2026-01-29，之后从主分支移除；历史版本由 `v1.2.2` / `v2.0.0` tag 保存。
