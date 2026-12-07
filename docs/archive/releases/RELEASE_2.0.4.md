# Serapi 2.0.4

## 更新内容

### 长文档行模型

- 打开文档先建立完整 `1..N` 段号骨架，正文按约 100 段一块从 memoQ 行 API 加载；
- 块缓存有上限，远处块会淘汰；未加载行只显示段号 + skeleton，不显示旧内容；
- 滚动只加载视口附近的块，不改变当前选中行；编辑器、TM/TB 始终绑定焦点行；
- 手动选段后，加载完成前不会被滚动同步覆盖；块加载不重渲染正在编辑的编辑器，不抢光标。

### 段信息与命中

- 段信息预览解析全部 `preview/meta.files`，不再只读第一个 htmlp；长文档第 1000+ 段可显示角色/上下文/extras；
- 空 label / 空 speaker 按原文留空，不再继承上一段；
- TM/TB 按 rowId 拉取，不依赖 Engine 活动行；相邻行预取复用，减少选段等待；
- 同块并发请求共享 Promise，指针/滚动提前预取；选行请求优先，减少预取争抢。

### UI 与交互

- 右栏恢复 `QA / 记忆与术语+详情 / 段信息 / 词典` 原顺序，QA 始终可见；
- 相似句改为低存在感抽屉，只展示高精度单句/句组模式，支持显式全文扫描；
- 新增外观“文字对比度：标准 / 加深 / 高对比”；
- 段列表细滚动条、skeleton 加载态和文本对比度样式统一。

### i18n 骨架（PR #6）

- 合入 `app` / `inject` / `electron` 三命名空间骨架、占位符规则和 sidecar 错误码映射；
- 现有界面文案不整体迁移；`i18n-known-debt` 维持只减不增；
- 新增语法/冲突标记门禁，workspace 前端脚本会在契约阶段执行解析检查；
- 修复 preload 通用兜底遗漏、文档路径不一致和冲突标记阻断问题。

### 代码归档

- PyQt6 / 1.x 代码已归档到 `archive/1.x-pyqt` 分支和 `archive-1.x-pyqt-2026-12-01` tag；main 只保留 Electron 主线。
- `i18n`、QA 规则和 `RowRef` 已迁入 `serapi_shared/`；sidecar 的 PyInstaller data 与测试同步更新。

### 诊断与隐私

- 移除临时 `SERAPI_TRACE` 诊断代码与 `start-trace.cmd`，不再向 userData 写入诊断 JSONL；
- 保留离线状态机测试和 SMOKE 真机步骤作为后续诊断入口。

## 验证

- 全量离线测试：`56/56 passed`
- Electron contracts：`10/10 passed`
- `scripts/check_i18n.py`：0 errors / 0 warnings
- 真机（`CFO思考.xls`，2150 段）：完整段号骨架、100 段分块加载、滚动焦点不变、第 1700 段手动选中保持、TM 命中读取正常

## 真机验证结果（2150 段文档）

- 完整段号骨架 `1..2150`，滚到约 75% 时视口内 11 行为段号 + skeleton；滚动不改变当前焦点行；
- 点击第 1614 段：编辑器立即显示 skeleton，块加载完成后显示同一段正文且可编辑；块缓存 `[1,1501,1601,1701]`；
- 第 1615 段真实写回：编辑后 `Ctrl+S` 状态由已确认变为 “edited”，提示已保存；`Ctrl+Enter` 后变为 R2 并自动跳到下一段；
- 等待超过原生 autosave 窗口（9 秒）后状态仍为 R2，未回退；
- 还原原文并重新确认后刷新工作区：虚拟骨架仍为 2150、`virtualRowsEnabled=true`，第 1615 段仍为 R2 且原文已还原；
- 打包版在自动化会话以 `--no-sandbox` 启动成功，版本 2.0.4、sidecar 2.0.4、i18n 取词正常；正常双击启动需本机最终确认。

## 已知限制 / 待验证

- 打包版正常双击（非自动化 `--no-sandbox`）启动需用户本机最终确认；
- 超长文档的 DOM 仍为完整段号骨架（内容按块加载），10,000 段的滚动性能未做专门冒烟；
- 相似句仍是启发式结构匹配，`『…』` 子句模板必须人工核对；
- 本轮不打 macOS 包；后续 macOS 产物未签名/公证时 Gatekeeper 需手动放行；
- 现有界面文案仍以中文为主，i18n 迁移按界面分批跟进。

## Windows / macOS 产物

- Windows portable/installer 必须构建；本轮已本地产出 portable + installer；
- 推送 `v2.0.4` tag 后由 Windows release workflow 构建并上传 **Prerelease**；
- 本轮 **macOS 包不打**，不跑 macOS workflow/runner；
- Release 保持 Prerelease；后续需要 macOS 时再按 `docs/RELEASE_MACOS.md` 补包。

## Release 资产校验

- Windows portable/installer 由 release workflow 构建，checksum 见 Release body 的 `CI artifact checksums`；
- 本轮不构建 macOS 包，也不运行 macOS workflow/runner。
