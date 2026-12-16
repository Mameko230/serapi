# BUGS（当前账本）

> 这个文件回答：**当前还有哪些未闭环 bug、最近版本修了什么、对应守卫在哪？**
> 历史条目已归档到 [`docs/archive/bugs/BUGS_2026-12-08.md`](archive/bugs/BUGS_2026-12-08.md)；归档不删除，仍可检索根因和历史守卫。
> 当前保留：未闭环问题 + 2.3.1 相关修复 + 待真机项。

## 当前未闭环 / 待真机

| 现象 | 根因类别 | 守卫 / 状态 |
|---|---|---|
| 重开文档、切回文档或刷新工作区总停在第 1 段，无法接着上次所在段 | 仅记住上次文档 URL，没有按文档的段记忆与恢复规则 | E302（Q1–Q17）：本机 localStorage `serapi:lastSegmentByDocument` 按文档记录 `{no,key}`；选段/自动前进/跳转记录；启动与文档切换加载后恢复；筛选不可见回退首可见且保留旧值，越界或行身份不符清理；虚拟未加载先加载；实际恢复且未锁定才首行行首聚焦，锁定只选不聚焦；草稿沿用既有三态；与“记住上次文档”开关联动，关闭清空。守卫 `tests/test_segment_memory.js`；dev 自测通过；未挂载行沿用既有 `readSegment` row-not-mounted 语义；待真机 |
| 程序化聚焦/恢复后选区进入译文行，但键盘焦点仍在 BODY；同段 detail 重绘后焦点再次丢失 | `focusTargetLine`/`installTargetCaret` 只对不可聚焦的 `.b-target-line` 调用 focus，contenteditable 根未聚焦；`_focusOnRender` 仅按选区成功消费；source restore 未接入 focusout 恢复 | 先聚焦 `.b-target-editor` 根并保留原 `target.focus` 契约；source restore 复用 auto-advance 的 focusout 恢复；无记忆/回落/锁定不抢焦点。守卫 `tests/test_segment_memory.js`；dev 自测：恢复后 activeElement=targetEditor，重渲染后仍回到编辑区；待真机 |
| #65 长文档虚拟行 TM 同文件跳转选中空白占位行 | 虚拟行 block 未加载 | `tests/test_tm_jump_virtual.js`；E249 待真机 |
| 切到有 tag 的段未编辑直接切走显示草稿、切换文档被弹窗拦住 | #182 已去掉 sidecar detail 的 `[label]` 占位，但仍有三个基线缺口（ADR-0013）：换行 Tag 只在 workspace 行投影中形成行边界，sidecar/摘要文本不拆行；模型 `tgt` 仍被 240 字符截断；engine-sync 周期 listRows 补丁用 plainText 摘要覆盖 `seg.tgt/src`。统一由 workspace-tag 干净文本行投影派生，全文保留、所有消费方共用 | `tests/test_clean_text_projection.js`、`tests/test_segment_detail.js`、`tests/test_filter_runtime.js`、`tests/test_workspace_lines.py`、`tests/test_local_edit_state.js`、`tests/test_persistence_core.js`；E294 根因补齐已实现；安装版只读复测：detail 到达后切段无误置脏/草稿；待构建验收 |
| 快速切段时 TM/TB 读取需要好几秒 | 前台选择无条件 invalidateHits，prefetch 暖好的 bridge 60s raw 缓存被删，每次选择都是冷服务器查询 | `tests/test_hits_invalidate_policy.py`；E295 已实现，待真机 |
| 点击/方向键移动光标后当前行高亮不跟随（长 MT 段尤其明显）；多行段中段删字视图直接跳回段首 | #168 拆分第二批给 target-selection 传依赖误写 `$, $, esc`（漏 `$$`），`markTargetLine` 抛 `$$ is not a function`：`state.currentLine` 永不更新；删除类 input 事件 target 为 contenteditable 根，handle 回退到失步 currentLine=行 0，`revealCodeRow(行0)` 把 scrollTop 拉到 0。同族：engine-sync 远端规范化序号 ReferenceError（flush 全失败）、segment-select 三处死解构 | `electron/tests/module-wiring-contract.js`（27 个 create 调用点接线校验，同类笔误静态拦截）；E296 已实现，dev CDP 复测通过，待真机 |
| 同一段内打字、往下编辑，回头发现上面有一两个字被吞（2.3.6 实测，过程无切段） | 结构性缺口：① `editor-input.handle` 行未解析时早退，该次输入的 DOM 文本游离在 model 外；② 任意 `renderEditor`（Enter 旧 model 拼接 / F9 / 远端推送 / 采用相似句等 20+ 调用点）销毁整幅 DOM 按 model 重建——model 缺字即吞字。修复 = 渲染前收编不变式：编辑器持监护时 renderEditor 先 reconcile；input 永不早退；IME 合成期间推迟渲染、compositionend 重放 | dev CDP 合成 mock：修复前游离文本 DOM/model 双丢（FAIL），修复后收编保留（PASS）；E297 已实现，待真机；E299 修正其守卫适用域（仅同段 DOM 且 model 未变时收编） |
| 确认/上下键自动前进到下一段后，上一段译文串进下一段；下一段 Enter 无法建行（状态栏却显示“已插入第 2 行”）；上一段只有一行且无换行时更易复现 | E297 渲染前收编守卫过宽：① 未校验编辑 DOM 的 `#editorKey` 是否属于当前渲染段，自动前进/上下键跨段时上一段 DOM 被 `reconcile` 进下一段模型（串段并置脏）；② 未区分程序化 model 更新与 DOM-only 用户输入：Enter/合并/撤销/清空/复制原文/采用相似句/多行插入等先改 model 再渲染时，旧 DOM 反向覆盖 model，新行被回滚 | `tests/test_editor_render_guard.js`（旧代码 FAIL / 修复后 PASS）；E299 dev CDP 实测（段 6 Enter、段 3→4 跨段）修复前 FAIL / 修复后 PASS，待真机 |
| 译文内联 Tag 显示长 URL，pill 被撑得很长；短显仍可能显示 48 字符值，长显 fallback 完全不截断 | `tagValueOf` 只对 attrs 值截 48；`tagDisplayLabel` 的 fallback/组合值不截断；pill 正文和 title/data-label 共用同一长标签 | E300 显示层限长：非闭合 Tag 正文长显 32 / 短显 8 Unicode 字符（含 `…`），title/data-label 保留完整标签；闭合 Tag 按 UI_TAG_SPEC 保留完整身份，hidden 规则保持既有缩写；token/复制/写回不变。守卫 `tests/test_tag_label_limit.js`；待真机/构建目检 |
| 从空行向下进入只有 Tag 的行时，光标默认落在 Tag 后；含 Tag 行上下键/程序化聚焦使用文本 offset，可能跳到行首/行尾或与视觉 x 不一致；从空行向上进入文本/纯 Tag 行落到行末；多行含 Tag 段内折行文本按 ArrowDown 进入行末单 Tag 视觉行时视图跳到段末；折行显式落点后再按上下键可能在同一视觉行内向右跳 | ① `focusTargetLine` 在 `nodes.length===0` 时无视 `atStart`；② 旧上下键处理器跨目标行时用 `caretOffsetAtViewportPoint` 的 `Range.toString()` 长度（把 tag pill 文本算进去）与 `placeCaretInTarget` 的无 pill 文本节点 offset 配对，纯 Tag 行无法区分 pill 前后；③ 合成 Electron 45.5/Chrome 156 验证：原生上下键会跳过只含非编辑 pill 的行，直接交给原生不能覆盖空行→纯 Tag 行；④ 空行/元素级选区的 range rect 为 0x0 时 `caretViewportX` 返回 null，向上落点回退 `atLastLine` 总是行末；⑤ E301 初版对折行内视觉行仍交还 Chromium 原生，Chromium 跳过仅含非编辑 pill 的视觉行并落到后文可编辑行，浏览器 caret reveal 把视图滚到段末；⑥ 软换行边界同一 DOM offset 同时是上一视觉行行尾和下一视觉行行首，`Range.getBoundingClientRect()` 返回上一行行尾（x 靠右）；`moveVisualLine` 落点后用该 rect 判定当前视觉行/x，实际当前行可能是下一行，下一键因此把下移误判为同一行并向右跳；鼠标点在行首或按 Home 落在软换行行首也有同一歧义 | E301（Q2/Q5/Q6）：折行内所有视觉行 ArrowUp/ArrowDown 由 `moveVisualLine` 显式用 DOM hit-test 落点（`caretRangeFromPoint` + pill 边界归一化）；首/末视觉行再走跨目标行/段边界的 `focusTargetLineAtX`；成功落点后记住目标视觉行与 x（`visualCaretHint`），下一次上下键优先使用，鼠标行首点击按点击 y 记录、Home 按落点下一字符 rect 记录，pointerdown/非上下键/input/beforeinput/resize 清理提示；`focusTargetLine`/`placeCaretInTarget` 纯 Tag 行 atStart/行首落点修正；`caretViewportX` 对 0x0 range 用目标行内容左界（element offset>0 时用前子节点右界）补视觉 x；移除 `caretOffsetAtViewportPoint`/offsetAtPoint 路径；`caretTextOffset`（Backspace 等旧语义）、Home/End/Enter/Backspace、source 读区不改。守卫 `tests/test_target_caret.js`、`tests/test_e301_arrow_caret.py`；dev 只读复测：空行上下向、折行逐视觉行上下移动保持 x、点击行首/Home 后上下键不横向跳且不跳段末；待真机 |
| 草稿机制自动恢复顶掉编辑版本（2.3.6 吞字重大嫌疑；E280 族遗留） | detail 到达时 `restoreDraft` 无弹窗自动覆盖，且冲突时静默拒绝，用户既丢编辑版本又不知草稿去向 | 草稿改崩溃日志语义（用户 grilling Q1–Q4 批准）：取消自动恢复；可恢复差异挂 `_draftPending` 弹三态对话框（恢复/丢弃/稍后），双栏逐行比对差异高亮；冲突返回完整载荷由用户裁决 | E298 dev CDP 端到端 PASS（合成 mock：打字→切走→重载模拟重启→进段弹窗→恢复生效），待真机 |
| #66 R2 确认行编辑后被 watchdog 重新确认旧内容 | watchdog 未比较 expectedText | `tests/test_status_watchdog.js`；E250 待真机 |
| #67 添加术语 HTTP 500 | 待定位：权限/表单/服务端 | `tests/test_term_add_diagnostics.js`；E252 待日志 |
| #68 筛选显示草稿但按服务端内容命中，缺少区分 | 数据源语义 | `tests/test_filter_view.js`；E251 待真机 |
| #74 确认后自动跳转高亮抖动/光标丢失 | 自动跳转过渡竞态 | `tests/test_auto_advance_focus.js`；E253 dev 通过 |
| TM/TB 确认切段后假「没有记忆或术语命中」并稍后自动恢复、反复横跳 | detail 重载与周期快照无资格清空命中面板（hitsLoading=false 下渲染空态） | `tests/test_e282_hits_pane.py`；E282 dev 通过 |
| 编辑确认后回看之前的行漏掉最后输入的字/标点，最终版本疑似被旧副本顶掉（用户报，性质恶劣） | 写回成功后行标志被清，远端推送/周期补丁/回读 detail 三路均可用滞后副本（memoQ 原生 autosave 晚到）覆盖；另 IME 组合期间 Ctrl+Enter 无守卫 | `tests/test_e283_write_guards.py`；E283 dev 通过；**自然发生路径待用户日常复核** |
| #76 加载完成后段列表/TM 重复重绘；hover 触发重绘 | 全量重绘/status 刷新 | `tests/test_stable_redraw.js`；E254/E255 dev 通过 |
| TM/TB 详情与相似句可读性 | 详情渲染在 app、字号固定、相似句窄列 | `tests/test_hits_detail.js`、`tests/test_similar_view.js`；E256 人工观察 |
| 符号+英文术语（如 `@inuwarai_123zxc`）原文=译文时不自动高亮，插入后才出现 | Term highlight 按单个 text node 搜索，`@` 与 `.font-latin` 分属两个节点，跨节点 term 匹配失败 | `tests/test_term_highlight_cross_node.js`、`tests/test_term_highlight.js`；E258 dev 已验证 |
| 切换段/自动跳段时高亮抖动、TM/TB 栏重复刷新 | 选段早发 hits 后，segment-detail 成功/失败路径又发一次；ambient 在 loading 时重绘骨架；detail 失败重绘编辑器销毁 term highlight ranges | `tests/test_hits_select_start.js`；E259；dev MutationObserver 复测 |
| PERF_ON=1 时 TM/TB 永久 loading | `hitsTotal` 引用未声明的 `__hitsT0`，finally 抛 ReferenceError，loading key 未清理 | `tests/test_hits_select_start.js`；E260 |
| 冷启动/切段后 TM/TB 永久 loading，切到第 5 段读不出来 | 旧请求残留 `hitsLoadingKey`；同 cacheKey 的新选段在 loadHits 入口直接 return；Engine API 无超时/前台 invalidate 永久 pending 也会卡住 | `tests/test_hits_select_start.js`；E259/E260；dev no5 472ms 已恢复 |
| TM/TB 无命中 loading 约 1.1s | `selectSegment` 先等 `readSegment`/normalize，之后才发 hits；hits 本身约 30–124ms | 已改为选段立即 `loadHitsForSegment`；`tests/test_hits_select_start.js`；E258 dev 待复测 |
| 2.3.0 安装版连接 memoQ 后不打开工作区 | 主进程 `noteEngineNavigation` TDZ | `electron/tests/host-contract.js`；E247，**用户真机确认已修复**，待 2.3.1 安装包复测 |

