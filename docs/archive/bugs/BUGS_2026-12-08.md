# Bug 账本

记录已修复或待修复的 bug、根因类别和守卫位置。守卫必须能在同一类问题再次出现时失败。


## 2026-12-08（TM/TB 详情与相似句可读性）

| bug | 根因类别 | 守卫 |
|---|---|---|
| TM 原文差异不是附件 1 的“有效原文 / TM 原文 / TM 译文”结构；TB/TM 详情字号偏小；相似句在窄抽屉里正文与 26px 译文列挤在一起 | 详情渲染仍在 app 组合根；TB/TM 正文用 9–13px 固定字号；相似句卡片单行省略、详情三列固定宽度 | 详情迁入 hits-view owner，改用 `--detail-content-size`；相似句默认 480px、卡片两行、详情原文/译文上下排列；tests/test_hits_detail.js、test_similar_view.js；SMOKE E256 |

## 2026-12-08（鼠标在段列表移动触发重绘）

| bug | 根因类别 | 守卫 |
|---|---|---|
| 鼠标在段列表移动时高亮/列表重绘 | pointerover 70ms 后预加载虚拟 block；block 加载会触发可见行 patch/详情/状态刷新，鼠标移动即产生 DOM 变化 | 移除段列表 hover 预加载；保留点击/滚动显式加载；tests/test_stable_redraw.js；SMOKE E255 |

## 2026-12-08（加载完成后段列表/TM 重复重绘）

| bug | 根因类别 | 守卫 |
|---|---|---|
| 加载完成后段列表高亮仍重绘；鼠标在段列表移动也会触发高亮抖动；TM 面板后台刷新重复写 DOM | 状态刷新走全量 `renderSegmentList`；虚拟行周期性刷新分支每次都全量重绘；hover 预加载 block 也全量重绘；单行 patch 用 `replaceWith` 替换 active 节点；hits 计数/筛选 chip 在签名短路前无条件写 DOM | 状态改为单行 patch；周期分支只 patch 变化行；hover 只 patch 新加载的占位行；patch 改为原地更新保持 active 外层节点；hits 计数仅在变化时写；`tests/test_stable_redraw.js`；SMOKE E254 |

## 2026-12-08（确认后自动跳转高亮抖动/光标丢失）

| bug | 根因类别 | 守卫 |
|---|---|---|
| 确认后自动进入下一段，段列表高亮抖动多次，编辑框光标消失 | 自动跳转的 60ms 延迟列表重绘、120/320ms 二次可见性修正与详情/状态重绘叠加；旧 rAF 焦点落到被替换的 DOM；详情重绘后焦点未恢复 | 自动跳转立即重绘列表、跳过重复 ensure；renderSeq 防止旧 rAF 抢占；focusout 时仅对 body 焦点做一次恢复；`tests/test_auto_advance_focus.js`；SMOKE E253 |

## 2026-12-08（添加术语 HTTP 500）

| bug | 根因类别 | 守卫 |
|---|---|---|
| 添加术语 Ctrl+E / Ctrl+Q 提示 HTTP 500 | 待定位：可能为术语库权限、REST 表单字段/语言代码或 memoQ 服务端 500；空 body 无法区分 | 两个添加路径记录 endpoint/status/body（脱敏日志）；空响应显示“空响应体”；`tests/test_term_add_diagnostics.js`；SMOKE E252（待真机日志） |

## 2026-12-08（筛选显示草稿但按服务端内容命中）

| bug | 根因类别 | 守卫 |
|---|---|---|
| 筛选结果与用户看到的草稿内容不一致，出现“看起来无关”的段 | 数据源语义：列表/编辑器显示本地草稿，筛选使用 memoQ 服务端已保存内容，UI 无区分 | 草稿行加 `草稿` 徽标；筛选摘要显示“草稿 N 段按服务端内容”；不改变筛选结果集；`filter-view` 测试 + workspace-contract；SMOKE E251 |

## 2026-12-08（R2 确认行编辑被 watchdog 打回）

| bug | 根因类别 | 守卫 |
|---|---|---|
| 编辑已 R2 确认的行（加入“了”）后写回失效/内容回滚 | watchdog 重新确认前未比较 expectedText；旧 autosave/快照把状态带回 edited 后再次 confirmSegment，可能确认旧 DOM；R2 行也被自动补确认 | input 取消 watchdog；R2 不自动补 confirm；expectedText/当前 target 不一致立即停止；ADR-0006；`tests/test_status_watchdog.js`；SMOKE E250 |

## 2026-12-08（TM 同文件跳转失效）

| bug | 根因类别 | 守卫 |
|---|---|---|
| 长文档虚拟行模式下，同文件 TM 跳转选中了 `_virtual` 占位行，真实段未加载 | `ensureSegmentSelected` 只判断段号是否存在，未判断占位行；`jumpSelectTarget` 直接选中占位行 | 占位行触发 `loadVirtualBlock` 后重新校验；`tests/test_tm_jump_virtual.js`；SMOKE E249 |

## 2026-12-08（打开工作区感知变慢）

| bug | 根因类别 | 守卫 |
|---|---|---|
| 打开 memoQ 后自动进入工作区的体感变慢 | 启动刷新竞态：document-opened 的刷新若遇到 in-flight/跳转会被直接丢弃，只能等 3s idle poll；document-opened 还预留 180ms | 丢弃时 120ms 重试；home-mode poll 750ms；document-opened 60ms；`tests/test_engine_refresh_timing.js`；SMOKE E248 |

## 2026-12-08（2.3.0 安装版连接 memoQ 后无工作区）

| bug | 根因类别 | 守卫 |
|---|---|---|
| 2.3.0 安装版连接 memoQ 后无反应，主进程弹出 JavaScript error：Cannot access 'noteEngineNavigation' before initialization | 启动顺序/TDZ：did-finish-load 回调先于 const noteEngineNavigation 初始化执行；异常发生在 route/document 事件前，工作区拿不到打开信号 | 改为 function 声明（提升）；host-contract 禁止 const noteEngineNavigation；SMOKE E247 |

## 2026-12-08（更新弹窗状态显示）

| bug | 根因类别 | 守卫 |
|---|---|---|
| 已是最新版本仍显示版本对比、下载进度和更新操作 | 逻辑错误：弹窗区块未按检查结果切换，旧摘要/按钮/progress 未清空 | `tests/test_update_overlay.js`；SMOKE E246 |
## 2026-12-08（readSegment 未挂载行）

| bug | 根因类别 | 守卫 |
|---|---|---|
| 直接调用 bridge 读取未挂载行时，返回活动段且 `ok:true` | 虚拟网格只挂载视口附近的行；`readSegment` 在 `findViewByRow` 落空后回落到 `activeView()` | 只有活动 view 的 rowId 与请求一致才接受，否则返回 `row-not-mounted`；`electron/tests/bridge-contract.js` |

## 2026-12-07（Tag 后续，模块化后处理）

| bug | 根因类别 | 守卫 |
|---|---|---|
| 复制 source Tag 到 target 后，memoQ 网页显示 Tag 编号与原文不一致；F9 正常 | 待查：复制 token 的 raw/canonical attrs 与 target 写回编号映射可能不一致 | 待补回归；SMOKE E223；暂不阻塞模块化 |
| 复制 Tag 后短时显示 mq:rxt，随后恢复正常；memoQ 网页正确 | 待查：Tag pill 显示名在 detail/hydration 前回退到 name | 待补回归；SMOKE E223；暂不阻塞模块化 |

## 2026-12-07（smoke 回归，待真机）

| bug | 根因类别 | 守卫 |
|---|---|---|
| memoQ 锁定行左栏无锁定标记，译文仍可编辑 | 列表只在状态 badge 中显示 R1，target editor 固定 contenteditable=true | `segmentRowHtml` 锁定 badge/class；`codeRows` 锁定 contenteditable=false；`tests/test_filter_runtime.js` 行为断言；SMOKE E218 |
| 编辑器内 Tag 复制/粘贴后只剩文本或行结构错乱 | copy 事件目标为 document，handler 却挂在 #codePane；pill 的 `user-select:none` 阻止鼠标选中；paste 直接插 HTML 行块会被浏览器重排 | copy 改为 document 捕获、target/source pill 可选、内部 token cache + `clipboardTokensFromHtml` 走 token 插入；workspace-contract；SMOKE E218 |
| TM/TB 面板偶发读取失败，错误为 `Cannot read properties of undefined (reading 'map')` | store slice 对已存在的 ui 对象不合并默认值，`state.filterConditions` 为 undefined，renderHits 签名抛错 | `store-core.slice` 合并 defaults；`tests/test_store_core.js`；`tests/test_filter_runtime.js` |
| F9 插入 Tag 后输入句号偶发重复 | IME composition 期间 normalizeTargetEditorDom 改动正在合成的文本节点 | input 事件在 `isComposing` 时延后结构归一化；workspace-contract 守卫；SMOKE E218 |

