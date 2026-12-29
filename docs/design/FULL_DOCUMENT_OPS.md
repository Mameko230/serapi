# 全文操作与拉取策略审计（2.0.5）

> 用途：把“哪些操作必须读整份文档、哪些只用视口块、如何避免局部结果冒充全文”写成一张表，
> 后续改动任何过滤/查找/扫描/跳行/写回路径前先对照本文。
> 本文描述源码行为；真机结果以 `docs/SMOKE.md` / `docs/SMOKE_RESULTS.md` 为准。
> 标记：**全文 API** = memoQ 文档接口直接返回全文结果；**全量 scan** = 工作区显式按整份文档段号拉取；
> **视口块** = 只加载当前可见附近的 100 段块。

## 新版拉取策略（2.0.5 统一口径）

1. **状态分类走 memoQ 原生过滤（全文 API）**：点击 `全部 / 确认 / R1 / R2 / 拒绝` 后，工作区向
   `POST /filter` 发送 `{ filterSet: { status: [<memoQ camelCase 枚举>] }, sorting: 'none' }`，
   拿回 `rangesByRowIds`。其 `key` 是 0 基 rowId，段号 = `rowId + 1`（与 `rows_store.entry`
   的 `rowNo = id + 1`、`rows_api.statuses` 的 `rowNo = id + 1` 同一约定）；命中段号覆盖整份
   文档，未加载块里的段也计入。**证据**：当前 memoQ 前端 bundle 的 `getFilterSetFromUiState`
   结构含 `status` 数组（另含 `locking` / `matchRateBoundary` / `other` / `tag`，本次未接入），
   状态枚举为 `notStarted / edited / trConfirmed / r1Confirmed / r2Confirmed / rejected /
   assembled / preTranslatedBelow100 / preTranslatedSingleMatch100To101 /
   preTranslatedMultipleMatch100To101 / machineTranslated / xTranslated`。
2. **不经可见窗口读取全文**：`bridge/rows_api.js` 的 `scan(deps, count)`/`scanPage`（`scanRows`）按显式
   `rowIds` 分页读取整份文档，不替换可见窗口、不改 `virtualRowsEnabled` 骨架。原文/译文过滤使用
   分页 `scanRows([chunk,start,total])` + 逐页归一化路径（E461），与状态命中取交集；不再一次性拉整篇数组并整包 normalize。筛选、inline assist 全文扫描使用 `/rows/meta` 的 `counts.all` 作为权威总段数并显式传入 `total`（E464），文档刚打开时不会退回暂态 100 段窗口；总数未确认前筛选先等待，拿不到权威总数则提示重试而不是冒充全文。
3. **可见窗口按需加载**：`windowRows(startNo, count)` 只取连续块（100 段），供段列表滚动/跳行；
   它与全文扫描互不替代。`/rows` 数据接口按显式 rowId 取数，不受 memoQ 视图过滤影响。
4. **全文结果只缓存一份，按文档失效**：过滤语料（原文/译文）与回退用的状态索引都带
   `doc` + `total` 键，切文档立即作废；本机写入/确认/拒绝只补单行命中/语料，不重扫全文、也不
   重发原生过滤。
5. **请求序号守卫**：每次全文过滤运行带序号；任何 `await` 之后发现序号已旧就丢弃结果，
   旧分类/旧请求不能覆盖新分类（见 `electron/workspace/full-filter.js` 的 `run()`）。
   原生过滤另有请求序号：`filterReq` 递增 `req`，迟到的旧 `POST /filter` 响应只丢弃；
   工作区轮询只读 `filterState` 并与 `req` 对齐。
6. **不允许“局部结果 + 全文文案”**：任何声称“全文档”的入口必须在结果里带总数/命中数，
   扫到的行数不足时明确失败并保留上一次结果，不能把已加载块当成全文。

## 逐项审计

