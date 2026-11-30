# Bug 账本

记录已修复或待修复的 bug、根因类别和守卫位置。守卫必须能在同一类问题再次出现时失败。

## 2026-12-01

| bug | 根因类别 | 守卫 |
|---|---|---|
| 段列表状态筛选（旧 全部/关注/审校/完成）只在已加载 `segments` 上本地过滤：长文档未加载块里的段永远不命中，却看起来像“全文筛选” | 逻辑错误 | 2.0.5 改为分类（全部/确认/R1/R2/拒绝）+ 全文状态索引（`rowStatuses` metaOnly 扫描）后本地判定；`tests/test_status_filter.js` + `tests/test_filter_runtime.js` + `electron/tests/workspace-contract.js` + `tests/test_full_document_ops.py`；SMOKE E104（待真机验证） |
| 原文/译文过滤输入只做已加载段本地匹配；工作区里的 memoQ 原生 `filterReq` 路径是死代码，旧的 `startRows` + 重复全量刷新策略既慢又会把命中数当成文档总数 | 逻辑错误 | 2.0.5 统一为“全文语料 scanRows 一次 + 缓存 + debounce + 结果段号驱动列表”；`tests/test_status_filter.js` + `tests/test_filter_runtime.js` + `electron/tests/workspace-contract.js`；SMOKE E105（待真机验证） |
| 快速切换分类/连续输入时，旧全文请求的迟到结果覆盖新分类结果 | 逻辑错误 | `electron/workspace/full-filter.js` 的请求序号守卫（每个 await 后校验 `state.seq`，旧结果标记 superseded 且不应用）；`tests/test_status_filter.js` + `tests/test_filter_runtime.js` 覆盖旧请求丢弃；SMOKE E104/E105 |
| 旧原生过滤路径把过滤结果直接替换 `segments`/`documentRowTotal`，过滤后全文骨架、真实总段数、焦点行会丢失 | 状态模型 | 2.0.5 过滤只提供命中段号（`filterHits`），不再替换骨架/总数；清除恢复原骨架与滚动位置；`tests/test_filter_runtime.js` + `electron/tests/workspace-contract.js` + `docs/FULL_DOCUMENT_OPS.md`；SMOKE E103/E104 |
| 状态分类使用本地缓存状态而非服务端状态，可能与 memoQ 不一致 | API 语义 | 状态索引走 `rowStatuses` metaOnly；缺行计“状态未知未计入”不猜；本地确认/拒绝/写回只补单行；`tests/test_status_filter.js` + `tests/test_filter_runtime.js` + workspace-contract；真实 memoQ 状态一致性待 SMOKE E104 验证 |

## 2026-11-30

