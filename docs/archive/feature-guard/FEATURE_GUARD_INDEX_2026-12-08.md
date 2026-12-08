# 功能维持与守卫索引

> 用途：登记“必须一直能用”的功能，以及它被哪个离线守卫/真机步骤拦住。
> 每次新增功能、修 P0/P1 bug、改长文档/写回/焦点逻辑，都要在对应行补证据。
> P0 红线本身见 `docs/MUST_DO.md` 和 `docs/P0_GUARD_INDEX.md`。

## 2026-12-03 本地（首页 / 会话恢复 / 空态，未发版）

| 功能 | 必须保持的行为 | 离线守卫 | 真机/冒烟 |
|---|---|---|---|
| 首页启动 | 无文档不自动弹连接页；首页可用设置/更多/检查更新；连接页只由 CTA/账号打开 | workspace-contract（homeScreen/initHome/no initWelcome(true)） | E153 |
| 自动恢复 | 记住上次文档默认勾选；同 origin 才恢复；后台加载不抢前台；登录过期回首页；文档行到达进工作区 | workspace-contract（remember keys/engine-route/silent load） | E153 |
| 空态 A/B | 个人库真空 vs 搜索空；QA A 打开现有规则面板；命中区 loading/empty/error+retry；检索无结果三动作 | workspace-contract（文案/按钮） | E154 |
| QA B | 自定义规则 schema/builder 未实现，不得冒充已完成 | HANDOFF + BACKLOG | 后续 |

## 2026-12-03（2.1.7）

| 功能 | 必须保持的行为 | 离线守卫 | 真机/冒烟 |
|---|---|---|---|
| 术语高亮即时性 | 译文输入/compositionend 后只重算当前译文高亮；不重建源文/列表；35ms 合并，不等待 hits 重载 | workspace-contract（`targetOnly`/`termHighlightPendingFull`/`compositionend`） | E150 |
| QA 术语匹配 | 长源术语优先，短词被覆盖不重复报；英文按词边界；NFKC + 大小写归一；目标多译文任一存在即视为采用 | `tests/test_lint.js`（最长覆盖、区间外短词、词边界、全半角） | E151 |
| 详细版引导 | 默认 14 步、图标+功能名、每步一句；可切回现有 4 步；切换按分区对齐；不显示实现细节文案 | workspace-contract（`DETAILED_TOUR_STEPS`/`TOUR_MODE_KEY`/`tourSwitch`/`tourFeatures`/无 350ms） | E152 |

## 2.1.6 协作刷新与空状态（待真机）

| 功能 | 必须保持的行为 | 离线守卫 | 真机/冒烟 |
|---|---|---|---|
| 远端行内容刷新 | WebTrans/另一客户端改段后，已加载行按 rowId 更新正文/状态；不整表重渲、不激活 Engine 行 | `tests/test_row_refresh.js`；workspace-contract（row-content-updated / applyRemoteSegment） | E148 |
| 块新鲜度 | 已加载块 4s TTL；远端事件命中块标 stale；进入视口拉新；dirty 行不被覆盖 | workspace-contract（`VIRTUAL_BLOCK_TTL_MS` / dirty merge guard） | E148 |
| 远端确认 TM | 远端确认失效 hits cache；当前确认行立即重查；其他行懒刷新，不刷全文 | workspace-contract（`scheduleRemoteHitsInvalidation`） | E148 |
| 欢迎页连接状态 | 无连接显示“memoQ 未连接”；不显示假段号、假计数、演示行 | workspace-contract（`connState` / 静态计数器 / demo key） | E149 |

## 2026-12-04（2.2.1 后，第十四批）