## 2026-12-04（2.2.1 后 hotfix，待真机）

| bug | 根因类别 | 守卫 |
|---|---|---|
| 打开 memoQ QA 后回编辑器，Ctrl+K 语词检索返回 `Bad Request` | 隐藏 Engine 时仍停留在 QA 路由；bridge `docBase()` 指向 QA 页，POST `/concordance` 失败；重开 app 因重新载入文档而恢复 | `electron/main.js` 的 `restoreEngineDocument` + `lastEngineDocumentUrl`；`electron/tests/workspace-contract.js`；SMOKE E170 |
| F9 插入后上下键换视觉行/换段异常 | `codeRows` 同时用 `srcLines`/`tgtLines` 和规范化 run 的行数取 max；规范化后文本行可能多出幽灵行，方向键会进入 | `electron/tests/workspace-contract.js` 行数回归；SMOKE E171 |
| 切换文档后跳转提示“段号超出 100 段”，滚动后才恢复 | 切换文档后 bridge 的 `aria-rowcount` 仍为初始 100 行窗口，工作区拿 `documentRowTotal` 做上限，直接拒绝真实目标 | `tests/test_new_editor_rows_api.js`（stale total jump）、workspace-contract；SMOKE E172 |
| 改英文字体后中文引号字形跟着变 | U+201C/U+201D 中英文共用；旧字体栈把英文字体放在整个 source/target 首位 | 按脚本切分文字，英文字体仅 `.font-latin`；workspace-contract；SMOKE E175 |
| 上下键在原文多行、译文少行的段内误切段 | `moveTargetCaret` 把 `.source-only` scaffold 行当成下一行，找不到 target 后落到相邻段 | 方向键跳过无 target 的行；workspace-contract；SMOKE E178 |
| 同一文档 TM 命中无法回到来源段 | 命中只有文本/文档名，没有工作区段号；旧 UI 只能插入 | 同文档命中显示跳转，按文本匹配来源段并保留对比；hits/sidecar/workspace contracts；SMOKE E177 |
| 术语详情在命中已显示后报 HTTP 401 | 新版 `termDetail` 仍调用旧 `QTermService/GetEntryForTerm`；命中自带的 `detail` 被 normalize_hits 丢弃 | 优先复用 `detail`，新版改走文档 REST entry；hits/sidecar/terms 测试；SMOKE E179 |
| 上下键跨行跑到行头/行尾 | `moveTargetCaret` 固定 offset=0/text.length；跨段 focusTargetLine 也传 start/end | 记录 caret x，按目标视觉行 `caretRangeFromPoint` 映射；workspace-contract；SMOKE E180 |
| 带 Tag 的行被当成多个视觉行，上下键只在本行内跑 | `caretVisualLineInfo` 按精确 top 去重，tag pill 与文字 top 不同，1 行被算成 3 行 | 按 line-height 容差分组 rect；workspace-contract；SMOKE E180 |
| TB/QA 先后到达时高亮二次刷新 | 每次 input/异步 pass 都重建 Highlight 和 overlay，未比较 range/位置；段切换 provisional DOM 也会先画一次 | 统一 `scheduleHighlightView`，range diff + overlay reconcile；`_detailLoading` 时延后绘制；workspace-contract；SMOKE E181 |
| F9 插入 Tag 后光标仍在原位置 | `insertHTML` 插入非编辑 Tag 后浏览器 selection 不自动越过 pill；fallback append 也不移动 caret | 临时包装节点 + 插入后 `setStartAfter` 设 caret；workspace-contract；SMOKE E182 |
| TM 详情原文显示当前焦点行而非选中命中 | TM list 用 `segments.source.text`，详情用 `symbols`；symbols 可能是当前焦点行 | 生成 display-only `srcDetailTokens/tgtDetailTokens`，详情优先使用；hits/sidecar/workspace contract；SMOKE E183 |
| TM 设置“覆盖整段”时 TB 插入也覆盖整段 | `insertHit` 的 plain TM/TB 分支共用 `wholeInsertMode()` | TB 固定走 caret/selection 插入，只有 TM 读取整句模式；workspace-contract；SMOKE E184 |
| 插 Tag 后确认，目标变成裸 `.rxt` | DOM tag token 只有扁平 `displayText/attributes`，bridge 只读 `attrs`，写回创建空 mq:rxt | 写前 hydrate 到 source canonical symbol；bridge sourceTagFor 兼容扁平字段；test_newline_write_attrs + SMOKE E186 |
| 精确语词检索报 `errorInfo` | memoQ 服务端不接受精确检索参数；无法稳定支持 | 已移除精确检索入口和 Ctrl+Shift+K 文案；保留 Ctrl+K 普通检索；workspace-contract + SMOKE E188 |
| 标点漏检 `/`、`／` 和 NBSP 空格 | 标点用短白名单；空格只识别 U+0020/U+3000；粘贴后只依赖 input 事件刷新 | 扩充 CJK/ASCII/Unicode 标点与全半角转换；NBSP 归为空格；插入后显式 schedulePunctuationView；SMOKE E189 |
| 全屏后译文和原文叠在一起 | target editor 绝对定位，resize 只刷新标点，不重新测量 overlay | resize/onWindowState 调 syncTargetEditorLayout；SMOKE E190 |
| TM 详情看不到 Tag/换行 | 详情 token 校验把 tag label 与纯文本比较，必然失败后回退纯文本 | 只比较 text token；通过后完整 token 渲染，换行 tag 也用 pill；SMOKE E191 |
| 选中非默认 TM 被刷新打回第一个 | loadHitsForSegment 各路径无条件 selectedHit=0；renderHits 整栏 innerHTML | identity 恢复选中；签名跳过同内容；keyed 行复用；SMOKE E192 |
| 插入带 Tag 的 TM 后 Tag 消失 | TM target symbols 缺 source attributes，exact signature 不同，映射被 dropped | bridge tokens 保留 raw attributes + 去掉伪 tagKind；映射 exact 优先、name+display fallback 保留；SMOKE E193/E194 |
| 译文 Tag 视觉下沉 | target line 行高高于 source，固定 px vertical-align 不随行高居中 | target Tag 改 `vertical-align: middle`；fixture 居中校验；SMOKE E195 |
| 切换文档慢且空白 | 任务列表每次网络加载；文档就绪靠 350ms 轮询；就绪后重复 info/listRows；全量同步渲染 | 任务/行窗口缓存、bridge-ready 事件、preloaded 透传、两阶段渲染；SMOKE E197 |
| 设置写着 TM/TB 插入方式 | TB 已固定光标/选区插入，设置实际只影响 TM | 文案改为“TM 插入方式”；SMOKE E198 |
| 拖动分界线译文列不跟随 | `applySplit/updateSplitHandle` 只改 CSS 栅格，未重测绝对定位 target overlay | updateSplitHandle 调用 syncTargetEditorLayout；SMOKE E199 |
| 段列表移动高亮抖动 | ambient 额外 punctuation 扫描、detail 重复 renderEditor、虚拟 hover 不可见块重建整列表 | 去掉 ambient 扫描、避免重复 renderEditor、仅相交块重绘；SMOKE E200 |
| 慢网确认未生效/状态跳动 | bridge 仅轮询4.8s，partiallyEdited 被判失败；UI 清 pending 后刷新降级，watchdog 又重复确认 | 轮询约16s + pending 结果 + watchdog pending 守卫；SMOKE E201 |
| F9 后切段多出第三行 | `targetLineTokens` 把 Chrome 行尾 caret-helper `<br>` 计入 newline，draft tokens 多一条换行 | 忽略行尾 BR；SMOKE E202 |
| F9 插入重复 Tag | F9 只按 exact signature 统计已有 Tag；TM/旧写回剥掉 attrs 后同形 Tag 被当成缺失 | 增加 name+display 视觉匹配；SMOKE E202 |
| 空译文退格后大字变小字 | 首行行首 Backspace 走浏览器默认，删除/拆开 `.b-target-line`，光标落入无 target 字体的根节点 | 行首也 preventDefault；target editor 增加字体 fallback；SMOKE E203 |
| F9 确认后 Tag 变 .rxt / 左栏 mq:rxt | 写回 `sourceTagFor` 要求 raw 完全相等，F9 hydrated token 匹配失败，生成无 output 的裸 symbol | name+display 回退复用 canonical source symbol；test_newline_write_attrs；SMOKE E204 |
| 已写坏的 .rxt 目标 Tag 无法恢复显示 | 目标 token display/attrs 为空，render 只显示 name `rxt` | `repairTargetTagIdentities` 按源 Tag name+顺序补回 display/attrs/raw；SMOKE E205 |
| QA 同值 Tag 同时缺/多 | source/target tagType 数字/字符串、inlineTagType、attrs 形态不同，lint raw key 不等 | canonicalTagToken + canonicalKey；lint 优先 canonicalKey；SMOKE E206 |
| 跨行选区看不出选中 Tag | `contenteditable=false` pill 不被原生选区绘制 | selectionchange 给覆盖的 pill 加 `.selection-covered`；SMOKE E207 |
| 删除选中的几个字后光标回行首 | `deleteTargetRangePreservingLines` 固定 `setStart(startLine,0)` | 使用原 selection start text offset；SMOKE E207 |
| Tag 元数据存在 DOM data-token | DOM 是第二真相源，JSON 可能过期/被浏览器改写 | data-tag-id + registry；SMOKE E208 |
| 写回后 Tag 被服务端改写仍显示成功 | 只校验 HTTP/文本，未比较返回 symbols | 返回 targetSymbols，canonical key 对照；SMOKE E208 |
| QA 缺/多 Tag 总跳到第 1 行 | lint Tag 差额统一 `add('tags', 0, ...)`，未按 token 所在视觉行定位 | 按 newline 切分统计每行 Tag，新增 `side`/line；test_lint 覆盖；SMOKE E196 |