| bug | 根因类别 | 守卫 |
|---|---|---|
| 工作区刷新后虚拟骨架完整但 `virtualRowsEnabled=false`，滚动退回短窗口语义 | 状态模型 | 首次加载写入文档 URL；刷新观察到完整骨架时重新激活；`electron/tests/workspace-contract.js` + 真机刷新复测 |
| 真实长文档虚拟滚动后保存/确认报“写入行与当前活动行不一致”，本地草稿不落库 | 集成崩溃 | `bridge/rows_api.js` 的 windowRows 保留已加载块行缓存（上限 2000）；`tests/test_rows_scan.js` 钉住跨窗口缓存；真机第 1615 段保存/确认/刷新已通过 |
| 滚动会改变当前选中行；memoQ 只应在用户选行时改焦点 | 状态模型 | 滚动只加载视口块，不调用 selectSegment；后台块加载不重渲染编辑器；`electron/tests/workspace-contract.js` + `docs/SMOKE.md` E103 |
| 段列表显示未加载骨架，编辑器却显示上一行缓存内容，用户误以为可编辑 | 状态模型 | 滚动时当前行跟随视口；未加载行编辑器显示 skeleton 并禁止输入；`electron/tests/workspace-contract.js` + `docs/SMOKE.md` E102 |
| 滚动窗口切换后把完整文档总数覆盖成窗口长度，滚到底不再加载 | API 语义 | `windowRows`/渲染层总段数取最大值；`tests/test_rows_scan.js` + `docs/SMOKE.md` E100 |
| 数据窗口切换后 TM/TB 一直显示“正在读取”，因为 Engine 活动行未跟上 | 集成崩溃 | hits 按 rowId 读取，不再用活动行不匹配拒绝有效回包；`tests/test_hits_prefetch.js` + `docs/SMOKE.md` E101 |
| TM/TB 详情每次切段都重新请求，冷启动慢且体感不如原生 | 集成性能 | 按 rowId 预取相邻行 raw hits，选中时映射；缓存 60 秒；`electron/tests/workspace-contract.js` + `docs/SMOKE.md` E101 |
| 长文档快速滚动会不断追加页面，最终把整份文档数据都拉进内存 | 集成崩溃 | 行号骨架 + 100 段分块缓存/淘汰；未加载行 skeleton 且禁止写；`tests/test_rows_scan.js` + `electron/tests/workspace-contract.js` + `docs/SMOKE.md` E100 |
| 浅色背景上次要灰字对比度不足，右栏文字看不清 | UI 可访问性 | 外观设置新增“文字对比度：标准/加深/高对比”；`electron/tests/workspace-contract.js` + `docs/SMOKE.md` E99 |
| 自动跳段/普通选段激活 Engine 行，导致闪屏和状态副作用 | 集成崩溃 | 选段详情只按 rowId 读取，未就绪显示加载占位；`electron/tests/workspace-contract.js` + `docs/SMOKE.md` E95 |
| 段信息只显示固定字段，红框里的预览 label/value 内容丢失 | API 语义 | 解析全部 preview 行的 label/value，raw preview 单独只读展示；`tests/test_preview_context.js` + `docs/SMOKE.md` E96 |
| 相似句按宽泛 bigram/LCS 匹配，和 TM 重复且噪音大 | 逻辑错误 | 句式骨架签名 + 高阈值分组；`tests/test_similar_patterns.js` + `docs/SMOKE.md` E97 |
| 相似句常驻右栏挤压 TM/TB、段信息，且 QA 被收进页签 | UI 布局 | 恢复原右栏顺序，QA 始终显示；相似句改为按钮打开的抽屉；`electron/tests/workspace-contract.js` + `docs/SMOKE.md` E98 |
| 长文档确认后约 5 秒，memoQ Engine 原生 autosave 又 PUT 同内容，把行状态改回 edited | API 语义 | 确认后 watchdog：6 秒后核对服务端状态与目标文本，内容未变才补一次 confirm；`electron/tests/workspace-contract.js` + `docs/SMOKE.md` E93 |
| 长文档 1482+ 段信息角色/上下文空白；preview 只解析 files[0] 的 67 行 | API 语义 | 预览按 `rowIdsByStructuralIds` 逐文件解析并合并；`electron/tests/workspace-contract.js` + `docs/SMOKE.md` E94 |
| 底部进度显示“0 / 已加载行数”，不是完成字数/字符数 | API 语义 | `tests/test_rows_meta_api.js`（GET `/rows/meta` 契约） + `docs/SMOKE.md` E75 |
| 字数/行数限制只能进设置改，超限标记要重载才更新 | 逻辑错误 | `electron/tests/workspace-contract.js`（实时 limitSnapshot/UI 入口） + `docs/SMOKE.md` E76 |
| 全角/半角标点与空格肉眼难分 | 逻辑错误 | `electron/tests/workspace-contract.js`（CSS Highlight/蓝点 overlay） + `docs/SMOKE.md` E77 |
| 账号页快捷服务器无法命名/删除，连接时无保存选择 | 逻辑错误 | `electron/tests/workspace-contract.js`（名称/保存开关/删除） + `docs/SMOKE.md` E78 |
| 628 段长文档确认后状态又变已编辑；无修改 Ctrl+S 也变已编辑 | API 语义 | `statusDowngradeAllowed` + `_userEdited` 守卫；`electron/tests/workspace-contract.js` + `docs/SMOKE.md` E71 |
| 预览表格某行 speaker 为空却被上一行角色覆盖，造成误导 | 逻辑错误 | 每行独立解析，空 speaker 保持空；`tests/test_preview_context.js`（空 speaker 不继承）+ `docs/SMOKE.md` E79 |
| 标点悬浮窗跟着鼠标走，转全/半角按钮点不到 | 逻辑错误 | `electron/tests/workspace-contract.js`（sameTarget/延迟隐藏） + `docs/SMOKE.md` E77 |
| Engine 改成已编辑但 Serapi 仍显示 R2；metaOnly 缺行时状态不更新 | API 语义 | 事件 rowIds + 单行强制刷新 + 双源校验；`workspace-contract` + `docs/SMOKE.md` E71/E80 |
| Ctrl+Enter 自动跳段后立即输入，被异步详情回填覆盖 | 集成崩溃 | 编辑代际/脏保护 + 自动跳段取消；`workspace-contract` + `docs/SMOKE.md` E81 |
| 长文档 Ctrl+Enter 确认后本地 R2、Engine 仍 edited | API 语义 | 空 `_serverTgt` 基线导致不必要的写回，写回与确认竞争；以 `seg.tgt` 兜底基线；`workspace-contract` + `docs/SMOKE.md` E71/E80 |
| 字数限制把整段字数都算到第一行，第二行显示 0/N | 模型漂移 | 限制改读 `projectLines(tokens)`，不再读独立的 `tgtLines`；sidecar 也从 runs 投影行；`tests/test_workspace_lines.py` + workspace-contract；SMOKE E85 |
| Ctrl+A 只能选中当前 contenteditable，Enter 不能清空全段 | 交互模型 | 编辑器级全选 + 全选后 Enter/Backspace 清空所有 target 行；workspace-contract；SMOKE E86 |
| 网页/TM 纯文本粘贴带外部 HTML 样式 | 集成污染 | paste 只取 `text/plain`，多行按纯文本行重建；workspace-contract；SMOKE E86 |
| 长文档确认落到错误行，本地 R2/Engine edited | P0-04 行 ID | 确认调用传 write 使用的 rowId，并校验返回 rowId；`bridge/row_ops.js` + workspace-contract；SMOKE E87 |
| 相似句式不在 TM 阈值内，手动复制相邻段效率低 | 工作流缺口 | 当前文档内的单句/2–3 段组相似检索；源文 diff + 子句模板；只显式采用、不自动保存；`tests/test_similar.js` + workspace-contract；SMOKE E88 |
| 更新后本地词典完全查不到 | 打包/迁移路径 | portable 不带 dictionaries；个人库配置路径被固定路径覆盖，旧迁移标记跳过 assets；随包携带词典 + 配置路径解析 + v2 个人库补迁；`tests/test_assets.py`/`test_userdata_migration.py` + packaging-contract；SMOKE E89 |
| QA 问题点击只看行，不跳转/不高亮对应文本 | 交互缺口 | 按 `q.line` 选中并滚动视觉行，CSS Highlight 标出 `q.match`，行加 `qa-focus`；不再改写编辑区 HTML；workspace-contract；SMOKE E90 |
| 标点浮窗在离标点很远的行尾也出现 | 命中范围 | 仅在指针落在字符 range 的字形框内触发，浮窗以字符 baseline/box 为锚点固定；workspace-contract；SMOKE E91 |
| 有段信息的行右栏显示空的“—” | 异步事件 | 新版 `segmentInfo` 立即返回空 stub，真正注释通过 `segment-info` 事件到达；工作区未监听该事件；补事件处理并更新段信息；workspace-contract + 定向 DOM 测试；SMOKE E92 |
| TM 命中带 Tag/换行却按纯文本插入，用户不可见 | API 语义 | sidecar 保留 `tgtTokens/tagDefs` + Tag 徽标/映射插入；`tests/test_sidecar_hit_tokens.py` + `docs/SMOKE.md` E82 |

