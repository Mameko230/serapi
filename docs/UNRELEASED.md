# 未发版变更

> 基线：`v2.5.4`
> 最后更新：2026-12-25
> 维护规则：**每个合入 `main` 的功能或修复，作者在同一个 PR 里加一条**。`CHANGELOG.md` 和 `docs/RELEASE_$ver.md` 只在发版时由 release manager 从本文件整理，不在这里写发布历史。

## 待发版摘要

E396：个人词典状态与词条管理——完整词典的个人库命中改用工作区个人库权威数据：保存的「已验证 / 验证中 / 废弃」状态不再写进释义，而是独立 pill 显示；词条新增「编辑」入口，复用「捕获到本地词库」浮窗与保存链路（改状态后刷新完整词典；旧 sidecar-only 词条自动落成本地可编辑副本）；旧 `personal.json` 词条首次查词一次性合并进工作区库并镜像回 sidecar；个人资产面板同步状态 pill、修复删除；设置 → 术语与记忆新增「词典个人库优先」（默认开；关闭后普通词典优先），同时作用于完整词典与右栏词典卡片顺序。

E395：壁纸清晰度与快速预设——设置「窗口背景」新增「清晰壁纸 / 柔和毛玻璃」预设和可独立勾选的「清晰模式」；清晰预设将壁纸去模糊（0px）、提高强度（72%）/降低暗化（6%）、面板 70% / 编辑器 90%，清晰模式减弱非零阅读遮罩、取消 1.02 放大并满饱和渲染；柔和预设恢复原默认值；`fit` /「仅显示在面板外」保持用户选择。不改图片字节/不重编码/不新增存储或网络。

E394：修复长文档插入 TM 后段列表相似度不更新——虚拟列表周期补丁复制原始 `tmRate` 并 rate-only patch；单行刷新转发 `tmRate`/触发 rate-only 事件；`applyRemoteSegment` 支持 rate-only 且不重建编辑器；TM 命中成功插入后乐观采用该命中的 match rate（TB/失败/非法值不动），保存后的 Engine `meta.matchRate` 仍为权威。

E393：段列表滚动条在玻璃透明度 0% / 任意壁纸上保持可见——新增主题派生的胶囊轨道与墨色 thumb（不依赖 `--line`/面板 alpha）、11px 命中区 + 5px 视觉 thumb、悬停/拖动分级状态、`scrollbar-gutter: stable`；移除会被 Chromium 标准滚动条覆盖的 `scrollbar-width/scrollbar-color` 混用。

E392：实时 QA 的 0ms 触发真正在下一 macrotask 执行（不再被 `Number(delay) || 320` 降成 320ms）；0ms 请求与进行中的 hits 刷新/未完成 detail 加载合并，完成后再触发；QA 结果相同时不重写右栏 DOM、不触碰编辑器/术语高亮；输入与切段仍保留 320ms 去抖。

E391：修复 TM 命中详情缺少“更新”历史——`bridge/hits.js` 的 TM 映射现在转发 Engine 的 `modifier/lastModified` 为 `modifiedBy/modifiedTime`，`electron/sidecar.py` 的 TM 分支补旧键回退（显式 `modified*` 仍优先）；TM 详情与 TB 一样可显示更新者/更新时间。

E390：修复旧版 HKCU `CookieSnapshot` 注册表清理使用错误键名——`electron/main.js` 的单反斜杠 JS 字面量导致运行时实参丢失反斜杠（`HKCUSoftwareSerapi`），清理命令静默无效；改为真实 `HKCU\Software\Serapi`。文件快照清理/profile 迁移/退出清理逻辑不变。

E389：修复真实工作区快照命中面板误清空——`electron/sidecar.py` 的 `workspace.normalize` 快照不再输出显式 `hits: []`，使 `applySnapshot` 的“同文档快照缺 hits 才保留可见命中”契约对真实 envelope 生效；`docChanged` 仍由 engine-sync 先清空/失效命中再换快照。

E388：修复 Ctrl+Q quick-add 空响应体诊断不可达——HTTP 失败且无显式服务端消息时，空 500 显示 `HTTP 500 · 空响应体`、空 409 归一为「术语已存在」，非空非 JSON 响应只报 `HTTP <status>`；服务端显式错误消息与 HTTP 200 业务错误保持原样。真机（真实 memoQ 合成测试文档）：真实 `/terms/quick-add` 成功路径通过，真实页面响应注错 5/5；真实服务器自然空响应/409 仍待复现。

E387：完整词典浮窗新增搜索栏；打开时默认带入选区文本（含无命中、点击已收起选区/尚未查询的竞态），按 Enter 复用既有 `dictionary.query`/`renderResult` 搜索已导入词典；IME Enter 不查询，空提交提示，搜索后焦点留在输入框便于改词形。

E386：确认/核验后仅原位更新段状态（及右栏 TM/TB），不再整快照重建编辑器/重置光标；自动前进后的 focusout 恢复不再抢走用户点选原文的焦点；状态原位投影统一归一化。

E385：重新打开/恢复/切换文档时，首个数据窗口直接以记忆段为中心（`jumpToRows`），首个 snapshot 的 current 就是记忆段，恢复在任何列表/编辑器渲染之前完成，不再先显示前 100 段再跳。2.5.4 的 E383/E384 条目已折入 `CHANGELOG.md` 与 `docs/release/RELEASE_2.5.4.md`；2.5.3 的 E381/E382 条目见 `CHANGELOG.md` 与 `docs/release/RELEASE_2.5.3.md`；v2.5.2 的 E376–E380 条目见 `CHANGELOG.md` 与归档的 `docs/archive/releases/RELEASE_2.5.2.md`。

## 条目