| 操作 | 数据来源 | 是否全文 | 质量/正确性策略 | 性能策略 |
|---|---|---|---|---|
| 状态分类过滤（全部/确认/R1/R2/拒绝） | 全文 API：`POST /filter` 的 `filterSet.status`（memoQ 原生枚举），返回 `rangesByRowIds`；`全部` = 空 filterSet 清除 | 是（命中 rowId 覆盖整份文档） | 五分类 → `trConfirmed / r1Confirmed / r2Confirmed / rejected`；`rangesByRowIds.key` 0 基 rowId 统一 `+1` 成段号；命中集合驱动列表；原生不可用/明确失败时才回退全文状态扫描（`rowStatuses` metaOnly），回退在过滤栏/toast 标明“回退全文扫描”，不冒充原生；总数与命中数写入过滤栏；本机确认/拒绝只改工作区命中集合，引擎视图下次点分类才重排（写回/确认仍走真实 rowId） | 一次分类点击 = 一条 `POST /filter` + 轮询只读 `filterState`（80ms 间隔、6s 超时）；快速切换由 debounce + 请求序号/运行序号丢弃旧结果；本机确认/拒绝只补命中集合；原生过滤激活期间暂停基于 `listRows` 的整文档刷新，避免把命中数当文档总段数 |
| 原文/译文过滤 + 叠加条件 | 全量 scan：`scanRows(count,start,total)`（`POST /rows` `entireRow`）整份文档扫描 → sidecar `workspace.normalize` → `SerapiFilter.matches` 本地判定 | 是（命中段号覆盖整份文档） | 总数取自 `/rows/meta` `counts.all` 权威总段数；总数未确认时等待/fail-closed，不拿暂态 100 冒充全文；扫描行数 < 权威总数或归一化后段号缺失时直接失败（“全文读取不完整”），保留上次筛选；与原生状态命中取交集；过滤栏显示 `全文 N 段 · 命中 M 段` | 整份语料只拉一次并缓存 120s；输入 debounce 350ms；切换条件不重拉；分页扫描使用有界并发（默认 3，上限 4）并行读取/归一化后按段号排序（E465）；失败停止派发、清 in-flight、不发布部分缓存；本机写回只补该行语料；外部更新（Engine 直接编辑）事件让语料失效后按需重扫 |
| 段列表渲染（过滤命中行） | 段号骨架 + 命中段号集合；筛选激活时一次性渲染完整命中列表，状态筛选未加载正文在后台按块补齐 | 命中段号是全文；正文在后台补齐，不依赖滚动 | 只渲染命中段，`data-no` 保持真实文档段号；筛选结果完整静态列表，未加载命中行先显示骨架 + 已知状态徽标/段号，后台补齐后原位 patch；点击段/编辑器/TM/TB/写回仍走真实 rowId；清除过滤恢复虚拟文档列表并保留当前段（E471） | 筛选激活禁用虚拟窗口与滚动加载；后台顺序补齐命中行块，不因滚动触发；清除筛选后旧静态列表超范围滚动位置 clamp；普通非筛选文档仍走虚拟列表 |
| 查找替换（Ctrl+H） | memoQ 原生查找替换（`openFindReplace`） | 全文 API | 只打开要 memoQ 原生界面，由 memoQ 自己处理全文档范围；Serapi 不复制其状态、不把工作区列表当查找结果 | 无额外扫描；不占用行缓存 |
| 相似句全文扫描 | 全量 scan：`scanRows` 整份文档 | 全量 scan（显式按钮） | 只有用户点“扫描全文”才把范围从已加载段切到全文，并在 Status 显示“全文 N 段”；默认范围仍是已加载段，不静默冒充全文 | 独立的一次性扫描，结果存 `similarFullCorpus`；不替换可见窗口 |
| 跳行（Ctrl+G） | `windowRows` 连续块 / `jumpToRows` 原子窗口 | 视口块 | 跳行前校验目标段号范围；过滤状态下目标不在命中集合时明确提示先清除筛选，不把隐藏段当可见结果；跳行只换数据窗口，不改文档总数 | 只取目标附近约 100 段，不扫全文；`jumpBusy` 防重入 |
| 状态刷新（左栏/事件） | `rowStatuses` `metaOnly` + bridge `rows-updated`/rowIds 事件 | 全量 scan（轻量 metaOnly） | 左栏状态以服务端 `meta.status` 为准；旧快照/缓存不得把已确认行降级（双源校验）；过滤中的本地状态变化直接补进命中集合 | 事件驱动只刷变化行；批量兜底 8–18s 自适应退避；回退状态索引额外 5s TTL，仅在原生过滤不可用时使用 |
| TM/TB 命中 | 视口块：`prefetchHits`/`GET /rows/<rowId>/hits`（仅当前焦点行，按 rowId） | 视口块（当前焦点行） | 命中只绑定当前焦点行 rowId；过滤结果里点段后仍按该段 rowId 读取，不用活动行兜底 | 相邻行预取 + 60s 缓存 + 后台校验；过滤不改变 TM/TB 绑定 |
| 写回/确认/拒绝 | 视口块：`writeSegment`/`confirmSegment`/`rejectSegment`（按显式 rowId 单行） | 视口块（单行真实 rowId） | 写回/确认使用同一 rowId；不因为过滤、跳行、刷新换行；写回只走一次 rowId `PUT`（不 dispatch Engine 活 view，避免 autosave 二次写入，E381/ADR-0028）；确认 ack 只是候选，静默 6.5 s + 两次 `rowStatuses`≥ack 才终态；回退保留草稿并提示「确认未落地」；过滤只影响“显示哪些行”，绝不能绕过写回校验 | 单行 HTTP；过滤命中集合按行补丁更新，不为写回触发全文重扫或重发原生过滤；Engine 已挂载视图写后仅发 `row-view-stale`，下次显示只读 reload，不伪造编辑 |

