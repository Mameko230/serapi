# 未发版变更

> 基线：`v2.3.6`
> 最后更新：2026-12-16
> 维护规则：**每个合入 `main` 的功能或修复，作者在同一个 PR 里加一条**。`CHANGELOG.md` 和 `docs/RELEASE_$ver.md` 只在发版时由 release manager 从本文件整理，不在这里写发布历史。

## 待发版摘要

（无）

## 条目

| 状态 | 类型 | 标题 | PR / commit | 作者 | 真机/冒烟 |
|---|---|---|---|---|---|
| 已合入 | fix | 干净文本行投影（ADR-0013）：E294 换行 Tag/全文基线与 listRows 摘要覆盖 | #189 | agent | E294 detail 到达只读通过，待构建验收 |
| 已合入 | fix | 草稿误报根因修复（detail 干净文本基线）+ TM/TB 快速切段冷查询优化 | #182 | agent | E294/E295 待真机 |
| 已合入 | chore | 守卫账本同步：失效断言校正、行数预算统一、owner 账本补登 | #181 | agent | 离线守卫全过；无运行时语义变化，无真机项 |
| 已合入 | fix | 当前行高亮不跟随 + 多行段删字跳视口根因（接线漏传 `$$`）+ 同族接线修复 + 模块接线守卫 | #183 | agent | E296 dev CDP 复测通过，待真机 |
| 已合入 | fix | 段内吞字结构性修复：渲染前收编不变式（DOM→model reconcile 守卫 + input 永不早退） | #184 | agent | E297 dev CDP 修复前 FAIL / 修复后 PASS |
| 已合入 | feature | 草稿改崩溃日志语义：取消自动恢复，三态恢复对话框（恢复/丢弃/稍后 + 逐行比对） | #185 | agent | E298 dev CDP 端到端 PASS，待真机 |
| 已合入 | fix | E297 渲染前收编守卫回归：跨段串文修复 + Enter/程序化编辑回滚修复 | #190 | agent | E299 dev CDP 修复前 FAIL / 修复后 PASS，待真机 |
| 已合入 | fix | Tag pill 长文本显示限长：长显 32 / 短显 8（闭合 Tag 完整身份、title 全文） | #191 | agent | E300 离线守卫通过，待真机/构建目检 |
| 已合入 | fix | E301 折行行内原生 + 跨行 DOM hit-test 落点 + 纯 Tag 行 atStart/x 定位（Q2/Q5/Q6） | #192 | agent | E301 离线守卫 + dev 只读复测通过，待真机构建 |
| 已合入 | fix | E301 复测修正：focusTargetLine 纯 Tag 行 atStart 方向 + dev 只读复测记录 | #193 | agent | E301 只读复测通过，待真机构建 |
| 已合入 | fix | E301 复测修正：空行向上移动保持视觉 x（0x0 range 回退）+ 只读复测记录 | #194 | agent | E301 空行上下向只读复测通过，待真机构建 |
| 已合入 | fix | E301 复测修正：折行内视觉行显式落点（跳过行末 Tag 视觉行）+ 只读复测记录 | #195 | agent | E301 折行上下向只读复测通过，待最终构建 |
| 已合入 | fix | E301 复测修正：软换行视觉行亲和提示（点击行首/Home 后上下键不横向跳） | #196 | agent | dev 只读复测通过，待最终构建 |
| 待合入 | feature | E302 按文档记住上次所在段 + 自动聚焦首行 + 开关联动清空 | #197 | agent | dev 自测通过，待真机 |
| — | — | （2.3.6 条目已折入 CHANGELOG.md 与 docs/RELEASE_2.3.6.md，含 #167–#179 / app.js 模块化拆分 + E293） | — | — | — |

## 详细记录

<!-- 发版时将此处内容整理到 CHANGELOG.md 与 docs/RELEASE_$ver.md，并清空待发版条目。-->

### 待合入：E302 按文档记住上次所在段（B 类，Q1–Q17）

