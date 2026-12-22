# 当前代码风险审计（2026-12-22）

> 审计基线：`main` `0455dd9`（#253–#259 已合入）；分支 `audit/code-risk-review-2026-12-22`。只读审计，不包含运行时代码改动。范围覆盖 `electron/workspace` 90 个脚本、`bridge` 38 个源模块、Electron 主进程/P0 契约以及治理文档与测试。以下为排序后的高风险项；**源码路径/竞争条件为已验证事实，实际触发仍需按标注做真机或针对性测试**。没有把已接受的 E332 残余（反向切换 ~0.3s、GC 后常驻）或已知 10k 性能空白重复列成新发现。

## 先处理这 8 项

1. **跨文档本地编辑串写（P0-03/P0-01）**：`local-edit-state` 仅按 `seg.key` 捕获/恢复，换文档后同 rowId 的干净新行会拿到旧文档未保存的译文、dirty 标记甚至服务端基线。
2. **草稿键没有文档身份（P0-03/P0-01）**：`serapi:draft:<key>:<srcLen>` 在全文档共用；新文档同 rowId、同源长度的段可能弹出/恢复旧文档草稿并被写回。
3. **保存/确认的迟到结果覆盖更新中的输入（P0-03/P0-09）**：`write-back.js` 没有 single-flight、请求代次或 `_localEditSeq` 复核，旧快照响应会覆盖新译文、清 dirty/draft 并重绘旧内容。
4. **通用 `row-action-result` 忽略 rowId/文档代次（P0-01/P0-05）**：只按 `rowNo` 找段；迟到成功 ack 可把新文档同段号行改状态、清除用户新草稿/新的自动保存计时器。
5. **确认先报成功、dirty/draft 已删，真实结果迟到还可能不落地**：`confirmSegment` 返回 pending 就被当成 ok，先回填 confirmed、清 dirty/draft、弹成功并自动前进；终态失败仅 toast，没有回滚/保留草稿。
6. **筛选旧任务可在 reset 后重新生效**：`runDocumentFilter` 在等待能力探测/清原生过滤后没有检查 `filterRunState.seq` 或 document generation，旧分类/旧 total 可在新文档重新启用过滤。
7. **文档切换期虚拟块缓存被新文档数据提前污染**：`virtualLoadedBlocks` 在 `await listRows/normalize` 前已清且旧虚拟窗口仍开；切换中的旧 `loadVirtualBlock`/滚动定时器可把新文档行合并进旧列表并留下错误 loaded 标记，之后该块被当已加载而不补正文。
8. **预览上下文 push 无文档闸门**：`engine-events` 对 `preview-context` 无条件 `applyPreviewContext`；文档 A 的迟到推送可覆盖 B 的 `previewRows`、`seg.maxLen/speaker/previewTextLines`，并把 bridge 缓存改回 A。

## 1. 可能有 bug