| 功能 | 必须保持的行为 | 离线守卫 | 真机/冒烟 |
|---|---|---|---|
| Tag 展示 | 原文/译文统一 token；未映射完整胶囊；映射后样式生效、Tag 收成可 hover 的细标记；`\n` 作为换行 Tag | `electron/tests/workspace-contract.js`（F3-B/mapped/newline 断言） | E164 / E166 |
| TM 片段插入 | Tag 原子、选区优先、原文校验、跨行拆行、整句/片段同路径 | `electron/tests/workspace-contract.js`（token 选区/插入断言） | E164 |
| 个人词库导入 | 只读 JSON；XLSX/ZIP/CSV 有可操作格式提示；不显示解析器原文 | `electron/tests/workspace-contract.js` + SMOKE E165 | E165 |
| QA 分工 | 面板写明“当前句段”；提供返回 memoQ 批量 QA 的入口；不假装批量 | `electron/tests/workspace-contract.js` + SMOKE E167 | E167 |
| Tag 写回失败 | 缺 Tag attrs 时写回前拦截并保留草稿；写回/确认失败分阶段说明 | `electron/tests/workspace-contract.js`（预检/文案单测） | E168 |
| Engine QA 返回 | 隐藏 QA/Engine 路由后恢复同一文档；语词检索不得落到 QA 页 | workspace-contract（`restoreEngineDocument` / `concordanceReq` 等待） | E170 |
| 方向键视觉行 | `codeRows` 只按规范化 run 行数生成行；幽灵行不得进入方向键路径 | workspace-contract（codeRows 行数回归） | E171 |
| 切换文档跳转 | 初始 100 行窗口不得拒绝真实目标；Engine 显式跳转窗口可按目标探测 | `tests/test_new_editor_rows_api.js` + workspace-contract | E172 |
| TM 插入方式 | 默认光标处插入；可选覆盖整段；TB 始终光标/选区插入；片段插入始终按选区 | `tests/test_hit_order_config.py` + sidecar/workspace contract | E173/E184 |
| 语词检索 | Ctrl+K 普通检索；精确模式已移除，旧 Ctrl+Shift+K 入口删除 | concordance 新/旧测试 + workspace-contract | E188 |
| 英文字体边界 | 英文字体只作用于拉丁文字；中文/日文引号跟随语言字体；不改 token/写回 | workspace-contract（script splitter + `.font-latin`） | E175 |
| 段内引号配对 | 段内配对、边界空心 amber、段内错误实心 amber；QA 按需“找另一头” | workspace-contract（pairing/QA 断言） | E176 |
| 同文档 TM 跳转 | 同文档命中显示跳转；按文本匹配来源段；左栏保留原段/跳转段并可恢复 | hits/sidecar/workspace contracts | E177 |
| 方向键跳过 source-only | 方向键只停在可编辑 target 行；无 target 才切段 | workspace-contract | E178 |
| 术语详情 401 | 命中 detail 优先；新版详情走 REST；旧接口只给旧版 | hits/sidecar/terms 测试 | E179 |
| 方向键横向位置 | 跨行/跨段保留 caret x；目标视觉行映射 offset | workspace-contract；SMOKE | E180 |
| 高亮调度 | 单一 rAF；range diff；overlay 节点复用；ambient 不二次扫标点 | workspace-contract；dev 冒烟 | E181/E200 |
| 分栏同步 | 拖动分界线同帧重测 target overlay/行号 | workspace-contract | E199 |
| F9 分行/去重 | 行尾 caret-helper BR 不计 newline；已有同形 Tag 不重复插 | workspace-contract | E202 |
| 空译文退格 | 首行行首不交给浏览器删行；target editor 字体 fallback | workspace-contract | E203 |
| F9 写回 Tag | hydrated F9 token 按 name/display 复用 source symbol | `test_newline_write_attrs.js`；workspace-contract | E204 |
| 已坏 Tag 修复 | 目标 display/attrs 缺失时按源 Tag name+顺序补回显示 | workspace-contract；dev 第4段 | E205 |
| Tag canonical QA | canonicalTagToken/canonicalKey；lint 优先 canonicalKey | `tests/test_lint.js`；workspace-contract | E206 |
| 选区 Tag/删除光标 | 选中 pill 显式高亮；删除后 caret 留在起点 | workspace-contract；dev 选区 | E207 |
| Tag DOM/写回验真 | data-tag-id registry；targetSymbols canonical key 对照 | workspace-contract；test_new_editor_actions | E208 |
| Tag/async 核心 | tag-core 纯模块；QA generation gate；bridge tag_identity/group manifest | `test_tag_core.js`、`test_async_core.js`、`test_tag_identity.js`、`test_bridge_graph.py` | E209 |
| Row/editor/persistence 核心 | row-core/editor-dom/persistence/cache 纯模块；草稿 schema v2；hits gate | `test_row_core.js`、`test_persistence_core.js`、`test_cache_core.js`、`test_editor_dom_core.js`、workspace-contract | E210 |
| Error/请求协调 | error 核心；detail/context/hits generation gate；bridge requires 顺序 | `test_error_core.js`、`test_bridge_graph.py`、workspace-contract | E211 |
| Store/请求协调 | UI/segments store slice；状态写入可订阅 | `test_store_core.js`、`test_async_core.js` | E212 |
| 旧编辑器退役 | 只识别新版 WebTrans；旧 bridge 模块/测试/fixture 删除 | `test_capabilities.js`、`test_bridge_graph.py`、新版 contracts | E213 |
| Hits store/CI 契约 | hits loading/error/epoch store-backed；CI 检查合并到 release test | `test_filter_runtime.js`、`test_release_workflow.py` | E214 |
| Tag rules schema/归档 | Tag 规则 `{v:2,rules}`；历史 Release 移入 archive/releases | `test_persistence_core.js`、`test_release_ready.py` | E215 |
| Sidecar config schema | UI config `schema:2`，旧配置读入升级 | `test_hit_order_config.py` | E216 |
| Store selector/去重 | hits/qa/filter 只读 selector；release 检查去重 | `test_filter_runtime.js`、`test_release_workflow.py` | E217 |
| 锁定/Tag 剪贴板/IME | 锁定行只读、Tag copy/paste、composition 延后归一化 | `test_filter_runtime.js`、workspace-contract | E218 |
| 架构治理 | ARCHITECTURE/ADR/CONTEXT_STATE/A-B-C/check-arch/CODEOWNERS | `test_governance.py`、`scripts/check_arch.py` | E219 |
| 剪贴板/工作区图 | clipboard-core；source/target pill 可选；workspace module-graph | `test_workspace_graph.py`、workspace-contract | E220 |
| Bridge graph | 全量 bridge requires + hits 顺序 | `test_bridge_graph.py`、packaging | E221 |
| Hits core | hit identity/排序/Tag 统计纯模块 | `test_hits_core.js`、workspace graph | E222 |
| Hits view | hit 行渲染/增量协调 | `test_hits_view.js`、workspace graph | E225 |
| Filter view | 摘要/条件编辑器/chips | `test_filter_view.js`、workspace graph | E226 |
| QA view | QA 列表/空状态/quote-find | `test_qa_view.js`、workspace graph | E227 |
| Bridge registry | define/require/start + real deps | `test_bridge_registry.js`、`test_bridge_bundle.js`、host-contract | E228 |
| QA focus | QA 行高亮/跳转 | `test_qa_focus.js`、workspace graph | E229 |
| Term editor | 术语新增/编辑/快速添加/事件 | `test_term_editor.js`、workspace graph | E230 |
| Term highlight | TB 术语 CSS Highlight 范围/增量 | `test_term_highlight.js`、workspace graph | E231 |
| Similar view | 相似句候选/卡片/详情渲染 | `test_similar_view.js`、workspace graph | E232 |
| Settings view | 设置配置回显 | `test_settings_view.js`、workspace graph | E233 |
| Confirm dialog | 确认弹窗 pending resolver | `test_confirm_dialog.js`、workspace graph | E234 |
| Editor insert | 纯文本/HTML Tag/token fragment 插入/锁定拒绝 | `test_editor_insert.js`、workspace graph | E235/E236/E237 |
| F9 insert | 缺失 Tag/newline 跳过/caret | `test_f9_insert.js`、workspace graph | E238 |
| Hit insert | TM/TB 命中插入分支 | `test_hit_insert.js`、workspace graph | E239 |
| Line break | target 换行/行结构 | `test_editor_insert.js`、workspace graph | E240 |
| Editor input | IME/locked/投影/失效 | `test_editor_input.js`、workspace graph | E244 |
| Bridge registry exports | comments/tag_identity require API | `test_bridge_bundle.js`、test_comments、test_tag_identity | E241/E242 |
| Modularization handoff | 当前状态/剩余步骤/恢复命令 | `test_governance.py`、check_arch | E243 |
| Bridge bundle ADR | 三阶段 bundle/ESM 方案 | `test_governance.py`、check_arch | E224 |
| F9 光标 | 插入 Tag 后 caret 必须在新 Tag 后 | workspace-contract；fixture 冒烟 | E182 |
| 更新限流/下载边界 | Atom 优先、API 回退、ETag/304 缓存、镜像只下载、无断点续传 | `electron/tests/workspace-contract.js` + UPDATE_POLICY | E163 |

## 2026-12-03（2.1.9 后本地，第十三批）

| 功能 | 必须保持的行为 | 离线守卫 | 真机/冒烟 |
|---|---|---|---|
| 更新资产校验 | Release body 的 `installer:` 行必须保留；Atom 缺 digest 时用 API assets | workspace-contract + 发布后检查 | E163 |
| 更新弹窗 | 有 digest 才显示直接下载安装，否则回退 Release 页 | workspace-contract | E163 |

## 2026-12-03（2.1.9 后本地，第十二批）

| 功能 | 必须保持的行为 | 离线守卫 | 真机/冒烟 |
|---|---|---|---|
| 段列表 hover | hover 即时跟随，不因虚拟窗口重绘重播过渡 | workspace-contract | E162 |
| 段列表选中滚动 | `nearest` 不清空可视位置；只有行出视口才最小滚动 | workspace-contract + E162 | E162 |

## 2026-12-03（2.1.9 后本地，第十一批）