- 背景：用户确认按文档记忆上次所在段；只记段、不记段内行/光标；每次载入工作区恢复；实际恢复时自动聚焦译文编辑区首行行首；无保存行/回落不抢焦点；工作区记录优先于 memoQ 当前行。
- 已确认边界：可见=存在且通过当前筛选，虚拟未加载先加载；保存段身份用 `no+key`，行身份不符回落并清理；筛选隐藏回落首可见但不覆盖旧值；越界清理；锁定只选/滚动/展示、不自动聚焦；草稿直接弹既有三态对话框；行记忆从属“记住上次文档”开关，关闭即停用并清空。
- 实现：`segment-select` 新增本机 `serapi:lastSegmentByDocument`（文档→`{no,key}`），在选段/自动前进/跳转时记录；`restoreRememberedRow` 在启动与文档切换加载后恢复，虚拟块先加载再校验；`boot-glue`/`engine-sync` 在首段 detail 前调用恢复；`selectSegment` 的 `restore` 分支设置首行文档焦点标记，`restore-fallback` 不记录/不聚焦。`focusTargetLine`/`installTargetCaret` 先聚焦 `.b-target-editor` 内容可编辑根，`source=restore` 复用 auto-advance 的 focusout 恢复。开关关闭或表单取消勾选时经 home-view 清空行记忆映射；首页标签补充“及所在段”。
- 方案：A（未采用）只记 last-document URL 与页内 current，跨文档/重启丢失；B（采用）本机按文档映射 + 行身份 + 选择事件记录，无新模块/无网络。文档加载路径两处接线，不引入循环状态所有权。
- 守卫：`tests/test_segment_memory.js`（记录、按文档隔离、恢复、锁定、筛选回落、身份/越界清理、开关禁用、虚拟块、焦点根与加载接线源码守卫）；`tests/test_home_view.js`、`tests/test_target_caret.js` 保持通过。
- 数据流向：新增本机 localStorage key `serapi:lastSegmentByDocument`，保存文档 URL、段号与行身份；不发送网络、不写日志/Release；关闭“记住上次打开的文档及所在段”立即清除；读取不输出正文。
- 边界：不自动 activate Engine 行；未挂载行的 `readSegment` 沿用既有 row-not-mounted/detail 占位语义；不改变写回/确认/IPC/状态权威。
- dev 自测：无记忆冷启动不聚焦；选段写入本机记忆；重载恢复段、首行行首聚焦；同段重绘后焦点恢复；空工作区经文档刷新路径恢复；取消开关后 last-document/行记忆清除且关闭期间不再写入；detail 占位走既有语义；dirty 计数不变。
- 待真机：冷启动/切文档/工作区重载、筛选回落与保留、失效/越界清理、锁定不聚焦、未决草稿三态、开关关闭立即清除、首行聚焦及重绘后焦点保持。

### 待合入：Tag pill 长文本显示限长（B 类，E300）

- 决策背景：用户确认 Q1；长 URL Tag 会把译文 pill 撑长。采用显示层限长：非闭合 Tag 正文长显最多 32 / 短显最多 8 个 Unicode 字符，超出保留前 `max-1` 个加 `…`；完整标签保留在 `title`/`data-label`。闭合 Tag 依 `UI_TAG_SPEC` 保留完整可见身份；hidden 规则保持既有缩写；token、复制、写回、`data-tag-id`/`nativeRef` 均不变。
- 实现：`workspace-tag` 的 `tagDisplayLabel` 新增可选 `{full:true}` 全量标签通道（默认返回可见限长），`renderTagPill` 与 `tag-projection.refresh` 用限长标签做正文、完整标签做 title/data-label；app.js 仅透传 shell 参数。`tagValueOf` 既有 48 字符合约不变（供规则标签建议使用）。
- 候选方案：A（采用）在既有 `tagDisplayLabel` 上增加可选全文参数，正文/提示复用同一标签投影，改动集中在 owner module；B 新增独立 full/visible 双函数与额外 deps，公开面更大。
- 守卫：`tests/test_tag_label_limit.js`（长/短模式 Unicode 截断、完整标题、闭合 Tag 完整身份、`tagValueOf` 契约、投影刷新、app shell 透传）；待真机/构建目检源/译编辑器长 URL Tag、标签规则投影刷新与 hover 全文。
- 最小验证：`node tests/test_tag_label_limit.js` PASS；后续跑全量门禁。

### 待合入：E301 折行行内原生 + 跨行 DOM hit-test 落点 + 纯 Tag 行 atStart/x 定位（B 类，Q2/Q5/Q6）