## 2026-12-04（issue #13 / #16）

| bug | 根因类别 | 守卫 |
|---|---|---|
| 个人词库导入 XLSX/ZIP 时直接显示 `Unexpected token 'P'` | 入口只检查选择器，读取后直接 `JSON.parse`，没有格式前置校验和可操作提示 | `electron/tests/workspace-contract.js`、SMOKE E165 |
| 带 Tag 句段写回失败只显示 `unknown`，确认流程提前退出 | 行快照缺 Tag `attrs` 时 `writeSegment` 拒绝；工作区没有写回前预检，未知错误被归一化 | `electron/tests/workspace-contract.js`（预检/文案单测）、SMOKE E168；P0-09 |

## F9 从行快照插入正则标签

| bug | 根因类别 | 守卫 |
|---|---|---|
| 原文显示标签，译文缺标签时 F9 提示没有缺少的 Tag | 行快照只保留标签显示值，丢失可插入 token；译文判断也受旧快照影响 | `tests/test_rows_store.js`、`tests/test_workspace_lines.py`、`electron/tests/workspace-contract.js`、SMOKE F9-REGEX |
| 原文/译文同 Tag 却误报“多出 tag”，文案出现 `[object Object]` | 行快照 token 缺失导致源侧计数为 0；QA 对嵌套 value/display 对象未做标量归一化 | `tests/test_lint.js` 3g、SMOKE F9-REGEX |

## 2026-12-03（2.1.7）

| bug/需求 | 根因类别 | 守卫 |
|---|---|---|
| 启动直接弹连接页，更新弹窗要连上工作区才看得到 | `bootWorkspace` 无段时强制 `initWelcome(true)`，连接页遮住首页/设置/更新 | 新增 `homeScreen`；`initWelcome(false)` 只绑定；首页启动检查更新；E153 |
| 有 cookie 也要手动连接 | 启动不读取已保存服务器/上次文档，Engine 后台不加载 | 连接页“记住上次打开的文档”默认勾选；本地 last doc；`loadEngine(show:false)` + `engine-route`；E153 |
| 空词库/QA/命中/检索只有空白文字 | 空态没有 CTA/失败态区分；QA 无启用规则仍显示普通空文案 | 个人库导入/新增/示例；QA A CTA；命中 loading/empty/error+retry；检索缩短/切方向/清空；E154 |
| QA 自定义规则（B） | 当前只有内置 QA 开关，无自定义规则 schema/builder | 本次只做 A；B 已登记 BACKLOG + HANDOFF |

## 2026-12-03（2.1.6 之后，本地未发布）

| bug | 根因类别 | 守卫 |
|---|---|---|
| 译文输入术语后高亮出现慢 | 输入 handler 没有调度术语高亮；术语高亮只在 hits 加载/重绘时刷新，且每次全量扫描编辑器和列表 | 输入和 compositionend 触发 target-only 重算（35ms 合并），保留源/列表范围；`workspace-contract`；SMOKE E150 |
| QA 缺术语按独立子串判断，长词采用后短词仍误报 | `lint.js` 逐条 source/target indexOf，无最长匹配、无词边界 | source 术语按长度降序选区间、短词被覆盖；NFKC + 小写 + 英文词边界；`tests/test_lint.js` 新增 4 条；SMOKE E151 |
| 详细版引导字太多、字号小且发毛 | 20 步卡片每步 3–4 段说明，小字使用 mono 8–9px | 压缩为 14 步，每步一句 + 图标功能格；默认详细版、卡片底部切换简洁版；`workspace-contract`；SMOKE E152 |

## 2026-12-02（2.1.6）

| bug | 根因类别 | 守卫 |
|---|---|---|
| WebTrans/另一客户端编辑后，工作区正文不刷新 | Engine 行观察器跳过编辑器正文；工作区只同步状态；已加载块永久缓存 | `row_status.js` 观察正文/文本节点 + `row-content-updated` 单行事件；工作区按 rowId patch；`tests/test_row_refresh.js` + `workspace-contract`；SMOKE E148 |
| 已加载块滚回看到旧内容 | `virtualLoadedBlocks` 永久有效 | 4s 新鲜度 TTL + 远端事件 stale + 进入视口刷新；本地 dirty 行不覆盖；`workspace-contract`；SMOKE E148 |
| 远端确认后 TM 命中停留旧缓存 | 确认事件未失效前端 hits / Engine raw hits | 远端确认递增 epoch、清缓存、debounce invalidateHits；当前确认行立即重查，其他行懒刷新；`workspace-contract`；SMOKE E148 |
| 欢迎页显示“memoQ 已连接”、假段号/演示计数 | `index.html` 静态占位与硬编码连接状态 | 初始 `memoQ 未连接` + `connState` 动态更新；段号/计数/检查/命中/跳转占位清零；`workspace-contract`；SMOKE E149 |

## 2026-12-03（2.1.9 后本地，第十三批）

| bug | 根因类别 | 守卫 |
|---|---|---|
| 更新弹窗称“缺少可校验的安装包” | 2.2.0 Release body 被手工同步为人类可读 hash，覆盖了 CI 的 `installer:` 机器行；旧客户端 Atom 解析不到资产 | Release body 已补机器行；updater 在 Atom 无 digest 时回退 API asset digest；E163 |

## 2026-12-03（2.1.9 后本地，第十二批）

| bug | 根因类别 | 守卫 |
|---|---|---|
| 段列表 hover 高亮滚动时抽搐 | `.seg` 的 background transition 在虚拟行 innerHTML 替换时重播 | 去掉 `.seg` 背景过渡；E162 |
| 选中段被强制顶到列表顶部 | 虚拟 `scrollSegmentListTo` 把所有非 center 模式都当成 `start` | `nearest` 仅在行不可见时最小滚动；E162 |

## 2026-12-03（2.1.9 后本地，第十一批）

| bug | 根因类别 | 守卫 |
|---|---|---|
| 日文术语在中文译文误高亮 | TB 的 src/tgt 合并成一个词表，同时扫描 source/target | 按 side 分离术语；E161 |
| 高亮框抖动 | 每次输入全量重建 target Highlight；命中刷新也全量替换 | 稳定 Highlight + 当前 root 增量 diff；E161 |
| 检查更新/设置弹窗无羽化且卡 | settings/confirm 仍是全屏 backdrop blur；更新页与设置页同帧叠加 | 统一静态径向羽化；先关设置再显示更新；E161 |
| 只发 portable 且 Setup 带词典 | 构建目标与 extraResources/NSIS 词典页仍保留 | 仅 NSIS Setup；移除词典打包；E161 |

## 2026-12-03（2.1.7 本地，第十批）