| 功能 | 必须保持的行为 | 离线守卫 | 真机/冒烟 |
|---|---|---|---|
| 术语方向 | 原文只用 `hit.src`，译文只用 `hit.tgt`；同形日文汉字不误高亮 | workspace-contract + E161 | E161 |
| 高亮增量 | 输入只更新当前 root；稳定 Highlight 对象；无变化不 set | workspace-contract | E161 |
| 弹窗羽化 | settings/confirm/update 无实时 blur，静态径向羽化 | workspace-contract | E161 |
| Setup-only | 仅 NSIS Setup；无词典资源/词典页；用户词典在 `~/.serapi/dictionaries` | packaging/release tests | E161 |

## 2026-12-03（2.1.7 本地，第十批）

| 功能 | 必须保持的行为 | 离线守卫 | 真机/冒烟 |
|---|---|---|---|
| 浮窗性能 A/B | 任务弹窗/Ctrl+K 不再有全窗口/卡片实时 blur；保留渐变+不透明面板 | workspace-contract | E160 |

## 2026-12-03（2.1.7 本地，第九批）

| 功能 | 必须保持的行为 | 离线守卫 | 真机/冒烟 |
|---|---|---|---|
| 强制退出 | 隐藏原生页、打开任务弹窗、清 localStorage + dirty 标记 | workspace-contract | E159 |
| 原生页换文档 | docChanged 优先于旧 dirty 守卫，自动刷新新工作区 | workspace-contract | E159 |
| 性能排查 | 去掉 ambient 的立即术语扫描；共享 35ms 调度；双层 blur/焦点恢复/3s 轮询列为待评估 | workspace-contract | E159 观察 |

## 2026-12-03（2.1.7 本地，第八批）

| 功能 | 必须保持的行为 | 离线守卫 | 真机/冒烟 |
|---|---|---|---|
| 任务字体 | 项目计数/百分比/元数据/角色条全部 `--font-ui` + `--ui-font-task-*` | workspace-contract | E158 |
| 职责进度 | TR/R1/R2 三条长条，宽度=API 百分比，100% 变绿 | workspace-contract | E158 |

## 2026-12-03（2.1.7 本地，第七批）

| 功能 | 必须保持的行为 | 离线守卫 | 真机/冒烟 |
|---|---|---|---|
| 段列表术语 | 段列表不高亮术语，只高亮编辑器 | workspace-contract | E157 |
| 方向键手感 | 换行/focus 不闪、不丢光标、不因同一切换重绘 | workspace-contract | E157 |
| 筛选选段 | 过滤态立即更新当前行；滚动只作用于段列表 | workspace-contract | E157 |
| 无权文档 | 超时/失败清空旧工作区，显示不可用提示，可重新选任务 | workspace-contract | E157 |

## 2026-12-03（2.1.7 本地，第六批）

| 功能 | 必须保持的行为 | 离线守卫 | 真机/冒烟 |
|---|---|---|---|
| 全屏浮窗可读性 | overlay card 有 `--panel` 羽化底，低透明度也能读 | workspace-contract | E154 |
| 任务项目分组 | 按 projectGuid 折叠；TR/R1/R2 进度；状态中文 | workspace-contract | E154 |
| 原文颜色 | 原文 `--body`，译文 `--ink`，不再 muted | workspace-contract | E154 |
| 拒绝跳转 | 成功后只跳相邻可见段；失败不跳 | workspace-contract | E154 |
| 筛选字体 | `.filter` 字号/字重 token 化 | workspace-contract | E154 |
| 任务进度 | `*Confirmed` 按 API 百分比直接展示；项目进度按词数加权；可全部收起；默认展开上次项目（仅存哈希） | workspace-contract | E155 |
| 任务字体 | 标题/项目/任务/角色/元数据全部走 `--ui-font-task-*`，无固定 px 简写 | workspace-contract | E156 |

## 2026-12-03（2.1.7 本地，第五批）

| 功能 | 必须保持的行为 | 离线守卫 | 真机/冒烟 |
|---|---|---|---|
| 状态分类 | 全部/未开始/编辑/确认/R1/R2/拒绝；原生 notStarted/edited | `test_full_document_ops.py`、workspace-contract | E153 |
| 在线任务弹窗 | 同源 CSRF POST；bridge 脱敏；内存展示；关闭清空；不上传/不持久化 | `docs/TASK_LIST_API.md`、workspace-contract | E153 |

## 2026-12-03（2.1.7 本地，第四批）

| 功能 | 必须保持的行为 | 离线守卫 | 真机/冒烟 |
|---|---|---|---|
| 命中双击/快捷键 | 双击、菜单、Ctrl+数字都解析到同一条全局 hits 索引 | workspace-contract（`hits[Number(index)]`/`hits.indexOf`） | E152 |
| 全屏浮窗 | overlay/card/tour 无入场动画，打开即时 | workspace-contract（animation none） | E152 |
| 在线任务入口 | 切换文档打开 `/webpm/webtrans/online-tasks`，不是 projects/active | workspace-contract（online-tasks path） | E152 |
| 任务列表 API | Phase 2 使用 POST ongoing + CSRF；文档 URL 由 projectGuid/documentGuid 构造 | `docs/TASK_LIST_API.md` + 真机 | E152 |

## 2026-12-03（2.1.7 本地，第三批）

| 功能 | 必须保持的行为 | 离线守卫 | 真机/冒烟 |
|---|---|---|---|
| 设置标签记忆 | 最后一次标签写入 localStorage；下次无目标打开恢复；指定设置跳转优先 | workspace-contract（`SETTINGS_SECTION_KEY`/`lastSettingsSection`） | E151 |

## 2026-12-03（2.1.7 本地，第二批）

| 功能 | 必须保持的行为 | 离线守卫 | 真机/冒烟 |
|---|---|---|---|
| 详情历史 | 主行不重复创建者/时间；更新/创建行同字号；TM/TB 一致 | workspace-contract（`detailHistoryHtml`/sidecar creator） | E148 |
| 文档切换 | 顶部按钮替换当前 Engine tab；未保存弹窗三选一；记住选择；不新增 tab | workspace-contract（`switchDocBtn`/`SWITCH_DOC_CHOICE_KEY`） | E150 |
| Ctrl+K 字体 | 文件名/元数据走 UI font token，字号与行高可读 | workspace-contract（`.cd-file` 11px/UI） | E149 |
| 字体选择 | Light 中文字体、全局 Latin 字体；Latin 只插字体栈首 | workspace-contract（`latinFont`/`LATIN_FONT_CHOICES`） | E149 |

## 2026-12-03（2.1.7 本地）

| 功能 | 必须保持的行为 | 离线守卫 | 真机/冒烟 |
|---|---|---|---|
| 重复术语提示 | 已存在时显示“术语已存在”，不能显示泛化失败/成功 | `tests/test_term_duplicate.js`、workspace-contract | E146 |
| TB 刷新 | 详情展示 modifiedBy/time；选择/编辑强制刷新当前行 hits | `tests/test_sidecar_hit_tokens.py`、workspace-contract | E146 |
| 方向键滚动 | 跨行/聚焦后当前行仍在 `#codePane` 可视区 | workspace-contract（`revealCodeRow`） | E146 |
| 检查更新版本 | 设置检查更新右侧显示 `v<APP_VERSION>` | workspace-contract（`settingsVersion`） | E146 |
| 编辑后的 TM 命中 | 输入 700ms 后刷新当前行命中并保留旧列表直到新结果 | workspace-contract（`scheduleHitsRefresh(seg, "edit"`） | E146 |
| 术语高亮 | 每次编辑器/列表重建 DOM 后重新应用 source+target ranges；底色 .23/.27，选区 .28 仍分离 | workspace-contract（render 后 schedule + 色值） | E147 |