- 决策背景：用户确认 Q2/Q5，Q6 锁定只改上下键与程序化落点，Home/End/Enter/Backspace/source 只读栏/跨段切换语义不动；Q3（问题 3）在 E299 后不再复现，已关闭。
- 现象：从空行向下进入只有 Tag 的行时，光标默认落在 Tag 后；含 Tag 行的上下键与程序化聚焦使用文本 offset（`Range.toString()` 计入 pill 文本，`placeCaretInTarget` 又按无 pill 文本节点配对），可能落到行首/行尾并与视觉 x 不一致。
- 原生验证与回落：Q5 允许原生落点异常时退回自定义 + DOM hit-test。合成 Electron 45.5.0（Chromium 156）实测：空行 ArrowDown 会跳过仅含 `contenteditable=false` pill 的行，直接落到下一文本行；给纯 Tag 行加尾部 `<br>` 后原生落在 pill 后，加前导锚点才落在 pill 前。为避免注入 caret 锚点影响 Home/End/Enter/Backspace，采用 Q5 预设回落：折行内视觉行保持原生，跨目标行/段边界显式落点。
- 修复：`workspace-panels` 的 target 编辑区在折行内视觉行 return 交给 Chromium 原生；跨目标行用 `focusTargetLineAtX`，段边界再做 visible segment 切换。`target-caret` 新增 `placeCaretAtPoint`：x/y 定位用 `caretRangeFromPoint`，命中 pill 文本时按视口 x 归一到 pill 前/后；移除 `caretOffsetAtViewportPoint`/offsetAtPoint 路径；`placeCaretInTarget` 在无文本节点的纯 Tag 行按 offset 0 落行首、其他落行尾。`focusTargetLine` 纯 Tag 行 atStart 不再强制行尾。`app.js` 仅改这一处落点与移除旧 wrapper（+1 行含注释）。
- 候选方案：A（Q5 首选）段内交还原生 + 段边界接管；被合成 Chromium 纯 Tag 行跳过实证否定。B（Q5 预设回落，最终采用）折行行内原生 + 跨行/段边界显式 DOM hit-test 落点，避免 DOM 锚点写入与额外键语义变化。
- 守卫：`tests/test_target_caret.js`（pill 前/后归一化、纯 Tag 行 start/end）、`tests/test_e301_arrow_caret.py`（折行 visual-line 原生、跨行 hit-test 落点、旧 offset helper 移除、atStart、原生-only 捷径退役）；`electron/tests/workspace-contract.js` 更新为新机制。
- P0：不涉及写回/确认/IPC/存储语义；`caretTextOffset` 与 Backspace/Enter/Home/End 保持原语义。
- 待真机：在最终构建验证空行→纯 Tag 行（行首/行尾按 x）、空行向上进入文本/纯 Tag 行、多行含 pill 折行上下键、跨段边界 x 保持、当前行高亮、程序化聚焦与当前行滚动；Home/End/Enter/Backspace 回归不变。
- 后续修正：复测发现折行内单 pill 视觉行同样会被 Chromium 原生跳过，折行内视觉行已改为显式落点，见本文件下一节 E301 复测修正。

### 待合入：E301 复测修正——focusTargetLine 纯 Tag 行 atStart 方向（B 类）

- 背景：用户重启 dev 后要求先做 E294/E301 只读验证。重载 #192 后，E301 只读路径用结构化空行→纯 Tag 行验证，发现 `focusTargetLine` 无文本节点分支把方向写反（`collapse(!atStart)`）：atStart 实际落行尾、atEnd 落行首；离线测试只守了源码字符串，未发现该布尔反向。
- 修复：`app.js` 的 `focusTargetLine` 改为 `range.collapse(atStart)`；`tests/test_e301_arrow_caret.py` 源码守卫同步；dev 重载后只读复测通过。
- dev 只读复测（仅结构与布尔/选区位置）：空行 ArrowDown 进入纯 Tag 行，选区落该行 offset 0（pill 前），currentLine 跟随；`focusTargetLine(true)` 落 pill 前、`(false)` 落 pill 后；切走/切回干净段 `dirty/userEdited=false`、无草稿弹窗、drafts 数不变；已恢复原段。
- E294 只读验证（同轮）：采样 tag 段的 detail 未到达，detail 分支未覆盖；后续安装版只读复测已确认 detail 到达（detailLoaded=true）、切走再切回 dirty/userEdited=false、无草稿弹窗、草稿数不变，见 SMOKE.md E294/E301。
- 守卫：`tests/test_e301_arrow_caret.py`、`tests/test_target_caret.js`、`electron/tests/workspace-contract.js`；dev 只读复测通过（上）。