## 2026-11-27

| bug | 根因类别 | 守卫 |
|---|---|---|
| 左栏向上滚到顶不能加载前面的行 | 集成崩溃 | `tests/test_segment_sync.py`、`tests/test_new_editor_rows_api.js`（向上补窗口） |
| QA 行数相同却误报“行数不相等” | 逻辑错误 | `tests/test_lint.js`（视觉行数一致时忽略换行 token 表示差异） |
| 左栏滚轮到底偶尔不加载更多 | 集成崩溃 | `tests/test_segment_sync.py`（新版扩容失败自动重试） + `docs/SMOKE.md` 滚轮检查 |
| 确认后左栏绿但服务器仍是已编辑 | API 语义 | `tests/test_new_editor_actions.js`（确认态连续两次读取） + `docs/SMOKE.md` N4 |
| 超长单段译文编辑器白屏/卡顿 | 集成崩溃 | `tests/test_long_segment_editor.py`（超长段禁用逐行卡片自绘） + `docs/SMOKE.md` N3 |
| Ctrl+K 选中词语卡死/闪退 | 集成崩溃 | `tests/test_concordance_shortcut.py`（选区检索延迟到下一轮事件循环） |
| Ctrl+E 新版术语添加不可用 | API 语义 | `tests/test_term_add_new_editor.py` + `tests/test_capabilities.js` |
| 安装包缺 `preview_context.js`，启动 FileNotFoundError | 产物完整性 | `tests/test_packaging.py` 静态资源清单回归 |
| R2 确认 `proofread` 被映射成“已编辑”黄色 | API 语义 | `tests/test_row_status.js` + `tests/test_incremental_sync.py` |
| Ctrl+Enter 保存后卡死（缺 `QTimer`/`json` 导入） | 集成崩溃 | `tests/test_save_flow.py`（离线覆盖调用路径） |
| 新版确认/拒绝只改本地、原生状态不前进 | API 语义 | `tests/test_new_editor_actions.js` + `docs/SMOKE.md` N25–N27 |
| 只读术语命中无法插入译文 | 逻辑错误 | `tests/test_hits.js`、`tests/test_new_editor_hits.js` + `docs/SMOKE.md` N25 |
| F9 新版插入多余换行 tag | API 语义 | `tests/test_tag_insert.py` + `docs/SMOKE.md` N26 |
| Shift+Enter 拒绝批量端点 HTTP 405 | API 语义 | `tests/test_new_editor_actions.js` + `docs/SMOKE.md` N27 |
| 原生确认后编辑器状态不实时同步 | 集成崩溃 | `docs/SMOKE.md` N28（按 rowId 刷新缓存 + DOM 状态观察） |
| 新版 TB 编辑走旧 QTermService/Core | API 语义 | `tests/test_new_term_edit.js` + `tests/test_term_quick_add_new.js` + `docs/SMOKE.md` N29 |
| 换行 tag 写回值与原文不同 | API 语义 | `tests/test_preview_context.js`（原始 symbol 复用） |
| 左栏滚轮到底不加载更多 | 逻辑错误 | `tests/test_segment_sync.py` |

## 说明

- 根因类别固定为：产物完整性 / API 语义 / 集成崩溃 / 逻辑错误。
- 离线可复现的必须写回归测试；不能离线复现的必须写 `docs/SMOKE.md`，并在交付说明中列出“待用户真机”。
- 登记由 `tests/test_process_guards.py` 检查：HEAD/暂存区是修复提交、改到宿主/桥接代码，却没改本文件时——
  L0 只**提醒**（自动化分不清「新 bug」和「已有条目的同类修补」）；严格模式会阻断：
  `tests/test_process_guards.py --strict`，或装钩子 `git config core.hooksPath .githooks`（`.githooks/pre-commit`）。