| bug | 根因类别 | 守卫 |
|---|---|---|
| 全屏浮窗模糊拖慢滚动 | A/B：卡片 blur18 影响很小；父层 `.overlay` blur10 使任务列表滚动中位 ~105ms/帧，移除后 ~14ms/帧 | 移除父层与卡片 blur，保留渐变/遮罩；E160 |
| Ctrl+K 滚动/选中卡顿 | Ctrl+K 叠了 22/34/16/8/14/10px 六层 backdrop blur；A/B 滚动中位 ~125ms/帧 → ~10ms/帧 | 移除 Ctrl+K 全部实时 blur，提高面板不透明度；E160 |

## 2026-12-03（2.1.7 本地，第九批）

| bug | 根因类别 | 守卫 |
|---|---|---|
| 有本地草稿强制退出后看到原生页 | 切换前 Engine 仍可见，任务弹窗在 workspace 后面 | `openTaskPicker` 先 `hideEngine`；E159 |
| 强制退出后 dirty 标记还在 | `clearDraft` 只删 localStorage，没有清 `_dirty/_userEdited` | `discardDraftForSwitch` 同时清内存标记；E159 |
| 原生页换文档后工作区不自动刷新 | refresh 在检查 docChanged 前就被旧文档 dirty 拦截 | 先判 docChanged；新文档允许覆盖旧工作区；E159 |
| 切段重复术语扫描 | ambient 立即 apply + schedule，renderHits/renderEditor 再调度 | 去掉 ambient 立即扫描，仅保留共享 35ms 调度；E159 性能观察 |
| 原生换文档可能丢草稿 | docChanged 直接替换工作区，draft timer 还可能写错文档 | 替换前立即 saveDraft 并清 timer；E159 |

## 2026-12-03（2.1.7 本地，第八批）

| bug | 根因类别 | 守卫 |
|---|---|---|
| 任务项目“X 个任务”字体不像 UI 变量 | 计数/百分比/元数据用了 `--font-mono`，中英文混排显得像写死 | 改 `--font-ui` + `--ui-font-task-*` + tabular-nums；E158 |
| 职责进度是胶囊数字，不直观 | TR/R1/R2 只显示百分比 pill | 改成三条长条进度条，按百分比向右填充；E158 |

## 2026-12-03（2.1.7 本地，第七批）

| bug | 根因类别 | 守卫 |
|---|---|---|
| 段列表也高亮术语 | `applyTermHighlights` 的 root 包含 `#segList .seg-src/.seg-tgt` | 只高亮编辑器；列表渲染不再触发术语高亮；E157 |
| 上下键换行编辑框闪、光标消失 | `placeCaretInTarget` 先设 range 再 focus，Focus 重置 selection；同一行重复切 `.current` 强制重绘 | 先 focus({preventScroll}) 再设 range；`.current` 不变时不碰 DOM；E157 |
| 筛选后选段闪烁/抖动 | 列表延迟 60ms 重绘；`scrollIntoView` 冒泡到页面；选段前重复 applyTermHighlights | 过滤态立即重绘、只滚 `#segList`、去重复高亮；E157 |
| 无权文档保留旧内容 | 任务加载后只等 700ms refresh，失败仍显示上一文档 | 轮询 `pageMeta/listRows`；失败清空 segments/editor 并显示“文档不可用”；E157 |

## 2026-12-03（2.1.7 本地，第六批）

| bug | 根因类别 | 守卫 |
|---|---|---|
| 低透明度时全屏任务弹窗难读 | `.overlay-card` 使用未定义的 `var(--paper)`，背景透明；任务名称压在全屏模糊上 | 改为 `--panel` 渐变 + 18px 羽化 + 96/90% 不透明度；E154 |
| 任务弹窗没有项目分组/职责进度 | 平铺任务，只显示总词数 | 按 projectGuid 折叠分组；TR/R1/R2 confirmed/words；E154 |
| 任务状态混杂英文 | 只映射部分 workflowStatus | 增加 r1/r2 NotStarted/InProgress 等中文映射与兜底；E154 |
| 编辑区原文偏灰 | `.line-text` 基础色为 muted | `.line-text.source-text` 改 `--body`，比译文稍淡；E154 |
| 拒绝后停留当前段 | 成功路径只刷新状态 | 成功后 `adjacentVisibleSegment(1)` 并 `selectSegment(..., "auto-advance")`；E154 |
| 筛选按钮字体写死 | `.filter` 使用 `font` 简写 | 改 `--ui-font-control-size/weight`；E154 |
| 任务进度百分比不对 | API 的 `*Confirmed` 已是 0..100 百分比，UI 又按 `done/total` 计算 | 直接展示 API 百分比；项目进度按词数加权平均；E155 |
| 任务项目不能全部收起 | 强制保留一个展开 | 允许全部收起；仅记住最后展开/选择项目；E155 |
| 任务窗口字体写死 | 任务标题/项目名/角色/元数据使用固定 px/8-13px 和 font 简写 | 全部改 `--ui-font-task-*`/`--ui-font-weight-*`；舒适档同步；E156 |

## 2026-12-03（2.1.7 本地，第五批）

| bug | 根因类别 | 守卫 |
|---|---|---|
| 段列表缺少未开始/编辑状态 | 状态分类只有五个，原生 filter 枚举未覆盖 notStarted/edited | 七分类 + nativeStatuses；`test_full_document_ops.py` + workspace-contract + E153 |
| Phase 2 任务列表 | 需要从在线任务 API 拉取并展示，不能上传/持久化任务数据 | `onlineTasksReq` 同源 POST + bridge 脱敏 + 内存弹窗；`docs/TASK_LIST_API.md` + E153 |

## 2026-12-03（2.1.7 本地，第四批）

| bug | 根因类别 | 守卫 |
|---|---|---|
| 双击 TM/TB 插入内容错位 | 列表 data-index 是全局 hits 索引，insertHit 却按 visibleHits 索引取；过滤后错位 | 双击/菜单用全局索引，Ctrl+数字先转全局；workspace-contract + E152 |
| 全屏浮窗出现慢 | 所有 `.overlay`/tour 卡片都有入场动画，叠加全屏模糊重绘 | overlay/card/tour 全部 `animation:none`；E152 |
| 切换文档打开项目管理页 | 使用了 `/memoqweb` 根路径，不是在线任务列表 | 固定 `/memoqweb/webpm/webtrans/online-tasks`；E152 |

## 2026-12-03（2.1.7 本地，第三批）

| bug | 根因类别 | 守卫 |
|---|---|---|
| 设置总从外观页打开 | `openSettings` 固定传 `appearance`，标签切换未持久化 | 记录 `serapi:lastSettingsSection`；openSettings 无目标时恢复，点击标签即写；E151 |

## 2026-12-03（2.1.7 本地，第二批）

| bug | 根因类别 | 守卫 |
|---|---|---|
| TB/TM 详情创建信息与更新信息重复 | 主 meta 继续拼 creator/time，更新行又拼一次 | normalization 输出 res/creator/created/modified；主行只显示来源，历史行显示更新/创建；编辑者与时间同字号；E148 |
| Ctrl+K 文件名/元数据字体小且 mono | `.cd-file` 固定 mono 9px，`.cd-top/.cd-meta-grid` 9px | 挂 `--font-ui`，10.5–11px，行高 1.5；舒适档再放大；E149 |
| 切换文档必须先回引擎页 | 无工作区入口 | 顶部“切换文档”替换当前 Engine tab 打开任务列表；未保存弹窗，记住选择；E150 |
| 英文字体无法独立设置 | 字体按语言共享，原文/译文混排无法靠单一语言键 | 新增全局 Latin 字体，置于 `--font-src/--font-tgt` 字体栈首位；E149 |

## 2026-12-03（2.1.7 本地）

| bug | 根因类别 | 守卫 |
|---|---|---|
| 术语高亮原文不亮，点 TM/TB 后才亮 | hits 到达后 renderEditor/renderSegmentList 替换了 DOM，旧的 CSS Highlight Range 指向已脱离节点；只有后续 renderHits 重算才恢复 | 每次 renderEditor/renderSegmentList 后重新 scheduleTermHighlights（full），workspace-contract + E147 |
| 术语底色太淡 | source .13 / target .17 在玻璃和低对比度下不可见 | source .23 / target .27，dark 同步增强；选区仍保持更高层 `.28` 蓝色叠加，互不改写；E147 |