| 状态 | 类型 | 标题 | PR / commit | 作者 | 真机/冒烟 |
|---|---|---|---|---|---|
| 待发版 | 功能/修复（个人词典；B，owner `dictionary-view` + `assets-core` + `asset-capture` + `assets-panel` + `serapi_shared.assets`/sidecar + 设置） | E396 个人词条状态 pill、完整词典编辑/改状态、旧个人库迁移与镜像、词典个人库优先设置 | 待建 PR | lead | 离线行为/全量 183/183、Electron 12/12；隔离 dev fixture 合成个人词条渲染/编辑浮窗/设置开关通过；真实安装版个人库写入/迁移待真机 |
| 待发版 | 界面优化（壁纸清晰度 / 清晰模式 / 预设；B，owner `window-background` + `settings-actions` + `index.html/styles.css`） | E395 清晰壁纸/柔和毛玻璃预设 + 清晰模式（去模糊/满饱和/取消放大/减弱面板雾化） | 待建 PR | lead | 离线行为/全量 183/183；隔离 dev 合成明暗壁纸 × 浅深主题截图；真实壁纸/安装版持久化待复测 |
| 待发版 | 修复（段列表相似度同步；A/B，owner `engine-sync` + `hit-insert` + `bridge/rows_api`） | E394 插入 TM 后段列表相似度不更新（虚拟补丁/单行刷新/TM 乐观相似度） | 待建 PR | lead | 离线行为/全量 183/183；真实 memoQ 待真机（隔离 dev 会话副本未认证） |
| 待发版 | 界面优化（段列表滚动条；A，owner `styles.css` 段列表样式） | E393 段列表滚动条在 0% 玻璃/任意壁纸下可见：主题胶囊轨道 + 分级 thumb | 待建 PR | lead | 隔离 dev + 合成列表/壁纸截图；真实壁纸/安装版目检待复测 |
| 待发版 | 行为改进（实时 QA 调度；A，owner `qa-intelligence` + `qa-view` + `app` 接线） | E392 实时 QA 0ms 触发 + hits/detail 合并 + 结果签名短路（不产生高亮抖动） | 待建 PR | lead | 离线行为/全量 183/183 + 隔离 dev fixture 启动通过；真实 memoQ/安装版手感待复测 |
| 待发版 | 修复（TM 详情历史；B，owner `bridge/hits.js` + `electron/sidecar.py` 字段映射） | E391 TM 命中详情缺少“更新”历史：转发并归一化 `modifier/lastModified` | 待建 PR | lead | 离线行为（修复前红/后绿）；真实 memoQ TM 响应待真机 |
| 待发版 | 修复（旧 profile cookie 快照清理；A，owner `electron/main.js`） | E390 旧版 HKCU `CookieSnapshot` 清理命令使用错误键名（单反斜杠被转义丢失） | 待建 PR | lead | 离线行为（修复前红/后绿）；真实 Windows 旧键清理待真机 |
| 待发版 | 修复（命中面板生命周期；A，owner electron/sidecar.py 快照形状） | E389 sidecar normalize 快照省略 `hits`，同文档全量快照不再清空命中面板 | 待建 PR | lead | 离线行为 + 全量 183/183；真实 memoQ/安装版待验证 |
| 待发版 | 修复（术语添加错误诊断；A，owner bridge/terms_api） | E388 Ctrl+Q quick-add 空响应体诊断（空 500 → `HTTP 500 · 空响应体`，空 409 → 术语已存在） | #338 / `527dd36` | lead | 离线行为通过；真实 memoQ 合成文档成功路径 + 页面响应注错 5/5；真实服务器自然空响应/409 待复现 |
| 待发版 | 修复（文档打开/恢复，P0-03 相邻） | E385 重开/切换文档首个窗口直接定位记忆段（根因修复，不靠遮罩延迟显示） | 待建 PR | lead | 离线 + fixture 2500 段 E2E；真实 memoQ/安装版待验证 |
| 待发版 | 修复（确认后刷新/编辑器光标/焦点，P0-03 相邻） | E386 确认后核验/状态刷新不重建编辑器 + 原文可拖选（根因修复） | 待建 PR | lead | 离线 183/183 + Electron 12/12 + check_arch PASS + 隔离 fixture E2E；真实 memoQ/安装版待验证 |
| 待发版 | 功能（完整词典搜索；A，owner workspace-dictionary） | E387 完整词典浮窗搜索栏（默认带入选区，Enter 搜索已导入词典） | 待建 PR | lead | 离线行为/契约 + 隔离 Electron fixture（布局/Enter 实测）；真实 memoQ/安装版待验证 |

## 详细记录

<!-- 发版时将此处内容整理到 CHANGELOG.md 与 docs/RELEASE_$ver.md，并清空待发版条目。-->

### E383 确认核验提速 + 待核验徽标（ADR-0030；已折入 2.5.4）

- **问题**：真实 memoQ 测试文档一次确认约 9.1 s 才「已核验」；其中 ack 本身 1.28 s，ack 后还固定等 6.5 s 静默窗 + 两次 1 s 间隔读回。确认后左栏长期挂着「草稿」徽标。用户要求提速、去掉长时间草稿徽标，且不能影响状态判断或核验前后正文。
- **改动**：`bridge/row_ops.js` 仍要求连续两次 confirmed 整行读回，只把首次 poll 250→0 ms、第二次读回间隔 350→200 ms；`confirm-coordinator.js` 在 ack 后立即做一次只读 `rowStatuses`，≥ ack 等级即 `onSettled`，低于即 `onRegressed`，读空/异常 `verification-failed`，保护 pin 改为 5 s；删除 6500/1000 常量。`write-back.js` 在确认受理即置 `_confirmSettling`，`segment-list.js` 用「待核验」替代「草稿」并新增 `.seg-verify`；`targetStateText` 显示 `· 待核验`；结算/回退/失败/新编辑/新保存清除该标记。仍不自动重确认/补写；回退保留草稿。
- **守卫**：`tests/test_confirm_settlement.js`（立即单读结算/回退/空读/取消/零重确认）、`tests/test_new_editor_actions.js`（ack 仍两次连续整行读回 + 后置 refresh）、`tests/test_write_flow_guards.js`（受理即待核验、失败清徽标、结算前不清草稿）、`tests/test_confirm_badge_e383.js`（徽标替换、结算后移除、正文 HTML 不变）、`electron/tests/*`、SMOKE E383。
- **真机**：真实 memoQ dev 实测 1.31s（旧 9.115s，约 7.0×）；安装版 2.5.4 复测见 `docs/SMOKE_RESULTS.md` / `RELEASE_2.5.4.md`。

### E384 Ctrl+X 剪切接入 E378 剪贴板协议（ADR-0030；已折入 2.5.4）

