# Serapi 2.0.8

Windows x64 Prerelease。仅构建 Windows；macOS 包不包含在本轮。

## 重点变化

### 语种字体与界面字体

- 字体按语言共享：同一语种无论出现在原文还是译文，都使用同一字体；
- 设置新增界面字体、日本語字体、中文（简体）字体，使用项目风格下拉，并支持自定义本机字体；
- 修复 UI 中未定义字体变量导致的局部字体回退；
- 品牌标题、等宽数字保留专门字体层级。

### 最终高亮层级

- 术语：极淡青底 + 点状下划线；
- 选区：冷蓝半透明覆盖，最高优先级；
- 全角标点：上方实线；
- 半角标点：浅琥珀底 + 字符色，不再使用难辨认的细点线；
- 术语内部标点被抑制，只保留术语样式；
- QA 聚焦继续压掉术语/标点环境高亮。

### 编辑与长文档

- 标点转换提示增加显示开关；
- 段内折行时，方向键先在视觉行内移动，到末行才切段；
- 长文档选中/跳转后左栏选中行自动回到可视范围；
- 空格蓝点下移到基线下方，不再压住字母和数字；
- 修复跳转后左栏卡顿数秒：相似句抽屉关闭时不再构建全语料候选。

## 验证

- 全量离线：59/59 passed
- Electron contracts：10/10 passed
- 真机/冒烟记录：`docs/SMOKE_RESULTS.md`、`docs/SMOKE.md` E118
- 守卫：`electron/tests/workspace-contract.js`、`docs/BUGS.md`、`docs/FEATURE_GUARD_INDEX.md`
- 字体/高亮预览：`docs/archive/legacy-design/final-hierarchy-preview.png`

## 安装包

- Windows portable：`Serapi.2.0.8.exe`（150,418,758 bytes，SHA256 `0471291CDB809A31CE10E4A27EBE7CC46E29FA2928AB8B4E04D069E496FF6854`）
- Windows installer：`Serapi-Setup-2.0.8.exe`（194,872,166 bytes，SHA256 `4C7EB0132AAEB52C41C766A65AC6A4D31D16694289F905709FB882073EBB02DF`）

以上为 tag `v2.0.8` 触发的 Windows workflow 最终产物。
