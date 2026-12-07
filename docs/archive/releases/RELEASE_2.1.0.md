# Serapi 2.1.0

Windows x64 正式 Release。macOS 暂停，不包含 macOS 包。

## 更新摘要

- 术语显示真实所属术语库；首次 Ctrl+Q 先选择库，不再静默使用主库；
- Ctrl+Q / Ctrl+E 后 TM/TB 立即刷新；
- 左栏段列表固定单行行高，长原文不再撑高，滚轮更稳定；
- Ctrl+K 只看编辑者、时间、项目、TM 来源文件，移除匹配率；
- 每次启动自动检查更新，有新版本直接弹窗并显示更新摘要。

## 重点变化

### 术语

- TB 命中列表/详情显示真实术语库名称；
- 首次 Ctrl+Q 和失效库会打开术语选择界面；
- 新版编辑器通过 `/resources/termbases/<tb>/entries/create` 写入所选库；
- 添加/修改术语后失效 hits 缓存并重读当前 TM/TB。

### 编辑与左栏

- 原文/译文视觉行不等时，方向键可正确切段；
- 左栏专用单行 preview，换行拼空格；固定 64px 行高；
- 程序滚动和用户滚轮分离，提供“回到当前段”。

### 检索

- Ctrl+K 详情改为编辑者 / 编辑时间 / 项目 / TM 来源文件名；
- 移除对用户无用的“匹配率”。

### 工作区与新手引导

- 打开/切换 memoQ 文档自动回工作区并刷新；
- 连接页补充地址来源与自动载入提示；
- 首次工作区 4 步高亮引导；设置可重看；看过不因更新重置。

### 更新

- 每次启动 2.5 秒后自动检查；
- 更新弹窗展示 Release Notes 的“更新摘要”；
- 下载校验 SHA256 后静默安装；直连失败才尝试镜像。

## 验证

- 全量离线：59/59 passed
- Electron contracts：10/10 passed
- 发布流水线守卫：RELEASE_WORKFLOW: PASS
- 真机/冒烟记录：`docs/SMOKE_RESULTS.md`

### 待真机验证

- 新版术语 REST create 是否写入用户所选库；
- 真实新版本更新弹窗、SHA256 校验与静默安装；
- 自动切换项目后工作区定位；
- 长文档左栏固定行高的实际滚轮体验。

## 安装包

- Windows portable：`Serapi.2.1.0.exe`（150,426,862 bytes，SHA256 `EBB709904CA3E59FAA3A1E1C193A9C137CE191087C4B9AE489F4F28E8A93E223`）
- Windows installer：`Serapi-Setup-2.1.0.exe`（194,878,957 bytes，SHA256 `18036036F85233F8C7F42B9310D2D67E0BE2924850E5BACAD7395D95BED86F22`）

以上为 tag `v2.1.0` 触发的 Windows workflow 最终产物。