| ID | 严重度 | 位置 | 触发/后果 | 证据/置信度 |
|---|---|---|---|---|
| B-01 | **高/P0** | `electron/workspace/local-edit-state.js:38-90`；`engine-sync.js:647,676` | A 文档有未保存编辑（行号 key N）→切到同样有 key N 的 B；`capture(A)` 后尽管 `docChanged=true` 仍 `restore(B, states)`，B 的干净行被 A 的 tgt/runs/dirty/userEdited/serverTgt 覆盖；Ctrl+S 可把 A 文本写到 B 行 | 源码确定；审计内存复现 B dirty 且持 A 文本。**高** |
| B-02 | **高/P0** | `app.js:785-797,827-889`；`persistence-core.js:31-45` | 草稿 key=`serapi:draft:`+`seg.key`+sourceLen，payload 无文档 URL/URI/代次；B 同 key 同源长会读取 A 草稿或冲突弹窗，接受后旧译文进入 B | 源码确定；同 key+srcLen 必然碰撞，是否弹恢复取决于基线。**高** |
| B-03 | **高/P0** | `write-back.js:99-113,161-244,250-288` | Ctrl+S/Ctrl+Enter 后继续输入（编辑器未锁）→旧 `writeSegment/confirmSegment` 响应把旧 `tgtLines/tgt/Runs` 写回 seg、清 dirty/userEdited、递增 `_localEditSeq`、`clearDraft` 删新草稿并重绘旧文本；并发保存会互相覆盖 | 审计内存 stub 复现 `tgtAfter=old, dirty=false`。**高** |
| B-04 | **高** | `engine-events.js:88-144`；`bridge/row_ops.js:9-38,152` | ack 只按 `rowNo` 查找，不校验 d.rowId/d.requestId/文档代次；确认后自动切走，用户返回输入或切文档，迟到成功 ack 清 `_hasUnsaved`、无条件 `clearDraft(seg)`（取消 autosave timer）、按当前同号行改状态并 pin；confirm 请求 requestId 为空无法关联 | 源码确定；内存 stub 复现 dirty 仍被 clearDraft。**高** |
| B-05 | **中-高** | `write-back.js:383-459`；`app.js` applySnapshot；`segment-list.js` 窗口替换 | `_rejecting/_rejectAttempt` 只挂在 seg 对象；周期刷新/窗口滑动替换段对象后丢失，保存成功已清 dirty；用户再按 Shift+Enter 会发第二次 save+reject；`rejectWaiters` 同 key 覆盖旧 waiter，匹配 requestId 失败导致第一次超时误报 | 源码路径确定。**中-高** |
| B-06 | 中 | `autosave-manager.js:50-63`；`target-selection.js:83-110,288-300`；`app.js:2089-2090,3101-3115` | `clearAllTargetText`/多行插入/采用相似句先 `saveDraftSoon` 再 `renderEditor`；autosave 定时器到点读的是重绘前旧 DOM；copySourceToTarget 完全不排草稿。崩溃/快速刷新可能恢复旧草稿（dirty 新模型丢失） | 代码路径确定；需要时序测试。**中-高** |
| B-07 | **高** | `filter-run.js:514-552`；`full-filter.js:181-195` | `canUseNativeStatusFilter/clearNativeStatusFilter` await 期间输入变更或 `cancel()`（seq++），恢复后仍 `await mod.run(...)`，mod.run 新建 seq 覆盖取消；旧分类/旧 total/旧 query 在 B 文档应用，甚至把已清过滤重新启用 | 静态源码确定；需延迟 promise 测试。**高** |
| B-08 | **高** | `engine-sync.js:310-357,496-527,648-674`；`virtual-block.js:25-63` | docChanged await 阶段旧虚拟窗口仍开；尚未取消的 `scheduleVirtualScroll` 90ms timer/旧 loadVirtualBlock 看到 `virtualLoadedBlocks` 已清便以新文档 `windowRows` 合并到旧 segments 并标 loaded；随后 snapshot 装入不含该块，缓存仍命中，skeleton 停留到 TTL/重试 | 代码路径确定（需跨 await 网络时序）。**高** |
| B-09 | 中 | `app.js:2927-2954`；`engine-events.js:149-152`；`preview_context.js:96-106,137-215` | A 的 preview promise 在切 B 后解决，设置全局 `_previewCtx(A)` 并 push 无 doc id 的数据；push 无条件覆盖 B rows/speaker/maxLen，bridge done 缓存也被旧 A 覆写 | 源码确定。**中** |
| B-10 | 中 | `app.js:310-322`；`page-meta.js:14-16,79-85`；ADR-0014 §3 | E333 用文档 URL 字符串做第二身份门而非 document generation；快速 A→B→A 时第一次 A 的迟到 pageMeta/rowMeta 因 URL 又等于 A 而通过，覆盖新 A 会话进度/计数；空 URL 两代同值也通过 | 源码确定；需 A→B→A deferred reply。**中** |
| B-11 | 中 | `segment-list.js:204-211,476-482`；`segment-select.js:538-543` | E333 `scrollTop=0` 产生的异步 scroll 事件在 reset 把 programmaticUntil 清 0 之后到达，`Date.now()>0` 会把 `segListUserScrollAt=now`；随后 restore 后 120/320ms 的 `ensureSegmentVisible` 因 500ms 用户滚动保护失效。旧高度/测量使 restored row 偏移时可留在屏外 | DOM 时序确定；dev 当前样本没触发（高度稳定）。**中-高** |
| B-12 | 中 | `segment-list.js:257-268,331-355,476-482`；`ui-config.js:51-55` | `segRowHeights` 仅按 rowNo，跨文档不重用，只随字体估算变化清；A 的1010行行高用于 B 深段 layout/跳转，首屏 offset/window 错位并多一次修正；map 随所测行号并集增长 | 源码确定。**中** |
| B-13 | 中 | `engine-sync.js:648-667`；`page-meta.js:79-102`；`app.js:310-316` | E333 没在 snapshot 装上时同步清 nativeProgress，而等异步 `refreshPageMeta`；第一次成功前 `lastMetaDocument==''`/previousFile空或 pageMeta 慢/失败，`documentChanged=false`，旧 footer 可保留，refresh 又被 8s throttle；metadata calls持续失败则可能 indefinite | 代码路径确定；我们验证的路径依赖成功 pageMeta。**中** |
| B-14 | 高（界面） | `inline-assist.js:180-182,361-373,415-427,487-562`；`inline-assist-v3-core.js:445-464`；`styles.css:552-577` | 完整 ghost 和 compact ghost 都判定与 `.b-target-editor` 矩形重叠时 root.hidden=true 但函数 return true；evaluate 仍设 active。Tab 不检查 hidden/isVisible 就 preventDefault 并插入用户没看见的整句/suffix；`isVisible()` 却是 false。常见空目标/行首可能触发，需真 Electron 几何确认 | 代码确定；几何频率待实测。**高** |
| B-15 | 中-高 | `inline-assist.js:494-513,573-583`；`inline-assist-v3.js:184-201` | Tab 触发的异步 `verifyCandidate` await 期间用户编辑前缀/命中变化/锁定/IME，仅重比 seg 身份、selection 和同节点同 offset，未重读文本/epoch/composing；旧候选可插入已不匹配的 suffix；另一个新 active ghost 也可能未被 hide | 逻辑确定；需延迟 verifyRow。**中-高** |
| B-16 | 中 | `inline-assist-v3.js:104-119,184-201`；`inline-assist.js:377-382`；`engine-events.js:14`；`write-back.js:250-251` | `refreshRow` 只在 renderEditor 的当前行调用且 `if(!old) return false`，原本空译段成功写入后仍无 entry；确认成功后只前进下一行，刚确认行不刷新；远端 `row-content-updated` 不通知 V3；后续候选读到旧译文/空索引，Tab verify 失败会整个 invalidate+重扫 | 源码与内存复现。**高** |
| B-17 | 中 | `inline-assist-v3.js:186-201`；`inline-assist.js:514-525` | verify 只比归一化可见 src/tgt 文本（tag/newline 被剔除），不比 tokens/tag identity/位置；src or tgt 只改 tag 删除/移动时验证通过，Tab 插入旧缓存 mapped tokens | 源码确定。**高（代码）/中（命中率）** |
| B-18 | 中 | `filter-run.js:168-225,291-318`；`segment-list.js:247-248` | 过滤命中时 `mergeFilterCorpusRowsForHits` 把 corpus row 对象本身赋给 segments；用户编辑未保存行就是修改 cache row；切换条件/TTL 内重新过滤用的不再是 memoQ 保存内容，可能筛错/泄漏草稿，且 markFilterHitStatuses 也改缓存 | 源码确定；可 pure in-memory 复现。**高** |
| B-19 | 中 | `confirm-coordinator.js:60-64,86-95,113-126`；`engine-sync.js:478-515` | watchdog 仅按 key 查段并保存但从不读取 localSeq；没有 document generation 清空。切到同 rowId 新文档后旧 watchdog 可对新文档行弹“确认后文本变更/未收敛”；自动前进后非当前行 `liveText=String(seg.tgt)=expectedText`，真实服务器文本差异检测不到 | 源码确定。**中** |
| B-20 | 中 | `inline-assist-v3-core.js:241-260,280-330`；`inline-assist.js:397-429` | `pickCandidate` 对每个 entry 做 editDistance 模糊比较，完全同步跑在 input；合成基准 500条≈8ms、2000≈28-36ms、5000≈82-84ms（Node v26，并非 Electron 实测）；大文档每次按键可能 >50ms，不满足“毫秒级不阻塞 input” | 合成基准测量。**高（算法）/真机待测** |
| B-21 | 中-低 | `status-sync.js:142-159,167-171,233-237` | row-status 事件刷新在途时新 rowIds 到：schedule 先清 pending 再调用 refresh 返回 false，新的 ids 丢失且不重排；之后只靠 250ms/8–18s 轮询，左栏状态延迟/漏实时刷新 | 源码确定。**中** |

