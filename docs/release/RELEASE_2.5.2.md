# Serapi 2.5.2（稳定版 / Latest）

Windows x64 **稳定版**（2026-12-24）。本版修复用户反馈的确认状态回退、单字中文术语与初始标点高亮、跨行复制粘贴，并把 2.5.1 之后待发的启动幕布与短动效一并带进正式版。无新模块边界、无存储 schema / IPC 变更；logo 与旧双气泡图标保持现状。

## 更新摘要

- **确认状态不再回退**：长文档虚拟列表的周期 `listRows` 补丁不再用滞后行缓存把已确认/已审校行降回「编辑」；低状态改走既有只读双源校验，本机写回与旧适配器语义保留。
- **复制粘贴重做**：原文/译文列分别复制，不再带行号、网格、另一列或右侧字数，不再出现成堆空行；跨行带上普通 Tag 与换行 Tag 身份；粘贴按当前段原文绑定校验，未匹配 Tag 跳过并提示，换行 Tag 无对应模板时保留普通换行。跨段/跨文档/失焦后仍有效（同应用会话）。
- **术语与标点高亮**：单个汉字的中文术语现在会高亮（单 ASCII 字母/数字/标点等仍排除）；切段后标点高亮自动出现，不必先输入一个字符（详情失败/本地编辑路径也会在 loading 结束后补发一次共享刷新）。
- **启动与短动效**：首帧纸幕（浅色）/ 墨玉（深色）启动幕布，就绪后蒙版揭开；真实主页与主页→工作区 280/360ms 顺序交接；右栏参考/QA 页签指示条 160ms 滑动 + 面板淡入。仅动 `opacity/transform`（启动幕布 `mask-image` 为规范唯一例外），reduced-motion / perf-lite 降级。
- **渲染所有权核对**：编辑 DOM 仍由 `editor-render.renderEditor` 单一渲染；术语 ranges 归 `term-highlight`（35ms 去抖），标点/引号/空格绘制归 `punctuation-view`，`scheduleHighlightView` 是唯一合并 rAF 入口（`schedulePunctuationView` 只是别名）。同帧多次调度合并；正常选中时既有两次顺序 pass 复用 ranges 缓存、不产生可见闪烁（详见 `docs/design/PERFORMANCE.md` E380）。

## 重点变化

### 确认状态（E377，P0-05 相邻）

- 长文档虚拟列表的周期 `listRows` 补丁原先直接 `seg.status = row.status`，缺少 `applySnapshot` / status-sync 的单调保护。确认保护窗到期后，滞后行缓存中的 `edited` 会把先前 confirmed/reviewer 行降级。
- 现复用同一规则：当前 rank ≥ confirmed、incoming rank 更低且 `statusDowngradeAllowed` 未放行本机写回时，不直接降级，改为调用既有 `scheduleStatusVerification` 只读双源校验；`srcRuns/tgtRuns/locked/maxLen` 等正文更新照常应用。
- 守卫：`tests/test_engine_generation_guards.js`（修复前 FAIL：`confirmed→edited`；修复后 PASS）、`electron/tests/module-wiring-contract.js`、SMOKE E377。

### 复制 / 粘贴（E378）

- **单列复制**：只读所选列逐行内容，首尾行按选区裁剪；行号、行网格、目标计数、另一列、右侧每行字数/总数都不进剪贴板；跨行末尾不多出空行。
- **Tag 与换行**：普通 Tag、换行 Tag 身份随内容写入自包含 v2 payload（`application/x-serapi-fragment` + 带 metadata 的 HTML + 纯文本），不依赖内存缓存、不因失焦清空、不写盘 / localStorage / 网络。跨列混合选区只写 `text/plain` 并 toast。
- **粘贴校验**：仅译文编辑器；普通 Tag 用 `TagCore.sourceOccurrences` / `bindSourceTags` 按当前目的地原文绑定，只插入可绑定的 Tag；未匹配跳过并 toast `跳过 N 个当前原文没有的 Tag`。换行 Tag 无目的地模板时退化为普通换行。纯文本/外部 HTML 不猜 Tag。
- **统计与落点**：多行粘贴同步重置光标，避免延迟聚焦串行；粘贴后右侧行数/字数用同一投影刷新，模型与 DOM 行数一致。
- 守卫：`tests/test_clipboard_e378.js`、`electron/tests/workspace-contract.js`、SMOKE E378。

### 术语与标点高亮（E379 / E380）

- **单字中文术语（E379）**：`term-highlight.termsForSide()` 不再用 `term.length >= 2` 丢弃单字；按 Unicode 码点计数，单码点仅放行 `\p{Script=Han}`（常见、扩展 A、兼容与增补平面汉字）。单 ASCII 字母/数字/标点/空白/假名/谚文/emoji 排除；多字、去重、最长优先、每侧 80 条上限不变。
- **标点首屏自动高亮（E380）**：`renderPunctuationView()` 在 `_detailLoading` 时早退以防闪；detail 失败但已渲染临时正文、以及本地编辑期间 detail 到达这两条不 `renderEditor` 的路径，现在在 `_detailLoading=false` 后重新武装既有 term-highlight 去抖 → `scheduleHighlightView` 单 rAF，补发一次共享高亮刷新，不重建 DOM。
- **渲染核对**：DOM 渲染仍单一属于 `editor-render`；高亮各 owns 自己的 CSS Custom Highlight 名称，全部触发点（输入/粘贴、splitter、resize、模式切换、compositionend、term apply）收敛到 `punctuation-view.scheduleHighlightView` 的唯一 rAF（`punctRaf` 去重、`punctComposing` IME guard）；`scheduleAmbientWork` 不再额外调度。正常成功/缓存选中可观察到 2 次顺序 `renderPunctuationView`（布局 rAF + term 35ms 去抖），仅首次设置 ranges/更新 overlay，第二次复用缓存，无可见闪烁；后续如要消除，需先验证 term-overlap 正确性。
- 守卫：`tests/test_term_highlight.js`、`tests/test_punctuation_initial_highlight.js`、`tests/test_punctuation_view.js`、`tests/test_segment_detail.js`、`tests/test_row_switch_orchestrator.js`、SMOKE E379/E380。