### 待合入：E301 复测修正——空行向上移动保持视觉 x（A 类）

- 背景：E301 复测（2026-12-16）发现从空行 ArrowUp 到上一文本行或单 Tag 行时落行末。
- 根因：空行/元素级选区的 range rect 为 0x0，`caretViewportX` 返回 null；`focusTargetLineAtX` 在 `atLastLine=true` 时回退 `focusTargetLine(..., false)` → 行尾。
- 修复：`target-caret.js` 新增 `lineFallbackViewportX`：0x0 range 时用目标行内容左界（element offset>0 时用前子节点右界）作为视觉 x，保留既有 hit-test 路径；`app.js` 不变。
- 验证：`tests/test_target_caret.js` 新增空行与 pill 后 element-level fallback 断言（旧代码 FAIL / 修复后 PASS）；dev 只读复测：空行 ArrowUp 到短文本行选区 offset 0、单 Tag 行 pill 前，折行文本按视觉 x 落最后视觉行，向下进入纯 Tag 行仍 pill 前；无写回、无 dirty/draft。
- 守卫：`tests/test_target_caret.js`、`tests/test_e301_arrow_caret.py`；待最终构建验收。

### 待合入：E301 复测修正——折行内视觉行显式落点（B 类）

- 背景：E301 复测（2026-12-16）发现，多行含 Tag 折行文本段内，光标在文本视觉行按 ArrowDown 进入行末单 Tag 视觉行时，视图跳到段末；向上移动正常。
- 根因：E301 初版把折行内视觉行仍交还 Chromium 原生。Chromium 跳过仅含非编辑 pill 的视觉行，并落到后文可编辑行；浏览器 caret reveal 将 `codePane` 滚到段末。Q5 的“原生异常时回落”此前只覆盖目标行边界，没有覆盖折行内视觉行。
- 修复：`target-caret.js` 抽出 `targetVisualLineLayout`，新增 `moveVisualLine`（按行高分组定位相邻视觉行 y，经 `caretRangeFromPoint` + pill 边界归一化落点）；`workspace-panels` 的 target 编辑区分支在跨行前先调用 `moveTargetVisualLine`，仅首/末视觉行继续跨目标行/段边界。Home/End、Enter/Backspace、source 只读区、写回/确认/IPC/存储不变。
- 验证：`tests/test_target_caret.js` 新增相邻视觉行 hit-test 断言（旧代码缺少 `moveVisualLine` → FAIL / 修复后 PASS）；`tests/test_e301_arrow_caret.py` 改为拒绝折行内原生捷径；dev 只读复测：修复前连续 ArrowDown 从文本视觉行跳到后文行且 `codePane` 滚到 max，修复后经行末 Tag 视觉行再到下一目标行，滚动稳定；向上逐视觉行正常；无 dirty。
- 守卫：`tests/test_target_caret.js`、`tests/test_e301_arrow_caret.py`；待最终构建验收。

### 待合入：E301 复测修正——软换行视觉行亲和提示（B 类）

- 背景：E301 复测（2026-12-16）发现，折行内显式落点后再按 ArrowDown，光标先在同一视觉行内向右跳到行尾，再进入下一视觉行；从行首软换行点点击或按 Home 后同样。
- 根因：软换行边界同一 DOM offset 同时是上一视觉行行尾和下一视觉行行首；`Range.getBoundingClientRect()` 返回上一行行尾（x 靠右）。`moveVisualLine` 落点后用该 rect 判定当前行和 x，若实际当前视觉行是下一行，则下一次上下键被当成“到下一视觉行”，在同一行内向右跳。
- 修复：`target-caret.js` 新增 `visualCaretHint`；成功落点后记住目标视觉行与 x（`moveVisualLine`、`focusTargetLineAtX`），下一次上下键优先使用；pointerdown/非上下键/input/beforeinput/resize 清理。鼠标点击行首用点击 y 记录视觉行，Home 后用落点下一字符 rect 记录行；上下键落点后提示跨行/跨段仍保留显式 hit-test。Home/End、Enter/Backspace、source 只读区、写回/确认/IPC/存储不变。
- 验证：`tests/test_target_caret.js` 新增软换行亲和断言（落点后 geometry 回退到上一行时，下一次移动仍按记住的视觉行/ x，旧代码满足不了该序列）；`tests/test_e301_arrow_caret.py` 增加亲和/点击/Home 提示源码守卫；dev 只读复测：修复前从折行文本软换行行首按 ArrowDown 同视觉行内右跳，修复后逐视觉行前进；行首点击后按 ArrowDown、Home 后按 ArrowDown 均进入下一视觉行，无横向跳；无 dirty。
- 守卫：`tests/test_target_caret.js`、`tests/test_e301_arrow_caret.py`；待最终构建验收。