| bug | 根因类别 | 守卫 |
|---|---|---|
| 已存在术语仍显示泛化失败 | REST create/quick-add 的 `Success:false` 被 try/catch 吞掉；HTTP 409 只成 HTTP 文本 | create 响应保留错误体，识别 duplicate 后统一“术语已存在”；`test_term_duplicate.js` + workspace-contract |
| TB 更新时间/编辑者不刷新 | 命中 normalization 只保留创建者/创建时间，丢失 modifiedBy/time；命中 raw cache 60s，切段也复用 | sidecar 输出 modifiedBy/time，详情显示“更新”行；选择/输入强制 invalidateHits 当前行；`test_sidecar_hit_tokens.py` |
| 方向键切行后当前行出屏 | `placeCaretInTarget`/`focusTargetLine` 只移动光标，不调整 `#codePane` scrollTop | 新增 `revealCodeRow`，跨行/聚焦后滚到可视区；workspace-contract + E146 |
| 设置检查更新不显示当前版本 | 版本只写顶栏 buildInfo，未进设置行 | `#settingsVersion` 由 `loadBuildInfo` 填 `v2.1.7`；workspace-contract + E146 |
| 编辑当前行后 101% TM 不更新 | 命中只在切段/写回/术语变更后刷新，输入不触发；raw cache 仍未失效 | 输入 700ms 防抖 refresh，强制 invalidateHits 当前行；workspace-contract + E146 |

## 2026-12-02（2.1.3 观察，待批量修复）

| bug | 根因类别 | 守卫/复现 |
|---|---|---|
| TB 详情偶尔抖动 | `term-context` / `term-detail` 等异步事件会重新调用 `renderHits` / `renderHitDetail`，整块 `innerHTML` 重建；滚动位置可能被重置。仍待定位是否重复请求/多次事件。 | 打开 TB 详情后等待异步返回，观察滚动位置；SMOKE E137 |
| TB 详情头不符合项目风格 | `.detail-head` 使用 sticky 实色条 | 已改为非 sticky、透明背景、底部分隔线 + 文本式“展开/收起”；待视觉复测 |
| TB 详情展开无效 | `.hits-section` 用 grid 固定第三行，展开 class 只改 max-height，实际高度仍被父级裁切 | 改为 flex 列；展开时 `flex:1 1 auto; max-height:none`，命中列表保留 80px；E136 |
| 快捷术语库记忆跨项目串用 | 无本项目记忆时回退到旧全局 `QUICK_TERM_KEY`，且每次 remember 都写全局 | 严格按项目 map；仅项目 key 已知且 map 为空时迁移一次旧全局值；E138 |
| 编辑器限制摘要条像全宽白条 | 与限制 chip/编辑器提示重复 | 已移除该摘要条，保留限制 chip 与编辑器内提示；E139 历史条目 |

## 2026-12-02（本地，未发布）

| bug | 根因类别 | 守卫 |
|---|---|---|
| ↑ 跨行落到上一行第一个视觉行 | 跨行只保留文本 offset，通常为 0 | 跨行按目标视觉行：↑ 到末行、↓ 到首行；跨段同样聚焦末行；workspace-contract + SMOKE E130 |
| 只切行不编辑时 QA 不刷新 | lint 只在首次 detail/input 触发，缓存 detail 直接 return | 切段统一 320ms 重算；cached/detail/hits 完成后重算；terms 取当前 TB 命中；workspace-contract + SMOKE E130 |
| 数字 QA 点击不定位/不高亮 | 所有数字警告 line=0，无 side/match 语义 | lint 输出实际 line/side/match；缺失数字高亮原文，多余数字高亮译文；`test_lint.js` + E130 |
| 缺少术语不报警 | `lint.js` 有 terms 规则，但 live 调用传 `terms: []` | 用当前 TB 命中接线；术语警告带 source side/match；`test_lint.js` + E130 |
| 段落信息/语境争右栏 | 语境在顶部、段信息在右栏底部 | 段信息固定中间顶部；语境移右栏下方，仅同角色上一句/上上句；可关闭；E131 |
| 词典卡片长期占右栏 | 无开关、查询强制显示 | 默认关闭；设置可开启；关闭时不自动查询；E131 |
| 术语点点下划线+标点上划线难分辨 | 两种装饰叠加，低对比 | 术语改淡色底；全角标点改下划线；半角保留暖色底；选区蓝色叠加；E132 |
| 高玻璃透明度时右栏/左栏/编辑器文字看不清 | 面板透明度低、背景图亮度变化，固定灰阶无法保证对比 | 背景缩略采样 + `data-bg-luma`；右栏/段信息/左栏/编辑器内容区加羽化阅读层；标题改 muted；E133 |
| 首次进入文档第一段段信息不显示，切走再回来才显示 | `loadSegmentDetail` 首次 `readSegment` 不可用时直接 return，只加载 hits，未走 preview-context；切段路径才单独请求 | detail 不可用分支也调用 `loadContextForSegment`；保留首次缓存重试；workspace-contract + E134 |
| 20% 透明度下状态筛选按钮几乎不可见 | 筛选行未置于阅读层之上，且 filter 用 faint | 筛选行 z-index 提升；filter 用 muted/600；E133 |
| edge-only 时编辑器底部直角 | 编辑器背景/子层未可靠按圆角裁剪 | `.editor` 加 `clip-path: inset(0 round radius)`；支持 squircle 时用 continuous corner；E133 |
| 高透明度下移动光标卡顿 | 大面积面板 + 阅读层叠加 backdrop-filter | 移除常驻面板/阅读层模糊，背景只预模糊一次；低透明度 `glass-low-alpha`；E135 |
| TM/TB 详情被行高截断且贴边 | 详情是固定 grid 行，内容超出被 hidden，底部无内边距 | 改为 flex 列 + max-height/内部滚动 + 展开/收起；底部 padding 14px；E136 |
| TM 原文/译文被省略号截断，长内容看不全 | `.detail-segments p` 一行 nowrap + hidden + ellipsis；横向滚动不符合用户阅读习惯 | 改为正常换行、完整展示、无省略号；详情保留限高/展开；展开状态 localStorage 记忆；E142 |
| 鼠标先选原文再选译文后，点快捷术语丢第一个选区 | pointerdown 在编辑器外清空 paneSelectionMemory；pointerup 在窗格内单击也会清空 | 工具条/窗格点击保留两个选区；只有点击两者之外才清空；workspace-contract + E143 |
| TM/TB 列表换行计数/TB 库名占行，详情被挤小 | 列表每条额外渲染 `换行 ×N`、TB 库名各占一行；详情只拿剩余空间 | 列表改为两行式：换行计数删除，TB 库名/真实 Tag 行内；详情固定约 44% 并放大字号；E145 |

## 2026-12-02（2.1.3 本地，未提交）

| bug | 根因类别 | 守卫 |
|---|---|---|
| 段信息在部分文档一直为空 | 预览解析跳过 `td.cellheader`，且同一行第一个 source/target 表会阻止后续 metadata 表合并 | parser 将单单元格 header 记为“表格位置”；按 rowNo 合并多个 preview 文件的 extras；`test_preview_context.js` + SMOKE E128 |
| 新版术语新增/编辑丢例句 | REST create/edit 的 FormData 没有 `Terms[0][Example]` | 创建/编辑表单增加 Example 字段；workspace-contract + SMOKE E129 |
| 15 分钟更新缓存会延迟新版本弹窗 | 缓存被当作启动检查的成功短路 | 缓存仅在 feed/API 都失败时兜底，手动 force 不使用缓存；workspace-contract（`cacheFresh && !force`） |
| 新手引导文档说 Esc 关闭，实际未绑定 | 键盘处理缺失 | `initTour` 绑定 Esc → finishTour；workspace-contract |
| 设置内重看引导仍可被设置页盖住 | 入口未先回工作区 | 重看前隐藏 `#settings`；workspace-contract |

## 2026-12-02（2.1.2 本地，未提交）

| bug | 根因类别 | 守卫 |
|---|---|---|
| 刚打开长文档时滚轮滚不动、跳转不可用 | 首次 listRows total=100 先把 virtualTotal 锁成 100；后续 documentRowTotal=2150 时 `ensureVirtualScaffold` 认为 100/100 已完成，不再扩展 | `ensureVirtualScaffold` 取 `max(virtualTotal, documentRowTotal)`；刷新拿到新 total 后立即扩展；workspace-contract + SMOKE E127 |

## 2026-12-02（2.1.2 本地，未提交）

| bug | 根因类别 | 守卫 |
|---|---|---|
| 译文只有一个视觉行时，段内按 ↓ 仍不切段 | 网格把 target cell 拉到原文行高，`clientHeight` 误判多行 | `caretVisualLineInfo` 改为统计 target 文本 Range 的实际 line tops；workspace-contract + SMOKE E126 |
| 更新检查仍会先耗尽 GitHub API 配额 | API-first + 每次启动自动检查 | Atom feed 优先、15 分钟本地缓存、API 仅兜底；403 读取 reset 时间；workspace-contract + SMOKE E125 |