- fixture 必须脱敏；真实响应样本不得包含真实项目/文档 GUID、正文、用户名。


## 2026-11-28 Electron 迁移真机问题（脱敏）

| bug | 根因类别 | 守卫 |
|---|---|---|
| 登录并打开文档后工作区仍是演示数据，不自动切回 | 启动快照早于真实文档加载；缺少 listRows 轮询与自动切回 | `docs/SMOKE.md` E1；`electron/workspace/app.js` 的 `refreshWorkspaceFromEngine` / `pollEngineForRealRows` |
| 服务器地址保存失败会阻断连接 | 打包 sidecar 写 profile 被 ACL 拒绝 | `docs/SMOKE.md` E1 已知边界；sidecar `config.remember_server` 失败后主进程兜底 + 前端继续连接 |
| 重启后需重新登录 memoQ | 本机 Chromium profile 的 `Network/Cookies` 未落盘（会话级登录） | `docs/SMOKE.md` E4；待修复 |
| 文档打开后需自动隐藏 Engine | 读链完成但未切换回 Workspace | `docs/SMOKE.md` E1；真实写回/确认验证见 E3 |
| memoQ 项目/文档链接通过 `window.open` 打开，新窗口没有 bridge，工作区永远等不到数据 | 集成导航 | `electron/main.js` 的 `setWindowOpenHandler`：同站链接改为当前 Engine BrowserView 内导航；`docs/SMOKE.md` E1 |
| 工作区确认后几秒又变回草稿 | 异步确认与自动列表刷新竞态：先乐观显示已确认，旧 listRows 快照覆盖 | `docs/SMOKE.md` E5；`electron/workspace/app.js` 的 `pendingRowStatus` + `row-action-result` 处理 |

| 从资源管理器/无 stdout 管道启动后，主进程注入 bridge 时 `console.log` 触发 `EPIPE: broken pipe` 并弹主进程 JS error | 集成崩溃：GUI 进程 stdout 不可写 | `electron/tests/host-contract.js` 断言 `installSafeConsole` / stdout error handler；`docs/SMOKE.md` E6 |
| memoQ 里确认或编辑后，工作区状态/译文不实时刷新 | 只依赖 DOM 事件，缺轮询与当前段重读 | `docs/SMOKE.md` E7；`workspace/app.js` 的 `syncRowStatuses` / `scheduleDetailSync` |
| 语境卡片显示原始 `mq:rxt` 或 preview sourcecell 占位串 | 上下文文本来源不对、未格式化标签 | `docs/SMOKE.md` E8；`workspace/app.js` `renderContext` + `formatContextText` |

| 打开文档时已确认/已审校行只显示草稿 | sidecar 状态映射缺 reviewer1/reviewer2，落在默认 draft | `electron/tests/workspace-contract.js` / `docs/SMOKE.md` E9；`electron/sidecar.py` `_STATUS_MAP` |
| 左栏段列表显示 `[mq:rxt]` 而不是 tag 值 | listRows 丢掉 srcTags；未把 displaytext 映射进摘要 | `electron/tests/workspace-contract.js` / `docs/SMOKE.md` E9；`sidecar.py` `srcTags` + `segTagsHtml` |
| 语境/段信息拿不到 speaker/字数上限等 preview 信息 | previewContextReq 命中缓存时只返回 cached，不带 rows，且 context 只用本段源文 | `electron/tests/workspace-contract.js` / `docs/SMOKE.md` E10；`preview_context.js` 返回 rows；`applyPreviewContext` |
| 语境栏与左栏重复 | 语境直接重复前后段列表 | `docs/SMOKE.md` E10；`renderContext` 增加角色 chip、同角色优先/相邻补位、目标译文 |


## 2026-11-29

| bug | 根因类别 | 守卫 |
|---|---|---|
| 段列表译文不显示 Tag，原文有 | 产物完整性：rows_store/sidecar 只带 srcTags/srcRuns | `electron/tests/workspace-contract.js` targetInlineHtml；`docs/SMOKE.md` E11 |
| TB 双击插入落在段首而不是光标 | 逻辑错误：命中点击后编辑器选区丢失 | `workspace/app.js` `rememberTargetSelection`；`docs/SMOKE.md` E11 |
| 语境卡角色字体过大、风格不一致 | UI 一致性 | `workspace/styles.css` `.ctx-speaker`；`docs/SMOKE.md` E11 |
| QA 缺少/多出 Tag 显示 `mq:rxt` 原始名 | 人类可读性 | `tests/test_lint.js` tagLabel；`docs/SMOKE.md` E11；`docs/AGENT_CHECKLIST.md` 第 9 节 |
| Engine 确认后编辑器状态滞后 | 集成：status 缓存轮询过慢 | `workspace/app.js` 0.9s 轮询 + refreshRowCacheByRow；`docs/SMOKE.md` E7 |
| Ctrl+Enter 确认后不跳下一行 | 逻辑错误：只确认未导航 | `workspace/app.js` 确认后跳下一个未锁定段；`docs/SMOKE.md` E11 |
| macOS 关窗后重新打开，窗口不回来（菜单栏图标在、无第二个 Dock 图标、窗口不可见） | 逻辑错误：macOS 单实例由系统保证，重开只发 `activate`；关闭只是隐藏，而 `activate` 只在窗口数为 0 时建窗 | `electron/tests/host-contract.js` 的 `activate` 断言（按 handler 体切片，避免误匹配相邻 handler）；`docs/SMOKE.md` M5 |