- **问题**：`target-selection.js` 只有 `copy` 监听；Ctrl+X 走浏览器原生 cut，只写纯文本（选择 pill 时含前导换行），丢弃 E378 的 HTML metadata / 自定义 MIME。粘贴读不到 Tag payload，于是只粘贴出换行与 Tag 键值，原 Tag 不再出现。
- **改动**：新增 `cut` 监听，与 copy 共用 `copySelection` + `buildPayload`，写 `text/plain` / `text/html` / `application/x-serapi-fragment`。仅译文可编辑选区 `preventDefault` 后用 `execCommand("delete")` 走原生 input 事务；只读原文、跨列 mixed、锁定段按复制处理不删除（混合只写纯文本并提示未删除）；`execCommand` 失败时保留 payload 并提示已按复制处理。复制、粘贴绑定与跳过规则不变。`docs/design/UI_TAG_SPEC.md` §4.6 已同步。
- **守卫**：`tests/test_clipboard_e378.js`（真实 `target-selection` DOM 事件行为：`cut` 三格式 MIME、mixed 提示、`execCommand("delete")` 与失败回退）、`tests/test_confirm_badge_e383.js`（状态/待核验行为）、SMOKE E384 覆盖单 pill、pill-only 行与多行剪切粘贴。
- **真机**：真实 memoQ dev row9 实测单 target pill `Ctrl+X→Ctrl+V` 1→0→1 pill、1 行、34→24→34 字，无额外换行/仅键值；source-only/mixed 不删除。记录见 `docs/SMOKE_RESULTS.md`。

### E385 重开/切换文档首个窗口直接定位记忆段（2026-12-25）

- **问题**：关闭文档后再打开，记忆了上次选中的段，但先显示前 100 段，约 1 秒后才跳到记忆段；这 1 秒内用户操作会打乱顺序。E307 只在“冷启动时已有首屏 snapshot”的 boot 路径隐藏首窗口并预取目标块，`engine-sync` 的 `docChanged`（home 自动恢复 / 任务选择器 / 引擎内切文档）仍先按 `listRows` 首窗口 `applySnapshot` 并渲染，再 `restoreRememberedRow`。
- **根因修复（非遮罩）**：`segment-select.rememberedRowForDocument(doc)` 提供该文档记忆 `{no,key}`；`engine-sync.jumpToRememberedRows(doc)` 在首个 snapshot 前调用既有 `jumpToRows(no)`，让 bridge 原子返回以记忆段为中心的窗口（验证 payload 含目标行），并把该窗口作为首 snapshot；`loadEngineSnapshot` 冷启动同样走 `readInitialRowsForDocument()`。规范化后把 `snapshot.current` 设为记忆段（no+key 同时校验）；`applySnapshot` 的初始 current 即记忆段；`enableVirtualRows` 扩脚手架时按段号保留当前行；`restoreRememberedRow` 在首次列表/编辑器渲染之前完成，且对暂态首窗/缺失目标块先用 E307 同款 key 校验预取（失败回落既有 pending restore）。若 `jumpToRows` 不可用/失败（旧适配器、残留过滤等），回退 `listRows` 原首窗路径，不丢记忆。
- **不变量**：单写回/确认/状态语义未改；不自动激活 Engine 行；不新增 localStorage key、内容缓存、网络目的地或遥测；优先沿用既有 bridge API。
- **守卫**：`tests/test_segment_memory.js`（暂态 total 先预取记忆块再恢复，不等待 150ms 重试）、`tests/test_engine_generation_guards.js`（docChanged：`jumpToRows` 先于 listRows；首 snapshot 是目标窗口且 current=记忆段；restore 先于首次列表/编辑器渲染；jump 失败回退；boot 读取路径）、`tests/test_workspace_perf_guards.js`（虚拟切换保持旧窗口不回归）、`tests/test_virtual_block_generation.js`、`tests/test_auto_advance_focus.js`、`electron/tests/*`、SMOKE E385。
- **实测**：fixture 2500 段、记忆第 1040 段重开：`t≈90ms` 首屏 DOM 仍隐藏（workspace-booting/opacity 0、启动幕布未退；`first=1` 但不可见），`t≈143ms` 已 `active=1040`、首行 1029 起目标窗口，幕布到 `t≈1560ms` 才退；首次可见时活动段已是 1040。详见 `docs/SMOKE_RESULTS.md`。

### E386 确认后核验/状态刷新不重建编辑器 + 原文可拖选（2026-12-25）

- **问题**：安装版 2.5.4 确认后，核验和状态刷新会反复重建编辑器并重置译文光标（fixture 可稳定看到 2 次置换）；用户还反馈确认后有时无法在原文拖选，鼠标点击没反应，要多点几下消掉译文光标才行。
- **根因**：同文档 3 s `listRows` 轮询的 `rowsSignature` 含 status；确认/核验改状态后签名变化 → `applySnapshot` → `renderEditor` → `loadSegmentDetail` 再 `renderEditor`（2 次）。末行确认定时器也主动 `renderEditor`；`row-changed` 被当成内容变更排 detail/全量刷新；自动前进挂的 5 s `focusout` 恢复器在用户 pointerdown 选原文时仍把焦点抢回译文。
- **改动**：`engine-sync.refreshWorkspaceFromEngineInner` 在非虚拟同文档轮询中先以 `liveRowsMatchListed` 比较 raw `listRows` 与 live rows（允许 listRows 的 240 字摘要对更长 detail 文本）；仅 status/rate 变化时由 `applyStatusOnlyRefresh` 原位投影到 live segment 对象（保留 statusAuthority、单调降级、legacy 无 fresh 状态语义），不 `applySnapshot`、不 `renderEditor`、不重读 detail；新确认当前段仍 `refreshHitsAfterAction` 刷新右栏 TM/TB。`engine-events` 不再让 `row-changed` 排 detail/全量刷新（仍 `scheduleStatusSync`）。`write-back` 确认受理时原位更新 `#targetState`，不再为了 pending 状态重绘旧行，并移除末行确认的 `renderEditor`。自动前进 focus recovery 新增 pointerdown 判定：用户主动移焦（如拖选原文）时不让位；仅无 pointerdown 的迟到重绘丢焦才恢复。`editor-render` 在 contenteditable 根持焦时用 collapse selection 的 anchor 恢复 caret。`status-sync` 扫描/detail 状态原位投影统一 `normalizeStatus`，修复 raw `partiallyEdited` 丢 badge class/颜色（真实 bridge `row_status.fromMeta` 已规范化；fixture 假 API 暴露了该硬化缺口）。
- **不变量**：不改写回/确认/核验协议或 P0 状态语义；不新增存储、网络目的地或遥测；真实文本变化、文档切换、`force` 刷新、虚拟列表路径仍走原全量流程；高亮（CSS Custom Highlight/overlay）代码不改，避免重建后不再被强制重绘；右栏 TM/TB 仍独立刷新。
- **守卫**：`tests/test_engine_generation_guards.js`（`periodicStatusOnlyRefreshKeepsLiveEditor`：status-only 轮询不 `apply`/不 `renderEditor`/不 detail、保留 live segment 对象、status 更新、当前段 hits 刷新、下一轮签名短路、真实文本变化仍全量）；`tests/test_write_flow_guards.js`（`confirmedLastRowDoesNotRebuildTheEditor`）；`tests/test_engine_events.js`（row-changed 不排 detail/全量但 status sync 仍在）；`tests/test_segment_memory.js`（pointerdown 移焦不抢回、repaint-only 丢焦仍恢复）；`tests/test_editor_render_guard.js`（contenteditable root 持焦时恢复 caret、无编辑区焦点不抢）；`tests/test_status_authority.js`、`tests/test_stable_redraw.js`、`electron/tests/*`、SMOKE E386。
- **实测（隔离 dev fixture，无真实 memoQ/登录会话）**：修复前单段确认后 43 ms 与约 3.8 s 各发生 DOM 置换（约 3.8 s 那次是 2 次 renderEditor），光标丢失；修复后单段 0 次、光标 offset 3 稳定。多段仅自动前进换新行时的首轮渲染（约 8–25 ms，2 次），约 3.8 s 的核验/状态轮询与模拟 `row-changed` 之后 0 次重建；无外部交互时放置的光标（offset 2）保持，输入后 caret 3 保持（fixture 窗口的人工点击/移焦不计入重置）。原文拖选：修复前前三次拖选选区为空、activeElement 在 targetEditor，5 s 恢复器移除后才选中；修复后第一次即选中 `Source two.`。详见 `docs/SMOKE_RESULTS.md` E386 节。
- **真机/安装版**：待真实 memoQ/安装版复测；本次未触碰安装版进程或真实登录会话。v2.5.4 仍为 latest；E386 仅进入待发版。

