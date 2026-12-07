# Serapi 2.1.4

Windows x64 正式 Release。macOS 暂停，不包含 macOS 包。

## 更新摘要

- 修复在 Engine 里切换段后，回工作区写回提示“写入行与当前活动行不一致”；写回现在按目标 rowId 直写，不再依赖 Engine 当前活动 view。
- 新增动效规范：面板、弹层、提示有克制的反馈，设置/长列表/输入保持即时响应；减少动效和性能模式有硬降级。
- 工作区交互打磨：关闭图标居中、账号页可返回工作区、限制面板不再有固定预设、移除重复的限制摘要条。
- 译文行号只显示真实译文行数；原文-only 行不再出现伪译文字号。
- Tag 恢复原版透明文字风格，只补当前行/深色对比；深色标点高亮提亮。

## 重点变化

### 写回与行对齐

- 目标行未挂载或 Engine 活动 view 停留在旧行时，不再轮询激活/滚动 Engine。
- bridge 只按目标 rowId 取该行，再用 direct PUT 写回；无法确认目标行时阻止写入并保留草稿。
- 确认动作继续使用与写回相同的 rowId。

### 动效与界面

- 新增 `docs/MOTION.md`：120/160/230/320ms 分档、缓动、禁止场景和减少动效降级。
- 设置层不做入场动画，避免全屏 backdrop-filter 重绘卡顿；其他轻量浮层保留轻微反馈。
- 关闭按钮统一为居中 SVG；账号页增加“返回工作区”。
- 移除限制面板的常用预设和编辑器里的重复限制摘要条。
- 段列表/编辑器文案移除 PyQt6、prototype、app.json 等开发者表述。
- Tag 回到透明文字风格，当前行只做轻微颜色加深/提亮，不增加胶囊或光晕。

### 验证

- 全量离线：`60/60 passed`（18 py + 42 js）
- Electron contracts：`10/10 passed`
- `scripts/check_i18n.py`：0 errors / 0 warnings
- 写回的 rowId 直写路径已有离线 bridge 测试；正式包在 Engine 切段后的真实写回仍需维护者发布后复测（E65）。

## 安装包

- Windows portable：`Serapi.2.1.4.exe`
- Windows installer：`Serapi-Setup-2.1.4.exe`

CI 会在 Release body 末尾追加最终大小与 SHA256。