## 本地未发布（工具栏/字体）

| 功能 | 必须保持的行为 | 离线守卫 | 真机/冒烟 |
|---|---|---|---|
| 编辑器动作组 | 头部图标：确认/保存/复制原文/术语库书本+/快捷术语/F9 插 Tag；悬停 350ms 显示快捷键；无 Tag 不误插 | workspace-contract（`editorActions`/`next-tag`/tooltip） | E140 |
| F9 插入正则标签 | 仅有行快照时也可插入缺失标签；使用当前译文，跳过真实换行，同名标签保存时保留各自属性 | `test_rows_store.js`、`test_workspace_lines.py`、`workspace-contract` | F9-REGEX |
| QA Tag 计数/文案 | 原文/译文同一正则 Tag 不误报多出；对象值显示为可读值，不出现 `[object Object]` | `tests/test_lint.js`（3g） | F9-REGEX |
| 界面字号 | 标准/舒适仅影响 UI 壳层/左栏/右栏/设置，不改变译文正文字号；固定行高不裁切 | workspace-contract（`ui_font_size`/`ui-font-comfortable`） | E141 |
| 快捷术语库记忆 | 按项目 key 严格隔离；旧全局值只迁移一次，不能跨项目复用 | workspace-contract（`QUICK_TERM_MAP_KEY`/无全局 set） | E138 |
| 首段段信息 | 首屏 `readSegment` 不可用时也必须请求 preview-context，不能依赖切段 | workspace-contract（detail 不可用分支 + 缓存重试） | E134 |
| TM 详情完整内容 | 原文/译文正常换行、不省略；详情限高；展开/收起状态持久化 | workspace-contract（`detailBodyHtml`/wrap/`HIT_DETAIL_EXPANDED_KEY`） | E142 |
| 双窗格选区 | 先选原文再选译文后，点工具条不丢任一选区 | workspace-contract（`#editorActions` 保留选区） | E143 |
| 筛选/跳转/动作组 | 全文筛选常开、无多余筛选按钮；跳转无箭头；动作组无白框并浮在编辑器羽化层上 | workspace-contract（`filterBtn` 不存在、`editor-actions` 透明） | E144 |
| 界面小字 | 限制/字数统计/跳转快捷键等随界面字号档位放大，保留 muted 对比 | workspace-contract（comfortable 覆盖） | E144 |
| TM/TB 列表与详情 | 列表两行式，不再显示换行计数；TB 库名/真实 Tag 行内；详情固定约 44%、正文 13px、展开状态持久化 | workspace-contract（`hit-line`/44%/`HIT_DETAIL_EXPANDED_KEY`） | E145 |

## 本地未发布（QA/布局/高亮）

| 功能 | 必须保持的行为 | 离线守卫 | 真机/冒烟 |
|---|---|---|---|
| 方向键跨行 | ↑ 到上一行最后视觉行，↓ 到下一行第一视觉行；跨段同样 | workspace-contract（`const offset = delta < 0` / `_focusAtLastLine`） | E130 |
| QA 切段刷新 | 切段后 320ms 重算，缓存 detail 也重算；术语规则使用当前 TB 命中 | workspace-contract（`scheduleLiveQaLint` / `qaTermsFromHits`） | E130 |
| QA 定位 | 数字/术语带 line/side/match；缺失数字高亮原文，多余数字高亮译文；无 match 仍有行高亮 | `tests/test_lint.js`、workspace-contract（side/focus） | E130 |
| 段信息/语境布局 | 段信息固定顶部；语境在右栏下方，只显示同角色上一句/上上句；无说话人隐藏 | workspace-contract（info/context 顺序、previous） | E131 |
| 词典开关 | 默认关闭；设置可开启；关闭不占右栏且不自动查询 | workspace-contract（show_dict_card） | E131 |
| 标点/术语/选区 | 术语底色、全角标点下划线、半角暖色底、选区蓝色叠加 | workspace-contract（term/punct CSS） | E132 |
| 文字对比度 | 默认三级灰阶达到可读阈值；dark/strong/high 不反相 | workspace-contract（text-tone/dark） | E131 |
| 玻璃可读性 | 外层玻璃跟随 panel-alpha/editor-alpha；右栏、段信息、左栏、编辑器内容区按背景 luma 加羽化阅读层；筛选行在阅读层之上；编辑器圆角裁剪；暗背景/暗主题不反相 | workspace-contract（`scheduleBackgroundLumaSample`/`rail-reading-layer`/scrim vars） | E133 |
| 首段段信息 | 首次 preview-context 丢失/早到后必须有缓存重试，不能要求切段才显示 | workspace-contract（`_previewRetry` / 700ms retry） | E134 |
| 玻璃性能 | 常驻大面板/阅读层无 backdrop-filter；背景只预模糊一次；低透明度有守卫 | workspace-contract（`glass-low-alpha`） | E135 |
| TM/TB 详情 | 长详情可滚动并展开，底部有玻璃留白 | workspace-contract（`hitDetailExpanded`/`.hit-detail.expanded`） | E136 |

## 2.1.2 新增/变更（强制重发）

| 功能 | 必须保持的行为 | 离线守卫 | 真机/冒烟 |
|---|---|---|---|
| 单行译文方向键 | target 被 grid 拉高时仍按实际文本视觉行判断，末行切相邻段 | workspace-contract（`content.getClientRects`/`lineTops`） | E126 |
| 更新限流与缓存 | Atom feed 优先；缓存仅 feed/API 失败兜底，不延迟新版本；API 403 记录 reset | workspace-contract（`fetchLatestRelease`/`cacheFresh && !force`/`retryAt`） | E125 |
| 首开骨架 | 首次 100 行快照不能把 virtualTotal 锁死；真实 total 到达后扩展 | workspace-contract（`max(virtualTotal, documentRowTotal)`） | E127 |
| 段信息表格元数据 | `cellheader` 显示“表格位置”；跨 preview 文件合并 extras | `tests/test_preview_context.js`（cellheader/merge） | E128 |
| 术语例句 | 新版 REST 创建/编辑术语保存 sourceExample/targetExample | workspace-contract（`[Terms][0][Example]`） | E129 |
| 新手引导 | Esc 可关闭；设置重看前先回工作区；看过不因更新重置 | workspace-contract（Escape/`settings.hidden`） | E120 |

## 2.1.1 新增/变更（本地）

| 功能 | 必须保持的行为 | 离线守卫 | 真机/冒烟 |
|---|---|---|---|
| 筛选关闭定位 | 清除筛选后左栏回到编辑器当前行，不恢复过滤前像素偏移 | `tests/test_filter_runtime.js`（当前行 active/滚动） | E124 |