### E387 完整词典浮窗搜索栏（默认带入选区，Enter 搜索）（2026-12-25）

- **需求**：完整词典浮窗增加搜索栏；在已导入词典中按 Enter 搜索，结果复用现有 `dictionary.query` + 分组/空态/错误渲染。搜索框默认内置用户选区文本——即使词典未命中，选中 ABC 打开后 input 仍应为 ABC，便于用户只改动词变形后再搜。
- **实现**：`index.html` 在 `#dictEntries` 前加入 `#dictSearchForm`/`#dictSearchInput`/`#dictSearchSubmit`；`dictionary-view.js`（owner workspace-dictionary）新增当前/最近编辑区选区记录、`setSearchValue`、`focusSearchInput`、`submitSearch`。`openFromCard` 的默认词优先级：当前窗口选区 → `selectionchange` 记住的最近 `#codePane` 内非折叠选区 → 卡片 `#dictTerm` → `currentLookupWord()`；点击导致选区收起的竞态由最近选区覆盖。`openForWord` 同步搜索框并继续调用既有 sidecar `dictionary.query` 与 `resetForLoading`/`renderResult`/`renderEmpty`/`renderError`；Enter（keydown）与表单提交都走 `submitSearch`，空输入只 toast 提示；IME 组合中 Enter 不查询；打开时输入框聚焦、caret 置末尾；从搜索框/候选/重试再次搜索时保持当前焦点便于连续改词；Tab focus trap 纳入 input。`styles.css` 在 dictionary-view 模块段新增搜索栏样式（仅现有 token，无写死字体/颜色）；重新生成 `docs/FONT_AUDIT.md`。
- **不改/边界**：不改 sidecar 查询协议、结果解析/分组/来源/高亮、账号/网络/存储；不新增 deps 或跨模块 API；不新增持久化或遥测。仅 A 类 owner 文件 + index/CSS + 测试/文档。
- **守卫**：`tests/test_dictionary_view.js` 新增行为 harness：选区 ABC 后点击已收选区且卡片仍是 OLD、词典无命中 → input=ABC、查询 `dictionary.query{word:'ABC'}`、空态渲染 ABC、输入框聚焦且 caret 在末尾；改为 `食べる` 按 Enter → 查询 `食べる`、复用分组渲染命中、焦点仍在输入框；IME Enter 不查询；空 Enter 只提示；表单提交同链路；无选区回退卡片词；`openForWord`（candidate/retry）同步 input。`tests/test_dictionary_view.py` 增补 `dictSearchForm`/`dictSearchInput` 目标 token。`electron/tests/*`、`SMOKE E387`。
- **实测（隔离 dev fixture）**：选中原文 `攻撃力`（当时 `#dictTerm` 仍为 `—`）、收起选区后调用既有 `#openDict` 处理器：浮窗打开，输入框值 `攻撃力`、activeElement=`dictSearchInput`、caret 末尾 3，标题 `攻撃力`，空态显示「未找到「攻撃力」的词条」且候选含 `攻撃力`（临时 profile 无已安装词典，命中为空）；把输入改为 `食べる` 按 Enter：标题/结果更新为 `食べる`，输入框 `食べる`，activeElement 仍为 `dictSearchInput`；`#dictOverlay` 搜索栏布局截图正常（1600×1000）。fixture 的隔离 sidecar 未读到临时 `show_dict_card:true`（config.get 回 false），因此以已绑定的事件处理器程序化触发隐藏的 `#openDict`（用户真实开启词典卡片时该按钮可见）；未使用真实登录会话，未修改安装版。
- **边界**：真实 memoQ/安装版与真实已导入 Tomoshi 词典命中展示待验证；本轮 fixture 无词典数据，验证的是预填/无命中/二次搜索/布局，命中渲染由行为测试的合成 sidecar 响应覆盖。v2.5.4 仍 latest；E387 进入待发版。

### E388 Ctrl+Q quick-add 空响应体诊断（2026-12-25）

