# Serapi 2.2.2

Windows x64 正式 Release。macOS 本轮暂停，不包含 macOS 包。

## 更新摘要

- 英文字体只作用于拉丁文字，中文/日文引号不再被英文字形覆盖；
- 引号改为段内配对：配对引号安静，跨段边界空心 amber，QA 可按需“找另一头”；
- `「」`、`『』` 纳入引号配对，不再走普通标点下划线；
- 新增 Ctrl+Shift+K 精确语词检索：引号短语 + 字面结果过滤；
- 新增 TM/TB 整句插入方式：光标处插入 / 覆盖整段；
- 从 memoQ QA 返回编辑器后，Ctrl+K 不再出现 `Bad Request`；
- 修复切换文档后跳转超过 100 段被误报“超出范围”；
- 修复 F9 插入后上下键换视觉行/换段的幽灵行；
- QA 范围提示改用 UI 字体 token。

## 字体与引号

### 字体

- 英文字体只应用于拉丁文字 run；
- 中文、日文汉字和假名继续使用当前语言字体；
- 中文 `“”`、`‘’` 与日文 `「」`、`『』` 跟随 CJK 字体；
- 英文中的引号按相邻拉丁文字选择英文字体；
- 不改变正文、token、光标、选区或写回。

### 引号配对

- 只做段内配对，不后台扫描全文；
- 配对引号在当前行浅 jade，无下划线；
- 段首/段末未配对标“可能跨段”，使用空心 amber；
- 段内孤立闭引号/类型不匹配使用实心 amber；
- QA 的“找另一头”按需向后/向前查最多 30 段，只定位候选，不自动配对；
- `don't`、`it's` 的撇号排除。

## 其他改动

- Ctrl+Shift+K 精确语词检索；
- TM/TB 插入方式设置；
- QA 页面返回后恢复文档路由；
- 切换文档跳转 stale total 修复；
- F9 后方向键行数修复；
- QA 范围提示字体 token。

## 验证

- 全量离线：62/62 passed
- Electron contracts：10/10 passed
- `test_release_ready.py`：PASS
- `test_release_workflow.py`：PASS
- 真机待验：E170–E176；本 patch 未覆盖全部 N1–N29

## 安装包

- Windows Setup：`Serapi-Setup-2.2.2.exe`
- 文件大小：`130,783,364 bytes`
- SHA256：`1BEFF00529213B0218483701F9CD9F49BC43182362EEF849EBD5E17C3955C599`
- Release：<https://github.com/Mameko230/serapi/releases/tag/v2.2.2>

以上为 tag `v2.2.2` 触发的 Windows workflow 最终产物。
