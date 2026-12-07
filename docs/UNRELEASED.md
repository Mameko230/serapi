# 未发版变更

> 基线：`v2.2.3` / `0e1727e`
> 最后更新：2026-12-07
> 维护规则：**每个合入 `main` 的功能或修复，作者在同一个 PR 里加一条**。`CHANGELOG.md` 和 `docs/RELEASE_$ver.md` 只在发版时由 release manager 从本文件整理，不在这里写发布历史。

## 待发版摘要

- 晚到的保存回执不覆盖下一版译文；草稿按服务器和文档隔离；确认受理不再显示为已确认。
- 切换文档：任务/行窗口缓存、bridge-ready 事件、preloaded 透传、两阶段渲染。
- 设置文案：TM 插入方式（TB 始终光标/选区插入）。
- 分界线拖动同步 target overlay。
- 段列表移动时减少高亮二次绘制。
- 慢网确认保持 pending，避免“确认未生效”与状态跳动。
- F9 忽略行尾 caret-helper BR，并按可见 Tag 去重。
- 空译文首行退格保持 target 字号/结构；F9 写回复用 canonical source Tag symbol；已写坏的 `.rxt` 目标 Tag 按源 Tag 修复显示。
- Tag canonical schema + 单一 QA 身份；跨行选区 Tag 显式高亮；删除选区后光标保留在起点。
- Tag DOM 改 data-tag-id registry；统一 DOM 结构边界；写回后 Tag canonical key 验真。

## 条目

| 状态 | 类型 | 标题 | PR / commit | 作者 | 真机/冒烟 |
|---|---|---|---|---|---|
| 待发版 | fix | 保存回执按编辑版本结算 | #22 | Serapi | PR22-SAVE 待验 |
| 待发版 | fix | 本机草稿按文档隔离 | #22 | Serapi | PR22-DRAFT 待验 |
| 待发版 | fix | 收到可信确认结果才报成功 | #22 | Serapi | PR22-CONFIRM 待验 |
| 待发版 | perf | 切换文档缓存/事件驱动/两阶段渲染 | 待提交 | lead | E197 待验 |
| 待发版 | fix | 设置改为“TM 插入方式”，明确 TB 始终光标插入 | 待提交 | lead | E198 待验 |
| 待发版 | fix | 拖动分界线同步 target overlay | 待提交 | lead | E199 待验 |
| 待发版 | fix | 段列表移动时减少高亮二次绘制 | 待提交 | lead | E200 待验 |
| 待发版 | fix | 慢网确认保持 pending，避免确认未生效/状态跳动 | 待提交 | lead | E201 待验 |
| 待发版 | fix | F9 忽略 caret-helper BR，并按可见 Tag 去重 | 待提交 | lead | E202 待验 |
| 待发版 | fix | 空译文首行退格保持 target 字号/结构 | 待提交 | lead | E203 待验 |
| 待发版 | fix | F9 写回复用 canonical source Tag symbol | 待提交 | lead | E204 待验 |
| 待发版 | fix | 已坏的 `.rxt` 目标 Tag 用源 Tag 身份修复显示 | 待提交 | lead | E205 待验 |
| 待发版 | refactor | Tag canonical schema + 单一 QA 身份 | 待提交 | lead | E206 待验 |
| 待发版 | fix | 跨行选区 Tag 显式高亮；删除选区保持光标位置 | 待提交 | lead | E207 待验 |
| 待发版 | refactor | data-tag-id、统一 DOM 边界、写回 Tag 验真 | 待提交 | lead | E208 待验 |
| 待发版 | refactor | 抽取 tag-core/async-core，收敛 QA 代际 | 待提交 | lead | E209 |
| 待发版 | refactor | 抽取 row/editor-dom/persistence 核心与草稿 schema | 待提交 | lead | E210 |
| 待发版 | refactor | 抽取 cache/error 核心，hits 接入 generation gate | 待提交 | lead | E211 |
| 待发版 | refactor | 单一 UI/segments store；detail/context gate | 待提交 | lead | E212 |
| 待发版 | refactor | 全面退役旧编辑器适配 | 待提交 | lead | E213 |
| 待发版 | refactor | hits 派生状态入 store；CI 契约合并 | 待提交 | lead | E214 |
| 待发版 | refactor | Tag rules schema v2；历史 Release 归档 | 待提交 | lead | E215 |
| 待发版 | refactor | sidecar config schema v2 | 待提交 | lead | E216 |

