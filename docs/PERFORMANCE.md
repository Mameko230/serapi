# 段列表与 Engine 写回性能方案

更新时间：2026-12-17（2.4.1 / E322）

## 目标

- 长文档加载、滚动、选段、保存/确认仍然可交互；
- 不以性能为由绕过 P0：无编辑不改状态，写回/确认必须落到当前 rowId；
- 每次优化先有基线，再改代码，并留下离线守卫或 SMOKE 步骤。

## 当前架构（2.0.4）

- 打开文档先建立完整 `1..N` 行号骨架；
- 正文按 **100 段一块** 通过 `windowRows` 加载，最多保留 **8 块**，远处块淘汰；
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

## 实测基线（2150 段文档）

| 项目 | 结果 |
|---|---|
| 100 段请求 + 归一化 | 约 163–181 ms |
| 200 段请求 + 归一化 | 约 206–286 ms |
| 400 段请求 + 归一化 | 约 274–325 ms |
| 快速滚动后选段到可编辑（100 段块） | 约 175–382 ms，网络抖动明显 |
| 完整骨架初始渲染 | 2150 行 DOM；`content-visibility:auto` |

结论：当前主要耗时是 memoQ 行 API 的网络往返，不是 sidecar 归一化或列表重渲染。选段/预取优化的收益主要是隐藏网络延迟，不能保证低于网络本身的往返时间。

## 已完成的性能改动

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

## 尚未完成 / 已知瓶颈

- **不是真正虚拟 DOM**：仍有完整段号骨架；10,000 段的 DOM 内存与滚动性能未做专门冒烟；
- 行数据网络延迟仍是硬下限；跨块快速跳转时无法保证首屏零等待；
- 原生状态过滤耗时为单次 `POST /filter` + 轮询；2000+/10,000 段实际耗时、返回行规模尚无真机基线，
  待 `docs/SMOKE.md` E104 记录；
- 全文过滤的首次扫描成本：2000+ 段整篇 `scanRows` 仍是多批串行 HTTP（受 bridge 分页上限），
  2150 段/10,000 段实际耗时尚无真机基线，待 `docs/SMOKE.md` E105 记录；
- 相似句默认仍按已加载块工作，显式全文扫描与过滤语料是两条独立扫描（暂不共享缓存）；
- 状态轮询有节流，但长时间停留同一文档仍需观察 CPU 与请求量。

## 历史诊断（2.0.3 之前）

`SERAPI_PERF=1` 的聚合日志、`rowStatuses` metaOnly、`rowsSignature` 短路、事件驱动状态刷新等仍保留；临时 `SERAPI_TRACE` 诊断代码已移除，避免敏感数据落盘。

## 下一步

1. 对 10,000 段文档测骨架 DOM、滚动、选段和内存；
2. 真机记录原生状态过滤（`POST /filter` + `filterState`）单次耗时与返回行规模（SMOKE E104）、
   全文过滤首次/缓存命中耗时（SMOKE E105），再决定是否调整轮询间隔/语料 TTL；
3. 需要时再做真正的视口 DOM 虚拟化（spacer + 只渲染可见行）；
4. 块大小、缓存上限、预取半径只在有基线时调整；
5. 任何性能优化必须同时跑全量离线测试和 Electron contracts。