| TB 详情缺少多语种/定义/例句 | 功能缺口：详情只展示 s/t/meta | `workspace/app.js` termDetailReq + `docs/SMOKE.md` E12 |
| TB 右键没有编辑/删除入口 | 功能缺口 | `workspace/index.html` hitMenu / `workspace/app.js` initHitMenu；`docs/SMOKE.md` E12 |
| 设置面板按钮文字竖排、关闭按钮难读 | CSS 冲突：ghost-btn 固定 27px 与文字按钮共用 | `workspace/styles.css` ghost-btn 拆分 + 关闭按钮样式；`docs/SMOKE.md` E12 |
| 段列表筛选按钮歪斜 | 字体粗细/行高不一致 | `workspace/styles.css` filter 固定高度和 flex 居中；`docs/SMOKE.md` E12 |
| 译文↑↓在单行内跳到行首行尾 | 未实现跨行/跨段移动 | `workspace/app.js` moveTargetCaret；`docs/SMOKE.md` E12 |

| 设置面板臃肿、QA 规则无扩展空间 | 交互结构 | `qaRulesEdit` 独立质量检查窗口；`docs/SMOKE.md` E13 |
| 更多菜单与设置重复且无目标 | 导航重复 | 更多菜单项 `data-setting` + 高亮设置行；`docs/SMOKE.md` E13 |
| TB 详情只有编辑按钮，没有右键菜单 | 交互缺口 | 命中条/详情右键菜单；`docs/SMOKE.md` E13 |

| 删除术语后 TM/TB 仍显示对应条目、切段不更新 | 集成缓存/竞态：旧命中与旧行缓存覆盖 | `workspace/app.js` hitsLoadSeq + refreshRowCacheByRow；`docs/SMOKE.md` E14 |
| 删除术语用原生 window.confirm | UI 一致性 | `#confirmOverlay` 项目内弹窗；`docs/SMOKE.md` E14 |
| 原文/译文无 TB 术语高亮 | 功能缺口 | CSS Custom Highlight API；`docs/SMOKE.md` E14 |
| ↑/↓ 在单行段会切换段 | 交互错误 | `moveTargetCaret` 只做编辑框行导航；`docs/SMOKE.md` E14 |

| 浏览器用户名密码可登录，Serapi Engine 返回 400 | 兼容性/会话：Electron Chromium 124、旧 UA、旧 CSRF 缓存 | `electron/main.js` UA Chrome/158；Engine 缓存/CSRF 清理后待真机登录验证 |

| Serapi 登录 400 | 兼容性/会话：旧 UA + 旧 CSRF/缓存 | 已换 Chrome/158 UA 并清理 Engine 缓存/CSRF；真机用户名密码登录成功（2026-11-29） |

| 删除术语提示 `missing api` | 集成缺口：termDeleteReq 只加到 allowlist，未暴露到 window.__md.api | `workspace-contract` 断言 termDeleteReq；重启后 Engine API 类型为 function |

| Engine 页面打不开时用户只看到空白/无提示（DNS、证书、拒绝连接都一样） | 集成崩溃：`did-fail-load` 只写 console，欢迎页在 `loadEngine` 返回时已隐藏 | `electron/engine-errors.js` 错误码映射 + `electron/tests/host-contract.js`（isMainFrame/ERR_ABORTED/通知事件断言）+ `docs/SMOKE.md` E17 |
| 打包 allowlist 缺 `external-engine.js`、`engine-errors.js`，包内启动 `require` 直接失败 | 产物完整性：`build.files` 手写清单跟不上 `main.js` 的 require | `electron/tests/packaging-contract.js` 按 `main.js` 的 `require('./…')` 扫描 `build.files` + `docs/SMOKE.md` E17 |
| 升级后登录失败，memoQ 页面显示“服务器不可用”；登录 POST 返回 400 | 兼容性/会话：旧 Chromium profile + 旧 cookie/CSRF 快照跨大版本失效（干净 profile 同一请求 200） | 自动迁移：`userData/profile-version.json` + `clearStaleLoginState`（保留 localStorage）；`electron/tests/host-contract.js` 迁移断言；`登录诊断-干净环境.cmd` / `重置登录环境.cmd` / `reset-login.command`；`docs/SMOKE.md` E18 |


## 2026-11-29 登录/打包回归

- **旧 profile 导致登录 400**：Chromium 大版本变化后旧 cookie/CSRF 失效。守卫：profile marker 存在且大版本变化时只清登录态；marker 改存可写 session 目录；无 marker 不再清登录。见 `electron/main.js`、`electron/tests/host-contract.js`。
- **旧 Cookie 快照反复污染登录**：快照改为 `SerapiSession/cookies.json`，随 profile 目录重置；旧机器级快照启动时删除，不再读取。见 `electron/tests/host-contract.js`。
- **打包复制运行中 profile 失败**：Chromium profile 不再放在 `node_modules/electron/dist`，优先用户数据目录；`electron-builder` 升级到 26.18.0。
- **多标签切换 reload**：每个 Engine tab 独立 BrowserView，关闭只销毁自己的 view；守卫见 `electron/tests/host-contract.js`。