## 详细记录

### perf: 切换文档缓存/事件驱动/两阶段渲染（待提交）

- 改了什么：任务列表 stale-while-revalidate；文档打开等待 `bridge-ready` 事件而非 350ms 轮询；就绪时只取一次 `listRows` 并透传给工作区；按文档 URL 缓存行窗口 10 分钟；切换后先渲染段列表/编辑区，TM/TB/context/QA/状态刷新转 idle；状态刷新延后 320ms。
- 影响：减少重复 `listRows/info`、缩短文档就绪后的空白时间，切回已打开文档先显示缓存再后台 revalidate。
- 守卫：workspace-contract（taskPickerCache/waitForEngineReady/readEngineRowsForSwitch/preloaded）；SMOKE E197。

### fix: 设置改为“TM 插入方式”（待提交）

- 改了什么：设置标题从“TM / TB 插入方式”改为“TM 插入方式”；说明明确 TB 始终在光标处插入、有选区覆盖选区；TM 才读取整句/覆盖整段模式。
- 守卫：workspace-contract；SMOKE E198。

### fix: 拖动分界线同步 target overlay（待提交）

- 改了什么：`updateSplitHandle` 在更新分界线后调用几何同步，拖动中只更新 target overlay 的 left/top/width，pointerup 再重建行高/行号；双击/方向键调整分栏时走完整 `syncTargetEditorLayout()`。
- 影响：分界线移动时译文列跟随，不再停在旧 left/width。
- 守卫：workspace-contract（splitter drag re-measures）；SMOKE E199。

### fix: 段列表移动时减少高亮二次绘制（待提交）

- 改了什么：ambient work 不再额外调用 `schedulePunctuationView`；`loadSegmentDetail` 已渲染当前正文时不重复 `renderEditor`；虚拟块 hover 预取只在加载块与可见行相交时重建段列表。
- 影响：键盘/鼠标移动段列表时，标点/术语高亮不再同段多轮提交，左栏 current/hover 行也不因不可见块预取而闪烁。
- 守卫：workspace-contract；SMOKE E200。

### fix: F9 忽略 caret-helper BR / 可见 Tag 去重（待提交）

- 改了什么：`targetLineTokens` 不再把行尾 Chrome caret-helper `<br>` 计为 `newline`；F9 差额比较在 exact signature 之外增加 name+display 视觉匹配，目标已有同形 Tag 时不重复插入。
- 影响：Enter 分行后 F9/切段回来不再多出第三行；TM 插入/旧写回剥掉 attrs 时，F9 不会把已有 #1 Tag 再插一遍。
- 影响 P0：P0-06（Tag 不丢不多）；仍以真机复现为准。
- 守卫：workspace-contract（trailingCaretBr/tagVisualKey）；SMOKE E202，待真机复现验证。

### fix: 空译文首行退格保持 target 字号/结构（待提交）

- 改了什么：Backspace 在 target 行首时，行号0 也 preventDefault，不再让浏览器删除/拆开 `.b-target-line`；`.b-target-editor` 增加 target 字体 fallback，异常根节点也不会显示成 UI 小字。
- 影响：空译文栏再按退格不再把光标/后续输入缩成小字；首行结构保持不变。
- 守卫：workspace-contract；SMOKE E203。

### fix: F9 写回复用 canonical source Tag symbol（待提交）

- 改了什么：`newTokenSymbols.sourceTagFor` 在 raw 不完全相同、或 token 没有 raw 时，按 name+display 回退匹配 sourceTags，复用原始 symbol 的 output/NumID/attributes；不再生成裸 `.rxt`。
- 影响：F9 插入后确认/写回，memoQ 仍显示 `${Playername}` 等源 Tag 身份，左栏不出现 `mq:rxt`、译文框不出现 `.rxt`。
- 影响 P0：P0-06。
- 守卫：`tests/test_newline_write_attrs.js`（hydrated F9 token）；workspace-contract；SMOKE E204。

