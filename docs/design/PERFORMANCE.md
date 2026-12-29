# 性能方案与实测记录

更新时间：2026-12-25（v2.5.5；性能结论沿用 E329–E332/E380/E382/E383；新增 CPU 性能预算见文末）

## 目标

- 长文档加载、滚动、选段、保存/确认仍然可交互；
- 不以性能为由绕过 P0：无编辑不改状态，写回/确认必须落到当前 rowId；
- 每次优化先有基线，再改代码，并留下离线守卫或 SMOKE 步骤。

## 当前架构（Electron v2.5.3 / E332）

- 打开文档只保留紧凑的 `1..N` 段模型骨架；虚拟模式只渲染视口附近的 `.seg` DOM，不再为整份文档生成行 HTML/节点。非虚拟/过滤列表仍走普通列表渲染。
- 正文按 **100 段一块** 通过 `windowRows` 加载，最多保留 **8 块**，远处块淘汰；行高测量合并到 rAF，批量读→批量写并缓存，最多一次修正，不再 render→measure 循环；
- 文档切换期间保持旧虚拟窗口直到 replacement snapshot 安装，过渡重绘不会落到整表 HTML 路径；
- bridge 行缓存保留最近约 2000 行，保证显式 rowId 的写回/确认仍能解析；
- 滚动只加载视口附近块，不改变当前焦点行；编辑器、TM/TB 始终绑定焦点行；
- 当前行未加载时，列表和编辑器同时显示 skeleton；加载完成后同一份正文才可编辑；
- 同块请求共享 Promise；pointerover/pointerdown 预取；选行请求优先，相邻预取让路；
- 后台块加载不重渲染正在编辑的编辑器，避免抢光标。

## 2.0.5 全文过滤性能策略

- **段列表过滤不再逐步过滤已加载块**：状态分类走 memoQ 原生 `POST /filter` 的
  `filterSet.status`（一次全文过滤请求 + 只读 `filterState` 轮询，返回 `rangesByRowIds`）；
  原文/译文过滤走整份文档 `scanRows`（entireRow）一次扫描 + 本地 `SerapiFilter` 判定。
  命中结果是整份文档的真实段号，未加载命中行仍按 100 段块懒加载正文。
- **原生状态过滤不再整篇扫描**：一次分类点击 = 一条 `POST /filter` + 轮询（80ms 间隔、
  6s 超时），命中集合由 0 基 rowId → 段号直接驱动列表；只有原生不可用/失败才回退
  `rowStatuses` metaOnly 分块扫描（回退有明确标注）。
- **只读一次**：文本语料缓存 120s（按 `doc + total` 失效），回退状态索引缓存 5s；
  切换分类只重发原生过滤（不扫全文），继续输入只复用语料重算；同一次扫描的并发调用共享
  in-flight Promise。
- **输入去抖 + 序号守卫**：过滤输入 debounce 350ms；每次运行带序号，旧请求的迟到结果直接丢弃，
  原生过滤另有请求序号（旧 `POST /filter` 响应只丢弃），避免“旧结果覆盖新分类”和无效重渲染。
- **过滤中暂停整文档刷新**：原生过滤激活时 memoQ 的 `listRows.total` 是命中数，工作区暂停基于
  `listRows` 的整文档刷新，避免把命中数当文档总段数引发错误的大列表重渲染。
- **单行补丁**：本机确认/拒绝/写回只更新该行原生命中集合与语料，不重新扫全文、也不重发原生过滤；
  外部 Engine 更新事件让语料失效后，下一次文本过滤按需重扫。
- **渲染**：过滤列表只渲染命中段；过滤后只对命中行按视口附近最多 6 个 100 段块预取；
  `virtualLoadedBlocks` 8 块上限不变，不清空当前焦点行。

## 历史实测基线（2.0.4–2.0.5，2150 段文档）

| 项目 | 结果 |
|---|---|
| 100 段请求 + 归一化 | 约 163–181 ms |
| 200 段请求 + 归一化 | 约 206–286 ms |
| 400 段请求 + 归一化 | 约 274–325 ms |
| 快速滚动后选段到可编辑（100 段块） | 约 175–382 ms，网络抖动明显 |
| 完整骨架初始渲染 | 2150 行 DOM；`content-visibility:auto` |