### 启动幕布与短动效（E376）

- 真实首帧 `#startupSplash`：浅色纸幕 / 深色墨玉，按缓存主题首帧同步；最短 650ms、最长 2800ms、820ms 径向蒙版揭开；首次无缓存时纸幕并随配置切墨玉，不额外等待。
- 主页→工作区 280ms 退出 + 360ms 进场；右栏指示条 160ms `translateX + scaleX` + 面板 6px 淡入；`mask-image` 为 MOTION 规范唯一例外；reduced-motion / perf-lite 仅淡出或即时。
- 守卫：`tests/test_startup_motion.py`、`tests/test_home_view.js`、`tests/test_chrome_layout.js`、`tests/test_ui_config.js`、`tests/test_motion_spec.py`、SMOKE E376。

## 验证

- 离线门禁：`python tests/run_all.py --full` **180/180 passed**（40 py + 140 js）；`python scripts/check_arch.py` PASS（27 ADR、92 scripts、21 modules、`app.js` 4,275 行 / 预算 4,318）；`cd electron && npm test` **12/12 contracts PASS**。
- Dev 冒烟（2026-12-24，用户指定以 dev 为准，不构建/不冒称安装版；隔离临时 profile + 合成 fixture，不读/不改真实项目）：`docs/SMOKE_RESULTS.md` 2026-12-24 节。
  - E376：启动幕布 opacity 1 → `is-leaving`（约 1.05s）→ 工作区；指示条 `translateX(0px) scaleX(27)`，QA 页签 `translateX(42px) scaleX(43)`。
  - E377：300 段虚拟脚手架，仅把 `listRows` 的旧行状态改为 edited、`rowStatuses` 保持 confirmed，4.5s/7.5s 后行 1 仍「已确认」；当 meta 也改 edited（双源一致）后按既有规则降为「编辑」。
  - E378：原文复制 2 行、无行号/目标列/空行，v2 tokens 含 `tag:mq:rxt` 身份 + newline；译文复制只含译文；混合选区仅 `text/plain` 且 toast；失焦后粘贴可绑定原文 Tag（目标出现 1 个 Tag pill，3 行、右侧统计更新）；跨段原文无该 Tag 时跳过 1 个并保留文字/换行（2 行、统计更新）。30s 以上仅由无内存缓存实现的离线守卫覆盖，未做实际等待。
  - E379：TB 命中「力」（单字）与「が」「3」「A」等单字符；`serapi-term-src/tgt` 仅 1 个 range，文本为「力」，单字符非 Han 未高亮。
  - E380：正常选中及 `readSegment` 失败（`_detailUnavailable=true`）两种路径，未输入任何字符时 `punct-full` 已有 2 个 ranges。
- 本轮未在真实 memoQ 长文档上复跑确认/回写/复制回读，也未构建/安装 Setup；P0 既有真机证据沿用，以上 dev fixture 仅验证本轮代码路径。发布包由 tag 触发的 Windows workflow 构建 Setup。

## 数据流向

- E377：仅本机 memoQ Engine 只读状态接口（`listRows` / `rowStatuses` / `refreshRowCacheByRow`）；无新网络目的地、存储、日志或遥测。
- E378：复制粘贴内容只经 OS 剪贴板（text/plain、text/html、自定义 MIME；不写盘/localStorage/网络）；粘贴 Tag 校验只在本地；不新增外发目的地或日志字段。
- E379/E380：仅在渲染进程内对已有命中/DOM 文本做高亮；无新读取、网络、IPC、存储或日志。
- E376：仅新增 `localStorage["serapi:startup-tone"]`（`light|dark`，不含正文/账号/URL/GUID）；无新网络/IPC/磁盘/遥测。

## 未覆盖与已知边界

- 真机安装版尚未逐项复测本轮 E376–E380；本轮按用户指示使用 dev（隔离临时 profile + 合成 fixture）冒烟，真实 memoQ 的确认保护窗到期路径、真实 Tag 身份复制回读、复杂换行组合仍需在日常使用中观察；未重跑 N1–N24 全量矩阵。
- E380 正常选中仍存在既有的 2 次顺序 `renderPunctuationView`（仅第一次改 highlights/overlay，第二次缓存命中）；未观察到可见闪烁，不将其宣称为已消除。
- E378 跨列混合选区文本按源列在前/目标列在后的 DOM 顺序拼接；只选空白行时退回浏览器默认复制；外部仅保留纯文本时 Tag 标签按文本插入（设计如此）。
- E379 的 `\p{Script=Han}` 同时包含 Han script 的少数符号（如「々」「〇」）；单字此类 TB 术语会高亮，与规则一致。
- 既有已知边界沿用：E332 反向切换约 0.3s 残余、E307 启动首屏短前窗（如有）、macOS 本轮不构建。
- logo / 图标资产保持现状（仍为旧双气泡）；本轮未改任何图标、任务栏或空态素材。

## 安装包

- Windows Setup 由 `v2.5.2` tag 触发的 Windows release workflow 构建并附加资产；Release body 由本说明与 CI 生成的 installer checksum 组成。channel=`latest`，会向稳定版用户自动推送（前提是 release gate 通过）。