低置信线索（需实测再升级）：NBSP 使带尾空格的拉丁前缀续写失效；V3 扫描遇短页即 break 可能在桥接丢行时静默截断索引；inline-assist 新行 token 未受 sourceLines 上限约束；tag 注册表 >20k 驱逐后旧 DOM pills 丢弃；undo 15s TTL 过期后仍然 dirty 的删除不可撤销。均未纳入上表主风险。

## 2. 不符合设计预期

- **D-01 异步结果未统一走 document generation（ADR-0014 §3）**：`write-back` 的保存/确认/自动前进、确认 watchdog、通用 row-action-result、preview push、E333 的 URL identity 检查各自为政。尤其 `write-back` await 后仅看当前 `getSegments()[state.current].no===confirmedNo`，没有 generation/rowId 校验：确认期间切到新文档且新文档当前同段号，旧成功会推动新文档自动前进/显示旧 toast。
- **D-02 乐观确认与“不假确认”冲突（MUST_DO P0-02/P0-04、ADR-0009 accepted 的 optimistic rollback）**：`row_ops.newRowAction` 在真正 POST 结果前同步 `{ok:true,pending:true}`；`write-back` 把它当 accepted，删草稿、置 confirmed、弹“已确认当前段”并提前 selectSegment 下一段。之后失败只是在 `engine-events` toast“确认未生效”，不回到原行、不保留可恢复草稿、状态还可能停 confirmed 到 pin 过期。需要产品/ADR 明确乐观推进失败回滚，或回到服务器确认真实结果后再提交。
- **D-03 `_rejecting` 提交态不跨对象替换（ADR-0019 Q12 A）**：ADR 要求“保存并拒绝中…”阻止同 row 重复提交，但状态仅挂 seg 对象；`applySnapshot`/窗口替换后新对象没有该字段，能再次提交，违背“提交态不重复提交/不丢事务”。应 owner 内以 rowId 建 pending map 并随代次清理，不要塞回模型对象。
- **D-04 V3 freshness 承诺未闭环（ADR-0018 §1.3）**：ADR 说“自己成功写回的一行更新索引；row-content-updated 到达时更新/作废对应行”。实现仅当前 renderEditor 的 `afterEditorRender` 调 `refreshRow`，且只能刷新已存在 entry 的行；成功 confirm 不重渲旧行；远端 row update 不通知 V3。这是功能承诺缺失，不只是性能。
- **D-05 文档身份/代次有两套**：ADR-0014 明确“不得再建第二套 identity/代次开关”；E333 又基于 `currentDocumentUrl` 字符串而非 engine-sync 的单调整数 generation（A→B→A 绕回同 URL 时失效）。`docChanged` 用原始 `!==`，但 task switch/readiness 用规范化 path；仅斜杠/query 差异可触发同一文档被当新文档，重复 reset/scroll/remember。应统一 generation+canonical path。
- **D-06 E333 新 reset 只清了一部分文档态**：清 scrollTop/segWindowState/scroll timestamps，却没有同步清 `nativeProgress/nativeCounts`（只异步 fire-and-forget `refreshPageMeta`）、`segRowHeights`、旧 `segList` scroll 事件造成的 userScroll stamp；直接导致 B-11/B-12/B-13。后续修 E333 时一并定义“换文档状态清单”。
- **D-07 Ghost 可见性/接受条件**：ADR-0018 §4.6 要求“Tab/Esc 只在 ghost 可见时消费”；当前 hidden ghost 仍 active/Tab 插入（B-14），`invalidate()`（每次 renderHits，包括20s自动刷新）也直接 hide+清 cache，和“未变动时保留候选”的体验预期冲突。
- **D-08 soft-newline/句级续写契约**：ADR-0018 §2.1/§4.1 声称换行软空白可对齐、支持句子续写；`inline-assist.js:234-235` 一律丢弃 `hasNewlines` 的 continuation，且 typed prefix/`sentenceTail` 只看当前 `.b-target-line`，多行 target 输入一两个字符就无候选。是规则/实现不一致，需 ADR 明确是“仅整句复用”还是真正多行续写。
- **D-09 app.js 仅组合根与预算纪律压力**：E333 后 `app.js=4498/4500` 仅余2行，但 `refreshNativeProgress` 仍含 in-flight 队列/跨文档 stale 拒绝/重试状态和逻辑，违反把业务状态迁 owner 的方向；再改 app 无余量。`docs/MODULE_GOVERNANCE.md:5,99,173` 还同时写 app 4448/7852/上限4500/7996，`CONTEXT_STATE.md:21` 仍写4487（实际4498）；`docs/MUST_DO.md:89,106,137` 仍把虚拟列表标未做、Electron contracts 仍写11个（实际12）。这些不是拼写，会误导后续评审。
- **D-10 测试/模型契约盲区**：`tests/test_page_meta_progress.js` 把真正的 `refreshNativeProgress` 换成 stub，只测了 page-meta 的 force flag，没测 app 内 in-flight 队列/迟到 rowMeta拒绝（B-10/B-13 都无实际守卫）；bridge 关键契约主要为 synthetic fixtures，未针对版本化真实响应样板。全量绿不能证明跨文档/跨版本行为。
- **D-11 V3 旧快照不是“切代次立即丢”**：ADR-0018/UNRELEASED E329/E333 文案说切文档立即释放旧 snapshot，实际 `inlineAssist.invalidate()`只清 v2 cache/hide，不调用 `v3Layer.invalidate()`；旧 snapshot 在下次 prepare/candidate 前仍驻留（正确性由 generation 检查挡住，但内存承诺不完全成立）。渲染命中面板也每次 invalidate 整个 assist，范围过宽。