### fix: 已坏的 `.rxt` 目标 Tag 修复显示（待提交）

- 改了什么：`renderEditor` 前调用 `repairTargetTagIdentities`；目标 Tag 缺 attributes/display 时，按 name+顺序配对源 Tag，补回 display、attrs、raw。支持 `tgtRuns` 为扁平 token 数组或分行数组。
- 影响：已经写成 `.rxt`/`mq:rxt` 的旧行打开后显示源值；用户下一次保存/确认会按 canonical symbol 写回，不必手动删掉重插。
- 守卫：workspace-contract；dev 冒烟：第4段目标 pills 由 `rxt` 恢复为 `${Playername}` / `(item#1)`；SMOKE E205。

### refactor: Tag canonical schema + 单一 QA 身份（待提交）

- 改了什么：新增 `canonicalTagToken` / `canonicalizeTagTokens`，统一 display、tagType（数字/字符串→open/self）、inline、attributes 排序、output/raw；生成 `canonicalKey`。F9、显示修复、hydrate、QA 全部使用该身份；lint 优先使用 `canonicalKey`，不再按 raw 形状比较。
- 影响：source/target 同一个可见 Tag 不再因为 numeric/string tagType、inlineTagType 缺失或 attrs 形态不同而同时报缺/多。
- 影响 P0：P0-06。
- 守卫：`tests/test_lint.js` canonicalKey；workspace-contract；dev 第4段 QA tags 从 2 条降为 0；SMOKE E206。

### fix: 跨行选区 Tag 高亮与删除光标（待提交）

- 改了什么：selectionchange 时给被选区覆盖的 target Tag pill 加 `.selection-covered`；删除选区后的 caret 落在原选区起点（文本 offset clamp），不再强制 `startLine,0`；根节点异常 `<div>`/裸文本折回最后 target line。
- 影响：跨行选中含 Tag 时能看到 Tag 被选中；删除几个字后光标留在删除点，不再飞回行首。
- 守卫：workspace-contract；dev selection 冒烟（2/2 pills covered）；SMOKE E207。

### refactor: data-tag-id、统一 DOM 边界、写回 Tag 验真（待提交）

- 改了什么：Tag pill 不再序列化整段 raw JSON，改用 `data-tag-id` + 内存 registry；`targetLineTokens` 只从 registry 取 canonical token。`normalizeTargetEditorDom` 成为 input/根节点/行内块的统一结构边界。写回结果携带 `targetSymbols`，App 用 `symbolTagKeys` 与写回 tokens 的 canonical keys 比较，不一致时保留草稿并报错。
- 影响：DOM 不再承担 Tag 元数据真相源；浏览器生成的根/块节点在进入 model 前被回收；服务端把 Tag 写坏时不再显示成功。同步删除 targetLineTokens/openTagProfile 的 legacy `data-token` JSON 回退。
- 影响 P0：P0-02/P0-06。
- 守卫：workspace-contract；`tests/test_new_editor_actions.js` targetSymbols；SMOKE E208。

### refactor: 抽取 tag-core / async-core（待提交）

- 改了什么：`canonicalTagToken/Attributes/Keys/symbolKeys/signature/visualKey` 移入纯模块 `electron/workspace/tag-core.js`；app 只保留 alias。新增 `async-core.js` generation gate，QA lint 与 TM/TB 请求用代际门禁替代裸 `qaLintSeq`/`hitsLoadSeq`。bridge `tag_identity.js` 抽出 source-Tag 查找；`module-graph.json` 明确 4 组加载顺序。
- 影响：Tag 领域规则可在 Node 离线测试；app.js 少一层领域实现；QA 异步结果不能覆盖新段；bridge 模块顺序和 group 有显式契约。
- 守卫：`tests/test_tag_core.js`、`tests/test_async_core.js`、`tests/test_tag_identity.js`、`tests/test_bridge_graph.py`、workspace-contract（无重复实现）。
- 待继续：row/store/editor 模块拆分、全量 async coordinator、错误 envelope、测试去静态化、文档归档。