结论：当前主要耗时是 memoQ 行 API 的网络往返，不是 sidecar 归一化或列表重渲染。选段/预取优化的收益主要是隐藏网络延迟，不能保证低于网络本身的往返时间。

## 早期已完成的性能改动

- 100 段块 + 8 块缓存/淘汰；
- 同块 in-flight Promise 共享；
- pointer/滚动预取，选段优先；
- 未加载行 skeleton + 行号常驻；
- 写回/确认按显式 rowId 兜底，bridge 行缓存跨窗口保留；
- 刷新后完整骨架重新激活，不退回短窗口。

## E322 单段 5000 字长文：term overlap 平面偏移索引（2026-12-17）

- **合成数据**：`tests/fixtures/long-segment-5000.json`，`synthetic: true`，单段、单行，`src` 与 `tgt` 各 5000 UTF-16 code unit（BMP，即 5000 code point）；原文 108 次 `攻撃力`、译文 122 次 `攻击力`，正好驱动 230 个 TB CSS Highlight range。基准脚本只把它注入隔离的 fixture-API Engine，不读取真实文档。
- **复现**：隔离 dev Electron 带 `SERAPI_ENGINE_FIXTURE_API=1 SERAPI_WORKSPACE_ONLY=1` 与 `--remote-debugging-port=9225` 启动；运行 `node scripts/bench_long_segment.mjs --port=9225`。脚本临时注入 fixture row、reload workspace、注入一条合成 TB hit，记录 3 次标点/术语高亮重绘、12 次连续单字符输入、方向键与 Ctrl+A 的 `PerformanceEventTiming.duration`、120 帧滚动 rAF 间隔、全选后替换为 5000 字无标点串的单次 input event。输出只有时长/次数/段数，没有正文或 URL。
- **根因**：`punctuation-view` 每输入一帧会对全篇标点逐个 `rangeOverlapsTerm(range)`；旧 `term-highlight.overlapsTerm` 对 `allRanges` 逐条 `range.compareBoundaryPoints`，5000 字 + 230 TB ranges 时是 O(标点数 × ranges)。CPU profile 里 `compareBoundaryPoints` 自耗时约 23.7ms，`renderPunctuationView` 实耗 26–28ms；输入事件长 48–56ms。
- **优化**：`term-highlight` 在既有 TreeWalker 展平文本的同时记录每个文本节点的 root/平面起止（`rangePositions`），将匹配到的 term 平面区间排序合并为 `termIntervals`；`overlapsTerm(range)` 若起止节点均有索引就做二分查找，否则保留旧 `compareBoundaryPoints` fallback（跨节点/Element boundary 兼容）。`updateRoot` 即使 term range 节点/offset 未变、只是前面的兄弟文本变长，也会同步平面 index。公开接口与高亮显示不变。
- **同机同 fixture 前后（隔离 Electron dev Chromium，单次脚本样本；时间会随调度波动）**：

| 指标 | 优化前 | 优化后 | 说明 |
|---|---:|---:|---|
| 标点/术语高亮重绘（3 次中位） | 26.1ms | 3.3ms | `punctuationRepaintMs` |
| 连续 12 个单字符 input event 中位 | 48ms | 32ms | 优化后重复采样在 24–32ms；旧版稳定 48ms |
| 全选替换为 5000 字单次 input event | 48ms | 32–40ms | 无标点压力串；一次性 input 仍含浏览器重排 |
| 方向键 keydown | 40ms | 32–48ms | 单次抖动，未见明确收益 |
| Ctrl+A keydown | 24ms | 24ms | 未见收益 |
| 120 帧滚动 rAF p50 / p95 / max | 8.3 / 14.5 / 14.6ms | 同量级（p50 6.3–8.4 / p95 12.5–14.6） | 噪声内，无明确收益/无回归 |
| CSS Highlight range 数 | src108 / tgt122 | src108 / tgt122 | 覆盖数量保持 |