## 3. 可能增加 memoQ 新版本适配成本

| ID | 严重度 | 位置 | 现在的假设 / 升级会怎样坏 | 建议 |
|---|---|---|---|---|
| A-01 | 高 | `bridge/editor_detect.js:40-55`；`capabilities.js:12-36,85-126` | 仅 URL pathname 含 `/memoqweb/editor/` 就认新版 editor；版本只从 script `Version-x.y-` 文件名猜，找不到为空。capabilities 只判路径/对象 truthy 不校验 schema：confirm/reject/findReplace/rows 等即使版本不明或端点变化仍乐观 true；测试还断言空版本 ok=true。路径改则全部消失，端点在同路径变则半坏写回 | 明确 adapter/schema handshake（响应 envelope/字段校验）；版本空或字段不识别时 fail-closed 写隔离并提示；capability 按 probe 结果而不是常量 |
| A-02 | 高 | `bridge/rows_api.js:14-21,82-91,430-438`；`rows_store.js:83-100`；`filter_api.js:87-94`；`row_ops.js:29-34` | 把 rowId 当稠密零基整数，`rowNo=id+1`，分页请求直接拼 start..end-1；`Number(raw.id)` 会丢非数字/前导零/GUID；排序/分裂/合并/过滤若返回稀疏/非零基/不透明 ID，分页、缓存 rowNo、过滤映射全错 | rowId 全链路当 opaque string，rowNo 只做显示；用服务端 total/cursor/order；响应校验覆盖请求 IDs，未经证明不推算 ID |
| A-03 | 高 | `bridge/segment_view.js:4-29,43-55,75-79`；`bridge.js:601-610`；`row_status.js:18-47`；`new_rows_dom.js:53-56`；`page_rules.json:19-28` | 编辑/取 token 依赖 React 私有 `__reactFiber$*`/hook链表/props，ProseMirror DOM；`.translation-row`/status-cell/`div.ProseMirror` 多处硬编码。页 rules 仅覆盖部分 selector，声称“中心化”名不副实。React 升级/包装层变更或 ProseMirror 版本迁移会破坏读写/token验证，但 HTTP-only 特性仍启用形成混用 | 把 editor/token 访问抽独立 adapter，单一 selector/schema 层；启动 probe，editor adapter 不匹配则禁写并明确诊断；逐步用服务端文档 API 代替 DOM/fiber |
| A-04 | 中-高 | `bridge/row_status.js:3-16`；`bridge/row_ops.js:88-119`；`electron/workspace/full-filter.js:27-35` | 状态词表重复且 fail-open：未知 server status→`edited/untranslated`；确认轮询 allowlist 只含 `reviewer1Confirmed/reviewer2Confirmed` 等，不含 filter/测试中用的 `r1Confirmed/r2Confirmed`；同名过滤器用另一套枚举。改名/扩展 reviewer 阶段会误分类或确认轮询到30次超时 | 单一 canonical enum/映射表，未知保留 `unknown` 不降级；确认成功检测与服务端 job state 对齐；合同测试覆盖 filter 和 row API 词表 |
| A-05 | 中-高 | `bridge/terms_api.js:352-410,485-493,521-544`；`bridge.js:463-488` | 术语新 REST GET 不检查 HTTP 状态直接 `r.json()`，写只检查 HTTP ok 就报成功；旧 QTermService 才检查 `Success/Value.Result`。新接口若 200+`{Success:false}`/业务 Result失败会假成功；错误 body 当有效结构；quick-add 还记 raw body up to800字符可能含术语正文 | 统一响应校验：HTTP状态→JSON→业务Success/Result；按协议封装；诊断只留状态/错误码/关联ID，去掉原始 body 日志 |
| A-06 | 中 | `bridge/filter_api.js:17-22,80-94`；`filter_workflow.js:31-44`；`electron/workspace/full-filter.js:120-145` | 原生 `rangesByRowIds` 被当完整命中索引；空数组也视成功，缺 key/稀疏/仅有文本 ranges 会静默少结果且不 fallback（文档自己说覆盖待真机）。升级改变范围语义/键类型直接筛错 | 建立完整性信号（server count/contract/哨兵）或保守 fallback；支持 opaque keys；记录缺失比例 |
| A-07 | 中 | `bridge/preview_context.js:3-9,33-67,107-116,157-167` | 依赖 preview HTML 的 `td.left/right/cellheader`/span 属性，字段按日中英关键词分类，locale变化把小写/新标签漏成other；translation base 靠字符串 replace `/api/editor/`→`/api/translation/` 而非 namespace helper；rowNo=id+1；无失效时间缓存 done | 优先结构化 preview/meta；无语言依赖的数据属性分类；统一namespace helper；ID opaque；cache按文档版本/TTL失效 |
| A-08 | 中 | `electron/main.js:1057-1102`；`bridge-inject.js:31-46`；`registry.js:34-40`；`bridge.js:13-15,613-615` | 注入 best-effort：`executeJavaScript` resolve 即标 `__serapiInjected=true`，但 bundle 内部 module 错误被 catch/返回null，可能未ready；只在导航或硬异常时重置/重试，启动失败后同一页面无退避重试/明确 unsupported 原因，用户只见功能缺失/超时 | ready握手携带 bridge build/schema detected/失败模块；注入标记只在 ack 后置；启动失败有界重试+明确降级/禁写；用户可见版本/诊断摘要 |
| A-09 | 中 | `tests/fixtures/api/*.json`；`tests/test_new_editor_rows_api.js`；`tests/test_bridge_contract.js` | 关键 bridge 合同由 synthetic DOM/fetch 驱动，CI绿只能证明 adapter 对照当前 mocks；缺每种 memoQ 版本脱敏真实响应/HTML 结构 fixture，也缺升级回归矩阵；因此 A-01～A-07 都难提前发现 | 每个支持版本保存最少脱敏 contract fixtures（fields/结构无正文），CI按版本跑；上线前 capability smoke；记录 unknown endpoint/status 指标到本地日志（无正文） |

## 建议修复顺序

1. **先堵 P0 串写/丢译文**：B-01 local-edit-state 跨文档不恢复；B-02 draftKey 加文档身份；B-03 save/confirm 增加 single-flight + 请求时文本/seq/代次复核，迟到响应不提交；B-04 generic ack 校验 rowId+代次且不无条件 clearDraft。
2. **修文档切换竞态**：B-07 filter旧run seq校验；B-08 virtual block在最终snapshot后校验/重新拉取并禁止旧merge；B-09 preview push带doc/代次；把E333 URL identity换成generation (B-10/D-05)；清segRowHeights/同步清progress/避免scroll event误记用户滚动(B-11~13)。
3. **补 inline assist契约**：hidden ghost不得active/Tab消费；verify后重读完整上下文；V3成功写/远端更新刷新/补新行；soft-newline按ADR决定并实现或降级文档承诺；优化pickCandidate缓存/倒排，避免5000行每键80ms。
4. **再处理结构设计/版本成本**：write-back生成代次统一闸门和乐观确认回滚策略；把进度/写回状态迁owner，app.js腾出预算；更新过时治理数字；逐项建设 memoQ adapter schema handshake、opaque rowId、status/envelope统一验证和版本化 contract fixtures。