| bug | 根因类别 | 守卫 |
|---|---|---|
| 检查更新失败（bad-release-list） | GitHub API 未认证限流 60/h 返回 403 | GitHub API 失败时回退 `releases.atom`，从 feed 解析 tag、更新摘要和安装包 SHA256；workspace-contract + SMOKE E121 |

| bug | 根因类别 | 守卫 |
|---|---|---|
| 关闭筛选后编辑器仍在 1200 段，左栏却回到旧滚动位置 | 清除筛选恢复 `filterSavedScrollTop` | 清除后按 `state.current` 行 `revealSegmentInList(...,"center")`，不再恢复过滤前像素偏移；`test_filter_runtime.js` + SMOKE E124 |

| bug | 根因类别 | 守卫 |
|---|---|---|
| 编辑术语浮窗的术语库显示为编辑者/时间 | 使用了命中 meta 作为下拉标签 | `openTermEdit` 改用 `termBaseDisplayName(fallback)`；workspace-contract + SMOKE E123 |
| 其他段更新术语后 TM/TB 不刷新 | 定时器捕获旧的 segment 对象，工作区快照替换后被身份检查丢弃 | `afterTermMutation` 定时器触发时重新读取 `segments[state.current]`，强制刷新；workspace-contract + SMOKE E123 |
| TBTM 栏术语库文字不跟随字体变量 | TB 名称使用等宽字体 | `.hit-tb` 改用 `var(--font-ui)`；workspace-contract + SMOKE E123 |
| 跳转行号完全定位不到 | 跳转路径重复设置状态/渲染，和虚拟行加载竞争 | 统一 `jumpSelectTarget`；虚拟行先加载块，再选择/居中；workspace-contract + SMOKE E123 |

## 2026-12-02（2.0.9 本地，未提交）

| bug | 根因类别 | 守卫 |
|---|---|---|
| 长原文把左栏段行撑高，滚轮跳过目标段 | 列表预览误用编辑区 `<br>` | 左栏专用单行 preview 把换行拼成空格；段行固定 64px、无 margin；workspace-contract + SMOKE E122 |
| 上滑滚轮回到不了上一个选区 | 程序滚动被当作用户滚动 | 区分 `segProgrammaticScrollUntil` 和 `segListUserScrollAt`；500ms 用户滚动租约；提供“回到当前段”按钮；workspace-contract + SMOKE E122 |

| bug | 根因类别 | 守卫 |
|---|---|---|
| 更新只在用户手动点“检查更新”时发生 | 更新入口 | 每次启动 2.5s 后自动检查；发现新版本直接打开更新弹窗；workspace-contract + SMOKE E121 |
| 更新弹窗没有本次版本摘要 | Release 信息流 | Release body 增加“更新摘要”段，main 提取后传给弹窗；缺摘要时隐藏；`docs/RELEASE_TEMPLATE.md` + workspace-contract + SMOKE E121 |
| Windows 仍按 Prerelease 等待 macOS | 发布流程 | workflow 直接 `prerelease:false` + `make_latest:true`；macOS 暂停；`tests/test_release_workflow.py` |

| bug | 根因类别 | 守卫 |
|---|---|---|
| TB 详情显示“术语库：术语库” | 占位值被当成库名 | 未知库名不渲染该行；真实名称来自命中字段/术语库列表缓存；workspace-contract + SMOKE E120 |
| Ctrl+Q / Ctrl+E 后右栏 TM/TB 不刷新 | 事件未失效缓存 | `term-quick-result` 和添加/编辑结果统一走 `afterTermMutation` + 工作区刷新；workspace-contract + SMOKE E120 |
| Ctrl+K 详情信息顺序不适合人类阅读 | 信息架构 | 改为编辑者/时间/项目/TM 来源文件名的 2×2 网格，移除匹配率；workspace-contract + SMOKE E120 |
| 打开新项目需手动切回工作区 | 导航自动化 | 文档导航时重新武装 `autoReturnArmed`，发 `engine-document-opened`，listRows 后自动切回；workspace-contract + SMOKE E120 |
| 首次使用缺少工作区引导 | 新手体验 | 4 步高亮引导 + 设置重看入口；看过标记只写一次；workspace-contract + SMOKE E120 |
| 设置里重看引导时仍停在设置页，且高亮框有低帧位移动画 | 引导入口/动画 | 重看前先关闭设置；移除 spotlight 位移动画，每步直接同步定位；workspace-contract + SMOKE E120 |

| bug | 根因类别 | 守卫 |
|---|---|---|
| TB 命中看不出术语来自哪个库 | 数据未展示 | sidecar 增加 `tbName`；右栏列表/详情显示术语库名；`test_sidecar_hit_tokens.py` + workspace-contract + SMOKE E119 |
| 首次 Ctrl+Q 静默写入 memoQ 主库 | 默认库回退 | 无记忆时打开术语选择；库失效时不再自动选第一个；新版指定 `tbGuid` 不再走只能写主库的 `/terms/quick-add`；SMOKE E119 待真机验证新版 QTermService 路径 |
| 译文单个视觉行时上下键无反应 | 键盘导航 | 视觉行判断后 `moveTargetCaret` 失败时用 `adjacentVisibleSegment` 切相邻段；workspace-contract + SMOKE E119 |
| 空格蓝点压在文字上/过低于基线 | overlay 定位 | 蓝点改为空格行高 52% 垂直居中，半角 3px、全角 5px；workspace-contract + SMOKE E119 |
| 点击更新只打开下载页 | 更新流程 | 校验发布包 SHA256 后静默安装；直连失败才走镜像；缺摘要不执行；workspace-contract + SMOKE E119 |

## 2026-12-01（2.0.8 开发中）

| bug | 根因类别 | 守卫 |
|---|---|---|
| UI 部分区域不跟随自定义界面字体 | CSS token 缺失 | 多处仍引用未定义的 `--sans`/`--serif`/`--mono`；已统一改为 `--font-ui`/`--font-brand`/`--font-mono`；workspace-contract + SMOKE E118 |
| 半角标点顶线太细，长时间不可辨 | 视觉层级 | 全角改为上方实线，半角改为浅琥珀底 + 字符色，不再使用半角点线；术语内标点继续抑制；workspace-contract + SMOKE E118 |
| 段内折行时按 ↓ 直接跳到下一段 | 键盘导航 | 先按 `caretVisualLineInfo` 判断视觉行，首/中视觉行交给浏览器移动，末行才走下一行；workspace-contract + SMOKE E118 |
| 长文档选中 1600+ 行滚动被选中行拉回，点其他行后选中行不可见 | 滚动/选中竞争 | 显式选中后延迟 `ensureSegmentVisible`，滚轮/滚动条设置 `segListUserScrollAt`，用户滚动优先；workspace-contract + SMOKE E118 |
| 长文档“跳转”后左栏选中行不跟随 | 跳转绕过 selectSegment | 虚拟块加载后走 `selectSegment(target)`，再 `revealSegmentInList(target,"center")` 延迟校正；workspace-contract + SMOKE E118 |
| 跳转后左栏整个卡住数秒 | 相似句抽屉隐藏仍在算全语料 | `renderSimilar` 在 `#similarOverlay.hidden` 时直接返回；打开抽屉时才构建候选；profile 验证 jump 后 long task 从 5.3s 降为 0；workspace-contract + SMOKE E118 |
| 半角空格蓝点压在字母/数字上 | overlay 定位 | 空格标记从 `rect.height * 0.64` 改到 `rect.height - 3`，并缩小半角点；workspace-contract + SMOKE E118 |

## 2026-12-01