### refactor: row/editor-dom/persistence 核心（待提交）

- 改了什么：`tokensToRuns` 移入 `row-core.js`；target 行/根结构规范化、Tag DOM 读回移入 `editor-dom-core.js`；草稿 schema/迁移移入 `persistence-core.js`（v2，兼容 v1，拒绝未来版本）；文档行窗口缓存移入 `cache-core.js` TTL/LRU。
- 影响：app.js 只保留薄 wrapper；行投影、DOM 边界、草稿 schema、数据窗口缓存可独立测试；为后续 store/editor 拆分做边界。
- 守卫：`tests/test_row_core.js`、`tests/test_persistence_core.js`、`tests/test_cache_core.js`、`tests/test_editor_dom_core.js`、workspace-contract（editor-dom 路径）。

### refactor: cache/error 核心与 hits gate（待提交）

- 改了什么：文档行窗口缓存改用 `cache-core.js` TTL/LRU；新增 `error-core.js` 统一 err/error/reason/code 形状并识别 retryable；TM/TB stale 判定改用 `async-core` 的 `hitsGate`，不再裸 `hitsLoadSeq`；segment detail 和 preview context 接入 detail/context generation gate；bridge graph 增加关键模块 `requires` 顺序校验，`segment_view` 通过 bridge 注入的 `tagIdentity` 依赖取 source-Tag 查找。
- 影响：缓存有过期/容量契约；错误文本入口统一；hits/detail/context 旧响应不能覆盖新段。
- 守卫：`tests/test_cache_core.js`、`tests/test_error_core.js`、`tests/test_bridge_graph.py`、workspace-contract（hitsGate）。
- 待继续：bridge 真正显式依赖/打包、测试去静态化、文档归档。

### refactor: 单一 UI/segments store 与请求 gate（待提交）

- 改了什么：`store-core.js` 提供可观察 store slice；`state` 改为 store 的 `ui` slice，所有原有 `state.current/selectedHit` 访问保持不变；`segments`、`hits`、`qaIssues`、`filterHits/meta/active` 通过 store-backed global accessor 接管，原有读写代码不改；detail/context 请求接入 generation gate。
- 影响：UI/段/命中/QA/过滤状态写入可订阅/测试；旧 detail/context 响应不能落到新段。
- 守卫：`tests/test_store_core.js`、`tests/test_async_core.js`、workspace-contract；`test_filter_runtime` 验证 workspace 真实运行。

### refactor: 全面退役旧编辑器适配（待提交）

- 改了什么：`detectEditor` 只识别新版 `/memoqweb/editor/`；删除 `old_editor.js`、`old_rows.js`、`row_list_old.js` 及 bridge 里的旧工厂/旧写回；capabilities/page API/info/row focus/filter/concordance/tm hits/segment info/tags 的旧分支已收敛为新版路径；旧编辑器测试和 fixture 删除；README/LIMITATIONS 改为“仅新版 WebTrans”。
- 影响：旧 `Translation.aspx` 不再被识别或适配；页面能力/错误文案只描述新版；bridge 脚本 41→38，少一层旧 DOM/grid 兼容。
- 守卫：`tests/test_capabilities.js`（仅新版）、`tests/test_bridge_graph.py`（38 模块）、新版 actions/hits/rows/filter/term 测试；旧适配专用测试已删除。
- 待继续：terms 的 legacy QTermService fallback 仍保留（新版 REST 不可用时的服务层回退，不属于旧编辑器 DOM 适配）；如需彻底删除，需先确认新版术语接口覆盖。

### refactor: hits 派生状态入 store / CI 契约合并（待提交）