- **术语删除 API 不可用**：新版 editor 的 `DELETE /resources/termbases/<tb>/entries/<id>` 返回 405；`entries/delete` 422/400 也不是删除路由。守卫：命中菜单隐藏删除项，避免假成功。真机待 memoQ 提供接口；测试探针条目需在 memoQ 术语库 UI 手动删除。


### 2026-11-29 登录页反复“服务器不可用”

| bug | 根因类别 | 守卫 |
|---|---|---|
| 启动后仍恢复/重写旧 `cookies.json`，登录页回归“服务器不可用” | 集成/会话：Cookie 快照与原生 Chromium store 并存，旧 CSRF/auth Cookie 反复污染登录 | 已删除 JSON/注册表 Cookie 快照主链路：只保留原生 Cookie store；启动清理遗留快照。守卫：`electron/tests/host-contract.js` 断言无 restore/save 路径、启动清理；`docs/SMOKE.md` E22/E34 |


### 2026-11-29 登录 POST 400（原生旧 Cookie）

| bug | 根因类别 | 守卫 |
|---|---|---|
| JSON 快照已删，登录仍然 `POST /memoqweb/login/api/account/login` 400 | 集成/会话：原生 Chromium Cookie jar 仍带上一会话的旧 CSRF/auth，登录页直接复用 | `electron/main.js` 进入 memoQ 登录页时清除该 origin 的原生 memoQ Cookie 并重载一次；`electron/tests/host-contract.js` 断言清理函数/登录页限定/日志；`docs/SMOKE.md` E35 |


### 2026-11-29 原文含 Tag 时编辑区空白

| bug | 根因类别 | 守卫 |
|---|---|---|
| 左侧段列表有 `${PlayerName}`，中间编辑区原文/译文空白、看不到 Tag | 逻辑错误：listRows 的 `srcRuns/tgtRuns` 是扁平 run 数组，编辑器 `runsFor()` 直接把它当作“每行数组”，`[0]` 取到单个 run 后渲染为空 | `electron/workspace/run-lines.js` + `tests/test_run_lines.js`（扁平 run→行）；`electron/tests/workspace-contract.js`；`docs/SMOKE.md` E37 |


### 2026-11-29 切段后 TM/TB 不加载

| bug | 根因类别 | 守卫 |
|---|---|---|
| 切到另一段再切回来，右侧 TM/TB 仍是上一段结果或不刷新 | 逻辑错误：`loadSegmentDetail()` 对 `_detailLoaded` 段落直接 return，只加载一次详情，后续聚焦不再触发 `loadHitsForSegment()` | `electron/workspace/app.js` 的 detail 已加载分支调用 hits 加载（命中 60s 缓存则立即渲染）；`electron/tests/workspace-contract.js`；`docs/SMOKE.md` E38 |


## 2026-11-29

| bug | 根因类别 | 守卫 |
|---|---|---|
| 2.0 冷启动不自动读取段列表；打开 Engine 后才出现 | 集成崩溃：Engine BrowserView 被 remove 后渲染器被节流 | `electron/tests/host-contract.js` 校验离屏附着/关闭后台节流；SMOKE E51 |
| 点新段仍显示上一固定段 | 逻辑错误：readSegment 在活动行未切换时回退到 activeView | `electron/tests/workspace-contract.js` 校验 activateRow-before-read；SMOKE E51 |
| Ctrl+G 无应用内跳转 | 缺失功能：window.prompt 在 Electron 不可用 | jumpOverlay + jumpToRow allowlist；SMOKE E51 |
| 发布包可能携带开发机 Chromium profile | 产物完整性：electronDist 含 SerapiSession | `prepare-app-build.cjs` + `verify-clean-package.cjs` + packaging-contract |

| 跳转输入行号闪退 | 边界/异常：越界目标直接进入 Engine jumpToRow | `workspace-contract` 越界/超时/重入守卫；SMOKE E52 |

| 长文档跳转目标行被第 1 行替换 / 列表只到 100 段 | 竞态 + 身份覆盖：旧窗口快照覆盖目标窗口，或 readSegment 回退活动行后覆盖当前段 no | `workspace-contract` 校验 `jumpToRows`、总段数同步和 `detail.no === seg.no`；SMOKE E53 |
| 登录/打开文档后不自动读取段列表 | 轮询被 Engine 可见性门控 | `workspace-contract` 校验隐藏状态仍轮询；SMOKE E53 |
| Ctrl+E 只能填一侧选中文本 | Chromium 只有一个 Selection | `paneSelectionMemory` + `selectionchange`；SMOKE E53 |
| 设置页字数限制/对比方式找不到 | 入口埋在 Tag Profile 弹层，设置页无控件 | 分区设置页 + 项目 settings 持久化；SMOKE E53 |
| 超限行无编辑框内提示 | 只加 `.over-limit` class，无样式和计数 | `.over-limit` 行内样式 + editorStat/editorLimitHint；SMOKE E53 |
| TM/TB 显示顺序不可选 | 前端固定原始顺序 | `hit_order` uiConfig + 设置分段控件；SMOKE E53 |