- **问题**：`bridge/terms_api.js` 的 `termQuickAddNew` 在 HTTP 错误时先用 `responseFailure()` 生成错误文本；它在空 body 时也会返回非空标签 `术语快速添加 HTTP 500`。因此紧随其后的 `if (!err)` 分支永远不执行：空 500 永远显示泛化标签，空 409 也不会归一为「术语已存在」，与 Ctrl+E `entries/create` 的「空响应体」诊断不一致。
- **修复（A，owner bridge/terms_api）**：仅在 `termQuickAddNew` 错误分支内，对 HTTP 失败且没有显式服务端消息（`ErrorDetails` / `ErrorMessage` / `Value.ErrorMessage`）的响应重建稳定错误文本：空 409 → `术语已存在`；其余 → `HTTP <status>`，trim 后 body 为空时追加 ` · 空响应体`。有显式服务端消息时保留原文（duplicate 关键词仍归一到「术语已存在」）；HTTP 200 的 `SessionExpired`/`Success:false`/`Value.Result` 业务错误继续由 `responseFailure` 原样给出。日志格式不变：`[serapi:term-add] terms/quick-add HTTP <status> url=<去 query>`，仍不记录 raw body。
- **不改/边界**：不改 API/协议/网络目的地、不改 `terms_add.js`、不改成功路径或术语模型；`bridge/bundle.js` 为构建产物（gitignored），由 `npm --prefix electron run build:bridge` 重新生成，不纳入提交。
- **守卫**：`tests/test_term_add_diagnostics.js` 行为测试驱动真实 bridge + 假 fetch：空 500 → `HTTP 500 · 空响应体`；服务端 `ErrorMessage` 原样保留；空 409 → `术语已存在`；非空 HTML 502 → `HTTP 502`（不带空响应体后缀）；HTTP 200 + `Success:false` 业务错误仍保留服务端消息；日志含 `[serapi:term-add]`/endpoint/status 且剥离 query string。修复前该测试在空 500 断言失败（实际 `术语快速添加 HTTP 500`），修复后通过。
- **真机/状态（2026-12-25）**：隔离 dev（`527dd36`）加载真实 memoQ 上的合成 `serapi_smoke_2500_zh-ja_tags.xlsx` 测试文档（2500 段），真实 `/terms/quick-add` 调用 5 次均为 `term-quick-result`/主术语库，成功路径未回归。真实页面 `window.fetch` 层仅对 `/terms/quick-add` 响应注错 5/5：空 500 → `HTTP 500 · 空响应体`、空 409 → `术语已存在`、显式 `ErrorMessage` 原样、非空 HTML 502 → `HTTP 502`、200 成功 toast 正常；错误日志均为 `[serapi:term-add] terms/quick-add HTTP <status>` 且去除合成 query/不含术语正文。**空 500/空 409 为页面响应注错，非 memoQ 服务器自然返回的空 envelope；真实服务器自然空响应/真实 409 仍待故障窗口复现（SMOKE E252）。** 真实用户项目/文档与安装版窗口未触碰（安装版 7 个 Serapi 保持运行）；测试副作用仅为合成测试项目主术语库新增 5 条 `E388-*` 合成术语。v2.5.4 仍 latest；E388 进入待发版。详见 `docs/SMOKE_RESULTS.md` E388 节。

### E389 sidecar normalize 快照误清空命中面板（2026-12-25）

- **问题（守卫迁移 batch 8 发现）**：`electron/sidecar.py::_workspace_normalize` 的快照固定带 `"hits": []`；`app.js applySnapshot` 只要 `Array.isArray(snapshot.hits)` 就覆盖可见命中列表。因此真实同文档全量快照刷新（内容变化、任何未走 status-only 快路径的刷新）都会把当前命中面板清空，绕过 E282 的“快照缺 hits 才保留”设计；状态-only 快速路径不受影响。此前`tests/test_e282_hits_pane.py` 等行为测试使用“snapshot 无 hits 字段”的合成形状，未覆盖真实 sidecar envelope。
- **修复（A，owner electron/sidecar.py 快照形状）**：`_workspace_normalize` 快照省略 `hits` 字段（不再伪造空数组）；同文档 `applySnapshot` 因而保留现有 hits；`docChanged` 路径保持原有显式清理（engine-sync 在替换前清 hits/cache、重置 loading/error/token，再 `applySnapshot`）。
- **不改/边界**：不改 `applySnapshot` 的保留/显式 hits 契约、不改真实写入/确认/状态语义、不改 `normalize_hits` 端点/缓存、不改网络/隐私/存储；仅移除 normalize 快照中多余的 `hits: []` 字段。
- **守卫**：`tests/test_e282_hits_pane.py` 驱动真实 `sidecar._workspace_normalize` 处理合成行，断言结果无 `hits` 字段且 E282 设计契约仍由 `tests/test_filter_runtime.js`（缺 hits 保留、显式 hits 替换、docChanged/窗口滑动重载）与 `tests/test_engine_generation_guards.js` 覆盖。离线全量 183/183、Electron 12/12、check_arch PASS。
- **真机/状态**：仅离线合成行验证；真实 memoQ/安装版同文档全量快照刷新待真机复测（SMOKE E282）。v2.5.4 仍 latest；E389 进入待发版。

### E390 旧版 HKCU CookieSnapshot 注册表清理键名（2026-12-25）

- **问题（守卫迁移 batch 9 发现）**：`electron/main.js::removeCookieSnapshots` 里 `const key = 'HKCU\Software\Serapi';` 是单反斜杠 JS 字面量；字符串中的 `\S` 被转义为 `S`，实际传给 `execFile('reg', ...)` 的键变成 `HKCUSoftwareSerapi`。因此升级/退出时对旧版 `HKCU\Software\Serapi\CookieSnapshot` 的 best-effort 清理静默失败（回调忽略错误），旧注册表快照可能残留。文件快照清理、profile 迁移与登录 cookie 主路径不受影响。
- **修复（A，owner `electron/main.js`）**：把键名改为 `'HKCU\\Software\\Serapi'`（运行时 `HKCU\Software\Serapi`）；清理调用形状（`delete`、`/v CookieSnapshot /f`、`windowsHide: true`、win32-only、best-effort 不阻塞）保持不变。
- **不改/边界**：不改 cookie 存储/恢复/登录逻辑，不改文件快照候选与 profile 自愈，不改网络/隐私/存储；只修正传给 `reg` 的键名参数。
- **守卫**：`electron/tests/host-contract.js` 在假 `reg`/fs/child_process 下执行真实 `removeCookieSnapshots`，断言实参精确为 `HKCU\Software\Serapi` 且仍带 `/v CookieSnapshot /f`、`windowsHide`、仅 Windows 调用。修复前红（`actual: 'HKCUSoftwareSerapi'`）/修复后绿；全量 183/183、Electron 12/12、check_arch PASS。`docs/SMOKE.md` E390 记录真机步骤。
- **真机/状态**：仅离线假 `reg` 行为验证，未写真实注册表；真实 Windows 安装版旧键清理待真机按 SMOKE E390 复测。v2.5.4 仍 latest；E390 进入待发版。

### E391 TM 命中详情“更新”历史（2026-12-25）