- 改了什么：`hitsLoading/hitsError/hitsLoadingKey/hitsEpoch` 由 store-backed global 接管；`test_ci_workflow.py` 的 CI 检查合并进 `test_release_workflow.py`，删除重复测试文件。
- 影响：TM/TB loading/error/epoch 也是可观察 store 状态；CI/release 门禁不再两处维护同一 YAML 断言。
- 守卫：`test_filter_runtime.js`、`test_release_workflow.py`；全量 66/66。

### refactor: Tag rules schema v2 / 历史 Release 归档（待提交）

- 改了什么：`persistence-core.js` 增加 `normalizeTagRules/serializeTagRules`，Tag 规则保存为 `{v:2,rules}`，兼容旧裸对象；2.2.1 及以前的 Release 说明移动到 `docs/archive/releases/`；SMOKE E11–E103 移到 `docs/archive/SMOKE_E11_E103.md`（E104/E105/E146 保持活跃）；测试/交接文档路径同步。
- 影响：Tag 规则和草稿一样有 schema 版本；docs 根目录只保留当前 2.2.x Release 与活跃冒烟，历史可追溯。
- 守卫：`test_persistence_core.js`（v1 裸对象/v2 包装/未来空规则）、`test_release_ready.py`、`test_full_document_ops.py`、`test_motion_spec.py`；全量 66/66。

### refactor: sidecar config schema v2（待提交）

- 改了什么：`sidecar.py` 增加 `CONFIG_SCHEMA_VERSION=2`，默认配置带 `schema`，旧配置读入时升级并在下次保存写回；未知旧键仍保留。
- 影响：UI config 与草稿、Tag rules 一样有版本号；未来可在 `_load_config` 里按 schema 做迁移。
- 守卫：`test_hit_order_config.py`（旧 schema 1 读入升级、保存后仍为 2）。

### fix: 慢网确认保持 pending（待提交）

- 改了什么：bridge 轮询最多 30 轮，首次读到确认态可再复核一次；工作区等待回执最多 30 秒。轮询结束仍在处理时提示结果未知，不把受理当成功、不自动重发。
- 影响：慢网下的 `partiallyEdited` 不会被误判为失败或提前显示为已确认；连续两次回读目标行确认态才报成功。
- 影响 P0：P0-02/P0-04/P0-05；最终状态仍以服务端确认/只读刷新为准。
- 守卫：workspace-contract、`tests/test_workspace_write_receipts.js`；SMOKE E201，待真机。

### fix: 写回回执、草稿身份与异步确认（#22）

- 保存只结算已写回的版本；同段后来输入的译文仍可恢复、仍需明确保存。写回和确认都绑定发起时的 Engine 页面及 rowId。
- 草稿按服务器、项目、文档和段隔离。切文档时只复用仍对应当前 Engine 页面的行窗口，替换工作区前保留旧页最后一次编辑。无归属的旧草稿保留，不自动恢复、迁移或删除。
- 共用版本化草稿格式；恢复仍须匹配原文和服务端基线。切段后保存也保留内联 Tag 和换行。
- 详情与预取缓存也按文档和段区分；切回原段仍可重新加载，迟到的详情不覆盖当前编辑。
- 确认区分受理、核实成功、失败和结果未知；晚到的回执不覆盖后续编辑。只有回读相同纯文本且权限仍允许时才保留补确认。
- 守卫：`tests/test_workspace_write_receipts.js`、`tests/test_persistence_core.js`、`tests/test_new_editor_actions.js`、workspace-contract；真机仍待 PR22-SAVE、PR22-DRAFT、PR22-CONFIRM。

## 贡献者填写模板

```markdown
| 待发版 | feat/fix/perf/docs | 一句话标题 | `PR #` / `commit` | 作者 | E编号/日期 |
```

并在“详细记录”补：改了什么、用户可见影响、P0 影响、守卫、待真机、需要同步的文档。

## Release manager 收尾

发版时：

1. 从本文件整理 `## 待发版摘要` 到 `docs/RELEASE_$ver.md`；
2. 把用户可见条目移入 `CHANGELOG.md` 的对应版本；
3. 清空本文件的待发版条目，保留模板；
4. 更新 `HANDOFF.md` 的当前版本、Release 和待真机。