结论：输入卡顿的最大主线程热点是 term overlap 的 O(n×m) Range 边界比较，改为按文本平面区间二分后，标点重绘约降 87%，单键输入约降 33%（后续重复中位 24ms）。无 TB 高亮时同机 input event 约 24ms，仍有浏览器长文本重排成本；本轮不引入视口虚拟行/分片 DOM，不改变单行/换行语义，也不把 24ms 说成 16ms。安装版与更多硬件待 `docs/SMOKE.md` E322 复测。

## E380 高亮所有权、合并入口与初始标点刷新（2026-12-24）

- **所有权（核对现行代码）**：编辑器 DOM 由 `editor-render.renderEditor` 重建，结束处只发一次 `scheduleTermHighlights({ force: true })`；术语 CSS Custom Highlight ranges 由 `term-highlight` 拥有（35ms 去抖，`apply` 仅在 changed 时调 `scheduleHighlightView()`）；标点/引号/空格 overlay 与 `punct-full`/`punct-half`/`quote-*` 由 `punctuation-view` 拥有；合并入口是 `punctuation-view.scheduleHighlightView()` 的单个 rAF（`punctRaf` 去重、`punctComposing` IME guard），`schedulePunctuationView()` 只是它的别名。输入/粘贴/布局 `workspace-splitter.update`/段信息等触发的标点刷新都走同一入口；`scheduleAmbientWork` 已不再调度高亮。
- **初始刷新生命周期**：`segment-select` 选中未缓存 detail 的行时先置 `_detailLoading=true` 并临时 `renderEditor`；`renderPunctuationView()` 在 loading 时早退，避免临时正文先画一次、detail 到达替换 DOM 后再画一次的闪烁。正常 detail 成功会再 `renderEditor` 并由其 force 调度重排；**E380 漏洞**是 detail 读取失败但正文已显示（`alreadyPainted`，不再 `renderEditor`）与本地编辑期间 detail 到达（`localEditing`，不 `renderEditor`）只把 `_detailLoading=false`，没有后续调度，标点高亮要等下一次输入才画。修复为在 `segment-detail.js` 这两条分支复用 `deps.scheduleTermHighlights({ force: true })`（同一 35ms 去抖 → 同一 rAF → 同一绘制），不重绘正文、不新增定时器或第二绘制通道；`app.js` 仅传参（行数不变）。
- **隔离 fixture 实测（合成 3 段；`SERAPI_ENGINE_FIXTURE_API=1 SERAPI_WORKSPACE_ONLY=1`；只记录调用/次数与 DOM 连接性）**：慢 detail 失败（300ms）修复前 detail 清除后 `renderPunctuationView` 0 次、标点高亮不出现，输入 1 次后才画；修复后 1 次、`punct-full` 2 ranges 均指向当前 `#codePane` 文本节点，`renderEditor` 未再重绘（pane DOM 替换 1 次）。正常 detail 成功/缓存 reselect 时观测到 2 次 `renderPunctuationView`（布局 update 的 rAF + 术语去抖 35ms 各一次），但第二次 ranges 相同、`CSS.highlights.set('punct-full')` 全程仅 1 次、overlay 无 DOM 变化——属于既有调度形态，无可见二次闪烁；本轮只修 E380 的漏画，不重构该双 pass（后续若优化需先证明去掉术语去抖后的 overlap 正确性）。离线单测 `tests/test_punctuation_initial_highlight.js` 固定「加载中 0 次、detail 成功/慢失败/本地编辑/缓存各 1 次、同帧合并 1 次」与单入口源码守卫；真实页面待 `docs/SMOKE.md` E380。

## E382：Windows 默认跟随 Electron GPU 合成（v2.5.3，2026-12-24）