| 功能 | 必须保持的行为 | 离线守卫 | 真机/冒烟 |
|---|---|---|---|
| 术语编辑库名 | 编辑浮窗显示真实 TB 名称，不显示作者/时间 | workspace-contract（`termBaseDisplayName(fallback)`） | E123 |
| 术语后刷新 | 添加/编辑术语后即使工作区快照替换，当前 TM/TB 仍重读 | workspace-contract（`afterTermMutation.timer`） | E123 |
| TB 字体 | TBTM 栏库名跟随 UI 字体 token | workspace-contract（`font-ui`） | E123 |
| 跳转定位 | 跳转只走 `jumpSelectTarget`，虚拟行先加载再选择/居中 | workspace-contract（`jumpSelectTarget`） | E123 |

## 2.0.9 新增/变更（本地）

| 功能 | 必须保持的行为 | 离线守卫 | 真机/冒烟 |
|---|---|---|---|
| 左栏固定行高 | 段列表不渲染原文 `<br>`，多行拼空格；每行固定 64px，滚轮距离可预测 | workspace-contract（`singleLine`/`height: 64px`） | E122 |
| 左栏滚动/回到选区 | 程序滚动不污染用户滚动租约；选中行离屏时显示“回到当前段” | workspace-contract（`segProgrammaticScrollUntil`/`updateSegReturn`） | E122 |

| 功能 | 必须保持的行为 | 离线守卫 | 真机/冒烟 |
|---|---|---|---|
| 术语库名称 | TB 命中列表/详情显示条目所属术语库；sidecar 规范化输出 `tbName` | workspace-contract（`hit-tb`/`detail-tb`）+ `test_sidecar_hit_tokens.py` | E119 |
| Ctrl+Q 首次/失效库 | 无记忆或库失效时必须提示选择，不得静默写主库；记忆库按 `tbGuid` 走显式路径 | workspace-contract（首次 Ctrl+Q/term-pick-tb） | E119（新版 API 待真机） |
| 单行译文方向键 | 译文只有一视觉行时，末行 ↑/↓ 应切相邻段而不是吞键 | workspace-contract（`adjacentVisibleSegment`） | E119 |
| 空格标记 | 空格蓝点垂直居中，尺寸足够小，不压字 | workspace-contract（`rect.height * 0.52`） | E119 |
| 一键更新 | 每次启动自动检查；Atom feed 优先 + 15 分钟缓存；有新版本直接弹窗并显示更新摘要；API 403 显示 reset 时间；下载后校验 SHA256，静默安装；直连失败才走镜像 | workspace-contract（`maybeAutoUpdateCheck`/`updateNotes`/`releaseSummary`/`fetchLatestRelease`/`UPDATE_CACHE_PATH`/`retryAt`） | E119/E121/E125 |
| Windows 正式发布 | tag 只构建 Windows；`release-evidence.json` 决定 prerelease/latest，P0 未真机不得 latest；不再等待 macOS；release notes 含更新摘要 | `tests/test_release_channel.py`、`tests/test_release_workflow.py` + `docs/RELEASE_WINDOWS_PRERELEASE.md` | E121 |
| 术语库名称与刷新 | TB 显示真实库名，未知时隐藏而不是显示“术语库”；新增/修改/快捷添加后清缓存并刷新当前 TM/TB | workspace-contract（`hit-tb`、`term-quick-result`→`afterTermMutation`） | E119/E120 |
| Ctrl+K 详情 | 显示编辑者、编辑时间、项目、TM 来源文件名；不显示匹配率 | workspace-contract（`cd-meta-grid`/`cd-file`） | E120 |
| 自动进入工作区 | 打开/切换 memoQ 文档后自动回到工作区并刷新；网址页给出地址来源和自动载入提示 | workspace-contract + main（`engine-document-opened`/`autoReturnArmed`） | E120 |
| 首次新手引导 | 首开高亮段列表/编辑区/右栏/更多；点击下一步；设置可重看；看过只记录一次，不因更新重置 | workspace-contract（`tourLayer`/`TOUR_KEY`/`replayTour`） | E120 |

## 2.0.8 新增/变更

| 功能 | 必须保持的行为 | 离线守卫 | 真机/冒烟 |
|---|---|---|---|
| 语种字体与 UI 字体 | 字体按语言共享，不按原文/译文角色各存一份；日语在原文或译文都用同一个日语字体；UI/原文/译文选择器使用项目样式，支持自定义字体 | workspace-contract（`byLang`、`fontLanguageTitle`、`uiFontCustom`/`sourceFontCustom`/`targetFontCustom`） | E118 |
| 字体不写死 | UI 里不得再引用未定义的 `--sans`/`--serif`/`--mono`；正文/UI 字体分别走 token | workspace-contract + 全量离线 | E118 |
| 标点/术语/选区层级 | 术语极淡底 + 点线；全角标点上实线；半角标点浅琥珀底；术语内标点被抑制；选区冷蓝覆盖最高 | workspace-contract（`rangeOverlapsTerm`、`overline solid`、半角底色） | E118 |
| 标点转换提示开关 | 关闭后悬停标点不再弹出转换框，状态持久化 | workspace-contract（`punctTipToggle`/`punctTipEnabled`） | E118 |
| 换行内视觉行方向键 | 光标在段内第一视觉行按 ↓ 先进入第二视觉行，到末行才走下一行；↑ 同理 | workspace-contract（`caretVisualLineInfo`/`visual.line`） | E118 |
| 长文档选中/跳转行可见 | 显式选中或跳转后延迟校正选中行到可视范围；用户滚轮/滚动条优先，不被拉回 | workspace-contract（`ensureSegmentVisible`/`revealSegmentInList`/`segListUserScrollAt`） | E118 |
| 空格标记不压字 | 半角/全角空格标记落在文字基线下方，不覆盖字母、数字或 CJK 字形 | workspace-contract（`rect.height - 3`） | E118 |
| 跳转不冻结左栏 | 相似句抽屉关闭时不构建全语料候选；打开时才 `renderSimilar` | workspace-contract（`drawer.hidden` 守卫） | E118 |

## 2.0.7 新增/变更

| 功能 | 必须保持的行为 | 离线守卫 | 真机/冒烟 |
|---|---|---|---|
| 高亮分层 | 术语点状下划线、标点弱化、超限不整行铺底、QA 波浪线；QA 聚焦压掉环境高亮 | workspace-contract（`qa-focus-mode`/`underline dotted`/`over-limit background transparent`） | E117 |
| 选区 bar 移除 | 删除编辑器上方选区 bar，不改变正文高度；保留选区高亮与 Ctrl+E/Ctrl+Q 双选区记忆 | workspace-contract（无 `paneSelectionBar`，保留 `paneSelectionMemory`/highlights） | E117 |
| 正文优先 + 环境延后 | 切段先渲染正文/聚焦；标点、术语、右栏 TM/TB、QA、段信息走 `scheduleAmbientWork`，切段取消旧任务 | workspace-contract（`scheduleAmbientWork`/`requestIdleCallback`） | E117 |
| 段信息 preview 回填 | 虚拟行替换后从 `previewRows[段号]` 读取；缓存详情再次选中也刷新 preview；不显示原文/翻译 | workspace-contract（`previewRows[Number(seg.no)]`）；`test_preview_context.js` | E117 |

