# 真机 / 源码冒烟

> 结果口径（2026-11-29 起）：结果列只允许 `☑ 通过` 或 `☐ 未验证`。
> 环境没触发（未打 quarantine、没有第二实例、没有真实服务器）一律记 `☐`，并在备注写清为什么没触发。
> 不允许出现「☑ 但没触发」——那等于把「没测到」记成「测过了」。

## N1–N24 全量安装版矩阵（现行入口，2026-12-25 恢复）

> 名称与可观察验收恢复自[历史 N1–N29 结果](archive/smoke/SMOKE_RESULTS_2026-12-08.md#2026-11-29-n1n29-全量矩阵重跑200-打包版源实例)；**归档结果是旧版证据，不是当前版通过**。N19 游戏语境栏与 N20 角色既往译法随语境卡片整体删除（E401），不再属于当前矩阵。2026-12-26 用含 E400/E401 的 v2.5.5 最终 main 重建包补测旧 N1–N24 未通过项：N7、N15、N21–N24 通过；v2.5.5 的全量矩阵尚未完成一次完整重跑，其余 16 项本次未重跑、继续保持 `☐ 未验证`。逐项证据见 `docs/SMOKE_RESULTS.md` 的补测与最终重建包复验。
>
> 执行口径：用当前待验收安装版、隔离测试文档和独立 profile；写回/确认/拒绝先记录测试段范围并尽量恢复。N13/N14 需要测试文档具备锁定行/跟踪修改环境，环境未触发不得记通过。N21–N24 按当前 E396 的“工作区本地个人库为权威、sidecar 镜像 best-effort”语义记录，不能把旧 StarDict 文件期望或 ACL 受限写成已通过。

| 项 | 当前安装版验收点 | v2.5.5 结果 |
|---|---|---|
| N1 段列表连续/行号 | 打开文档后段号/显示行连续，无跳号、重复或错位；滚动只加载正确窗口 | ☐ 未验证 |
| N2 激活/读取不同行 | 连续切换多个未缓存/已缓存段，原文、译文和上下文均对应当前行、不串段 | ☐ 未验证 |
| N3 保存 | 在合成测试段编辑后 Ctrl+S；只写当前 rowId，重载回读内容一致，无假保存/错行 | ☐ 未验证 |
| N4 确认 | 编辑后 Ctrl+Enter；同一 rowId 写回并确认，状态进入确认态、自动前进正确，重载回读一致 | ☐ 未验证 |
| N5 拒绝 | Shift+Enter/拒绝后状态为 rejected；正文、测试段和后续写回不被误改 | ☐ 未验证 |
| N6 跳行/激活 | 跳转到已加载和未加载段，目标行/窗口与当前段相符；加载失败有明确状态、不卡“加载中” | ☐ 未验证 |
| N7 过滤 | 原文/译文/Tag/状态筛选能叠加并得到真实命中；清除后恢复完整骨架和原选择 | ☑ 通过 |
| N8 TM/TB 命中 | 当前段 TM/TB 命中、计数和详情正确；切段/刷新不把旧命中清空或串到新段 | ☐ 未验证 |
| N9 术语详情 | 打开 TB 条目/术语详情成功，来源与字段正确，不把缺失值伪造出来 | ☐ 未验证 |
| N10 Ctrl+Q 快捷添加术语 | 在当前段选中合成术语后快捷添加；请求结果/toast 正确，测试术语库可查询 | ☐ 未验证 |
| N11 语词检索 | 打开语词检索并得到当前查询的匹配/上下文；关闭后不改当前段 | ☐ 未验证 |
| N12 段信息/注释 | 段信息和只读注释能打开并对应正确段/上下文；不写回、不泄露无关数据 | ☐ 未验证 |
| N13 锁定行 | 锁定段只读，输入/保存/确认/拒绝均被拒；其他段不受影响 | ☐ 未验证 |
| N14 跟踪修改保护 | 开启 tracking 后写保护生效，不产生修订；关闭后恢复当前语义 | ☐ 未验证 |
| N15 文档切换 | 任务/文档切换后工作区恢复到正确文档与当前段，旧段/旧状态不串入 | ☑ 通过 |
| N16 实时 QA | 当前段 QA 结果出现并随编辑更新；不把旧结果留给新段、不自动修改译文 | ☐ 未验证 |
| N17 QA 规则开关 | 切换规则后只影响该规则；设置持久化并在重开后恢复 | ☐ 未验证 |
| N18 QA 跳转 | 点击 QA 项定位到对应段/位置，只定位不写回，当前段正确 | ☐ 未验证 |
| N21 个人词典查询 | 完整词典/术语查询能命中个人词条，个人库优先设置按当前语义生效 | ☑ 通过 |
| N22 活用/繁简 | 活用词形与繁简转换的查询结果正确；候选排序/回退符合当前实现 | ☑ 通过 |
| N23 Ctrl+Shift+D 捕获 | 选中合成词条后捕获到本机个人库，可立即查询；无真实词条残留 | ☑ 通过 |
| N24 个人词典持久化 | 重开工作区后个人词条仍在；本地库为权威，sidecar 镜像/StarDict 可用时核对一致，ACL 边界如实记录 | ☑ 通过 |

> 2026-12-26 判定边界：上述 6 项基于本次 v2.5.5 新构建的 packaged app + 完全隔离 profile。N7、N15、N21、N22、N24 在最终 main `ccb27f1` 重建的 Setup 同构建 `win-unpacked` 复核；N23 在同版本 `7a29f69` 新包通过 Ctrl+Shift+D 捕获并立即查询，最终 E401 构建再次读取同一隔离合成库验证持久化。N23 用工作区快捷键处理器、合成词条只写隔离 profile（未验收 OS 级物理键盘/选区预填）；N22 用运行中 packaged sidecar 查询与候选回退；N24 经完整退出/同 profile 重启及四个镜像文件哈希一致。


## F9-REGEX 新版 WebTrans 正则标签（待真机验证）

1. 用层叠过滤器导入含成对颜色标签、正则变量和单元格内真实换行的合成样稿。
2. 在工作区选中尚未在 WebTrans 引擎中挂载的段，从译文删掉一个变量标签。
3. 在译文光标处按 F9。应插入对应变量标签，保留其他同名标签的顺序和属性，并跳过真实换行。
4. 再按 F9 验证无重复插入。保存后重开并导出，核对正则标签值和换行均保留。
5. QA 不应报“多出 tag”；若报，文案必须是可读值，不能出现 `[object Object]`。

## FINAL_PACKAGE_SMOKE（2026-11-28）

- installed/portable build starts, sidecar packaged, bridge ready
- source-smoke script passes against packaged window
- graceful quit then delete serapi-cookies.json → restart restores login from native Cookies
- artifacts: Serapi Setup 2.0.0.exe / Serapi-2.0.0-win.zip


## PACKAGED_RETURN_TB（2026-11-29）

- Engine tab 条“← 返回”点击后 engineVisible=false
- Engine 内 Esc 返回（真实按键）
- Ctrl+Shift+W 本地处理仍生效
- 第 5 段 TB 命中：8 条命中、6 条 TB（激活 memoQ 行后）
- TB 命中“编辑术语”打开已加载条目，状态“修改后点击保存”


## PACKAGED_NAV_HITS（2026-11-29）

- Ctrl+Enter 确认第 2 段 → 当前段跳到第 3 段
- Engine 拒绝第 1 段 → workspace seg1 在 2.4s 内变为 rejected
- 第 5 段命中 8 条：TM 2、TB 6；编号 1..8；筛选计数 全部8/TM2/TB6/AR0
- TB 命中编辑术语 → 状态“修改后点击保存”
- tab 条返回按钮 → engineVisible=false


## 历史冒烟

旧版 E11–E83 已随旧版退役删除；E84 之后的历史条目见 [docs/archive/SMOKE_HISTORICAL.md](archive/SMOKE_HISTORICAL.md)。

## E218 锁定段 / Tag clipboard / F9 后标点（待真机）

1. 打开含 memoQ 锁定段的新版文档：左栏该行显示锁定标记，段状态仍显示 R1/R2；点进后 target 只读，普通输入、F9、Enter、Ctrl+S/Ctrl+Enter 都不能改内容。
2. 在未锁段选中一个 Tag pill 复制，粘贴到原文含该 Tag 的另一段/同一段：Tag 身份和显示名保留，不变成纯文本；复制文本+Tag 的单列混合选区同样保留 Tag。粘贴到原文没有该 Tag 的段时按 E378 跳过并 toast 计数，不插入未绑定 Tag（E378 起语义变更）。
3. 在未锁段按 F9 插入 Tag 后，用中文输入法打一次句号，只出现一个标点；英文句号同样只出现一个。
4. TM/TB 面板在切换段和强制刷新后不再出现 “Cannot read properties of undefined (reading 'map')”。
5. 守卫：workspace-contract、test_filter_runtime.js、test_store_core.js；结果记录 E218。

## E105 原文/译文全文过滤与性能（2026-12-01，2,150 段真机基本验证）

1. 打开长文档（2000 段以上），先滚动到中段使部分块已加载；
2. 在过滤栏输入只在**未加载段**出现的原文/译文关键词：结果必须包含该段，段号是真实文档段号，
   未加载命中行先显示骨架后加载正文；过滤栏显示 `全文 N 段 · 命中 M 段`；
3. 输入过程中列表不得每次击键都发整篇请求：停止输入后只触发一次全文过滤；快速改词/清空时
   旧请求的迟到结果不能覆盖最后一次结果（可观察过滤栏/列表不再回跳）；
4. 叠加条件（原文/译文/Tag/角色/全文，AND）与关键词同时生效，命中数正确；
5. 点击命中段：编辑器、TM/TB、写回/确认仍绑定该段真实 rowId；过滤状态下跳行只能跳到命中段，
   跳到未命中段必须给出明确提示；
6. 点“全部”或“清除”：恢复完整 1..N 骨架与过滤前滚动位置，不丢当前编辑草稿；
7. 记录首次全文过滤耗时与第二次（缓存命中）耗时；10,000 段未验证前不得写“通过”；
8. 守卫：`tests/test_status_filter.js`、`tests/test_filter_runtime.js`、`electron/tests/workspace-contract.js`、`tests/test_full_document_ops.py`；
   策略见 `docs/design/FULL_DOCUMENT_OPS.md`，真机结果记录到 `docs/SMOKE_RESULTS.md`。
9. 2,150 段真机：未加载第 2000 段命中 1 段，点击后 current=2000、rowId=1999，清除恢复完整骨架；
   - 冷启动首次全文过滤约 2.8s，缓存命中约 0.43s（含 100ms 轮询粒度）；
   - 原文+译文两条 AND 条件 + 关键词：命中 1 段，段号真实；
   - 连续 4 次输入（含清空/改词）只触发 1 次全文过滤，最终结果不回跳；
   - 过滤命中段写回：rowId 1999，服务端目标长度 81→82→81（恢复），未错行；测试段状态被改为 reviewer2；
   - `全部` 只清状态分类，不清关键词；关键词用“清除”清掉。

## E104 状态分类过滤（原生 filterSet.status，2026-12-01，2,150 段真机验证）

1. 段列表筛选只剩五个分类：`全部 / 确认 / R1 / R2 / 拒绝`；旧的“关注/审校/完成”不再出现；
2. 打开长文档（2000 段以上），让部分块未加载；点击“确认”：过滤栏先显示
   `正在请求 memoQ 状态过滤…`，随后列出**整份文档**所有 confirmed 段（含未加载块里的段），
   段号是真实文档段号；过滤栏显示 `全文 N 段 · 命中 M 段`；
   期间不应出现整篇 `rowStatuses` metaOnly 扫描（可看 `SERAPI_DEBUG=1` 的 engine api 日志：
   请求应是 `filterReq` / `filterState`，不是成批 `rowStatuses`）；
3. 依次点击 R1 / R2 / 拒绝：每次都只发一条 `filterReq`（`POST /filter`
   `{filterSet:{status:["r1Confirmed"|"r2Confirmed"|"rejected"]}, sorting:"none"}`），
   命中来自 `rangesByRowIds` 的 0 基 rowId + 1；快速连续点击时以最后一次分类为准，
   旧分类的迟到响应不得回跳；
4. 在过滤状态下确认/拒绝某段：该段在新分类下自动加入/移出列表，不重发原生过滤、
   不重新全量读取；写回/确认仍绑定该段真实 rowId（P0-01/P0-04）；
5. 点击“全部”或“清除”：恢复完整骨架与过滤前滚动位置；引擎视图的原生过滤也被清除
   （清空后可正常整篇刷新，文档总段数不变）；
6. 若出现原生失败/不可用：过滤栏必须显示“回退全文扫描”或“扫描兜底”，不得把扫描结果
   伪装成原生结果；记录当时的错误文本与是否频繁出现；
7. 2,150 段真机验证结果：
   - ✗ `rangesByRowIds` **不保证**对每个命中行返回 `key`；TR 2,105 只返回 123，
     完整命中必须取 `filterState.rowNos`，且不能被批量状态刷新剪掉；
   - ✓ `trConfirmed / r1Confirmed / r2Confirmed / rejected` 计数与网页状态栏一致
     （TR 2,105 / R1 0 / R2 24 / 拒绝 0）；`manuallyConfirmed` 变体仍未验证；
   - ✓ 本次未出现原生失败/回退；回退路径仍需故障注入；
   - ☐ 10,000 段 `POST /filter` + 轮询耗时未验证；
8. 守卫：`tests/test_status_filter.js`、`tests/test_new_editor_filter.js`、
   `tests/test_filter_runtime.js`、`electron/tests/workspace-contract.js`、
   `tests/test_full_document_ops.py`；策略见 `docs/design/FULL_DOCUMENT_OPS.md`，
   真机结果记录到 `docs/SMOKE_RESULTS.md`。

## E103 滚动不改变焦点行（2026-11-30）

1. 选中第 1700 段并加载完成；
2. 把列表滚动到第 500 段附近；
3. 选中行必须仍然是第 1700 段，编辑器正文、TM/TB 也仍然属于第 1700 段；
4. 滚动只加载视口附近的块，不能调用 selectSegment、不能改 state.current；
5. 只有用户点击另一行时才改变焦点行；
6. 守卫：`electron/tests/workspace-contract.js`；真机记录到 `docs/SMOKE_RESULTS.md`。

## E102 列表与编辑器行状态一致（2026-11-30）

1. 滚动到未加载区域，段列表显示段号 + skeleton，编辑器同时显示该行骨架，不残留上一行正文；
2. 该行块加载完成后，列表和编辑器同时显示同一份正文，此时才可编辑；
3. 当前行有未保存编辑时，滚动不得改选/覆盖编辑器；
4. 详情/TM/TB 未就绪只影响对应区域，不应把已加载正文锁死；
5. 守卫：`electron/tests/workspace-contract.js`；真机记录到 `docs/SMOKE_RESULTS.md`。

## E101 TM/TB 相邻预取（2026-11-30）

1. 选中一个段并等待命中加载完成，再切到相邻段；
2. 相邻段 TM/TB 应明显更快出现，网络请求不依赖 Engine 激活行；
3. 预取只覆盖当前行前后约 2 行，不得扫描全文；
4. 命中结果仍以选中行的 rowId 为准，不能显示上一行内容；
5. 数据窗口切换后，即使 Engine 活动行尚未跟上，TM/TB 也应按 rowId 正常显示，不能一直“正在读取”；
6. 滚动到底/顶时完整文档总段数保持不变，不能被窗口长度覆盖；
7. 守卫：`tests/test_hits_prefetch.js`、`tests/test_rows_scan.js`、`electron/tests/workspace-contract.js`；真机记录到 `docs/SMOKE_RESULTS.md`。

## E100 长文档行号骨架 + 分块加载（2026-11-30）

1. 打开 2000 段以上文档，立刻显示完整 1..N 段号骨架，内容区显示加载动画；
2. 滚动到未加载区域时按约 100 段一块加载；块缓存有上限并淘汰远处块；
3. 未加载行只显示段号和 skeleton，不显示旧内容；点击未加载行进入加载状态，不能写回/确认；
4. 滚动条和底部行号始终代表完整文档，不是当前块长度；
5. 守卫：`tests/test_rows_scan.js`、`electron/tests/workspace-contract.js`；真机记录到 `docs/SMOKE_RESULTS.md`。

## E99 文字对比度设置（2026-11-30）

1. 打开 设置 → 外观，存在“文字对比度：标准 / 柔和 / 高对比”（E374 起“加深”重调为“柔和”，配置值仍为 `strong`）；
2. 浅色模式下切到“柔和”：原文加深到标准译文同色，译文/标题/图标不变；切到“高对比”才把 `--ink` 拉到近黑，深色模式不变；
3. 切换后立即生效，重开应用保持选择；切回“标准”恢复原样式；
4. 守卫：`electron/tests/workspace-contract.js`；真机结果记录到 `docs/SMOKE_RESULTS.md`。

## E374 浅色柔和对比度与 Ctrl+K 搜索栏严格居中（2026-12-23）

1. 设置 → 编辑器 → 文字对比度：三档为“标准 / 柔和 / 高对比”；配置保存仍为 `standard / strong / high`，已有 `strong` 自动显示为“柔和”；
2. 浅色纸白/雾青下切“柔和”：原文 `--source-ink` 取标准 `--ink`，原文与译文等深；译文、标题、图标、右栏和面板不加深；高对比档保持原有 `--ink: #141210 / --body: #24201c`，深色模式保持原逻辑；
3. 顶栏搜索栏：宽窗（≥1361 含 crumb）与窄窗（≤1360 crumb 隐藏）下，搜索栏宽 420px，搜索中心与窗口中心一致；1602/1440/1361/1360/1147/1100 实测 center delta 为 0；窄窗左右不被 crumb/actions 推歪；
4. 守卫：`tests/test_ui_contrast_search.py`（标签/柔和不改 ink/深色与高对比保持/三列网格）、`tests/test_ui_config.js`、`electron/tests/workspace-contract.js`、SMOKE E374；18:11 构建已安装并由用户确认 2026-12-23 真机冒烟证据齐全。

## E98 右栏原布局 + 相似句抽屉（2026-11-30）

1. 右栏恢复原顺序：QA / 记忆与术语（含详情）/ 段信息 / 词典；
2. QA 始终显示，不能被相似句或详情挤出；
3. 相似句不常驻右栏，只在点“相似句”按钮时打开抽屉；默认隐藏；
4. 相似句抽屉关闭后不改变右栏其它区域；扫描全文失败显示明确状态；
5. 守卫：`electron/tests/workspace-contract.js`；真机记录到 `docs/SMOKE_RESULTS.md`。

## E93 确认后原生 autosave 只读验证（2026-11-30，待真机）

1. 在长文档选中已编辑段，确认后保持应用不操作；
2. 约 5 秒时 memoQ Engine 可能发一次同内容原生 PUT；watchdog 只读核对状态和内容，不得后台自动二次 confirm 或伪造本地 confirmed；
3. 若 late autosave 使状态未收敛，界面必须提示并保留当前内容，由用户手动处理；用户真实编辑后旧验证必须停止；
4. 确认真实编辑过该段后，watchdog 不得拿旧内容覆盖新译文，读取中的旧事务必须失效；
5. 守卫：`electron/tests/workspace-contract.js`、`node tests/test_confirm_coordinator.js`；真机结果记录到 `docs/SMOKE_RESULTS.md`。

## E94 长文档段信息多文件预览（2026-11-30）

1. 打开超过 1000 段、preview/meta 有多个 htmlp 文件的文档；
2. 选中第 1457/1482 等不在第一个预览文件里的段，右栏角色/上下文/段信息 extras 应与网页版一致，不得全是“—”；
3. 检查预览文件数覆盖到目标行（多 htmlp），目标段字段不得为空；
4. 切段后旧段信息不得串到新段；没有对应字段时继续显示“—”，不得伪造；
5. 守卫：`electron/tests/workspace-contract.js`；真机结果记录到 `docs/SMOKE_RESULTS.md`。

## E92 段信息异步回填（2026-11-30）

1. 选一条带注释/上下文信息的段，右侧“段信息”不能只显示 `—`；
2. `segmentInfo` 即时返回后再收到 `segment-info` 事件时，注释数量、首条摘要和 title 应更新；
3. 切换段后旧注释不能串到新段；没有注释的段显示 0/—，不沿用上一段；
4. 测试时只需定向选择该段并检查，不必跑全量。

## E90 QA 点击跳行并高亮（2026-11-30）

1. 右栏 QA 点击一条问题，编辑区滚动到对应视觉行并设为当前行；
2. 问题文本有 `match` 时用高亮标出，不重写 contenteditable、不破坏 Tag；
3. 问题没有具体 match（如行长度/Tag 规则）时整行高亮；
4. 切段或开始输入后高亮清除，不残留到其他段。

## E91 标点浮窗按字形触发（2026-11-30）

1. 指针真正移到标点/空格字形上才显示浮窗；
2. 指针在行尾、离标点还有大半行时不得显示；
3. 浮窗位置以标点为锚点固定，不跟随鼠标漂移；移向浮窗按钮时保持可点击；
4. 上下移动或滚动后旧浮窗隐藏，不覆盖其他行。

## E89 词典边界与个人库补迁（2026-11-30，2.2.0 起不随包）

> 当前策略由 E373 更新：Setup 不再内置任何词典（`ja-zh-thesaurus` 已删除），只保留 Tomoshi 全量词典作为可选组件；全新安装页与更新弹层默认不勾选，旧版/静默更新不自动安装。E89 保留为 2.2.0 历史记录，E369 的常用词库部分仅作历史。
>
> 2.2.0 起 Setup 不再包含 `resources/sidecar/dictionaries`；原“词典随包”步骤已废止。

1. 2.2.1 安装目录**不应存在** `resources/sidecar/dictionaries/ja-zh/ja-zh.ifo`、`ja-ja.ifo`、`zh-ja.ifo`；
2. 没有用户词典时，查外部词应返回空/个人库结果，不崩溃；把词典放到 `%USERPROFILE%\.serapi\dictionaries\<词典名>\` 后，重启应命中该词典；
3. 旧 `.memodesk/assets/personal.json`/`personal/` 在 `.serapi/assets` 已存在时也会补迁一次，且不覆盖新配置；
4. 旧配置 personal 指向 `.memodesk` 时仍能查询个人词库；
5. `dictionary.info` 的 `exists/ready` 与用户词典目录一致；缺失时提示具体路径。

## E88 相似句组与模板采用（2026-11-30）

1. 打开包含 2–3 句循环句式的文档，右侧“相似句”显示单句或组候选，组候选显示完整 2–3 段上下文与当前对应段；
2. 当前段与候选原文差异以高亮显示；有可对齐子句时显示模板，`〔…〕` 内为需核对内容；
3. 点“采用当前句”只改本地草稿，当前段变为草稿但状态不自动确认；已有译文时必须先确认替换；
4. 点“采用模板”只插入模板文本，不自动保存；当前原文缺少候选 Tag 时拒绝采用；
5. 滚动加载更多段后候选范围扩大，不修改 memoQ 目标或状态。

## E85 行字数按视觉行投影（2026-11-30）

1. 选一段目标有 2 个以上换行 Tag 的译文：行号、每行 `当前/上限`、整段字数应分别对应视觉行，第二行起不得显示 `0/24`；
2. 同一段切换离开再回来，行计数不得退回第一行；
3. 全角/半角计数仍按 1 / 0.5，Tag 不计；
4. `tests/test_workspace_lines.py` 与 workspace-contract 必须通过。

## E86 Ctrl+A/粘贴只走编辑器模型（2026-11-30）

1. 焦点在译文行按 Ctrl+A：所有 target 行出现全选高亮；按 Enter 或 Backspace 后整段清空为一行空行；
2. 从网页复制带颜色/字体的 HTML，粘贴后编辑区不得出现 `<span style>`/`<font>`/外部颜色；
3. 从 TM 复制纯文本粘贴，只保留文本和当前编辑器样式；多行文本按行重建；
4. 清空/粘贴后 Ctrl+S 写回的行数和字数为视觉行结果，不得丢换行 Tag。

## E87 确认必须使用写回同一 rowId（2026-11-30）

1. 长文档第 590/591 行附近选一段，编辑后 Ctrl+Enter；
2. 写回和确认必须落到同一个 rowId；返回的 rowId 与 `seg.key` 不一致时应提示并拒绝显示“已确认”；
3. 确认后 0/1/3/10 秒读取 Engine 状态，应稳定为确认态；不得出现本地 R2、Engine edited；
4. 失败时保留本地正文，不得静默伪装确认成功。

## E84 登录过重启（session cookie 落盘，2026-11-29）

memoQ 的登录是三个没有过期时间的 session cookie；Chromium 正常退出会丢弃它们。
宿主把它们提升为持久 cookie（默认 30 天，`SERAPI_COOKIE_TTL_DAYS` 可改），登录态应能跨重启。

这是有意的安全边界变化：把「关掉就失效」的会话变成「30 天内免登录」。共享机器或
设备丢失时这个窗口更长，需要更短就设 `SERAPI_COOKIE_TTL_DAYS=1` 之类再启动。

1. 登录到任务列表：日志出现 `[serapi] session cookies kept for the next launch: 3`
   （数量随服务器下发而定）。
2. Cmd+Q 完全退出（不是关窗），重新启动，打开同一地址：直接进任务列表，
   不再出现登录表单。
3. 退出前把 `~/Library/Application Support/Serapi/session/Partitions/serapi/Cookies`
   的时间戳记下来：登录后应被更新，重启后仍然有效。
4. 反例（确认没把权限放大）：主动在 memoQ 里登出后再重启，应停在登录页；日志里
   `[serapi] session cookies kept for the next launch` 不应把已删除的 cookie 又写回来。
5. TTL 开关：`SERAPI_COOKIE_TTL_DAYS=1` 启动，登录后看 cookie 的过期时间约为 24 小时。
6. 记录：`electron/session-cookies.js`、`electron/tests/session-cookies-contract.js`、
   `docs/BUGS.md` 2026-11-29 session cookie 条目。

## E146 动效规范（待真机）

1. 切换段、拖选原文/译文、点状态分类：操作立即生效，不等待过渡；
2. 打开设置应立即响应；筛选弹层、快捷菜单可有轻微淡入/上移，不推动底层布局；
3. 快速滚动长段列表：行不淡入、行高不变化、滚动条不跳动；
4. 打开 `prefers-reduced-motion` 或性能模式：所有非必要入场动画、shimmer、spinner 循环停止，界面直接显示最终状态；
5. 切换主题：只换色，不出现整页高度/宽度变化；
6. 守卫：`tests/test_motion_spec.py`；结果记录 E146。

## E147 关闭/返回、行号真实性与 Tag 视觉（待真机）

1. 各弹层右上角关闭图标视觉居中，不歪；
2. 已加载工作区时点开账号页，右上角“返回工作区”可用，返回后不丢当前文档；
3. 原文 13 行、译文 11 行时，译文只显示 1–11 行号，12/13 行不显示伪译文字号；
4. 在第 11 行末尾回车可新增第 12 行，新增后行号真实出现；
5. Tag 保持原版文字感，但在当前行可区分；深色模式下 Tag 语义色与全角/半角标点强调色清晰可辨；
6. 守卫：`workspace-contract`；结果记录 E147。

## E148 双客户端远端编辑 / 确认（待真机）

1. 客户端 A 用 WebTrans 打开同一文档；Serapi 客户端 B 选中另一段并保持工作区可见。
2. A 编辑 B 已加载块中的另一行但不确认：B 应在短暂延迟后只更新该行正文/状态，当前行内容和滚动位置不被抢走。
3. A 确认该行：B 更新该行状态；若该行正是 B 当前段，TM/TB 重查；若不是，B 的 TM 可保持当前显示，切段后再重读。
4. 在 B 的已加载块滚走再滚回（超过 4 秒），块应重新取最新数据；B 有本地 dirty 草稿的行不能被覆盖。
5. B 的本地写回/确认仍按目标 rowId，远端刷新不得写 Engine 活动行或改变状态。
6. 守卫：`tests/test_row_refresh.js`、`workspace-contract`；结果记录 E148。

## E149 欢迎页连接状态与空占位（待真机）

1. 无已保存连接/新 profile 启动：顶部应显示“memoQ 未连接”；不得显示“已连接”。
2. 隐藏欢迎层后检查空工作区：段列表 0、当前段“— / —”、编辑器标题/ID/统计“—”、检查/记忆计数 0；不得出现演示段 ID、`3 / 2,150`、`qaCount 3`、`hitCount 20`。
3. 成功连接并打开文档：状态变为“memoQ 已连接”，真实数据覆盖占位。
4. 连接失败/导航失败：状态回到“memoQ 未连接”。
5. 守卫：`workspace-contract`；结果记录 E149。

## E150 术语高亮输入延迟（待真机）

1. 打开有 TB 命中的段，确认原文/译文已有术语高亮。
2. 在译文末尾输入同一术语（或包含该术语的文本），不再切换段、不等待 hits 刷新。
3. 高亮应在输入停顿后立即出现，不应等到下一次 TM/TB 重载。
4. 中文输入法组合期间不闪；组合结束后补一次高亮。
5. 快速连续输入时不应明显卡顿；不应重扫整个左栏。
6. 守卫：`workspace-contract`；结果记录 E150。

## E151 QA 缺术语最长匹配（待真机）

1. 当前段有短术语和包含它的长术语命中，译文只采用长术语译文。
2. QA 不应再报短术语“未采用”。
3. 短术语出现在长术语覆盖区间之外时，仍按目标是否包含短术语译文判断。
4. 英文术语不能把 `capitals` 里的 `api` 当成采用；全角/大小写不同应视为同一术语。
5. 守卫：`tests/test_lint.js`；结果记录 E151。

## E152 详细版新手引导（待真机）

1. 首次进入工作区默认打开详细版：14 步、6 个功能分区；卡片使用图标+功能名，每步一句话。
2. 在编辑器头部步骤能看到限制、确认/保存、复制原文、术语、快捷术语、F9 Tag 和悬停快捷键说明。
3. 卡片底部“切换简洁版”回到当前 4 步；简洁版可切回详细版，按当前分区对齐。
4. 字号/行距在浅色、深色和自定义背景下可读，不出现 8–9px mono 小字。
5. Esc/跳过/下一步正常；设置里“重看引导”可重开。
6. 守卫：`workspace-contract`；结果记录 E152。

## E153 首页启动 / 自动恢复（待真机）

1. 清空配置启动：不自动弹连接页，进入首页；顶栏设置、更多、检查更新可用；更新弹窗可见。
2. 首次连接并勾选“记住上次打开的文档及所在段”，打开文档后关闭程序再启动：会话有效时后台恢复上次文档与所在段并直接进工作区。
3. 取消勾选：再次启动不自动打开上次文档；清除本机最后文档记录。
4. 连接已过期：后台加载到登录页时回首页显示“登录已过期”，不自动弹连接页；点“连接 memoQ”进入现有表单。
5. 只有任务列表没有文档：首页显示已连接并提供“打开 memoQ”，用户选文档后再进工作区。
6. 服务器/文档 origin 不一致：不自动恢复旧文档。
7. 守卫：`workspace-contract`；结果记录 E153。

## E154 空态（待真机）

1. 个人词库为空：显示“导入第一个术语表 / 新增第一条词条 / 先看看示例格式”；导入/新增/示例均能工作。
2. 个人词库有词条但搜索无匹配：显示“没有匹配词条 + 清空搜索”，不显示导入 CTA。
3. QA 全部规则关闭：显示“还没有启用检查规则”，CTA 打开现有 QA 规则面板；开启规则后恢复。
4. 命中区：加载中显示读取态；成功空显示当前段没有命中；失败显示错误+重试；之前已有命中刷新失败时保留列表。
5. 语词检索无结果：提供缩短关键词、切换方向、清空检索；操作后重新检索，不自动改译文。
6. 段列表无文档：首页为主入口，不重复显示引导。
7. 守卫：`workspace-contract`；结果记录 E154。

## E223 复制 Tag 的编号/短时显示（待修，模块化后）

1. 从 source 复制一个带编号的 Tag 到 target，保存/重开后在 memoQ 网页核对编号与原文一致。
2. 复制后观察 Tag pill：不应短暂显示 mq:rxt；若出现，记录延迟和操作顺序。
3. F9 插入同一 Tag 作为对照，确认 F9 路径正常。
4. 守卫待补：hits/DOM Tag identity 行为测试 + BUGS 记录。
## E224 模块化收尾 P0 回归（待真机）

> 本轮只完成离线守卫；以下结果均记为「已实现，待真机验证」，不写「已修复」。

1. 打包版启动：`resources/bridge/bundle.js` 存在；Engine 页面 bridge-ready；控制台无 missing module / undefined 模块错误。
2. 任务选择：在线任务打开文档；有未保存草稿时「保存草稿并退出 / 强制退出 / 记住选择」均按预期工作。
3. target 编辑：ArrowUp/Down 跨行、Backspace 合并行、跨行选区删除、Ctrl+Z 单步撤销、段落边界跳转正常。
4. 过滤：状态分类走原生 filter；清除过滤解除守卫；原生不可用时回退全文扫描并明确标注；全文过滤/清除无旧结果回流。
5. 首页/连接：启动首页；记住上次文档仅同 origin 自动恢复；登录过期回首页；设置/更新入口可用。
6. 弹层：设置、资产、跳转、Tag 规则、相似句、标点提示、Escape 关闭、拖动/缩放/分栏均正常。
7. P0 既有条目：Tag 插入/换行、F9、Enter、确认/拒绝、锁定段、写回 rowId 与禁用态按既有 SMOKE 条目复测。
8. 守卫：`python tests/run_all.py --full`、10 个 Electron contracts、`python scripts/check_arch.py`；结果记录 E224。

## E225 表单焦点 / 设置回显 / 跳转上界（2026-12-07 真机修复）

1. 目标编辑器快捷键不得吞掉表单输入：跳转输入框、术语编辑框、设置输入框内 Backspace/Delete/Arrow/F9 均保留浏览器默认行为；正文 target 编辑区的合并/删除/方向键仍生效。
2. 术语编辑：右键术语进入编辑，清空译文术语输入框，按 Backspace 能逐个删除；保存路径不变。
3. 设置回显：切换主题、字号、Tag 显示、行内密度等效果后，设置面板的 active 按钮、字号数字和 select 必须同步当前配置；重新打开设置仍一致。
4. 跳转上界：文档 2,150 段时输入 2,233 段应提示“文档只有 2,150 段，不能跳到第 2,233 段”，不得扩大虚拟骨架或跳入虚拟占位；输入 2,000 仍正常。
5. 守卫：`tests/test_editor_dom_core.js`、`tests/test_editor_actions.js`、`tests/test_settings_view.js`、`tests/test_jump_dialog.js`；结果记录 E225。

## E226 任务切换刷新 / Ctrl+Shift+S Tag / Tag undo 显示（2026-12-07 真机修复）

1. 任务窗口从 3 段文档切到 2,150 段文档：工作区状态同步只查询真实已加载行；不得把 2,150 个虚拟占位逐行当 rowId 查询。观察 rowStatuses 参数/耗时。
2. Ctrl+Shift+S 在含 Tag 段执行：译文必须出现与原文对应的 Tag pill（标签、顺序），不得只有纯文本。
3. 在译文删除一个 Tag 后 Ctrl+Z：Tag pill 恢复原标签显示，不得回落为 `rxt`；保存前仍是本地草稿。
4. 守卫：`tests/test_run_lines.js`、`tests/test_row_core.js`、`tests/test_tag_core.js`；结果记录 E226。

## E246 更新弹窗状态显示（2026-12-08）

1. 手动检查更新：等待时只显示检查状态和关闭入口。
2. 已是最新时只显示结果、当前版本和关闭入口；失败时显示原因。
3. 发现新版本才显示版本对比/可用操作；未点击应用内下载时不显示进度。
4. 关闭后重新检查，旧摘要、按钮状态和进度不残留；晚到进度不能覆盖重开后的状态。
5. 下载失败后隐藏进度并可重试；权限回退仍在浏览器打开下载页。
6. 用合成响应在下载调用返回前发送安装 100%，再发迟到的下载 90%、校验通过及换源事件：安装文案、百分比和进度条不回退。尚未启动安装时，校验通过后忽略迟到的下载进度，但允许宿主明确换源。

离线守卫：`node tests/test_update_overlay.js`（合成响应；可用 `SERAPI_TEST_CHROMIUM` 做实际 CSS 可见性检查）。
待真机：Windows Setup 安装、实际下载安装包及 SHA256 校验、升级完成后的版本回读。


## E247 2.3.0 安装版连接 memoQ 后打开工作区（待真机）

1. 安装下一版 Setup，启动后连接 memoQ，主进程不得弹出 “JavaScript error / Cannot access 'noteEngineNavigation' before initialization”。
2. 登录后进入文档，工作区应从 home 切到段列表，不要求用户手动点“显示工作区”。
3. 首次空 Engine 页、缓存登录页、真实文档页各触发一次 did-finish-load；均不得出现 TDZ 异常。
4. 断网/登录过期后重新连接，仍能进入登录页并最终打开工作区。
5. 守卫：`electron/tests/host-contract.js` 禁止 `const noteEngineNavigation`；记录主进程无异常、工作区打开结果。

## E248 打开 memoQ 后自动进入工作区延迟（2026-12-08，待真机计时）

1. 冷启动并恢复已登录会话，记录从 memoQ 文档 URL 出现到段列表可见的时间。
2. 同一操作重复 3 次：不得出现 3s 级空白等待；工作区应在首轮 listRows 返回后立即切换。
3. 点连接/登录后立即切文档，覆盖 in-flight 刷新与跳转锁场景。
4. 首页停留时不得出现明显 CPU/网络轮询飙升；进入工作区后恢复 3s 稳态轮询。
5. 守卫：`node tests/test_engine_refresh_timing.js`；记录 3 次耗时。

## E249 TM 同文件跳转（2026-12-08）

1. 打开 100+ 段长文档，触发虚拟行/分块加载。
2. 在同文件 TM 命中的“跳转”入口点击，目标段不在当前已加载窗口。
3. 应加载目标 block、选中真实段并聚焦；不得选中空白虚拟占位行。
4. 目标段真不存在/加载失败时应提示“暂时无法定位”，不能静默。
5. 守卫：`node tests/test_tm_jump_virtual.js`。

## E250 R2 确认行编辑写回（2026-12-08，待真机）

1. 打开一个已 R2 确认的段，在脱敏测试译文中做一处可识别修改并保存/确认。
2. 等待超过 3s watchdog 窗口，再触发状态刷新/切段回来。
3. 译文必须保留新内容，memoQ 网页与工作区一致；不得被重新确认旧内容。
4. watchdog 对普通 confirmed 行和 R2 行都只读验证，均不得后台自动二次 confirm；新编辑必须使读取中的旧验证失效。
5. 守卫：`node tests/test_status_watchdog.js`、`node tests/test_confirm_coordinator.js`；仅记录脱敏段号、保存/确认方式、状态和结果，不记录正文。

## E265 确认 watchdog 只读验证（2026-12-13，待真机）

1. 确认一个普通 confirmed 脱敏测试段，模拟或等待 late autosave 使读回状态晚到 edited；watchdog 应提示“确认状态未收敛”，保留当前内容并请求手动处理，不得自动二次 confirm 或伪造 confirmed。
2. 确认后在状态读取尚未返回时继续编辑或触发 clear；旧事务必须失效，不得弹出来自旧读取的冲突提示，也不得写入新内容。
3. 模拟状态读取失败，界面应提示读取失败并保留当前内容；pending 确认窗口内不得提前发出验证读取。
4. 守卫：`node tests/test_confirm_coordinator.js`、`node tests/test_status_watchdog.js`、`node electron/tests/workspace-contract.js`；仅记录脱敏段号、状态和结果。

## E266 多源状态投影的 pending 权威（2026-12-13，待真机）

1. 在脱敏测试文档中分别执行保存和确认，并让 `rowStatuses` / `listRows` / 单行缓存刷新延迟返回；读取开始后再建立 save/confirm pending。
2. pending 期间，非权威响应无论返回较低 rank 的 edited 或较高 rank 的 reviewer2，都不得覆盖当前操作状态；明确 ack/readback/用户操作仍可投影。
3. pending 过期后恢复服务端观察语义；保存成功本身不得被当作确认。筛选状态与整文档快照也遵守同一闸门。
4. 守卫：`node tests/test_status_authority.js`、`node tests/test_filter_runtime.js`、`node electron/tests/workspace-contract.js`；仅记录脱敏段号、来源、状态和结果，真实正文不得进入日志。

## E267 A→B→A 切行详情会话（2026-12-13，待真机）

1. 在脱敏测试文档中选择段 A，在详情读取尚未完成时切到段 B，再立即切回段 A；返回 A 必须发起新的详情读取，不得把未完成的 A 当作已加载。
2. 让新 A 响应先返回、旧 A 与 B 的响应后返回；当前编辑器和段详情缓存必须保留新 A，旧响应不得覆盖当前行或污染缓存。
3. 在同一行强制刷新以及切文档/清空工作区后重复检查；旧选择会话和请求必须失效，不得投影到新文档。
4. 守卫：`node tests/test_row_switch_orchestrator.js`、`node tests/test_segment_detail.js`、`node tests/test_filter_runtime.js`、`node electron/tests/workspace-contract.js`；仅记录脱敏段号、请求次序和结果，不记录正文。

## E268 TM/TB 行关联与请求生命周期（2026-12-13，待真机）

1. 在脱敏测试文档中让段 A、段 B 的 TM/TB 请求并发，B 先完成、A 后完成；A 的轮询在 A 完成前必须保持 pending，不得读取 B 的结果，A 完成后也不得覆盖 B 的分槽。
2. 在同一行强制刷新期间让旧请求迟到失败；旧 error/finally 不得写入新请求的错误状态或清除新请求 loading，新请求应独立完成。
3. 在长文档虚拟行上检查请求、结果和 `tm-hits` 事件均带显式 rowId；缺少 rowId 时必须拒绝，不得使用 rowNo-1 兜底。
4. 守卫：`node tests/test_hits_manager.js`、`node tests/test_filter_runtime.js`、`node tests/test_new_editor_hits.js`、`node electron/tests/workspace-contract.js`；仅记录脱敏段号、rowId、请求次序和结果，不记录正文或真实项目数据。

## E251 筛选与草稿数据源提示（2026-12-08）

1. 编辑一个段产生未写回草稿。
2. 应用筛选，筛选结果中的草稿行应显示“草稿”徽标。
3. 筛选摘要应显示“草稿 N 段按服务端内容”，不宣称草稿参与筛选。
4. 筛选结果集不因本改动改变；用户能辨认服务端命中与本地草稿差异。
5. 守卫：`node tests/test_filter_view.js`、workspace-contract。

## E252 添加术语 HTTP 500 诊断（2026-12-08，待真机日志）

1. 用 Ctrl+E 添加一个测试术语，记录 UI 错误与引擎页 console 的 `[serapi:term-add]` 行（不得记录真实术语正文）。
2. 用 Ctrl+Q 重试，记录对应 endpoint（`entries/create` 或 `terms/quick-add`）和 HTTP 状态/body 摘要。
3. 若 Ctrl+Q 返回空 body：空 500 应显示 `HTTP 500 · 空响应体`、空 409 显示「术语已存在」；带 `ErrorMessage`/`ErrorDetails` 的响应应显示服务端消息；非空非 JSON 响应只报 `HTTP <status>`。console 仍只有脱敏的 endpoint/status（不得出现 raw body 或 query）。
4. 对比 memoQ 网页版手动添加同一术语的 Network 请求：URL、Content-Type、表单字段、语言代码。
5. 确认是否仅某个术语库/只读库复现；在可写库成功添加一个测试术语。
6. 守卫：`node tests/test_term_add_diagnostics.js`（E388 空响应/409 行为由合成 fetch 覆盖）。2026-12-25 隔离 dev + 真实 memoQ 合成 `serapi_smoke_2500_zh-ja_tags.xlsx` 测试文档已验证真实 `/terms/quick-add` 成功路径与真实页面响应注错（空 500/空 409/显式 ErrorMessage/HTML 502/200 成功，5/5；见 `docs/SMOKE_RESULTS.md` E388 节）；memoQ 服务器自然返回的空 500/空 409 envelope 仍待真实故障窗口复现。

## E253 确认后自动进入下一段高亮/光标（2026-12-08，dev 已验证，待真机）

1. 长文档虚拟行中确认一段，自动跳到下一段。
2. 旧段高亮只应切换一次；不应出现 60ms 后回跳/多次滚动。
3. 自动跳转后编辑框 target 光标应保留；继续输入不应需要重新点击。
4. 连续确认 5 段重复检查；记录渲染/滚动次数与光标状态。
5. 守卫：`node tests/test_auto_advance_focus.js`。

## E254 加载完成后段列表/TM 不再重绘（2026-12-08，dev 已验证）

1. 长文档加载完成并选中一个有 TM 命中的段，等待 6s 让 TM 首批数据落定。
2. 使用 MutationObserver 观察 10–25s：`#segList`、`#hitList`、`#hitDetail`、`#hitFilters` 不应有 childList 变化；active 节点应保持同一对象。
3. 鼠标在段列表移动：不应触发 block 预加载或列表重绘，active 外层节点应保持。
4. 确认一段自动跳转后，等待 1.8s 再观察 4s：segList 不应再全量重绘，焦点保持。
5. 守卫：`node tests/test_stable_redraw.js`。

## E255 鼠标在段列表移动不再重绘（2026-12-08，dev 已验证）

1. 长文档加载完成，选中一段，等待 3–6s 稳定。
2. 鼠标在可见段列表上连续移动（跨 5–8 行），不点击、不滚动。
3. 期间 #segList 不应有 childList 变化，.seg.active 节点身份保持。
4. 点击/滚动时仍能按需加载 block；不得为了稳定而丢失跳转/滚动加载。
5. 守卫：node tests/test_stable_redraw.js、workspace-contract。

## E256 TM/TB 详情与相似句可读性（2026-12-08，dev 待观察）

1. TM 详情显示三段：有效的原文句段、TM 原文文本（内联新增红色、删除红色删除线）、TM 译文文本；Tag/换行结构差异有单独提示。
2. TB 术语、定义、例句字号与原文内容接近（clamp 13–18px），详情不溢出。
3. 相似句抽屉默认约 480px，候选原文/译文各两行可读；详情原文和译文上下排列，长文可滚动/展开。
4. 全程不改变插入/写回行为。
5. 守卫：`tests/test_hits_detail.js`、`tests/test_similar_view.js`。

## E257 详情字号/深色 diff/相似句默认布局/延迟刷新（2026-12-08，dev 待观察）

1. 设置 → 术语与记忆 → 详情字号 13–20px 可调；重启后保持；TM/TB 详情和相似句详情同步变化。
2. 深色（graphite）下 diff 使用低饱和背景+下划线，不再依赖红色文字；删除线仍可辨认。
3. 相似句首次打开默认宽约 600px（窄屏自动回退），横向列表/详情可见；复位后仍为横向。
4. 确认自动跳段后，在 1.5s 内把光标移到行中，后续详情刷新不得把光标拉回行首；失焦才算失败。
5. 守卫：ui-config/sidecar/settings/auto-advance tests + 人工观察。

## E258 符号术语高亮与 TM/TB 加载耗时（2026-12-08）

1. 原文/译文同为 `@inuwarai_123zxc`，TB 详情可见该术语；不按快捷键插入也应自动高亮。
2. dev 已验证：第 2 段 source/target 均出现 `@inuwarai_123zxc` 高亮和 `うぬぼれるな！`/`别自以为是了！` 高亮。
3. TM/TB 无命中 loading：选段立即发起 hits，不再等 readSegment/normalize；dev 复测目标 <500ms。
4. 仍有 3–4s 场景时记录冷启动首次 TM/TB 与切段后 TM/TB 的时间（ms），并记录 bridge/sidecar 阶段。

## E259 切段/自动跳段刷新与高亮抖动（2026-12-08，dev 待观察）

1. 选择段、确认自动跳段时，TM/TB 栏只出现一次 loading→内容，不应重复刷新。
2. 编辑区 term highlight 不应因 detail 失败/ambient 重绘而清空再闪。
3. 守卫：`tests/test_hits_select_start.js`；dev MutationObserver 记录 hits/code/detail 变更。

## E260 冷启动/切段 TM/TB 永久 loading（2026-12-08，dev 已恢复）

1. 冷启动第一段、频繁切段（含第 5 段）时，hitsLoading 必须最终结束；不得永久停在“正在读取记忆与术语”。
2. 守卫：`tests/test_hits_select_start.js`；Engine API 超时 `engine-api-timeout`；dev 复测 no1/no2/no5 分别约 56/912/472ms。
3. 若仍永久 loading，记录当前段号、`hitsLoadingKey`、`lastEngineEvent`（不含原文）。

## E261 R2 行编辑/确认写回（2026-12-09，待 2.3.2 Setup 复测）

1. R2 行编辑文本后 Ctrl+S，服务端文本应变化，行状态应变 edited；不能静默 no-op。
2. 确认后网页端写回应执行；等待后服务端内容与编辑器一致。
3. 只贴脱敏段号/状态，不贴正文。

## E262 网页端编辑/确认实时刷新（2026-12-09，待 Setup 复测）

1. memoQ 网页端修改/确认当前可见行，Serapi 编辑器文本和左栏应在秒级更新，不应必须切段。
2. 长文档、不滚动场景也要覆盖。
3. 若仍不刷新，记录是否有 Engine event、当前 rowId 和 row-content-updated。

## E263 长文档术语检测（2026-12-09，待 Setup 复测）

1. 长文档选段后 TB 命中/术语高亮应稳定；不能偶发空白或取错行。
2. 记录脱敏段号、命中数量、是否切换段后恢复。

## E264 切行草稿快照（2026-12-13，待真机）

1. 在脱敏测试段 A 输入文本或修改 Tag 后立即切到段 B，不等待 280 ms 防抖结束。
2. 返回段 A，恢复内容必须是 A 的输入时快照，不得混入 B 的正文或 Tag；状态不得因本地草稿保存而自动确认。
3. 同一段连续输入时只保留最新快照；切文档选择“保存草稿并退出”时同样不得串入新文档 DOM。
4. 守卫：`node tests/test_autosave_manager.js`、`node tests/test_document_switch.js`；仅记录脱敏段号、状态和结果，不记录正文。

## E269 文档切换 fallback rows 复用（2026-12-13，待真机）

1. 在脱敏测试文档中模拟或捕获前 8 次 `listRows` 尚未 materialize、随后 fallback 成功的打开过程；记录脱敏请求次数与结果，不记录真实 URL、GUID 或正文。
2. fallback 成功后，工作区必须直接使用该次明确 rows/total/docUrl 投影；`refreshWorkspaceFromEngine` 不得收到 `null` preloaded，也不得紧接着发出额外 `listRows`。
3. 确认打开的是目标文档、段数与行身份正确；不可用或切换序列过期时仍走原失败/取消路径，不得把空数组当成有效文档。
4. 有本地草稿时先分别覆盖“保存草稿并退出”和“强制退出”；fallback 只复用读取结果，不得新增服务端写回、确认或状态修改。
5. 守卫：`node tests/test_document_switch.js`、`node electron/tests/workspace-contract.js`；仅记录脱敏段数、请求次序和结果。

## E270 target 输入触发矩阵（2026-12-13，待真机）

1. 在脱敏测试段已有 TM/TB hits 时连续编辑 target，并在 Engine 页面观察请求；输入本身不得触发 `tmHitsReq`，不得清除前端 hits cache 或 Engine raw hits cache。
2. 输入停顿后，target-only 术语高亮、草稿快照、live QA、字数/行数限制和标点视图仍按原路径更新；dirty 与 localEditSeq 正常推进，locked/IME 组合输入不改模型。
3. 不新增服务端请求时，AR 继续根据当前 source 和已有 hits 本地生成；切行与显式强制刷新仍会重新校验 hits，不得被本项一并禁用。
4. 守卫：`node tests/test_editor_input.js`、`node electron/tests/workspace-contract.js`；仅记录脱敏段号、请求次数和结果，不记录正文、真实 URL 或项目数据。

## E271 术语修改的当前行局部失效（2026-12-14，待真机）

1. 在脱敏测试文档中段 A 有可见 hits、相邻段 B 已有缓存时，分别执行术语新增、编辑、快速新增和删除；四条成功路径都不得调用整文档工作区重建，当前行正文、选行和草稿保持不变。
2. 每次成功修改后，段 A 的旧 hits 立即可见地失效且不能插入；只重新请求段 A。段 B 的前端 hits cache 与刷新 timer 不得因 A 的术语修改被清空。
3. 在 Engine 页面核对当前行 `invalidateHits(rowNo,rowId)` 先于对应 `tmHitsReq`；不得为局部术语修改调用无 rowId 的全量 raw-hit 清除。旧请求的迟到响应仍不得污染新结果。
4. 守卫：`node tests/test_hits_manager.js`、`node tests/test_term_editor.js`、`node tests/test_filter_runtime.js`、`node electron/tests/workspace-contract.js`；仅记录脱敏 rowId、请求次序和结果，不记录术语正文、真实项目或 URL。

## E272 重复同形 Tag 原生 occurrence 与严格写回验真（2026-12-14，view 部分通过）

1. 在脱敏测试文档选择含重复同形但不同 output/NumID 的 Tag 段，记录段号、源 occurrence 次序和编号序列，不记录正文或真实属性值。
2. 通过 F9、整句命中和片段原子选区分别插入，网页端 pill 编号应与对应源 occurrence 一致；原文没有的 Tag 不得写入。
3. 保存后核对 PUT 与服务器 readback 的 Tag 数量、顺序、output/NumID 和完整属性；交换编号或篡改属性的合成 readback 必须失败，不得被排序语义比较掩盖。行 API 属性数组与 PM name-keyed object 必须仅在边界转换；view 在服务器响应后合并 PM 编号，direct 只能忽略响应缺失的编号字段，不得放宽顺序或属性验证。
4. 对无法唯一恢复的旧 token，确认写回在发送前拒绝、原因明确且草稿保留；不得回退 raw symbol 或猜测第一个同形 Tag。
5. 恢复测试段正文与状态。守卫：`node tests/test_tag_core.js`、`node tests/test_tag_identity.js`、`node tests/test_newline_write_attrs.js`、`node tests/test_editor_insert.js`、`node electron/tests/workspace-contract.js`；仅记录脱敏段号、编号序列、布尔结果和恢复状态。

## E273 Tag 规则局部视觉投影与性能（2026-12-14，待真机）

1. 在含多个 Tag 的脱敏测试段放置光标，分别新增、编辑、快速新增和删除颜色、占位、隐藏、粗体、斜体、下划线规则。
2. 规则保存后 pill 应立即正确显示；`data-tag-id`、canonical token、nativeRef、相邻文本节点和光标保持，不产生服务器写回或状态变化。
3. 纯样式规则保存的完整 `renderEditor()` 次数必须为 0，局部投影次数为 1；相同 token 重复投影复用 registry id，不重复 canonicalize。相对旧路径的整树渲染与 registry canonicalize 次数下降 100%，source 匹配只保留 workspace 决策与 bridge 原生引用验真。
4. 修改换行规则时允许走既有行结构投影，行数、Tag 原子性和写回语义不得改变；刷新后及切行返回仍显示正确。
5. 守卫：`node tests/test_tag_profile.js`、`node tests/test_tag_projection.js`、`node electron/tests/workspace-contract.js`；仅记录脱敏规则类型、调用计数和布尔结果。

## E274 F9 部分同形组、项目换行与明确副本（2026-12-14，dev view 通过，direct 待覆盖）

1. 在脱敏测试文档选择含 7 个同形 Tag 的段，只通过 F9 插入前 4 个。网页端与 Engine 编号必须依次对应原文前 4 个 occurrence；保存和确认都成功，readback 的数量、顺序、编号和完整属性一致，随后恢复原文和状态。
2. 将实际 `<br>` 规则只在当前项目设为换行。原文为 `<br> → mq:ch` 时连续两次 Enter，写回必须保持该顺序；第三次 Enter 必须追加明确 `<br>` 副本，不得重排前两项或伪造无模板换行。
3. 从有效原文 Tag 复制额外副本到译文，副本与首份共享完整原生键值但不消耗 occurrence；F9 仍只选择第一个未使用 occurrence。未知外部粘贴或无来源重复必须无编号、在 PUT 前拒绝并保留草稿。
4. 旧 `serapi:tagRules` 不得自动生效；只有点击“导入旧全局规则”后才复制到当前项目。纯样式保存的完整 `renderEditor()` 次数为 0，修改换行结构才允许完整重投影。
5. 恢复测试段正文与状态。守卫：`node tests/test_tag_write_plan.js`、`node tests/test_f9_occurrence.js`、`node tests/test_tag_identity.js`、`node tests/test_tag_profile.js`、`node tests/test_tag_projection.js`、`node electron/tests/workspace-contract.js`；仅记录脱敏段号、编号次序、PUT 次数、渲染计数和布尔结果。
6. 先载入带完整 output/NumID 的源详情，再触发行列表与后台弱快照；源文本、行结构和语义 token 不变时，可写回身份数量不得下降，F9 仍按原 occurrence 插入。真实源变化不得复用旧身份；仅弱证据时 F9 必须零 DOM 插入、零 PUT 并保留现场。direct 证据必须来自 Engine `writeSegment` 返回的 `direct:true`，仅激活相邻段但目标 view 仍挂载时不得记为 direct。守卫增加 `node tests/test_segment_detail.js`。

## E277 Tag 写回 memoQ 语义（弱编号/重复/外来 Tag 不阻塞，2026-12-14，dev 通过）

1. 弱快照段（源含多个同名同号弱编号换行 Tag）修复前写回被拒「Tag 无法唯一对应原文 occurrence」；修复后 Enter 加视觉换行再 Ctrl+S，写回必须成功、readback 校验通过、状态正常。只记段号、行数、pill 计数、toast 摘要，不记正文。
2. 外来 Tag：lintEngine 端到端（workspace → Engine `__mdLint`）对原文不存在种类的 Tag 必须返回「译文包含原文不存在的 tag」警告；写回本身不因此阻塞。
3. 实时 QA：真实页面 lintEngine 不再 missing-lint，段内 QA 警告（数字/tag/行长按现有规则）正常列出。
4. 恢复测试段内容（删除额外换行并保存），段号、行数、pill 计数与基线一致；恢复后正文仍需用户目检确认。守卫：`node tests/test_tag_identity.js`、`node tests/test_tag_core.js`、`node tests/test_tag_write_plan.js`、`node tests/test_newline_write_attrs.js`、`node tests/test_lint.js`、`node electron/tests/workspace-contract.js`。

## E275 F9 弱编号放行、写回不阻塞与换行规则内部名匹配（2026-12-14，dev 部分通过）

1. 在含弱快照 Tag（已绑定源 occurrence、output/NumID 未载入）的脱敏段，修复前记录 F9 toast「Tag 原生编号尚未载入，请等段详情加载后重试」与零插入、写回发送前拒绝与零 PUT；修复后 F9 插入成功且 token 保留完整 nativeRef，写回预检不再以缺编号单独阻塞。段号、toast 文案、pill 计数、有无 PUT 只记脱敏值。
2. view 写回 readback：期望编号为空而服务端补发同一语义身份编号时必须接受；期望有编号而服务端缺编号必须拒绝；direct 的 `allowMissingNativeIds` 例外不变，顺序、canonical identity、完整原生属性始终严格。
3. 项目规则 pattern=`<br>`、分类换行保存后，编辑器 pill 不得消失、单行段源行不得碎化；换行规则只按 Tag 内部名匹配，颜色/隐藏等视觉分类保留显示文本匹配。测试规则清空后段恢复原显示。
4. 恢复测试段内容、草稿与项目规则（rules/deleted 归零）。守卫：`node tests/test_f9_occurrence.js`、`node tests/test_tag_core.js`、`node tests/test_tag_profile.js`、`node electron/tests/workspace-contract.js`；仅记录脱敏段号、toast 文案、计数和布尔结果，不记录正文、真实 URL 或项目数据。

## E276 Enter 拦截真实路径、写回 nodeType 与规则显示名称（2026-12-14，dev 部分通过）

1. 修复前记录：真实打字路径 keydown 目标是 `.b-target-editor`（contenteditable 在行容器根），Enter 未被拦截；浏览器 insertParagraph 分段（行数 +1、行内 `<br>` +1、光标元素级漂移），模型完全未更新；随后 Backspace/写回连锁错乱，Ctrl+Enter 写回报 `write ERR Cannot read properties of null (reading 'nodeType')`。记录器只记按键类型、行数/br 计数、光标节点类型，不记正文。
2. 修复后 dev 复测：编辑器根派发 Enter，状态栏「已插入第 N 行」，DOM 行数 +1、`<br>` 计数 0、模型行与 DOM 一致；新空行行首 Backspace 合并回原行数，光标落回上一行文本节点；`isComposing` 的 Enter 不拦截（留给输入法提交组词）。
3. 写回：Ctrl+Enter 不再出现 nodeType 空指针，推进到 token 绑定层；本段源换行 Tag 弱编号（同名同号）触发「Tag 无法唯一对应原文 occurrence」，属独立未闭环问题（见 BUGS）。
4. 点源文 br pill 新建规则：显示名称由 `<br>` 改为 `br`（剥 `#NumID` 前缀与尖括号）；pattern 仍自动填内部名，定位语义不变。
5. 恢复测试段规则与状态。守卫：`node tests/test_editor_actions.js`、`node tests/test_tag_core.js`；仅记录脱敏计数、toast 文案与布尔结果。

## E278 Tag 规则两层模型与具体身份绑定（2026-12-15，dev 通过）

1. 打开含 `mq:rxt` 家族多种显示内容的脱敏段（段内既有 `<br>` 又有其他内容的 rxt Tag）。点 `<br>` pill → 未命中（出厂无 `mq:rxt` 规则）→ 新增表单预填内部名与显示内容条件；保存为本项目换行规则后，只有 `<br>` 内容的 Tag 变成视觉换行，其他显示内容的 rxt Tag 仍显示为 pill（修复前：全家族被改分类，19 行末尾 Tag 被误识别）。只记段号、pill 计数、布尔结果。
2. 规则列表显示「全局 / 项目」来源标识；点 mq:ch 换行 pill 命中出厂规则 → 编辑保存回全局层；项目层可用同 id 规则覆盖、deleted 禁用全局规则。
3. 旧 `serapi:tagRules` 首次启动自动并入全局层（幂等），原 key 保留；「导入旧全局规则」按钮已移除。
4. 新增规则可选保存到全局或本项目；未识别项目时强制全局。表单按分类显隐：换行无颜色/图标/字数字段；颜色类才有颜色/关闭模式；变量类才有字数/行数/计入限制。
5. 弹层双 Tab：「Tag 规则」「字数限制」，点 pill 进来落在「Tag 规则」；字数限制保存行为不变。无命中规则的 Tag 投影仍为 `#编号 + 键值`，F9 插入与写回不受影响。
6. 恢复：删除测试规则，段内显示与基线一致。守卫：`node tests/test_tag_profile.js`、`node electron/tests/workspace-contract.js`；仅记录脱敏段号、计数和布尔结果。

## E279 emoji 写回与 Ctrl+A 全选删除（2026-12-15，dev 通过）

1. emoji 写回：真实文档 533 段尾部插入非 BMP 字符（😱 U+1F631），Ctrl+S。修复前：memoQ 服务端整个 PUT 400（`symbols[122]` 无法转 `System.UInt16`）；修复后：toast「已保存当前段」，代理对按 UTF-16 码元拆两个 symbol，写回与 readback 校验通过。随后删除该字符再保存恢复原状。只记段号、字符码点、布尔结果。
2. 全选删除：编辑器内 Ctrl+A（真实 keydown 目标是 contenteditable 根）+ Backspace。修复前：内容删光但 37 个换行行残留；修复后：折叠为单一空行（换行 Tag 与普通 pill 一并删除），Ctrl+Z 一步恢复到基线（行数/文本长度/尾部码点完全一致）。
3. 附带修复：Ctrl+A 门 `targetElementOf(event.target)` 对编辑器根恒为 null（真机拦截从未生效，走浏览器默认选择），改为回退 selection 锚点解析，与 Enter/Backspace 分支同策略。守卫：`node tests/test_target_edit.js`、`node tests/test_editor_actions.js`、`node tests/test_newline_write_attrs.js`；仅记录脱敏计数与布尔结果。

## E280 草稿恢复保护、baseTgt 基线与脏行补丁守卫（2026-12-15，dev 通过）

前置：dev 实例（`SERAPI_REMOTE_DEBUG=9224`）+ 专用测试文档（2500 段虚拟文档）。只记段号、布尔结果与脱敏片段。

1. 修复前证据（同环境同流程）：
   - 段 12 详情未载入前打字立即切走 → localStorage 草稿 `baseTgt` = 用户首击文本（含用户新输入），与服务器版本必不等 → 恢复时必走「不一致未自动覆盖」拒绝分支。
   - 段 5 打字后切走（行保持 dirty）→ 远程修改该段服务器文本并刷新行缓存 → 轮询补丁路径把列表行/模型刷成服务器文本（用户文本从模型消失，只剩 DOM 与草稿），再切回即屏幕被服务器文本替换。
2. baseTgt 修复后：同样快打字流程 → 草稿槽无退化草稿（详情未载入时拒绝落盘）；详情晚到时 `localEditing` 分支补记 `_serverTgt`，后续草稿 `baseTgt` = 服务器基线（不含用户输入）。
3. 脏行守卫修复后：段 7 打字 → 切段 6 → 远程改段 7 服务器文本 → 等轮询（对照：同窗口干净段 6 的远程修改正常被补丁到列表，证明轮询在跑）→ 段 7 列表行与编辑器仍显示用户文本、草稿完好；修复前对照中同操作会把段模型刷成服务器文本。
4. 守卫：`node tests/test_persistence_core.js`、`node tests/test_segment_detail.js`、`python tests/test_draft_restore_guards.py`；全量 `python tests/run_all.py --full` 136/136。
5. 待真机补充：恢复成功后的行在整快照替换路径（非虚拟短文档）上的行为与「未收敛 + 本地草稿」提示文案，用户日常环境复核。

## E281 编辑器确定性滚动：reveal 兜底、scrollTop 保留、视口稳定（2026-12-15，dev 通过）

前置：dev 实例（`SERAPI_REMOTE_DEBUG=9224`）+ 专用测试文档。只记段号、布尔结果与脱敏计数。

1. 修复前证据（代码级 + 同环境录制）：
   - 目标行祖先链为 `.target-text → .b-target-editor`（无 `.code-row`），`focusTargetLine`/`placeCaretInTarget`/F9 的 `closest('.code-row')` 恒 null → `revealCodeRow` 死代码；录制证实 Enter/退格路径无 JS 滚动调用。
   - `renderEditor` 的 `$("#codePane").innerHTML = ...` 整体替换使 scrollTop 归零且从不恢复，同段重渲染后 reveal 把编辑行钉在视口顶（用户报「退格逐按上爬、顶在头上」）。
2. 修复后（dev 真机，42 行段）：
   - Enter 跟滚：光标在第 20 行（视口外下缘，scrollTop=0）按 Enter×2 → scrollTop=123，与 reveal 公式 `rowBottom − clientHeight + 8` 精确吻合，新行进入视口。
   - 纯删字稳定：末行退格删字（行数不变）逐按记录，scrollTop 完全不动。
   - 行合并：空行连续退格合并（行数 69→62），scrollTop 随内容缩短底部跟随，光标行视口下缘恒等于 reveal margin（−8px），不再钉在头顶。
3. 守卫：`node tests/test_editor_render_guard.js`、`node tests/test_editor_insert.js`、`node tests/test_target_caret.js`、`node tests/test_editor_input.js`（行为）；`python tests/test_e281_caret_scroll.py`（仅 F9 reveal/接线结构静态）；全量 `python tests/run_all.py --full` 183/183。
4. 待真机补充：用户日常文档（行内 tag 药丸、真实换行段）上复核手感；`overflow-anchor: none` 对轮询整段替换时阅读位置的影响。


## E282 TM/TB 命中面板虚假空态与反复横跳（2026-12-15，dev 通过）

前置：dev 实例（`SERAPI_REMOTE_DEBUG=9224`）+ 专用测试文档（2500 段虚拟文档）。只记段号、布尔结果与脱敏片段。

1. 修复前证据（MutationObserver + renderHits 包装 + `window.hits` 赋值陷阱三重记录，同环境复现）：
   - 段 5 → Ctrl+Enter 自动前进段 6：命中 780ms 返回并渲染 7 条后，约 900ms 时面板被画成「当前段没有记忆或术语命中」且持续（段 6 明明有 7 条命中）；再点段列表或稍候自动刷出。`hits` 赋值陷阱捕获调用栈：`segment-detail.js:86 ctx.hits = []`（detail 重载起点清空）+ `app.js:92` ambient `renderHits()` 把空态画上屏。
   - `applySnapshot`（周期 listRows 刷新 5984 行）第 806 行无条件 `hits = []`：快照不带 hits 字段的同文档刷新同样制造空态，是「时不时消失、出现」的第二来源。
   - 滚动段列表期间 `hits` 零赋值（纯渲染层问题由签名守卫挡住，非横跳来源）。
2. 修复后（dev 真机）：段 6 输入 → Ctrl+Enter 自动前进段 7，9 秒观察窗内 MutationObserver 零「没有记忆或术语命中」记录，面板稳定显示段 7 真实命中（TB×2 + TM）。
3. 同一 PR 附带：后台刷新失败不再写全局错误条/整面板重建（旧命中原位保留，auto-refresh 自然重试）；AR 行 hitDomKey 去 tgt（编辑时不再整行重建闪烁）；docChanged 与窗口滑动路径显式负责命中作废与重载。
4. 守卫：`tests/test_segment_detail.js`、`tests/test_filter_runtime.js`、`tests/test_engine_generation_guards.js`、`tests/test_hits_core.js`（行为）；`tests/test_e282_hits_pane.py`（真实 sidecar `_workspace_normalize` 断言无 `hits` 字段 + engineSync hitsCache/hitsManager 接线）；全量 `python tests/run_all.py --full` 183/183。**2026-12-25 E389 已修：normalize 快照省略 `hits`，真实同文档全量快照不再清空命中；真实 memoQ/安装版待真机复测。**
5. 待真机补充：用户日常长文档（真实 TB/TM 混合负载）上复核滚动段列表时面板是否还有视觉闪烁；慢网络下骨架展示时长观感。


## E283 写回后内容保护：写回权威三路与 IME 守卫（2026-12-15，dev 通过）

前置：dev 实例（`SERAPI_REMOTE_DEBUG=9224`）+ 专用测试文档。只记段号、布尔结果与脱敏片段。P0-03 不丢译文。

1. 用户反馈（自然发生路径，未在 dev 复现）：编辑并确认后回看之前的行，总有些行漏掉最后输入的一个标点/字/词——最终版本疑似被旧副本顶掉。
2. 机制与修复（不变式：写回成功且用户未再编辑时本地即权威；不一致的远端 tgt 一律拒绝覆盖，收敛后恢复）：
   - `saveCurrentSegment` 写回成功后置 `_localWrittenTgt` 权威标记；
   - 远端行内容推送 `applyRemoteSegment`：分歧保留本地 + 一次性告警 + 收敛（含 early return 前的一致推送）解除权威；
   - 周期 listRows 虚拟补丁同一道闸；
   - 回看 detail 合并同闸：分歧时剥离 tgt 四件套保留本地，一致则收敛解除；
   - `editor-actions`：Ctrl+Enter/Ctrl+S 在 IME 组合期间不写回，记意图于 `compositionend` 后补执行，Escape 取消合成时清除意图。
3. dev 复验（合成探针 + 真实函数）：
   - 段 6 真实写回后 `_localWrittenTgt` 置位；真实 `applyRemoteSegment` 分歧推送 → 本地保留、权威保持、告警标记；一致推送 → 权威解除（修复 early return 顺序后复测通过）。
   - IME 守卫离线确定性验证：组合期 Ctrl+Enter/Ctrl+S 不写回，`compositionend` 补发对应动作，Escape 丢弃意图（`tests/test_editor_actions.js`）。
   - 对照实验（修复前代码路径同环境）：合成按键非 IME 输入确认后 24s + 回看文本稳定——非 IME 路径无回退，用户场景嫌疑集中在 IME 竞态与 memoQ 原生 autosave 晚到副本。
4. 守卫：`python tests/test_e283_write_guards.py`；`node tests/test_editor_actions.js`；全量 `python tests/run_all.py --full` 140/140。
5. 待真机补充：**用户日常项目自然复核**——确认后回看文本是否仍丢字；toast「远端副本与本地写回不一致」出现的频率与场景（若频繁出现需追查 memoQ 副本滞后时长）。


## E284 IME 组合中编辑器保护（2026-12-16 dev CDP IME 路径通过，物理 IME/安装版待）

登记既有事实：组合状态跟踪（仅目标编辑器 compositionstart 置位、compositionend 复位）；当前段组合期间远端更新推迟到 compositionend 重放；周期补丁跳过当前组合段；detail 合并视组合中为 localEditing（元数据-only）。守卫：`tests/test_editor_input.js`（组合状态机）。
待真机补充：2026-12-16 dev `Input.imeSetComposition` 通过：`compositionstart` isTrusted、target 为 `.b-target-editor` 根、`editorInput.isComposing()===true`、`_dirty/_userEdited===false`，空文本取消后 composing/preedit 复位。物理系统 IME 与安装版复测仍待；合成事件仍不作为物理输入法通过。

## E285 确认后状态不抖动（2026-12-15，dev 守卫通过，安装版复核待补）

登记既有事实：row-action-ack 只收敛不倒退（匹配未决 pin 状态或不低于当前等级才应用；迟到低等级 ack 不改状态、不动保护窗）；`statusAuthority.begin` 不缩短既有保护窗。守卫：`tests/test_engine_events.js`、`tests/test_status_authority.js`。
待真机补充：安装版复核确认 ack 方向与保护窗在自然使用下的表现。

## E286 mq:ch 段写回不因「无可见换行模板」被拒（2026-12-15，dev 通过，P0-06）

登记既有事实：引擎把原文 mq:ch 折叠成裸换行 run、写计划源侧恒为空时，无模板换行保持传输级 `{t:"newline"}` 由桥接按原文 symbol 有序恢复（兜底合成）；规则换行 Tag 无源 occurrence 保留自身身份写回；对齐空行本就不产生尾部换行，Enter 仍生成真实换行 Tag。守卫：`tests/test_tag_write_plan.js`、`tests/test_newline_write_attrs.js`。
待真机补充：direct／安装版写回复核。

## E287 弱编号同名同号多匹配不拒绝写回（2026-12-15，离线+干跑通过）

登记既有事实：ref.symbol 已证内容一致时任一匹配等价；Enter 产生的 copyOfSource 副本、坐标错位、陈旧 ref 均优先未消费匹配、耗尽后重复末位。守卫：`tests/test_tag_identity.js`。
待真机补充：用户 Ctrl+S 场景复测。

## E288 整快照替换保护本地编辑态（2026-12-15，页面内模拟通过）

登记既有事实：刷新路径替换前按 key 捕获本地编辑态（脏行/写回权威行，跳过干净行与虚拟占位行）并尽力落盘草稿，替换后恢复到新段对象（tgt 三件套 + `_dirty/_userEdited/_localEditSeq/_serverTgt/_localWrittenTgt`），缺失行静默跳过。守卫：`tests/test_local_edit_state.js`、`tests/test_e288_apply_snapshot_local_edits.py`。
待真机补充：用户真实文档复核；非虚拟文档窗口滑动路径（applySegmentWindow/loadMoreSegments）同族替换风险另列已知项，不在本登记范围。

## E289 草稿提示诚实化（2026-12-16，#159 已合入，安装版复核待补）

登记既有事实：仅真实编辑过的行才提示有草稿；未编辑仅切走不再误报。守卫见对应 PR 模块测试。
待真机补充：安装版日常复核。

## E290 切走前收编 DOM 未同步文本（2026-12-16，CDP 证据，真实 IME 复测待做）

登记既有事实：`selectSegment` 冲刷前 `editorInput.reconcile(previous)`；editor-input focusout 捕获阶段收编（浏览器在 focusout 与 click 间丢弃组合）。CDP 证据：切走后 dirty=true、文本保留。守卫：`tests/test_editor_input.js`、`tests/test_e290_reconcile.py`。
待真机补充：真实输入法（保持转换中切走再点回、打完字直接切走）复测。

## E291 renderEditor 重建期间 focusout 不收编（2026-12-16，dev CDP 证据）

登记既有事实：修掉 E290 引入的「renderEditor 重建 DOM 时 focusout 收编顶回模型」回归。守卫：`tests/test_e290_reconcile.py`。
待真机补充：真实文档复核。

## E292 跨行删除合并与全删坍缩（2026-12-16，dev CDP 证据）

登记既有事实：跨行选中删除连 Tag 一起删；行首退格删换行合并后光标落合并行行首，连续删换行一键到底；Ctrl+A 全选退格整段坍缩。守卫：`tests/test_e290_reconcile.py` 及编辑器相关测试。
待真机补充：真实文档复核。

## E293 Tag 徽章文本污染修复（2026-12-16，dev CDP + smoke-p0 9/9）

登记既有事实：编辑器文本以 pill-aware 干净文本与令牌为权威；reconcile/写回 changed/草稿落盘均不含 Tag 徽章装饰；旧污染草稿恢复与 E283 分歧按 runs 推导的干净文本自愈。CDP 实测：修复前未编辑行 reconcile 误收编置脏；修复后同一探针不再置脏。守卫：`tests/test_editor_input.js`、`tests/test_persistence_core.js`、`tests/test_local_edit_state.js`、`tests/test_e288_apply_snapshot_local_edits.py`。
真机补充：699/703 拒绝/确认状态流用户复测通过（2026-12-16 用户确认）。

## E294 detail 干净文本基线（2026-12-16，#182 + ADR-0013，离线守卫通过，待真机）

根因（#182）：sidecar `_workspace_normalize_segment` 的文本投影把每个 tag 序列化成 `[label]`（如 `[br]`），与列表行 `plainText`、编辑器 `cleanLines` 口径不一致；打开有 tag 段的 detail 后 `seg.tgt`/`_serverTgt` 被 `[label]` 版本覆盖，未编辑切走 reconcile 必误置脏 → 「该段有草稿」+ 切换文档弹窗。
根因补齐（ADR-0013，C 类）：#182 后仍有三处 model/DOM 基线不一致：① 换行 Tag 只在 workspace 行投影中形成行边界，sidecar/摘要文本不拆行；② sidecar `src`/`tgt` 仍截断 240 字符，而同一次返回的 lines/runs/DOM 是全文；③ engine-sync 周期 listRows 补丁把 plainText 摘要直接覆盖 `seg.tgt/src`。结果含 `mq:ch`/项目换行 Tag 或长段仍被误置脏。
修复：workspace-tag 新增唯一 `projectSegmentText` / `cleanText` / `tokensToCleanText` 投影（`tag-render.js`）；`applySnapshot`、`mergeVirtualRows`、segment-detail detail 到达、engine-sync 周期/远端补丁、local-edit-state、persistence-core 草稿恢复共用；模型文本全文保留，sidecar 摘要仅展示/兼容；draftKey/srcLen 用 `_legacySrcLen` 兼容旧草稿（不新增 localStorage key、不迁移 schema）。
守卫：`tests/test_clean_text_projection.js`、`tests/test_segment_detail.js`、`tests/test_filter_runtime.js`、`tests/test_workspace_lines.py`、`tests/test_local_edit_state.js`、`tests/test_persistence_core.js`、`tests/test_e288_apply_snapshot_local_edits.py`。
待真机：真实文档（含 tag/换行 Tag 段与 >240 字符长段）切走无草稿误报、切换文档无拦截；2.3.6 时代旧污染 baseTgt 草稿可能触发一次假冲突提示，恢复并重存后自愈；旧草稿在 `_legacySrcLen` 兼容下仍可恢复。
安装版只读复测（2026-12-16）：选中含多行/多个 Tag 的长段，detail 读取成功（detailLoaded=true）；切走再切回后 dirty/userEdited=false、无草稿弹窗、草稿数不变；未写回。E294 detail 到达/切段路径只读验证通过，完整构建验收仍待补。

## E295 TM/TB 快速切段冷查询（2026-12-16，离线守卫通过，待真机）

根因：`loadHitsForSegment` 前台路径无条件 `invalidateHits([no,key])`（条件含 `!background`），把 prefetcher 刚暖进 bridge 60s raw 缓存的邻居行删掉，每次选择都退化为对 memoQ 服务器的冷 `/rows/<id>/hits` 查询（数秒）。
修复：invalidate 只随 force/invalidate（远端内容变化全量失效、术语变更强制重取保留）；新鲜度由工作区缓存 150ms stale-while-revalidate 与 auto-refresh 兜底。守卫：`tests/test_hits_invalidate_policy.py`。
待真机：快速切段 TM/TB 应在 raw 缓存命中时亚秒返回；他人编辑 TB/术语后 60 秒内选择的命中新鲜度观察。
补充验证（2026-12-16，dev CDP 合成 mock 计数探针）：连续 3 次普通选择（含缓存命中路径 + 150ms 重验定时器窗口）`invalidateHits` 调用 0 次、`tmHitsReq` 3 次——守卫如实生效；残留慢读为冷行对 memoQ 服务器的真实查询耗时（4s 超时预算 + 最长 6s 轮询），非失效抖动。

## E296 当前行高亮/视口稳定根因修复（2026-12-16，dev CDP 复测通过，待真机）

根因：#168 拆分第二批把 target-selection 的 create 实参误写 `$, $, esc`（`$$` 漏传），`markTargetLine` 抛 `$$ is not a function`——`state.currentLine` 永不更新：点击/方向键高亮不跟随（Bug 2）；删除类 input 事件 target 为 contenteditable 根，`editor-input.handle` 回退到失步 currentLine=行 0，`revealCodeRow` 把 scrollTop 拉到 0（Bug 1 跳视口）。
修复：补传 `$$`；`handle` 行解析对齐兄弟处理器（事件目标 → 选区锚点 → 回退行 → currentLine）。同族：engine-sync 远端规范化序号 ReferenceError → 计数器收归模块私有；segment-select 删三处死解构。
CDP 实测（合成引擎，全合成数据）：修复前点击行 12 后 currentLine 仍 0、退格后 scrollTop 286→0；修复后点击即写 currentLine=11、高亮跟随、退格视口稳定。
守卫：`electron/tests/module-wiring-contract.js`（27 个 create 调用点接线校验；回退笔误→红→恢复→绿实证有效）。
待真机：真实文档点击/方向键高亮跟随；长段中段删字视口稳定；多行 MT 段（含换行 pill）下移动光标高亮逐行跟随；引擎推送行内容更新后远端副本正常归一化（E296 同族 flush 修复观察）。

## E297 段内吞字结构性修复——渲染前收编不变式（2026-12-16，dev CDP 修复前 FAIL / 修复后 PASS，待真机）

背景：用户实测 2.3.6「同一段内打字、往下编辑、回头发现上面有一两个字被吞，过程中没有切段」。
根因：两条互补缺口——① `editor-input.handle` 行未解析时 `if (!el) return` 早退，该次输入的 DOM 文本游离在 model 之外（`_dirty` 闸同样看不见）；② 任意 `renderEditor`（Enter 切段用旧 model 拼接、F9/插入 TM、远端状态推送、采用相似句等 20+ 调用点）销毁整幅编辑 DOM 并按 model 重建——model 缺字即吞字。
修复（不变式：**销毁 DOM 前，当前段 model 必须是 DOM 的完整投影**）：renderEditor 开头加守卫——仅当编辑器持有焦点/选区监护（用户正在此段编辑）时先 `editorInput.reconcile` 收编 DOM→model；采用相似句/拒绝/复制原文等有意替换走按钮点击，焦点不在编辑器，天然跳过。IME 合成期间 DOM 含未提交 preedit，推迟渲染置 `_deferredRender`，compositionend 重放（与 E284 `_deferredRemote` 同族）。`handle` 移除早退（model 从整幅 DOM 重建与 el 无关；el 只用于视口稳定/高亮根，均容忍空值）。
CDP 实测（合成 mock）：行 5 注入游离 DOM 文本（model 不知情）→ 强制 renderEditor。修复前 DOM 与 model 双双丢失（FAIL）；修复后守卫收编，DOM/model 均保留（PASS）。E296 探针合并后代码复跑无回归。
待真机：真实文档长段内连续输入 + Enter 建行 + F9 插 tag 组合操作后逐行核对无丢字；IME 转换中按 F9/收到远端推送后 preedit 保留观察。
E299 修正：本守卫的适用域收紧为“同段 DOM 且 model 自上次渲染未变”，详见下方 E299。

## E298 草稿三态恢复对话框（2026-12-16，dev CDP 端到端 PASS，待真机）

背景：用户决定（grilling Q1–Q4 全答）草稿机制改为「崩溃日志」语义：Ctrl+S 真实写回不变；切段只存本地草稿绝不写回；**不再自动恢复**——进入有草稿的段时弹三态对话框（恢复草稿 / 丢弃草稿 / 稍后决定），逐行比对服务器当前与本地草稿（差异行高亮），由用户显式决定。彻底解决 E280 族「自动恢复顶掉编辑版本」的吞字根因。该语义由 ADR-0015 固化（ADR-0011 已 superseded）。
实现：新模块 `draft-restore.js`（DOM 注入式 overlay，复用 confirm 样式族 + 专用双栏 diff 样式）；`segment-detail` detail 到达路径 `restoreDraft` 自动恢复改为 `markDraftPending`（挂标记 + 弹窗）；`planDraftRestore` 冲突判定返回完整载荷（决策语义不变）；恢复应用收归 `applyDraftPayload`（含 E280 编辑保护门标记 + statusAuthority 清除）；Escape 走 overlay-bindings。
CDP 端到端（合成 mock）：段1 打字 → 切走存草稿 → 重载工作区页（模拟重启）→ 再选段1 → 对话框弹出（标题/双栏/差异高亮齐全）→ 点恢复 → model+DOM 含草稿文本、_dirty/_userEdited 置位、标记清除。PASS。
待真机：真实文档崩溃恢复全流程（杀进程→重启→进段→比对→恢复/丢弃两个分支）；冲突场景（服务器版本已变）对话框双栏正确显示；「稍后决定」后再次进入该段会重问。

## E299 渲染前收编守卫回归——跨段串文与 Enter 建行回滚（2026-12-16，dev CDP 修复前 FAIL / 修复后 PASS，待真机）

背景：用户 dev 实测确认/自动前进或上下键进入下一段后，上一段译文串进下一段；下一段 Enter 无法建行（状态栏仍显示“已插入第 2 行”）；上一段只有一行且无换行时更易复现。

根因：E297 的 `renderEditor` 渲染前收编守卫只判断“当前段 + 编辑器有焦点/选区监护”：① 未校验编辑 DOM 的 `#editorKey` 是否属于当前渲染段——段间自动前进/上下键跨段时，上一段 DOM 被 `editorInput.reconcile` 收编进下一段模型（串段并置脏）；② 未区分“DOM 单方面领先 model”（IME preedit、遗漏 input）与“程序化 model 更新后旧 DOM 落后”——Enter/合并行/撤销/清空/复制原文/采用相似句/多行插入等先改 model 再调用 `renderEditor`，旧 DOM 反向覆盖 model，新行被回滚。

修复：`editor-render` 仅在 `#editorKey === seg.key`（DOM 确属本段）且 model 文本自上次渲染后未变时，才允许 DOM→model 收编；每次渲染后将 model 基线记入模块内 `WeakMap`。model 有意更新的路径以 model 为权威；同段 DOM-only 输入仍收编；合成期间仍推迟渲染。未改写回/确认/IPC/存储语义。

最小验证（dev CDP，2500 段测试文档，`engine-listRows`）：

1. 段 6 单行：聚焦行尾按 Enter。修复前 `modelLines=1/domLines=1`、dirty=true、状态栏“已插入第 2 行”；修复后 `modelLines=2/domLines=2`，focus 仍在编辑器。
2. 段 3 单行段：聚焦行尾按 ArrowDown 到段 4。修复前段 4 的 model/DOM 均等于段 3 的译文、dirty/userEdited=true；修复后段 4 保持自身译文、dirty=false，随后 Enter 可建第 2 行。
3. 两轮测试后 reload 丢弃本地修改并回到原段 119；测试段 3/4/6 无草稿残留，未写回服务器。

守卫：`tests/test_editor_render_guard.js`（修复前旧代码 FAIL：model-authoritative render 触发了 reconcile；修复后 PASS；段间 stale DOM 不触发收编；同段 DOM-only 仍收编）；E290/E297 既有测试保持。

待真机：真实文档确认后自动前进、上下键跨段、Enter 建行、合并行、撤销、Ctrl+A 清空、复制原文、采用相似句、多行 TM 插入逐项复核；P0-03 不丢译文、不串段。

## E300 Tag pill 长文本显示限长（2026-12-16，离线守卫通过，待真机/构建目检）

背景：用户确认 Q1。译文内联 Tag 的长 URL 会把 pill 撑得很长；现有 `tagValueOf` 只对 attrs 值截 48 字符，fallback/组合值不截断，短显仍可能显示 48 字符值。

修复：非闭合 Tag 的 pill 正文在长显模式最多 32 个 Unicode 字符、短显最多 8 个；超出保留前 `max-1` 个字符并追加 `…`。完整标签保留在 `title`/`data-label`，规则投影刷新同步使用同一规则。闭合 Tag 按 `UI_TAG_SPEC` 保留完整可见身份；hidden 规则保持既有缩写。只改显示投影，不改 token、复制、写回、`data-tag-id`/`nativeRef`；源/译编辑器使用同一规则。

守卫：`tests/test_tag_label_limit.js`（长/短模式、完整 title/data-label、闭合 Tag、`tagValueOf` 既有契约、tag-projection 与 app shell 透传）。

待真机/构建目检：在真实文档选含长 URL Tag 的段，检查源/译 pill 不再撑长、长显 32 / 短显 8、悬浮/`title` 与 `data-label` 为完整标签、闭合 Tag 仍完整；修改 Tag 规则并刷新投影后同样生效；复制/写回/确认内容不变。

## E301 折行内视觉行显式落点 + 跨行 DOM hit-test + 纯 Tag 行 atStart/x 定位（2026-12-16，离线守卫 + dev/安装版只读复测通过，待真机构建）

背景：用户确认 Q2/Q5（视觉 x / 浏览器 hit-test 落点），Q6 锁定范围：只改 target 编辑区上下键与程序化落点，不改 Home/End、Enter/Backspace、source 只读栏、跨段切换语义。问题 3 在 E299 修复后不再复现，已关闭。

根因：旧上下键处理器跨目标行时用文本 offset 落点；`caretOffsetAtViewportPoint` 的 `Range.toString()` 把 tag pill 文本算进长度，而 `placeCaretInTarget` 只遍历无 pill 文本节点；`focusTargetLine` 对纯 Tag 行无视 atStart 总落行尾。折行/空行/纯 Tag 行因此出现落点错位与视觉跳动。

原生验证：Q5 允许在原生落点异常时回退。合成 Electron 45.5.0（Chromium 156）实测：空行 ArrowDown 会跳过只含 `contenteditable=false` pill 的行，直接到下一文本行；纯 Tag 行加尾部 `<br>` 时原生落 pill 后，加前导锚点才落 pill 前。后续复测又确认：折行内行末的单 pill 视觉行同样会被原生跳过，原生会落到后文可编辑行并触发 caret reveal 跳到段末；Q5 预设回落因此扩展到折行内所有视觉行。

修复：折行内视觉行 ArrowUp/ArrowDown 由 `moveVisualLine`（相邻视觉行 y 用 `caretRangeFromPoint` + pill 边界归一化）显式落点，不再交还 Chromium；首/末视觉行再跨目标行用 `focusTargetLineAtX`，段边界再切换相邻可见段。移除 `caretOffsetAtViewportPoint`/offsetAtPoint 路径；纯 Tag 行 `placeCaretInTarget` 按 offset 0 落行首、其他落行尾；`focusTargetLine` 的纯 Tag 行 atStart 改按行首。`caretTextOffset` 保持旧语义供 Backspace 等路径。

守卫：`tests/test_target_caret.js`（pill x 归一化、纯 Tag 行 start/end、折行视觉行 hit-test、软换行视觉行/x 亲和）、`tests/test_e301_arrow_caret.py`（仅 panels deps 接线；行为由 `tests/test_target_caret.js` 覆盖：折行视觉行 hit-test/x 亲和/pointer+Home 提示/跨行 focusLineAtX/keydown handler）；`electron/tests/workspace-contract.js` 改为校验 `caretRangeFromPoint`/`placeCaretAtPoint`。

dev 只读复测（2026-12-16，重载加载 #192 + follow-up）：选中含空行→纯 Tag 行的干净段后，ArrowDown 从空行进入纯 Tag 行，选区落在该行元素 offset 0（pill 前），`currentLine` 跟随；`focusTargetLine(..., true)` 落 pill 前、`(..., false)` 落 pill 后；切走/切回其他干净段后 dirty/userEdited=false、无草稿弹窗、drafts 数不变；已恢复原段。复测曾发现 `focusTargetLine` 无文本节点分支 `collapse(!atStart)` 方向反转（atStart 仍落行尾），follow-up 已改为 `collapse(atStart)` 并更新守卫。
空行向上复测（2026-12-16，dev 只读）：空行 ArrowUp 到上一短文本行落选区 offset 0（非行末），到上一单 Tag 行落在 pill 前；到上一折行文本行时保留视觉 x，在最后一个视觉行上按 x 落点，不落行尾。根因是空行选区 rect 为 0x0 时 `caretViewportX` 返回 null，`atLastLine` 回退落行末；修复后 `caretViewportX` 用目标行内容左界补 x，由 hit-test 决定落点。
折行内视觉行复测（2026-12-16，dev 只读）：多行含 Tag 折行文本段内，光标位于文本视觉行连续 ArrowDown，修复前会跳过行末单 Tag 视觉行并落到靠后的可编辑行，`codePane` 滚到 max；修复后逐视觉行进入行末 Tag 视觉行，再跨到下一目标行，滚动保持稳定，向上逐视觉行返回正常，无 dirty。
软换行亲和复测（2026-12-16，dev 只读）：折行内显式落点后再按 ArrowDown，光标在同一视觉行内向右跳（软换行 DOM offset 与上一视觉行行尾共用，`Range.getBoundingClientRect()` 归上一行）；修复为落点后记住目标视觉行与 x，鼠标在行首点击后按点击 y 记录、Home 落点后按下一字符 rect 记录；复测从折行文本软换行行首连续向下逐视觉行前进，从软换行行首点击或 Home 后向下均进入下一视觉行，无横向跳动；`scrollTop` 保持 0，无 dirty。

待真机构建：空行向下进入纯 Tag 行应落在 Tag 前/按视觉 x；空行向上进入文本行/纯 Tag 行保持视觉 x（不落行末）；多行含 Tag 段的段内上下键逐视觉行移动并保持视觉 x（含行末 Tag 视觉行）；软换行行首鼠标点击/Home 后上下键不横向跳；首/末视觉行跨段仍保持 x；纯 Tag 行程序化聚焦 atStart 落行首；当前行高亮/滚动稳定；Home/End/Enter/Backspace 行为不变。

## E302 按文档记住上次所在段（2026-12-16，离线守卫 + dev 自测通过，待真机/构建验收）

背景：用户 grilling Q1–Q17 确认按文档记忆上次停留段；只记段、不记段内行/光标；本机 profile 按文档分别记；每次载入工作区恢复；实际恢复时自动聚焦译文编辑区首行行首；工作区记录优先于 memoQ 自己的当前行；可见=存在且通过当前筛选，虚拟块未加载先加载；无保存行/回落不抢焦点；行身份用 `no+key`，身份不符回落并清理；筛选回落保留旧记忆；锁定只选不聚焦；草稿沿用三态对话框；行记忆从属“记住上次文档”开关，关闭即停用并清空。

实现：`segment-select` 新增 `serapi:lastSegmentByDocument`（文档→`{no,key}`，仅本机 localStorage），在选段/自动前进/跳转时记录；`restoreRememberedRow` 在启动和文档切换加载时恢复，先加载未挂载虚拟块再校验行身份，筛选隐藏回退首可见且不覆盖旧值，越界/身份不符清理后回落；实际恢复且未锁定才请求首行聚焦，`restore-fallback` 不记录、不聚焦；`boot-glue` 与 `engine-sync` 在首段 detail 前尝试恢复。`focusTargetLine`/`installTargetCaret` 先聚焦 `.b-target-editor` 内容可编辑根；`source=restore` 复用 auto-advance 的 focusout 恢复，避免后续同段 detail 重绘把焦点丢回 BODY。行记忆写入/读取和清理均不写日志、不离开本机。

守卫：`tests/test_segment_memory.js`（记录/按文档隔离/恢复/锁定/筛选回落/身份清理/开关禁用/虚拟块/焦点与接线源码守卫）；`tests/test_home_view.js` 保持通过（开关联动清理由源码守卫覆盖）。

dev 自测（2026-12-16，只读结构/布尔/选区位置）：无记忆冷启动 `currentNo=1`、activeElement=BODY、无 selection；选中非首段后写入本机行记忆；重载后恢复该段、activeElement=targetEditor、选区在首行行首，同段重绘后焦点仍恢复；空工作区经文档刷新路径同样恢复到保存段并聚焦；实际取消“记住上次打开的文档及所在段”后标志变 `0`、last-document 与行记忆均清除，开关关闭期间选段不再写入，恢复开关/记忆后行为复原；无写回、dirty 计数保持不变。dev 中未挂载到 memoQ 当前视图的恢复行，`readSegment` 继续按既有 row-not-mounted 处理（既有 detail 占位），未自动 activate Engine 行。

待真机：冷启动/切文档/工作区重载恢复上次段；筛选回落保留记忆、身份失配/越界清理；锁定只选不聚焦；有未决草稿时三态对话框；关闭开关后清除且不恢复；首行行首聚焦及后续 detail 重绘焦点保持；不产生写回/确认/状态副作用。

## E303 文档切换事务、旧选择隔离与深段记忆（2026-12-16，离线守卫 + dev 复测通过，待安装版/构建）

背景：2.3.7 深段记忆在冷启动/切文档时可能在首批 total 只有 100 行的窗口内被误删；长文档 A→B 切换时任务选择器先关闭，新 rows/恢复尚未完成，旧段列表仍可点击，会建立旧/混合选择会话，导致当前段号、内容和记忆目标不一致。ADR-0014（C 类）把切换定义为 engine-sync 事务并加入代次闸门。

实现：`document-switch` 在导航前登记目标任务与 `segmentsAll` 权威 total；任务选择器保持打开直到目标 rows 安装、恢复尝试结束；`engine-sync` 在事务期间持有只读闸门与 document generation，自动刷新使用登记 total，虚拟块/远端行补丁补 generation 校验；`segment-select` 在事务期间拒绝非 `restore` 来源的选择。`restoreRememberedRow` 对暂态 total 不再立即清理，保留并退避重试；恢复成功或权威 total 确认越界后才清理。切换目标已由 document-opened 刷新安装时不再重复 listRows。

守卫：`tests/test_document_switch.js`（事务登记/期望 total/picker 提交前不关闭/失败保持可重试/已安装目标不重复读取）、`tests/test_segment_memory.js`（暂态 total 保留/重试/切换选择闸门/内部恢复仍可用）、`tests/test_jump_dialog.js`（跳转不绕过闸门、不残留 jump lock）、`tests/test_virtual_block_generation.js`（跨代虚拟块结果丢弃）、`tests/test_engine_generation_guards.js`（远端内容 generation 丢弃、同文档重选仍强制一次刷新）。dev 复测：事务中 `isDocumentSwitching()=true`、picker 打开、`selectSegment` 被拒且旧记忆不变；commit 后 current 与记忆目标一致；冷启动/重载深段恢复。2026-12-16 本轮 dev：2500 段 A/current 1040 ↔ 2150 段 B/current 1061，切换期间旧列表点击与程序选择均被拒，commit 后当前段与记忆一致，A/B 记忆互不覆盖；同文档重选约 185ms 完成，页面重载和 dev 进程重启后 A/1040 恢复。只记录脱敏结构、段号和时序。

真机步骤：

1. 清空 memoQ/工作区缓存（或冷启动），在长文档 A 选中深段（>100 行窗口，例如段 1040），切到长文档 B。
2. 在 A→B 切换后 0.5–2 秒内点击旧段列表任意一行、使用键盘上下移动、或运行一次程序化选择；预期新文档未提交前不建立新选择，commit 后 current 为 B 的记忆目标，A 的记忆保持原深段。
3. 事务 commit 后核对：current 段号、译文/原文身份、B 记忆目标三者一致；不得把 A 的文本/详情/命中显示为 B；失败/超时时任务选择器保持可重试且不提交半新半旧内容。
4. 完全退出并重启，确认当前文档直接恢复到记忆深段，不回第 1 段；再做一次浅段记忆作为对照。
5. 冷缓存与热缓存各跑一遍；记录构建号、是否清缓存、段号、切换耗时和结果。不得记录真实 URL、GUID、项目名、正文或注释。

待真机/构建：上述冷/热缓存切换与重启恢复；由用户或安装版复测后再更新本状态。ADR-0014 accepted；E302 的 B 类深段记忆修复已作为 #199 独立合入，本 E303 为 C 类切换事务。

## E304 实时 QA 语义换行与第一版智能 QA（2026-12-17，dev 抽测通过，待安装版）

背景（用户确认 Q1–Q11）：精度优先、当前段实时、本地确定性规则、只建议不阻断、内置规则优先、无自定义 QA builder、旧项目规则冲突一键统一。实时 QA 曾把已按规则显示为换行的 `mq:rxt/<br>` 计为普通 Tag，出现「缺少 tag `<br>`」；同时需要可解释的置信度、显式数字例外和本地忽略。

实现：新增 owner 模块 `electron/workspace/qa-intelligence.js`，集中 QA 配置、lint 调度、忽略/置信度过滤、设置 UI。`tag-core.js` 新增 `canonicalizeForQa`，QA 输入把项目/内置换行 Tag 归一为 `t:"newline"`；lint 每条 warning 带 `confidence`、`reason`、`group`：数字/Tag 高置信，术语/行长中置信，全半角低置信；高置信计入主列表/计数，中低在可展开「提示/待确认」区。同规则同行的同根因告警按 group 合并并可展开逐条定位。新增本地 `serapi:qaIgnores`（按段+正文 token 指纹作用，正文一变失效）和「忽略此规则」；QA 设置暴露已接通的 `ignoreYears`、`ignoreUrls`、`ignoreListNumbers`、`caseSensitive`、`checkPunctuation`。`bridge/lint.js` 实现相应选项与 confidence/group；bundle 已重建（ignored artifact）。

守卫：`tests/test_tag_core.js`（canonicalizeForQa 项目换行/同 family 非换行）、`tests/test_lint.js`（confidence/reason/group、数字显式例外、caseSensitive）、`tests/test_qa_view.js`（忽略按钮与 quote 区分）、workspace-contract；dev 2500 段行3：归一前 QA 4 条含「缺少 tag <br>（2 个）」，归一后 missing-tag 消失、源行数1→3，真实行数不相等保留；行4 3条同根数字合并为1个 details/3个可点叶子、qaCount=3；form display 规则复测 hidden=true 的 icon/color/close/count/maxChars/maxLines computed display=none；忽略行4数字后计数3→0，清本地忽略并重新 lint 恢复3；编辑正文后 ignore 失效；QA options 5 项默认 false；提示区 confidence smoke 通过（mainCount 3→2、tips=1）。未做安装版复测。

## E305 Tag 规则全局冲突统一与分类显隐（2026-12-17，dev 抽测通过，待安装版）

背景：用户报告「设为全局但换文档不生效」以及分类切换后字段显隐没有落地。根因：全局规则已在两篇文档 resolved 中，但 3618 段所属项目保留旧的项目级 `mq:rxt/<br>` 规则，按项目优先匹配遮蔽后来新增的全局规则；表单无效字段的 `hidden` 属性被 author CSS 的 display:flex/inline-block 覆盖。

实现：`tag-profile.js` 增加 `findGlobalRuleConflicts` / `removeGlobalRuleConflicts`（排除同 id 的项目覆盖与项目 deleted）；`tag-profile-ui` 保存全局规则时检测旧同语义项目规则，弹确认并可一键统一到全局（取消则保留并显示「仍优先」）；`styles.css` 给 `.tag-profile-editor` 及其子树补 `[hidden] { display:none !important }`。

守卫：`tests/test_tag_profile.js`（旧项目规则遮蔽→冲突1→清理→global 生效；同 id 覆盖与 deleted 不误报）、workspace-contract。dev：pre conflicts=1；保存全局弹出「统一到全局 Tag 规则？」并显示1条旧项目级规则；确认后 conflicts=0、状态「已保存，已统一1条旧项目规则」、另一项目 effectiveSource=global；分类换行 hidden 字段计算样式均为 none（icon/color/close/count/maxChars/maxLines）。提醒：实际用户在 dev 删除了旧的同语义项目规则，保留其他项目规则；需安装版复核。

## E306 真实 IME 上屏后收编与吞字（2026-12-17，dev CDP 合成复现通过，物理 IME/安装版待）

背景（用户 MTPE 实测，严重）：补一个字或改一个字后继续往下编辑，几秒后回看发现前面那个字被吞。用户使用真实中文输入法；此前 dev 只验证过 compositionstart 根目标，未覆盖上屏后的 model 同步。

根因：CDP 在 Electron 当前 Chromium 中复现真实事件顺序——最终 `input` 在 `compositionend` 之前且 `isComposing=true`；`editor-input.handle` 因组合早退，`compositionend` 只清状态、不把已上屏 DOM 收编进 model。随后 Enter 建行/行合并等程序化编辑先改 model，E299 的 model 权威守卫跳过收编并按陈旧 model 重建整段，刚上屏的字被覆盖。另 `insertLineBreak` 仍用原始 `textContent` 取 before/after 文本，会把 Tag 徽章带进 `tgtLines/tgt`。

实现：

- `editor-input` 增加 `commit`（复用 handle 的 DOM→model、置脏、草稿、高亮/QA 路径）；`compositionend` 捕获阶段先 commit 再允许 deferred render/remote 重放；空组合不置脏；非当前段/编辑键不归属时拒绝收编。
- Enter 建行、行合并、结构化删除先注入 commit；`editor-actions`/`workspace-panels` 用编辑器组合状态把编辑操作让给 IME；`insertLineBreak` 的 before/after 文本改由干净 token/runs 投影派生，不再使用 raw `textContent`。
- 不改写回、确认 rowId 或草稿三态语义；不新增网络、存储 key 或本地文件。

守卫：`tests/test_editor_input.js`（compositionend 收编/取消/归属与 `commit`）、`tests/test_editor_insert.js`（line break 前 commit 顺序、Tag 徽章不进文本、组合中拒绝）、`tests/test_target_edit.js`（merge 前 commit、组合中拒绝）、`tests/test_editor_actions.js`（事件/编辑器组合状态守卫）、`tests/test_e283_write_guards.py`、`tests/test_e290_reconcile.py`。全量离线门禁及 Electron 契约见 PR。

dev CDP 复现（2500 段测试文档第 2 段，1 个合成字符，无服务端写回，测试行与草稿集合已恢复）：

- 修复前：compositionend 后目标行 DOM 22→23 字，model 仍 57 字，`dirty/userEdited=false`；切到下一行按 Enter 后目标行回 22 字，字丢失。
- 修复后：compositionend 后 `model=58`、`dirty/userEdited=true`、`localEditSeq=1`、composition 清除；切到下一行按 Enter 后第 0 行保持 23 字、新行建立、`localEditSeq=2`。修复前 FAIL / 修复后 PASS。
- 事件顺序探针：`compositionstart → compositionupdate → beforeinput(isComposing=true) → input(isComposing=true) → … → compositionend`；最终 input 早于 compositionend。CDP 合成只作为同管线回归，不冒充物理输入法通过。

真机步骤（物理中文 IME + 安装版）：

1. 在测试文档的多行段里用真实 IME 补/改一个字（不切段），用 Enter 或方向键往下编辑，等 3–5 秒后回看该字仍在；Ctrl+S 后服务器回读同一字。
2. 在含 Tag/换行 Tag 的段做同样操作，确认 Enter 建行后的 DOM、model 与保存结果无 Tag 徽章文本。
3. IME 候选窗未提交时按 Enter、Ctrl+S、Ctrl+Enter、Backspace 与点/切换段，确认不提前写回、不丢 preedit、不吞字；取消合成不置脏、不产生草稿。
4. 记录构建号、是否安装版、是否真实 IME、结果与段号；不得记录真实 URL、GUID、项目名、正文或注释。未在物理输入法/安装版通过前只写“已实现，待真机验证”。

## E307 深段启动首屏不闪现与目标块预取（2026-12-17，dev 复测通过，待安装版）

背景（用户 Q3）：记忆深段时启动先画出首窗口/前 100 段再跳到记忆段。用户要求消除这段错误首屏，并希望加快回到记忆段；E302/E303 只修恢复逻辑与切换事务，没有处理恢复完成前的首屏绘制。

根因：boot 在 `restoreRememberedRow` 之前先 `renderSegmentList`/`renderEditor`；`loadEngineSnapshot` 在启用虚拟脚手架时还会提前 `renderSegmentList`；E302 的恢复仍要等 `listRows` 的暂态 total 变权威后才加载目标块。浏览器在此期间已经绘制了首窗口。

实现（B 类，用户选 A+B，不采用本地内容缓存）：

- boot 在 `loadWorkspaceSnapshot` 后立即并行启动目标块预取（`segment-select.preloadRememberedRowForBoot` → `engine-sync.preloadRememberedBlock` → `virtual-block.preload`），直接按记忆 `{no,key}` 请求 `windowRows` 并 `workspace.normalize`，不等待 total 权威；目标 key 校验通过后才扩展暂态脚手架并合并，失败回落 E302 pending restore。
- boot 期间 body 加 `workspace-booting` 隐藏 `.workspace`，到 `restoreRememberedRow` 决定首屏后才移除；本轮策略是“不画首屏”，未新增骨架 UI。不自动激活 Engine 行，不改写回/确认/草稿/记忆语义；目标块复用既有内存虚拟块缓存，不新增持久内容缓存、localStorage key 或网络目的地。

守卫：`tests/test_segment_memory.js`（boot 顺序、隐藏、预取接线、已加载行跳过、虚拟目标、记住开关、CSS）、`tests/test_virtual_block_generation.js`（不等 total 扩脚手架、key 不符拒绝、代次丢弃）。全量 153/153、Electron 12/12、check_arch PASS。

dev 探针（2500 段测试文档、记忆深段 1040、Engine 窗口先回到首行，再对页面禁用缓存重载 3 次；只记录段号、时间、计数，无服务端写回）：

- 改前（main `5f8e336`）：首次可见是首窗口行 1..6（281/355/408ms）；记忆段 1040 在 427/440/510ms 才可见。错误窗口可见约 85–146ms。
- 改后（本 PR）：首次 DOM 仍渲染首窗口但被 `workspace-booting` 隐藏（147/280/335ms）；首次可见即记忆段附近窗口（397–437ms，首屏段号由 1030 起且含 1040），未再出现首窗口；隐藏到恢复完成的额外等待没有造成目标时延大幅变化，样本小，本轮不宣称显著提速。

真机步骤（安装版）：

1. 在长文档选一个深段并记住上次位置；把 Engine 窗口回到首行后完全退出再启动（冷启动）以及重启工作区（热启动）各一次，观察工作区首次可见内容应是记忆段附近窗口，不应先显示首窗口再跳。
2. 首轮 `listRows` 只报暂态 total 时，确认目标块仍能加载/恢复；弱网或 `windowRows`/normalize 临时失败时，记忆不被误删，回落 pending restore 后仍能恢复。
3. 首次可见后检查目标段是否聚焦、列表滚动位置、前后滚动加载、TM/TB、QA 与草稿三态是否正常；确认没有自动激活 Engine 行、没有服务端写回。
4. 在 Engine 未就绪进入空分支的冷启动中，复核 home/自动恢复路径是否仍会出现首窗口闪现；本轮 dev 仅覆盖有工作区快照的启动路径。
5. 记录安装版构建号、冷/热启动、首屏段号、记忆段号、耗时与是否回落；不得记录 URL、GUID、项目名、正文或注释。未在安装版通过前只写“已实现，待真机验证”。

## E308 标点分类不按整块：全角拉丁与 CJK 文字标记（2026-12-17，离线通过，安装版目检待）

背景：`punctKind` 此前把 U+FF01–U+FF5E 和 U+3000–U+303F 整块视为全角标点，造成全角拉丁字母/数字（如 `Ｐ`/`Ｓ`/全角数字）进入 `punct-full`，并可能被转换提示转成半角；`々`、`〆`、`〇`、`〡–〩` 等 CJK 文字标记及非标点符号也误判。另：用户此前截图里 `P.S.` 的 `S` 绿色底是选区记忆高亮，不是标点分类；本项不改选区记忆。

修复：`punctKind` 去掉 FF/CJK 整块判定；保留显式标点/转换符号表、Unicode P 类别与既有 FE 兼容标点块。`punctReplacement` 的 FF 范围 fallback 先经 `punctKind` 判断，避免把全角字母/数字转半角。实际全角标点（`！`/`＋`/`～`/`＃` 等）仍高亮和转换。

守卫：`tests/test_punctuation_core.js` 覆盖 `Ｐ．Ｓ．`、全角字母/数字、`々`/`〆`/`〇`/杭州数字/组合记号、CJK 非标点符号、实际标点仍识别/转换、`punctReplacement` 不转换全角字母。修复前 U+FF10 等断言失败，修复后通过；全量 153/153、Electron 12/12、check_arch PASS。

安装版目检：

1. 在测试段输入 `Ｐ．Ｓ．`、全角拉丁字母/数字、`々`/`〆`/`〇`/`〡–〩`，以及 `！＋～＃` 等实际标点；标点模式应只给真实标点（及既有显式符号）着色，全角字母/数字与 CJK 文字标记不着色。
2. 打开标点转换提示/执行转换，确认全角字母/数字不被当作标点转换；实际标点仍按原映射转换。
3. 复核 `P.S.` 的绿色选区记忆高亮行为未变（它归属选区记忆，不属于本项）；记录安装版构建号与结果，不记录 URL、GUID、项目名、正文或注释。

## E309 全角拉丁字母/数字归 Latin 字体 run（2026-12-17，离线通过，安装版目检待）

背景：全局 Latin 字体只作用于 `splitScriptRuns` 产生的 Latin run；`CJK_SCRIPT_CHAR` 包含整个 U+FF00–FFEF 块，全角 ASCII 字母/数字也被判成 CJK，所以设置了 Latin 字体后全角拉丁仍跟随 CJK 字体。

修复：`LATIN_SCRIPT_CHAR` 增加 U+FF10–FF19、U+FF21–FF3A、U+FF41–FF5A，并在 `splitScriptRuns` 中先于宽泛 CJK 块判定；半角片假名（U+FF61–FF9F）与全角标点/符号仍归 CJK。`tag-render` 继续用同一 `splitScriptRuns` 输出 `.font-latin`，不新增第二套脚本识别。

守卫：`tests/test_font_settings.js` 覆盖全角 `ＰＳ１２３` 整体成 Latin run、中文混合、半角片假名仍 CJK、全角标点仍 CJK。修复前全角字母/数字得到 `cjk`，修复后得到 `latin`；全量 153/153、Electron 12/12、check_arch PASS。

安装版目检：

1. 设置一个与 CJK 字体明显不同的全局 Latin 字体；在源文/译文输入全角拉丁字母和全角数字（如 `ＰＳ１２３`），确认它们按 Latin 字体渲染或 DOM 中位于 `.font-latin` run。
2. 在同一段混入中文、全角标点（如 `．`、`，`）和半角片假名（如 `ｱｲｳ`），确认后三者仍按 CJK 字体/非 Latin run 显示。
3. 记录安装版构建号、字体设置与目检结果；不记录 URL、GUID、项目名、正文或注释。

## E310 inline assist T1 术语前缀补全 ghost（2026-12-17，离线守卫通过；2026-12-18 用户确认安装版通过）

背景：inline assist 先交付 T1：只读 ghost 层 + 当前段有效 TB hits 的术语前缀补全。near-form 纠错（T2）与句级复用（S1/S2）不在本条；不得把 T1 通过写成整个 inline assist v1 完成。

守卫：`tests/test_inline_assist_core.js`（片段边界、源术语、TB 顺序、前缀后缀）、`tests/test_inline_assist.js`（编辑根外 overlay、不置脏、Tab 只补后缀、Esc/输入/选区/失焦失效、IME、非折叠选区/锁定/跨目标、命中失效）。全量门禁与安装版证据分开记录。

安装版冒烟：

1. 在一个 TB hit 的 source term 出现在当前原文段的测试段里，于 target 输入该术语正确译法的前缀（不要一次贴完整句）；确认光标附近出现只读 ghost，显示缺少的后缀，并带 `术语补全 · Tab 接受 · Esc 关闭`。显示 ghost 时 model/草稿不应因显示而被置脏。
2. 按 `Tab`，确认只插入缺少的后缀，已有前缀不重复；光标落在插入后位置；无 ghost 时 `Tab` 仍只做原有焦点行为。按 `Esc` 可关闭；继续输入/移动光标/失焦/滚动/切段应自然收起。
3. 用物理中文 IME 在 target 组合输入：组合过程中不得出现 ghost、不得拦截 `Tab`/`Esc`；`compositionend` 后再按当前片段评估。
4. 复核非折叠选区、锁定段、切到无匹配行、hits 重新加载后旧 ghost 不残留/不可接受；不自动保存、不确认、不写回，不改 Tag/换行。
5. 记录安装版构建号、术语示例、是否用物理 IME、结果与段号；不得记录 URL、GUID、项目名、正文或注释。未安装版验证前只写“已实现，待真机验证”。

## E311 inline assist T2 近形术语纠错（2026-12-17，离线守卫通过；2026-12-18 用户确认安装版通过）

背景：T2 在 T1 术语补全之外增加有界字面近形纠错；只在 T1 前缀候选未命中时检查当前段有效 TB hits，不替代 T1、不做语义纠错/模型/同义词。

守卫：`tests/test_inline_assist_core.js`（4–6 字允许编辑距离 ≤1、7 字以上 ≤2、≤3 字不纠；正确前缀/相等文本/源术语缺失/TM 不触发；跨文本节点、span、Tag、零宽字符的替换起点）、`tests/test_inline_assist.js`（显示正确术语与“近形纠错”标签；Tab 选中当前片段后替换；4 字距离 2 不触发）。

安装版冒烟：

1. 当前段有 TB source term；输入一个正确译法相近但错误的完整片段（例：测试术语 4 字，错 1 字），确认 ghost 显示**正确术语**并带 `近形纠错 · Tab 接受 · Esc 关闭`，不自动替换；继续输入或 `Esc` 可忽略。
2. 按 `Tab`，确认只替换当前片段并走普通编辑/草稿链路；其它文本、Tag/换行、写回与确认不自动发生。正确前缀补全优先于近形纠错。
3. 用阈值边界样例：4–6 字距离 2 不提示、7 字以上距离 2 提示、≤3 字不提示；源术语不出现在当前段或只有 TM 命中时不提示。物理中文 IME 组合期间仍不显示不拦截。
4. 复核显示/接受不置 dirty、不自动保存/确认/写回；记录安装版构建号、术语示例、错字样例、是否物理 IME、结果与段号；不得记录 URL、GUID、项目名、正文或注释。未安装版验证前只写“已实现，待真机验证”。

## E312 inline assist S2 句级复用 ghost / Tag 映射（2026-12-17，离线守卫通过；2026-12-18 用户确认安装版通过）

背景：S2 接上 S1 的句级纯核心。仅当前文档、当前会话已加载、更小段号、服务器已保存的 target 参与内存匹配；只按完整 source 句标准化后完全相等、source/target 句数相同按同序号取旧 target 句，取最近保存段号；不做模糊/语义/AI 对齐，不扫描未加载行、不落盘、不使用本地 dirty target。

守卫：`tests/test_inline_assist_core.js`（token 句切、Tag 归属、硬换行、边界空白、字面变量/归一/保守配对/最近保存），`tests/test_inline_assist.js`（进入触发、dirty 排除、Tab 走 token 插入、Tag 保留/跳过计数、空映射拒绝、同次进入不重弹、新段重算）；本机 Chrome headless DOM smoke 验证真实 DOM focusin/rAF（无输入）→ ghost 显示旧译文 → Tab 后整句 token 插入且 ghost 关闭；非安装版回执。

安装版冒烟：

1. 在当前文档准备两条更小段号、已保存且 source/target 句数相等的行（synthetic 测试句即可），后一行 source 的某句与当前行某句仅因空白/全半角/标点差异而完全相等；把光标放在后一行 target 编辑器内，**不输入**，确认立即出现一条 `句级复用 · Tab 接受 · Esc 关闭` ghost，显示完整旧译文句；当前 target 不被预填，不置 dirty。
2. 按 `Tab`，确认在光标处插入完整旧译文句，走普通编辑/草稿/QA 链路；不自动确认/保存/写回，不覆盖选区。没有映射到当前 source 的旧 Tag 不插入、不创造新 Tag，ghost 的 `将跳过 N 个 Tag` 与接受后的 toast 数量一致；全部映射为空不出候选。带 Tag/换行的合成句对必须能重复验证身份/映射。
3. 复核优先级：同位置有 TB 术语候选时术语优先；句级仅在术语未命中/进入时出现。输入继续/移动光标/滚动/失焦/Esc 后本次进入不自动再弹；离开再进入或切到新段可再显示。物理中文 IME 组合期间不显示不拦截。
4. 复核边界：source/target 句数不等、target 为空、仅大小写相同、变量占位符不同均不出候选；更近但未保存/本地 dirty 的行不作为语料；切文档后不出现旧文档句；只在本次已加载行内匹配，不扫描/读取未加载行。
5. 记录安装版构建号、合成测试句结果、Tag 映射/跳过数量、是否物理 IME 与段号；不得记录 URL、GUID、项目名、正文或注释。未安装版验证前只写“离线实现，待安装版验证”；整个 v1 不标“已实现”。

## E313 状态/详情同步声明、跨文档状态隔离与 Ctrl+S 已确认段状态刷新（2026-12-17，离线守卫通过，待 dev 复测）

背景：用户报告从有 R2 确认段的文档切换到只有 TR/已编辑的文档后左栏残留上一文档的 R2；以及编辑已确认段后 Ctrl+S 内容写回、左栏仍显示“确认”。TBTM 面板重绘/光标问题另待 grilling，不在本条目。

守卫：`tests/test_auto_advance_focus.js`（4 个 app 级状态绑定声明、applySnapshot documentChanged 接线）、`tests/test_status_authority.js`（旧文档迟到 R2 响应不写入新文档、新文档刷新不被旧票据阻塞、写后强制刷新压过写前在途 poll）、`tests/test_write_flow_guards.js`（已确认段保存后采用 PUT status、行 patch 与强制刷新）、`tests/test_e288_apply_snapshot_local_edits.py`。离线全量 155/155、Electron 12/12、check_arch PASS。

dev/安装版冒烟（只用脱敏或合成测试文档；不得记录 URL、GUID、项目名、正文或注释）：

1. 先打开有 R2 确认段的文档，让段列表状态加载完成；切到只有 TR/已编辑段的文档。确认切换完成后左栏不再残留上一文档的 R2/确认，所有当前行状态与新文档一致；等几秒等状态轮询再核对仍一致。不要以整页刚切换出来的瞬间作为结果。
2. 在含已确认（普通确认或 R2）行的文档中，编辑该行译文，按 Ctrl+S。确认内容写回且左栏状态立即按服务端返回变为“编辑”或实际新状态，不再停在“确认”；等状态轮询/强制刷新后仍一致。重载当前段/重新读取服务器状态复核内容与状态。
3. 确认后（Ctrl+Enter）仍按既有规则：确认过的行状态不被迟到的旧状态 poll 打回；普通确认/拒绝/行状态切换继续由既有 E285/E250/E266 守卫覆盖。切换文档后等待状态轮询，确认不会出现上一文档状态串入。
4. 记录 dev/安装版构建号、段号、操作前后状态与结果；不得记录真实数据或链接。未完成 dev 复测前只写“已实现，待 dev 复测”，不写“已修复/安装版通过”。

## E314 确认自动前进后的 TMTB 原位 loading 与光标保持（2026-12-17，离线守卫通过，待 dev 复测）

背景：用户确认并自动跳到下一段后，TM/TB 面板整体重绘且译文框光标消失。grilling Q1–Q4 已确认：**保留**下一段正常的 TM/TB 查询和核验；只消除非文本状态 ack/收敛触发的 editor/detail 重绘；有缓存立即原位显示，无缓存保留旧列表/详情并显示 loading 提示，不整块重建；确认后自动前进立即聚焦下一段，之后任何响应不得重建 editor/抢焦点/覆盖已输入内容；“切段偶尔漏读术语”单独立项。

守卫：`tests/test_engine_events.js`（状态 ack 不重建 editor、status-only `rows-updated` 不 schedule detail/全量刷新）、`tests/test_engine_generation_guards.js`（纯状态远端更新不失效 detail/重绘，真实文本变化仍刷新）、`tests/test_hits_view.js`（loading 不替换旧列表/详情，显示段号 loading 提示与 aria-busy，结束后解除）、`tests/test_write_flow_guards.js`（确认且有下一段时不预渲染旧编辑器、仍 auto-advance）。离线全量 155/155、Electron 12/12、check_arch PASS。

dev/安装版冒烟（只用脱敏/合成测试文档；不记录 URL、GUID、项目名、正文或注释）：

1. 确认一段已编辑的译文并自动跳到下一段后，**立即**观察译文框光标是否已在下一段 target 内；不点击、不重新点段，直接连续输入 1–2 秒并覆盖后续状态/详情返回。期间光标/选区不得被重置、输入不得被吞或打断。
2. TM/TB 缓存场景：先让下一段的 TM/TB 加载过（本次会话缓存），回到上一段确认并自动跳到该段。面板应直接显示该段已有命中，不先清空/骨架化；后台核验照常。无缓存场景（首次进入未缓存的段）：加载中旧列表/详情保留但淡化且不可点击、不可 Ctrl+数字插入；`#hitsLoadingHint` 显示“正在读取第 N 段记忆与术语…”，新结果到达后原位更新并解除禁用。不要用整块空白/skeleton 替换旧列表。
3. 等待确认后的 ack/状态/rows-updated/看门狗返回（约 1–3 秒）：editor 不应重建，target 光标仍在；已确认行状态保持正确，不出现重复全工作区刷新；旧已确认行不应因状态变化重新拉取当前段 TM/TB。
4. 复核正常行为仍在：进入新段仍按原查询/缓存核验流程取 TM/TB；正常文本变化仍刷新对应详情/editor；不自动保存、不确认、不写回。记录构建号、段号、缓存/无缓存场景与结果；未完成 dev 复测前只写“已实现，待 dev 复测”。

## E315 快速切段 TM/TB 偶发漏读修复（2026-12-17，离线守卫通过，待 dev 复测）

背景：用户报告快速切段时偶尔读不到 TM/TB，在左栏再点一下同一段即可恢复（Q4 独立优化项）。已复现 bridge 同 rowId 多请求竞态：旧请求的迟到失败/成功会污染 `_tmByRow[rowId]` 槽，提前结束或报错当前新请求；远端全局 hits 失效弃掉当前在途加载后也无人重启。

守卫：`tests/test_hits_manager.js` 的 `bridgeSameRowStaleFailure`（旧失败不提前完成新请求、旧成功不完成新请求、最新成功后旧失败不回写）、`tests/test_hits_invalidate_policy.py`（远端失效为当前行重开新 epoch 读取）。离线全量 155/155、Electron 12/12、check_arch PASS。

dev/安装版冒烟（只用脱敏/合成测试文档；不记录 URL、GUID、项目名、正文或注释）：

1. 在有两个以上段的文档里快速切段多次，至少包含 A→B→A、连续点同一段、以及前一次 TM/TB 还在 loading 时马上切走再切回：每次切回后等待响应，当前段应自动读到正确 TM/TB，不需要再点段列表；面板不应停在空态、旧错误或永久 loading。
2. 切回同一行时即使前一次旧请求仍在途，旧响应（成功或失败）不得覆盖当前新请求的结果；快速点击同一段重新加载也应最终显示正确结果。可观察 loading 从开始到结束一次正常关闭。
3. 如 dev 可制造远端内容/确认更新与当前段命中加载重叠，确认当前段在全局命中失效后自动重开读取，不把手动重点作为恢复手段；普通 prefetch 和后台 revalidate 仍在。
4. 记录构建号、快速切段序列、是否命中缓存、结果与段号；未完成 dev 复测前只写“已实现，待 dev 复测”，不写“已修复/安装版通过”。

## E316 未缓存段 loading 收尾、同文档 TM 跳转与“回到先前段”（2026-12-17，离线守卫通过，待 dev 复测）

背景：用户报告两条——(1) 点没缓存的段有时一直“正在读取第 N 段…”，但该段有 TM/TB，其他段已近秒出；(2) 同文档 TM 的“跳转”提示“同一文档中未找到对应的 TM 段”，并按 grilling Q1–Q4 将跳转后对比面板/“恢复原左栏”替换为单个 `← 回到先前段 #N` 按钮（无临时筛选）。已复现 loading 根因：E315 远端失效自愈会用 background 请求接管仍在 loading 的当前行；该后台请求失败/提前 return 时只清 `hitsLoading` 不重绘，DOM 永远停在 loading 提示。同文档跳转根因：旧逻辑在 source/target 都有时要求两者都等于当前段，TM 的旧 target 与当前 target 不同就永远找不到。

守卫：`tests/test_filter_runtime.js`（后台接管 loading 失败必须清 loading/hint 并显示错误；远端失效自愈后 hint 隐藏；同源 target 已改仍能跳；返回按钮/原行原列偏移/滚动恢复/行文本变化回行首）、`tests/test_hits_core.js`（source 优先、target tie-break、rowNo tie-break、不得 target-only 误跳）、`tests/test_e282_hits_pane.py`（仅 engineSync hitsCache/hitsManager 接线；普通后台失败静默、接管 loading 失败收敛已并入 `tests/test_filter_runtime.js`）、`electron/tests/workspace-contract.js`。离线全量 155/155、Electron 12/12、check_arch PASS。

dev/安装版冒烟（只用脱敏/合成测试文档；不记录 URL、GUID、项目名、正文或注释）：

1. **loading 收尾**：点未缓存的段后，在 TM/TB 加载期间触发或等待一次远端确认/内容更新（或其它导致全局 hits 失效的更新），也可用较慢网络。最终必须读到命中，或明确显示错误；不能一直停在“正在读取第 N 段…”而内部已无请求。不应需要再点段列表才消失。正常有旧命中的后台刷新失败仍保留旧列表，不弹错。
2. **同文档 TM 跳转**：找一条同文档 TM，要求当前段 source 与命中 source 相同、但当前 target 已改（或与记忆 target 不同）；点“跳转”必须定位到 source 对应的段，不再提示“同一文档中未找到对应的 TM 段”。重复 source 时优先 target 完全一致再按命中 rowNo；不得仅因 target 相同跳去无关段；目标在未加载窗口仍应加载后定位。
3. **新按钮**：跳转成功后左栏段列表上方出现静态 `← 回到先前段 #N`（N 为跳转前段号），旧的“TM 跳转对比”面板和“恢复原左栏”不再出现；段列表仍可自由筛选/滚动/选择/编辑，没有临时筛选限制。继续正常选择/编辑时按钮不消失；新一次成功 TM 跳转会以离开的段为新的先前段；切文档后隐藏。
4. **回跳光标**：跳转前把光标放在原段某行某文字列（并滚左栏）。点“回到先前段”：回原段、原行、原列，左栏回到原滚动位置；只测一次点击，按钮用后隐藏。若离开期间原行文本已变，则回原行行首；原行不存在则到该段首行行首。原段锁定只切换不抢焦点。
5. 记录构建号、段号、TM source/target 是否相等、按钮/光标结果；未完成 dev 复测前只写“已实现，待 dev 复测”，不写“已修复/安装版通过”。

## E317 同文档 TM 跳转懒加载依赖漏接（2026-12-17，离线守卫通过，待 dev 复测）

背景：E316 后用户复测“跳转依旧不能正常生效”，因此无法测到“回到先前段”。真实 `ensureSegmentSelected` 路径暴露 `getJumpDialogController()` 懒加载 `factory.create({...})` 漏传 `focusTargetLine` 与 `applySegmentWindow`：目标段已加载时选中后的 rAF 抛 `focusTargetLine is not a function`；目标不在已加载的非虚拟窗口时 `applySegmentWindow` 为 undefined，Promise 抛错不会跳转。此前 runtime 测试 stub 了 `ensureSegmentSelected`，module-wiring-contract 又只覆盖 `window.SerapiX.create({...})`、未覆盖 lazy factory，因此漏检。

守卫：`tests/test_filter_runtime.js` 的 TM 跳转回归改走真实 `ensureSegmentSelected`/selectSegment 路径（不再 stub），断言当前段真实切到 source 匹配目标并出现返回按钮；`tests/test_tm_jump_virtual.js` 解析 jumpDialogController 懒加载 deps 块，断言含 `focusTargetLine` 与 `applySegmentWindow`（修复前失败）。离线 155/155、Electron 12/12、check_arch PASS。

dev 复测（只用脱敏/合成测试文档；不记录真实链接/名称/正文）：

1. 先按 E316 第 2 步：点同文档 TM 的“跳转”，当前编辑段必须真的切到 source 对应的目标段；不仅提示，也不得只出现按钮而不切段。分两种目标各试一次：当前窗口内的段、以及未加载窗口/虚拟占位段。不要只测同一屏内。
2. 观察 console 不应再出现 `focusTargetLine`/`applySegmentWindow is not a function` 类错误；跳转后目标段主区域应正常渲染/聚焦（如段锁定按原规则不抢焦点）。
3. 跳转成功后继续 E316 第 3–4 步验证 `← 回到先前段 #N`、无对比面板/筛选，以及原段原行原列/滚动返回。
4. 记录构建号、目标是否在已加载窗口、跳转结果与 console；未完成 dev 复测前只写“已实现，待 dev 复测”。

## E318 同文档 TM 跳转：命中可见原文优先（2026-12-17，离线守卫通过，待 dev 复测）

背景：E317 后用户复测仍提示同文档内没有对应段。旧 `jumpToTmHit` 使用 `hit.srcPlain || hit.src`，优先取 symbol 派生的 `srcPlain`；E183 已验证 memoQ 的 `segments.source.text`（可见 `src`/srcDisp）与 `symbols` 可能不是同一行（symbols 可能是当前焦点行）。可见原文指向目标段而 srcPlain 指到当前焦点行时，旧匹配会选中当前段/找不到，无法真正跳转。

修复：`hits-core` 候选数组保序去重与 `tmJumpMatchScore/tmJumpPick` 数组支持；app 的 source 候选 `[hit.src, hit.srcPlain]`、target 候选 `[hit.tgt, hit.tgtPlain]`。先尝试可见 `hit.src`，loaded 窗口无果再 corpus，仍无果才用低优先级 `srcPlain`；target 只做同分 tie-break；源文存在时不使用 target-only 误导。E316 返回按钮/光标、E315 loading 不改。

守卫：`tests/test_filter_runtime.js`（E183 形状：hit.src 指向目标段，hit.srcPlain 等于当前焦点行 source；修复前失败在 tmReturnState null，修复后真实 ensureSelected 切到可见 src 对应段并出现返回按钮）、`tests/test_hits_core.js`（候选保序去重/数组匹配）。离线全量 155/155、Electron 12/12、check_arch PASS。

dev 复测（只用脱敏/合成测试文档；不记录真实链接/名称/正文）：

1. **优先用刚才报错的同一条同文档 TM**：点“跳转”后，当前编辑段必须切到命中卡片可见原文 source 对应的目标段（不是当前焦点行）；不再提示“同一文档中未找到对应的 TM 段”。若仍报错，记录当次构建号、是否同文档命中、是否有重复 source，并区分提示是“未找到”还是“暂时无法定位”。
2. 再选至少一条同文档命中：可见原文相同但当前 target 已改（旧译文），仍应跳到 source 对应段；当前窗口内/未加载窗口各测一次。重复 source 时验证 target 完全一致优先、rowNo 同分 tie-break。
3. 跳转成功后回到 E316/E317：确认目标段渲染/聚焦、左栏上方 `← 回到先前段 #N` 出现且无对比面板/临时筛选，再测原行原列/滚动返回。
4. 记录构建号、段号、结果；未完成 dev 复测前只写“已实现，待 dev 复测”，不写“已修复/安装版通过”。

## E319 “回到先前段”按钮被阅读遮罩覆盖（2026-12-17，离线/用户 dev 现场核查，待复测）

背景：E318 后已加载窗口可跳转，但用户看不到新加的 `← 回到先前段 #N`（确认不是旧滚动按钮）。dev 现场查实 `#tmReturn` 存在、hidden=false、textContent 正确、rect 288×25，却在截图里几乎不可见：`.segments::before` 阅读遮罩 `position:absolute; z-index:0` 覆盖左栏，只有白名单 child 被赋予 `position:relative; z-index:1`，新按钮漏掉。修复为在 `styles.css` 的白名单中加入 `.segments > .tm-return`。`electron/tests/workspace-contract.js` 增加 CSS z-index 守卫。

同轮现场核查（无可归因代码改动）：在用户 dev 上 reload 后，computed style 为 `position:relative; z-index:1`；直接点击 E318 已加载窗口的真实 `.hit-jump` 成功；把目标块移出虚拟缓存（目标行变 `_virtual`）后点实际 `.hit-jump` 仍能加载 block 并跳到目标；把 `filterTextCorpus` cache 失效后触发真实 scanRows（约3.8s）也成功跳到未加载 #999。E318 后“未加载段未找到”的单次报告本轮未复现。

dev/安装版复测（只用脱敏/合成测试文档）：

1. reload 最新 dev；点同文档 TM 的跳转成功后，看左栏段列表上方应清晰显示 `← 回到先前段 #N`（亮色按钮，位于搜索/筛选栏与段列表之间，不再近透明近乎不可见）。旧 `#segReturn` 的“回到当前段”行为不变。
2. 点该按钮：按 E316 验证回原段原行原列/滚动和按钮隐藏；若仍看不到按钮，告知按下 F12 后 `document.querySelector('#tmReturn')` 的 hidden / textContent / computed z-index。
3. **未加载目标**：选同文档 TM 使目标所在 block 未加载（可滚动到远处之后回来，或重启后先不要加载目标 block），点真实“跳转”按钮。预期自动加载目标 block 并跳到目标段。若仍提示“同一文档中未找到对应的 TM 段”，记录当时当前段号、所点命中的可见 source 对应的目标 rowNo（若知道）、是否等待到全文扫描结束；不要只写“跳不了”。
4. 记录构建号与结果；未完成 dev 复测前只写“已实现/待复测”，不写“已修复/安装版通过”。

## E320 同文档 TM 未加载段：换行空格差异第二遍匹配（2026-12-17，dev 现场通过）

背景/现场复现：用户重开 dev，第 2 段已加载窗口 1–100（总数 2500、已加载块 [1]），5 条同文档 TM 都指未加载目标。点第 2 条（99%），等待约 4.7s 后仍 toast“同一文档中未找到对应的 TM 段”，当前段不变；filterTextCorpus.rows 从 0 变 2500。命中可见原文 `[0222] Excel 单元格内换行：第一行第二行第三行`（归一化长度29），语料段222 `src` 为 `[0222] ... 第一行 第二行 第三行`（长度31）：memoQ 命中显示省略源文换行（无空格拼），工作区 srcLines 用空格 join。`normalizeTmJumpText` 只压连续空白，不能把有/无空格归一。压缩全部空白后这 5 条各唯一命中 2（当前）、222、202、362、182。

修复：hits-core `tmJumpMatchScore/tmJumpPick` 增加可选 `ignoreWhitespace`；app `pickFrom` 对每个 source 候选先 exact 再 ignoreWhitespace（仍先 `hit.src` 后 `srcPlain`、loaded→corpus、target/rowNo tie-break 保留），只影响匹配不改显示。

守卫/现场验证：`tests/test_hits_core.js`（`第一行 第二行 第三行` vs `第一行第二行第三行` exact 不中/loose 命中 + pick）；`tests/test_filter_runtime.js`（可见 src 去空格，旧会回退匹配当前段失败）。dev reload 后点同一 `.hit-jump[1]`：toast「已跳到 TM 对应段 #222」，当前段 2→222，`← 回到先前段 #2` 可见；点击按钮回第 2 段并隐藏。全量 155/155、Electron 12/12、check_arch PASS；app 4448。

安装版复测：

1. 重启应用（目标 block 不预加载），在当前段找含换行、同文档 TM 指向远处未加载段的命中，点“跳转”应加载 block 并跳到对应段，不再提示未找到（可与 E318/E319 同轮）。
2. 跳转成功后确认 `← 回到先前段 #N` 可见并点击，回原段原行原列（或按 E316 的回退规则）。
3. 若仍有未找到，记录当前段号、所点命中序号/目标段号（若知道），以及该段是否含换行；不要让此环境日志留下真实正文/链接。

## E321 命中 loading 收尾与未加载 TM 跳转 busy 反馈（2026-12-17，离线守卫 + dev 现场通过，待安装版）

用户报告：未缓存段偶尔卡在「正在读取第 N 段记忆与术语…」，此时点 TM/TB 筛选显示「没有命中」，左栏重选才恢复；未加载段 TM「跳转」等待时没有反馈。grilling Q1–Q5 已确认：过滤切换不取消 loading、加载态优先于空态、按 `no+key` 认同一段、点击跳转后 spinner+「定位中…」并暂时禁用所有跳转、手动选段或切文档取消待定跳转、实际全文扫描性能另轮优化。

根因/实现：同文档快照替换当前行 JS 对象，`loadHitsForSegment` 结果与 finally 仍用对象引用 `segments[index] === seg`，结果被丢弃、`hitsLoading` 被清却不 render；刷新定时器同身份检查。`app.js` 新增 `hitsRowStillCurrent(seg,index)` 按当前 index + no/key，用于成功/失败/finally/定时刷新；loading 收尾在当前段 render，筛选在 loading 时不画空态。`hits-view` 增加 pendingJump 与 `cancelPendingJump`，按钮双标签 spinner+「定位中…」，所有 `.hit-jump` 禁用/灰色、active `aria-busy`；`selectSegment`/documentChanged 清 pending；`jump-dialog.ensureSelected` 接收可选 stillWanted，`jumpToTmHit` 在等待全文 corpus 与块加载前后验证 origin no/key/doc generation，手动导航后迟到结果直接丢弃。

守卫：`tests/test_filter_runtime.js`（同 no+key 对象替换 pending 后仍写 hitsCache、hitsLoading=false、hint 隐藏；等待 corpus 时手动切段不调用 ensureSelected）；`tests/test_hits_view.js`（跳转按钮 markup / cancel API）。全量 155/155、Electron 12/12、check_arch PASS。

dev smoke（2500 段，current=798）：reload 恢复后正常 hits=5、loading=false、hint hidden；受控在 force 请求前克隆当前行并 `applySnapshot`（`replaced=true`）后等待，hits=5/loading=false/hint hidden；loading 中切 TB 时 hint 可见且列表不显示空态，恢复后原 hits 正常。延迟 corpus 点击 `[data-hit-jump=0]`：5 个按钮 disabled、1 个 active、`aria-busy=true`、idle label hidden、busy visible、spinner animation=`full-filter-spin`、文案「定位中…」；手动选 799 后 active/disabled=0且 2 秒后 current 仍 799（未迟到跳回）；回复 798、hits=5、loading=false。此测试是受控延迟，不表示实际未加载查找耗时已优化。

安装版复测：未缓存段多选几次，loading 提示结束后结果应就位；loading 中点 TM/TB/全部筛选不出现假空；未加载段点跳转，所有跳转按钮暂时灰色、被点按钮显示 spinner+「定位中…」，成功替换到目标段，失败恢复；等待期间手动点左栏另一段或切文档后，旧跳转不得把用户拉走。仍需 Setup 与真实扫描耗时复测。
## E322 5000 字单段长文：TB 高亮/标点重绘性能（2026-12-17，隔离 fixture dev 基准通过，待安装版复测）

现状：`tests/fixtures/long-segment-5000.json` 是 `synthetic:true` 的单段单行数据，`src`/`tgt` 各 5000 UTF-16 code unit（5000 code point）；原文 `攻撃力` 108 次、译文 `攻击力` 122 次。旧 `term-highlight.overlapsTerm` 对全部 range 调 `compareBoundaryPoints`，每次输入后的标点/术语重绘在 230 个 TB range 下走 O(标点数×ranges)，CPU profile 热点自耗时约 23.7ms，输入事件 48–56ms。

修复：`term-highlight` 展平文本时用 `WeakMap` 记录每个文本节点在 root 内的平面起止（`rangePositions`），把匹配区间排序合并成 `termIntervals`；`overlapsTerm(range)` 两端节点有索引时按 flat offset 二分，跨节点/无索引 fallback 仍走原 `compareBoundaryPoints`；`updateRoot` 在 range 位置相同但兄弟文本长度变化时同步索引。不改 CSS/高亮结果/公开 API。

可复现基准：隔离启动 Electron（例如 `SERAPI_ENGINE_FIXTURE_API=1 SERAPI_WORKSPACE_ONLY=1 electron . --remote-debugging-port=9225 --no-sandbox`），再运行 `node scripts/bench_long_segment.mjs --port=9225`。脚本只向该 fixture Engine 注入合成行和一条合成 TB hit；输出只有时长/次数，无文档正文/URL。当前同机前后样本：标点重绘 3 次中位 26.1→3.3ms，12 次连续单字符 input event 中位 48→32ms（后测重复中位 24ms；调度波动），全选替换 5000 字单次 input 48→32ms，Ctrl+A 24→24ms，滚动 rAF p95 14.5→12.6ms（噪声内）；范围数 src108/tgt122 不变。无 TB 高亮输入约 24ms，剩余是浏览器长文本重排。

守卫：`tests/test_term_overlap_index.js`（重叠/间隙/端点、兄弟前缀变长但 range 同 node/offset 的索引同步、回退不得被调用）、`tests/test_api_fixtures.py`（`synthetic`、单段、5000 字、无换行）、`scripts/bench_long_segment.mjs`；全量 156/156、Electron 12/12、check_arch PASS。

安装版复测：打开或构造含 5000 字同段长文，且当前段 TB terms 在 src/tgt 多次出现（可人工粘贴合成数据；不要用真实正文），连续输入/替换一段，标点与术语虚线不应再造成明显卡顿；滚动、方向键、全选复制仍正常。若变慢，记录段号、src/tgt 字符数、TB 数量、是否可重复及本机配置；不要记录正文。此轮只做隔离 dev 基准，不冒称安装版通过。

## E325 inline assist v2 第一片：句级上下文/续写、TM 精确命中与来源说明（2026-12-18，隔离 fixture dev smoke + 打包目录抽测 + 用户确认安装版 v2.5.0 新功能复测通过）

范围：A+D 第一片，仍未启用 B/C（模糊/更灵活对齐）。上下文：仅当前光标所在目标句对应源句；句界沿用最小句切分（。！？.!?、硬换行）；句序不能唯一确定时（多句空目标等）不猜。前缀：从当前目标句句首到光标的完整字面文本，必须是候选 target 前缀；Tab 只补缺失后缀；非空不匹配不回退整句；退格回到可匹配前缀可重算；只有纯文本候选参与前缀续写。来源：同文档旧段 `#号 · 完全一致`、TM 精确 `TM名 · 完全一致 · 命中率`、术语 TB 来源。排序：术语 v1 > 句级续写 > 同文档旧段完全复用 > TM 精确命中。仍是一条只读 ghost，Tab/Esc 不变。

守卫：`tests/test_inline_assist_v2_eval.js` 的 `--mode v2` 对 60 条合成集（日→中/中→日各30）结果 60/60、正例覆盖 30/30、误报0；`tests/test_inline_assist_core.js` 加 `textBeforeCaret`/sentencePrefixState/上下文/TM/前缀纯断言；`tests/test_inline_assist.js` 加 real controller 场景：完整句前缀续写、未匹配不回退、退格重算、空目标多句歧义不猜、完成后上下文选中、TM 精确命中接受、带 Tag 候选不参与前缀续写、来源/原因文案、每进入一次索引缓存（打字不重扫旧行）。全量 157/157、Electron 12/12、check_arch PASS。

dev smoke（隔离 fixture Electron 9225，纯合成 2 段）：当前段 target 为空且源句与旧段完全一致，focus 并设定目标选区后 ghost=`打开设置界面。`，meta=`句级复用 · 同文档 #1 · 完全一致 · Tab 接受 · Esc 关闭`；输入 `打开` 后 ghost 只显示 `设置界面。`，meta=`句级续写 · 同文档 #1 · 前缀匹配 · Tab 接受 · Esc 关闭`，ghost 在 BODY（编辑根外）；真实 Tab 后文本=`打开设置界面。`、dirty=true、ghost 隐藏，未重复前缀。此轮 CDP 自动化窗口未观察到 rAF tick，首条候选由 `evaluateSentence()` 在同一焦点/目标选区下计算，不把 focusin rAF 定时作为 dev 回执；focusin 调度由离线 controller 测试守卫。此为隔离 fixture dev，不是安装版回执。

安装版复测：用合成/脱敏的两条以上已保存旧段与一段当前空译文，按顺序检查：(1) 空目标/多句歧义不主动弹；(2) 当前句有唯一候选时显示 `句级复用` 和 `同文档 #N · 完全一致`，Tab 后整句 token/文本走普通编辑；(3) 打候选译文的完整前缀（从当前句首）→ `句级续写` 只补后缀，不重复已有输入；(4) 改到不匹配的输入→ghost 立即收起、无整句回退；退格回前缀→可再显示；(5) 带 Tag 候选前缀续写不出现；整句复用仍按 `将跳过 N 个 Tag`；(6) 当前段已有 TM hit 且源句完全相等→ `TM 精确命中 · TM名 · 完全一致 · 命中率`，Tab 后走同句级 token/映射；非精确 TM 不出建议；(7) 输入/接受期间 IME、Esc、移动光标、失焦、切段、旧 hits 失效仍立即收起，无新网络/正文日志。

**打包安装版复测记录（2026-12-18，通过）**：从 `main` `8f58265`（package version 2.4.1）用 PyInstaller 重建 sidecar，electron-builder 26.18.0 生成 `Serapi-Setup-2.4.1.exe` 与同资源 `dist/win-unpacked`；`verify-clean-package.cjs` 报无本地 Chromium profile/user data。为不覆盖现有安装，复测启动的是**与安装包同 app.asar 的 win-unpacked 二进制（未运行 NSIS Setup）**：fresh `LOCALAPPDATA`、fixture 模式、CDP 9226，纯合成 2 段（旧段有保存译文、当前段同源句空译文；不写真实项目）。app.asar 含 `workspace/inline-assist-v2-core.js`，`Serapi.exe` 版本 2.4.1，大小/哈希见下。

- 旧段同源句候选 + 三元组：聚焦并设定目标选区后调用 `evaluateSentence()`，ghost=`打开设置界面。`、meta=`句级复用 · 同文档 #1 · 完全一致 · Tab 接受 · Esc 关闭`，kind=`sentence-reuse`、rowNo=1。
- 真实 CDP 输入 `打开`：ghost 文本只显示 `设置界面。`，meta=`句级续写 · 同文档 #1 · 前缀匹配 · Tab 接受 · Esc 关闭`；kind=`sentence-continuation`、targetText=`打开设置界面。`、suffix=`设置界面。`，ghost 父节点为 BODY/在编辑根外；target.dirty 变 true。
- 真实 Tab：target 文本从 `打开` 变 `打开设置界面。`（只补后缀），tgt=`打开设置界面。`、dirty=true、ghost hidden=true、candidate=null。
- TM 对照（内存清空旧段同句译文后注入一条合成 TM hit `src=当前源句`/`rate=99%`）：ghost 文本=`打开设置界面。`、meta=`TM 精确命中 · 合成TM-A · 完全一致 · 命中率 99% · Tab 接受 · Esc 关闭`，kind=`tm-reuse`；真实 Tab 后 tgt=`打开设置界面。`、dirty=true、ghost hidden。
- 构建产物：`Serapi.exe` SHA-256 `A16E1EE1553951C170ADD0B18B787322FBD561977D2A85BC86A59D0BEEB25948`；`Serapi-Setup-2.4.1.exe` SHA-256 `F5D73C00C5A2E8F55BF9E0B5AEF6BF5F994FACD83A4A1E4DB41D269C7BC8FE89`；app.asar 2,710,321 bytes。未跑 Setup 安装向导，发布前如需 Setup 实装请另在可覆盖安装环境复核。

**用户安装版复测（2026-12-18，通过）**：用户确认安装版 v2.5.0 的 inline assist 新功能复测通过；v1 E310–E312 与 v2 第一片 E325 进入可发布证据。此前 win-unpacked 抽测仍保留为开发记录；其他写回/确认等功能沿用之前版本真机测试证据。

## E326 保存后拒绝事务：保存失败零拒绝、显式 rowId、真实回执（2026-12-21，离线守卫通过，待真机）

背景（ADR-0019）：用户在 2.5.0 报告已确认/R1/R2 或 edited 段编辑后 Shift+Enter，服务端状态 rejected 但正文未同步；后一轮 Ctrl+S/确认段拒绝/edited 段拒绝均正常，未复现具体根因。代码上仍存在：save 失败无返回值、拒绝不看结果、只按段号重解析 rowId、只等 bridge 受理不等真实 `row-action-result`。

修复：`write-back.saveCurrentSegment` 返回显式 `{ok,wrote,stage,reason,rowId,status}`；`rejectCurrentSegment` 固定行身份，dirty/异文先写且保存成功才发拒绝，保存失败/策略阻止零拒绝；拒绝走 intent=reject 的 WritePolicy；桥接 `rejectSegment(rowNo,rowIdOverride,requestId)` 使用写回同一 rowId 并回传 token；workspace 等匹配 reject 的真实回执（mappedStatus=rejected）才置 rejected/清 dirty/自动前进；提交中防重复快捷键、其他行可操作，迟到/旧 token 不结算新事务；拒绝失败保留已保存正文、不冒充拒绝；较新本地编辑保留。`app.js` 的拒绝业务逻辑移入 write-back owner，仅留一行 wiring（app.js 行数下降）。

守卫：`tests/test_reject_transaction.js`（写失败/保存策略/拒绝策略零 reject、写回+拒绝同 rowId+token、真实回执前不置 rejected、失败不自动前进、较新编辑保留、save 显式结果、watchdog 被作废）；`tests/test_new_editor_actions.js`（显式覆盖 rowId 不按 rowNo 重解析、requestId 回传）；`tests/test_write_flow_guards.js`、`tests/test_editor_actions.js`、`tests/test_engine_events.js`、`electron/tests/workspace-contract.js`。

真机/安装版冒烟（仅合成/脱敏数据）：

1. 分别对 confirmed、R1、R2、edited 行做小修改后 Shift+Enter；慢网下观察该行先显示“保存并拒绝中…”，其他行仍可操作；最终服务端正文为新内容且状态 rejected；若在结果到达前手动去别的行，原行结算不拉回、不误拒绝别行。
2. 构造保存失败（只读/锁定/跟踪修改/策略阻止/断网）后 Shift+Enter：确认不发拒绝、状态不变、内容与草稿保留、原因可见；构造保存成功但拒绝失败：确认不显示 rejected、正文已保存、不自动前进、可重试。
3. 用测试钩子或延迟回执确认：只收到 bridge 受理时仍显示提交中、不提前清 dirty/不置 rejected；旧 rowId/旧 token 的迟到回执不改当前行；较新本地输入不被结算清掉。
4. 记录构建号、段状态、服务端回读文本/状态、耗时与是否复现；未安装版验证前只写“离线实现，待真机验证”，不写“已修复”。

## E327 确认 watchdog 被后续动作作废（2026-12-21，离线守卫通过，待真机）

背景（ADR-0019）：Ctrl+Enter 确认后立刻 Shift+Enter 拒绝，watchdog 3 秒后仍按“必须 confirmed”检查，合法 rejected 被报“确认状态未收敛”。用户最新复测未再报，但旧确认事务未被保存/拒绝作废仍是代码缺陷。

修复：显式 save 与 reject 入口先 `clearConfirmWatchdog(同 key)` 作废旧确认事务；后续编辑仍走既有 clear；迟到/已清事务的轮询回执不判失败；只有无后续用户动作仍未 confirmed/内容不一致才告警。确认后拒绝不再报未收敛；“保存/拒绝失败”与“确认未收敛”文案分开。

守卫：`tests/test_reject_transaction.js`（拒绝/保存路径作废 watchdog 调用、拒绝失败不告警路径）；既有 `tests/test_confirm_coordinator.js`（clear 后迟到回执不误报、仅读不写）、`tests/test_write_flow_guards.js`、`tests/test_engine_events.js`。

真机/安装版冒烟（仅合成/脱敏数据）：

1. 对一行 Ctrl+Enter 确认后立即 Shift+Enter 拒绝（包括慢网与确认 pending 时），等待 3–10 秒与后续状态轮询；确认不出现“确认状态未收敛” toast/状态提示，最终按真实回执显示 rejected。
2. 再做确认后立即 Ctrl+S、确认后再编辑、确认后再次确认；旧 watchdog 不得误报，未获服务端确认的新确认仍按现有规则收敛或告警。
3. 对照：确认后不再有用户动作但服务端一直 edited/内容不一致时，仍应看到未收敛/内容变化提示，不把告警整个关掉。记录构建号、操作顺序、状态与结果；未安装版验证前不写“已修复”。

## E328 inline assist V3-lite：会话全文快照、对齐组、字面相似与替换式续写（2026-12-21，离线守卫 + 合成评测通过，待真机）

范围（ADR-0018）：当前文档会话内全文快照（复用只读 `scanRows`+归一化，仅内存，按文档代次丢弃旧快照）；句元以句末标点切分、换行/缩进为软空白；同一行内保序对齐组 `1:1/1:N/N:1/N:M`，`1:1` 直接对齐可信、其余为“对齐推断”，置信不足不出；合句组必须整组源句在当前段连续出现；候选排序 `1:1 精确 > TM 精确 > 推断精确 > 模糊 1:1 > 模糊推断`，同档前段优先、近前段/近后段优先；后段只前缀续写且标“后续段 #N · 状态”；模糊只做字面相似且只在已有非空目标前缀匹配时出现，数字/变量字面相等，最短句长/阈值由合成评测校准；Tab 前只读重取来源行校验，变化/缺失/超时失败关闭；纯文本单句目标组才启用替换到当前目标句末（含标点）的“Tab 替换句尾”，带 Tag/换行/多句目标组不自动删；ghost 在会遮住编辑区正文或替换旧尾时降级为紧凑徽标，完整候选放底部状态栏预览；不新增远端同步、定时重扫、实时写回、持久化/模型/网络目的地。

守卫：`tests/test_inline_assist_v3_core.js`（软换行句元/token、1:1/1:N/N:1/混合组、合句组绑定、精确/前缀、模糊仅输入前缀/数字变量/最短长度、后段标签/仅前缀/排序、TM 优先于推断、Tag 归属）；`tests/test_inline_assist_v3.js`（首次进入才后台扫一次全文、未加载全文旧段候选、Tab 前按 rowId 校验/失配不插入、纯文本替换范围与一次普通编辑、尾部已一致不出、后段空目标不弹、同代打字不重扫、代次切换重建）；`tests/test_inline_assist_v3_eval.js` + `scripts/eval_inline_assist_v3.mjs` 13 条合成（7 正/6 绝不能提示，0 误报）；既有 `tests/test_inline_assist_core.js`、`tests/test_inline_assist.js`、`tests/test_inline_assist_v2_eval.js` 不回退。

真机/安装版复测（仅合成/脱敏数据；不记录真实正文、URL、GUID）：

1. 当前文档放一条未加载远段（已保存译文），当前段源句与它逐字相同：进入当前段译文，后台扫描完成后应出现同文档候选（未输入不脏）；Tab 后经校验再走普通插入/草稿/QA，不自动保存/确认/写回。源句因空格/换行/全半角/标点归一后相同也命中；旧段源/目标句数不等但能推断成组时 ghost 明示“对齐推断”。
2. 合句/拆句：旧段多句合译为一句/一句拆成多句，验证整组源句才出整组译文；当前段只出现组内一句不得弹整组。带 Tag 的句对只走既有 occurrence 映射，映射不过的 Tag 不插入；模糊候选必须零 Tag 跳过。
3. 模糊：空目标不弹；输入旧译文前缀后才出现，ghost 显示“相似”和来源；改一个数字/变量或短句不应误提示；修改来源旧段后（不刷新本页）再 Tab 应取消并提示候选已变化，不能插入旧译文。
4. 后段：空译文不主动给后段；输入前缀匹配时显示“后续段 #N · 服务端状态”，同档前段候选优先。
5. 长句修改：在句中已有旧尾处输入前缀，ghost 应降级为紧凑徽标（不盖住正文/旧尾），完整候选在底部状态栏预览；Tab 显示“替换句尾”语义，只把光标到当前目标句末（含标点）的纯文本旧尾替换为缺失后缀，后续句不动；Ctrl+Z 一次恢复旧尾。含 Tag/换行或目标组为多句时不得自动删；旧尾已等于后缀不出建议。
6. 等待校验期间继续输入/移动光标/切段/切文档：不得在错误位置插入；文档切换后旧快照候选不出现，不持续定时扫全文；IME 组合/非折叠选区/锁定仍失败关闭。记录安装版构建号、段号、候选类型/来源、是否校验取消、替换句数、结果与耗时；未安装版验证前只写“已实现，待真机验证”。

## E329 V3-lite 全文快照切文档内存峰值/卡顿（2026-12-21，dev 复测改善，待安装版）

根因有两层：① 初版 `loadFullDocument` 复用过滤用 `loadFullTextCorpus()`（`workspace.normalize` 整文归一化并常驻），又保留整份 `rows` 副本并一次性同步 `buildIndex`；切文档时旧快照保留到新扫完，峰值叠加。② 改直接 raw scan 后仍让一次 `scanRows` 把整份3618行 IPC进 renderer、由接线层一次遍历适配，峰值/长任务依然明显，未达到“不拖慢其他程序”的底线。

最终修复：`scanRows(count,start)` 增加可选分页（`rows_api.scanPage`，每次最多256行；不写可见窗口/cache，不触发 filter 归一化缓存）。renderer 的 `scanDocumentPage` 每页经 `runsFor` 适配后按96行块建索引，逐块清空旧页引用并主动 yield；页间再让出事件循环。`prepare` 在代次变化时立即丢旧 snapshot、取消旧页循环；只留紧凑 `entries/byRow`（不保 raw rows/重复 source 字段），`refreshRow` 用 byRow 单行替换。`getSnapshot().rows` 不再存在。不新增网络、持久化或正文日志。

守卫：`tests/test_inline_assist_v3_memory.js`（有界256行页、逐页释放、停页、代次立即释放旧索引、refreshRow 单行、app 两处 `runsFor` 接线、无 `loadFullTextCorpus`）、`tests/test_rows_scan.js`（分页只取一页/短末页/越界500拒绝）、`tests/test_inline_assist_v3.js`、core、`eval_inline_assist_v3.mjs`。

dev 对比实测（同机、同一口径，仅元数据；真实 MTPE 3618段 ↔ 合成2500段）：V2+bugfix baseline 切换：Electron总WS峰值约1386MB/private842MB，主线程50ms timer最大间隔约524ms，静置强制GC后WS981MB/private494MB。paged V3 切换+聚焦触发索引：峰值1293MB/private765MB（前一轮含更强GC噪声最高约1398，与V2基线同量级），主线程切换阶段最大397ms、索引构建阶段172ms；强制GC静置后WS970–1035MB/private492–539MB；V3索引阶段瞬态约+50MB，静置后额外常驻≈个位数~十余MB（JS heap约22–28MB）。结论：paged V3 不再造成 V3独有的大量峰值/秒级阻塞；绝对约1GB WS是 Electron+文档基线的既有成本（V2也~981MB WS/494MB私有；WS求和会重复计入共享页，不等于实际私有物理内存），需整体性能项目另治。安装版仍需复测深段大文档的鼠标响应/内存回落/切回后文本状态不变。

## E330 V3-lite 真实 scanRows/windowRows runs 适配（2026-12-21，dev 真机通过，待安装版）

根因：真实 bridge `scanRows` / `windowRows` 的 `srcRuns`/`tgtRuns` 是单行扁平的 token 数组；工作区 `getRuns` 是按行二维 runs。旧 V3 直接把原始行喂给 `buildIndex` 导致0条索引（不出候选）；Tab 校验重取的 `windowRows` 回包也没适配，合法候选被 `verifyCandidate` 误判来源变化并取消。合成测试都用了二维行结构，未覆盖 bridge 实际形状。

修复：`scanDocumentPage` 与 `verifyRow` 接线处均用 `runsFor(row, "src"/"tgt")` 做轻量适配（处理换行/换行 Tag）后才进 core；`inline-assist` 的 V3 启用 gate 改为 `deps.scanDocumentPage`。core 的匹配/排序/映射语义不变。守卫：`tests/test_inline_assist_v3_memory.js` 检查两处 `runsFor` 接线与无 raw 数组保留；`tests/test_inline_assist_v3.js`、core、eval 全部通过。

dev 真机记录（真实 MTPE 文档，无空译段，使用已有局部前缀的 reviewer2 段）：V3 候选类型 `sentence-v3-continuation`，label `句级续写`，来源 `同文档 #1`，reason `完全一致`，缺失后缀2字；ghost 因会遮正文降级为 `inline-assist-ghost compact`（root hidden）且状态栏 `.inline-assist-preview` 可见（textLen=2）。Tab：经 `windowRows` rowId/源句/目标校验通过后仅补缺失2字，目标7→9、dirty/userEdited=true、未保存；随后 undo 后文本与 `tgtRuns` 与测试前备份完全一致（长度7），清掉本地草稿并把 dirty/userEdited 复位后服务端回读与备份一致、状态仍 reviewer2；未发生写回。验证用的候选/正文均未进入回复、日志或提交。安装版仍需复测完整 E328 的合拆句/推断/模糊/后段/替换句尾条目；未安装版前只写 dev 通过。

## E331 paged V3 末页越界 HTTP 500（2026-12-21，dev 发现并修复，待安装版）

根因：`scanPage` 初版只用 `start+256` 发 id、未按 total 夹紧。3618行文档在 start=3584 的最后一页请求3584..3839，memoQ 返回 HTTP 500；layer 判 invalid→`failedGeneration`，前14页虽成功但V3索引0条，回到v2。修复：`scanPage` 读取 `deps.rowTotal()`/`state.total`，`end = Math.min(total, start+size)`，`done = total ? end>=total : short-page`；`start>=total` 直接返回空 done；`scanRows` 不传 start 的旧整文调用保持原样供过滤复用。守卫 `tests/test_rows_scan.js`（fake 对越界id返回HTTP500，覆盖分页单页/短末页/总页恰好到total/超过末尾/不改可见窗口）；`tests/test_inline_assist_v3_memory.js` 覆盖逐页256调用的读取释放路径。

## E332 整体文档切换内存/性能（2026-12-21，dev 单实例对比改善；反向切换残余 ~0.3s，待安装版）

范围（用户 Q1–Q4 已确认）：先解决切换主线程卡顿与瞬态峰值，再追 GC 后常驻内存；保留现有虚拟列表，不换第三方库、不加常驻 worker、不手动 GC、不改 Electron 底层参数、不触碰写回/状态权限。

修复：① `engine-sync` 在 `docChanged` 时保持旧虚拟窗口直到替换 snapshot 安装后才重设虚拟状态和建立新骨架，过渡期间任何重绘都只画可视窗口，不再整表3618/2500行 HTML；② `segment-list` 的 rAF 高度测量合并（同帧多 render 只有一帧），`measureSegmentWindow` 批量读→批量写，最多一次修正，修正渲染不排下一轮 measure，缓存命中零重写；③ `applyPreviewContext` 一次建 rowNo→seg Map（去掉逐行 `segments.find` O(N×M)），`previewRows[no]` 仅存 maxLen/previewTextLines；④ `editor-render.syncTargetEditorLayout` natural heights 全批读后再统一写 row/line/number/editor height，去掉每行 rect读→写强制布局。

dev 单实例前后对比（同机、同口径；先清掉之前残留的另一个 Electron 实例。仅元数据，不记录正文/名称/GUID）：修复前 GC 后约 WS951MB/private446MB；3618→2500 切换未GC峰值 WS1529/private997，8秒后1439/962；采样曾 virtualRowsEnabled=false、最多挂载 `.seg` 3618、DOM峰值34898。CPU profile 首次切换 READY约6.0s、50ms timer最大间隔约1037ms，`renderSegmentList` self约606ms、`applyPreviewContext`+find约250–300ms、getBoundingClientRect多次合计>700ms。修复后主方向：READY约0.39s、timer最大间隔159ms（无profiler run 115ms）；全程 virtual=true，最多 `.seg` 14、DOM峰值2811；renderSegmentList约6ms、applyPreviewContext约3ms；无probe内存运行 GC前950/436 → 峰值1212/650（加布局批处理后的clean run：961/465→1145/598→final GC1043/552，final GC含新文档缓存/V3索引，绝对值未明显低于初始）。反向切回3618段：READY约0.44s，timer最大间隔约322–340ms（修复前约488ms），尚未稳定≤250ms目标，列为残余优化项；核心整表重建与DOM/private峰值已消除。

安装版复测清单：真实长文档（≥3000段，含多行/Tag、深段记得位置）与另一文档来回切3次，观察任务管理器总内存峰值、鼠标/滚动/键盘是否持续响应、无白屏闪烁/选中段错位/跳回旧位置；切回后当前段、译文、dirty/草稿、状态、过滤、QA、TM/TB、预览信息、行高与“回到当前段”保持；编辑后未保存/已保存两态验证。未安装版前只写 dev 结果。

## E333-Mac 冷构建生成 Engine Bridge（2026-12-21，arm64 本机包待真实 memoQ）

1. 在干净工作树确认没有 `bridge/bundle.js`，先执行 `node electron/tests/packaging-contract.js`；两个 Mac 入口都必须在 `electron-builder` 前执行 `npm run build:bridge`。
2. 用本机架构执行 `CSC_IDENTITY_AUTO_DISCOVERY=false npm --prefix electron run dist:mac:dir -- --arm64`，并另外执行 `CSC_IDENTITY_AUTO_DISCOVERY=false npm --prefix electron run dist:mac -- --arm64` 生成目录包、DMG 和 ZIP；不打开现有安装，不使用真实 memoQ 项目/TM/TB。
3. 检查 `.app/Contents/Resources/bridge/bundle.js` 非空且与本次 `bridge/bundle.js` 逐字节一致，记录 SHA-256；DMG 用 `hdiutil verify`，ZIP 用 `unzip -tq` 和解包资源比对。
4. 从本次生成的目录包和 ZIP 解包副本分别启动，使用独立 profile/home 与合成 Engine 页。宿主日志必须出现 `engine bridge ready` / `engine bridge injected`；renderer 必须观察到 `__md.ready`、`listRows`，并经正常 IPC 成功调用只读 `capabilities`。文件存在、sidecar ping 或 mock Bridge 不单独算通过。

结果口径：最新 main 的未修复入口实测 `dist:mac:dir` 退出 0 但包内缺 Bridge；代码修复后的目录包/DMG/ZIP、同包 Bridge 加载和 inline assist/长文档合成路径分别记录。物理中文 IME、真实 memoQ 登录/项目、签名/公证/Gatekeeper、实际更新仍为 `☐ 未验证`。
## E333 无选中记忆文档切换仍停在旧深处 / 已翻译字数不更新（2026-12-21，用户截图报告，dev 通过，待测试与安装版）

现象：从 A 文档1000多段位置跳到**没有选中段记忆**的新文档；选中段已是第1段，但虚拟列表仍显示1000多段附近的“加载中”，底部已翻译字数仍是旧文档数据。

根因：无记忆时 `restoreRememberedRow` 直接返回 false；`applySnapshot` 换新文档后没有清 `#segList.scrollTop` 与 `segWindowState`，当前行已等于第1段也不经过 `selectSegment` 的滚动，于是虚拟窗口按旧偏移继续挂载。进度侧 `page-meta.refreshPageMeta` 在文件变化时把重置写到不存在的 `ctx.ctx.*` 抛错，后面的新 projectInfo/清进度/渲染/刷新均未执行；旧 rowMeta 在途响应也缺少文档身份校验。

修复：① `segment-list.resetSegmentListForDocumentChange` 清 scrollTop=0、虚拟窗口锚点、用户滚动时间和程序化滚动时间；`engine-sync` 在 docChanged 的 replacement snapshot 安装后、`ensureVirtualScaffold` 前调用，因此无记忆 fallback 从第1段顶部开始，有记忆的 restore 再按要求滚到深段。② `page-meta` 修正为 `ctx.nativeProgressAt/AttemptAt`，按 `currentDocumentUrl`（并兼容文件变化）判定切文档，清旧 nativeProgress/nativeCounts、强制 refreshNativeProgress，并丢弃切换期间迟到的 pageMeta 响应。③ `app.refreshNativeProgress` 记录请求所属文档，旧文档响应不写新文档；若切文档时旧 rowMeta 仍在途，强制刷新排队，结束后立即发新请求。`engine-sync` 在新文档装入时主动 `refreshPageMeta`，不等5s轮询。

dev 元数据验证（仅段号/scrollTop/首末行/字数统计，不记录正文、URL、GUID）：先备份并临时删除目标2500段合成文档的 `serapi:lastSegmentByDocument` 条目，保留其他条目；从业务文档996（切换前底部为旧文档126,363 / 199,076字）切换后1秒与4秒均为 `current=1, scrollTop=0, firstRow=1, lastRow=14, rows=14`，底部`2,999 / 56,855 字`，与旧文档明显不同，不再显示1000+加载行。随后原样恢复备份（4条记忆都在），切回业务文档 `current=996, scrollTop=63358, firstRow=988, lastRow=1001, rows=14, dirty=0`，底部为业务文档当前统计126,479 / 199,076字。说明无记忆回退与有记忆恢复两条路径都正确。未编辑任何业务正文/草稿。

守卫：`tests/test_page_meta_progress.js`（A→B清理、同文件名不同URL也清、强制刷新、迟到 pageMeta丢弃）；`tests/test_segment_list_perf.js`（reset清scrollTop/windowState/scroll stamps）；`tests/test_workspace_perf_guards.js`（docChanged reset 在 scaffold 渲染前且刷新pageMeta）。安装版待复测：真实有/无记忆两篇文档双向切换，核对第1段或原深段定位、列表可见行、底部字数、翻页后虚拟窗口与「回到当前段」按钮。

## E334 跨文档状态与迟到异步结果加固（2026-12-22，离线通过，待 dev/安装版）

范围：跨文档本地编辑/草稿串写；迟到 save/confirm/ack 覆盖新输入/新草稿；filter 预检旧任务复活；虚拟块切换期缓存污染；preview-context 迟到 push；document generation 统一与版本化 adapter 契约。

实现要点：local-edit-state 仅在 `!docChanged` restore（切换前仍 capture，旧草稿按旧文档 key 落盘）；草稿 key 为 `serapi:draft:v2:<encodedDocument>:<rowKey>:<srcLen>`，旧无文档 key 不自动认领；write-back 同 generation+key single-flight、await 后复核 generation/localSeq/当前 segment，迟到结果不覆盖新 tgt/dirty/draft，只更新实际写入基线；confirm 请求带唯一 token、row_ops 透传 requestId，engine-events 验证 rowId/requestId 且 dirty 时不清草稿；reject pending set 跨对象替换仍忙、waiters 只允许当前 attempt 删除、reject/watchdog generation+localSeq 失效；filter preflight 先占 seq，await 后旧 run 不调用 mod.run；虚拟 load 及滚动 timer 要求 virtualDocumentUrl 与 currentDocumentUrl 相符，transition清理后不再将新文档 block 混进旧列表；preview bridge 用请求 token、workspace 只接收当前 generation 前缀 push；E333 reset 先开 programmatic 窗口再 scrollTop=0，并清 segRowHeights；nativeProgress/page-meta 用 documentGeneration 识别 A→B→A stale，切换同步清旧 footer 并强制刷新。capabilities 加法返回 adapter schema v1，bridge writeSegment/行操作在 capabilities 可用时要求 schemaVersion=1+writePolicy，否则 fail-closed unsupported。

离线验证：E334 新增/扩充的 `test_persistence_core.js`、`test_write_flow_guards.js`（single-flight/stale response）、`test_engine_events.js`（rowId/requestId/dirty ack）、`test_confirm_coordinator.js`（generation/localSeq）、`test_workspace_perf_guards.js`、`test_capabilities.js`（adapter metadata）及既有 filter/virtual/page-meta 测试均通过；本轮未做安装版真机复测。保留旧未修高风险项在 `docs/BACKLOG.md`，不在本 E334 中冒进改变乐观确认业务策略或 inline-assist 匹配语义。

## E336 inline-assist 失败即关闭（2026-12-22，离线通过，待真实 Electron）

- 窄屏/长段/行首使 compact ghost 仍与 `.b-target-editor` 重叠：不得显示 active 候选，Tab 不得被 preventDefault、不得插入 suffix/token；statusbar preview 也不得残留。
- V3 同文段候选：Tab 触发验证后暂停 verifyRow（慢网络/延迟），期间移动 caret 或改 prefix；恢复后不得插入，ghost 应保持/关闭而不是用旧上下文接受。
- V3 同可见文本只改 Tag 名称/结构/位置：Tab 验证应失败并取消，不得插入旧 cached nativeRef tokens。
- 离线：hidden-overlap ghost case、deferred verify + prefix change、same-text changed-tag identity 均有回归；真实几何命中频率与真实 verifyRow 延迟待安装版冒烟。

## E337 autosave 模型快照（2026-12-22，离线通过）

- 对已有 _serverTgt 基线的段执行：Ctrl+A 清空、整段插入含换行 Tag 的 TM、采用相似句/模板、copySourceToTarget；在 280ms 内刷新/崩溃应恢复刚改的新内容，不是旧 DOM。
- copySourceToTarget 未继续输入也应生成新草稿。离线守卫覆盖 manager explicit snapshot 与四个调用点。

## E338 status-sync 在途队列 + 术语 envelope（2026-12-22，离线通过）

- 状态事件 A 的 rowStatuses/listRows 尚未返回时收到 B 的新 rowIds；A 完成后应继续刷新 B，不能被丢或只等长轮询。
- 术语新编辑/快速添加：HTTP 200 + `Success:false` 或 `Value.Result != 0` 必须显示失败，不得推成功；HTTP错误或非 JSON response 明确失败。
- 诊断日志中不得出现 raw response body/术语正文，只允许 endpoint/status/url。真实 memoQ 版本的 envelope Result 字段与错误文案待安装版确认。

## E339 V3 freshness（2026-12-22，离线通过）

- 原空译行成功保存/确认后，切到其他已有译文行应能立即将其作为同文复用候选，无需重新打开文档。
- 远端 row-content-updated 修改已加载行后，候选应反映新译文；不可用旧 entry。切文档后旧 snapshot 应释放并重新扫描新文档（观察内存/扫描次数）。

## E342 filter/preview 真机取样（2026-12-22）

- dev 登录后打开 2500 行测试文档，只读 rowStatuses 统计：edited 2274 / reviewer2 132 / confirmed 77 / reviewer1 16 / rejected 1，无未知状态；native filter 编辑 2274、确认 77 与扫描一致（当前版本/当前文档未发现 ranges 漏行）。
- previewContext 解析 previewRows=2500，每行2条 metadata（表格位置、ID注释）；maxLen全0、无 speaker，当前版本未复现本地化/class 缺口。
- 所有探测后过滤器恢复“全部”，未编辑正文，DevTools已关闭。

## E343 dev 回归（2026-12-22，真机根因 + 离线通过）

- 设置→TM/记忆插入模式切“覆盖整段”，再点 TM：整段 target 被替换，不再是光标处插入。
- 切换文档后选中第4段/有 draft 或空 target 段：左栏/中心/右栏状态应稳定在服务端 canonical 状态，不再约400ms 在编辑/未译间抖动；Engine DOM remote 事件只能升级不能降级。
- 段信息：当前 dev 实测 previewCount5 / maxLen10 / 2 条 previewTextLines，infoBody 可见显示3条；若仍复现缺失需记录切文档前后、当前段、是否折叠、console错误。

## E344 状态定向事件（2026-12-22，真机验证）

- E343 后行4仍抖动：stack 显示 applyEventStatus（定向事件 untranslated）与 refreshVisibleStatuses（edited）互写。E344 非授权降级先 verification，不直接覆盖。
- 重启最新 dev，5 秒×250ms 观察 5 段：changes=[]；wholeInsertMode()=replace；行4 mq:rxt 解析 normal，仅 mq:ch 为 newline。

## E345 preview 超时重试（2026-12-22）

- 2.5k 文档切换后 preview 卡 pending 场景：12s 后应转 error 并自动重试，最终 previewRows=2500、段信息显示。

## E346 大文档状态全量收敛（2026-12-22，真机验证）

- 切回2500行文档，force refresh 后 workspace 状态应等于 canonical：edited2274/rejected1/reviewer2 132/confirmed77/reviewer1 16。

## E349 文档身份/草稿迁移（2026-12-22，真机 dev）

- 重启分支 dev：getDocumentIdentity 返回 canonical docKey + generation；真实 2500 行文档 previewRows=2500，约18秒内状态自动收敛到 canonical（edited2274/reviewer2 132/confirmed77/reviewer1 16/rejected1）。
- 合成同文档 v2 旧键（raw URL 带尾斜杠/query/hash）：resolveDraftStorageKey 迁移到 v3 hash key，v3 有值且 v2 已删除；临时键已清理。
- 现有其他文档 v2 草稿保持未认领（v2=1），6 个旧 unscoped 键保持不动。

## E350 ADR-0022 rowId string 真机（2026-12-22，dense 当前版）

- 重启 ADR-0022 分支 dev：2500 行加载正常，previewRows=2500，状态自动收敛 canonical（edited2274/reviewer2 132/confirmed77/reviewer1 16/rejected1）。
- 对当前行 rowNo10/rowId"9" 调 refreshRowCacheByRow("9")：bridge ok，服务端 row 回读成功，workspace 缓存更新，证明当前 dense memoQ 接受 string rowIds 的 rows refresh 请求。
- 第3阶段：对 rowNo10/rowId"9" 真实 confirm（saveCurrentSegment(true)）发送 string rowIds；返回 pendingConfirm，约1秒后本地状态变 reviewer2、dirty false，自动前进到 row11；服务端确认接受 string rowIds 批量 confirm 并到达终态。
- 阶段5 preview rowId string 映射重启 dev：2500 行文档 previewRows=2500，dense 当前版通过。
- 阶段6 重启 dev：capabilities.adapter.rowIdentity 返回 schema opaque-rowid-v1/mode dense-positional；2500 行与 preview2500 正常。
- 阶段7 重启 dev：capabilities dense-positional 下强制 refreshVisibleStatuses(true) 返回 true，2500 行状态收敛；读取/显示 rowId 为 string，preview2500。
- 仍缺真实 opaque/sparse 服务端；该部分只能 synthetic contract，不能称真机通过。

## E351 ADR-0023 Bridge handshake（2026-12-22，真机正常路径）

- 重启 dev：engine `__serapiBridgeReady` ok=true、injectId=inj-1、buildId 与当前 bundle hash 匹配、modules loaded37 failed[]、`__md.ready=true`。
- 启动稳定后 workspace：2500行，previewRows=2500，状态 canonical（edited2273/rejected1/reviewer2 133/confirmed77/reviewer1 16），说明正常握手无回归。
- 新离线守卫 test_bridge_ready_handshake：registry failed只记录模块名/固定code不含异常原文，main 有 handshake injectId/buildId校验、导航epoch与重试常量。
- 未完成：坏bundle/缺模块/超时/导航竞态的故障注入真机，workspace bridge-status fail-closed尚未接线。

## E351 负向：半就绪 bundle（2026-12-22，真机故障注入）

- 临时在生成 bundle 顶层调用 `__serapiBridge.fail("bridge.js", Error)` 后启动；buildId 变为半就绪 bundle hash。
- engine handshake：ok=false、modules.loaded=37、failed=["bridge.js"]、errorCode="module-init-failed"、__md.ready=false；registry 只记录 id+固定code，不含错误原文/private-url。表明 executeJavaScript resolve 不再被当 ready。
- 观察3秒/再6秒仍为 injectId=inj-1（只看到第一次失败 handshake），未观察到第二次尝试/新 injectId；有界重试真相需继续查，不能写“重试通过”。
- 已恢复原 bundle 并重启正常 dev；临时备份在系统 TEMP，不在仓库。

### E351 重试复测（2026-12-22）

- 修正子 frame did-start-navigation 重置后，再次注入半就绪 bundle：3秒窗口内已观察到 boot.injectId 从 inj-1 变 inj-2，证明重试已触发、上次未触发根因修复有效。
- inj-2 重新执行已定义的 bundle 在顶层 duplicate module 抛错，window.__serapiBridgeReady=null、window.__md.ready=false；等约7秒未见 inj-3/inj-4，也未误报 ready。现状是重试尝试到第2次就因非幂等重复注册失败，未满足“最多3次有界重试/可恢复”。
- 已恢复原 bundle 并重启正常 dev。

### E351 策略修订复测（2026-12-22）

- 依据真机 duplicate module 结果将自动整包重试收紧为仅“__md 尚未建立”的纯注入失败。
- 再次注入半就绪 bundle 8秒后：boot.injectId仍inj-1、ready.ok=false/module-init-failed、md.ready=false；没有 inj-2 重复注入，也没有报 ready。符合新策略：post-bootstrap 失败持久 failed，等待用户手动刷新/重载。
- 已恢复 good bundle 并重启正常 dev；still pending: workspace bridge-status consumer/manual reload UI 与纯注入失败 inj2 retry真机单独验证。

### E351 预启动异常重试（2026-12-22）

- 将生成 bundle 开头加顶层 throw（在 __md/registry 建立前失败）。修正重试定时器不再被导航 epoch 增代取消后，真机观察到 inj1→inj2→inj3→inj4，随后稳定在 inj4，不再增加；所有尝试 md=false、ready=false，证明纯注入失败最多3次重试后有界停止。
- 首次修正后曾出现 inj5（重试预算被 did-start-navigation 清0导致超限）；改为目标级 __serapiInjectRetries 计数、仅成功清零后复测 final inj4，满足最多3次重试。
- 已恢复 good bundle 并重启 normal dev。
- 已恢复 good bundle 重启 normal dev。

## E352 bridge timeout / write gate / Reload（2026-12-22，真机故障注入）

- bundle 末尾加 pending Promise 使 executeJavaScript 悬挂：15秒后 workspace bridgeHealth state=failed/errorCode=handshake-timeout/injectId=inj-1；页面内 bridge ready 对象存在但 main 未接受为 ready。
- UI toast Bridge 未就绪并出现 Reload Engine 按钮；调用 saveCurrentSegment(true) 返回 ok=false/stage=bridge/reason=bridge-not-ready:handshake-timeout，未写回。
- 点击 Reload：仍为坏 bundle 时 injectId 变 inj-2、继续 failed/timeout，按钮仍在。
- 恢复 good bundle 后点击 Reload：main 清缓存重读 bundle，injectId=inj-2 后 bridgeHealth=ready、errorCode空、buildId匹配当前good、按钮自动移除、segments2500。
- term editor 真机 failed 状态点击：设置 bridgeHealth=term-smoke 后点击 #actQuickTerm，toast “Bridge 未就绪：已禁用术语写入，请刷新或重载 Engine Tab”；打开术语对话框填入唯一测试术语并点击 #termSubmit，同样只出现禁用 toast、不进入写请求，未新增术语；已关闭对话框并恢复 ready health。

## E354 A-01 contract/schema（2026-12-22，真机当前版）

- capabilities.adapter：contractVersion=1/protocolVersion=1/editorVersion=unknown/capabilitiesSource=probe/schemaSupported=true/min-maxProtocol=1/statusVocabulary present/rowIdentity dense-positional；capabilityEvidence listRows=probe、confirm=probe。
- 模拟 ready 但 adapterSchema=2：saveCurrentSegment(true) 返回 ok=false/stage=bridge/reason=bridge-not-ready:unknown（原因码待细化 schema-unsupported）；quick-add 点击显示 Bridge 禁用术语 toast；随后恢复原 health ready。
- 仍待：real 13.0 fixtures A09 暂缓；feature evidence当前为统一 probe来源而非每feature单独探测函数。

## E361 第19段三换行tag写回误报 locked（2026-12-22 真机）

- 真机 row19 source view locked=true、target view locked=false。确认 writeSegment 在 requestedRid 未命中时可能回退 activeView(source) 并先报 locked 的不安全路径；已限制 requestedRid 只能使用同 rowId target view 或 directWrite。真实 insertTextAtTarget X + saveCurrentSegment(false) -> ok,wrote=true,已保存当前段。另提 Fiber预算(depth60/hooks80/total4000)作为鲁棒性，不作为已证实根因。

## E362 跳转旧 total100（2026-12-22 真机）

- 强制 documentRowTotal=100 后 set #jumpInput=1500 调 performJumpToSegment：返回 total=2500、cur=1500、toast 已定位到第1500段。新探测目标行成功扩张，不再误报只有100段。

## E368 连接页返回与 TM 详情默认高度（2026-12-23，dev）

1. 工作区加载后从账户/服务器打开连接页：右上角显示“返回工作区”，点击后回到当前段，文档/选择不丢；
2. 连接页按 Esc 或 Ctrl+Shift+W：关闭连接页并收起引擎页，回到工作区；仅首页时按钮显示“返回首页”；
3. 帮助/连接页/README 不再把 Ctrl+Shift+W 写成唯一返回方式；Esc 返回与按钮、快捷键行为一致；
4. TM 命中列表非阅读态详情默认最大高度为 `clamp(260px, 38vh, 420px)`；常见 1–2 行详情及底部差异摘要无需为看完而滚动，展开/阅读态仍占满并内部滚动；
5. 守卫：`tests/test_home_view.js`、`tests/test_hits_view.js`、workspace-contract。

## E369 内置常用词库、个人库迁移与 Tomoshi 可选安装（2026-12-23）

> 状态：历史记录。E373 已移除随包常用词库并取消旧版静默自动补装；以下保留 E369 当时的个人库迁移与 Tomoshi 载荷证据。

1. dev / 安装包启动后 `dictionary.info`：`ja-zh-thesaurus` 的 `exists/ready=true`；查 `食べる`、`確認` 返回简体中文释义，且日文词头（如 `確認`）不被繁转简改写；
2. 旧 `.memodesk\assets\personal` 配置：启动迁移后 `assets/config.json` 中 personal 路径改写为 `.serapi\assets\personal`；`dictionary.info` 不再显示旧路径，个人库查询仍命中；
3. 全新安装首次出现可选词典页，默认不勾选；勾选并完成安装后 `%USERPROFILE%\.serapi\dictionaries\tomoshi\` 存在 `tomoshi.ifo/.idx/.dict.dz` 与 README/LICENSE；取消则不创建目录；
4. 更新安装（`$INSTDIR` 已有 `Serapi.exe` 或卸载器）或本机已有 `%USERPROFILE%\.serapi\dictionaries\tomoshi\tomoshi.ifo` 时不显示可选页，不覆盖已有词典；
5. `dictionary.info` 应列出已安装 tomoshi 且 ready；查 `珍しい` 等词显示 Tomoshi 简体中文完整义项；
6. Setup 内包含 `resources/dictionaries/ja-zh-thesaurus`；不包含 `resources/sidecar/dictionaries`；
7. 守卫：test_assets、test_userdata_migration、test_packaging、test_release_ready、packaging-contract；本轮完成 dev 查询/迁移与 NSIS 构建验证，真实 Setup 页面交互待安装版复测。

## E370 静默更新可选 Tomoshi 与可选页页头（2026-12-23）

1. 已有安装发现新版本：更新浮层显示“同时安装 Tomoshi 完整日中词典（约 19 MB，可选，CC BY-SA 4.0）”，默认不勾选；已安装 Tomoshi 或只有浏览器下载时该项隐藏；
2. 勾选后点“下载并安装”：主进程收到 `tomoshi=true`，静默安装器参数带 `/tomoshi`，更新完成后 `%USERPROFILE%\.serapi\dictionaries\tomoshi\` 存在 `tomoshi.ifo/.idx/.dict.dz` 与 README/LICENSE/NOTICE；
3. 不勾选时静默更新只传 `/S`，不创建该目录；原生“检查更新”对话框同样提供默认不勾选的可选复选框，已装 Tomoshi 时不显示；不传 `/update-choice`（E373）；
4. 全新安装可选词典页页头两行为“可选词典 / Tomoshi 完整日中词典”，不再沿用目录页的“选定安装位置”；
5. 验证：更新浮层单测 + 契约；最终 Setup 从正常文件夹 `%TEMP%` 执行 per-user 静默安装（不勾选）成功且 Tomoshi 不存在；随后同一安装目录静默更新并带 `/tomoshi`，安装成功且六个文件到位；
6. 已知边界：直接在源码仓库 `electron/dist` 运行 Setup 时，electron-builder 26.18 per-user 运行检测会误报“Serapi 无法关闭”（无自定义页/新 appId 对照也复现）；把同一 exe 复制到下载或临时目录后安装成功。正式用户从 Release 下载后正常安装；源码目录内运行待上游修复/后续处理；
7. 守卫：`tests/test_update_overlay.js`、`electron/tests/packaging-contract.js`、`electron/tests/workspace-contract.js`；完整 GUI 全新安装三路径（不勾/勾选/本地已有词典跳过）仍未作为真机通过结论。

## E371 安装版词典 sidecar 随包更新（2026-12-23；自动补装已由 E373 撤销）

1. Windows `dist` / `dist:dir` / `dist:installer` / `dist:zip` 先执行 `npm run build:sidecar`；打包内 `resources/sidecar/serapi-sidecar.exe` 时间与当前源码一致，不能是 2026-12-16 旧构建；
2. 安装版（per-user 隔离安装）的 sidecar 通过 stdio JSON-RPC：`dictionary.info` 中 `tomoshi` 为 `exists=true, ready=true`；`dictionary.query 食べる/確認/珍しい` 命中 Tomoshi 简体中文词条；
3. 旧版应用静默/手动更新（只有 `/S` 或 `/currentuser`，无 `/tomoshi`）：**不安装 Tomoshi**（E373；此前 E371 的自动补装已删除）；E370+ 更新 UI 未勾选同样只传 `/S`，勾选才传 `/S /tomoshi`；
4. 守卫：`electron/tests/packaging-contract.js`（Windows dist 必须 build:sidecar；不得含 `update-choice`/自动补装；`/S` 不带 `/tomoshi` 不装）、`tests/test_update_overlay.js`、SMOKE_RESULTS E371/E373。

## E372 完整词典弹层正式接入（2026-12-23）

1. 在右栏查到 `見る` 后点击“查看全部”：不要求重新选中文本，打开完整词典弹层；E373 之后只保留 Tomoshi 来源：标题、1 个来源分组、1 条词条、6 个义项可见（原 2 来源/2 条词条为移除常用词库前的历史验证）；
2. 查 `かける`：同一 Tomoshi 来源下 5 条词条（掛ける / 駆ける / 欠ける / 賭ける / 翔る）全部展示；来源栏显示“5 条词条”；长释义按钮“展开其余 9 个义项 / 收起”可逐条操作；
3. 展示全部命中来源（侧车不再 `hits[:3]`）与每个来源全部词条（不再 `entries[:2]`）；来源不用编号、不用词库专属颜色，只靠来源名 + 许可 + 中性来源栏；颜色仅作 Serapi 品牌强调；
4. 加载态：打开后立即出现“正在查询本机词库…”骨架与 `aria-busy=true`；空态：未找到「word」+ 候选词按钮；错误态：失败原因 + 重试按钮；`Esc`/遮罩/关闭按钮关闭，焦点回到触发按钮，Tab 在弹层内循环；
5. 材质同步：浅色/theme-blue/violet/warm/mist、theme-graphite/dark、有无自定义背景、`panelOpacity`（`--panel-alpha`）、`bg-edge-only`、`perf-lite` 下弹层使用与 workspace panel 一致的背景/blur/边框/阴影降级规则，字体/颜色全部走现有 token（新增 `--font-dict-head`）；
6. 守卫：`tests/test_dictionary_view.js`（真实词条解析：通用词条格式/Tomoshi/个人库/未知格式）、`tests/test_dictionary_view.py`（状态/多词条/来源无编号无配色/玻璃 token/侧车不截断）、`electron/tests/workspace-contract.js`、`electron/tests/packaging-contract.js`；运行时 harness 覆盖 Loading/Empty/Error+Retry/展开收起/多来源/同名多词条；live dev 实测 `見る`、`かける` 与 dark/custom-bg 玻璃；
7. 18:11 整合包已安装到 `D:\软件\Serapi`；用户确认 2026-12-23 真机冒烟证据齐全（完整弹层渲染逻辑未变，安装版验收以用户复测为准）。

## E373 只保留 Tomoshi 可选词典（移除随包常用词库；不强制安装）（2026-12-23）

1. 仓库与安装包不再包含 `dictionaries/ja-zh-thesaurus` 或 `resources/dictionaries`；`dictionary.info` 不出现 `ja-zh-thesaurus`；`DEFAULT_DICTS`/`DICT_LABELS`/自动发现只保留 Tomoshi，个人库与用户自放 StarDict 仍可用；
2. 全新安装：可选页出现且 Tomoshi 默认不勾选；勾选并完成安装后 `%USERPROFILE%\.serapi\dictionaries\tomoshi\` 存在 `tomoshi.ifo/.idx/.dict.dz` 与 README/LICENSE；取消则不创建目录；
3. 更新安装（`$INSTDIR` 已有 `Serapi.exe` 或卸载器）：不显示全新安装页；应用内更新页仅在缺少 Tomoshi 且存在静默安装包时显示默认不勾选的 Tomoshi 复选框；勾选才发送 `/tomoshi`，不勾选只发送 `/S`，**旧版或手动 `/S` 更新不带 `/tomoshi` 时不得自动安装 Tomoshi**；本机已有 Tomoshi 时隐藏复选框/跳过，不覆盖；
4. 代码守卫：`installer.nsh` 不含 `update-choice` 或旧版自动补装分支；`main.js` 不再传 `update-choice`，`withTomoshi` 仅为 true 时才带 `/tomoshi`；
5. 构建与侧车：Setup 含 Tomoshi 可选载荷、无常用词库资源；`dictionary.query かける` 返回 Tomoshi 5 条词条；`dictionary.query 食べる` 仍返回 Tomoshi 简体中文释义；
6. 守卫：`tests/test_assets.py`、`tests/test_packaging.py`、`tests/test_release_ready.py`、`electron/tests/packaging-contract.js`、`tests/test_update_overlay.js`、SMOKE E373；18:11 整合包已安装（`resources/dictionaries` 不存在、asar 无 `ja-zh`、Tomoshi ready）；用户确认 2026-12-23 真机冒烟证据齐全；全新安装 GUI 三路径与旧版缺失 Tomoshi 的 `/S` 未逐项重跑，由安装器脚本/静态守卫覆盖。

## E379 单字中文术语高亮（待真机验证）（2026-12-24）

> 状态：☐ 未验证（离线单测 + fake DOM 通过，真实 memoQ 页面/安装版待真机）。只改术语高亮资格，不涉及写回/状态。

1. 准备含单个汉字 TB 术语（如「猫」「犬」）的合成测试段，打开该段，确认右栏 TB 命中列表显示该单字术语；
2. 观察编辑器：该单字汉字在对应原文/译文侧应出现术语高亮（`::highlight(serapi-term-src)` / `::highlight(serapi-term-tgt)` 背景），不再因只有一个字而不高亮；
3. 同段准备只含单个 ASCII 字母/数字/标点的 TB 命中（如 `A`、`7`、`.`）：确认这些单字符**不**触发术语高亮，正文中相同字母/数字/标点不得整片染色；空白与假名/谚文/emoji 等单字符同样不触发；
4. 回归：双字及以上 TB 术语仍高亮；重复命中仍只保留一条；长术语仍优先；同一侧仍最多 80 个术语；跨文本节点术语（如 `@` + 拉丁 token）仍高亮；
5. 守卫：`tests/test_term_highlight.js`（单字常见/扩展 A/兼容/增补平面 Han 放行；单字母/数字/标点/空白/假名/谚文/emoji 排除；去重/最长优先/80 条上限；fake DOM 断言单字 Han 生成 1 个 range 且同文本单字母不生成）、`tests/test_term_highlight_cross_node.js`、`tests/test_term_overlap_index.js`；离线结果见 PR；
6. 结果：☐ 未验证（待真实 memoQ 页面 + 安装版复测）。
## E378 编辑器单列复制 / 跨行 Tag 剪贴板 / 目的地校验粘贴（待安装版真机）

> 用户确认计划：Q3 单列复制 / Q4A 跨列回退 / Q5 粘贴按当前原文校验。当前只有离线、模块与静态契约证据；**未跑安装版真机前不得写成已修复**。使用合成数据（不要用真实正文/项目名/GUID）。

准备：一段原文两行以上、含普通 Tag 与至少一个换行 Tag（如 `mq:ch`），译文多行（可用合成段或粘贴合成内容），或选两段原文同类 Tag 不同的段落。

1. **单列复制 · 原文**：只在原文列跨行拖选（首尾都落在行中间）→ 粘到外部纯文本编辑器：只出现原文列所选文本，不含行号/目标计数/行网格/右侧每行字数或总数/译文列；行数与选区一致、无成串空行；首尾只含所选 span；Tag 只以可见标签文本出现，不含 token JSON/`nativeRef`/metadata。
2. **单列复制 · 译文**：只在译文列跨行拖选 → 外部粘贴同样不含原文列/行号/计数；无空行；末行末尾没有多余空行。
3. **混合跨列**：从原文列拖选到译文列（或反向）→ 应用 toast 明确提示按纯文本复制（不含 Tag）；外部粘贴只有两列可读文本、无 Tag 数据；剪贴板检查只有 `text/plain`（没有 Serapi 的 HTML metadata / `application/x-serapi-fragment`）。
4. **跨行 Tag 回贴 + 统计**：复制原文列含普通 Tag + 换行 Tag 的跨行范围 → 粘到当前译文光标处（也试另一段原文含同类 Tag 的段）：普通 Tag 绑定当前段原文身份，换行位置/行数正确；粘贴后右侧「N 行 · 源/译 字」、每行字数徽标、DOM 行数、模型 `tgtRuns/tgtLines/tgt` 一致；Ctrl+S / 确认后重开回读，换行 Tag 与原文对应、不丢不多。
5. **未匹配普通 Tag 跳过**：复制含当前段原文没有的普通 Tag 的片段（从另一段/另一文档）→ 粘到当前译文：该 Tag 不插入，周围文本仍插入，toast 显示 `跳过 N 个当前原文没有的 Tag`（N 为跳过 Tag token 数）；保存后没有未绑定/无编号 Tag。
6. **换行 Tag 无目的地模板**：复制带换行 Tag 的片段 → 粘到当前段原文没有换行 Tag 的译文：不插入换行 Tag，只留普通换行、文本仍跨行；toast 的 N 包含该 Tag；保存/回读不伪造原生编号。
7. **纯文本回退**：把同一内容粘到只保留纯文本的外部工具再复制回来，或只保留 `text/plain` 的剪贴板管理器：只按纯文本插入，不生成 Tag；从外部网页 HTML 复制带 `tag-pill data-tag-id` 的片段：粘后只是文本（胶囊外壳被剥离），不恢复为 Tag。
8. **自包含 / 失焦 / 跨段文档**：复制后切换窗口失焦、等待 >30s 再回来粘贴仍保留 Tag；跨段、跨文档粘贴有效；不要求跨应用重启（外部只留纯文本时按第 7 条）。确认没有写盘/localStorage/网络。
9. **单 pill 快捷复制**：聚焦一个 Tag pill 按 Ctrl+C → 粘到含该 Tag 的段：身份保留；粘到原文没有该 Tag 的段：跳过并 toast 计数，不插入未绑定 Tag。
10. **守卫**：`tests/test_clipboard_e378.js`（纯 token 管线 + fake DOM 单列/混合/跨行/绑定/HTML-only 往返/纯文本回退）；`electron/tests/workspace-contract.js`。离线/dev 通过；安装版真机待验。
## E377 长文档确认后已确认行不回退为“已编辑”（2026-12-24，已实现，待真机验证）

1. 打开 400 段以上的长文档（走虚拟列表），把第 1 段确认，再确认下一段并等待至少 3 个周期刷新（约 10 秒）观察左栏状态徽标：先前已确认的段必须保持“已确认”，不能跳回“已编辑”（修复前：`listRows` 旧缓存把前一行 confirmed 覆盖为 edited）；
2. 连续确认多行并触发自动跳转，回到前面的已确认行（含 100 段虚拟块边界两侧）滚动/等待：状态不抖动，`rowStatuses` 与界面一致；确认保护窗（约 20 秒）到期后再等一个刷新周期仍保持；
3. 真实降级仍可达：在 memoQ 侧把某条已确认行改回编辑（或由服务端返回更低的权威状态），等待只读双源校验/状态同步后，该行应正确显示为“已编辑”，不得永久卡在“已确认”；
4. 本机写回放行：对已确认段做真实编辑后 Ctrl+S，状态可随服务端返回呈现“已编辑”；若内容未变 Ctrl+S，不得发 PUT、不得改成“已编辑”；
5. 恢复测试段：把测试段恢复为原始内容与状态（必要时从 memoQ 历史恢复），不记录真实正文、项目名、GUID 或 URL；
6. 守卫：`node tests/test_engine_generation_guards.js`（虚拟列表 stale `listRows` 不降级、正文更新仍应用、`statusDowngradeAllowed` 放行、无 `rowStatuses` 旧适配器、双源验证可降级）、`node electron/tests/module-wiring-contract.js`；离线通过；真机结果待记录，不得写成“已修复”。
## E376 启动幕布（纸幕 / 墨玉）与短动效（2026-12-24，待安装版真机）

> 守卫：`tests/test_startup_motion.py`、`tests/test_home_view.js`、`tests/test_chrome_layout.js`、`tests/test_ui_config.js`、`tests/test_motion_spec.py`。
> 数据流向：仅新增 localStorage `serapi:startup-tone`（`light|dark`，由已选主题得出，不含正文/账号/URL/GUID）；无新网络请求/IPC/文件/遥测。

1. **浅色启动幕布**：把主题设为纸白或雾青，注销/重启 Serapi：启动瞬间（无空壳、无白屏）就是暖纸色**纸幕**，logo/`Serapi`/“少切几次窗口，多翻一句”/细金线进度/“正在准备你的工作区”依次出现；就绪后从中心径向揭开并淡出，直接落到真实主页或已恢复的工作区。实测目标：停留不短于 ~0.65s、不长于 2.8s，退出约 0.82s。
2. **深色启动幕布**：把主题设为石墨，重启：首帧即**墨玉**（深玉底 + 浅色字标/玉金进度），不得先闪一帧纸幕；缓存值仅 `light|dark`，`graphite` 切到 `dark`。
3. **首次无缓存**：清掉 `localStorage["serapi:startup-tone"]` 后启动：先纸幕，配置到达若为石墨则加载阶段切墨玉（不额外等侧车/配置）；下次启动首帧即缓存色调。
4. **真实落地页**：无上次文档时，幕布退场后应看到 `#homeScreen` 主页（“把翻译放回一个窗口里” / 连接 memoQ / 设置），**不是** `#welcome` 账户连接卡片；有上次文档时直接见已渲染的工作区。启动期间主页处于轻微缩放/降低透明度，退场时回到清晰，不重排。
5. **主页 → 工作区**：从主页连接/打开文档、拿到段快照后：主页卡片上浮约 8px 淡出（280ms）→ 工作区上移 6px 淡入（360ms）；不得同帧硬切或两页同时占满；启动完成后的首次进入才播放；reduced-motion / perf-lite / 启动幕布尚未退完时走原即时切换。
6. **右栏参考 / QA 页签**：在工作区点击或方向键切换参考 ↔ QA：独立指示条约 160ms 平滑滑到新页签并匹配其宽度（`translateX + scaleX`，不得拉伸/重排布局）；进入面板 6px 淡入约 160ms，离场立即隐藏（无重复面板/无障碍树残留）。改变窗口宽度后指示条仍对齐。主页模式下 rail 隐藏时指示条可为 0，进入工作区后应自动出现在当前页签下。
7. **降级**：开启系统 `prefers-reduced-motion` 或设置里的 `perf-lite` 后重启/打开文档：启动幕布只做约 200ms 淡出（无径向蒙版/缩放循环/旋转），主页→工作区即时切换，页签无滑动/面板无淡入（全局硬门即时生效）。主题切换仍只换色，不改布局。
8. **扩展屏/窗口尺寸**：1600×1000 与 1100×720 下启动幕布居中、不出现滚动条；主页转场不产生布局抖动；右栏指示条与页签基线对齐（2px 高，距底 2px）。
9. **验收证据**：记录系统主题/窗口尺寸/启动耗时（可见幕布起止）与是否首次启动；安装版复测前只能写“已实现，待安装版真机验证”。

## E380 初始标点高亮（待真机验证）（2026-12-24）

> 状态：☐ 未验证（离线 fake DOM + 隔离 fixture 通过，真实 memoQ 页面/安装版待真机）。只改高亮刷新时机，不涉及写回/状态/正文。

1. 打开含标点的段（中文句号/逗号、日文句读如 `。`、`、`），选中该段后**不要输入任何字符**：右栏/编辑器在 detail 到达后应自动出现标点高亮（`::highlight(punct-full)` / `punct-half`），空白点 overlay 按设置同步显示；不再需要先输入一个字才出现；
2. 切换标点模式（弱/强/关）与空格显示开关：立即按模式重绘；关闭标点模式不显示标点高亮，重新打开后恢复；
3. 切到另一段再切回（缓存/reselect）：标点高亮自动出现，无残留旧段范围、无重复叠加；
4. 详情读取失败/较慢或刚选段立即输入（本地编辑期间 detail 到达）：`_detailLoading` 清除后标点高亮仍应自动出现，不应等到下一次输入；失败路径不得替换/重绘已显示的正文（无高亮闪烁）；可结合控制台/Performance 观察确认只出现一次最终可见高亮；
5. 确认后自动前进到下一段（Ctrl+Enter）、连续切段：detail 到达后最终高亮出现，不出现「先无高亮 → 打字才补」「闪一下又消失」或多次明显抖动；如需定位，可临时记录 `renderPunctuationView` 次数与 `CSS.highlights.set` 次数（只记次数/时长，不记正文）；
6. 回归：双字/单字术语高亮仍由 `term-highlight` 控制；术语内标点不叠两种样式；`perf-lite`、深色/主题、IME 组合输入下行为不变；
7. 守卫：`tests/test_punctuation_initial_highlight.js`（fake DOM/定时器驱动真实 segment-detail/term-highlight/punctuation-view：加载中 0 次、慢失败/本地编辑各补 1 次、detail 成功 1 次、缓存/reselect 1 次、同帧合并 1 次、单调度入口/单去抖/无第二通道源码守卫）、`tests/test_punctuation_view.js`、`tests/test_segment_detail.js`、`tests/test_row_switch_orchestrator.js`、`tests/test_hits_select_start.js`、`electron/tests/workspace-contract.js`；离线结果见 PR；
8. 结果：☐ 未验证（待真实 memoQ 页面 + 安装版复测）。

## E381 确认写回单通道 + 确认后静默核验（A+C，ADR-0028，安装版关键路径已验证）

> 历史时序：本条记录的是 2.5.3 的「6.5 s 静默窗 + 两次 1 s 读回」行为；2026-12-24 E383（ADR-0030）已把 ack 后结算修订为立即单次只读读回，当前验收以 E383 为准。单写回/回退/零重确认不变量不变。
> 状态：☑ 关键路径通过（2026-12-24 安装版 2.5.3 真机，真实 memoQ 合成测试文档；另有真实 dev 受控对照）。未重跑全部 8 项（锁定/只读/跟踪/失败注入沿用既有真机证据与离线守卫）。P0 相邻：写回、确认、状态。

1. **挂载条件复现基线**：打开 400 段以上长文档（当前测试文档 2500 段），准备一个“上一段 R2、当前段编辑”的位置；先把 Engine 标签页滚到目标段所在窗口（目标行 ProseMirror view 已挂载），再回到工作区。
2. **编辑+确认（view 已挂载）**：在当前段译文做一处临时修改（出现草稿/已保存提示）后按 `Ctrl+Enter`。预期：只发一次 `PUT /rows/<rowId>`（DevTools Network/本机 trace 无约 5 秒后的第二次 PUT）；`row-write-result.direct === true`；左栏先显示 R2/确认态且草稿徽标保留，toast「待核验」；约 8 秒后 toast 显示「已核验」、草稿徽标消失、状态仍为 R2。静置 ≥20 秒，状态不得回退；memoQ 网页端该行也为 R2/proofread，正文与写入一致。
3. **对照（view 未挂载）**：把 Engine 网格滚回顶部/目标段不在挂载窗口，用另一待测段重复第 2 步。预期同样只发一次 PUT、同样「待核验」→约 8 秒「已核验」、状态稳定；无晚到 autosave。
4. **回退可见（如可制造）**：在确认回执后、约 6.5 秒静默窗口内，用 memoQ 网页端/另一个会话把该行改回 edited（若现场难制造，可由 harness 注入）。预期 Serapi 不把它当成功：回退 toast/状态提示包含「确认未落地」、行回到编辑+草稿、草稿保留、不自动重新确认、不抢当前焦点。
5. **新编辑/切走**：在待核验期间回到该行再输入（或换文档），旧 settlement 必须作废，不得在稍后清掉新草稿/把旧快照覆盖回来；普通保存/拒绝仍按既有语义。
6. **Engine 只读刷新**：挂载条件下确认完成后切到 Engine 标签页（或让其显示）：Engine 页应只读重载并显示最新译文（不是旧文本）；工作区当前段/草稿/状态保持不变。不得通过向活编辑器 dispatch 伪造编辑来刷新。
7. **权限/失败语义回归**：锁定、只读、跟踪修改、WritePolicy 拒绝仍零写回且保留草稿；写回失败、确认请求失败仍保留草稿并提示；watchdog 不自动二次确认。
8. **守卫**：`tests/test_direct_write.js`（挂载 view 仍单 PUT/`direct:true`/`writeView` 零调用/`row-view-stale` 与 main 只读刷新静态契约）、`tests/test_newline_write_attrs.js`、`tests/test_confirm_settlement.js`、`tests/test_write_flow_guards.js`、`tests/test_new_editor_actions.js`、`tests/test_engine_generation_guards.js`、`tests/test_engine_events.js`、`electron/tests/*`；`docs/SMOKE_RESULTS.md` 2026-12-24 E381 节记录真实 dev 数据。
9. 结果：☑ 关键路径通过（2026-12-24 安装版 2.5.3 真机：仅 1 次 PUT + 1 次确认；约 1.46 s「待核验」保留草稿、9.13 s「R2 · 已核验」清草稿；Engine reload 后回读落库、33 秒不回退；另含仅确认对照；记录见 `docs/SMOKE_RESULTS.md` E381/E382 真机节）。

## E382 Windows 默认跟随 Electron GPU 合成 + 显式软件回退（ADR-0029，安装版已验证）

> 状态：☑ 安装版默认 GPU 路径与显式关闭通过（2026-12-24 安装版 2.5.3 + 真实 memoQ 合成测试文档；仍有少量启动长帧）。RDP/VM/多屏/高 DPI/录屏/其他显卡未验证。分类 B；不涉及写回/确认/状态/P0。
> 守卫：`tests/test_gpu_compositing.js`、`tests/test_startup_motion.py`、`tests/test_motion_spec.py`、`electron/tests/packaging-contract.js`。
> 数据流向：只读本机环境变量/启动参数；无新网络/遥测/持久化；不改 OS/驱动/注册表。
> 用户决定：B（GPU 可用就用、显式关闭优先）；**不弹窗、不加设置项/状态提示/替代 UI**；本轮不以 120fps 为验收（本机 100Hz 上限）。

1. **默认 GPU 路径（安装版，无任何开关）**：正常启动安装版。确认 GPU 进程不再使用 `--use-angle=d3d11-warp-webgl`、renderer 不带 `--disable-gpu-compositing`。启动幕布与主页→工作区动画应明显顺滑（本机 dev 参考：幕布整体 91–93fps、揭开段 100fps / 0 帧 >33ms；3 行主页进入 90.7fps、300 行进入 93.2fps、max 30ms）。揭开前可能有 2–3 帧 40–50ms，属已知残余；不要求 120fps。
2. **显式关闭 · 环境变量**：退出 Serapi；设 `SERAPI_DISABLE_HW_ACCEL=1` 启动。确认 GPU 进程回 `--use-angle=d3d11-warp-webgl`、renderer 带 `--disable-gpu-compositing`（旧软件路径）；移除环境变量后下次启动恢复默认 GPU 路径。该变量不写入 config/localStorage。
3. **显式关闭 · 启动参数**：用 `Serapi.exe --disable-gpu` 启动（或快捷方式目标末尾加该参数）。确认同样回到 WARP；去掉参数后恢复默认。**不得**在启动、升级或低帧率探测时自动把用户显式关闭翻回开启，也不得修改系统/显卡设置。
4. **无提示/无 UI**：确认没有新增硬件加速弹窗、toast、气泡、主页横幅、设置项或状态行；设置页只有原有项。`prefers-reduced-motion` 与设置里的“性能模式（关模糊/背景）”行为不变。
5. **Engine/工作区回归**：GPU 默认路径下用一份真实文档走 N1–N24 的关键路径（主页/连接/打开、切段、Engine 标签页切换与滚动、保存/确认提示）；确认无黑屏/白块/撕裂/残影；毛玻璃面板与启动幕布渲染正常；记录真实 memoQ Engine 与 BrowserView 叠加、GPU 进程是否崩溃/重启。
6. **环境矩阵（至少记录未覆盖项）**：RDP/远程会话、虚拟机、多显示器、高 DPI（125%/150%）、录屏/共享屏幕、Intel/NVIDIA/AMD 显卡、Windows 10/11。异常时先判断是否 Chromium GPU 黑名单/驱动问题；可临时设 `SERAPI_DISABLE_HW_ACCEL=1` 或 `--disable-gpu` 验证软件路径是否正常，再回报。
7. **验收/回退**：默认路径流畅且无渲染异常；显式关闭回到原软件路径。若某环境出现黑屏/崩溃且无法快速定位，回滚 `electron/main.js`/`gpu-policy.js` 或指导用户使用 `SERAPI_DISABLE_HW_ACCEL=1`（发布说明需附）。**真实安装版未复测前只能写“已实现，待安装版真机验证”。**
8. 结果：☑ 安装版真机通过（2026-12-24 安装版 2.5.3：GPU 默认 `use-angle=default`/无 `--disable-gpu-compositing`；真实 2500 段测试文档启动整段 56–72fps、揭开段 84.5–96.4fps，仍有少量启动长帧；显式 env/CLI 回 WARP）。环境矩阵仍未覆盖（见 `docs/SMOKE_RESULTS.md` E381/E382 真机节）。

## E383 确认核验提速 + 待核验徽标（ADR-0030，修订 ADR-0028 §B）

> 状态：☑ 真实 memoQ dev 通过（合成 2500 段测试文档；1.31 s / 旧 9.115 s ≈ 7.0×；安装版 2.5.4 待构建后复测）。离线守卫通过；记录见 `docs/SMOKE_RESULTS.md`。P0 相邻：确认、状态、草稿保留。
> 重点：**提速不等于放宽正确性**——ack 仍要有连续两次 confirmed 整行读回，结算仍只读、可回退、零重确认/零补写。

1. **基线对照**：打开真实 memoQ 测试文档（如 2500 段合成文档），准备一个 R2 之前的段，做一处临时编辑并记录 keydown=0 ms 的时间线（事件 `row-write-result`、`row-action-result`、HTTP `/rows` 读回、DOM 徽标/toast/`#targetState`）。
2. **正常确认（核心）**：编辑后按 `Ctrl+Enter`。预期：仍只有 1 次 `PUT /rows/<rowId>` + 1 次确认 POST；确认被受理后该行左栏徽标应为**「待核验」而不是「草稿」**（`#targetState` 若还停在原段，应为 `<状态> · 待核验`），正文与核验前逐字一致，草稿保护仍在；ack 到达后立即一次只读 metaOnly 读回，状态 `>= ack` 则徽标整体消失（不再有草稿/待核验），toast/状态提示「已核验」。预期总时长显著低于旧 9.1 s（目标约 ack+一次读回，通常 ~1 s 量级；以真实记录为准）。
3. **ack 读回次数**：确认 ack 仍须经两次连续 confirmed `/rows`（`scope: entireRow`）读回；可在 bridge/trace 观察两次读回 + 一次 ack 后 refreshRow；把任一读回改成非确认态必须继续轮询，不得提前 ack。
4. **回退/失败可见（可注入或现网制造）**：ack 后立即读回低于 ack 等级 → 状态投影真实状态、提示「确认未落地」、徽标退回「草稿」、草稿保留、不自动重确认；若读空/异常 → 「确认结果读取失败」，徽标不可残留「待核验」；`handleConfirmFailure` 后行回到草稿/可恢复状态。
5. **新编辑/保存/拒绝/切换**：待核验期间回到该行输入、普通保存、拒绝或切换文档：旧结算作废，徽标不得残留；新草稿不得被旧 settlement 清掉；确认处理中 bridge 超时（pending）时徽标应退回草稿并显示「确认处理中」，不能永久挂「待核验」。
6. **正文不变**：核验前（待核验）与核验后（已核验）的 `tgt`/DOM 文本、行数、Tag 结构完全一致；结算只做状态/草稿投影与单行 patch，不重建编辑器。
7. **回退保护回归**：只读/锁定/跟踪/WritePolicy、写回失败、确认请求失败语义不变；不出现第二次 PUT/自动重确认。
8. **守卫**：`tests/test_confirm_settlement.js`、`tests/test_new_editor_actions.js`、`tests/test_write_flow_guards.js`、`tests/test_confirm_badge_e383.js`、`tests/test_direct_write.js`、`tests/test_engine_generation_guards.js`、`electron/tests/*`；离线结果见 PR/`docs/UNRELEASED.md`，真实数据记录在 `docs/SMOKE_RESULTS.md` E383 节。
9. 结果：☑ 真实 memoQ dev 通过（2026-12-24，合成 2500 段测试文档）：编辑后 Ctrl+Enter → 151 ms 写回、1079 ms ack、1310 ms「已核验」；171 ms 起显示 `R2|待核验`，结算后仅 `R2`；1 次 PUT + 1 次确认，无第二次 PUT；row3 恢复 68 字/edited。安装版 2.5.4 复测结果补记于 `docs/SMOKE_RESULTS.md`/发布说明。

## E384 Ctrl+X 剪切 Tag 接入 E378 剪贴板协议（ADR-0030）

> 状态：☑ 真实 memoQ dev 通过（合成 2500 段测试文档 row9；fixture 亦通过；安装版 2.5.4 待构建后复测；锁定/pill-only/多行真机边界未全跑）。P0 相邻：Tag 身份、换行 Tag、正文/行结构。

1. **单 Target Tag 剪切→粘贴**：打开含 `<sprite=...>` 等普通 Tag 的测试段，单击/拖选**只选中一个 Tag pill**（目标译文列），按 `Ctrl+X`。预期：pill 被删除、该段进入草稿（有 input 更新，无丢字/多行错位）；在目标 caret 处 `Ctrl+V`，应粘贴出**原 Tag pill**（绑定到当前原文），`plain` 文本不含前导换行、不出现仅 Tag 键值文本，行数与 Tag 数正确。
2. **只读原文剪切**：在原文列选中一个 Tag pill 按 `Ctrl+X`：原文 pill 不得被删除（只复制），随后粘贴到译文应得到带身份的 Tag（缺模板/当前原文没有则按 E378 跳过并计数），toast 说明原文只读已复制。
3. **跨列/锁定**：同时选中原文与译文按 `Ctrl+X`：只写纯文本、不含 Tag、不得删除原文；提示说明未删除。锁定段的译文选区按复制处理不删除。
4. **pill-only 行与多行**：在只有 Tag 的行或跨多行选区执行剪切→粘贴：验证原 Tag 身份、行数/换行 Tag 计数与服务端原文约束；如选区只剩空行/合并行，应与浏览器原生剪切后的行结构一致，可用 `Ctrl+Z` 撤销。
5. **复制回归**：普通 `Ctrl+C` 单 Tag/跨行/跨列、聚焦 pill Ctrl+C、粘贴绑定/跳过与插入统计刷新保持 E378 行为，不出现新回归。
6. **外部纯文本回退**：将剪切所得纯文本粘贴（无 payload）仍只插入可读文本、不猜 Tag；不出现额外换行。
7. **守卫**：`tests/test_clipboard_e378.js`（真实 target-selection DOM 事件行为：copy/cut 三格式 MIME、mixed 提示、跳过计数、execCommand("delete")/失败回退）、`tests/test_confirm_badge_e383.js`（待核验/状态行为）、`electron/tests/workspace-contract.js`、`docs/design/UI_TAG_SPEC.md` §4.6；fixture 实测记录在 `docs/SMOKE_RESULTS.md` E384 节。
8. 结果：☑ 真实 memoQ dev 通过（row9 单 target pill Ctrl+X→Ctrl+V：pill 1→0→1、行数 1、字数 34→24→34、提示「已插入 TM 片段」无跳过/无额外换行；source-only 与 mixed 剪切均未删除；row9 重载后恢复 34 字/1 原生 pill/R2）。锁定段、pill-only 行、多行剪切与安装版 2.5.4 待后续/发布后补测。

## E385 重开/恢复/切换文档首个窗口直接定位记忆段（根治，非遮罩延迟显示）（2026-12-25）

> 状态：☐ 待真实 memoQ/安装版验证（离线守卫 + fixture 2500 段 E2E 通过；记录见 `docs/SMOKE_RESULTS.md`）。P0 相邻：文档切换/恢复、当前段状态；不改写回/确认语义。
> 用户要求：不是“先隐藏等恢复”的创可贴；工作区一显示就必须是上次选中段，且不能靠延迟可见掩盖问题。

1. **深段重开（核心）**：在含 ≥1000 段的文档选一个深段（例如 1040），确认“记住上次打开的文档及所在段”开启；关闭文档/退出后重新打开（或从主页自动恢复上次文档）。预期：工作区**第一次可见**时，左栏列表就在 1040 附近、活动行=1040、编辑器显示该段；不得先出现第 1–100 段/第 1 段活动后跳。用帧级探针记录首次可见帧（启动幕布退下/workspace opacity 非 0/home 退出）的 active 段号，必须为记忆段。
2. **首屏 DOM 口径**：允许启动幕布/`workspace-booting` 隐藏期间存在瞬时脚手架 DOM，但任何可见帧不得出现首窗口活动行；不能只靠“更晚才显示”掩盖（本实现首 snapshot 本身即目标窗口，`current`=记忆段，虚拟脚手架按段号保留当前行）。
3. **操作竞争**：在打开瞬间（幕布未退/请求未回）点击/输入不会打乱恢复顺序；工作区可交互时必须已经定位在记忆段；不得被旧首窗覆盖。
4. **从主页/任务选择器/引擎切文档**：对已有记忆的目标文档同样首个窗口=记忆段；当前 URL 已切到新文档而工作区仍旧文档时，不出现新文档前 100 段闪屏；任务选择器保持到恢复完成。
5. **无记忆/记忆失效**：无记忆文档仍从第 1 段起；记忆行身份不符/越界时清理并回退首可见；`jumpToRows` 失败/旧适配器/残留过滤时回退 `listRows` 首窗 + 既有 pending restore，记忆不被误删；弱网重试仍能恢复。
6. **回归**：虚拟列表窗口/滚动加载/高度测量、切段聚焦、TM/TB/QA、自动前进、E307 boot 首屏不闪、写回/确认/草稿语义、Engine 行不被自动激活（无写回）；不得新增 localStorage key/内容缓存/网络目的地。
7. **守卫**：`tests/test_engine_generation_guards.js`（docChanged 先 `jumpToRows` 后首 snapshot、current=记忆段、restore 先于首渲染、失败回退 listRows、boot 读取路径）、`tests/test_segment_memory.js`（暂态 total 先预取目标块）、`tests/test_workspace_perf_guards.js`、`tests/test_virtual_block_generation.js`、`tests/test_auto_advance_focus.js`、`electron/tests/*`；fixture 2500 段 E2E 记录见 `docs/SMOKE_RESULTS.md`。
8. 结果：☐ 未在真实 memoQ/安装版复测；fixture E2E 首次可见 active=1040、首窗 1029..1128。


## E386 确认后核验/状态刷新不重建编辑器 + 原文可正常拖选（2026-12-25）

> 状态：☐ 待真实 memoQ/安装版验证（离线 183/183、Electron 12/12、check_arch PASS；隔离 dev fixture E2E 通过；见 `docs/SMOKE_RESULTS.md` E386 节）。P0-03 相邻：确认后状态刷新/光标/焦点；不改写回、确认、核验协议。
> 约束：本轮未使用真实 memoQ 登录会话，安装版进程只读未动。

1. **核验不重建、光标不动（核心）**：在译文编辑器中间放置光标并输入少量文字后按 `Ctrl+Enter` 确认（或在最后一行确认，或自动前进到下一行后立刻在下一行放置光标）。在核验/状态刷新完成前持续观察：编辑器正文 DOM 不得被重建（不“刷新”）、光标行与 offset 不得被重置；左栏仅状态徽标（待核验→R2/已审校）与右侧状态文字更新，右栏 TM/TB 可独立刷新。fixture 以 `#codePane .b-target-editor` 节点身份变化计数：修复前单段确认后 43 ms 与约 3.8 s 发生置换（约 3.8 s 那次为 2 次 `renderEditor`）；修复后单段 0 次、多段仅自动前进换新行的首轮 1–2 次，~3.8 s 轮询与模拟 `row-changed` 之后 0 次。
2. **原文可拖选（核心）**：确认并自动前进到下一行后，立即（5 s 内）用鼠标在原文列从行首拖到行尾；预期第一次就能选中原文，不出现“点了没反应/选区被译文抢走”，随后可复制。修复前前三次拖选选区为空、activeElement 留在 targetEditor，5 s 恢复器移除后才成功；修复后第一次即选中 `Source two.`。
3. **末行/无下一行**：在最后可见段（含过滤后末尾）确认并停留：不得仅为更新待核验/已核验状态重绘编辑器或重置光标。
4. **状态刷新/事件**：同文档 3 s 轮询、`rows-updated`（`dom-status`/`row-refresh`）、`row-content-updated`、模拟 `row-changed` 只更新段状态/右栏；真实文本变化、文档切换、`Ctrl+R`/force 刷新仍走原全量路径并重绘。
5. **高光**：核验后的状态刷新不得触发整幅编辑器重建或高光重排；TM/TB 命中更新的 term/punctuation 高亮仅做各自范围更新，不移动光标（本轮未改高亮代码；DOM 重建消失后其强制重绘随之消失）。如真实环境仍见高光变化导致光标移动，需另开条目并附时间线。
6. **颜色回归（fixture 发现）**：确认后左栏「编辑」徽标必须仍为 amber（class `badge edited`，`data-status="edited"`），R2 仍为 violet；不得出现无背景/默认墨色的「编辑」。fixture 假 API 返回 raw `partiallyEdited` 曾暴露 `status-sync.patchStatusRow` 未归一化的缺口；真实 bridge `row_status.fromMeta` 本会映射为 `edited`，安装版应不出现。现状态原位投影统一 `normalizeStatus` 后，fixture 复测 badge class `badge edited`、颜色 `rgb(180,83,9)` / indicator amber。
7. **守卫**：`tests/test_engine_generation_guards.js`（`periodicStatusOnlyRefreshKeepsLiveEditor`）、`tests/test_write_flow_guards.js`（`confirmedLastRowDoesNotRebuildTheEditor`）、`tests/test_engine_events.js`（row-changed）、`tests/test_segment_memory.js`（pointerdown 移焦不抢回/repaint-only 丢焦仍恢复）、`tests/test_editor_render_guard.js`（contenteditable root 持焦时按 selection anchor 恢复 caret）、`tests/test_status_authority.js`、`tests/test_stable_redraw.js`、`electron/tests/*`；记录见 `docs/SMOKE_RESULTS.md` E386。
8. 结果：☐ 未在真实 memoQ/安装版复测；fixture E2E：单段 0 次后置重建、多段轮询/`row-changed` 后 0 次重建、光标保持；原文首次拖选成功。不得使用真实会话做本轮验证以免影响登录态。


## E387 完整词典浮窗搜索栏（默认带入选区，Enter 搜索）（2026-12-25）

> 状态：☐ 待真实 memoQ/安装版与真实已导入词典命中复测（离线 183/183、Electron 12/12、check_arch PASS；隔离 Electron fixture 实测通过；见 `docs/SMOKE_RESULTS.md` E387 节）。A 类：owner workspace-dictionary；不改 sidecar/查询协议/存储/网络。

1. **默认带入选区（核心）**：在原文或译文中选中一段文本（如 `ABC`），点击完整词典的打开入口。预期：浮窗搜索栏自动填入 `ABC`（或实际所选文本），无需再手录；即使该文本没命中任何词条，输入框仍保持 `ABC`，空态标题/候选也对应 `ABC`。
2. **点击收选区竞态**：选中后立刻点击“查看全部/打开词典”（在卡片异步查询 220ms 防抖完成前，点击可能先收起编辑器选区）。预期：搜索栏仍拿到刚选中的文本并查询；不能退回旧卡片词或 `—`。
3. **无选区回退**：没有选区时从卡片打开，搜索栏使用卡片当前词；卡片为 `—` 时再回退到 `currentLookupWord()`；都没有则提示先选中要查的词。
4. **Enter 搜索**：打开后在搜索栏把词改成另一词形（如把 `攻撃力` 改成 `食べる`）并按 Enter。预期：走同一条 `dictionary.query`，加载/错误/空态/来源分组/条目展开等行为与原浮窗一致；输入框保留搜索词；焦点仍在搜索栏，可继续改词再按 Enter。搜索按钮/表单提交同链路。
5. **边界**：IME 组合中 Enter 不触发搜索；空输入 Enter 不查询、只提示「请输入要查询的词」；候选词点击/重试后输入框同步为该词；重复搜索 `overlaySeq` 仍丢弃旧响应。
6. **键盘/可访问性**：打开时输入框聚焦、caret 在末尾；Tab 在浮窗内循环且包含搜索框/搜索按钮；Esc 关闭并回到原打开控件；搜索栏不遮挡结果/关闭按钮。
7. **守卫**：`tests/test_dictionary_view.js`（行为 harness：选区默认、无命中、Enter、IME、空、表单、焦点保持、候选同步）、`tests/test_dictionary_view.py`（`dictSearchForm`/`dictSearchInput` 目标）、`electron/tests/*`、SMOKE E387；证据见 `docs/SMOKE_RESULTS.md` E387。
8. 结果：☐ 真实 memoQ/安装版待验证；隔离 fixture：输入框默认 `攻撃力`、caret 末尾、active=输入框、无命中空态；改 `食べる` Enter 后标题/结果更新且焦点保持。

## E390 Windows 旧版 CookieSnapshot 注册表清理键名（2026-12-25）

> 状态：☐ 待真实 Windows 安装版/旧 profile 复测（离线行为通过；修复前红/后绿）。仅测试机可丢弃 profile；不得在真实用户 profile 上写测试键。

1. 前置（仅可丢弃的 Windows 测试机/profile）：在 `HKCU\Software\Serapi` 下创建字符串值 `CookieSnapshot`（合成内容）；确认其他值/其他键不被改动。
2. 启动修复后的应用，使启动自愈/退出清理路径执行 `removeCookieSnapshots`。预期：`HKCU\Software\Serapi` 下 `CookieSnapshot` 已被删除；该键其他值保留。
3. 无该值/无该键时启动无报错、不阻塞；文件快照清理、profile 迁移、登录 POST 200 不回归。
4. 守卫：`electron/tests/host-contract.js` 在假 `reg` 下断言实参精确为 `HKCU\Software\Serapi`、`/v CookieSnapshot /f`、`windowsHide`，且仅 win32 调用；修复前红（`actual: 'HKCUSoftwareSerapi'`）/修复后绿；全量 183/183、Electron 12/12、check_arch PASS。
5. 结果：☐ 待真实 Windows 注册表复测（本轮只做离线假 `reg` 验证，未写真实注册表）。

## E391 TM 命中详情“更新”历史（2026-12-25）

> 状态：☐ 待真实 memoQ TM 响应/安装版复测（离线行为通过；修复前红/后绿）。仅用隔离 dev + 合成测试文档/临时 profile；不得操作安装版或真实用户项目。

1. 在隔离 dev 打开真实 memoQ 上的合成测试文档（或合成测试项目），选中存在 TM 命中的段；优先找一条创建者/更新者或更新时间不同的 TM 命中（可在合成测试项目准备更新过的 TM）。
2. 打开 TM 命中详情，预期 `detail-history` 同时出现「更新」行（更新时间 + 更新者）与「创建」行（当与更新不同）；更新信息来自真实 Engine 的 `modifier/lastModified`。
3. 创建与更新完全相同：按现有抑制规则只显示一条；无历史字段：不显示空历史块；TB 现有「更新/创建」展示不回归。
4. 守卫：`tests/test_new_editor_hits.js`（TM push 转发 modifiedBy/modifiedTime）、`tests/test_sidecar_hit_tokens.py`（TM 旧键回退与显式优先）、`tests/test_hits_detail.js`（真实 renderHitDetail 历史渲染）；修复前红/修复后绿；全量 183/183、Electron 12/12、check_arch PASS。
5. 结果：☐ 待真实 memoQ/安装版复测；本轮无真实登录/真机，仅离线合成响应验证。

## E392 实时 QA 0ms 触发 + 不产生高亮抖动（2026-12-25）

> 状态：☐ 待真实 memoQ/安装版手感复测（离线 183/183 + fake-timer/full-app harness 通过；隔离 dev fixture 启动/CDP 通过）。只用隔离 dev（`D:\SerapiDev\launch-isolated-dev.ps1`），不操作安装版或真实用户项目。

1. 选中已缓存段（快速切走再切回）或触发后台命中重验证：QA 面板不应先显示缓存旧 TB 术语的临时告警再刷新；fresh hits 返回后一次更新（0ms 触发立即执行）。
2. 首次打开段且 detail 较慢：detail 未完成时不显示基于旧正文/旧命中的临时 QA；detail 与 hits 就绪后立即 lint；输入/切段仍保留 320ms 去抖，不重复乱序。
3. 高亮稳定：QA 刷新或相同 lint 结果重复返回时，编辑器术语/标点/选区高亮不重建、不闪烁，光标与滚动位置不变；右栏 QA 相同结果不重写列表。
4. QA 选项切换即时生效；连续输入时 lint 请求数不因 0ms 增加（typing 仍 320ms）。
5. 守卫：`tests/test_qa_view.js`（0ms/网关/签名短路/`CSS.highlights` 零变更）、`tests/test_filter_runtime.js`（缓存重验证只 lint 一次、detail-ready 只 lint 一次）。变异红验证 + 全量 183/183、Electron 12/12、check_arch PASS。
6. 结果：☐ 待真实 memoQ/安装版复测；本轮隔离 dev fixture 仅验证启动/CDP/隔离写入，无真实内容读取。

## E393 段列表滚动条可见性（0% 玻璃 / 任意壁纸）（2026-12-25）

> 状态：☐ 待真实壁纸/安装版目检（隔离 dev fixture + 合成列表/壁纸截图已通过）。只使用隔离 dev，不操作安装版或真实项目。

1. 打开含长段列表（数百段以上）的合成测试文档，把面板/编辑器透明度调到 0%/25% 边界；分别在浅色/深色外观、亮/暗/彩色壁纸上观察列表右侧滚动条。
2. 默认状态：应可见低对比胶囊轨道 + 更亮的 slim thumb；不出现系统原生的上下箭头/灰色方块滚动条。悬停列表时 thumb 加强，hover 或拖动 thumb 时最亮；滚动/悬停不引起列表行宽跳动（gutter stable）。
3. 0% 玻璃/亮壁纸、0% 玻璃/暗壁纸都应能分辨 thumb 位置；不影响滚动性能/虚拟窗口/键盘滚动与其它面板滚动条。
4. 守卫：`tests/test_segment_list_perf.js`（E393 滚动条结构/稳定视觉 token 断言）、全量 183/183、Electron 12/12、check_arch PASS；隔离 dev fixture 合成 27 行 + 合成壁纸 + 面板 alpha 0 截图核对。
5. 结果：☐ 真实壁纸/安装版目检待复测；本轮仅合成背景与合成行。

## E394 插入 TM 后段列表相似度更新（2026-12-25）

> 状态：☐ 待真实 memoQ/安装版复测（离线行为/全量通过；隔离 dev 会话副本未认证，未做真实插入）。只用隔离 dev + 合成测试文档，不操作真实用户项目/安装版。

1. 打开长文档（>500 段，虚拟列表）的合成测试文档；选一条有 TM 命中的段，记录段列表 `seg-rate`、hits 中 TM 命中率（如 99%）。
2. 用 caret/整句替换两种方式插入 TM，预期段列表该行率立即变为所插入 TM 的 match rate（不需切段/刷新）；TB 插入、插入失败、无 rate 不改变相似度。
3. 保存/确认后让周期 `listRows` 或 `refreshRowCacheByRow` 返回 Engine 的 `meta.matchRate`，预期列表率收敛到服务端权威值；继续编辑/切段不出现旧值回跳或整表重建。
4. 短文档（<500 段）与长文档行为一致；rate-only 更新不重建编辑器/不移动光标/不重载 detail；过滤全部/未开始/编辑/确认等分类仍正常。
5. 守卫：`tests/test_engine_generation_guards.js`、`tests/test_row_refresh.js`、`tests/test_hit_insert.js`；离线全量 183/183、Electron 12/12、check_arch PASS。
6. 结果：☐ 待真实 memoQ/安装版复测；本轮隔离 dev 真实会话备份未认证，仅离线合成验证。

## E395 壁纸清晰度 / 清晰模式 / 柔和毛玻璃预设（2026-12-25）

> 状态：☐ 待真实壁纸/安装版复测（隔离 dev 用合成明暗壁纸 × 浅深主题截图通过；离线行为/全量通过）。只用隔离 dev 与合成测试背景；不得把真实用户壁纸用于测试、截图或入库，不操作安装版或真实项目。

1. 设置 → 窗口背景 → 选择一张高分辨率合成测试壁纸（亮/暗各一，建议 ≥1080p）；点击「清晰壁纸」，预期强度 72% / 模糊 0px / 暗化 6% / 面板不透明度 70% / 编辑器 90%，并自动勾选「清晰模式（减弱面板雾化）」；壁纸细线、纹理与边缘应清晰锐利，无 12px 模糊、灰雾或明显放大重采样。
2. 点击「柔和毛玻璃」，预期恢复默认值 24% / 12px / 18% / 86% / 96% 并取消清晰模式；壁纸回到柔和磨砂观感。两种预设都应保留用户当前的填充方式（覆盖/适应）与「仅显示在面板外」勾选。
3. 单独切换「清晰模式（减弱面板雾化）」：只减弱面板/编辑器的非零阅读遮罩并启用满饱和/取消 1.02 放大，不改变强度/模糊/暗化/不透明度滑杆值；取消勾选后遮罩恢复。检查正文、段列表小字、QA/记忆/词典栏在浅色与深色外观、明亮与昏暗壁纸下仍可读。
4. 状态与边界：无壁纸时不应出现清晰模式效果；清除图片→重新选择图片后，清晰模式/控制值与状态文案一致；调整滑杆后清晰模式保持勾选并按新参数重算遮罩；面板或编辑器调到 0%/25% 边界、切换主题、长列表滚动、切段编辑均无异常；性能模式（perf-lite）仍隐藏背景/模糊。
5. 安装版重启后确认背景图片与 `clearMode`/预设数值保留（隔离 dev 的 host 写入受本机权限限制，跨重启持久化以安装版复测为准）；确认用户原壁纸与原配置未被修改。
6. 守卫：`tests/test_window_background.js`（配置/遮罩/控件/稳定 CSS token）、`tests/test_settings_actions.js`（预设参数/持久化/保留 fit+edgeOnly/复选框）；离线全量 183/183、Electron 12/12、check_arch PASS。
7. 结果：☐ 待真实壁纸/安装版复测；本轮仅隔离 dev + 合成壁纸（见 `SMOKE_RESULTS.md` E395）。

## E396 个人词典状态 pill / 编辑与优先设置（2026-12-25）

> 状态：☐ 待真实安装版个人库写入/迁移复测（离线行为 + 门禁通过；隔离 dev 合成个人词条渲染/编辑浮窗/设置开关通过）。只用隔离 dev 或安装版的合成测试词条；不得用真实用户词条/壁纸做截图入库。注意：当前隔离 dev 的 sidecar `dictionary.info.personal` 仍解析到真实 `~/.serapi/assets/personal.json`，因此 dev 轮次不执行个人库保存/迁移写操作；真实个人库文件 hash 需前后一致。

1. 前置：在安装版或隔离环境先备份个人库（工作区 `serapi:personal`、`~/.serapi/assets/personal.json` 与 `personal` StarDict 三件套）。用合成测试词条「合成测试词」在个人资产中新增，状态选「已验证」。
2. 状态保存与 pill：打开完整词典查询该词；预期「个人库」组词条显示独立 `已验证` pill（绿色圆点+胶囊），释义区/备注/例句不含 `[已验证]`、`[验证中]` 文本；若旧 `personal.json` 同一词状态仍是 `验证中`，仍以工作区保存的 `已验证` 为准。
3. 编辑/改状态：点词条旁的「编辑」按钮；复用「捕获到本地词库」浮窗应显示在最上层（完整词典不被遮住），字段预填词条/读音/释义/备注/标签/状态/例句；改成「废弃」或「验证中」并修改字段后保存；完整词典应保持打开并自动刷新，pill 与释义立即更新，不出现重复旧组或旧状态文本。Esc 先关闭编辑浮窗，完整词典保持打开。
4. 旧数据迁移：准备旧 `personal.json` 中仅 sidecar 才有的合成词条，并让另一词条在工作区已有 `已验证`、sidecar 为 `验证中`。首次查词后确认：工作区库合并了旧独有词条与缺失译法、本地已保存状态优先；随后 `dictionary.personal.replace` 镜像（若安装版 ACL 拒绝写盘，本地仍可查、可编辑，不出现错误态）。改词条名/状态/删除后，再次查词不应被旧 sidecar 内容复活（一次性迁移标记）。
5. 优先设置：设置 → 术语与记忆 →「词典个人库优先」默认勾选：完整词典分组与右栏卡片来源为个人库优先。取消勾选后重新查词/打开完整词典：普通词典（如 Tomoshi）组在前、个人库组在后，卡片显示普通词典命中，副标题显示「词典优先」；若普通词典无命中仍显示个人库。重新勾选恢复个人库优先。
6. 个人资产面板与失败兜底：面板详情状态为独立 pill；删除合成词条后完整词典不再命中；导入/合并后完整词典可见；sidecar 不可用或 `dictionary.personal.replace` 失败时，完整词典/卡片仍显示工作区个人条目，不显示错误态；原词典多来源/多词条/长释义展开/候选词/搜索/焦点行为不回归。
7. 守卫：`tests/test_dictionary_view.js`、`test_assets_core.js`、`test_asset_capture.js`、`test_assets_panel.js`、`test_assets.py`、`test_hit_order_config.py`、`test_ui_config.js`、`test_settings_view.js`、`test_settings_actions.js`、`test_dictionary_view.py`；离线全量 183/183、Electron 12/12、check_arch PASS。
8. 结果：☐ 待真实安装版个人库写入/ACL/迁移与状态保存复测；本轮隔离 dev 仅做只读/前端合成词条验证（见 `SMOKE_RESULTS.md` E396）。

## E443–E453 P2-01…P2-11 隐私/诊断/资源上限（2026-12-26，离线行为通过，待真机）

> 状态：全部 ☐ 待真实 memoQ/安装版/真实 Electron/真实 SSO/真实证书/真实词典 复测。使用隔离 profile + 合成测试文档/合成响应/临时词典；不得读取或上传真实用户数据。离线守卫与红绿证据见 `docs/BUGS.md` E443–E453、`docs/FEATURE_GUARD_INDEX.md` 同节；本批不改变写回/确认协议。

1. **E443 Cookie 范围**：隔离 profile + 合成/测试 memoQ 登录走 SSO，确认关闭重启后 memoQ 登录保持；检查 profile Cookie 中第三方 SSO 域没有因 Serapi 被续期（或只保留浏览器原生命周期）；若反向代理/自托管域不同，确认配置 `memoq_url`/历史 origin 已进入 allowlist，未误杀必须登录的 memoQ 域。
2. **E444 日志结构脱敏**：`SERAPI_NET_LOG=1` 下触发合成 400（路径含可读项目名/短 id，而非 GUID），确认日志 host/query/GUID/hex 及 `<project>`/`<doc>` 占位正确；非敏感诊断仍可读。
3. **E445 本地持久化**：全新隔离 profile 连接页“记住上次打开的文档及所在段”默认未勾选；不勾选打开文档重开不自动恢复且 localStorage 无 `serapi:lastDocumentUrl`。勾选后记住/重开恢复；Application 中 row memory key 为文档 hash、tagProfile key/body 与 quick-term map key 为 `h:<hash>`，无真实 URL/origin|GUID/projectKey。取消勾选/移除服务器成功清 lastDocumentUrl+段记忆+项目 Tag 规则但不删草稿。设置→术语与记忆“清除本机文档痕迹”：取消无变化；确认后上述数据+全部 `serapi:draft:*` 清除，登录态/global Tag/词典/其他设置保留，确认文案明示未保存草稿且不可撤销。旧数据升级：预置旧 plaintext key 后启动/恢复仍成功并迁移，写失败不丢旧数据。
4. **E446 CSP**：真实 Electron 启动 workspace，确认 92 个外链脚本、动态样式、背景 data/blob 图与字体全正常；DevTools console 无 CSP violation；页面无 inline script/eval。若 file:// 下 `'self'` 行为异常，只按实际本地资源调整，不得放开 `*`/unsafe-eval/远程脚本。
5. **E447 诊断 env**：打包版设置 `SERAPI_REMOTE_DEBUG` 不开放 CDP；dev 用 loopback CDP 客户端可连；`SERAPI_ENGINE_INVOKE=listRows` 只打印安全 shape，不含行正文；`SERAPI_DEBUG=1` 的日志无真实 URL/GUID/正文；`SERAPI_CAPTURE_WRITE` 只在隔离 profile+合成文档使用（真实写回/截图警告）。确认正常未设 env 时无行为变化。
6. **E448 bridge pathname**：打开合成文档，抓 `engine:event` / bridge 推送，确认事件 data 无 `url` 或 pathname 型 `doc`、无真实项目/文档 GUID；ready/status 字段与 `url:null` 不变；preview-context/TM 展示 doc 名仍可读；filterState 不返回真实路径。
7. **E449 词典上限**：用隔离数据目录放合成正常 StarDict/JSON；核对 Tomoshi（idx 约 11.9MB/495,646 条、dict 解压约 23.1MB）可查询；放合成 gzip 炸弹/超大 idx/坏 JSON/越界 offset，查询/info 应报 `dictionary-*`/`personal-*` 错误而非 OOM/空成功；超限/畸形个人库 `add` 不覆盖原文件，`replace_entries` 可显式修复。
8. **E450 perf**：`SERAPI_PERF=1` 正常 workspace 一轮交互，确认允许的数值/布尔 perf 字段仍写入；故障注入含字符串/正文/账号/未知键的 `perf:log` 不入日志或返回 `perf-bad-payload`；分享 perf 日志前仍人工检查。
9. **E451 host:capture**：确认 preload 不暴露 capture，main 无 `host:capture` handler；无 UI 回归（截图走既有 capture env/应用功能）。
10. **E452 证书错误**：触发合成/自签证书错误，日志只有 origin/subject 8 位稳定 hash 与 issuer/error/trusted，无客户真实主机名/subject；同主机两次 tag 一致，可据此关联。
11. **E453 NET_LOG body**：`SERAPI_NET_LOG=1` 默认触发合成 400，日志无 `#BODY`、无账号/项目名/正文标记；显式 `SERAPI_NET_LOG_BODY=1` 后 body 仍先结构脱敏+截断（GUID/hex/query/URL→占位符）；确认 CONTRIBUTING/AGENT_CHECKLIST/README 说明已改为“opt-in 且仍需人工检查”。
12. **结果**：☐ 以上均待真实环境复测；离线行为通过不得写成真机已修复。真实测试后把结果写 `docs/SMOKE_RESULTS.md`。

## E406–E442 单一语义路径与安全加固批次（2026-12-26，离线行为通过，待真机）

> 状态：全部 ☐ 待真机复测（离线行为守卫与 Electron 15/15 契约已通过；不得据此写“真机已修复”）。使用隔离 profile + 合成测试文档/合成服务器响应；不得读取真实账号、项目正文、URL/GUID 或写真实个人词典。清单按风险分组，可逐项补测。

### 写回/状态权威（E406–E410）

1. 在合成测试段编辑后 Ctrl+S（或 Ctrl+Enter 待核验期间）**立即点另一行**：原行写回/确认事务仍收尾，成功后草稿/待核验徽标按 E383 语义清除或结算；不得出现永久草稿或把新当前行的状态文案/错行提示改掉。
2. 快速 confirm → 再编辑 → 再 confirm，或故障注入让旧 ack 晚到：旧/被取代的 ok/pending ack 不得把新状态改回旧等级、清掉新“待核验”、改写保护 pin。
3. confirmed/R1/R2 行本机保存变 edited 后，在 memoQ 网页端重新确认/审校：观察滞后 listRows/status-only/虚拟补丁，不得直接降回 edited（须双源校验）；本机写回自身那次降级仍应正常投影。
4. 小文档（≤30 段）rows-updated 后：dev 控制台无 `host is not defined`，每行 refreshRowCacheByRow 确实执行；切文档瞬间不继续用旧行号刷新新文档。
5. 带 Tag 的非当前脏行 → “保存草稿并退出” → 重开文档恢复：显示草稿正文且 Tag pill/身份保留；无 tgtRuns 的旧草稿仍可回退恢复。

### 编辑器一致性（E411–E416）

6. 含行内 Tag 的段输入任意字符后触发保存刷新/详情/状态重绘：Tag pill 的 `#编号` 前缀、nativeRef、成对高亮保持，草稿崩溃恢复后 token 不丢 Tag；写回/状态刷新不重建编辑器。
7. 锁定段：选区 Backspace/Delete、行首 Backspace 合并、跨行多行 TM 命中插入均应无任何 model/DOM/undo/草稿变化；解锁正例照常。
8. 含 Tag pill 的行把光标放在 pill 后文本中，触发 detail/TM 往返重绘：光标仍在原字间；切到另一文档且 rowId 相同不应继承旧 scrollTop/光标；同文档强制重载仍保留。
9. IME 组合中输入后点走（物理中文 IME）：草稿落盘、待核验/watchdog/pending 清除、状态文案回“草稿”；程序化重绘/DOM 相同不误标脏、不重复保存。
10. 跨行选区（正向/反向）粘贴、Ctrl+V 片段、Enter 换行、纯文本插入：选中内容被替换并正确合并行，不追加末行/首行行尾、不残留空行；单行/折叠/locked 路径不回归。

### Bridge/sidecar 适配（E417–E425）

11. 用隔离 profile + 合成文档，分别注入/读取 raw 状态 `proofread/reviewer1Confirmed/reviewer2Confirmed/r1Confirmed/r2Confirmed/notStarted/translated` 与未知新状态：显示应与 canonical 词表一致，未知状态不猜成 confirmed/edited；缺/重 rowId 的响应不得伪造/覆盖。
12. 真实 memoQ 若仍返回 dense numeric rowId，分页/取注释/逐行取数/过滤 key 仍正常；若用 opaque/前导零 rowId，不出现 `NaN`、`rowIds:[7]` 错行或“过滤结果无效”；响应非数组/混合 statuses 时应显式报错而非空成功/错行。
13. 合成故障注入术语 entries/create 的 SessionExpired、`Value.Result!=0`、空 409/500、404 JSON、DELETE 200 业务失败/204：toast/错误分类正确、不打开空编辑表单、不把 raw body 拼进用户错误；正常术语添加/删除成功不变。
14. 在线任务接口缺 ongoingTaskInfos/错误信封：显示显式错误，不显示“0 个任务”。

### 剩余功能/资产（E426–E430）

15. 过滤态在锁定命中段上下键/确认前进：与未过滤一致停住/跳过锁定段，不选中只读行。
16. 过滤条件先清空前面未应用的输入，再点后面条件 ×：被点条件正确删除，非空行索引不串；应用/清除仍正常。
17. 选择只含当前原文没有的 Tag/多余换行的 TM 片段插入：提示 Tag/换行不对应，不误报“请先点进译文行”，不回落整句；部分映射仍正常插入并报告跳过数量。
18. inline assist V3 在真实 contenteditable 中把句尾终止标点拆到多个文本节点后 Tab 替换句尾：无残留/重复标点；Tag 在句尾后不越界。个人词条改名撞名：提示存在同名并保持浮窗/存储零修改；正常改名仍可用。

### 宿主/构建/安全（E431–E441）

19. 旧 profile 的 legacy `bg.png/jpg` 在清空/替换壁纸后不复活；清空删除失败返回 background-clear-failed。
20. Windows 安装版检查更新：无可校验安装包→“打开下载页”；下载/校验/打开失败→warning；非 Windows 不下载 Setup；文件版本必须等于 release tag；正常升级与 Tomoshi 显式勾选不变；真实 `dist:zip` 产物 `PACKAGE_CLEAN`、含最新 bridge、无 profile。
21. 安装版 sidecar exe 缺失/损坏/权限失败：宿主不崩、明确失败、后续可重启；真实登录/重新加载时旧 injectId 的 bridge 状态不覆盖新健康。
22. `SERAPI_NET_LOG` 在合成 400/500 + base64 响应下：host/query/GUID/长 hex 不落盘，非敏感诊断保留；分享日志前仍人工检查普通文本。
23. workspace 拖入外部链接、本地 HTML、`window.open`、重定向到第三方：不得导航；SSO 弹窗无 `window.serapiEngine`；真实 memoQ 配置/历史 origin（含端口）bridge 正常注入/ready，额外 tab 正常；非受信页面/workspace 发 `engine:bridge` 被拒、页面推 bridge-ready/status 不覆盖 main 握手。
24. 更新下载用 attacker GitHub repo/伪造 digest/错版本 payload：拒绝且零网络；官方检查后正常安装成功；sidecar 实际产品方法（config/workspace normalize/qa/dictionary/write.decide 等）仍可调用，`cookie.*`/`workspace.snapshot` 从 renderer 不可达；真实个人库/配置不受影响。
25. TM 跳转多同源相似段：已加载窗口命中非当前弱相似行、但 hit 明确指向窗口外 rowNo 时，必须全文匹配并跳到显式目标，不跳错相似段。

### 结果与守卫

26. 守卫清单与逐项先红后绿见 `docs/BUGS.md` 同批节、`docs/FEATURE_GUARD_INDEX.md` 2026-12-26 节、`docs/UNRELEASED.md` E406–E442 详细记录；安全审计与残余 P2 见 `docs/design/SECURITY_PRIVACY_AUDIT_2026-12-26.md`。
27. 结果：☐ 以上均待真实 memoQ/安装版/物理 IME/真实更新链路复测；离线结果仅记“已实现，待真机验证”。

## E404 无登录态首次登录后打开带记忆段文档自动回工作区（2026-12-26，待安装版真机复测）

> 状态：☐ 待真实 memoQ/安装版复测（宿主行为回归先红后绿；本轮未使用真实登录态或真实用户文档）。只用隔离 profile 与合成测试文档，不操作用户真实项目。

1. 用隔离安装版 profile：让登录态失效但保留一条合成文档的段记忆（`serapi:lastSegmentByDocument`）；打开该合成文档，确认首窗定位到记忆段。
2. 启动无可用登录态 → 进入官方 memoQ 登录页，用授权测试账号登录并选择该文档；Engine 页出现真实行后应在约 350ms 自动收起并显示工作区中的同一文档与记忆段，无需手动点回。
3. 设置 → “引擎自动关闭”默认应为开启。关闭它后再次从 Engine 打开文档（或重载同文档）时 Engine 应保持可见；重新开启不会立刻把当前正在看的 Engine 收起，下一次文档打开才按设置自动返回。
4. 对照：没有历史记忆段的合成文档仍走 listRows，也应自动返回；普通手动打开 Engine 查词后不得被后台轮询强行收起。
5. 守卫：`electron/tests/host-contract.js` 的 testEngineAutoReturn（jumpToRows/listRows 开启收起、关闭不收起、重开不追溯）；`python tests/run_all.py --full`、Electron contracts、check_arch 结果见 PR。
6. 结果：☐ 待真机复测；本轮仅宿主离线行为验证，不能记真机通过。

## E405 译文 Tag 不符合原文时编辑器内警示（2026-12-26，待安装版真机复测）

> 状态：☐ 待真实 memoQ/安装版复测（离线 194/194 + Electron 12/12 + check_arch PASS；本轮未使用真实用户 profile/项目，仅以合成 pill 与真实 lint/QA/投影代码验证）。只用隔离 profile 与合成测试文档。

1. 在隔离安装版打开合成测试文档中含“原文没有、译文多出”的 Tag 的段（如 E405 的源/译文对照样例）；等实时 QA 返回。译文里的该 Tag 应保留原文字和 Tag 身份，但显示红色 `!` 徽标、红色下划线/高亮；悬停/聚焦时 `title`/辅助技术标签应明确说明“原文不存在的 tag：<label>。此 Tag 不符合原文，请检查译文”。
2. 对照：原文与译文都有的 Tag 不出现警示；原文里的 Tag pill 不被目标警示染色；原文有一种 Tag、译文仅多副本时不算 foreign 内联警示（由既有 QA 多出提示处理）。
3. 修改 Tag 规则触发局部投影后，同一缺陷 pill 的警示仍在且不改变 Tag 文本/物理内容；保存/确认/拒绝/跳转的实际行为与未警示时相同（警示不阻塞写回）。
4. 设置里关闭 Tag QA 规则或点 QA 的“忽略此规则”后警示应随 QA 结果消失；重新启用或编辑后再次出现。切到别的段/自动前进后不得把上一段的警示留在新段；清空或修好该 Tag 并重新 lint 后警示消失。
5. 守卫：`tests/test_foreign_tag_hint.js`（修复前 `tagForeign` 丢失先红；修复后 foreign-only 标记/清除/DOM 幂等）、`tests/test_lint.js`、`tests/test_qa_view.js`、`tests/test_editor_render_guard.js`、`tests/test_tag_projection.js`。
6. 结果：☐ 待真机复测；离线回归通过不等于真机通过，本轮不记真机证据。

## E459 筛选后编辑改变段状态保留筛选结果（2026-12-29，待真机）

> 状态：☐ 待真实 memoQ/安装版复测（离线行为通过；使用隔离 profile 与合成测试文档，不得操作用户真实项目）。“待真机”不等于真机通过，结果记入 `docs/SMOKE_RESULTS.md`。

1. 设置入口：打开设置 → 编辑器 →「筛选结果保留」，默认勾选「状态变化后不消失」；重启后保持勾选。取消勾选并确认后重启，设置保持关闭。
2. 默认开启（状态筛选）：在合成测试文档筛选「拒绝」，编辑其中一段并确认（或保存使其状态变为编辑/确认）。在清除筛选前，该段仍留在「拒绝」筛选结果中，列表显示操作后的译文与最新状态徽标；确认后的自动前进按保留后的筛选列表工作，不跳到被隐藏的段。
3. 默认开启（不增不减）：筛选「拒绝」时把另一段改为拒绝，不重新筛选则结果列表不新增该段；把结果中某段状态改为非拒绝，列表不删除该段。清除筛选或修改筛选条件/关键词后，列表按当前真实状态重新生成。
4. 关闭设置：关闭「筛选结果保留」后立即按当前状态重算当前筛选；或在开启期间先保留、再关闭设置，确认不再符合的段立即从筛选结果消失；此后编辑改变状态时，不符合筛选的段立即移出，新符合的段加入。
5. 回归：筛选清除仍恢复完整骨架并保留清除时当前选中的段（筛选后选中的段；见 E460）；筛选中的写回/确认/拒绝仍只作用于当前 rowId，正文与状态正确保存；筛选中的翻译文本/Tag 不被筛选保留逻辑改写；切换文档重置筛选。
6. 守卫：`tests/test_filter_run.js`、`tests/test_filter_runtime.js`、`tests/test_ui_config.js`、`tests/test_settings_view.js`、`tests/test_settings_actions.js`、`tests/test_hit_order_config.py`、`electron/tests/workspace-contract.js`；全量门禁见 PR。
7. 结果：☐ 待真机复测；离线通过仅记“已实现，待真机验证”。

## E471 筛选结果完整静态列表与后台正文补齐（2026-12-29，dev 复测通过，待安装版）

> 状态：☐ 安装版待复测；dev 合成测试文档已复测。

1. 打开 2,000+ 段合成测试文档，使用全文筛选输入常见关键词，使命中数超过 500；筛选完成后过滤栏应显示完整总数/命中数，列表应立即挂载全部命中行（行号连续可见、可滚动到最后一行），不是只显示视口一小块。
2. 在筛选结果中滚动到顶部、底部和中间多次：滚动只移动列表，不应触发虚拟块加载、出现 loading 占位或长时间主线程卡顿；选段/编辑状态变化只原位更新当前/受影响行，不重建整张列表。
3. 冷启动后用原生状态分类（如「编辑」）筛选大量命中：列表先完整出现行号与已知状态，未加载正文在后台逐步补齐；后台补齐期间滚动仍不触发加载；切换/清除筛选后旧后台补齐必须取消，不污染结果。
4. 清除筛选/点「全部」：恢复完整虚拟文档列表，当前选中段保留且可见；无 `undefined` 高度 spacer、列表不为空。
5. 守卫：`tests/test_filter_full_list.js`、`tests/test_filter_runtime.js`（后台补齐/清除）、`tests/test_stable_redraw.js`（筛选原位 patch）。
6. 结果：dev 合成测试文档通过；安装版与真实 memoQ 长文档待复测。

## E469 bridge jumpToRows windowStart=0 超时（2026-12-29，dev 已复测，待安装版）

> 状态：☐ 待真实 memoQ/安装版复测；dev 测试文档已复测（2500 段，启用段记忆，记忆段为第 3 段）。`jumpToRows` 修复前 3 约 8.05s 返回超时、1300 约 0.25s；修复后重建 bridge bundle 重载 Engine：3 约 0.23s、1300 冷加载后约 0.46s。

1. 启用“记住上次打开的文档及所在段”，在合成测试文档选中第 3 段后切换文档再切回：切换应在约 0.5s 内完成恢复，不再额外等待约 8 秒；列表/编辑器落在第 3 段。
2. 将记忆段改为 1300 段（或直接在跳行框跳到 1300）：仍应正常返回 1300 附近窗口；首次冷加载深段允许较首窗慢一些（网络取行），但不得出现 8 秒超时或错误。
3. 失败路径：让 `/rows` 返回 HTTP 500 后执行跳行，应明确提示失败/超时，不得把上一次窗口当成功结果；“返回当前段”/筛选/编辑/写回不回归。
4. 守卫：`tests/test_rows_jump_wait.js`（真实 bridge bundle，旧真值检查先红后绿）；`tests/test_new_editor_rows_api.js`、`tests/test_jump_dialog.js`、`tests/test_engine_generation_guards.js` 回归。
5. 结果：☐ 待真实安装版复测；dev 复测结果见 `docs/SMOKE_RESULTS.md`。

## E470 深段跳转后立即切换文档（2026-12-29，dev 已复测，待安装版）

> 状态：☐ 待安装版复测；dev 两份合成测试文档分别记忆第 1400/1900 段后已复测。

1. 在文档 A 选中深段（如 1900），文档 B 选中深段（如 1400），开启“记住上次打开的文档及所在段”。
2. 在文档 B 执行一次跳行（跳到 1400 或 1900）后**立即**打开任务选择器切换到文档 A：应在约 1 秒内完成并恢复到 A 的记忆段，不得等待约 15 秒；再从 A 立即切回 B 同样应快速恢复。
3. 跳行后不切换文档时，后台轮询/刷新仍应遵守既有静默保护，不出现深段定位被旧窗口刷新冲掉。
4. 守卫：`tests/test_engine_generation_guards.js::documentSwitchClearsJumpRefreshQuietWindow`（先红后绿）；`tests/test_document_switch.js`、`tests/test_jump_dialog.js`、`tests/test_task_picker.js`、`tests/test_segment_memory.js` 回归。
5. 结果：☐ 待真实安装版复测；dev 复测结果见 `docs/SMOKE_RESULTS.md`。

## E466 设置页“记住上次打开的文档及所在段”开关（2026-12-29，离线通过）

> 状态：☐ 待安装版 UI 目检；默认关闭是 ADR-0033 的隐私要求，不改成默认开启。

1. 打开 设置 → 术语与记忆：应能看到“记住上次打开的文档及所在段”开关，默认未勾选；连接页同一开关也应保持未勾选。
2. 在设置页勾选启用，关闭设置后重开设置/连接页，两个开关都应显示已勾选；在连接页取消勾选，设置页也应显示未勾选。
3. 启用后在合成测试文档选中某段、切换文档再切回，应恢复上次选中段（真实虚拟列表视口回归见 E467）；关闭开关时应清除本机文档地址、段记忆和项目 Tag 规则，不删除草稿。
4. 守卫：`tests/test_settings_view.js`、`tests/test_settings_actions.js`、`tests/test_home_view.js`、`tests/test_audit_privacy_clear.js`。

## E464 刚打开文档立即筛选只覆盖前100段（2026-12-29，待真机）

> 状态：☐ 待真实 memoQ/安装版长文档复测；使用隔离 profile 与合成测试文档，不操作用户真实项目。离线通过不等于真机通过。

1. 用 2,000+ 段合成测试文档，首次打开安装版文档并立刻（全文信息/行窗口尚未完全加载时）点击「拒绝」等状态分类或输入原文/译文关键词筛选。
2. 预期：筛选先显示「正在确认文档总段数…」（如总数未确认），确认后执行；结果摘要的全文段数必须是文档权威总段数，命中覆盖全文而不是只覆盖前 100 段；未加载命中行能正常显示/加载。不得出现需要先取消筛选、等全文信息到位再筛选才正常的现象。
3. 对照：/rows/meta 不可用或返回无 counts.all 时，筛选必须明确提示“文档总段数尚未确认，请稍后重试”，不能静默按 100 段给出“全文”结果。
4. 回归：筛选命中、清除恢复完整骨架、写回/确认 rowId、inline assist 全文扫描页数与内容完整；切换文档/重载不残留旧文档总数；筛选动作不打断正在进行的 inline assist 分页扫描。
5. 守卫：`tests/test_filter_run.js`、`tests/test_rows_scan.js`、`tests/test_filter_runtime.js`、`tests/test_inline_assist_v3_memory.js`、`tests/test_rows_meta_api.js`；全量门禁见 PR。
6. 结果：☐ 待真机复测；离线通过仅记“已实现，待真机验证”。

## E467 文档切换恢复段记忆与列表视口（2026-12-29，待真机）

> 状态：☐ 待真实 memoQ/安装版复测；使用隔离 profile 与合成测试文档，不操作用户真实项目。离线通过不等于真机通过。

1. 先在设置页启用“记住上次打开的文档及所在段”；准备 2,500 段合成测试文档，打开后在源文/译文虚拟列表选中第 1300 段，确认编辑器显示第 1300 段且列表可见区域包含第 1300 段附近行。
2. 切换到另一份合成测试文档，再切回该文档：当前段应恢复为第 1300 段，列表视口应自动显示第 1300 段附近，不得停在前 100 段或第 1 段；无需点击“返回当前段”按钮。
3. 对照不同窗口位置：记忆中段号落在首窗内（例如第 50 段）和超出窗口数组长度（例如第 1300 段）都应正确恢复；列表是居中窗口/缓存快照时不得误删该文档的段记忆。切换文档前后再次切换，仍能恢复同一段。
4. 回归：关闭开关后按既有行为清除本机文档地址、段记忆和项目 Tag 规则，不删草稿；返回当前段按钮、筛选、编辑、写回仍正常，不修改段记忆存储格式或默认 opt-in 策略。
5. 守卫：`tests/test_segment_memory.js`（第17–116段窗口恢复第50段、第1250–1349段窗口恢复第1300段、`ensureSegmentVisible` 复核）、`tests/test_engine_generation_guards.js`、`tests/test_document_switch.js`；全量门禁见 PR。
6. 结果：☐ 待真机复测；离线通过仅记“已实现，待真机验证”。

## E468 筛选后切回「全部」虚拟骨架失配卡死（2026-12-29，待真机）

> 状态：☐ 待真实 memoQ/安装版长文档复测；使用隔离 profile 与合成测试文档，不操作用户真实项目。

1. 启用“记住上次打开的文档及所在段”，准备 2,000+ 段合成测试文档，在深段（如第 1300 段）打开/恢复后确认列表可滚动且当前段正确。
2. 点击「拒绝」状态筛选，确认命中列表可正常显示（包括深段命中）；等待筛选完成后切回「全部」。
3. 预期：切回「全部」应立即显示完整骨架/当前段，不出现数秒无响应；编辑器可立即点击输入，返回当前段按钮、滚动加载和筛选摘要正常；列表不一次性装载全文 2,000+ 行 DOM。
4. 对照：关闭筛选保留设置/关闭筛选/切文档重置筛选后重复步骤；权威总数与骨架对齐，切回全部不触发长文档全量同步重建或重复整文档刷新。
5. 守卫：`tests/test_filter_run.js::filterLifecycleExpandsProvisionalVirtualScaffold`、`tests/test_engine_generation_guards.js::authoritativeTotalExpandsProvisionalScaffold`、`tests/test_filter_runtime.js`、`tests/test_segment_memory.js`。
6. 结果：☐ 待真机复测；离线通过仅记“已实现，待真机验证”。

## E460 清除筛选落点保留筛选后选中的段（2026-12-29，待真机）

> 状态：☐ 待真实 memoQ/安装版复测；只用隔离 profile 与合成测试文档。

1. 打开合成测试文档，当前选中第 200 段；点击「拒绝」筛选（或等效状态筛选），从结果中手动选中一个拒绝段（例如第 700 段）。
2. 点击清除/「全部」取消筛选：列表恢复完整骨架，当前段必须仍是第 700 段（清除前选中的段），不得跳回筛选前的第 200 段；编辑器和滚动位置应显示/落在第 700 段。
3. 对照：筛选后没有重新选段（当前段由筛选自动落到首个命中段）时，清除应保留清除前的当前段；若让整快照刷新在途后再清除，刷新返回后也不得把选择拉回旧命中段或筛选前段。
4. 回归：筛选、清除、写回/确认仍绑定真实 rowId；清除恢复完整骨架与列表滚动；切换文档重置筛选与当前段。
5. 守卫：`tests/test_filter_run.js::clearKeepsSelectedFilteredRow`、`tests/test_filter_runtime.js` 清除与 E458 竞态段、`tests/test_engine_generation_guards.js::selectionChangedDuringSnapshotRefreshWins`。
6. 结果：☐ 待真机复测；离线通过仅记“已实现，待真机验证”。

## E461 首次全文筛选冷扫描性能（2026-12-29，待真机）

> 状态：☐ 待真实 memoQ/安装版长文档复测。确认原因：首次文本/条件筛选无缓存时走整份 `scanRows` 冷扫描（E105 2,150 段历史基线约 2.8s），且当时整包 IPC + 一次性 sidecar normalize 与 O(hits×cachedRows) 行号映射会加重卡顿；本版已改按页 `scanRows([chunk,start])` + 逐页 normalize，并给过滤结果建一次 rowId→rowNo 索引。

1. 准备 2,000+ 段合成测试文档，重新启动安装版并首次打开该文档，记录点击全文/条件筛选前的状态栏和计时；在过滤栏输入只在未加载段出现的原文/译文关键词（或应用叠加条件）。
2. 首次筛选期间窗口应保持可交互（可看到“正在读取全文…”/筛选摘要更新，不出现整窗几秒无响应）；命中结果必须覆盖整份文档真实段号，未加载命中行按需加载正文；记录冷启动耗时。
3. 第二次相同关键词/条件（缓存命中）应快速返回且不重新整篇扫描；切换分类/条件只复用缓存或按需请求；快速改词/清空时旧结果不覆盖最后结果。
4. 对照状态筛选：首次点击「拒绝」等状态分类应走原生 `filterReq`/`filterState`，不整篇 `rowStatuses` 扫描；过滤命中行的 rowNo 必须正确，多命中/大缓存下不出现长时间同步卡顿。
5. 回归：全文过滤命中/清除恢复完整骨架、写回/确认 rowId、切换文档清理缓存；不得把“总耗时仍受网络影响”写成已消除。
6. 守卫：`tests/test_filter_run.js::fullTextCorpusLoadsInPages`、`tests/test_new_editor_filter.js`、`tests/test_filter_runtime.js`、`tests/test_bridge_bundle.js`。
7. 结果：☐ 待真机复测；离线通过仅记“已实现，待真机验证”。

## E472 已拒绝段编辑后再拒绝：旧刷新不得覆盖保存正文并留下旧文草稿（2026-12-30，安装版部分复测通过）

> 状态：☑ 2.6.2 安装版 Setup 隔离目录已复测第 1 点与第 2 点的等待/回看路径（第 7 段拒绝态编辑后再拒绝，回看保留新正文/拒绝、无草稿徽标）；第 3 点真实新编辑保留与第 4 点失败/乱序由离线守卫覆盖，未在安装版注入。只用隔离 profile 与合成测试文档。

1. 在合成测试文档中选中一个状态为「拒绝」的段，修改译文后立刻按 Shift+Enter 再次拒绝；确认保存并拒绝成功、自动前进到下一段。
2. 切到其它窗口等待一段时间（覆盖 3 秒轮询/详情刷新）后回到 Serapi，重新查看被拒绝的那一段：列表预览和编辑区必须显示刚保存的新译文，状态保持「拒绝」，不能显示旧正文或「草稿」徽标。
3. 若在拒绝等待期间确实继续输入了新修改：允许保留新修改为草稿，但提示必须明确“已拒绝已保存版本、新修改仍未保存”，不得用旧正文覆盖。
4. 对照：保存/拒绝失败、切换到其它段、列表刷新、详情迟到响应都不应丢掉已保存正文；服务端确认拒绝后下一次只读刷新与本地一致。
5. 守卫：`tests/test_reject_transaction.js::staleDirtyRefreshDuringRejectKeepsSavedSnapshot`、`newerLocalEditsSurviveLateRejectAck`、`successWaitsForRealRejectAck`。
6. 结果：☑ 部分通过：2.6.2 安装版 Setup 第 1 点与第 2 点等待/回看路径通过（见 `docs/SMOKE_RESULTS.md` 2026-12-30 v2.6.2 节）；真实网络乱序/拒绝失败未在安装版注入，由离线守卫 `staleDirtyRefreshDuringRejectKeepsSavedSnapshot`、`newerLocalEditsSurviveLateRejectAck`、`successWaitsForRealRejectAck` 覆盖。

## E473 段列表独立「草稿」筛选（2026-12-30，待真机）

> 状态：☐ 待真实 memoQ/安装版复测；只使用隔离 profile 与合成测试文档。

1. 在合成测试文档中分别制造：当前段未保存编辑、已落盘但未恢复草稿（重载文档后不点进该段）、一个刚提交确认进入「待核验」的段；点击段列表筛选栏的独立「草稿」按钮。
2. 预期：筛选完成显示全部草稿段（包括未加载详情但已落盘的段），列表预览保持服务端摘要并出现「草稿」/「待恢复」标记；「待核验」段不得出现；关键词/高级条件仍可与草稿筛选叠加。
3. 点击/进入「待恢复」段时仍走现有草稿恢复三选一（恢复/丢弃/稍后），不得在筛选时自动投影草稿正文覆盖服务端版本；恢复或丢弃后草稿筛选结果应按状态变化重算，已处理行退出工作队列。
4. 清除筛选恢复文档虚拟列表并保留当前段；切换文档后草稿筛选只统计当前文档本地草稿，不串入其它文档。
5. 守卫：`tests/test_status_filter.js`、`tests/test_filter_run.js::draftsFilterUsesLocalDraftStateAndExcludesPendingVerification`、`tests/test_persistence_core.js`、`tests/test_filter_full_list.js`、`tests/test_full_document_ops.py`。
6. 结果：☐ 待真机复测；离线通过仅记“已实现，待真机验证”。

## E474 Ctrl+S/Ctrl+Enter 保存后旧草稿/假草稿徽标（2026-12-30，安装版部分复测通过）

> 状态：☑ 部分通过：2.6.2 安装版 Setup 已完成第 3 段 Ctrl+Enter 确认后无草稿/无假徽标的复测；dev 合成测试文档已受控验证 Ctrl+S 别名清理、过期恢复对话框和 reviewer2 watchdog 结算。真实网络回执丢失与安装版失败注入尚未复测。只使用隔离 profile 与合成测试文档。

1. 打开合成测试文档，选一个可编辑且当前无草稿的段，先制造本地草稿并等待落盘；确认有历史旧版草稿键的环境（或升级既有 dev profile）更贴近偶发场景。按 Ctrl+S 保存，确认提示成功；离开该段再回来、重载文档或等待轮询后，该段只能显示刚保存的正文和服务器状态，不得弹出旧草稿恢复或出现「草稿」徽标。
2. 选另一个可编辑段制造草稿，使恢复对话框出现；在对话框仍打开时按 Ctrl+S（或 Ctrl+Enter）保存新正文，再点击对话框的「恢复草稿」或「丢弃草稿」。不得用旧草稿覆盖刚保存正文，也不得删掉保存后新产生的草稿；保存失败时则必须仍保留原草稿。
3. 对已编辑段按 Ctrl+Enter：确认受理后到结算前可短暂显示「待核验」，最终成功应清除草稿/dirty 且不残留「草稿」；若回执丢失，等待只读 watchdog 结论后同样不得把 confirmed/reviewer2 行退回「草稿」。如结算前后收到旧 detail/listRows 响应，正文不能回到保存前版本。
4. 对照：保存/确认失败、真实新编辑、回退与文档切换代次变化仍按既有语义保留草稿；Ctrl+S/Ctrl+Enter 的 rowId 与账号/权限/状态规则不变；不自动重确认、不补写正文。
5. 守卫：`tests/test_draft_cleanup.js`、`tests/test_persistence_core.js`、`tests/test_quiet_notifications.js`、`tests/test_confirm_coordinator.js`、`tests/test_confirm_settlement.js`、`tests/test_write_flow_guards.js::confirmSettlementRestoresSavedSnapshotAndInvalidatesStaleRefresh`；全量离线与 Electron contracts。
6. 结果：☑ 部分通过：2.6.2 安装版第 3 段 Ctrl+Enter → R2「已核验」、无草稿残留，5s 后与重选均正确，移除标记 Ctrl+S 恢复 edited 基线（见 `docs/SMOKE_RESULTS.md` 2026-12-30 v2.6.2 节）；dev 受控验证第 2 点旧恢复选择失效与第 3 点 reviewer2 watchdog 结算；真实网络回执丢失与安装版失败注入未重跑。

## E475 段列表状态筛选横向滚动与间距（2026-12-30，dev 通过，待安装版）

> 状态：☐ 待浅色/无背景主题与安装版窗口宽度复测；仅使用合成测试文档。

1. 使用默认左栏宽度（约 306px）打开合成测试文档，查看状态筛选行：全部「未开始/编辑/确认/R1/R2/拒绝/草稿」必须都在单行内，右侧不得出现无提示裁切；状态行下方可见细横向滚动条。
2. 横向滚动到最右端，「草稿」按钮完整可见、可点击并正常切换；滚动回最左端后「全部」完整可见；按钮文字不得缩小、换行或省略，分类顺序与 `aria-pressed` 状态不变。
3. 鼠标/触控板滚动条不显示旧式左右箭头；轨道透明、滑块使用主题语义色，hover 时提亮。状态行与下方文本搜索框之间保留清晰间距；打开「筛选」高级浮层时不得覆盖筛选行。
4. 键盘 Tab 进入筛选按钮时可见青绿内描边；浅色/无背景主题与更窄左栏（220px）仍可横向滚动，不把滚动条或标签裁出面板。
5. 守卫：`tests/test_full_document_ops.py`（横向滚动、单行不压缩、6px 滚动条、隐藏箭头、底部 padding/margin、焦点环 CSS 契约）。
6. 结果：dev 1600×1000、左栏 306px、深色玻璃主题已验证滚动条可见、最大横向滚动 23px、滚到底「草稿」完整可见、与文本筛选间距 8→16px、高级浮层不覆盖；浅色/无背景与安装版待复测。