- **问题（守卫迁移复核发现）**：Engine TM 命中样例带 `creator/created/modifier/lastModified`；`bridge/hits.js` 的 TM 映射只写 `user/time`，丢弃 `modifier/lastModified`；`electron/sidecar.py` 的 TM 分支只读显式 `modifiedBy/modifiedTime`，没有 `modifier/lastModified` 回退。结果 TM 详情只显示“创建”行，更新者/更新时间永远为空，和 TB 的“更新 + 创建”不一致。影响仅限 TM 详情历史元数据；不影响 TM 正文、匹配率、Tag 映射、插入/写回或缓存。
- **修复（B，owner `bridge/hits.js` + `electron/sidecar.py` 字段映射；两模块但只增加响应字段，不新增依赖/不改变消费者 API 形态）**：bridge TM push 增加 `modifiedBy: String(h.modifier || '')`、`modifiedTime: String(h.lastModified || '').slice(0, 19)`（与 TB 的 19 位截断一致）；sidecar TM 分支改为 `modifiedBy || modifier`、`modifiedTime || lastModified`（显式 `modified*` 优先，与 TB 对齐）。不改 hit 正文/Tag/插入/缓存/网络/存储。
- **守卫**：`tests/test_new_editor_hits.js` 的 TM push 断言 `modifiedBy='user-a-updated'`、`modifiedTime='2026-01-04T10:00:00'`（并保留 user/time 断言）；`tests/test_sidecar_hit_tokens.py` 增加 TM 旧键归一化与显式优先两组断言；`tests/test_hits_detail.js` 已覆盖真实 `renderHitDetail` 的 TM/TB 更新+创建历史渲染。修复前红（bridge `actual: undefined`，sidecar `modifiedBy: ''`）/修复后绿；全量 183/183、Electron 12/12、check_arch PASS。
- **待真机**：真实 memoQ TM 响应是否稳定提供 `modifier/lastModified` 仍待隔离 dev 合成测试文档确认（见 SMOKE E391）；本轮只做离线合成响应验证，未登录/未触碰安装版。v2.5.4 仍 latest；E391 进入待发版。

### E392 实时 QA 0ms 触发 + 不产生高亮抖动（2026-12-25）

- **问题**：`scheduleLiveQaLint(seg, delay)` 末尾用 `Math.max(0, Number(delay) || 320)`，调用方传 `0`（缓存 hits 显示后、hits 响应后、detail 就绪/缓存重入、QA 选项切换）也实际变成 320ms 去抖，QA 面板与问题计数最多少更新约 320ms。直接把 `0` 改成立即执行又会让被 320ms 合并掉的两类触发拆成两次 lint：缓存命中（旧 TB terms）→150ms 后台重验证（fresh terms）；首次 detail（provisional 正文）→hits 返回。虽然 QA rail 不写 `CSS.highlights`/编辑器 DOM（不会造成术语/标点高亮抖动），但 QA 列表可能先显示旧结果再刷新。
- **实现（A，owner `qa-intelligence` / `qa-view`，`app.js` 仅 deps 接线与既有 hits 路径调用）**：`qa-intelligence` 的 0ms 真正在下一 macrotask 执行（缺省/非法 delay 仍 320ms，负值夹 0）；`delay===0` 时若 `isHitsPending(seg)`（hits 请求在飞/待重验证）或当前段 detail 未 loaded 且未 unavailable，则跳过本次，由 hits 成功/失败或 detail 就绪路径再次调度；`app.js` 对 `qaIntelligence` 增加一行 `isHitsPending` dep，缓存命中快速路径不再立即 lint（等 150ms 后台重验证成功/失败后再调度），成功/失败分支在调度前清对应 `hitsLoadingKey`；`qa-view.render()` 用当前 segment/key + activeRuleCount + 可见 issue 字段签名短路，相同结果不重写右栏 DOM。输入/切段（320ms）与 `qa.config` 读取、lint 请求形状、编辑器/术语/标点高亮通道均不变。
- **不改/边界**：不改 `lint()`/QA 规则/术语高亮/标点/选区高亮/`CSS.highlights` 写入；不新增网络/存储/遥测；不改变 `renderQA` 的 issue 数据结构；只去掉无意义重绘和旧结果闪烁窗口。
- **守卫**：`tests/test_qa_view.js`（0ms 定时器为 0ms、hits/detail 未就绪跳过、ready 后一次 lint、相同 QA 结果不重写右栏、QA render 零 `CSS.highlights` 变更）；`tests/test_filter_runtime.js`（真实 app：缓存选择 0ms 不 lint 旧缓存 TB terms →后台重验证后仅一次 fresh lint；detail 未就绪跳过→detail-ready 一次 fresh lint）。临时变异：0ms 改回 320、签名短路关闭、hits 网关关闭、detail 网关关闭、缓存路径提前 lint 均按预期红并 byte-exact 还原。
- **验证/待真机**：全量 183/183、Electron 12/12、check_arch PASS；隔离 dev（`D:\SerapiDev\launch-isolated-dev.ps1 -Fixture`，无真实登录）启动/CDP 9224 通过、写入只落 gitignored runtime session（安装版 profile / `~/.serapi` 最近写入 0）。真实 memoQ 长文档/连续输入手感与视觉待按 SMOKE E392 复测；v2.5.4 仍 latest，E392 进入待发版。

### E393 段列表滚动条 0% 玻璃可见性（2026-12-25）

- **问题**：段列表 `#segList` 原滚动条 7px、thumb `--line` 75%、轨道全透明、hover 才到 `--line`，并同时写了标准 `scrollbar-width/scrollbar-color` 与 `::-webkit-scrollbar`；面板玻璃透明度 0% 时 `--line`/面板几乎消失，thumb 融进壁纸，hover/拖动也不明显。`.seg-list` 基础规则里的 `scrollbar-width: thin` 还会让 Chromium 走标准滚动条（原生箭头），自定义 thumb/track 不生效。
- **实现（A，仅段列表样式）**：`.seg-list` 移除 `scrollbar-width`；`#segList` 使用 `::-webkit-scrollbar` 自定义：11px 命中区、`scrollbar-gutter: stable`；轨道 7px 胶囊（`color-mix(in srgb, var(--panel) 44%, transparent)`），thumb 5px（`var(--ink)` 40% → 列表 hover 58% → thumb hover/active 72%，`min-height: 36px`，透明 border + `background-clip: content-box`）。颜色在使用处直接 `color-mix` 主题 token，随 paper/mist/graphite/dark 主题解析，不依赖 `--panel-alpha`/`--line`（不新增会影响其它滚动条）。
- **守卫/验证**：`tests/test_segment_list_perf.js` 新增结构/稳定视觉 token 断言（主题派生 track/thumb 不使用 `--line`、宽命中区 + content-box 细 thumb、最小长度、hover/active 分级、`scrollbar-gutter: stable`、不得恢复标准 `scrollbar-color/width`）；隔离 dev fixture 注入 27 行合成列表 + 合成渐变壁纸 + 面板 alpha 0，CDP 计算 track `rgba(34,41,39,.44)` / thumb `rgba(232,237,233,.40)`，裁剪截图可见胶囊轨道与浅色 thumb、无原生箭头。真实用户壁纸/安装版目检待按 SMOKE E393 复测。

