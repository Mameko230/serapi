# Serapi 2.0.3

## 更新内容

### 编辑器与状态

- 字数限制、行号、QA 行号统一从 token 投影计算，换行 Tag 拆出的视觉行逐行计数，不再把整段字数算到第一行；
- Ctrl+A 可选全部译文行，全选后 Enter/Backspace 清空整段；粘贴只取纯文本，网页/TM 的 HTML 样式不再进入编辑区；
- Ctrl+Enter 后立即输入不会被异步详情/快照覆盖；
- 写回和确认使用同一个 rowId，长文档确认不再落到错误行；空服务端基线不再触发无意义 PUT。

### 相似句

- 新增“相似句”区：在当前已加载/滚动过的文档段中检索单句或 2–3 段相似组；
- 显示整组上下文、原文差异和可对齐子句模板，`〔…〕` 标记需要核对的内容；
- “采用当前句/采用模板”只写本地草稿，不自动保存、不自动确认；已有译文时先确认替换；Tag 无法映射时拒绝采用。

### QA 与标点

- 点击 QA 问题跳到对应视觉行并高亮整行，问题文本用 CSS Highlight 标出，不重写编辑区 HTML；
- 标点/空格浮窗只在指针真正位于字符字形框内触发，位置以字符为锚点固定，不再在行尾远距离误弹。

### 词典

- 内置 StarDict 词典随 portable 和 NSIS 安装包一起携带到 `resources/sidecar/dictionaries`；
- 旧配置里的 personal 路径可正确解析；旧迁移标记存在时也会补迁 `personal.json`/`personal/`，不覆盖新配置；
- 新增 `dictionary.info` 诊断路径与 `ready` 状态。

## 已知限制

- 相似句检索范围是已经加载/滚动看过的段，不是启动时全文扫描；继续滚动会扩大范围；
- 子句模板按标点/片段对齐，是启发式结果，`〔…〕` 需要人工核对；
- macOS 产物未签名（无 Developer ID）；Gatekeeper 需手动放行。

## 贡献者

感谢 Mameko230、Guan Wei 以及所有参与测试和反馈的译者。

## 本地构建校验

- 全量离线：94/94 passed；Electron contracts 7/7 passed。
- portable：`Serapi 2.0.3.exe`，150,057,926 bytes，SHA256 `0B1715C86A8C4100E3553174689D8B894CF0B6DA8AED4D0D00D9098B5C31FFD5`
- installer：`Serapi-Setup-2.0.3.exe`，194,484,007 bytes，SHA256 `C001D049375956CE6B04AEDD1DEAB0E616D48DAA964DDF8DACAA0139487F0799`
- 打包后的 sidecar 已确认从 `resources/sidecar/dictionaries` 查询 `食べる` 命中 `ja-zh`。