- **根因**：`electron/main.js` 在 win32 无条件 `app.disableHardwareAcceleration()`，GPU 进程走 `--use-angle=d3d11-warp-webgl`（WARP 软件光栅），renderer 带 `--disable-gpu-compositing`；E376 的径向 mask 揭开、毛玻璃 `backdrop-filter` 与入场动画在软件合成下逐帧重绘。显示器 1920×1080@100Hz（最大 100Hz），故不追求 120fps。
- **决策（ADR-0029，B）**：Windows 默认交回 Electron/Chromium（GPU 可用就用；黑名单/远程会话/崩溃回退由 Chromium 负责）；只有显式 `SERAPI_DISABLE_HW_ACCEL=1` 或 `--disable-gpu` 才强制软件渲染（纯函数 `electron/gpu-policy.js`）。不弹窗、不加设置项/状态提示、不采样 FPS、不改 OS/驱动/注册表设置、不改 E376 动效/视觉。
- **dev A/B（同一合成 fixture、窗口前台；HW-on 为上一轮实验开关）**：启动幕布揭开段 HW off 19–21fps（14–17/17–19 帧 >33ms）→ HW on 59.9fps（0/51 帧 >33ms，重复 3 次）；整段 17.4–26.7fps → 56.1–56.4fps（当时 60Hz 节奏）。主页→工作区 3 行 25–37fps → 93–100fps；300 行 32.9 → 85.5fps。CSS-only 在 HW-on 收益很小；HW-off 下须去掉 mask/毛玻璃/入场动画才能到 66–85fps，作为既有 `reduced-motion`/`perf-lite` 手动降级保留，不作为主方案。
- **E382 实施后 dev 实测（Electron 45.5.0，AMD Radeon，1920×1080@100Hz，合成 3 行 fixture，窗口置前；非安装版）**：
  - 默认路径（plain 启动、无任何开关，2 次）：启动幕布整体 **91.1–93.3fps**（avg 10.7–11.0ms），揭开段 **100fps、0/83 帧 >33ms、max 10.1–10.2ms**；整段仅 2–3 帧 >33ms、max 40–50ms（均在揭开之前）。
  - 主页→工作区（临时合成 rows 切换触发真实 `applySnapshot` 动画，fixture 已还原）：3 行主页退出 100fps / 0 长帧，进入 90.7fps（0/39 >33ms、max 30ms），整段 94.6fps；300 行退出 100fps，进入 93.2fps（0/41 >33ms、max 30ms），整段 96.1fps。
  - 显式关闭：`SERAPI_DISABLE_HW_ACCEL=1` 与 `--disable-gpu` 均得到 GPU 进程 `use-angle=d3d11-warp-webgl`、renderer `--disable-gpu-compositing`；默认路径为 `use-angle=default` 且无该 renderer 标志。默认路径工作区 CDP 截图 1600×1000 渲染正常（列表/编辑器/毛玻璃），未加载真实 memoQ。
- **残余/风险**：启动幕布揭开前仍有 2–3 帧 40–50ms（HW-on 既有）；300 行进入在本轮默认路径 max 30ms，但上一轮另一 HW-on 运行曾出现 2×60ms，仍有随机 hitch 风险；不宣称 120fps。安装版、RDP/虚拟机、多屏/高 DPI/录屏、真实 memoQ Engine 叠加待真机复测（SMOKE E382）。
- **安装版 2.5.3 真机（2026-12-24，真实 memoQ 合成测试文档 `serapi_smoke_2500_zh-ja_tags.xlsx`，合成测试文档 + 独立临时 profile + 复制的测试会话，窗口前台）**：GPU 进程 `use-angle=default`、renderer 无 `--disable-gpu-compositing`；启动幕布整段 56.4–72.0fps、揭开段 84.5–96.4fps（2 次；整段 max 229.9/90ms、揭开段 2 帧 >33ms / 0 帧 >33ms，仍有启动长帧）；显式 `SERAPI_DISABLE_HW_ACCEL=1` / `--disable-gpu` 在打包版回到 WARP。详细记录见 `docs/SMOKE_RESULTS.md` 2026-12-24 v2.5.3 安装版真机节。

## 尚未完成 / 已知瓶颈

- 虚拟化只覆盖可见段窗口，段模型仍有 `1..N` 紧凑骨架；过滤列表、非虚拟阈值及修改已加载块后的重排路径需继续观察。10,000 段的 DOM 内存与滚动性能未做专门冒烟；
- 行数据网络延迟仍是硬下限；跨块快速跳转时无法保证首屏零等待；
- 原生状态过滤耗时为单次 `POST /filter` + 轮询；2000+/10,000 段实际耗时、返回行规模尚无真机基线，
  待 `docs/SMOKE.md` E104 记录；