## 明确不做 / 待真机验证

- **原生状态过滤的真实返回行：待真机验证。** 字段/枚举证据来自当前 memoQ 前端 bundle
  （`getFilterSetFromUiState` 含 `status` 数组），但还没有真实 `rangesByRowIds` 抓包：
  是否对每个命中行都返回 `key`（而不是只给有文本 range 的行）、空命中如何表示，都要真机确认。
  离线夹具 `tests/fixtures/api/filter_status.json` 是 `synthetic: true` 的合成样本，不冒充真机结果。
- **状态枚举完整性：待真机验证。** 五分类到 `trConfirmed / r1Confirmed / r2Confirmed / rejected`
  的映射按用户确认的网页版分类固定；`manuallyConfirmed` 与 `trConfirmed` 是否都显示在“确认”、
  预翻译/机器翻译等状态是否可能出现在五分类之外，需要真机核对。枚举不符时改
  `electron/workspace/full-filter.js` 的 `nativeStatuses` 与测试，不在运行时猜。
- **原生过滤失败的频率与回退行为：待真机验证。** 只有 `POST /filter` 不 OK、`filterState`
  报错/超时、或 `capabilities.features.filter` 不可用时才回退全文状态扫描；回退会写进过滤栏
  （“回退全文扫描”/“扫描兜底”）并弹一次提示。真机需要记录是否出现回退及当时错误。
- **`metaOnly` 是否覆盖每一行：待真机验证。** 回退扫描路径沿用 `rowStatuses`；缺行按
  “状态未知未计入”显示，绝不猜状态。原生路径不受此限制（以服务端过滤结果为准）。
- **长文档全文过滤耗时/内存：待真机验证。** 2150 段基线见 `docs/design/PERFORMANCE.md`；
  10,000 段未验证，不能在任何发布说明里声称通过。
- **过滤状态下删除/新增文档段**：过滤只对打开时的文档总段数生效；切文档时清空过滤状态。

## 守卫位置

- 纯模型/语义：`tests/test_status_filter.js`（五分类映射、原生枚举、原生命中段号、0 基 rowId
  → 段号、扫描回退不冒充原生、旧请求丢弃、清除恢复）。
- Bridge 契约：`tests/test_new_editor_filter.js`（`filterSet.status` 请求体、`rangesByRowIds`
  rowId/rowNos、只读 `filterState`、旧分类迟到响应丢弃）；合成夹具
  `tests/fixtures/api/filter_status.json` + `tests/test_api_fixtures.py`。
- 工作区运行时：`tests/test_filter_runtime.js`（最小 DOM/host stub 启动 workspace，验证点击分类
  只调用原生 `filterReq`/`filterState`、不做全文 `rowStatuses` 扫描、命中段号驱动列表、旧分类
  结果丢弃、原生失败回退扫描且标注、过滤中确认/拒绝只补单行、文本过滤命中未加载块、缓存复用、
  点选命中段绑定真实 rowId、清除恢复骨架/滚动；输出 `FILTER_RUNTIME_TEST: PASS`）。
- 权威总数：`tests/test_filter_run.js`（等待权威总数、无权威总数 fail-closed、分页携带显式总数）、`tests/test_rows_scan.js`（显式总数覆盖暂态 rowTotal）、`tests/test_filter_runtime.js`（rowMeta counts.all=250 覆盖暂态 100）、`tests/test_inline_assist_v3_memory.js`（inline assist 分页携带权威总数）。
- 静态接线：`electron/tests/workspace-contract.js`（五个分类、原生枚举、filterState 接线、
  回退标注、过滤期间不覆盖文档总段数、序号守卫、loading、清除恢复骨架）。
- 文档/HTML/allowlist/账本一致性：`tests/test_full_document_ops.py`（静态契约；过滤行为由 `tests/test_status_filter.js`、`tests/test_new_editor_filter.js`、`tests/test_filter_runtime.js`、`tests/test_filter_run.js` 覆盖）。
- 真机：`docs/SMOKE.md` E104（状态分类过滤，原生 filterSet.status）与 E105（原文/译文全文过滤 + 性能）。
- 账本：`docs/BUGS.md` 2026-12-01 条目；功能索引：`docs/FEATURE_GUARD_INDEX.md`。