| 编辑框 Enter 只在 01 行内换行，内容不进入 02 行 | 编辑模型错误：Enter 只插入 `<br>`，未拆成新的 target line/row | `insertTargetLineBreak` 按 caret 拆行并同步 `tgtLines/tgtRuns`；`workspace-contract` 守卫；SMOKE E54 |

| 上下键不能切行 | `moveTargetCaret` 仍在同一 `.code-row` 内找多个 `.target-text`，但实际一行一个 target cell | 改为在相邻 `.code-row` 间移动；SMOKE E55 |
| 行首退格不能删除换行并合并 | 缺少行首 Backspace 处理 | `mergeTargetLineIntoPrevious`；SMOKE E55 |
| 原文换行 Tag 在编辑器中被丢弃，写回/确认后末尾多 Tag | `rows_store.sourceRuns` 和 sidecar `tag_views` 丢弃 mq:ch，编辑模型不知道原文行结构；写回重复使用首个 newline symbol | 保留 `{t:newline}` run + 写回按顺序消费原文 newline symbols；`test_newline_runs.js`/`test_newline_tags.py`；SMOKE E55 |
| Ctrl+D 被词典占用 | 词典快捷键和资产捕获混用 | 选中自动查词，Ctrl+D 仅打开个人资产；SMOKE E55 |
| 语词检索不显示触发词/作者，Tag 样式不一致 | 结果渲染只做纯文本转义 | 高亮 `.ci-hit`、复用 `renderTagPill`、显示 `item.user`；SMOKE E55 |
| 过滤结果只有前 100 行 | 过滤后仍只读取首个缓存窗 | `startRows` allowlist + `loadAllFilteredRows` 自动加载全部命中行；SMOKE E55（待真机验证） |

| 确认后末尾多出换行 Tag | 目标行模型把“仅用于对齐原文的空 target 行”也当成了真实目标行，`buildTargetTokensFromDom` 在每个 target cell 之间插 newline | 行标记 `source-only`，draft/tokens 忽略这些占位行；只有用户按 Enter 或实际输入才提升为真实目标行；`workspace-contract` 守卫；SMOKE E56 |

| 确认后自动跳下一行，已确认行被改成“已编辑” | 详情加载无差别先 `activateRow`，聚焦/激活 Engine 行会触发 memoQ 编辑态 | `loadSegmentDetail` 先按 rowId 读取并校验；只有虚拟网格未渲染时才 activate；SMOKE E57 |

| 编辑区分割条位置跑到左侧 | 行数据加载后没有重新计算 handle，absolute left 停留在初始值 | `renderEditor` 后和 `ResizeObserver` 中调用 `updateSplitHandle`；SMOKE E58 |
| 原文/译文语言标签不随文档变化 | 列头写死“日本語/中文”，只更新 crumb | `refreshPageMeta` 解析 `pageMeta`/`projectInfo` 并同步列头；SMOKE E58 |

| 写入术语提示找不到术语库 / `newTermApi is not defined` | `terms_add.js` 用未定义的单数函数覆盖了 bridge 的 `termContextReq` | 删除覆盖，复用 `newTermApi` 之外的 bridge 实现；术语按钮居中并移除左侧说明；SMOKE E59 |
| 跳行后段列表滚动到底不加载 | 段列表没有滚动加载监听，只有过滤专用 `startRows` | 新增 `prevRows` allowlist/API 与上下滚动加载，保持滚动位置；SMOKE E60 |
| 原文/译文不能同时保留选中 | 原生 selection 只能存在一个 contenteditable | 使用 CSS Custom Highlight 保留另一侧 range，Ctrl+E 仍同时读取两侧记忆；SMOKE E61 |
| 背景面板不透明度范围太窄 | 设置只允许 55–100，编辑器不透明度固定由面板推导 | 面板/编辑器各 20–100，强度/模糊/暗化范围扩大；SMOKE E62 |

| 升级后背景图案/透明度设置丢失 | 背景图片和配置只存在 renderer 的 localStorage，升级/存储清理后直接丢失 | 图片与配置写入稳定 userData 的 `background-image`/`background-meta.json`；首次启动迁移 localStorage 与旧 `bg.png/bg.jpg`；SMOKE E63 |

| 最新源码仍无法滚动加载/拖分割条 | `bootWorkspace` 在无段时提前 return，跳过了 `initSplitter` 与 `initSegmentScrollLoader` 的绑定；之后 Engine 行加载出来也没有监听 | 两个 listener 在 `loadWorkspaceSnapshot` 前绑定；SMOKE E64 |

| 滚动加载后写回报“写入行与当前活动行不一致，已拒绝” | 目标行未挂载 Engine view，`writeSegment` 回退到旧活动 view 并拒绝 | 写回前 `activateRow(target)`，仅对“不一致”错误重试三次；SMOKE E65 |
| 段列表加载多后界面发卡 | 每轮状态轮询都全量 sidecar 归一化；列表每次加载全量重渲染 | 已实现状态签名短路/自适应退避/加载让路；后续 P1 增量列表、P2 状态轻量化、P3 窗口化见 `docs/PERFORMANCE.md`；SMOKE E66 |