- 全文过滤的首次扫描成本：2000+ 段整篇 `scanRows` 仍是多批串行 HTTP（受 bridge 分页上限），
  2150 段/10,000 段实际耗时尚无真机基线，待 `docs/SMOKE.md` E105 记录；
- 相似句默认仍按已加载块工作，显式全文扫描与过滤语料是两条独立扫描（暂不共享缓存）；
- 状态轮询有节流，但长时间停留同一文档仍需观察 CPU 与请求量。

## E461 首次全文筛选冷扫描分页化（2026-12-29，离线通过，待真机）

- **用户现象**：安装版首次打开长文档后进行筛选卡顿约 3 秒。既有真机基线 E105 记录 2,150 段冷启动首次全文过滤约 2.8s、缓存命中约 0.43s；这条冷扫描是主因。
- **根因**：首次文本/条件筛选无全文语料缓存，`loadFullTextCorpus` 以 `scanRows([300])`（不带 start）一次调用 bridge `rows_api.scan`，在 Engine renderer 中串行拉取整份 `entireRow` 页并累计全量数组，整包 IPC 到 workspace 后一次性 `workspace.normalize`；初始/大缓存下 `bridge/filter_workflow.startNew` 对每个过滤命中遍历整份 rows cache 做 rowId→rowNo 映射，为 O(hits×cachedRows)。
- **优化**：`electron/workspace/filter-run.js` 的 `loadFullTextCorpus` 改为按 `deps.FILTER_SCAN_CHUNK`（默认 300）调用分页 `scanRows([chunk,start])`（bridge `scanPage`），每页单独 `workspace.normalize` 并累积 `byNo`；保留总数完整性校验、缓存 TTL、in-flight 共享和切文档代次取消；每次 await 让出事件循环。`bridge/filter_workflow.js` 每次响应先建一次 rowId→rowNo 索引，再线性映射命中。未改变筛选结果、原生 filter 协议、写回/确认/状态或持久化。
- **验证**：`tests/test_filter_run.js::fullTextCorpusLoadsInPages` 以 650 段 stub 断言三页请求 `[300,0]/[300,300]/[300,600]`、完整段号与不重绘；`tests/test_new_editor_filter.js`、`tests/test_bridge_bundle.js`、`tests/test_filter_runtime.js` 通过。冷启动总耗时仍受真实 memoQ 网络和整篇扫描成本影响，需按 `docs/SMOKE.md` E461 记录安装版冷/热耗时。

## 历史诊断（2.0.3 之前）

`SERAPI_PERF=1` 的聚合日志、`rowStatuses` metaOnly、`rowsSignature` 短路、事件驱动状态刷新等仍保留；临时 `SERAPI_TRACE` 诊断代码已移除，避免敏感数据落盘。

## 下一步

1. 对 10,000 段文档测虚拟窗口的 DOM、滚动、选段和内存；
2. 真机记录原生状态过滤（`POST /filter` + `filterState`）单次耗时与返回行规模（SMOKE E104）、
   全文过滤首次/缓存命中耗时（SMOKE E105），再决定是否调整轮询间隔/语料 TTL；
3. 继续收敛切换后的残余间隔（反向切回约0.3s量级、GC后常驻内存）；只有超出已确认范围时才扩大改造；
4. 块大小、缓存上限、预取半径只在有基线时调整；
5. 任何性能优化必须同时跑全量离线测试和 Electron contracts。

## 历史专项：Ctrl+Enter 自动前进（2.0.6–2.0.7）

- 去掉确认后固定等待 1100ms；写回/确认请求接受后下一任务立即切段，下一段 `_focusOnRender`，编辑器就绪后自动聚焦译文框。
- 当前段载入后后台预取下一段详情（缓存 15s，写回/拒绝/文档切换时失效）；保留确认 watchdog。
- 切段先渲染正文并聚焦；标点/术语高亮、TM/TB、QA、段信息统一进 `scheduleAmbientWork`（`requestIdleCallback`，200ms 超时），切段取消旧任务。
- 2.0.6 dev 记录：有写回路径 write+confirm 返回约 194ms、切到下一段约 206ms、焦点约 285ms；无写回路径切段约 19ms、焦点约 53ms。旧记录中的后续候选（确认后台化等）仍是未来选项，不代表已实施。