| bug | 根因类别 | 守卫 |
|---|---|---|
| 长文档新打开后跳到第 1500 段，随后滚动触发选区/块加载时，视图突然跳回文档开头约 20 多段；当前选区/焦点丢失 | 焦点/虚拟滚动竞态 | `renderSegmentList` 以前每次 `innerHTML` 都重置 `scrollTop`；现在保留顶部段号和偏移，状态/块刷新不再回跳；`electron/tests/workspace-contract.js` + SMOKE E111（待真机复测） |
| 确认后网页服务端仍是已编辑，疑似发生在选区交界处的行 | 状态映射/异步切行 | 补 `translated`/`translatedConfirmed` 到确认映射和批量确认轮询；写回/拒绝异步返回时只有当前行仍是目标行才重渲染编辑器；确认 watchdog 短周期复核并按同一 rowId 重确认；`refreshRowCacheByRow` 改用 rowNo；`tests/test_row_status.js` + workspace-contract + SMOKE E111（真机 edited→reviewer2 约 8s 收敛，继续测） |
| 深层行确认 watchdog 读错行状态 | `rowStatuses` 参数形状 | `rowStatuses` 收到 `"2099"` 时按字符串逐字符迭代，实际读成 rowId 2/0/9，深层行永远读不到自己；bridge 统一把标量规范成单元素数组，watchdog/验证调用改为显式数组；真机 2100 段 trace 已见 meta/window 一致 reviewer2；`tests/test_row_status.js` |
| `partiallyEdited` 段列表显示 `undefined` | 原始状态未进入显示映射 | `normalizeStatus` 统一把 `partiallyEdited` 归为 `edited`，并供显示、排序、pending/watchdog 共用；未知状态显示 `—`；workspace-contract + `tests/test_row_status.js` |
| 段信息占用过大：角色/上下文/注释/锁定、预览表格 | 旧 preview 表格解析 | 撤掉四个信息字段；预览表格只排除原文/翻译单元格，ID 及其他表格信息保留为紧凑信息区；不把原文/翻译传给工作区；`tests/test_preview_context.js` + workspace-contract/host-contract |
| QA 年份数字不一致未提示/无法高亮 | 数字 warning 无 match；QA 只按详情快照跑 | 输入后按当前编辑器重跑 QA；数字 warning 补 `match`；QA focus 同时高亮原文/译文；`tests/test_lint.js` + workspace-contract |
| 长文档启动只显示前 100 行 | 首次快照 total=100，后续 listRows 才报 2150；`rowsSignature` 提前返回，且较小的快照可覆盖已建骨架 | signature 前补 `enableVirtualRows`，`applySnapshot` 后再 `ensureVirtualScaffold`；真机 2,527 段重载后 `segments/virtualTotal` 均为 2,527，`test_filter_runtime` 恢复通过 |
| Ctrl+Q 只读当前浏览器 selection，未复用 Ctrl+E 的双侧选区记忆，用户被迫重新选两侧 | 交互逻辑 | Ctrl+Q 与 Ctrl+E 共用 `paneSelectionMemory` 回退；只有一侧时打开术语窗口预填；workspace-contract + SMOKE E108 |
| 相似句抽屉固定右侧且打开时 `list.focus()` 抢焦点，列表/详情挤在窄窗口 | 交互布局 | 右下角可拖动/缩放浮窗，打开不 focus，位置/尺寸持久化，宽屏双栏；workspace-contract + SMOKE E109 |
| 写回、术语新增/编辑、切行后 TM/TB 命中缓存未及时失效，最长等 60s/20s | 缓存失效 | 写回/确认/拒绝、术语 mutation、切行统一失效并按 rowId 后台刷新；`hitsEpoch`/force + stale-while-revalidate；workspace-contract + SMOKE E110 |
| 原生状态过滤的完整命中集合被 metaOnly/listRows 批量刷新逐行剪掉：真机 TR 2,105 在几百毫秒内掉到 123，R2 24 恰好完整所以没暴露 | 状态模型 | 原生命中只允许本机明确确认/拒绝修改；普通状态刷新只更新索引/语料，不剪完整原生结果；`tests/test_filter_runtime.js`（非 authoritative 刷新不改变命中）+ workspace-contract；SMOKE E104 真机 2,150 段 |
| 段列表状态筛选（旧 全部/关注/审校/完成）只在已加载 `segments` 上本地过滤：长文档未加载块里的段永远不命中，却看起来像“全文筛选” | 逻辑错误 | 2.0.5 改为分类（全部/确认/R1/R2/拒绝）+ memoQ 原生 `filterSet.status` 全文过滤（`rangesByRowIds` rowId → 段号）；`tests/test_status_filter.js` + `tests/test_new_editor_filter.js` + `tests/test_filter_runtime.js` + `electron/tests/workspace-contract.js` + `tests/test_full_document_ops.py`；SMOKE E104（待真机验证） |
| 状态分类早期版本没有原生状态字段证据，用整篇 `rowStatuses` metaOnly 分块扫描 + 本地判状态；5 分钟 TTL 过期后每次切分类都要重扫全文 | API 语义 | 确认 memoQ 前端 `getFilterSetFromUiState` 支持 `status` 数组后改为原生 `POST /filter`（一次请求 + 只读 `filterState` 轮询）；`rowStatuses` 扫描只保留为原生不可用/失败时的显式回退；`tests/test_status_filter.js` + `tests/test_new_editor_filter.js` + `tests/test_filter_runtime.js` + workspace-contract；SMOKE E104（待真机验证） |
| 原生状态过滤激活时 memoQ 视图已过滤，`listRows.total` 变成命中数；若继续周期性整文档刷新，会把骨架总数覆盖成命中数、把文档总数截断 | 状态模型 | 过滤期间暂停基于 `listRows` 的整文档刷新；`listRows.filtered` 时先清残留原生过滤再刷新，绝不用命中数覆盖文档总段数；`tests/test_filter_runtime.js`（原生过滤期间 refresh 不调 listRows、总数保持 250）+ workspace-contract；SMOKE E104（待真机验证） |
| 快速切换分类时旧分类的 `POST /filter` 迟到响应会覆盖新分类的 `rangesByRowIds` | 逻辑错误 | `bridge/filter_workflow.js` 请求序号 `req`（旧响应只丢弃）+ `electron/workspace/full-filter.js` 运行序号守卫（每个 await 后校验 `state.seq`）；`tests/test_new_editor_filter.js`（迟到响应）+ `tests/test_filter_runtime.js`（快速切换）+ `tests/test_status_filter.js`（superseded）；SMOKE E104 |
| 原生过滤失败/不可用时如果静默退回全文状态扫描，会把扫描结果伪装成原生过滤结果 | 逻辑错误 | 失败时先清引擎过滤再回退；过滤栏固定标注“回退全文扫描”/“扫描兜底”，并 toast 一次；`statusFallback` 字段进 `filterMeta`；`tests/test_filter_runtime.js`（nativeFail、capabilities.filter=false 两种回退）+ workspace-contract；SMOKE E104（待真机验证回退是否出现） |
| 原文/译文过滤输入只做已加载段本地匹配；旧的 `startRows` + 重复全量刷新策略既慢又会把命中数当成文档总数 | 逻辑错误 | 2.0.5 统一为“全文语料 scanRows 一次 + 缓存 + debounce + 结果段号驱动列表”，与状态命中取交集；`tests/test_status_filter.js` + `tests/test_filter_runtime.js` + `electron/tests/workspace-contract.js`；SMOKE E105（待真机验证） |
| 快速切换分类/连续输入时，旧全文请求的迟到结果覆盖新分类结果 | 逻辑错误 | `electron/workspace/full-filter.js` 的请求序号守卫（每个 await 后校验 `state.seq`，旧结果标记 superseded 且不应用）；`tests/test_status_filter.js` + `tests/test_filter_runtime.js` 覆盖旧请求丢弃；SMOKE E104/E105 |
| 旧原生过滤路径把过滤结果直接替换 `segments`/`documentRowTotal`，过滤后全文骨架、真实总段数、焦点行会丢失 | 状态模型 | 2.0.5 过滤只提供命中段号（`filterHits`），不再替换骨架/总数；清除恢复原骨架与滚动位置；`tests/test_filter_runtime.js` + `electron/tests/workspace-contract.js` + `docs/FULL_DOCUMENT_OPS.md`；SMOKE E103/E104 |
| 状态分类使用了可能与 memoQ 不一致的状态来源 | API 语义 | 正常路径直接用 memoQ 原生过滤结果，不再本地判状态；回退扫描才读 `rowStatuses` metaOnly，缺行计“状态未知未计入”不猜；本地确认/拒绝/写回只补单行命中集合；`tests/test_status_filter.js` + `tests/test_filter_runtime.js` + workspace-contract；真实 memoQ 状态一致性待 SMOKE E104 验证 |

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

| 滚动/过滤后写回报“写入行与当前活动行不一致” | Engine 活动 view 停在旧行；目标行未挂载且窗口缓存未命中，direct PUT 无法取到原行 tag | 缓存未命中时只按目标 rowId 取一行，再 direct PUT；不激活/轮询 Engine；workspace-contract + test_direct_write；待真机复测 E65 |
## 模块化收尾验证记录（2026-12-07）