## 2.0.6 新增/变更

| 功能 | 必须保持的行为 | 离线守卫 | 真机/冒烟 |
|---|---|---|---|
| 双选区与 Ctrl+Q | 原文/译文共用同一高亮色；选区条 `2/2`；Ctrl+Q 复用 Ctrl+E 记忆；点击其他位置/切段/术语添加后自动清除，无显式取消按钮 | `electron/tests/workspace-contract.js`（选区条、memory 回退、清除逻辑） | SMOKE E108 |
| 相似句浮窗 | 右下角可拖动/缩放，打开不抢焦点；位置/尺寸持久化；折叠/复位；宽屏双栏；Esc 仅在浮窗内焦点时关闭 | workspace-contract（drag/resize/persist/no list.focus） | SMOKE E109 |
| TM/TB 动作后刷新 | 切行缓存后强制后台重读；写回/确认/拒绝失效当前行；术语 mutation bump revision 并刷新当前行；旧结果保留、按 rowId 去重、旧行不覆盖当前行 | workspace-contract（refresh helpers/force/epoch/调用点）+ 运行时触发探针 | SMOKE E110 |
| 长文档列表视口锚点 | 状态/块/过滤重渲染不得把跳转后的列表拉回顶部；保留顶部段号与偏移 | workspace-contract（`previousTop`/anchorOffset） | SMOKE E111（待真机复测） |
| 确认状态映射与切行保护 | `translated`/`translatedConfirmed` 归入确认；批量确认轮询认可；写回/拒绝异步返回不得覆盖已切换的编辑器 | `tests/test_row_status.js`；workspace-contract；SMOKE E111 | E111（真机二次确认收敛） |
| 确认 watchdog / row cache | 确认后服务端被 autosave 改回 edited 时，短周期复核并用同一 rowId 重确认；`refreshRowCacheByRow` 用 1 基 rowNo；`rowStatuses` 标量 rowId 必须归一为单元素数组 | `tests/test_row_status.js`（标量 `"2099"` 不拆字符）；workspace-contract；只读 `__statusProbe` | E111（深层段 2100 trace） |
| 慢网确认 pending | batch confirm 在 partiallyEdited 停留时轮询约16s；超时返回 pending，不显示未生效；watchdog 在 pending 窗口不重复确认 | `bridge/row_ops.js`；workspace-contract（pending/tries<30） | E201（待真机） |
| 项目术语库记忆 | Ctrl+E/Ctrl+Q 按项目保存默认术语库；旧全局键迁移回退；项目 key 脱敏 | workspace-contract（`QUICK_TERM_MAP_KEY`/`quickTermProjectKey`） | E112（待双项目真机） |
| 首次可编辑性能 | segmentInfo/QA 不挡编辑器；列表重绘延后；`detailFirstEditable` 可观测 | workspace-contract（`detailFirstEditable`/顺序）；`SERAPI_PERF` | E113（初步 172ms） |
| Ctrl+Enter 自动前进 | 写回/确认成功后立即切段，不再固定 1100ms；下一段自动聚焦；详情预取 | workspace-contract（`已提交第`/`auto-advance`/无 `1100`）；SMOKE E116 | E116（dev 285ms） |
| 原始状态归一化 | `partiallyEdited`/`proofread`/`translated` 等映射到内部状态，显示、排序、pending、watchdog 共用 | workspace-contract（`normalizeStatus`/`statusLabel`）；`tests/test_row_status.js` | E114 |
| 段信息精简 | 移除角色/上下文/注释/锁定；预览表格排除原文/翻译，保留 ID 及其他信息；紧凑信息区 | workspace-contract + host-contract + `tests/test_preview_context.js` | E114 |
| 长文档虚拟骨架 | 首次快照只带 100 行、后续 total 晚到时，signature 前补 `enableVirtualRows`；较小快照不得覆盖已建骨架，统一 `ensureVirtualScaffold` | workspace-contract（`enableVirtualRows`/`ensureVirtualScaffold`）；`test_filter_runtime`；SMOKE E115 | E115 |
| QA 数字/跳转 | 数字 warning 带 match；输入后重跑 QA；点击问题定位行并高亮原文/译文 | `tests/test_lint.js`；workspace-contract（`qa-source-focus`/`scheduleLiveQaLint`） | E114 |

## 2.0.5 新增/变更

| 功能 | 必须保持的行为 | 离线守卫 | 真机/冒烟 |
|---|---|---|---|
| 状态分类过滤 | 段列表恰好五个分类：`全部 / 确认 / R1 / R2 / 拒绝`；旧“关注/审校/完成”不出现 | `tests/test_status_filter.js`；`tests/test_new_editor_filter.js`；`tests/test_filter_runtime.js`；`electron/tests/workspace-contract.js`；`tests/test_full_document_ops.py` | SMOKE E104（待真机验证） |
| 状态分类原生过滤 | 点击分类只发 `POST /filter` `filterSet.status`（`trConfirmed/r1Confirmed/r2Confirmed/rejected`），结果从只读 `filterState` 的 `rowNos`（0 基 rowId +1）取，不做整篇 `rowStatuses` 扫描 | `tests/test_new_editor_filter.js`；`tests/test_filter_runtime.js`（`filterReq`/`filterState` 调用与计数）；`tests/fixtures/api/filter_status.json`；workspace-contract | SMOKE E104 2,150 段真机通过（TR 2,105 / R1 0 / R2 24 / 拒绝 0）；10k 未验 |
| 原生状态命中完整性 | 完整命中集合只能由原生结果维护；批量 metaOnly/listRows 刷新不得逐行剪掉，只有本机明确确认/拒绝可改 | `tests/test_filter_runtime.js`（非 authoritative 刷新不改变命中）；workspace-contract（`noteFilterStatusChange(..., authoritative)`） | SMOKE E104 2,150 段（修复前 TR 2,105→123） |
| 段信息折叠/长内容 | 段信息标题和编辑器 info 图标同步折叠；长内容内部滚动；TM/TB 最低 180px；长值两行省略 | workspace-contract（`infoToggleRail`/`infoToggleIcon`/`infoBody`/`applyInfoCollapsed`/CSS 上限） | SMOKE E106 2,150 段 |
| 行字数显示 | 默认全部行；仅超限可切换；普通行只显字数，超限行暖色 `本行/上限 +超出`；原文对齐行不显示 | workspace-contract；`tests/test_hit_order_config.py`（`line_count_mode` 默认/校验/持久化） | SMOKE E107 2,150 段 |
| 状态分类扫描回退 | 原生不可用/失败才回退 `rowStatuses` 全文扫描，且过滤栏/toast 明确标注“回退全文扫描/扫描兜底”，不冒充原生 | `tests/test_status_filter.js`；`tests/test_filter_runtime.js`（nativeFail、capabilities.filter=false）；workspace-contract | SMOKE E104（待真机验证回退是否出现） |
| 过滤期间文档总数 | 原生过滤激活时 `listRows.total` 是命中数，不得覆盖文档总段数/骨架；`listRows.filtered` 时先清残留过滤 | `tests/test_filter_runtime.js`（refresh 不调 listRows、总数保持 250）；workspace-contract | SMOKE E104（待真机验证） |
| 全文过滤请求合并 | 停止输入后只触发一次全文过滤；快速切分类/连续输入时旧结果（含旧 `POST /filter` 响应）不覆盖新结果 | `tests/test_status_filter.js`（superseded/取消）；`tests/test_new_editor_filter.js`（迟到响应）；`tests/test_filter_runtime.js`；workspace-contract（sequence guard） | SMOKE E104/E105（2,150 段核心通过） |
| 原文/译文全文过滤 | 关键词与叠加条件按整份文档判定，与状态命中取交集；语料不足时明确失败，不把局部结果当全文 | `tests/test_status_filter.js`；`tests/test_filter_runtime.js`；`tests/test_full_document_ops.py` | SMOKE E105（待真机验证） |
| 清除过滤恢复骨架 | 清除/全部后恢复完整 1..N 骨架与原滚动位置，同时清掉引擎原生过滤；焦点/写回行不变 | `tests/test_filter_runtime.js`；workspace-contract；`tests/test_full_document_ops.py` | E104/E105 |
| 过滤后跳行/自动跳段 | 只允许跳到命中段；自动跳段沿命中列表前进，不跳到被过滤掉的段 | workspace-contract；`tests/test_full_document_ops.py` | E104（待真机验证） |
| 全文操作审计文档 | `docs/FULL_DOCUMENT_OPS.md` 覆盖状态过滤/文本过滤/查找替换/相似句/跳行/状态刷新/TM/TB/写回 | `tests/test_full_document_ops.py` | 文档评审 |

