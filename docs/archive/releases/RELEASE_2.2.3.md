# Serapi 2.2.3

Windows x64 正式 Release。macOS 本轮暂停，不包含 macOS 包。

## 更新摘要

- 编辑区接入跨行选择 B 方案：译文列一个 contenteditable，支持跨行选择、跨行删除、Ctrl+Z 撤销和独立译文行号。
- 标点显形覆盖补全：新增 `/`、`／`、CJK 括号、常见符号、全半角转换；NBSP 半角空格也可显示蓝点。
- 修复粘贴含标点/空格内容后不刷新标点层的问题；程序化插入不再依赖浏览器 input 事件。
- 切换窗口/全屏后重新测量译文 overlay，不再与原文列重叠。
- TM 详情保留 Tag/换行 Tag 样式；插入带 Tag 的 TM 不再丢 Tag。
- 写回前补齐 Tag canonical source symbol；bridge 命中 token 保留原始 attributes，避免写成裸 `.rxt`。
- TM 右栏刷新保留选中命中、同内容不重建、命中行按 identity 复用，减少周期性闪动。
- QA 缺少/多出 Tag 的警告定位到对应视觉行，并区分 source/target side。
- 修复 F9 插入 Tag 后光标位置、重复插入、空 target 行兜底。
- 修复 TB 详情 HTTP 401、TB 插入受 TM 整句模式影响、方向键横向位置、Tag 行视觉行分组。
- 移除精确语词检索和 Ctrl+Shift+K 文案；普通 Ctrl+K 保留。

## 行为说明

### 跨行选择

- 原文列、行号只读；
- 译文行号由 target line 独立生成，不再被原文行数强制截断；
- 跨行删除保留 target line block；
- 跨行删除支持一步 Ctrl+Z；
- 全屏/窗口切换会重新同步 target overlay。

### 标点

- CJK/ASCII 引号继续走引号配对系统，不加入普通标点集合；
- 其他标点进入标点高亮和全半角检测/转换；
- 正常配对引号不再显示底色，只有未配对/类型错误保留 amber 提示。

### TM/TB

- TM 详情、列表和插入使用同一选中命中；
- TM 详情显示 Tag pill，换行 Tag 也按 Tag 样式展示；
- TM 插入按 source canonical Tag 回映射，Tag 不丢失；
- 普通 Ctrl+K 语词检索保留，精确检索入口及快捷键文案已移除。

## 验证

- 全量离线：63/63 passed
- Electron contracts：10/10 passed
- 真实文档冒烟：第 4/5 段 Tag 插入、TM 详情、写回、QA 定位已在本机 dev 验证；完整 N1–N29 未全部覆盖
- 真机待验：E189–E196；本轮为 patch，Release notes 明列未覆盖项

## 安装包

- Windows Setup：`Serapi-Setup-2.2.3.exe`
- 文件大小：`130,793,413 bytes`
- SHA256：`9FEB69D8319044D8DD59AFBA51C6FB0FEB31C94C16201720BDFB5EB6A69784F4`
- Release：<https://github.com/Mameko230/serapi/releases/tag/v2.2.3>

以上为 tag `v2.2.3` 触发的 Windows workflow 最终产物。