## E329–E332：文档切换与整体性能（2026-12-21）

- **E329/E330/E331（V3-lite 快照）**：`scanRows(count,start)` 分页（256行/页，不触发 filter 全文归一化缓存、不汇聚整份 raw rows），按96行块构建并逐页释放，按下标/代次取消；`runsFor` 适配真实行形状后建索引；`scanPage` 用 total 夹紧末页。V3 索引额外瞬态约50MB级，静置基本回基线，主线程索引阶段历史记录约64–172ms；V3-lite 不再作为切换性能阻断。
- **E332（整体切换）**：虚拟切换不再提前关闭 `virtualRowsEnabled`、不整表重建；行高测量改合并 rAF + 批读→批写 + 缓存 + 最多一次修正；`applyPreviewContext` 一次建 rowNo→seg Map、`previewRows` 仅保留 maxLen/previewTextLines；`syncTargetEditorLayout` 批量读 natural heights 后统一写回。
- **E332 dev 单实例对比（真实 MTPE 3618 ↔ 合成2500；只记元数据）**：修复前 GC后 WS约951MB/private446MB，切换未GC峰值1529/997MB，DOM峰值挂载3618个`.seg`/34898节点，首次READY约6.0s、50ms timer最大间隔约1037ms；修复后主方向READY约0.39s、最大间隔159ms（clean run115ms）、`.seg`最多14、节点峰值2811，private峰值约598–650MB；反向切回READY约0.44s、最大间隔约322–340ms（近期干净对照286ms），仍高于250ms目标，作为残余项保留。GC后曾测约private 552MB/WS1043MB（含新文档缓存/V3索引），稳定态绝对值未明显低于初始，后续仍需观察。
- **范围约束（Q1–Q4 用户确认）**：先切换抖动/峰值再常驻内存；保留虚拟列表架构；不改 Electron/Chromium flags、不手动GC、不加常驻worker/第三方库。未保留无收益且有时回退的 rAF/占位渲染/滚动分派/inline调度试验；真实结果只写 dev，安装版按 `docs/SMOKE.md` E329–E332 复测。

## E383：确认后核验延迟（2026-12-24，ADR-0030）

- **旧基线（真实 memoQ dev，合成 2500 段，keydown=0 ms）**：写回完成 154 ms、确认 POST 结束 254 ms、bridge ack 1280 ms；ack 后固定 6.5 s 静默窗 + 两次 `rowStatuses`（间隔 1 s）→ 首次读回 7799–7958 ms、第二次 8978–9113 ms，DOM 在 9115 ms 才清掉「R2+草稿」。总延迟约 9.1 s。
- **结论**：协议等待不是主要耗时；6.5 s 是 E381 移除 view dispatch 后的遗留保护窗，且 bridge ack 本身已由两次连续 confirmed 整行读回构成。E383 把首次 poll 250→0 ms、两次 confirmed 间隔 350→200 ms，并在 ack 后立即做一次只读 `rowStatuses` 结算（不再等 6.5 s + 两次 1 s）。契约仍要求两次 bridge 读回 + 一次结算读回，回退/读空/取消/零重确认语义不变。
- **预期**：总时长从约 9.1 s 降到确认 POST + 两次读回 + 一次 metaOnly 读回（约 1 s 量级）；真实数字与 DOM 时间线记录在 `docs/SMOKE_RESULTS.md` E383 节（待真实会话复测后更新）。离线守卫：`tests/test_confirm_settlement.js`、`tests/test_new_editor_actions.js`。
- **风险**：单次立即结算不再覆盖 ack 后 >0.1–0.3 s 的晚到服务端回退；依赖 E381 单写回后 33 s 稳定实测与后续只读刷新纠正。若未来重新引入双写/新原生覆盖，需恢复更长观察窗。

## E385：重开/切换文档首个窗口直接定位记忆段（2026-12-25）