| #97 R2 行编辑后 Ctrl+S/确认不写回，服务端文本和 R2 状态不变 | 已确认快照可能丢失 `_userEdited`；save 对已确认行只看 flag，文本差异被跳过 | `electron/tests/workspace-contract.js`；E261 待 2.3.2 Setup 复测 |
| #98 memoQ 网页端确认/编辑后编辑器文本和左栏不实时刷新，必须切段 | bridge 行监听只覆盖部分 DOM 变化，网页编辑/确认事件未稳定触发 row-content refresh | `tests/test_bridge_bundle.js`；E262 待 Setup 复测 |
| #99 2.3.2 prerelease 长文档经常检测不到术语 | TM/TB 早发请求仍用 rowNo 推导 rowId；长文档虚拟行可能取错行/空命中 | `tests/test_hits_prefetch.js`；E263 待 Setup 复测 |
| 切行后旧行本地草稿可能混入新行 DOM | 延迟回调执行时才读取活动编辑器，且普通切行未取消旧行 timer | `tests/test_autosave_manager.js`；E264；已实现，待真机验证 |
| G8 普通 confirmed 行的 watchdog 可后台二次 confirm，未收敛与读取失败不可见 | 确认 watchdog 拥有隐式写入与本地 confirmed 投影，缺少独立只读事务边界 | `tests/test_confirm_coordinator.js`、`tests/test_status_watchdog.js`；E250/E265；已实现，待真机验证 |
| G4 读取期间新建的 save/confirm pending 可被旧后台响应覆盖 | 多源状态只在读取前检查 pending，且按 rank 决定投影，缺少统一来源权威与生命周期 | `tests/test_status_authority.js`、`tests/test_filter_runtime.js`；E266；已实现，待真机验证 |
| G3 A→B→A 时旧详情响应可复用假 loaded 状态或污染缓存 | 请求开始即标记 loaded，缓存写入早于 selection/request 校验 | `tests/test_row_switch_orchestrator.js`、`tests/test_segment_detail.js`；E267；已实现，待真机验证 |
| G2 A/B 命中响应互相满足轮询，旧 error/finally 可污染新请求状态 | Bridge 所有行共享 `_tm`，工作区 catch/finally 缺少完整请求代际校验 | `tests/test_hits_manager.js`、`tests/test_filter_runtime.js`；E268；已实现，待真机验证 |
| G5 文档 fallback 成功后仍传空 preloaded，导致额外读取与竞态窗口 | fallback 只返回 boolean，已读取 rows 未传给工作区 refresh | `tests/test_document_switch.js`；E269；已实现，待真机验证 |
| G6 每次 target 输入都失效并重新请求 TM/TB hits | 输入规范化路径混入默认服务端刷新，与本地高亮/QA/草稿反馈耦合 | `tests/test_editor_input.js`、workspace-contract；E270；已实现，待真机验证 |
| G7 术语修改清空所有行缓存且新增/编辑/快速新增重建工作区 | 全局 epoch/cache/timer 与 Engine dirty 绑定术语局部行为，成功路径刷新边界不一致 | `tests/test_hits_manager.js`、`tests/test_term_editor.js`、`tests/test_filter_runtime.js`；E271；已实现，待真机验证 |
| 重复同形 Tag 在网页端/Engine 编号和键值可能错配；仅插入部分同形组时拒绝写回 | F9 未携带 occurrence，部分同形组 hydration 歧义；workspace/bridge 双重猜配；视觉换行丢失原生身份 | `tests/test_tag_write_plan.js`、`tests/test_f9_occurrence.js`、`tests/test_tag_core.js`、`tests/test_tag_identity.js`、workspace-contract；E272 普通 F9/TM view 真机通过；E274 4/7 部分组、混合换行、额外副本及外来 Tag 零 PUT dev view 真机通过，direct 待覆盖 |
| 新增显示规则触发完整编辑器重建与重复 canonicalize | 项目规则刷新无条件整树重绘；旧全局规则与项目方案重复入口 | `tests/test_tag_profile.js`、`tests/test_tag_projection.js`、workspace-contract；纯样式保存局部投影 E274 dev 真机通过（0 次整树渲染、1 次局部投影），其他规则操作待覆盖 |
| 完整源详情被弱行列表／后台快照降级，F9 生成无法写回的 Tag | 同语义快照合并缺少原生身份强度保护；弱证据也能进入 F9 | `tests/test_segment_detail.js`、`tests/test_f9_occurrence.js`、`tests/test_tag_core.js`；E274 dev 刷新前后 7/7 原生身份保持、弱证据 F9 零插入，direct 场景未覆盖 |
| F9 提示「原生编号尚未载入」无法插入；写回被「缺少可写回的原生引用」拒绝 | 弱快照 Tag 已绑定源 occurrence 但 output/NumID 未载入；`hasWritableNativeRef`/`missingTagAttrs` 把缺编号当不可写 | `tests/test_f9_occurrence.js`、`tests/test_tag_core.js`、`electron/tests/workspace-contract.js`；E275 修复前 dev 复现（toast 硬挡+零 PUT）、修复后部分弱场景 dev 通过；output/NumID 均空文档与 direct 路径待真机 |
| IME 组合期间远端更新保护（E284 组合中推迟重放/周期补丁跳过）真机可能从未生效：真实 IME 的 compositionstart 目标是 contenteditable 根，`targetElementOf`（`.target-text`）门拦截，`composing` 恒 false | 与 focusout/Enter 拦截同族：行 div 不可聚焦，事件目标是根，门按 `.target-text` 判断恒为 null | 未闭环；E290 第三版（本 PR）只修 focusout 门，compositionstart 门留待独立修复；E284「dev 真机通过」系合成事件验证，真实 IME 路径待复测 |
| 项目规则 pattern=`<br>` 分类换行保存后编辑器其他 Tag 全不可见 | 换行分类允许按显示文本匹配，单行段内 display=`<br>` 的行内 Tag 被误判换行，pill 全灭、源行碎化 | `tests/test_tag_profile.js`；E275 dev 复现通过；换行分类改为只按内部名匹配，视觉分类保留显示文本匹配 |
| 段含多个换行 Tag 且编号未载入时写回被拒「Tag 无法唯一对应原文 occurrence」 | 弱快照下源换行 Tag 只有按名分配的弱编号（同名同号，rxt=1/ch=2 循环），写回计划把多个换行位置绑到同一身份，桥接 `sourceTagFor` 去重后拒绝 | E276 dev 复现；E277 已修复（memoQ 语义：编号只标记相同内容，重复/弱编号/陈旧 ref 均不阻塞；桥接去重移除+种类级/外来绑定），dev 真机写回+readback 通过，direct 待覆盖 |
| Enter 加换行后光标漂移、显示不正确、行内冒出 `<br>`，随后写回失败 | Enter 拦截只看 `event.target.closest('.target-text')`；contenteditable 在编辑器根，真实 keydown 目标是根，拦截从未生效，Chrome 默认 insertParagraph 分段残留 `<br>` 且模型未更新 | `tests/test_editor_actions.js`；E276 dev Enter/Backspace 复测通过（拦截、0 残留 br、模型与 DOM 一致、光标正确） |
| 写回 `write ERR Cannot read properties of null (reading 'nodeType')` | 浏览器默认分段产生的畸形 DOM（行内 `<br>`、元素级光标、模型-DOM 分歧）经 buildTokens 进入写回 token 流，触发 memoQ 页内空指针 | `tests/test_editor_actions.js`；E276 dev 复测 nodeType 错误消除，写回推进到 token 绑定层；剩余绑定拒绝见上一行 |
| 点原文 Tag pill 新建规则时显示名称填了 `<br>` | 自动填充直接用原始 displayText，未做装饰剥离 | `tests/test_tag_core.js`；E276 单测覆盖；定位仍由规则 pattern（内部名）决定 |