- 本轮离线守卫 112/112、Electron contracts 10/10、`check_arch PASS`。
- 未发现新增可复现 bug。E223「复制 Tag 编号偶发不一致 / 短暂显示 mq:rxt」仍待模块化完成后真机修复与复测。
- 模块化后的真机检查清单见 `docs/SMOKE.md` E224；未执行前不得把相关 P0 项标记为「已修复」。

## 2026-12-07 模块化检查点

- 离线守卫 115/115、contracts 10/10、`check_arch PASS`；未发现新增可复现 bug。
- E223 仍待真机复测；模块化 P0 清单统一按 `docs/SMOKE.md` E224 执行，离线结果见 `docs/SMOKE_RESULTS.md` 同日检查点。

## 2026-12-07 target-edit 行合并回归（a8e0c49）

- 现象：模块化抽取后 `mergeLine` 引用未定义的 `state`，行合并路径运行时报 `ReferenceError`。
- 根因：`target-edit.js` 抽取时保留了 `state.currentLine` 裸引用，未改为 `deps.getState()`。
- 修复：`deps.getState().currentLine`。
- 守卫：`tests/test_target_edit.js` 覆盖行合并/结构化删除 caret/undo；`workspace-contract` 对应源码断言已迁移。
- 真机：仍按 E224 复测行合并与 Backspace。

## 2026-12-07 真机冒烟发现

### targetCaretController 未声明（已修复）

- 现象：`placeCaretInTarget` / target 光标相关路径抛 `ReferenceError: targetCaretController is not defined`。
- 根因：target-caret 抽取时漏声明 lazy controller 变量。
- 修复：`2e1f9ad` 声明 `let targetCaretController`；`test_target_caret.js` 增加回归断言。
- 真机：已复测光标路径不再抛错。

### Enter 换行后 Tag 写回失败（已修复 ae2029b）

- 现象：含 Tag 的测试文档第 5 段在目标行插入换行后保存，先报“写回后的 Tag 与服务端返回不一致（草稿已保留）”；重新加载后在同一段复现 `write ERR HTTP 500`。
- 影响：Tag + 换行保存路径此前被误报；修复后真机 Enter+save 已通过。
- 修复：`ae2029b`。两处：① `SerapiTagCore.symbolKeys` 忽略无名/无 display 的换行占位；② `hydrateTargetTagTokens` 从 `src.attrs.attributes`/`src.raw.attributes` 复用属性，避免发送裸 `.rxt`。
- 复测：真实测试文档第 5 段 Enter+save 返回“已保存当前段”，dirty=false，server=edited；已写回测试前内容备份，status 仍 edited，需从 memoQ 历史恢复。
- 数据：本次测试已改变该测试文档第 4/5 段，建议从 memoQ 历史恢复。

### 复现与根因（2026-12-07 补充）

- 恢复测试文档后重新复现：含 Tag 文档第 5 段（1 行、20 字符、源/目标各 4 个 `mq:rxt`）在目标行末按 Enter → 2 行/53 字符；save 后 server 状态 `edited`，app 提示 Tag 校验失败并保留草稿。
- 直接调用 `writeSegment` 对比：server `targetSymbols` 共 25 个符号，其中 Tag 符号 5 个（4 个 `mq:rxt` + 1 个 `name=""`、无 display、无 attrs 的换行占位）；app 侧期望 4 个 canonical tag key，`SerapiTagCore.symbolKeys` 未过滤这个无名换行占位，actual 变成 5，触发“不一致”。
- 根因方向：写回校验把服务端自动生成的空名换行 Tag 当成业务 Tag。候选修复：`tag-core.symbolKeys` 忽略“无 name + 无 display + 无 attributes”的换行占位，或 save 校验对换行 Tag 做同一过滤；需补纯函数测试再修（P0/写回路径，待批准）。
- 本次复现后已用备份 tokens 直接写回原目标内容；状态仍为 `edited`，需在 memoQ 历史中恢复原状态。

## 2026-12-07 真机交互修复（B 类，0bfcdba）

### 表单输入框被正文快捷键吞掉（已修复）

- 现象：术语编辑框、跳转输入框内 Backspace/Delete 无法删除；跳转输入框按退格无反应。
- 根因：document 级 target 编辑 keydown 在 `targetElementOf(event.target)` 为空时回退到当前 target 行；输入框焦点也命中这个回退。`editor-actions.handleKeydown` 还对输入框处理 F9/数字快捷键。
- 修复：`SerapiEditorDom.isTextEntry()` 统一识别 input/textarea/select；target 编辑 Backspace/Delete/Arrow/Ctrl+Z/beforeinput 和 editor-actions 在表单焦点直接返回。正文 target 编辑不受影响。
- 真机：跳转框 2233→223、术语目标 test→tes；正文 Backspace 仍 preventDefault 并执行合并。

### 设置面板效果已应用但 UI 不回显（已修复）

- 现象：主题/字号等效果生效，设置面板 active 按钮和字号数字仍是旧值。
- 根因：`settingsView` 创建时捕获了初始 `uiConfig` 对象；`setUiConfig` 之后用新对象替换，视图一直读旧对象。
- 修复：`settingsView` 改为通过 `getUiConfig()` 读取实时配置（保留 `uiConfig` 对象入参兼容测试）。
- 真机：纸白→石墨 active 同步，字号 16→17 的 `fontValue` 同步；测试后已恢复纸白/16。

### 跳转可越过文档总段数（已修复）

- 现象：文档 2,150 段，输入 2,233 可定位到虚拟行并提示成功。
- 根因：`performJumpToSegment` 在虚拟路径无上界校验，先 `enableVirtualRows(target)` 并扩大 `documentRowTotal`。
- 修复：目标大于已知 total 时，先用 `windowRows([0,1])` 探测真实 total；仍越界则 toast 并返回，不扩骨架。保留首次 listRows 只报 100 段时的合法越窗跳转。
- 真机：2,233 被拒并提示“文档只有 2,150 段…”；2,000 正常跳转。

### 守卫

- `tests/test_editor_dom_core.js`：isTextEntry。
- `tests/test_editor_actions.js`：表单焦点不触发 F9/数字/Backspace 编辑器动作。
- `tests/test_settings_view.js`：getter 配置在替换后仍回显。
- `tests/test_jump_dialog.js`：越界跳转探测真实 total 并拒绝。
- `docs/SMOKE.md` E225。

## 2026-12-07 任务切换/Tag 复制/undo 修复（B 类）

### 任务切换后刷新变慢（已修复 183a4eb）

- 现象：从短文档切到 2,150 段长文档后，工作区刷新出现明显停顿。
- 根因：虚拟占位没有 key，`segmentRowId` 仍用 `rowNo-1` 兜底，`refreshVisibleStatuses` 把 2,150 个虚拟行全部当 rowId 查询；perf log 记录 `rowStatuses rows=2150`，单次约 635ms。
- 修复：`SerapiRowCore.rowId` 对 `_virtual`/`_loading` 返回 null；状态同步现在只查询真实加载行（同一文档 2,150 骨架实测 ids 2,150→100，rowStatuses 约 117ms）。
- 说明：Engine 页面导航耗时仍受服务器影响；本次修复的是切换后的工作区状态刷新停顿。

### Ctrl+Shift+S 复制原文不携带 Tag（已修复 4a6ae02）

- 根因：`copySourceToTarget` 从 `srcLines` 生成纯文本 runs，丢弃了 Tag token。
- 修复：新增 `SerapiRuns.copySource`，按 source run 投影复制 Tag identity/label/newline；真机快捷键复测译文出现 4 个对应 Tag。

### 删除 Tag 后 Ctrl+Z 显示 rxt（已修复 4a6ae02）

- 现象：target 删除 Tag 后 undo，Tag pill 显示 `rxt` 而不是原标签。
- 根因：target canonical run 没有 `token` 包装时，`renderTagPill`/`tagDisplayLabel` 只读 `run.label`，忽略 `run.display`；undo 恢复的 run 正好是这种形状。
- 修复：显示回退使用 `tagDisplayValue`/`display`；真机 target 标签恢复为 `${a}` 等源标签，undo 后不再出现 `rxt`。canonical 纯函数测试补 `displayValue`。
- 注：当前修复在目标用户流程上验证；源文本本身只读，不涉及源行删除。

### 守卫

- `tests/test_row_core.js`：虚拟/加载行无 Engine rowId。
- `tests/test_run_lines.js`：source→target 复制保留 Tag label/token。
- `tests/test_tag_core.js`：canonical target display 回退。
- `docs/SMOKE.md` E226。