## 2.0.4 新增/变更

| 功能 | 必须保持的行为 | 离线守卫 | 真机/冒烟 |
|---|---|---|---|
| 长文档行号骨架 | 打开文档立刻显示完整 `1..N` 段号，总段数正确 | `tests/test_rows_scan.js`；`electron/tests/workspace-contract.js` | SMOKE E100 |
| 100 段分块加载 | 滚动按视口附近块加载，块大小 100 | `electron/tests/workspace-contract.js` | SMOKE E100/E103 |
| 块缓存上限/淘汰 | 缓存最多 8 块，远处块淘汰且不丢当前段 | `electron/tests/workspace-contract.js` | E100 |
| 未加载行 skeleton | 只显示段号 + 加载态，不显示旧正文 | `electron/tests/workspace-contract.js` | E100/E102 |
| 滚动不改焦点 | 滚动只加载数据；`state.current`/编辑器/TM/TB 保持焦点行 | `electron/tests/workspace-contract.js` | E103 |
| 手动选段不被覆盖 | 快速滚动后点击目标段，加载完成仍选中目标段 | `electron/tests/workspace-contract.js` | E103 |
| 列表/编辑器同态 | 未加载行为 skeleton；加载后同一份正文可编辑 | `electron/tests/workspace-contract.js` | E102 |
| 后台块加载不抢光标 | 正常编辑器不因预取块重渲染 | `electron/tests/workspace-contract.js` | E102 |
| 选段/预取优先级 | 选行请求优先，相邻预取不抢带宽 | `electron/tests/workspace-contract.js` | E103/性能记录 |
| 段信息多文件预览 | 读取全部 `preview/meta.files`，不只看第一份 | `tests/test_preview_context.js`；`electron/tests/workspace-contract.js` | E94 |
| 空 label/speaker 不继承 | 空就是空，不沿用上一段 | `tests/test_preview_context.js` | E79/E94 |
| 刷新后行模型不退化 | 工作区刷新/重载后仍是完整 2150 段骨架，焦点、内容与状态不丢 | `electron/tests/workspace-contract.js` | E103/真机刷新复测 |
| 虚拟滚动后写回/确认 | 加载远处块后仍能按显式 rowId 写回/确认，不因相邻预取清空行缓存 | `tests/test_rows_scan.js`；`tests/test_direct_write.js`；`tests/test_row_actions.py` | E65/E68/E103；真机第 1615 段保存/确认/刷新通过 |
| TM/TB 按 rowId | 不依赖 Engine 活动行；刷新/切行不串结果 | `tests/test_hits_prefetch.js`；`tests/test_new_editor_hits.js` | E101 |
| TM/TB 相邻预取 | 已加载块可预取，不阻塞编辑 | `tests/test_hits_prefetch.js`；`electron/tests/workspace-contract.js` | E101 |
| 相似句高精度句组 | 只展示高置信句组，不扩大模糊匹配 | `tests/test_similar_patterns.js`；`electron/tests/workspace-contract.js` | E98 |
| 相似句全文扫描 | 显式按钮触发，不用滚动窗口冒充全文 | `electron/tests/workspace-contract.js` | E98 |
| 右栏布局 | QA / TM/TB+详情 / 段信息 / 词典，QA 固定可见 | `electron/tests/workspace-contract.js` | E97/E98 |
| 文字对比度三档 | 标准/加深/高对比立即生效并持久化 | `electron/tests/workspace-contract.js` | E97 |
| i18n 骨架 | 三命名空间、占位符、错误码兜底、known-debt 双向 | `tests/test_i18n.py`；`electron/tests/i18n-contract.js`；`electron/tests/error-codes-contract.js` | `docs/i18n.md` |
| 语法/冲突门禁 | 前端脚本/注入脚本可解析，无冲突标记 | `electron/tests/syntax-contract.js` | PR #6 评审 |
| 临时 trace 已移除 | 不写诊断 JSONL，不暴露 trace IPC | `electron/tests/host-contract.js` | P0-08 |
| Windows Setup-only Release | tag 仅 Windows workflow，正式 Release 并标记 latest；只发 Setup，不构建 portable | `tests/test_release_workflow.py`；`docs/RELEASE_WINDOWS_PRERELEASE.md` | release workflow |
| Windows 包完整性 | Setup 产物、i18n asar、无 portable/词典/本地 profile | `electron/tests/packaging-contract.js`；`tests/test_packaging.py` | 本地 `dist`/CI |

## 既有 P0/P1 功能

已登记在：

- `docs/P0_GUARD_INDEX.md`（写回/确认/状态/权限/隐私）
- `docs/SMOKE.md`（真机步骤 E1–E103）
- `docs/BUGS.md`（bug 根因与守卫）
- `docs/ELECTRON_PARITY.md`（与 PyQt6 的对齐清单）

## 新增功能时

1. 在本表加一行，写清“必须保持的行为”；
2. 能离线验证的加到 `tests/` 或 `electron/tests/*-contract.js`，先证明修复前会红；
3. 不能离线验证的写 `docs/SMOKE.md` 步骤，并在 `docs/BUGS.md` 登记；
4. 涉及 P0 的复核 `docs/P0_GUARD_INDEX.md` 状态；
5. 一起跑 `tests/run_all.py --full` 和 Electron contracts。