- **旧路径**：`engine-sync` 的 `docChanged` 先 `listRows` 取首 100 段 → `applySnapshot` 进入工作区并渲染 → 再 `restoreRememberedRow` 跳目标；约 1 秒的首窗可见/可点击窗口，用户操作可能打乱顺序。E307 的隐藏+预取只覆盖 boot 已有 snapshot 路径。
- **根因修复**：读取记忆 `{no,key}` → 首个 snapshot 前调用 `jumpToRows(no)` 原子返回目标中心窗口（不走首 100 段 `listRows`；`loadEngineSnapshot` 冷启动同路径）；规范化后 `snapshot.current`=记忆段（no+key 校验）；`enableVirtualRows` 扩脚手架按段号保留当前行；`restoreRememberedRow` 先于首次列表/编辑器渲染；暂态 total/缺块时先 key 校验预取。`jumpToRows` 失败/旧适配器回退 listRows 首窗 + 现有 pending restore。
- **fixture 2500 段 E2E（仅记元数据）**：记忆第 1040 段重开；t≈90ms 首屏隐藏（boot/opacity 0/幕布未退；hidden DOM first=1），t≈143ms active=1040/first=1029，幕布 t≈1560ms 退下时 active 仍 1040；首次可见即记忆段，目标窗口 1029 起。未新增持久缓存/网络目的地；不激活 Engine 行、不写回。
- **边界**：真实 memoQ/安装版待复测；`jumpToRows` 失败时回退旧首窗路径（若随后 pending restore 成功仍可能跳一次，仅双失败边缘）。守卫：`tests/test_engine_generation_guards.js`、`tests/test_segment_memory.js`、`tests/test_workspace_perf_guards.js`、SMOKE E385。


## E386：确认后核验/状态刷新不重建编辑器、不重置光标（2026-12-25）

- **旧路径（fixture 计数）**：同文档 3 s `listRows` 轮询因 `rowsSignature` 含 status，在确认/核验改状态后触发 `applySnapshot` + `renderEditor`，随后的 `loadSegmentDetail` 再渲染一次（单段观察到 2 次 `renderEditor`，DOM 置换约 3.8 s）；末行确认定时器还主动渲染一次（约 43 ms）；`row-changed` 也能排 detail/全量刷新。结果光标/焦点被重置、高光随 DOM 强制重排。
- **修复**：非虚拟同文档轮询先用 `liveRowsMatchListed` 比对 raw listRows 与 live rows（允许 240 字摘要 vs 更长 detail 文本）；仅 status/rate 变化时 `applyStatusOnlyRefresh` 原位投影并 `refreshHitsAfterAction`（新确认当前段）——不 `applySnapshot`、不 `renderEditor`、不重读 detail；`row-changed` 不排 detail/全量；末行确认不重绘；自动前进 focus recovery 遇 pointerdown 让位；`renderEditor` root 持焦时按 selection anchor 恢复 caret。真实文本变化/切文档/force 刷新仍全量，虚拟路径不变。
- **验证**：fixture 修复后单段 0 次后置重建、多段仅自动前进新行首轮渲染，轮询/`row-changed` 后 0 次重建，光标 offset 稳定；离线 183/183、Electron 12/12、check_arch PASS。详见 `docs/SMOKE_RESULTS.md` E386 节；真实 memoQ/安装版待验证。

## CPU 性能预算（2026-12-25，CI）

- **范围**：`tests/test_perf_budget.js` 用真实纯模块 `filter-query.js` 与 `hits-core.js` 在合成数据上测 3 条 CPU 路径；阈值集中在 `tests/perf_budgets.json`。每次取 warm-up 后 5 次的中位数，超预算即非零退出；`tests/run_all.py --full` 自动发现并运行，不新增 CI 平台或 job。
- **预算**：`filter_query_10k`（10,000 段 × 3 个条件 + 快速全文）≤ 250ms；`tm_jump_pick_5k`（5,000 行 TM 跳转匹配）≤ 150ms；`hit_identity_5k`（5,000 条命中 hash 身份）≤ 300ms。
- **本机基线（2026-12-25，Node 26，中位数）**：6.7ms / 4.9ms / 16.2ms；阈值先放宽约 20–40 倍，只拦“成倍慢回去”，不宣称真实用户延迟。CI runner 的绝对耗时将在首轮 PR 日志确认。
- **边界**：这些是纯 CPU 代理指标；E105 的真实 memoQ 全文过滤 2.8s/0.43s、确认读回/网络等待、启动到工作区延迟仍按 SMOKE 记录。需要真机才有意义的数字不伪造成离线预算。
- **失败验证**：临时把 `tests/perf_budgets.json` 的预算设为 0，`node tests/test_perf_budget.js` 失败并指出具体路径；恢复预算后通过。

