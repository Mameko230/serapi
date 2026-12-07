# Serapi 2.2.0

Windows x64 正式 Release。macOS 本轮暂停，不包含 macOS 包。

## 更新摘要

- Windows 改为只分发 Setup 安装包，不再提供 portable；
- Setup 不捆绑词典，需要时由用户自行安装 StarDict；
- 修复中日同形汉字导致的译文术语误高亮；
- 术语高亮改为按当前编辑行增量更新，减少输入抖动；
- 设置、确认、检查更新弹窗改用静态羽化，打开更顺；
- 修复段列表 hover 高亮抽搐和选中段被强制顶到顶部。

## 重要：分发与词典

### 只发 Setup

2.2.0 起不再构建 portable。安装、升级统一使用：

```text
Serapi-Setup-2.2.0.exe
```

原 portable 用户需要改用 Setup；用户数据仍在本机 `~/.serapi/`，通常可直接沿用。

### 词典不再随包

Setup 不包含 StarDict 词典文件。需要本地词典时，把词典放到：

```text
%USERPROFILE%\.serapi\dictionaries\<词典名>\<词典名>.ifo
```

同时需要对应的 `.idx`、`.dict` 或 `.dict.dz`。没有词典时翻译功能正常，词典查询只返回个人词典内容。

## 重点变化

### 术语高亮

- 原文侧只扫描 `hit.src`，译文侧只扫描 `hit.tgt`；
- 例如日文 `山大王 → 山老大`，在译文输入“山大王”不会误高亮；
- 高亮对象保持稳定，输入时只重算当前 `.target-text` root；
- range 没有变化时不重新设置 CSS Highlight；
- 段列表不再参与术语高亮。

### 弹窗与更新

- 设置、确认、检查更新改用静态径向羽化，不再使用全屏 backdrop blur；
- 手动检查更新会立即显示“正在检查更新”，不再等待网络返回；
- 更新弹窗显示前先关闭设置页，避免两张大弹窗同帧叠加。

### 段列表

- 移除 `.seg` 的 hover 背景过渡，虚拟行重绘时不再重播动画；
- 虚拟列表 `nearest` 只在目标行不可见时做最小滚动，不再把选中段顶到顶部。

## 验证

- 全量离线：62/62 passed
- Electron contracts：10/10 passed
- Setup 本地构建：PASS（不含词典资源）
- 真机/冒烟：E161、E162 新增项待真机复核；本 patch 未覆盖全部 N1–N29

## 安装包

- Windows Setup：`Serapi-Setup-2.2.0.exe`（130,775,040 bytes，SHA256 `3B92603EDA16E79A89E0819D319AC30C74E417850B7D67081449492A626009E8`）

以上为 tag `v2.2.0` 触发的 Windows workflow 最终产物。