### 待合入：E297 渲染前收编守卫回归——跨段串文与程序化编辑回滚（B 类，E299）

- 背景：用户 dev 实测“确认上一段后，上一段译文出现在下一段；下一段 Enter 建不了新行；上一段只有一行且无换行时更明显”。真机 CDP 复现（2500 段测试文档）确认：段 6 单行 Enter 后 model/dom 仍 1 行而状态栏称已插入第 2 行；段 3 单行按 ArrowDown 到段 4 后，段 4 的 model/DOM 等于段 3 译文且被置脏。
- 根因：E297 的 renderEditor 渲染前收编守卫只判断“当前段 + 编辑器有焦点/选区监护”，① 未校验编辑 DOM 的 `#editorKey` 是否属于当前渲染段；② 未区分“DOM 单方面领先于 model”与“程序化 model 更新后旧 DOM 落后”。段间自动前进/上下键时旧段 DOM 被 reconcile 进下一段；Enter 等先改 model 再渲染的路径被旧 DOM 反向覆盖。
- 修复：同段 DOM（`#editorKey === seg.key`）且 model 自上次渲染未变时才允许 DOM→model 收编；渲染后以模块内 `WeakMap` 记录每段 model 文本基线。程序化编辑、远端/detail 更新等 model 权威路径不再被旧 DOM 回滚；同段 DOM-only 输入（IME preedit/遗漏 input）仍收编；渲染期间合成仍推迟。不改变写回/确认/IPC/存储语义。
- 守卫：`tests/test_editor_render_guard.js`（旧代码 FAIL：model-authoritative render 调用 reconcile；修复后 PASS；段间 stale DOM 不收编）；E290/E297 既有收编路径测试保持。最小验证前/后对比：离线守卫修复前 FAIL、修复后 PASS；dev CDP 修复前 Enter 不建行/段间串文，修复后段 6 Enter 2 行、段 4 保持自身译文且 dirty=false；测试段已 reload 恢复，无写回。
- 账本：BUGS.md / FEATURE_GUARD_INDEX.md / SMOKE.md / P0_GUARD_INDEX.md / module-owners / MODULE_OWNERSHIP / CODEOWNERS；待真机验证（确认后自动前进、上下键跨段、编辑操作族）。

### 待合入：干净文本行投影（ADR-0013，C 类，修复 E294 剩余根因）

- 背景：#182 后 E294 仍复现：含 `mq:ch`/项目换行 Tag 或 >240 字符的段，detail 到达、切走、周期 listRows 补丁仍把 model 与 DOM 文本基线判为不一致。离线只读探针确认 sidecar 只按 `t:newline` 分行、`src`/`tgt` 在 240 字符截断，而同次返回的 runs/lines/DOM 是全文。
- 修复：`workspace-tag` 提供唯一干净文本行投影（`projectSegmentText` / `cleanText` / `tokensToCleanText`）；`applySnapshot`、`mergeVirtualRows`、segment-detail、engine-sync 周期/远端补丁、`local-edit-state`、`persistence-core` 草稿恢复统一消费。模型基线使用全文视觉行投影，sidecar 摘要仅展示/兼容；周期 listRows 补丁改用 raw runs 并重新投影，不再用 plainText 摘要覆盖 `seg.tgt/src`。
- 兼容：草稿 v2 schema 与 localStorage key 不变；`_legacySrcLen` 保留旧源摘要长度，旧草稿 key/srcLen 与 baseTgt 仍可恢复；不新增本地文件/网络目的地。
- 根因修复前失败证据：`tests/test_clean_text_projection.js` 在旧代码缺少投影 API 时失败；`test_filter_runtime` 的周期补丁/applySnapshot 断言在旧路径会被 plainText 摘要覆盖。修复后针对性测试与全量门禁通过（146/146；Electron 12/12；check_arch PASS）。
- 守卫：`tests/test_clean_text_projection.js`、`tests/test_segment_detail.js`、`tests/test_filter_runtime.js`、`tests/test_workspace_lines.py`、`tests/test_local_edit_state.js`、`tests/test_persistence_core.js`、`tests/test_e288_apply_snapshot_local_edits.py`。
- 真机：E294 待真机（含 tag/换行 Tag 段与 >240 字符长段）；未通过前只写“已实现，待真机验证”。
- 账本：BUGS.md / FEATURE_GUARD_INDEX.md / SMOKE.md / P0_GUARD_INDEX.md / module-owners / module-graph。