## 2026-12-26 boot/refresh 分阶段实测（仅脱敏计数；尚未优化）

- **安装版 v2.5.5 真实冷启动基线**：同一 2500 段合成测试文档，`SERAPI_PERF=1` 重开安装版后首 5s 窗口 `workspaceRefresh` max≈546ms，长帧约 103/199ms；随后的窗口出现 `workspaceRefresh` max≈8136ms（avg181ms，45 次）、`rowStatuses` max245ms、`hitsTotal`≈169ms。热重载后 refresh≈6ms、`rowStatuses`≈174ms、`hitsTotal`≈94ms。此日志只有整段桶，不能判定 8.14s 落在 Info/Rows/Normalize/Apply。
- **带子阶段埋点 dev（`npm start -- --remote-debugging-port=9224 --no-sandbox`，合成测试文档 2500 段，CDP 重载）**：`bootSnapshotReady`≈228.9ms → `bootTagProfileReady`≈237.3ms → `bootConfigReady`≈256.7ms → `bootFirstRenderDone`≈266.3ms → `bootRestoreDone`≈273.8ms → `bootVeilComplete`≈474.1ms。重载期间 `workspaceRefreshInfo` max≈16.4ms、Rows max≈25.1ms（100 行）、Normalize≈20.8ms、Apply 单样本≈156.7ms；`hitsTotal`≈106.8ms、`rowStatuses`≈104ms。后续稳态 refresh 约 5–15ms，无 long task。
- **结论/边界**：热重载到恢复完成约 274ms、到遮罩结束约 474ms，首段最大是 snapshot-ready 约229ms；这组数字**不是安装版冷启动**，也未复现 8136ms 长尾，不能互比作 10 倍已达成。尚未据此改加载策略；后续须在 cold Engine/auth 未就绪路径重复同类分阶段采样。只记耗时/行数/布尔/桶名，不含 URL、GUID、正文或新持久化。

## E461/E464/E465：筛选分页与权威总数

- **E461（2026-12-29）**：首次全文/条件筛选语料改为分页 `scanRows([chunk,start])` + 逐页 `workspace.normalize`，不再整篇数组 IPC/整包归一化；过滤结果 rowId→rowNo 一次索引。
- **E464（2026-12-29）**：文档总数以 `/rows/meta` `counts.all` 为权威，分页扫描显式携带 `total`，避免刚打开文档立即筛选时暂态 100 行截断全文；无权威总数时 fail-closed。
- **E465（2026-12-29，独立性能分支）**：`loadFullTextCorpus` 使用默认 3（上限 4）有界并发 worker 池并行请求/归一化分页，保留完整性校验、排序、缓存/in-flight 共享、代次取消与失败不发布部分缓存；不改编辑器/inline assist/写回。离线由 `tests/test_filter_run.js::fullTextCorpusUsesBoundedConcurrency`/`fullTextCorpusFailureClearsInFlight` 守护；真实网络耗时仍由 E461 真机记录，不把离线并发行为当真实速度结论。
- **E471（2026-12-29）**：筛选激活期间改用完整静态命中列表（不再按 >500 行虚拟窗口/滚动加载块）；状态筛选原生命中后按块顺序后台补齐未加载命中行正文，保留本地编辑并原位 patch。dev 2500 段：全文 `1` 命中 1980 段一次挂载 1980 行，滚动到底/顶无虚拟块加载、无 long task；冷启动「编辑」2268 命中约 517ms 出完整行列表，后台约 6.2s 补齐正文。守卫 `tests/test_filter_full_list.js`、`tests/test_filter_runtime.js`、`tests/test_stable_redraw.js`。