### E394 插入 TM 后段列表相似度不更新（2026-12-25）

- **问题（用户反馈；截图文档 3618 段）**：memoQ 中插入 TM 后行相似度会变化，但 Serapi 长文档段列表不跟随。定位到四处：① 长文档走虚拟列表，周期 `listRows` 补丁只同步 status/文本/locked/maxLen，**未复制 rate/tmRate**；② `bridge/rows_api.js` 单行刷新 payload 读 `entry.rate`（rows_store 字段是 `tmRate`），且只按 src/tgt/status 判断内容事件，rate-only 变化被丢；③ `applyRemoteSegment` 在文本/状态未变时提前 return，rate-only 更新无法应用；④ 插入 TM 只改本地模型不写 Engine，未保存前 Engine `meta.matchRate` 仍是旧值（原生 memoQ 会本地即时更新）。
- **修复（A/B，owner `engine-sync.js` + `hit-insert.js` + `bridge/rows_api.js`；`app.js` 仅一行 delegate + deps 接线）**：虚拟补丁读取原始 `row.tmRate`（兼容 `rate`）并纳入 `before` 比较，rate-only 变化只 `patchSegmentListRow` 不重建编辑器/不 reload detail；`rows_api.refresh` payload 发 `tmRate`（兼容 `rate`）且 rate-only 也发 `row-content-updated`/`rows-updated`；`applyRemoteSegment` 增加 `rateChanged` 支持；`hit-insert` 在 TM 成功插入（片段/整句/caret）后调用 `onHitInserted(seg,h)` → `engineSync.noteHitInserted` 解析 `h.rate` 乐观设置 `seg.rate` 并 patch；TB/失败/非法 rate/相同 rate 不动作。保存后 PUT 响应 `meta.matchRate` / 后续 `listRows` 的 Engine 值仍为权威（虚拟补丁与 `applyStatusOnlyRefresh` 会覆盖乐观值）。
- **不改/边界**：不改写回语义/状态机/文本模型/搜索/筛选；只更新段 `rate` 与列表行；不覆盖 dirty/本地写回行的远端文本；不改 `hits` 缓存。
- **守卫**：`tests/test_engine_generation_guards.js`（真实 engine-sync：虚拟 listRows rate-only 只 patch 该行、编辑器/detail 0 次；远程 rate-only；`noteHitInserted` TM 乐观更新/TB/非法/幂等）、`tests/test_row_refresh.js`（真实 rows_api.refresh：`tmRate` 转发、rate-only content event）、`tests/test_hit_insert.js`（TM 成功插入通知 similarity owner，TB/失败不通知）；app wiring/module wiring PASS。临时变异红验证另行记录。
- **验证/待真机**：离线全量 183/183、Electron 12/12、check_arch PASS。隔离 dev 尝试用备份登录 cookie 启动真实模式时只到 memoQ 登录页（会话副本未认证），因此未做真实 memoQ 插入验证；真实 memoQ 合成测试文档 / 安装版手感待按 SMOKE E394 复测。v2.5.4 仍 latest，E394 进入待发版。

### E395 壁纸清晰度 / 清晰模式 / 快速预设（2026-12-25）

- **问题/目标（用户反馈）**：壁纸显示不够高清。默认柔光参数（强度 24% / 模糊 12px / 暗化 18% / 面板 86% / 编辑器 96%）叠加面板与编辑器阅读遮罩，让高分辨率壁纸在界面内主要呈现为模糊底色；也缺少在「清晰壁纸」与原「柔和毛玻璃」风格间一键切换的手段。
- **实现（B，owner `window-background.js` + `settings-actions.js` + `index.html/styles.css`；不改 `app.js`/模块图/存储格式）**：背景配置新增布尔 `clearMode`（默认 false、`normalizeWindowBgConfig` 保留、原 `serapi:windowBackgroundConfig` 持久化）；状态文案与 `#bgClearMode` 勾选同步；`applyWindowBackgroundConfig` 仅在存在背景图时加/移除 body `bg-clear`；`refreshGlassScrim` 在 clearMode 下将面板/编辑器阅读遮罩 alpha 乘 `0.45`（仍严格非零），不修改不透明度、主题与低透明度策略。`settings-actions` 增加「清晰壁纸」/「柔和毛玻璃」按钮与清晰模式 change handler：以当前控件配置为底，保留 `fit`/`edgeOnly`；清晰预设写入 `{intensity:72, blur:0, dim:6, panelOpacity:70, editorOpacity:90, clearMode:true}`，柔和预设写入默认 `{24,12,18,86,96,clearMode:false}`，均持久化并 toast。设置背景区新增「快速预设」行（`#bgPresetClear`、`#bgPresetSoft`、`#bgClearMode`）；`.workspace-backdrop` 改用 `saturate(var(--window-bg-saturate,.9))`，`body.bg-clear` 设 `--window-bg-saturate:1` 并取消 `.workspace-backdrop` 的 `transform:scale(1.02)`（减少重采样），配合预设 `blur:0` 保持原始像素清晰。
- **数据流向/边界**：不改图片读取、8MB 上限、Blob 显示或保存路径（仍 localStorage + `serapiHost.saveBackground` 写入 `background-image`/`background-meta.json`）；不重编码/裁剪/上传，无新网络目的地、遥测或日志；不读写项目正文/注释/URL/GUID；不触碰安装版或真实用户数据。
- **守卫**：`tests/test_window_background.js`（默认 `clearMode:false`、从 `#bgClearMode` 读入、持久化、仅在有图时加 `bg-clear`、清晰模式降低但保持正阅读遮罩、关闭恢复、保留面板/编辑器 alpha；CSS 饱和 token / 取消放大 / HTML 控件结构）；`tests/test_settings_actions.js`（清晰与柔和预设的完整参数、持久化、保留 fit/edgeOnly、toast、clear 勾选变更转发）。临时变异 4 个均红并 byte-exact 还原（bg-clear class 开关、遮罩折扣、预设面板值、CSS 取消放大）。离线全量 183/183、Electron 12/12、check_arch PASS。
- **验证/待真机**：隔离 dev（`D:\SerapiDev\launch-isolated-dev.ps1 -Fixture`，无真实登录）用 Pillow 生成的 2400×1500 合成暮色/明亮壁纸（非真实用户壁纸），在 graphite/dark 与 paper/light 两主题下做 1600×1000 截图核对：清晰预设下壁纸 0px 模糊、满饱和、无 1.02 放大，正文/列表/编辑器仍可读；柔和预设恢复默认参数与柔和遮罩；单独勾选/取消清晰模式时 `bg-clear`、遮罩值与状态文案正确。临时替换的隔离 dev 背景数据已 byte 还原备份；安装版未运行/未触碰。本隔离 dev 的 Electron 写 `D:\SerapiDev\data` 受限，host `saveBackground` 未落盘，因此跨重启持久化、真实用户壁纸与安装版目检待按 SMOKE E395 复测；v2.5.4 仍 latest，E395 进入待发版。