### 待合入：草稿改崩溃日志语义——三态恢复对话框（B 类，用户 grilling Q1–Q4 批准后实施）

- 决策背景：用户实测 2.3.6 吞字后怀疑草稿机制顶掉编辑版本。grilling 结论（Q1 同段无切段吞字 / Q2 任何情况不允许 / Q3 会话内切走切回须 100% 保留 / Q4 接受「写回不自动恢复+弹窗确认+新旧比对」）：草稿 = 崩溃日志。Ctrl+S 真实写回不变；切段只存本地草稿绝不写回；**取消 detail 到达时的自动恢复**（E280 族吞字根因），进入有草稿的段弹三态对话框：恢复草稿 / 丢弃草稿 / 稍后决定（下次进入重问），双栏逐行比对、差异行高亮；冲突场景（服务器版本已变）同样在对话框内由用户裁决。
- 实现：新模块 `draft-restore.js`（注入式 overlay，复用 confirm 样式族）；`segment-detail` 自动恢复改 `markDraftPending`；`planDraftRestore` 冲突返回完整载荷（决策语义不变，测试只断言 action 字符串仍全过）；应用载荷收归 `applyDraftPayload`（E280 编辑保护门标记 + `statusAuthority.clear`）；Escape 接线 overlay-bindings。
- 验证：dev CDP 端到端（合成 mock）——打字→切走存草稿→重载工作区页模拟重启→再进段→对话框弹出→恢复生效（model/DOM/保护门标记全对）。PASS。
- 守卫：`tests/test_draft_restore_guards.py`（标记断言迁至 applyDraftPayload）、`tests/test_row_switch_orchestrator.js`（dep 桩改名）；module-graph / index.html 登记新模块。
- 账本：BUGS.md / FEATURE_GUARD_INDEX.md / SMOKE.md / UNRELEASED.md。

### 待合入：段内吞字结构性修复——渲染前收编不变式（B 类，P0-03 不丢译文）

- 背景：用户实测「同一段内打字、往下编辑、回头发现上面有一两个字被吞，过程中没有切段」（2.3.6）。根因是两条互补缺口：① `editor-input.handle` 行未解析时直接早退，该次输入的 DOM 文本游离在 model 之外；② 任意 `renderEditor`（Enter 切段用旧 model 拼接、F9/插入、远端状态推送、采用相似句等 20+ 调用点）会销毁整幅编辑 DOM 并按 model 重建——model 缺字即吞字。
- 不变式：**销毁 DOM 前，当前段 model 必须是 DOM 的完整投影**。实施：renderEditor 开头加守卫——仅当编辑器持有焦点/选区监护（用户正在此段编辑）时先 `editorInput.reconcile` 收编；采用相似句/拒绝/复制原文等有意替换走按钮点击，焦点不在编辑器，天然跳过。IME 合成期间推迟渲染（销毁 DOM 会毁掉 preedit），置 `_deferredRender` 由 compositionend 重放（与 E284 `_deferredRemote` 同族同模式）。`handle` 移除 `if (!el) return` 早退（model 从整幅 DOM 重建，与 el 无关；el 只用于视口稳定/高亮根，均容忍空值）。
- 最小验证（dev CDP，合成 mock）：行5 注入游离 DOM 文本（model 不知情）→ 强制 renderEditor。修复前：DOM 与 model 双双丢失（FAIL）；修复后：守卫收编进 model，DOM/model 均保留（PASS）。E296 探针在合并后代码复跑无回归。
- 守卫：现有 electron 契约全过（12/12）+ 全量 145/145；SMOKE.md 登记 E297。
- 账本：BUGS.md / SMOKE.md / UNRELEASED.md。

### #183 当前行高亮/视口稳定根因修复 + 模块接线守卫（A 类）