| 滚动加载后写回仍报“写入行与当前活动行不一致” | 仅 activate + 短重试不够；虚拟网格可能尚未挂载目标 view | 写回前轮询 `activateRow` + `readSegment` 直到 rowNo/rowId 匹配（上限 7s），再写；SMOKE E65 |
| 段列表一次加载 100+100 导致滚动条跳动 | 滚动事件在一次页面加载后又触发第二页 | 每页改为 200 行，加载后 420ms 冷却，保持滚动位置；SMOKE E67 |

| 滚动加载后始终无法写回（即使轮询激活） | 目标行在 Engine 虚拟网格中始终没有挂载 view；仅靠 activate/read 轮询无法保证挂载 | 目标 view 缺失/不一致时，用 rows 缓存中的 rowId 走 `/rows/<id>` 直接 PUT；confirm 也按缓存 rowId 兜底；`test_direct_write.js` 守卫；SMOKE E68 |

| 替换背景图片时程序闪退 | 背景按钮走 Electron 原生文件对话框；Electron 45 + Windows Shell 下存在崩溃路径 | 改用页面内 `<input type=file>` + FileReader，不再调用原生对话框；SMOKE E69 |

| 更换大背景图后不生效、重启后设置像没记住 | 背景图以数 MB data URL 写入 CSS 自定义属性，Chromium 会丢弃过大的自定义属性值；host 文件其实已保存 | 显示改用 Blob URL，原始 data URL 只用于 host 持久化；SMOKE E70 |
| 已确认段在左栏成批变成“已编辑”，Engine 逐行重读仍是已确认 | 状态权威错位：`listRows` 是 Engine 行缓存，`applySnapshot`/`syncRowStatuses` 把它当服务器状态；再加 `saveCurrentSegment` 无 `_dirty` 判断也 PUT、成功后本地乐观设 edited，以及 confirmed 被永久 pin | 新增 `rowStatuses`（`POST /rows` `metaOnly`）只读状态刷新，左栏状态以服务端为准；无修改不写回；快照不得把已确认行降级；`pendingRowStatus` 有期限；`test_row_statuses_api.js` + workspace-contract；SMOKE E71 |

| 源段 1 个换行 Tag，写回后目标换行 Tag 编号变 2 | view 写入时 `newWriteSegment` 不复用源段 `mq:ch` 的 PM attrs，而是新建 `output:''`、默认 `type` 的 tag；memoQ 当成新 tag 编号 | 写回前从 `readSegment().srcTokens` 取源段 `mq:ch` attrs，按顺序复用；PUT symbol 同步补 output；`tests/test_preview_context.js` + `tests/test_newline_write_attrs.js` + workspace-contract；SMOKE E72 |

| 左侧点选/选中文本后不显示词典 | `initDictionarySelection()` 只在“启动已有段”分支绑定，冷启动/打开文档后从未执行；`applySnapshot` 又用 `dictionary:null` 每次隐藏 `#dictSection`；无命中/异常静默隐藏 | 绑定移到 boot 开头并幂等；快照不再隐藏用户查询结果；查询中/无命中/失败都显示可见文案并加请求序号；workspace-contract；SMOKE E73 |

| Windows 原生白色标题栏与暖色 UI 割裂 | 默认 `frame` 使用系统标题条，颜色/圆角/字体不受应用控制 | 改用 `titleBarStyle:'hidden'` + 原生 `titleBarOverlay`（36px，透明底、主题 symbol 色），保留系统按钮/Snap Layouts；工作区加 36px 拖拽带，tabstrip 右侧留按钮区；host/workspace-contract；SMOKE E74 |

| 自签 / 内网 CA 的 memoQ 服务器在登录表单出现前就报 `-202 ERR_CERT_AUTHORITY_INVALID`，没有任何放行入口 | 集成崩溃：QtWebEngine 自带证书提示，Electron 默认拒绝，宿主未接 `certificate-error` | `electron/net-trust.js` + `electron/tests/net-trust-contract.js`（默认拒绝 + 配置 origin 白名单 + 记 issuer/subject）；`docs/SMOKE.md` E83 |
| 登录后 Cmd+Q 再启动又要重登 | 集成崩溃：memoQ 下发的是无过期时间的 session cookie，Chromium 正常退出即丢弃；2.0.0 删掉了 JSON 快照后没有替代 | `electron/session-cookies.js` + `electron/tests/session-cookies-contract.js`（只提升无生命周期的 cookie，值不改）；`docs/SMOKE.md` E84 |
| 段列表里「部分编辑」的行显示字面 `undefined` | 逻辑错误：`statusLabels` / `statusClass` 只覆盖归一化后的状态，引擎原始状态（`partiallyEdited`、`proofread`、`manuallyConfirmed`、`translated`）没有条目，渲染时也没有兜底 | `electron/tests/workspace-contract.js` 断言 sidecar 状态表里每个状态都有标签与颜色类；`renderSegmentList` 改走 `statusLabel` / `statusClassOf` |