| 动效规范 | 动效 token 分级；高频/长列表/输入/布局变化不动；减少动效和性能模式硬降级；弹层轻量入场 | `tests/test_motion_spec.py`；`docs/MOTION.md` | E146 |
| 账号页返回 | 已加载工作区时，账号页可返回，不强制重新登录 | `workspace-contract`（`welcomeBack`/`syncWelcomeBack`） | E147 |
| 译文行号真实性 | 译文行号只到真实译文行数；source-only 行只保留原文 | `workspace-contract`（`target-gap`） | E147 |
| Tag 原版文字/深色对比 | 保持透明文字 tag；当前行轻度加深/提亮文字，深色模式提亮语义色；深色标点高亮 | `workspace-contract`（tag/current-row/dark punct） | E147 |
## 2.2.x 模块化收尾

| 功能 | 必须保持的行为 | 离线守卫 | 真机/冒烟 |
|---|---|---|---|
| bridge 预构建 bundle | 发布包只带 `bundle.js`，bridge-ready 与页面 API 不变 | `tests/test_bridge_build.js`；`tests/test_bridge_bundle.js`；`tests/test_packaging.py`；`electron/tests/packaging-contract.js` | E224 |
| bridge 显式导出 | 37 个非入口模块经 registry `exports` 导出，依赖缺失可定位 | `tests/test_bridge_bundle.js`；`tests/test_bridge_graph.py` | E224 |
| target 光标/编辑 | 跨行导航、行合并、结构化删除、单步撤销不变 | `tests/test_target_caret.js`；`tests/test_target_edit.js`；workspace contract | E224 |
| 文档切换/任务选择 | 任务打开、草稿保存/放弃、无权限清空工作区不变 | `tests/test_document_switch.js`；`tests/test_task_picker.js`；workspace contract | E224 |
| 过滤链 | 原生状态过滤、清除守卫、全文回退、全文过滤不变 | `tests/test_filter_native.js`；`tests/test_filter_runtime.js`；`tests/test_full_document_ops.py` | E224 |
| 首页/连接 | 首页、记住文档、同 origin 自动恢复、登录过期提示不变 | `tests/test_home_view.js`；workspace/host contract | E224 |
| 设置/资产/浮层 | 设置、资产、Tag 规则、相似句、标点、分栏、跳转行为不变 | `tests/test_settings_actions.js`；`tests/test_assets_panel.js`；`tests/test_similar_overlay.js`；`tests/test_workspace_splitter.js`；workspace contract | E224 |

## 2026-12-07 模块化收尾守卫补充

| 项 | 必须保持的行为 | 离线守卫 | 真机/冒烟 |
|---|---|---|---|
| bridge ESM/预构建 | 38/38 源为 ESM；main 只读 bundle；生产只暴露入口 API | `test_bridge_build.js`、`test_bridge_bundle.js`、`test_bridge_graph.py` | E224 |
| app 模块提取 | app.js < 8k，filter/status/detail/virtual 行为不变 | `test_filter_runtime.js`、`test_filter_run.js`、`test_segment_detail.js`、`test_workspace_preferences.js` | E224 |
| contract 去静态化 | 源码字符串断言逐步由行为测试替代 | `test_row_status.js`、`test_preview_context.js`、`test_term_duplicate.js` 等 | — |
| target 行合并/结构化删除 | 行合并改 `deps.getState()`；跨行删除 caret 保留原 selection start；一步 undo | `tests/test_target_edit.js` | E224 |
| target caret lazy controller | `placeCaretInTarget` 不抛 ReferenceError；controller 在 getter 前声明 | `tests/test_target_caret.js`（含 app 声明断言） | 真机已复测 |
| Enter 换行 + Tag 写回 | 插入换行后保存，忽略无名换行占位并复用源 Tag attrs；expected/actual 一致 | `tests/test_tag_core.js`（sourceAttributes/sourceType/占位过滤）；真实 E224 已通过 | E224 PASS（2026-12-07） |
| 表单焦点快捷键隔离 | 输入框内 Backspace/Delete/Arrow/F9 不被正文 target 编辑吞掉 | `tests/test_editor_dom_core.js`、`tests/test_editor_actions.js`、E225 | 真机已复测 |
| 设置面板实时回显 | 主题/字号等生效后设置 UI 同步 | `tests/test_settings_view.js`、E225 | 真机已复测 |
| 跳转上界 | 目标 > 真实 total 时拒绝，不扩虚拟骨架 | `tests/test_jump_dialog.js`、E225 | 真机已复测 |
| 虚拟行状态刷新 | 虚拟占位不产生 rowId，状态同步只查真实加载行 | `tests/test_row_core.js`、E226 | 真机 perf 已核 |
| Ctrl+Shift+S Tag 复制 | source Tag identity/label/newline 进入 target | `tests/test_run_lines.js`、E226 | 真机快捷键已核 |
| Tag undo 显示 | undo 后 Tag pill 显示标签而不是 rxt | `tests/test_tag_core.js`、E226 | 真机已核 |
| 更新弹窗状态 | 检查中/已最新/失败/有更新分别显示对应内容；只有应用内下载显示进度；重开不残留旧状态 | `tests/test_update_overlay.js` | E246 |
| readSegment 未挂载行 | 请求 rowId 无 view 时不返回另一行；身份匹配才用活动 view | `electron/tests/bridge-contract.js` | 真机待验 |


| 2.3.0 启动顺序 | did-finish-load 早于 route 初始化；工作区必须能打开 | `electron/tests/host-contract.js` | E247 |

| 工作区自动打开延迟 | in-flight 刷新不丢失；home poll 750ms；document-opened 60ms | `tests/test_engine_refresh_timing.js` | E248 |

| TM 同文件跳转 | 虚拟占位行先加载 block，再选中真实段 | `tests/test_tm_jump_virtual.js` | E249 |

| R2 watchdog | R2/编辑/expectedText 不重确认旧内容 | `tests/test_status_watchdog.js`、ADR-0006 | E250 |


| 筛选/草稿提示 | 草稿徽标 + 服务端内容摘要，不改变结果集 | `tests/test_filter_view.js`、workspace-contract | E251 |

| 术语 500 诊断 | endpoint/status/body 日志 + 空响应体区分 | `tests/test_term_add_diagnostics.js` | E252 |

| 自动跳转过渡 | 一次列表重绘、renderSeq 防旧焦点、focusout 恢复 | `tests/test_auto_advance_focus.js` | E253 |

| 稳定高亮/TM | 状态/周期/hover 只 patch 变化行；hits 空闲不写 DOM | `tests/test_stable_redraw.js` | E254 |

| Release channel | evidence 决定 prerelease/latest；P0 未真机不得 latest | `tests/test_release_channel.py`、`tests/test_release_workflow.py` | release workflow |

| 段列表 hover 稳定 | 鼠标移动不预加载/不重绘；点击/滚动仍显式加载 | tests/test_stable_redraw.js | E255 |

| TM/TB 详情可读性 | 三段式 TM diff + `--detail-content-size` 字号 | `tests/test_hits_detail.js`、`tests/test_similar_view.js` | E256 |