## 2.3.1 相关修复

| 修复 | 守卫 |
|---|---|
| TDZ 导致 `engine-route` / `engine-document-opened` 未发出 | `electron/tests/host-contract.js`；E247 |
| 自动进入工作区等待：in-flight 刷新重试、home poll、document-opened 提前 | `tests/test_engine_refresh_timing.js` |
| R2 watchdog、TM 跳转、筛选草稿提示、术语诊断、自动跳转焦点、稳定高亮 | 见上表与 `docs/archive/feature-guard/FEATURE_GUARD_INDEX_2026-12-08.md` |

## 历史归档

- 完整历史 bug 账本：[`archive/bugs/BUGS_2026-12-08.md`](archive/bugs/BUGS_2026-12-08.md)
- 归档索引：[`archive/bugs/README.md`](archive/bugs/README.md)
- 过去与状态分类/全文过滤相关的守卫仍保留在归档记录中：`tests/test_status_filter.js`、`tests/test_filter_runtime.js`、状态分类 / 全文过滤。
- 新 bug 仍按同一格式追加到本文件；超过保留窗口后再移入 archive。

## 最近修复（2.3.3 之后）

| 现象 | 根因 | 守卫 / 状态 |
|---|---|---|
| 切到某行再切走就提示「该段有草稿」——未编辑的行（含 Tag 的行必现）被标脏、落盘污染草稿、恢复再标脏，无限循环；同族：写回后 detail 回读永远判「服务端副本与本地写回不一致」、行状态随后抖动回「已编辑」（699/703 段拒绝/确认不可信） | E293 徽章污染：Tag pill 的「编号+键值」徽标是真实文本节点，`textContent` 提取把徽标当正文。`editor-input` reconcile（E290 收编）、写回 `changed` 检测、草稿落盘（`draftLinesFromDom`）、E283 分歧比较全部拿污染文本对比干净服务端基线——含 Tag 的行必然「有差异」；写回又把污染文本存成 `_localWrittenTgt`，E283 守卫永久锁死该段（服务端干净副本永远「不一致」），状态权威无法收敛。旧污染经「整快照替换捕获（tokens=null 落盘）→ 恢复」循环跨刷新自我续命 | `tests/test_editor_input.js`（cleanTargetLines 接线）+ `tests/test_persistence_core.js`（tokens 重建文本行）+ `tests/test_local_edit_state.js`（runs 为文本权威重建 lines、等于基线清假脏、写回权威不清）+ `tests/test_e288_apply_snapshot_local_edits.py`（接线守卫）；dev CDP 实测：污染行 2–5 一次轮询后全部自愈（dirty=false、文本干净），干净行切走再切回不再误报草稿；E293 dev 真机状态复测待用户 |
| 行首退格删换行 Tag 合并行后，光标落在合并行行尾；要连续删换行就得每次手动把光标移回行首。dev 实测还暴露「第二次退格不合并」：第一次合并后模型被顶回旧行数 | ① `mergeTargetLineIntoPrevious` 合并后 `focusTargetLine(idx-1, false)`（行尾）；② 更深根因（E290 引入的回归）：`renderEditor` 重建 DOM 移除聚焦行，同步触发 E290 的 focusout-reconcile，在半拆除的旧 DOM 上收编、把刚合并完成的模型覆盖回旧行数（CDP setter 陷阱实测到 `reconcile` 在 `renderEditor` 内运行、模型 12→11 后立刻被写回 12） | `tests/test_target_edit.js`（合并后光标断言 `focus:N-1:true`）+ `tests/test_editor_input.js`（渲染中 focusout 不收编、渲染后恢复）+ `tests/test_e290_reconcile.py`（isEditorRendering 接线/置位守卫）；dev CDP 实测：3 行段两次行首退格 3→2→1，光标均落合并行行首；连续合并不再被顶回 |
| 跨行选中一段删除：文字和 Tag 都没了，但被删区域覆盖的行还在（行壳保留，换行 Tag 从行结构再生）；Ctrl+A 全选删除也走单独的保行特判路径 | 旧「保行结构」删除只清内容留行壳，而行边界即换行 Tag——行壳还在，重渲染就从行结构重新合成 pill；`isWholeEditorDelete` 全选特判又是一条独立路径，语义与局部删除不一致 | `tests/test_target_edit.js`（FakeRange 真实模拟 + 跨行删除即合并用例 + 全删坍缩一空行）；dev CDP 实测：段 102 三行跨行选中删除后 3→1 行，首行保留选区起点前内容、末行残余并入、中间行（含 pill）整体消失 |
| 在已确认基线上新打五六个字（IME 转换中）立刻切走，一个字都没留下：切回只剩基线，`dirty=false`、草稿拒存 | IME 转换中的 preedit 只存在于 DOM：`editor-input` 对 `isComposing` 的 input 早退，model/草稿全程无感知，`_dirty` 闸与 E288 恢复全部不可见；切走即被 `renderEditor` 销毁。CDP 模拟已复现（DOM 有 preedit、model 无、切走即丢）；时间线进一步证明浏览器在 focusout 之后、click 之前丢弃组合，故第二版在 editor-input focusout 捕获阶段收编；第三版：CDP 可信鼠标事件实测 focusout 的 `event.target` 是 contenteditable 根（行 div 不可聚焦），focusout 门只认 `.target-text` 把正常失焦全挡掉——与 E276 Enter 拦截同族根因，门改为按 `.b-target-editor` 判断 | `tests/test_editor_input.js`（reconcile 行为 + 根失焦/行内子元素 focusout 用例）+ `tests/test_e290_reconcile.py`（接线与门语义守卫）；修复后 CDP 可信鼠标事件实测：点走瞬间收编进 model 并置脏；dev 待用户复测 |
| 段 2 打字后立刻切到段 3，切回段 2 刚打的字消失（model 回退成服务端旧文本；「写到一半切走再回」同样触发；更早的「草稿卡在第一次保存的节点」同族） | 复合根因：① 签名变化的引擎刷新（memoQ 状态抖动 700ms 内触发）走 `applySnapshot` 整快照替换，**只保留 status**——非活动行的未保存编辑（tgt 三件套 + `_dirty/_userEdited/_serverTgt/_localWrittenTgt`）随段对象一起被抹掉，刷新前置守卫只保护活动行；② 草稿是唯一兜底，而基线未知时 `serializeDraft` 按 E280 规则静默拒存，等于裸奔 | `tests/test_local_edit_state.js`（行为守卫）+ `tests/test_e288_apply_snapshot_local_edits.py`（接线守卫）；机制已页面内复现（打字→切走→模拟刷新→切回：字丢）；修复后同一模拟字保留；dev 真机待用户复测。**同类已知问题**：非虚拟文档（≤500 段常见）的窗口滑动路径 `applySegmentWindow`/`loadMoreSegments` 同有替换不保留编辑行风险（活动行有守卫、非活动行无），下轮修复 |
| 业务文档 705 段（6 br + 6 mqch 交替、全弱编号）多行 Enter 后写回：「write ERR Tag 无法唯一对应原文 occurrence，已拒绝写回」 | 桥接 `sourceTagFor`：Enter 产生的 `copyOfSource` 副本跳过 legacy 坐标路径，全扫描命中 6 个内容一致的弱编号 br 时要求唯一匹配（`matches.length === 1`）→ 拒绝。E277 共识「重复 occurrence/弱编号一律不阻塞」未覆盖多匹配分支 | `tests/test_tag_identity.js`（E287 回归：弱编号 br/mqch 交替序列 6 正本 + 3 副本 + 陈旧 ref 全部解析）；干跑真实段 705 全 token 解析通过（未写回）；dev Ctrl+S 待用户复测 |
| 含 mq:ch 换行的段一旦编辑，Ctrl+S 必现「原文没有可复用的换行 Tag，已拒绝写回」（纯 mq:ch 段与 br+mqch 混合段都触发，写回完全不可用） | 引擎 listRows 把原文 mq:ch 折叠成裸 `{t:"newline"}` run（无 token 无 nativeRef），写计划的 `sourceNewlines` 恒为空；目标换行找不到模板时整体硬拒绝，与「原文真的没有换行 Tag」在写计划里不可区分 | `tests/test_tag_write_plan.js`（E286 回归：折叠源透传、多写换行 verify、规则换行无源保留身份）；E286 dev 通过（段2 纯 mq:ch、段19 br+mqch+\n 混合写回，Tag 3→3 种类不变） |
| 确认后 8 秒内段状态 confirmed→reviewer2→edited 抖动（最终回 reviewer2） | ① `engine-events` row-action-result 无条件直写 `seg.status`：服务端处理中的瞬时 edited ack 或迟到 ack 直接把已确认/已审校行打回已编辑；② ack 的 5s 保护窗无条件截断确认的 20s 窗（`begin` 覆盖语义），窗满瞬间周期 listRows 快照里未收敛的旧 edited 投影通过 `canProject` 再次降级 | `tests/test_engine_events.js`（ack 方向守卫：低等级迟到 ack 拒写/不动窗、晋级 ack 放行、无 pin 维持原语义、拒绝操作 pin 匹配放行）+ `tests/test_status_authority.js`（begin 不缩短保护窗）；E285 dev 真机通过 |
| 打字时光标偶发跳到所在行的最底下（IME 用户高频遭遇）：IME 组合期间 `input` 事件 `isComposing=true` 被 `editor-input` 早退，`_dirty/_userEdited` 保持 false，远端滞后副本推送（memoQ 原生 autosave 晚到）通过脏行闸，`renderEditor` 用不含合成文字的 `seg.tgt` 重建编辑器——未提交合成被销毁，光标 restore 被 clamp 到行尾。detail 合并与周期虚拟补丁同窗口同样可触发 | 组合状态盲区：脏行闸（`_dirty/_userEdited`）看不见 IME 组合中的编辑器。新增 `editorInput.isComposing()` 跟踪；当前段组合期间 `applyRemoteSegment` 推迟到 compositionend 重放（须冒泡阶段，capture 会与 editor-input 的清标监听竞争导致永远重放不出去）；周期补丁跳过当前组合段；detail 合并把组合中视为 localEditing（元数据-only，不动 tgt 不重绘）；合成结束后的 input 从 DOM 重建 model | `tests/test_editor_input.js`（组合状态机守卫）；E284 dev 真机通过 |
| 编辑多行段时滚动条不跟随当前编辑行（Enter 建行后新行在视口外也不滚）；单纯删字视图上蹿；长段靠后行退格合并时滚动条逐按上爬、编辑行被钉在视口顶 | 复合根因：① 目标行在 `.b-target-editor` 覆盖层（不在 `.code-row` 内），`focusTargetLine`/`placeCaretInTarget`/F9 的 `closest('.code-row')` 恒为 null，revealCodeRow 是死代码；② `renderEditor` 整体 `innerHTML` 替换把 `#codePane` scrollTop 重置为 0，同段重渲染（合并/分行/轮询）从不恢复滚动位置；③ `editor-insert` 三处 `focus()` 无 `preventScroll`，Chromium 原生聚焦滚动乱切视口；④ `#codePane` 未禁用原生 scroll anchoring，击键布局扰动引发漂移 | `tests/test_e281_caret_scroll.py`（源码守卫）+ `tests/test_editor_input.js`、`tests/test_target_caret.js`；E281 dev 真机通过 |
| 草稿「卡死」：A 行写到一半切走再回来只剩第一次保存的内容；后续编辑再切回仍被刷回；该行 Ctrl+Enter 后提示「确认状态未收敛」 | 复合根因：① 段详情未载入就打字时 `persistence-core.serializeDraft` 把用户首击文本存成 baseTgt，恢复时与服务器版本必判冲突而拒绝；② `restoreDraft` 成功恢复后不设 `_dirty/_userEdited`，恢复的行对所有编辑保护门不可见；③ 虚拟文档补丁路径（`refreshWorkspaceFromEngineInner` 快路径）无条件用服务器投影覆盖非活动脏行的 `seg.tgt`，模型与编辑器 DOM 脱节，下一次切行冲刷把服务器文本写回草稿槽；④ 「确认状态未收敛」提示与草稿状态解耦，用户不知道该恢复草稿 | `tests/test_persistence_core.js`、`tests/test_segment_detail.js`、`tests/test_draft_restore_guards.py`；E280 dev 真机通过 |
| v2.3.4 tag 触发 release workflow 时 `test_filter_runtime.js` 偶发失败（本地与 PR CI 多次通过）：「local status changes must not rescan the whole document」 | 该用例含多个 sleep/waitFor 时序断言，CI runner 负载高时 debounce/重扫窗口被拉长，断言窗口过紧 | 已重跑通过（同 commit）；未闭环——下轮把该用例的时序等待改为条件轮询再收紧断言 |
| #110 更新下载回执前，迟到进度把安装 100% 覆盖成下载 90% | 弹窗只检查下载尝试是否活跃，未过滤已过期的阶段 | `tests/test_update_overlay.js`；E246，Setup 更新链路待验 |
| 译文插入 emoji（非 BMP 字符）写回整体 400：`symbols[N]` 无法转 `System.UInt16` | `segment_view.js` 按码点切分文本，码点 >0xFFFF 产生超 UInt16 的 symbol value | `tests/test_newline_write_attrs.js`；E279 dev 真机通过 |
| Ctrl+A 全选 + Backspace 内容清空但换行行全部残留；且 Ctrl+A 拦截门对 contenteditable 根恒为 null，真机上从未生效 | 删除路径刻意保行结构且浏览器默认选择的 range 端点是编辑器根（非行节点），解析不到行直接放弃 | `tests/test_target_edit.js`、`tests/test_editor_actions.js`；E279 dev 真机通过 |
| 点原文 `<br>` Tag 改为换行后，同段其他 rxt 家族 Tag（内容不同）全部被误识别为换行 | 规则按家族名匹配且编辑的是内置 `mq:rxt` 兜底规则本身，一个保存覆盖整个家族 | `tests/test_tag_profile.js`、workspace-contract；E278 dev 待真机 |
| tag-projection 刷新路径 `data-label`/`title` 写入未转义的原始标签文本（初始渲染路径已转义）；属性经 DOM 写入无注入风险，仅 dataset 取值不一致 | `tag-projection.js` 刷新时直接 setAttribute 原始 label | 未闭环；下轮随 pill 渲染统一收敛 |
| E302 深段记忆在冷启动/切文档时丢失，重启回第 1 段；浅段（≤100）正常 | 首批 `listRows` 的 total 可能只是当前 100 行窗口；`restoreRememberedRow` 把 `no > total` 当越界并 `removeRememberedRow`，total 追平后没有重试 | `tests/test_segment_memory.js`（暂态 total 保留/退避重试）；dev 冷启动/重载深段恢复通过，待真机 |