- E296 根因：#168 拆分第二批给 target-selection 传依赖时误写 `$, $, esc`（`$` 重复、`$$` 漏传；对象字面量重复键合法故无语法报错），`markTargetLine` 每次执行抛 `$$ is not a function`：`state.currentLine` 永不更新 → 点击/方向键高亮不跟随；删除类 input 事件 target 是 contenteditable 根，`editor-input.handle` 回退到失步的 currentLine=行 0，`stabilizeCaretViewport`/`revealCodeRow` 以行 0 为目标把 `scrollTop` 拉到 0 → 多行段中段删字视图跳回段首。修复：补传 `$$`；`handle` 行解析对齐兄弟处理器模式（事件目标 → 选区锚点 → 回退行 → currentLine）。
- 同族接线修复（新守卫实测揪出）：engine-sync `flushRemoteContentRows` 的远端规范化序号在拆分后 ReferenceError（全局 getter/setter 未随迁），flush 整体失败——序号计数器收归模块私有 `remoteNormalizeSeq`；segment-select 删除三处未使用且未传入的死解构。
- 守卫：新增 `electron/tests/module-wiring-contract.js` 并加入 npm test 链——静态校验 app.js 全部 27 个 `Serapi*.create({...})` 调用点：禁重复键、create 体内消费的非可选 deps 必须显式传入（已实证能拦截本笔误原样）。守卫生效性经「回退笔误→测试红→恢复→测试绿」验证。
- 账本：BUGS.md / FEATURE_GUARD_INDEX.md / SMOKE.md 登记 E296。

### #182 草稿误报根因 + TM/TB 冷查询优化（B 类）

- E294：sidecar `_workspace_normalize_segment` 文本投影统一为干净口径（新增 `_tokens_to_clean_lines`，tag 不占文本、runs 保留完整 token），消除 listRows/detail/编辑器三处基线不一致；未编辑切走不再误置草稿、切换文档不再被弹窗拦住。守卫 `tests/test_workspace_lines.py`、`electron/tests/sidecar-contract.js`。
- E295：`loadHitsForSegment` 普通选择不再 `invalidateHits`（只随 force/invalidate），prefetch 暖好的 bridge 60s raw 缓存不再被选择即删，快速切段不再退化为冷服务器查询。守卫 `tests/test_hits_invalidate_policy.py`。
- 测试合并批次 2：删除 workspace-contract 里与 `test_workspace_graph.py` 强顺序校验重复的弱脚本存在断言（hits-manager/full-filter/run-lines 三处）；修正 contract 中两处旧失效条件断言；修正 FEATURE_GUARD_INDEX 悬空引用 `test_save_flow.py` → `test_direct_write.js`。
- 账本：BUGS.md / FEATURE_GUARD_INDEX.md / SMOKE.md 登记 E294/E295；E293 状态流用户复测通过已标注。

### #181 守卫账本同步（B 类）

- 校正 `electron/tests/workspace-contract.js` 失效断言：detail 切片起点终点统一用 `segmentDetail`，此前终点误用 `app` 导致检查对象恒为假空。
- 新增 `tests/architecture_budget.py` 作为行数预算唯一源（bridge 650 / app.js 4500 / workspace-contract 1200）；`test_architecture_limits.py` 与 `test_module_contract.py` 改为 import，app.js 上限由 7996 降至 4500（仍高于当前 4,377 行，只收紧不放宽）。
- `module-graph.json` 如实登记 `engine-sync.js` → `local-edit-state.js` 依赖；`local-edit-state.js` 由 domain 组前移到 core 组 `engine-sync.js` 之前，`index.html` 脚本顺序同步（仅定义顺序，无行为变化）。
- `module-owners.json` / `MODULE_OWNERSHIP.md` 补登 4 个高风险模块：write-back、engine-sync、local-edit-state、segment-select；顺手修正 bridge-read 测试引用 `test_direct_write.py` → `test_direct_write.js`。
- `docs/SMOKE.md` 补登 E284–E293（只登记既有事实并标明待真机项，不改写历史结论）；`CONTEXT_STATE.md` / `MODULE_GOVERNANCE.md` / `ARCHITECTURE.md` 同步当前事实（83 scripts、app.js 4,377 行、19 个 owner 模块）。

### 待规划（持续有效，未排期）

- 默认自带几种换行 Tag，检测项目实际出现的种类，用户选定后项目内默认应用（用户预想，明确推迟到编辑功能稳定之后）。
- tag-projection 刷新路径 `data-label`/`title` 写入未转义的原始标签文本（无注入风险，仅 dataset 取值不一致），下轮随 pill 渲染统一收敛。