### E396 个人词典状态 pill / 编辑与优先设置（2026-12-25）

- **问题（用户反馈 + 附件）**：① 保存时选「已验证」，完整词典的个人库词条仍显示「验证中」；② 状态被拼进释义文本（`[验证中]`）而非独立标识；③ 个人库命中词条没有编辑/改状态入口；④ 无法配置个人库是否优先显示。根因：Electron 工作区的个人词库实际是 `localStorage["serapi:personal"]`（sidecar 写入在实机上也受 ACL 限制），完整词典却只读 sidecar 的 `personal.json`；`dictionary.add` 硬编码 `验证中`；捕获编辑/导入/删除只写 localStorage，sidecar 不更新；`format_personal`/StarDict 把状态拼进释义；个人资产面板删除分支还引用了未定义的 `PERSONAL_KEY`；查询顺序固定为个人库优先。
- **实现（B，owner `dictionary-view.js` + `assets-core.js` + `asset-capture.js` + `assets-panel.js` + `serapi_shared/assets.py` + `electron/sidecar.py` + `ui-config/settings-*`；`app.js` 只做闭包 deps 接线，未增业务函数）**：
  - `dictionary-view` 以工作区个人库为权威：按 `word + sidecar candidates` 匹配本地词条，过滤并重建 sidecar 的个人库命中组（结构化 `items`）；按 `dict_personal_first`（默认开）个人库前置/后置；右栏卡片同样遵守（关闭时不再短路到本地个人词条）；sidecar 缺失/失败时本地个人词条仍可显示。本地词条以 `verified/pending/deprecated` 独立 `dictv-status-pill` 渲染，释义只保留义项/备注；新增「编辑」按钮（`data-dict-edit`）通过注入的 `openAssetCapture` 复用词条浮窗。
  - `asset-capture` 保存后刷新打开中的完整词典（`refreshAfterPersonalChange`）并调用 `syncHost` 镜像；编辑旧 sidecar-only 词条时，若本地 `update` 未命中则走同一 `save` 链路落成本地可编辑词条。`#assetCaptureOverlay` 层叠高于完整词典，编辑浮窗打开时完整词典忽略 Esc/Tab。`assets-panel` 状态显示同样改为 pill，删除改走 `assets-core.remove`，导入/删除后镜像。
  - `assets-core` 新增一次性 `ensureLegacyMerged(host)`（标记 `serapi:personal:legacyMerged`）：导出旧 `personal.json` 合并进工作区库（本地字段/状态优先，旧独有词条与译法保留，翻译并集），再 `syncHost` 全量 `dictionary.personal.replace`；失败不置标记可重试；sidecar 写入失败不阻塞本地编辑。
  - `PersonalLibrary` 新增结构化 `export_entries()/replace_entries()`（保存失败回滚内存），`dictionary.add` 转发并校验 `status`/`tags`/`example`/`source`；定义文本（`format_personal`）与 StarDict 编译不再写入状态；sidecar 新增 `dictionary.personal.export` / `dictionary.personal.replace`。
  - 设置 `dict_personal_first`（默认 true）：`app.js` 初始配置、`ui-config` 归一化、sidecar 默认/归一化/`config.update`/`_public_config`、`#dictPersonalFirst` 复选框与 `settings-actions` 保存；右栏词典卡片副标题按当前顺序显示「个人库优先 / 词典优先」。
- **数据流向/边界**：个人词库仍只在本机（`localStorage["serapi:personal"]` + 一次性合并标记；`~/.serapi/assets/personal.json` 与 StarDict 为兼容镜像）；无新增网络/遥测/日志，不读取项目正文/账号/URL/GUID；镜像失败只影响 sidecar/StarDict 兼容副本，不影响完整词典、右栏或面板；回滚 = revert 单 commit；不改写回/确认/状态机/词典算法（deinflect 等）。
- **守卫**：`tests/test_dictionary_view.js`（保存状态 pill、状态不再混入释义、编辑按钮/回调、保存后刷新、个人库优先/后置、卡片顺序、无普通词典命中仍显示个人词条、sidecar 失败本地兜底）；`tests/test_assets_core.js`（迁移本地状态优先、旧独有词条保留、镜像 payload、标记短路、失败可重试）；`tests/test_asset_capture.js`（新建/编辑同步与词典刷新、旧词条回退新建）；`tests/test_assets_panel.js`（状态 pill、修复删除走 core、删除/导入镜像）；`tests/test_assets.py`（export/replace 往返、`dictionary.add` 状态、sidecar handler、定义/StarDict 不含状态）；`tests/test_hit_order_config.py`（`dict_personal_first` 持久化）；`tests/test_ui_config.js` / `test_settings_view.js` / `test_settings_actions.js`（设置默认/读写）；`test_dictionary_view.py`（pill/浮窗层叠/设置控件稳定 token）。临时 5 个变异均红并 byte-exact 还原（个人库顺序、状态 pill、编辑入口、迁移镜像、sidecar add 状态）。
- **验证/待真机**：全量 183/183、Electron 12/12、check_arch PASS。隔离 dev fixture 用合成本地词条 + 公有 Tomoshi 词典实测：完整词典分组为 `个人库` → `Tomoshi`，pill 为 `is-verified / 已验证`，无 `[验证中]` 文本，备注/例句独立显示；点编辑弹出复用浮窗（`z-index 82 > 80`、字段预填、标题「编辑个人词条」）；Esc 先关编辑浮窗且完整词典保持打开；设置页开关显示为勾选。**未在 dev 保存/迁移个人库**：本隔离 dev 的 sidecar 仍将 `dictionary.info.personal` 解析到真实 `~/.serapi/assets/personal.json`（启动器 `SERAPI_DATA_DIR` 只被 Electron main 使用），因此本轮不在 dev 做个人库写操作；真实个人库文件 hash 前后一致（`96dc9ae7…`）。真实安装版的个人库写入/ACL/迁移与完整词典编辑保存待按 SMOKE E396 复测；v2.5.4 仍 latest，E396 进入待发版。
