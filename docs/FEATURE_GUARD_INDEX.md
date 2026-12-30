# 功能守卫索引

> 这个文件回答：**这个功能/行为由哪条测试或冒烟守住？**
> 完整历史行已归档到 [`archive/feature-guard/FEATURE_GUARD_INDEX_2026-12-08.md`](archive/feature-guard/FEATURE_GUARD_INDEX_2026-12-08.md)。
> 当前只保留 P0、核心交互和最近版本；新增功能仍在本文件补一行。
> 守卫分层与写法统一按 [GUARD_STANDARD.md](GUARD_STANDARD.md)。
> 2026-12-25 存量迁移收口：`workspace-contract` 现只保留接线/登记/策略/稳定视觉 token（205 条断言 = 32 VM 行为 + 173 静态，均带保留理由/行为链接）；行为守卫以本文件各行列出的行为测试为准。计数与映射见 [GUARD_MIGRATION_2026-12-25.md](design/GUARD_MIGRATION_2026-12-25.md)。

## P0

| 功能/不变量 | 守卫 | 冒烟 |
|---|---|---|
| 同文档 TM 当前段/另一同源段两跳：已加载窗口命中当前段时不得提前断言“TM 结果就是当前段”，必须继续全文匹配取非当前原段；原段不存在时仍保留旧提示 | `tests/test_filter_runtime.js`（同源两行、已加载窗口仅当前段可匹配） | E403（待真机复测） |
| 相似句隐藏徽标自动计数不得在每次切段同步全量重算：签名/相似度表缓存、相邻切换仅新增当前行相似度；隐藏抽屉不清空候选（保留徽标） | `tests/test_similar_patterns.js`、`tests/test_similar_view.js` | E402（待真机长文档目测） |
| 写回只作用于当前 rowId | `tests/test_direct_write.js`；workspace-contract | E65/E68 |
| 不假保存/失败保留内容 | `tests/test_direct_write.js`；`tests/test_row_statuses_api.js`；`tests/test_write_flow_guards.js`；workspace-contract | E65/E168 |
| 确认与写回同一 rowId | `tests/test_new_editor_actions.js`；workspace-contract | E68/E87 |
| 无编辑不改状态 | `tests/test_row_status.js`；`tests/test_row_statuses_api.js`；workspace-contract | E57/E71/E80/E88 |
| 换行 Tag 不丢/不多 | `tests/test_newline_runs.js`；`tests/test_newline_tags.py`；`tests/test_newline_write_attrs.js`；`tests/test_clipboard_e378.js` | E56/E72/E82/E378 |
| 权限/只读/WritePolicy | `tests/test_write_policy.py`；`tests/test_direct_write.js`；`tests/test_write_flow_guards.js` | 待真机 |
| 隐私脱敏 | `tests/test_api_fixtures.py`；`tests/test_process_guards.py` | 提交前人工 |
| 切行草稿按输入时快照保存，旧 timer 不读取新行 DOM | `tests/test_autosave_manager.js`；`tests/test_document_switch.js`；workspace-contract | E264 |
| 命中面板唯一所有者 loadHitsForSegment：detail 重载/同文档快照不得清空命中；跨文档/窗口滑动显式作废重载；后台失败保留旧命中原位；AR 行身份键不含 tgt | 行为：`tests/test_segment_detail.js`、`tests/test_filter_runtime.js`、`tests/test_engine_generation_guards.js`、`tests/test_hits_core.js`；边界/接线：`tests/test_e282_hits_pane.py`（真实 sidecar normalize 无 hits 字段 + engineSync hitsCache/hitsManager 注入）、`tests/test_hits_manager.js` | E282 + E389（sidecar 快照省略 hits；离线通过，真实 memoQ/安装版待真机） |
| 写回成功即本地权威（P0-03）：远端推送/周期补丁/回读 detail 与本地不一致时保留本地并一次性告警，收敛（远端副本与本地一致）后恢复；IME 组合期间不写回，compositionend 补执行、Escape 清意图 | `tests/test_e283_write_guards.py`；`tests/test_editor_actions.js`；workspace-contract | E283 |
| IME 组合中编辑器保护：组合状态跟踪（仅目标编辑器 compositionstart 置位——含 contenteditable 根目标、compositionend 复位）；当前段组合期间远端更新推迟到 compositionend 重放（冒泡阶段避免与 capture 清标竞争）；周期补丁跳过当前组合段；detail 合并视组合中为 localEditing（元数据-only）；合成结束后 input 从 DOM 重建 model | `tests/test_editor_input.js`（组合状态机守卫） | E284 |
| 真实 IME 上屏立即收编（E306）：compositionend 先 DOM→model 并置脏/草稿，再允许 deferred remote/render；Enter 建行/合并行/删除前先 commit；编辑器组合中快捷键让给 IME；Enter 建行按干净 token 投影且不含 Tag 徽章 | `tests/test_editor_input.js`（compositionend commit/空组合/归属）+ `tests/test_editor_insert.js`（commit 顺序/Tag 徽章/组合拒绝）+ `tests/test_target_edit.js`（合并前 commit/组合拒绝）+ `tests/test_editor_actions.js`（组合状态守卫）+ `tests/test_e283_write_guards.py` + `tests/test_e290_reconcile.py` | E306 |
| 确认后状态不抖动（P0-05）：row-action-ack 只收敛不倒退（匹配未决 pin 状态或不低于当前等级才应用；迟到低等级 ack 不改状态、不动保护窗）；`statusAuthority.begin` 不缩短既有保护窗 | `tests/test_engine_events.js`；`tests/test_status_authority.js` | E285 |
| 确认 watchdog 只读验证，未收敛可见且不自动二次确认；新编辑使旧验证失效 | `tests/test_confirm_coordinator.js`；`tests/test_status_watchdog.js`；workspace-contract | E250/E265 |
| save/confirm pending 不被读取期间到达的非权威高低 rank 状态覆盖，过期恢复观察 | `tests/test_status_authority.js`；`tests/test_filter_runtime.js`；workspace-contract | E266 |
| 状态/详情同步真实执行：app 级状态绑定存在；旧文档迟到的 status 响应不写入新文档，旧刷新票据不阻塞新文档刷新 | `tests/test_status_authority.js`；`tests/test_auto_advance_focus.js` | E313 |
| 切换文档不按相同 row key 继承上一文档的 R1/R2/确认状态 | `tests/test_auto_advance_focus.js`（applySnapshot/documentChanged 断言）；`tests/test_status_authority.js`（跨文档迟到响应） | E313 |
| 保存已确认段（Ctrl+S）后左栏立即采用服务端 PUT 返回状态并强制状态刷新；写前在途 poll 不能把状态压回确认 | `tests/test_write_flow_guards.js`；`tests/test_status_authority.js` | E313 |
| 确认后自动前进 / 状态收敛期间不重建当前 editor：状态 ack 只原位更新状态文本；status-only `rows-updated` 不触发 detail/全工作区刷新；纯状态远端更新不重绘；确认但将自动前进时旧行不被预渲染 | `tests/test_engine_events.js`；`tests/test_engine_generation_guards.js`；`tests/test_write_flow_guards.js` | E314 |
| 自动前进/切段加载 TM/TB：无缓存时保留旧列表与详情为淡化禁用，显示含当前段号的 `#hitsLoadingHint`，不整块替换成 skeleton，结果原位更新；加载结束解除状态；有缓存仍先原位显示/后台核验 | `tests/test_hits_view.js`；`tests/test_auto_advance_focus.js`；`tests/test_engine_generation_guards.js` | E314 |
| 快速切段 TM/TB 不丢读：同 rowId 的旧请求失败/成功迟到不得写入 done/error、提前完成新请求、写 rawCache；只有最新请求代数可写槽/发事件；A→B→A 后当前请求正常完成 | `tests/test_hits_manager.js`（bridgeSameRowStaleFailure） | E315 |
| 远端 hits 全局失效后自动为当前行重开新 epoch 读取，不把 hitsLoading 留在旧 request；正常 prefetch/请求无守卫时行为不变 | `tests/test_hits_manager.js`；`tests/test_filter_runtime.js`（真实 app hitsEpoch/invalidate 事件/hitsBridgeDirty）；`tests/test_hits_invalidate_policy.py`（仅 engineSync 依赖接线） | E315 |
| 被后台请求接管的 loading 也必须收尾：失败时展示可见错误并清 `#hitsLoadingHint`，finally 按 `wasLoading` 重绘；普通后台刷新（hitsLoading=false）仍静默保留旧命中；远端失效自愈请求能完成并清 loading | `tests/test_filter_runtime.js`；`tests/test_e282_hits_pane.py` | E316 |
| 同文档 TM 跳转：按 source 归一化优先匹配；target 仅同分 tie-break（旧译文不等于当前译文仍能跳）；源文存在时不误用 target-only；显式 rowNo 同分 tie-break/最后兜底；loaded 无果才走 corpus | `tests/test_hits_core.js`；`tests/test_filter_runtime.js` | E316 |
| TM 跳转返回：移除对比面板/恢复原左栏，左栏段列表上方静态 `#tmReturn` 显示 `← 回到先前段 #N`，不新增临时筛选；普通选择/编辑/渲染保留，点击/切文档/新跳转后更新或隐藏；返回原段原行原偏移/滚动，文本变了回原行行首，锁定沿用不抢焦点 | `tests/test_filter_runtime.js`；`electron/tests/workspace-contract.js` | E316 |
| 同文档 TM 跳转真实路径可用：懒加载 `factory.create({...})` 的 jump-dialog 实参必须含 `focusTargetLine` 和 `applySegmentWindow`（module-wiring-contract 不覆盖 factory 形式）；runtime 不再 stub `ensureSegmentSelected`，真实 selectSegment 后当前段必须切换到 source 匹配目标并出现返回按钮 | `tests/test_tm_jump_virtual.js`；`tests/test_filter_runtime.js` | E317 |
| 同文档 TM 跳转原文以命中可见 `hit.src` 优先，symbol 派生的 `srcPlain` 仅低优先级回退（E183 两源可能不同行）；候选保序去重、loaded→corpus 均先主后回退；target 多候选仅同分 tie-break、rowNo 同分/兜底；E183 形状 runtime case 真切换并出现按钮 | `tests/test_hits_core.js`；`tests/test_filter_runtime.js` | E318 |
| TM 返回按钮可见：`.segments > .tm-return` 必须进入阅读遮罩之上的 `position:relative; z-index:1` 层（不再被 `.segments::before` 的 z-index:0 盖住）；CSS 静态守卫 | `electron/tests/workspace-contract.js` | E319 |
| TM 源文换行空白差异不丢跳转：归一化 exact 失败时，对每个 source 候选（可见 `hit.src` 优先）再用 ignoreWhitespace 第二遍（去全部空白）匹配 loaded→corpus；target/rowNo tie-break 保留，原始显示文本不改 | `tests/test_hits_core.js`；`tests/test_filter_runtime.js` | E320 |
| A→B→A 必须重新读取；旧选择/请求不得完成行详情或污染缓存，切文档全部失效 | `tests/test_row_switch_orchestrator.js`；`tests/test_segment_detail.js`；`tests/test_filter_runtime.js`；workspace-contract | E267 |
| 文档切换事务：旧列表在切换提交前不可选，旧选择/虚拟块响应不进入新文档；恢复目标直接落地 | `tests/test_document_switch.js`；`tests/test_segment_memory.js`；`tests/test_virtual_block_generation.js`；`tests/test_engine_generation_guards.js`；workspace-contract | E303 |
| TM/TB 响应按显式 rowId 分槽；跨行响应不得互相满足，旧 error/finally 不得污染新请求 | `tests/test_hits_manager.js`；`tests/test_filter_runtime.js`；workspace-contract | E268 |
| 文档 fallback 成功必须复用明确 rows，refresh 不得再读一次或收到空 preloaded | `tests/test_document_switch.js`；workspace-contract | E269 |
| target 输入保留 dirty/localEditSeq、target-only 高亮、草稿与 live QA，但不默认刷新服务端 TM/TB | `tests/test_editor_input.js`；workspace-contract | E270 |
| 术语新增/编辑/快速新增/删除只失效当前行，双 cache 按序失效且不重建工作区 | `tests/test_hits_manager.js`；`tests/test_term_editor.js`；`tests/test_filter_runtime.js`；workspace-contract | E271 |
| 重复同形 Tag 绑定唯一 source occurrence；TM 整句/片段与换行拆分只经过一次 token→run 投影；写回逐序核对 output/NumID 与完整属性，歧义失败保留草稿 | `tests/test_tag_core.js`；`tests/test_tag_identity.js`；`tests/test_newline_write_attrs.js`；`tests/test_editor_insert.js`；workspace-contract | E272 |
| 编辑器文本以 pill-aware 干净文本与令牌为权威（E293）：reconcile/写回 changed/草稿落盘均不含 Tag 徽章装饰；旧污染草稿恢复与 E283 分歧按 runs 推导的干净文本自愈（写回权威期间不清保护标记） | `tests/test_editor_input.js`；`tests/test_persistence_core.js`；`tests/test_local_edit_state.js`；`tests/test_e288_apply_snapshot_local_edits.py` | E293 |
| 干净文本行投影（E294/ADR-0013）：workspace-tag 是唯一 owner；换行 Tag（mq:ch/项目规则）形成行边界，Tag 徽章不占文本，model `src`/`tgt`/`srcLines`/`tgtLines` 使用全文（不采信 sidecar 240 截断），sidecar 摘要仅展示/兼容；detail、applySnapshot/mergeVirtualRows、周期 listRows 补丁、远端补丁、草稿恢复、快照/自愈共用同一投影；未编辑切走不再误置草稿、切换文档不再被弹窗拦住 | `tests/test_clean_text_projection.js`、`tests/test_segment_detail.js`、`tests/test_filter_runtime.js`、`tests/test_workspace_lines.py`、`tests/test_local_edit_state.js`、`tests/test_persistence_core.js`、`electron/tests/sidecar-contract.js`；安装版只读复测 detail 到达后切段无误置 | E294 |
| TM/TB 普通选择不清 Engine raw-hit 缓存（E295）：invalidate 只随 force/invalidate（远端内容变化/术语变更/写回），prefetch 暖好的 60s raw 缓存不再被选择即删，快速切段不再退化为冷服务器查询 | `tests/test_hits_manager.js`、`tests/test_filter_runtime.js`（普通选择零 invalidate、force/invalidate/remote 门先失效后请求）、`tests/test_hits_invalidate_policy.py`（仅接线） | E295 |
| 样式规则只更新局部 pill 且保持 registry/nativeRef；换行结构变化才完整重投影 | `tests/test_tag_profile.js`；`tests/test_tag_projection.js`；workspace-contract | E273/E274 |
| Tag pill 刷新写 `title`/`data-label` 使用 `setAttribute` 原值；初始 HTML 模板的转义由解析器解码，不得二次 HTML 转义；`innerHTML` 正文仍走 `esc` | `tests/test_tag_projection.js`（特殊字符属性原值 / 正文转义） | E273/E274 |
| F9 可选择部分同形 occurrence；异构换行按视觉顺序写回；额外 Enter/明确副本不消耗 occurrence，无来源 Tag 零 PUT；同语义弱快照不得降级强原生身份，弱证据 F9 零插入 | `tests/test_tag_write_plan.js`；`tests/test_f9_occurrence.js`；`tests/test_segment_detail.js`；`tests/test_tag_identity.js`；`tests/test_newline_tags.py`；`tests/test_workspace_lines.py`；workspace-contract | E274 |
| 已绑定源 occurrence 的弱编号 Tag（output/NumID 未载入）允许 F9 插入与写回，服务端 readback 补发编号为权威；写回预检不再以缺编号单独阻塞，nativeError／无 symbol／无 attrs 仍拒 | `tests/test_f9_occurrence.js`；`tests/test_tag_core.js`；workspace-contract | E275 |
| Tag 规则换行分类只按内部名匹配（display 永不触发换行语义）；颜色/隐藏等视觉分类保留显示文本匹配 | `tests/test_tag_profile.js` | E275 |
| 弱编号/同名同号/陈旧 ref/种类不符一律不阻塞写回：显式 ref 解析 → 种类级绑定（不占用 occurrence）→ 外来 Tag 按自身身份写回；桥接不拒绝重复消费；readback 保留写回保真（数量/顺序/属性），重复 occurrence 不再拒绝 | `tests/test_tag_identity.js`；`tests/test_tag_core.js`；`tests/test_tag_write_plan.js`；`tests/test_newline_write_attrs.js`；workspace-contract | E277 |
| 切走前必须收编 DOM 未同步文本（IME preedit 等）：`selectSegment` 冲刷前 `editorInput.reconcile(previous)`，DOM 与 model 不一致即按 handle 同款规则同步进 model 并置 `_dirty/_userEdited`，锁定段拒绝；另在 editor-input focusout 捕获阶段收编（浏览器在 focusout 与 click 间丢弃组合） | `tests/test_editor_input.js`；`tests/test_e290_reconcile.py` | E290 |
| 整快照替换（applySnapshot）不得抹掉非活动行的未保存编辑：刷新路径及非虚拟窗口 `applySegmentWindow`/`loadMoreSegments` 替换前按 key 捕获本地编辑态（脏行/写回权威行，跳过干净行与虚拟占位行）并尽力落盘草稿，替换后恢复到新段对象（tgt 三件套 + `_dirty/_userEdited/_localEditSeq/_serverTgt/_localWrittenTgt`），缺失行静默跳过 | `tests/test_local_edit_state.js`；`tests/test_e288_apply_snapshot_local_edits.py` | E288 |
| 弱编号同名同号多匹配不得拒绝写回（ref.symbol 已证内容一致时任一匹配等价）：Enter 产生的 copyOfSource 副本、坐标错位、陈旧 ref 均优先未消费匹配、耗尽后重复末位 | `tests/test_tag_identity.js` | E287 |
| mq:ch 段写回不得因「无可见换行模板」被拒绝（引擎把原文 mq:ch 折叠成裸换行 run，写计划源侧恒为空）：无模板时换行保持传输级 `{t:"newline"}` 由桥接按原文 symbol 有序恢复（兜底合成），规则换行 Tag 无源 occurrence 保留自身身份写回；对齐空行本就不产生尾部换行，Enter 仍生成真实换行 Tag | `tests/test_tag_write_plan.js`；`tests/test_newline_write_attrs.js` | E286 |
| 外来 Tag 警告制：QA 明确文案「译文包含原文不存在的 tag」，复用现有 tags 规则；`invokeEngineLint` 经 `__serapiBridge.require('lint.js')` 回退，真实页面实时 QA 可用 | `tests/test_lint.js` | E277 |
| 编辑器根聚焦时 Enter 必须由应用拦截：keydown 目标是根时从 selection 回退解析当前行，isComposing 让给输入法；浏览器默认 insertParagraph 不得进入 DOM | `tests/test_editor_actions.js` | E276 |
| 点源 pill 新建规则的显示名称剥离 `#NumID` 前缀与尖括号（`<br>`→`br`、`</b>`→`b`）；规则定位只由 pattern（内部名）决定 | `tests/test_tag_core.js` | E276 |

## P1（核心工作区）

| 功能 | 守卫 | 冒烟 |
|---|---|---|
| inline assist T1 术语前缀补全：只读 ghost 在 target 编辑根外，当前片段整体匹配当前段有效 TB tgt 的前缀；Tab 只补后缀，Esc 可选，继续输入/移动/失焦/滚动/切段/命中失效即关闭；IME 组合不显示不拦截；显示不置 dirty、不写回 | `tests/test_inline_assist_core.js`；`tests/test_inline_assist.js`；模块接线/模块契约 | E310 |
| inline assist T2 近形纠错：T1 前缀未命中且当前段含该 TB source term 时，对 4–6 字/≥7 字目标分别按编辑距离 ≤1/≤2 做字面近形，≤3 字不纠正；ghost 显示正确术语，Tab 只替换当前片段且走普通插入；不自动改/不写回 | `tests/test_inline_assist_core.js`；`tests/test_inline_assist.js`；模块接线/模块契约 | E311 |
| inline assist S1 句级纯核心：最小句切（连续终止符/硬换行，无标点整段）、空白/全半角/标点归一、变量占位符字面保护、source/target 句数不等拒绝、同序号取旧 target 句、最近保存选择；不做模糊匹配/不改模型 | `tests/test_inline_assist_core.js`（S1 assertions） | 待 S2 接线，无独立界面 |
| inline assist S2 句级 ghost：进入 target（focusin 或换段 render）即评估，继续输入/移动/滚动/失焦/Esc 后本次进入不重弹；只用当前文档 getSegments 已加载、已保存、更小段号的行，临时内存索引，最近保存/同序号保守配对；Tab 经现有 token 插入完整旧译文句，旧 Tag 映射到当前 source 身份，映射不过的 Tag 跳过并计数，空映射不出候选；无自动保存/写回/持久化 | `tests/test_inline_assist_core.js`（S2 token/句切断言）；`tests/test_inline_assist.js`（S2 controller）；模块接线/模块契约 | E312 |
| 标点分类不按整块（E308）：全角拉丁字母/数字、CJK 文字标记/非标点符号不算标点；实际 P 类别标点和既有转换符号仍高亮/转换；`punctReplacement` 不把误分类全角字母转半角 | `tests/test_punctuation_core.js`（`Ｐ．Ｓ．`/全角字母数字/`々`/`〆`/`〇`/杭州数字/组合记号/CJK 非标点符号/实际标点转换） | E308 |
| 实时 QA 语义：换行 Tag 进入同一视觉行模型；置信度分层与同根因合并；本地单段忽略随正文变化失效；数字年份/URL/列表显式例外与术语大小写 | `tests/test_tag_core.js`、`tests/test_lint.js`、`tests/test_qa_view.js`、`electron/tests/workspace-contract.js` | E304 |
| Tag 规则表单按分类隐藏无效字段；全局规则与旧同语义项目规则冲突检测并一键统一 | `tests/test_tag_profile.js`、`electron/tests/workspace-contract.js` | E305 |
| 深段记忆启动首屏不闪前窗（E307）：boot 在 `restoreRememberedRow` 完成前隐藏工作区；目标块按记忆 row 身份提前预取，不等 `listRows` 暂态 total，key 校验后才扩脚手架；失败回落 E302 pending | `tests/test_segment_memory.js`（boot 预取接线/加载行跳过/虚拟目标/开关/隐藏顺序/CSS）、`tests/test_virtual_block_generation.js`（预取扩脚手架/key 不符/代次丢弃）、workspace-contract | E307 |
| 状态分类/全文过滤 | `tests/test_status_filter.js`；`tests/test_filter_runtime.js`；`tests/test_new_editor_filter.js` | E104/E105 |
| 筛选后编辑并改变段状态默认保留在筛选结果中直到清除/修改筛选；关闭设置后状态不符合即消失（E459） | `tests/test_filter_run.js`（默认保留/不增删/关闭立即重算/关闭旧语义）、`tests/test_filter_runtime.js`（保留行译文与状态投影）、`tests/test_ui_config.js`、`tests/test_settings_view.js`、`tests/test_settings_actions.js`、`tests/test_hit_order_config.py`；`electron/tests/workspace-contract.js` 仅接线 | E459（离线通过，待真机） |
| 筛选/清除时虚拟骨架始终覆盖权威总段数；已开启虚拟的暂存骨架也会扩展，避免切回全部时全量重建卡死（E468） | `tests/test_filter_run.js::filterLifecycleExpandsProvisionalVirtualScaffold`、`tests/test_engine_generation_guards.js::authoritativeTotalExpandsProvisionalScaffold`、`tests/test_filter_runtime.js`、`tests/test_segment_memory.js` | E468（离线通过，待真机） |
| 清除筛选保留筛选后当前选中的段，不再回筛选前段（E460） | `tests/test_filter_run.js::clearKeepsSelectedFilteredRow`、`tests/test_filter_runtime.js`（清除落点/E458 在途刷新竞态）、`tests/test_engine_generation_guards.js::selectionChangedDuringSnapshotRefreshWins` | E460（离线通过，待真机） |
| 首次全文筛选分页 scanRows + 逐页归一化；过滤结果 rowId→rowNo 一次索引（E461） | `tests/test_filter_run.js::fullTextCorpusLoadsInPages`、`tests/test_new_editor_filter.js`、`tests/test_filter_runtime.js` | E461（离线通过，待真机） |
| 刚打开文档立即筛选等待 `/rows/meta counts.all` 权威总段数；分页扫描 `scanRows(count,start,total)` 显式总数，防止暂态 100 截断全文（E464） | `tests/test_filter_run.js::filterWaitsForAuthoritativeTotal`/`filterFailsClosedWithoutAuthoritativeTotal`/`fullTextCorpusLoadsInPages`、`tests/test_rows_scan.js`、`tests/test_filter_runtime.js`、`tests/test_inline_assist_v3_memory.js` | E464（离线通过，待真机） |
| 筛选全文语料分页扫描有界并行；失败停止派发/清 in-flight/不发布部分缓存（E465） | `tests/test_filter_run.js::fullTextCorpusUsesBoundedConcurrency`、`fullTextCorpusFailureClearsInFlight`、`fullTextCorpusLoadsInPages` | E465（离线通过） |
| 设置页新增“记住上次打开的文档及所在段”开关，复用连接页共享 owner 与同一存储键；默认仍显式关闭，关闭清理语义不变（E466） | `tests/test_settings_view.js`、`tests/test_settings_actions.js`、`tests/test_home_view.js`、`tests/test_audit_privacy_clear.js` | E466（离线通过） |
| 文档切换恢复段记忆按 `no` 身份查找居中窗口/缓存快照，不再用 `segments[no-1]`；恢复后在脚手架/列表最终渲染后多次滚动并复核可见，避免当前 1300 而视口首屏（E467） | `tests/test_segment_memory.js`（居中窗口第50段、窗口外第1300段、ensureSegmentVisible 复核）；`tests/test_engine_generation_guards.js`、`tests/test_document_switch.js` 回归 | E467（离线通过，待真机） |
| bridge jumpToRows 等待器接受合法 `windowStart=0`（目标行 1–33），并优先返回本次 jump 的 error，不再等待 8 秒超时或用旧窗口冒充成功（E469） | `tests/test_rows_jump_wait.js`（目标3/1300/失败路径）；`tests/test_new_editor_rows_api.js`、`tests/test_jump_dialog.js` 回归 | E469（dev 复测通过，待安装版） |
| 深段跳转后立即通过任务选择器切换文档，不再等待跳行的 15 秒后台刷新静默窗口；普通后台刷新在跳行期间仍被静默（E470） | `tests/test_engine_generation_guards.js::documentSwitchClearsJumpRefreshQuietWindow`；`tests/test_document_switch.js`、`tests/test_jump_dialog.js`、`tests/test_task_picker.js` 回归 | E470（dev 复测通过，待安装版） |
| 筛选激活时完整列出全部命中行、滚动不触发虚拟块加载；状态筛选原生命中集合后后台补齐全部命中行正文、选段/状态原位 patch；清除筛选恢复虚拟文档列表（E471） | `tests/test_filter_full_list.js`（900段/600命中完整静态列表、滚动零虚拟加载、同签名不重绘、清除 clamp）、`tests/test_filter_runtime.js`（后台补齐命中行）、`tests/test_stable_redraw.js`（筛选行原位 patch） | E471（dev 复测通过，待安装版） |
| 段列表独立「草稿」筛选：纳入内存未保存编辑与当前文档落盘草稿（含未加载段/旧 v2 键）、排除待核验；落盘未恢复显示「待恢复」而不自动恢复；草稿+文本取交集，状态变化后重算并移出已处理行（E473） | `tests/test_status_filter.js`（分类/本地条件/文本交集）、`tests/test_filter_run.js::draftsFilterUsesLocalDraftStateAndExcludesPendingVerification`、`tests/test_persistence_core.js`（v3/v2 草稿行枚举与文档隔离）、`tests/test_filter_full_list.js`（待恢复/待核验标记）、`tests/test_full_document_ops.py`（按钮 markup） | E473（离线通过，待真机） |
| 拒绝事务保存快照保护：保存后等待 reject 回执期间旧正文/脏标记回灌但无本地编辑序号增长，回执后恢复刚保存正文、清草稿徽标并保留写回权威；reject 期间远端投影/detail/reconcile 不覆盖保存内容；真实新编辑仍保留草稿（E472） | `tests/test_reject_transaction.js::staleDirtyRefreshDuringRejectKeepsSavedSnapshot`；既有 `newerLocalEditsSurviveLateRejectAck` 继续守住真新编辑 | E472（离线通过，待真机） |
| Ctrl+S/Ctrl+Enter 成功后旧草稿别名不得重新出现；保存/新编辑后已打开的恢复对话框选择不生效；Ctrl+Enter 回执丢失时 watchdog 的 confirmed/reviewer2 终态必须统一结算并清理 dirty/草稿（刚保存的 `_userEdited/_dirty` 不取消，localSeq 增长才取消）；确认结算恢复保存快照并失效在途旧 detail（E474） | `tests/test_draft_cleanup.js`（真实 app clearDraft 清理当前文档当前行全部 v3/v2 别名）、`tests/test_persistence_core.js`（别名清理与跨行/跨文档隔离）、`tests/test_quiet_notifications.js`（保存后旧恢复/丢弃选择失效、段对象替换后不生效）、`tests/test_confirm_coordinator.js`（watchdog confirmed 稳定与 reviewer2 终态必须走 onSettled；刚保存 flags 不取消）、`tests/test_confirm_settlement.js`（快照透传）、`tests/test_write_flow_guards.js::confirmSettlementRestoresSavedSnapshotAndInvalidatesStaleRefresh`（恢复正文/清草稿/递增 localSeq） | E474（离线通过；dev 受控验证别名清理、过期对话框与 reviewer2 watchdog；安装版待真机） |
| 段列表状态筛选栏在默认宽度下可横向滚动，不压缩或裁切标签；与下方文本筛选保持独立间距；细滚动条与焦点环符合现有主题（E475） | `tests/test_full_document_ops.py`（`overflow-x: auto`/`overflow-y: hidden`、按钮 `flex: 0 0 auto`、6px 滚动条、隐藏箭头、底部 padding+margin、`focus-visible` 青绿描边） | E475（dev 目检通过） |
| 未缓存段命中 loading 收尾（同 no+key 行对象替换仍落结果）；loading 中筛选不假空；TM 跳转按钮 busy/禁用/取消 | `tests/test_filter_runtime.js`、`tests/test_hits_view.js` | E321 |
| 单段 5000 字长文 TB 高亮/标点重绘（O(标点×ranges) 的 Range 比较） | `tests/test_term_overlap_index.js`、`tests/test_api_fixtures.py`、`scripts/bench_long_segment.mjs` | E322（隔离 fixture dev 基准） |
| inline assist v2 合成评测集（60 条日→中/中→日）与 v1 基线：30 正例/30 负例结构、v1 16/30 覆盖与 6 误报 | `tests/test_inline_assist_v2_eval.js`、`scripts/eval_inline_assist_v2.mjs` | E324（v1 基线） |
| inline assist v2 第一片 A+D：上下文句级复用/整句前缀续写/TM 精确/来源说明/索引缓存 | `tests/test_inline_assist_v2_eval.js`、`tests/test_inline_assist_core.js`、`tests/test_inline_assist.js` | E325（隔离 fixture dev smoke 通过；打包目录 win-unpacked 抽测通过；用户确认安装版 v2.5.0 新功能复测通过） |
| 全文过滤 | `tests/test_filter_runtime.js`；`tests/test_full_document_ops.py` | E104/E105 |
| Hits/TM/TB | `tests/test_hits_core.js`；`tests/test_hits_view.js`；`tests/test_hits.js` | E192/E256 |
| TM 详情内联 diff | `tests/test_hits_detail.js` | E256 |
| 相似句 | `tests/test_similar_view.js`；`tests/test_similar_patterns.js`；`tests/test_similar_overlay.js` | E98/E256 |
| 段详情/上下文 | `tests/test_segment_detail.js` | E92/E94 |
| 自动跳转/焦点 | `tests/test_auto_advance_focus.js` | E253 |
| 稳定高亮/无空闲重绘 | `tests/test_stable_redraw.js` | E254/E255 |
| TM 同文件跳转 | `tests/test_tm_jump_virtual.js` | E249 |
| R2/新编辑使旧确认验证失效 | `tests/test_status_watchdog.js`；`tests/test_confirm_coordinator.js` | E250/E265 |

## P2（发布/维护/UI）

| 功能 | 守卫 | 冒烟 |
|---|---|---|
| 更新检查/下载/校验/弹窗：SHA-256 校验拒绝错包、唯一 `.part` 与 userData/Downloads 回退、权限失败→release、feed-first 缓存 vs force/retryAt、Atom→API digest、ETag/Last-Modified/304、缓存仅网络失败回退；启动后自动检查与迟到进度忽略 | 行为：`electron/tests/host-contract.js`（真实 main 更新管线 VM）、`tests/test_update_center.js`、`tests/test_update_overlay.js`（权限回退打开 release、notes 渲染）；B：net/preload 接线 | E121/E246/E370 |
| Release evidence/channel/notes | `tests/test_release_channel.py`；`tests/test_release_notes.py`；`tests/test_release_workflow.py` | 发布流程 |
| 发布准备自动化（E463）：`scripts/release_prepare.py` 从 UNRELEASED 发布摘要同步版本单源/package/evidence/CHANGELOG，默认 dry-run，`--check` 校验一致性 | `tests/test_release_prepare.py` | 离线通过 |
| CPU 性能预算（全文过滤/ TM 跳转 / 命中身份） | `tests/test_perf_budget.js` + `tests/perf_budgets.json` | 离线；真实延迟见 SMOKE_RESULTS |
| 公开 Code signing policy 与未签名状态 | `tests/test_signing_policy.py` | 外部审批前保持未签名 |
| N1–N24 当前安装版矩阵与 accepted/revisit 账本 | `tests/test_smoke_matrix.py`；`docs/SMOKE.md` 的现行矩阵 | v2.5.5 安装版 2026-12-25：16 项通过、8 项未完整验证；N23/N24 含个人库未备份/未还原事故，证据见 `docs/SMOKE_RESULTS.md` |
| 治理文档的机器事实块：模块数、app.js 行数/预算、bridge ESM 数与 owner 数只从代码/清单生成 | `tests/test_sync_docs.py`；`scripts/check_arch.py` | 不适用 |
| 发版/安装包 | `electron/tests/packaging-contract.js`；`tests/test_release_ready.py` | 发布 checklist |
| Mac 冷构建的 `.app` / DMG / ZIP 在打包前生成 Engine Bridge | `electron/tests/packaging-contract.js`；E333-Mac arm64 目录包/归档包资源与只读握手检查 | E333-Mac |
| 字体/样式 token | `tests/test_style_modules.py`；workspace-contract | E224 |
| 全角拉丁字母/数字使用 Latin 字体 run（E309）：全角标点、半角片假名仍 CJK | `tests/test_font_settings.js` | E309 |

| Workspace chrome：右栏参考/QA tabs、列表/阅读模式、只读差异、三栏拖拽与持久化 | `tests/test_chrome_layout.js`、`tests/test_hits_detail.js`、`tests/test_hits_view.js`、`electron/tests/workspace-contract.js` | dev 1100/1440/1920 截图；无真实数据读取 |
| Workspace 统一 QA + 当前原文干净/TM 统一差异 + 差异明细（E392：实时 QA 0ms 触发；与在飞 hits/detail 合并；相同结果不重写右栏；不触碰编辑器/术语高亮） | `tests/test_qa_view.js`、`tests/test_filter_runtime.js`、`tests/test_hits_view.js`、`tests/test_hits_detail.js`、`electron/tests/workspace-contract.js` | 离线行为 + 隔离 dev fixture 启动；真实 memoQ 手感待复测 |

| E397 Ctrl+R 重载连接标签：`updateDataSource` 先按 `workspaceSource` 更新 `memoQ 已连接/未连接` 与 offline 样式，再处理已从当前 index.html 删除的兼容 `#dataSource` 节点；恢复文档时不再错误停在未连接，且不重新引入加载成功 toast | `tests/test_workspace_connection_state.js` | PR #383；dev 真机 Ctrl+R（合成 2500 段测试文档） |
| E398 底部浮窗收敛：后台 bridge health 失败/超时/降级不 toast、不插调试按钮但仍阻断写入；自动更新失败/已是最新静默；文档就绪、确认成功/待处理、草稿选择等重复成功 toast 静默；核验失败/写回失败/冲突/动作阻断提示保留 | `tests/test_engine_events.js`、`tests/test_update_center.js`、`tests/test_engine_generation_guards.js`、`tests/test_quiet_notifications.js` | PR #384；dev 真机（合成测试文档） |

| E399 深段记忆视图/跳转回归 + 相似句自动计数 + dev bridge 新鲜度：切文档旧300行窗口不覆盖虚拟脚手架；boot/切换后目标段可见；相似句隐藏时仍更新徽标/候选；npm start prestart 重建握手 bundle，术语健康 ready | `tests/test_segment_window_race.js`、`tests/test_segment_memory.js`、`tests/test_similar_view.js`、`tests/test_bridge_build.js`、`tests/test_startup_motion.py`、`electron/tests/source-smoke.js` | PR #385；dev 合成文档深段切换/跳转、实际保存确认、实际添加测试术语；fresh boot 可见性 |

| E401 已删除语境卡片（UI、设置、既往译法聚合、样式、sidecar 旧规范化入口）；删除回归断言仅确认旧 DOM/字段不存在，不保留功能行为测试 | `electron/tests/workspace-contract.js`、`tests/test_ui_config.js`、`tests/test_hit_order_config.py`（均为删除回归）；`docs/SMOKE.md` 移除 N19/N20，`tests/test_smoke_matrix.py` 守剩余 22 项 | PR #387；最终 main `ccb27f1` 重建包隔离复验：语境 DOM/设置/函数/旧字段均不存在，设置/词典卡片与切文档正常 |
| E400 N7 过滤清除恢复过滤前选段（落点语义已由 E460 更新为保留取消筛选时选中的段） | `tests/test_filter_runtime.js` | PR #386；最终 main `ccb27f1` 重建包隔离复验；E460 起按 E460 落点语义验证 |
| E404 首次无登录态后打开带记忆段文档自动回工作区：jumpToRows/listRows 两种真实取行成功都触发宿主一次性收起；关闭“引擎自动关闭”设置时保持 Engine 可见，重新开启不追溯收起 | `electron/tests/host-contract.js`（testEngineAutoReturn，真实 main 片段 + 假定时器） | E404（待真机登录复测） |
| E405 译文含原文不存在的 tag：复用 QA 的 `tagForeign`/canonical 身份，仅给目标 Tag pill 加红色 `!` 警示、高亮与“原文不存在”的中文 title/aria；匹配原文的 target/source pill、仅多一份的非 foreign Tag 不标记；忽略/关闭/切段清除，Tag 规则重投影保留 | `tests/test_foreign_tag_hint.js`（真实 lint→QA→render→projection）、`tests/test_lint.js`、`tests/test_qa_view.js`、`tests/test_editor_render_guard.js` | E405（待真机复测） |

## 2026-12-26 单一语义路径与安全加固批次（E406–E442）

> 详细根因/红绿证据见 `docs/BUGS.md` 同批节、`docs/UNRELEASED.md` 的 E406–E442 详细记录、`docs/design/SECURITY_PRIVACY_AUDIT_2026-12-26.md`。全部为离线行为守卫通过；真机步骤见 `docs/SMOKE.md` 批次节。

| 不变量 | 守卫 | 状态 |
|---|---|---|
| E406 写回/确认成功与切行解耦：按 `_localEditSeq` 判 superseded，仍收尾事务；statusNote 只写当前行 | `tests/test_audit_write_path.js` | 离线通过，待真机 |
| E407 confirm ack 只接受当前 token/编辑代次；旧 ok/pending ack 不改状态、不清待核验、不动 pin | `tests/test_audit_write_path.js`；`tests/test_write_flow_guards.js`；`tests/test_confirm_settlement.js` | 离线通过，待真机 |
| E408 降级放行只消费一次（bulk/event/virtual/status-only/app 快照）；被 pin 阻塞不消费；本机写回自身降级仍放行 | `tests/test_audit_write_status.js`；`tests/test_audit_write_virtual_status.js`；`tests/test_auto_advance_focus.js`；`tests/test_engine_generation_guards.js` | 离线通过，待真机 |
| E409 loaded-status 刷新走真实 host、按快照行与文档代次停止，旧代次不排 status sync | `tests/test_audit_write_status.js` | 离线通过，待真机 |
| E410 保存草稿退出：非当前脏行由 tgtRuns 重建 tokens，恢复后 Tag/正文保留；无 runs 行仍可 null 回退 | `tests/test_audit_write_draft_tokens.js`；`tests/test_document_switch.js`；`tests/test_local_edit_state.js` | 离线通过，待真机 |
| E411 editor-input 写按行 wrapped runs；Tag nativeRef/#output/配对与草稿 token 跨渲染保留 | `tests/test_audit_editor_runs.js`；`tests/test_editor_input.js`；`tests/test_f9_insert.js` | 离线通过，待真机 |
| E412 锁定段 merge/delete/多行 TM insert 零修改 | `tests/test_audit_editor_locked_edit.js`；`tests/test_target_edit.js`；`tests/test_clipboard_e378.js` | 离线通过，待真机 |
| E413 含 Tag pill 行光标按完整文本 offset 往返/边界吸附 | `tests/test_audit_editor_caret_offset.js`；`tests/test_target_caret.js` | 离线通过，待真机 |
| E414 DOM 归属=generation+文档 URL：跨文档同 rowId 不继承 scroll/caret，同文档重绘/强制重载保留 | `tests/test_audit_editor_generation_scroll.js` | 离线通过，待真机 |
| E415 DOM-only 收编走 handle 单一事务（草稿/watchdog/待核验/状态/高亮/布局）；DOM 相同不误脏 | `tests/test_audit_editor_reconcile.js`；`tests/test_editor_input.js` | 离线通过，待真机 |
| E416 跨行选区插入（HTML/片段/Enter/纯文本）统一结构删除再插入；正反向/单行/折叠/locked 均覆盖 | `tests/test_audit_editor_multiline_paste.js`；`tests/test_audit_editor_linebreak.js`；`tests/test_clipboard_e378.js` | 离线通过，待真机 |
| E417–E418 sidecar 状态归一 canonical + 未知保留；缺/重 rowId fail-closed | `tests/test_audit_bridge_sidecar.py` | 离线通过，待真机 |
| E419–E422 rows/opaque 身份：分页按位置窗、字符串 rowId 保留、非数组失败不改状态、statuses 只允许全无 id 且等长位置兜底 | `tests/test_audit_bridge_rows.js` | 离线通过，待真机 |
| E423–E425 术语 entries/create/delete 信封与 HTTP/raw body 分类；在线任务缺 shape 显式失败 | `tests/test_audit_bridge_terms.js`；`tests/test_audit_bridge_tasks.js`；`tests/test_term_add_diagnostics.js` | 离线通过，待真机 |
| E426–E427 过滤态 locked 导航与过滤条件按 DOM 行删除 | `tests/test_audit_feature_filter.js` | 离线通过，待真机 |
| E428–E429 TM 空片段不误报失焦/不回落整句；inline assist 跨节点句尾标点 Range 完整 | `tests/test_audit_feature_hit_insert.js`；`tests/test_audit_feature_inline_assist.js` | 离线通过，待真机 |
| E430 个人词条改名撞名显式失败零修改，编辑浮窗保留提示；正常改名/同 term/legacy-only 保留 | `tests/test_audit_feature_assets_rename.js`；`tests/test_assets_core.js`；`tests/test_asset_capture.js` | 离线通过，待真机 |
| E402 相似句缓存等价性补充：tgt-only、就地源、对象替换、增删行、重排、缩语料后 cached==uncached | `tests/test_audit_feature_similar_cache.js` | 离线通过 |
| E431–E437 宿主/构建：告警背景清理、更新对话框/版本绑定/zip 准备与校验、SidecarClient error、injectId 代次、NET_LOG #BODY 脱敏 | `electron/tests/host-contract.js`；`packaging-contract.js`；`sidecar-client-contract.js`；`engine-event-order-contract.js` | Electron 15/15 PASS；待真机 |
| E438–E441 安全 P1：workspace 导航/弹窗、更新官方三元组绑定、Engine 受信 origin+sender/frame/type、sidecar 方法白名单与 cookie 方法移除 | `electron/tests/security-contract.js`；`electron/tests/host-contract.js` | Electron 15/15 PASS；待真机 |
| E442 TM 跳转：已加载窗口非当前弱匹配但 hit 有窗口外 explicit rowNo 时必须全文搜索 | `tests/test_filter_runtime.js`；`tests/test_hits_core.js` | 离线通过，待真机 |

## 2026-12-26 P2 隐私/诊断/资源上限收口（E443–E453，ADR-0033）

> 11 项全部离线行为通过、待真机；根因/红绿证据/待真机见 `docs/BUGS.md` 同节、`docs/UNRELEASED.md` E443–E453、`docs/design/SECURITY_PRIVACY_AUDIT_2026-12-26.md` 与 `docs/SMOKE.md` P2 节。

| 不变量 | 守卫 | 状态 |
|---|---|---|
| E443 会话 Cookie 提升只允许受信 memoQ host（配置/历史 origin 派生），第三方 SSO/OAuth 不续期；无 allowlist fail-closed | `electron/tests/session-cookies-contract.js` | 离线通过，待真机 |
| E444 日志结构脱敏项目/文档段（可读名/短 id→`<project>`/`<doc>`）+ GUID/hex/query/userinfo；`electron/log-redact.js` 纯模块与打包登记 | `electron/tests/log-redact-contract.js`、`host-contract.js` | 离线通过，待真机 |
| E445 本地文档/项目键 hash 化并兼容迁移；remember 默认 opt-out；关闭/forget 成功清 URL+记忆+项目规则且不删草稿；设置清除入口危险确认后含草稿 | `tests/test_audit_privacy_workspace.js`、`tests/test_audit_privacy_clear.js`、`tests/test_home_view.js`、`test_segment_memory.js`、`test_tag_profile.js`、`test_workspace_preferences.js`、`test_persistence_core.js`、`electron/tests/workspace-contract.js` | 离线通过，待真机/安装版迁移 |
| E446 workspace CSP（script self、无 unsafe-eval/内联脚本、connect none；style inline 受控）且 92 脚本/资源存在性 | `electron/tests/privacy-hardening-contract.js::testWorkspaceCsp` | 离线通过，待真实 Electron 启动 |
| E447 诊断 env：remote debug 仅未打包 loopback；ENGINE_INVOKE 仅安全 shape；DEBUG 文本/URL 脱敏；CAPTURE_WRITE 文档仅隔离/合成 | `electron/tests/privacy-hardening-contract.js::testDiagnosticEnv`、`electron/README.md` 断言 | 离线通过，待真机 |
| E448 bridge 事件默认无 pathname（显式 null 保留）、main 转发剥离 url/pathname doc、filterState.doc 不再返回真实路径 | `tests/test_audit_bridge_privacy.js`、`tests/test_bridge_ready_handshake.js`、`security-contract` 相关断言 | 离线通过，待真机 |
| E449 StarDict/JSON/个人库读取大小/解压/压缩比/条目上限与流式 gzip 拒绝炸弹；正常 Tomoshi 在限内；坏数据清晰错误且不覆盖原文件 | `tests/test_audit_bridge_dictionary_limits.py`、`tests/test_assets.py` | 离线通过，待真机 |
| E450 perf:log 固定 schema/数值布尔白名单，字符串/未知字段/正文丢弃；bad payload 不写 | `electron/tests/privacy-hardening-contract.js::testPerfLogSchema` | 离线通过，待真机 |
| E451 `host:capture` 任意路径写 PNG handler 已删除，preload 仍不暴露 capture | `electron/tests/privacy-hardening-contract.js::testCaptureHandlerRemoved` | 已删除，无需真机 |
| E452 certificate-error 日志只写 origin/subject 8 位稳定 hash（issuer/error/trusted 保留），无真实客户主机名 | `electron/tests/net-trust-contract.js`、`privacy-hardening-contract.js::testCertificateLogTags` | 离线通过，待真机 |
| E453 SERAPI_NET_LOG 默认无 body/#BODY；仅 `SERAPI_NET_LOG_BODY=1` opt-in 并结构脱敏+截断；文档不再承诺可直接贴 issue | `electron/tests/host-contract.js::testEngineBodyLogRedaction`、`privacy-hardening-contract.js::testBodyOptInDocs`、CONTRIBUTING/AGENT_CHECKLIST 断言 | 离线通过，待真机 |

## 2026-12-28 E458 清除筛选回原选段不得被在途整快照刷新覆盖

| 不变量 | 守卫 | 状态 |
|---|---|---|
| E458/E460 清除筛选保留取消时选中的段（筛选后用户选中的段，不再固定回筛选前段）；同文档整快照刷新在 `listRows`/`workspace.normalize` 等待期间捕获的旧命中 key 不得在快照安装时覆盖实时选中行；窗口守卫按实时选中 key 判断窗口是否可用 | `tests/test_filter_runtime.js` E458/E460 段（真实 app+filter-run：筛选前 200→NEEDLE 命中 240→选 240→清除与挂起 normalize 强制刷新后仍 240）、`tests/test_engine_generation_guards.js::selectionChangedDuringSnapshotRefreshWins`、`tests/test_filter_run.js::clearKeepsSelectedFilteredRow`；先红后绿 | 离线/合成通过；真实 memoQ 待复测 |

## 2026-12-27 E457 settings-actions 必须注入 storage（安装版清理入口/settings 持久化）

| 不变量 | 守卫 | 状态 |
|---|---|---|
| E457 `boot-glue.js` 创建 `SerapiSettingsActions` 控制器时必须注入 `storage: localStorage`；确认“清除本机文档痕迹”删除 `serapi:draft:*` 与项目 Tag 规则并清段记忆，取消不改变；settings 分区、TB detail 偏好可正常持久化 | `tests/test_audit_privacy_clear.js`（boot-glue settings-actions factory 实参断言，先红后绿；settings 清理行为） | 离线通过；真实已安装 2.5.6 pre-fix 复现，2.5.7 重建安装包复测见 release PR/SMOKE_RESULTS |

## 2026-12-27 E456 未挂载 Engine view 的保存也必须标记 stale（E455 残余盲区）

| 不变量 | 守卫 | 状态 |
|---|---|---|
| E456 `writeSegment` 直接写成功后无论 view 是否挂载都发 `row-view-stale`；未挂载/后台重载写入后，下一次 workspace 重载或 Engine 显示会只读刷新，`readSegment` 不再返回旧标记；单 PUT/不 dispatch/不改变写回协议仍成立 | `tests/test_direct_write.js`（未挂载与挂载 stale 断言，先红后绿）、`tests/test_audit_bridge_privacy.js`、`tests/test_audit_write_path.js`、`electron/tests/security-contract.js::testWorkspaceReloadRevivesStaleEngineView` | 离线通过；2.5.6 打包版 pre-fix 复现，重建包复测见 release PR/SMOKE_RESULTS；安装版待复测 |

## 2026-12-26 E455 workspace 重载与 stale Engine 视图一致性（E381 边界）

| 不变量 | 守卫 | 状态 |
|---|---|---|
| E455 直接写行使 Engine 视图 stale 后，workspace 每次重载在 `did-finish-load` 时经既有 `reloadEngineNow` 刷新隐藏的 stale Engine；视图新鲜时 no-op；不改变写回、存储与 IPC | `electron/tests/security-contract.js::testWorkspaceReloadRevivesStaleEngineView` | 离线先红后绿；真实 dev 主进程重启后复测通过（保存→重载后 model/DOM/listRows 保留新标记，清理后回 baseline）；安装版待复测 |

## 2026-12-26 E454 跨行粘贴撤销与 render custody（ADR-0032 单一权威路径）

| 不变量 | 守卫 | 状态 |
|---|---|---|
| E454 程序化模型恢复（target undo）的 render 明确 model 权威：`renderEditor(seg,{skipReconcile:true})` 跳过 DOM custody reconcile；常规 input/focusout reconcile 不变；跨行粘贴后 Ctrl+Z 恢复 pre-delete 文本/DOM 而不是被旧 DOM 回滚 | `tests/test_editor_render_guard.js`（skipReconcile）、`tests/test_target_edit.js`（undo route flags）、`tests/test_audit_editor_multiline_paste.js`、`tests/test_audit_editor_reconcile.js` | 离线通过；dev 测试文档修复后复测通过；安装版/物理输入待复测 |

## 历史

- [完整功能守卫索引归档](archive/feature-guard/FEATURE_GUARD_INDEX_2026-12-08.md)
- 新增/修改守卫仍按 `AGENTS.md` 在同一 PR 更新本文件。

| 详情设置/深色 diff/相似句默认 | 13–20px 设置、低饱和 diff、默认 600px、延迟刷新不抢 caret | `tests/test_ui_config.js`、`test_auto_advance_focus.js` | E257 |

| 跨 text node 术语高亮 | 符号 + `.font-latin` 分节点仍能命中 | `tests/test_term_highlight_cross_node.js`、`tests/test_term_highlight.js` | E258 |

| 选段立即发 hits | 不等待 readSegment/normalize 详情 | `tests/test_hits_select_start.js` | E258 |

| 切段刷新/高亮稳定性 | 选段只发一次 hits，ambient/失败 detail 不重复重绘 | `tests/test_hits_select_start.js`、`tests/test_stable_redraw.js` | E259 |

| 冷启动/切段 hits 退出 | 残留 loading key/Engine API 超时 | `tests/test_hits_select_start.js`；E260 |

| R2 行写回 | 已确认行文本差异必须允许写回，不依赖易丢的 _userEdited | `electron/tests/workspace-contract.js` | E261 |
| 网页端实时刷新 | Engine input/状态变化触发 row-content refresh | `tests/test_bridge_bundle.js`、`tests/test_bridge_contract.js` | E262 |
| 长文档术语检测 | TM/TB 请求显式使用 rowId，不按 DOM rowNo 回退 | `tests/test_hits_prefetch.js` | E263 |
| Tag 规则两层模型（全局播种 `mq:ch` + 项目覆盖/禁用）、display 条件具体身份绑定、点 pill 命中编辑原层/未命中按具体身份新增、旧全局规则一次性自动迁移 | `tests/test_tag_profile.js`；workspace-contract | E278 |
| emoji/非 BMP 字符写回（UTF-16 码元拆分 symbol，服务端 UInt16 约束） | `tests/test_newline_write_attrs.js`；bridge bundle | E279 |
| Ctrl+A 全选删除折叠为单一空行（覆盖全部行才触发，部分选择保行；根端点 range 解析 + Ctrl+A 门锚点回退） | `tests/test_target_edit.js`、`tests/test_editor_actions.js` | E279 |
| 草稿恢复保护标志（restoreDraft 置 `_dirty/_userEdited`/`_localEditSeq`，恢复行对轮询与补丁路径可见） | `tests/test_draft_restore_guards.py`（源码守卫）+ `tests/test_persistence_core.js` | E280 |
| baseTgt 基线（`_serverTgt` 未定义拒绝落盘；详情晚到 localEditing 分支补记基线） | `tests/test_persistence_core.js`、`tests/test_segment_detail.js` | E280 |
| 虚拟补丁路径跳过脏行（`seg._dirty/_userEdited` 不接受服务器投影覆盖） | `tests/test_draft_restore_guards.py`（源码守卫） | E280 |
| 段列表滚动条在 0% 玻璃/任意壁纸可见（E393）：主题派生 track/thumb、11px 命中区、悬停/拖动分级、gutter stable；不混用标准 scrollbar 属性 | `tests/test_segment_list_perf.js`（结构/稳定视觉 token）；隔离 dev 合成列表/壁纸截图 | E393（真实壁纸/安装版目检待复测） |
| 段列表相似度随 TM 插入/保存/单行刷新更新（E394）：虚拟补丁复制 `tmRate`；rate-only 单行刷新；`applyRemoteSegment` rate-only；TM 命中乐观采用 hit match rate（TB/失败/非法不动），Engine 值为权威 | `tests/test_engine_generation_guards.js`、`tests/test_row_refresh.js`、`tests/test_hit_insert.js` | E394（离线通过；真实 memoQ 待复测） |
| 壁纸清晰度 / 清晰模式 / 柔和毛玻璃预设（E395）：壁纸去模糊、满饱和、取消 1.02 放大；清晰模式减弱非零阅读遮罩并保留不透明度；快速预设保留 fit/edgeOnly；`clearMode` 默认关闭/读取/持久化/无图不加 class | `tests/test_window_background.js`、`tests/test_settings_actions.js`；隔离 dev 合成明暗壁纸 × 浅深主题截图 | E395（离线通过；真实壁纸/安装版待复测） |
| 个人词典管理与优先级（E396）：完整词典以工作区个人库为权威；状态为独立 pill（含资产面板），不混入释义；编辑复用捕获浮窗并刷新；旧 `personal.json` 一次性合并本地状态优先 + sidecar 镜像；`dictionary.add` 转发/校验 status；资产面板删除走 core；`dict_personal_first` 默认开/关闭后普通词典优先（完整词典 + 卡片） | `tests/test_dictionary_view.js`、`test_assets_core.js`、`test_asset_capture.js`、`test_assets_panel.js`、`test_assets.py`、`test_hit_order_config.py`、`test_ui_config.js`、`test_settings_view.js`、`test_settings_actions.js`、`test_dictionary_view.py`；隔离 dev 合成个人词条/浮窗/设置开关 | E396（离线通过；真实安装版个人库/迁移待复测） |
| 确认未收敛提示草稿联动（not-confirmed 且该段存在本地草稿时明示恢复路径） | `tests/test_draft_restore_guards.py`（源码守卫） | E280 |
| 编辑器确定性滚动：reveal 兜底到覆盖层行元素（focusTargetLine/placeCaretInTarget/F9）；renderEditor 同段重渲染保留 scrollTop；输入路径 stabilizeCaretViewport（可见恢复 scrollTop、出视口最小 reveal）；程序聚焦 preventScroll；`.code-scroll` 禁用原生 scroll anchoring | 行为：`tests/test_editor_render_guard.js`、`tests/test_editor_insert.js`、`tests/test_target_caret.js`、`tests/test_editor_input.js`、`tests/test_e281_caret_scroll.py`（F9 reveal 兜底：无 `.code-row` 时回退 target，有祖先时用 code-row）；接线/结构：`stabilizeCaretViewport` 注入与 `overflow-anchor` 保留项 | E281 |
| 模块接线契约：app.js 每个 `Serapi*.create({...})` 调用点不得重复键；模块 create 体内消费的非可选 deps 必须显式传入（拦截 #168 的 `$, $, esc` 同类笔误） | `electron/tests/module-wiring-contract.js` | E296 |
| 草稿 = 崩溃日志，只显式恢复：detail 到达绝不自动恢复；可恢复差异挂 `_draftPending` 弹三态对话框（恢复/丢弃/稍后），逐行比对差异高亮；`planDraftRestore` 冲突返回完整载荷；恢复应用带 E280 编辑保护门标记 | `tests/test_draft_restore_guards.py`（标记断言迁至 applyDraftPayload）、`tests/test_row_switch_orchestrator.js`（markDraftPending dep 桩）；E298 dev CDP 端到端 PASS | E298 |
| 渲染前 DOM→model 收编的监护域：只有同段 DOM（`#editorKey` 等于当前段 key）且 model 自上次渲染未变时才收编；程序化编辑（Enter/合并/撤销/清空/复制原文/采用相似句/多行插入）与远端/detail 更新以 model 为权威，避免跨段串文与旧 DOM 回滚新行 | `tests/test_editor_render_guard.js`（旧代码 FAIL / 修复后 PASS）；E299 dev CDP 修复前 FAIL / 修复后 PASS | E299 |
| Tag pill 长文本只限显示正文：非闭合 Tag 长显 32 / 短显 8 Unicode 字符加 `…`，title/data-label 保留完整标签；闭合 Tag 完整身份与 hidden 规则缩写不改；token/复制/写回不变 | `tests/test_tag_label_limit.js`；E300 待真机/构建目检 | E300 |
| 目标编辑器折行内所有视觉行上下键显式用 DOM hit-test 落点（Chromium 原生会跳过只含非编辑 pill 的视觉行并跳到后文行）；落点后记住目标视觉行与 x，鼠标行首点击/Home 后也记录，避免软换行 DOM offset 的 Range rect 归上一行导致下一键横向跳；首/末视觉行再走跨目标行/段边界；程序化纯 Tag 行 atStart 落点修正；空行/元素级 0x0 range 用目标行内内容左界与前子节点右界补视觉 x，不再用含 pill 文本的 Range offset | 行为：`tests/test_target_caret.js`（视觉行 hit-test/x 亲和/pointer+Home 提示/跨行 focusLineAtX/ArrowDown-up handler）；接线：`tests/test_e301_arrow_caret.py`（panels deps 注入）；E301 dev/安装版只读复测通过，待真机 | E301 |
| 按文档记住上次所在段（Q1–Q17）：本机 localStorage `serapi:lastSegmentByDocument` 存 `doc→{no,key}`；选段/自动前进/跳转记录，启动与文档切换加载后恢复；筛选不可见回退首可见并保留旧值，身份不符清理，首批暂态 total 保留并退避重试；虚拟未加载先加载；实际恢复且未锁定才首行行首聚焦，锁定只选不聚焦；草稿沿用三态；与“记住上次文档”开关联动，关闭清空；程序化聚焦先聚焦 contenteditable 根并在同段重绘后恢复 | `tests/test_segment_memory.js`；E302 dev 自测通过，待真机 | E302 |
| 文档切换事务（ADR-0014/E303）：事务从导航前登记目标任务与任务列表权威 total 开始；engine-sync 持有只读切换锁与 document generation，任务选择器提交前不关闭；segment-select 只消费闸门，事务期间拒绝旧列表/键盘/程序化新选择但允许内部恢复，跳转入口不得绕过闸门或残留 jump lock；虚拟块/远端行补丁响应用 generation 隔离；目标已由 document-opened 自动刷新安装时不重复 listRows；同文档重选仍强制一次刷新，但事务失败/超时不提交半新半旧内容 | `tests/test_document_switch.js`、`tests/test_segment_memory.js`、`tests/test_jump_dialog.js`、`tests/test_virtual_block_generation.js`、`tests/test_engine_generation_guards.js`；E303 dev 通过，待真机 | E303 |
| 保存后拒绝事务（ADR-0019）：dirty/异文先走普通写回并取得明确成功结果，保存失败/策略阻止/不确定零拒绝；拒绝用与写回相同的显式 rowId + 重试 token，等真实 row-action-result 才投影 rejected/清 dirty/自动前进；写成功拒绝失败保留已保存正文不冒充拒绝；提交中防重复快捷键，后到新编辑保留；拒绝也走 WritePolicy | `tests/test_reject_transaction.js`、`tests/test_new_editor_actions.js`、`tests/test_write_flow_guards.js`、`electron/tests/workspace-contract.js` | E326（离线，待真机） |
| 确认 watchdog 生命周期（ADR-0019/E327）：同段后续显式编辑/保存/拒绝/再确认作废或替换旧确认事务；迟到/旧 token 回执不判失败；确认后立即拒绝不报“未收敛”；只有无后续用户动作仍未 confirmed/文本不一致才告警 | `tests/test_reject_transaction.js`、`tests/test_confirm_coordinator.js`、`tests/test_write_flow_guards.js` | E327（离线，待真机） |
| inline assist V3-lite 纯核心（ADR-0018/E328）：换行软空白的句元；保序 `1:1/1:N/N:1/N:M` 对齐组与置信拒绝；合句组必须整组源句命中；模糊只做确定性字面相似（数字/变量字面相等、最短长度、仅已输入前缀）；后段仅前缀续写并标状态；排序直接精确 > TM 精确 > 推断精确 > 模糊；`sentenceTail` 纯文本尾部范围 | `tests/test_inline_assist_v3_core.js`、`tests/test_inline_assist_v3_eval.js`、`scripts/eval_inline_assist_v3.mjs`（13 条合成，0 误报） | E328（离线，待真机） |
| inline assist V3-lite 控制器：首次进入译文才批量只读全文快照（仅内存/同代一次，不自动定时重扫）；未加载全文旧段复用；Tab 前按 rowId 只读校验/失配取消；合拆句整组 tokens 插入走既有映射；纯文本单句目标组“Tab 替换句尾”只删到当前目标句末（含标点）且可撤销；ghost 遮正文时降级紧凑徽标 + 状态栏预览 | `tests/test_inline_assist_v3.js`、`tests/test_inline_assist.js`、`tests/test_filter_runtime.js` | E328（离线；dev 续写正例通过，待安装版） |
| inline assist V3-lite 快照内存与真实行适配（E329/E330/E331）：切文档立即丢旧代次；`scanRows(count,start)` 只取256行页，不触发 filter 全文归一化缓存/不保留 raw rows；逐页适配后按96行块构建并清空旧页，只保留紧凑 entries/byRow；raw 扁平 runs 经 `runsFor` 适配后再建索引/校验；`scanPage` 用 total 夹紧末页避免越过文档尾500；`refreshRow` 按 byRow 单行替换 | `tests/test_inline_assist_v3_memory.js`、`tests/test_rows_scan.js`、`tests/test_inline_assist_v3.js`、`tests/test_inline_assist_v3_core.js` | E329/E330/E331（dev 复测通过，待安装版） |
| 整体文档切换内存/性能（E332）：docChanged 期间保持旧虚拟窗口直到 replacement snapshot；虚拟窗口高度测量合并 rAF、批读后批量写、最多一次修正且无 render→measure 循环；preview 上下文 O(1) rowNo map、previewRows 仅保留 maxLen/previewTextLines；目标编辑器 natural heights 全批读后统一写回 | `tests/test_segment_list_perf.js`、`tests/test_workspace_perf_guards.js`、`tests/test_filter_runtime.js`、`tests/test_editor_render_guard.js`、`tests/test_virtual_block_generation.js` | E332（dev 复测通过主方向；反向切换残余待优化，安装版待测） |
| E333 文档切换视图/进度：无记忆文档回退首段时清旧列表 scrollTop/虚拟锚点与滚动时间；新文档主动刷新页头/进度；page-meta 按当前文档URL识别切换、清旧 nativeProgress 并强制刷新；rowMeta 迟到响应按请求文档丢弃 | `tests/test_page_meta_progress.js`、`tests/test_segment_list_perf.js`、`tests/test_workspace_perf_guards.js` | E333（dev 通过，待安装版） |
| E334 跨文档状态与迟到异步加固：local-edit-state 不跨文档 restore；草稿 key 含文档身份；save single-flight + localSeq/generation stale 防覆盖；confirm token/rowId/dirty ack 校验；reject/watchdog generation 失效；filter preflight seq；virtual load URL gate；preview request token+generation；nativeProgress generation；adapter schema v1 写回门 | `tests/test_persistence_core.js`、`tests/test_write_flow_guards.js`、`tests/test_engine_events.js`、`tests/test_confirm_coordinator.js`、`tests/test_workspace_perf_guards.js`、`tests/test_capabilities.js`、`tests/test_filter_runtime.js`、`tests/test_virtual_block_generation.js`、`tests/test_page_meta_progress.js` | E334（离线通过，待 dev/安装版） |
| E335 app.js 只接线第一刀：limit 快照/超限提示迁 editor-render，weightedLength 归 tag-render，Tag pill→规则编辑迁 tag-profile-ui；app 预算降至 4,318，新增 legacy 函数最大行数 allowlist（新顶层函数只允许一行 delegate） | `tests/test_app_wiring_only.py`、`tests/test_editor_render_guard.js`、`tests/test_tag_label_limit.js`、`electron/tests/workspace-contract.js` | E335（行为保持，离线通过） |
| E336 inline-assist 失败即关闭：hidden ghost 不 active/不消费 Tab；async verify 后重新校验完整上下文；V3 Tag-aware source/target token signature | `tests/test_inline_assist.js`、`tests/test_inline_assist_v3.js`、既有 v3 core/eval/memory | E336（离线通过，待真实 Electron 几何/慢 verify） |
| E337 autosave 模型快照：程序化改写传入新 model lines/tokens，copySource 补排草稿，不读旧 DOM | `tests/test_autosave_manager.js`、`electron/tests/workspace-contract.js` | E337（离线通过） |
| E338 status-sync 在途队列 + 术语 envelope：in-flight 不消费 pending ids 并重试；HTTP/Session/Success/Value.Result 统一校验；移除 term raw body 日志 | `tests/test_term_quick_add_new.js`、`tests/test_term_quick_add.js`、`tests/test_term_add_diagnostics.js`、`tests/test_filter_runtime.js`、bridge contracts | E338（离线通过，待真机 envelope） |
| E339 V3 freshness：首次写回补 empty-row entry，清空移除，成功写/远端更新刷新，切文档立即丢 snapshot | `tests/test_inline_assist_v3.js`、inline-assist runtime/contract | E339（离线通过） |
| E340 confirm 状态别名：r1Confirmed/r2Confirmed 与 reviewer1/2 映射一致 | `tests/test_status_vocabulary.js`、`tests/test_new_editor_actions.js` | E340（离线通过） |
| E341 preview namespace/TTL：translationBase helper；done cache 5 分钟失效 | `tests/test_preview_context.js`、bridge contracts | E341（离线通过） |
| E342 filter 显式完整性/非法 rowId fail-closed；preview data-kind hint；真机 dev 2500行状态/过滤/preview取数 | `tests/test_new_editor_filter.js`、`tests/test_preview_context.js`、SMOKE E342 | E342（真机只读取样+离线通过） |
| E343 uiConfig 原地更新保持 owner 引用（TM replace 模式）；applyRemoteSegment 禁止 stale DOM status 降级 canonical server status | `tests/test_ui_config.js`、`tests/test_engine_generation_guards.js`、`tests/test_hit_insert.js`、SMOKE E343 | E343（根因真机 + 离线通过） |
| E344 定向 status event 非授权降级走验证，不覆盖 canonical status；真机抖动消失 | `tests/test_filter_runtime.js`、`tests/test_engine_generation_guards.js`、SMOKE E344 | E344（真机验证） |
| E345 preview fetch 12s 超时 + 同 token 自动重试一次，防 pending 永久卡段信息 | `tests/test_preview_context.js`、bridge contracts、SMOKE E345 | E345（离线通过，待复测） |
| E346 虚拟占位行用 dense rowNo-1 参与 status 批量刷新与匹配，大文档2500行可收敛 | `tests/test_filter_runtime.js`、`tests/test_engine_generation_guards.js`、SMOKE E346 | E346（真机验证） |
| E348 ADR-0020 confirm pending 不成功/不删草稿；终态成功才清；失败保留可恢复草稿 | `tests/test_write_flow_guards.js`、SMOKE E348（待） | E348（离线通过，待真机） |
| E349 canonical docKey/generation；URL 别名不升代；draft v3 hash + v2 读迁移 | `tests/test_persistence_core.js`、`tests/test_engine_generation_guards.js`、`tests/test_filter_runtime.js`、SMOKE E349（待） | E349（离线通过，待真机） |
| E350 ADR-0022 阶段1：rows_store opaque string rowId/normalize/denseRowNo，前导零与 adapter rowNo | `tests/test_rows_store.js` | E350（阶段1离线通过） |
| E361 复杂行 view lookup bounded budget(>400 nodes)与写回正确对象 | `tests/test_adapter_contract.js`、SMOKE E361 真机 | E361 |
| E368 连接页返回（按钮/Esc/Ctrl+Shift+W）与 TM 折叠详情默认高度 | `tests/test_home_view.js`；`tests/test_hits_view.js`；workspace-contract | E368 dev 实测（Esc/按钮）；真实 OS 快捷键待复测 |
| E369 内置 ja-zh-thesaurus、旧个人库路径迁移、Tomoshi 安装器可选页（常用词库部分已由 E373 移除） | `tests/test_assets.py`、`tests/test_userdata_migration.py`、`tests/test_packaging.py`、`tests/test_release_ready.py`、`electron/tests/packaging-contract.js` | E369（dev/构建）；安装器 UI 待真机 |
| E372 完整词典弹层：全部来源/全部词条、加载/空/错、长释义展开、无编号中性来源、玻璃材质同步 | `tests/test_dictionary_view.js`、`tests/test_dictionary_view.py`、`electron/tests/workspace-contract.js`、`electron/tests/packaging-contract.js`、SMOKE E372 | dev live + 运行时 harness；18:11 安装版 + 用户确认真机冒烟证据齐全 |
| E373 只留 Tomoshi 可选词典：移除随包常用词库；安装页/更新弹层默认不勾选；旧版/静默更新不强制安装 | `tests/test_assets.py`、`tests/test_packaging.py`、`tests/test_release_ready.py`、`electron/tests/packaging-contract.js`、`tests/test_update_overlay.js`、SMOKE E373 | 契约+构建+侧车实测；18:11 安装版 + 用户确认真机冒烟证据齐全 |
| E370 静默更新可选 Tomoshi、可选页页头独立、安装器 per-user 误报边界 | `tests/test_update_overlay.js`、`electron/tests/packaging-contract.js`、`electron/tests/workspace-contract.js`、`docs/SMOKE.md` E370 | 更新链路/静默安装通过；完整 GUI 三路径待复测 |
| E371 安装版 sidecar 随包更新与词典查询恢复（旧版自动补装已由 E373 撤销） | `electron/tests/packaging-contract.js`、`tests/test_update_overlay.js`、`docs/SMOKE.md` E371 | 安装版 sidecar RPC 通过；强制补装已移除 |
| E374 浅色柔和档只加深原文（不动译文/标题/高对比）；Ctrl+K 搜索栏三列等宽严格居中 | `tests/test_ui_contrast_search.py`、`electron/tests/workspace-contract.js`、SMOKE E374 | 浏览器几何/计算色 + 契约；18:11 安装版 + 用户确认真机冒烟证据齐全 |
| E375 release workflow 发布说明路径修正（`docs/release/RELEASE_$ver.md`） | `tests/test_release_workflow.py`、release workflow run | 重打 tag 后 workflow 通过；v2.5.1 Release 已发布 |
| E379 单字中文术语高亮：TB 命中单字 Han（常见/扩展 A/兼容/增补平面）进入 CSS Custom Highlight；单字母/数字/标点/空白/非 Han 单字符仍排除；多字、去重、最长优先、每侧 80 条上限不变 | `tests/test_term_highlight.js`、`tests/test_term_highlight_cross_node.js`、`tests/test_term_overlap_index.js`、SMOKE E379 | 离线单测 + fake DOM apply 通过；真实应用/安装版待真机 |
| E378 编辑器单列复制/跨行 Tag 剪贴板/目的地校验粘贴：复制只取所选列（排除行号/网格/另一列/右侧统计）；跨行保留普通与换行 Tag 身份；跨列→纯文本 + hint；粘贴按当前原文绑定 Tag（未匹配跳过并计数、换行 Tag 无模板退化纯换行）；自包含 v2 payload（MIME + HTML metadata），无内存缓存/失焦清空；粘贴后右侧行列统计刷新 | `tests/test_clipboard_e378.js`、`electron/tests/workspace-contract.js` | E378（离线/dev 通过；安装版待真机） |
| E377 虚拟列表周期 `listRows` 补丁状态单调（P0-05 相邻）：已确认/已审校行不被滞后行缓存降回已编辑；被拦下的低状态走既有 `scheduleStatusVerification` 只读双源校验；`statusDowngradeAllowed` 本机写回放行与无 `rowStatuses` 旧适配器语义保留；正文/锁定/字数更新仍应用；`app.js` 仅两行依赖接线 | `tests/test_engine_generation_guards.js`、`electron/tests/module-wiring-contract.js`、SMOKE E377 | E377（离线通过，待真机） |
| E376 启动幕布（纸幕/墨玉，缓存主题首帧）+ 主页→工作区 280/360ms 转场 + 右栏参考/QA 页签指示条/面板淡入 | `tests/test_startup_motion.py`、`tests/test_home_view.js`、`tests/test_chrome_layout.js`、`tests/test_ui_config.js`、`tests/test_motion_spec.py`、SMOKE E376 | dev Electron 启动时间线/主题/指示条通过；主页→工作区单测通过；安装版待真机 |
| E380 初始标点高亮：detail 加载中不画临时 pass（防闪）；detail 成功 `renderEditor` 后重排；detail 失败保留已渲染正文 / 本地编辑期间 detail 到达时 `_detailLoading` 清除后补发一次共享高亮；缓存/reselect 正常；单 rAF 合并 + 35ms 去抖 + IME guard，无第二绘制通道 | `tests/test_punctuation_initial_highlight.js`（真实 segment-detail/term-highlight/punctuation-view + fake DOM 定时器/rAF 生命周期与调度守卫）、`tests/test_punctuation_view.js`、`tests/test_segment_detail.js`、`tests/test_row_switch_orchestrator.js`、`tests/test_hits_select_start.js`、`electron/tests/workspace-contract.js`、SMOKE E380 | 离线 fake DOM + 隔离 fixture 通过；真实应用/安装版待真机 |
| E381 确认写回单通道 + 确认后静默核验（A+C，ADR-0028）：`writeSegment` 永不 dispatch memoQ 活 ProseMirror，挂载 view 也只读（flags/源 mq:ch output），所有写回统一 rowId PUT 一次并 `direct:true`；写时 view 已挂载则发 `row-view-stale`，main 仅在下次显示 Engine 时只读重载。确认成功 ack 不再立即清草稿/报成功：`_confirmSettling` 保留 draft/dirty 与 pin；6.5 s 静默后连续两次 `rowStatuses` ≥ ack 等级才 `onSettled` 清草稿并报「已核验」；低于则 `onRegressed` 投影真实状态、保留草稿、`_confirmFailed`、提示「确认未落地」，零自动重确认；新编辑/代次/读空分别作废或失败。要求 `tests/test_direct_write.js`（挂载 view 零 writeView/单 PUT/`row-view-stale`+main 静态契约）、`tests/test_newline_write_attrs.js`、`tests/test_confirm_settlement.js`、`tests/test_write_flow_guards.js`、`tests/test_new_editor_actions.js`、`tests/test_engine_generation_guards.js`、`electron/tests/*`、SMOKE E381 | E381（离线 181/181 + Electron 12/12；真实 dev 挂载/未挂载对照通过：单 PUT、R2+草稿约 7.7 s → 已核验、20 s 无回退；Engine 显示后约 4 s 只读刷新）；安装版 2.5.3 真机关键路径通过（1 次 PUT+确认、1.46s 待核验→9.13s 已核验、33s 不回退、落库回读；见 SMOKE_RESULTS） |
| E382 Windows 默认跟随 Electron GPU 合成 + 显式软件回退（ADR-0029）：取消 win32 无条件 `disableHardwareAcceleration`，默认交回 Electron/Chromium；仅 `SERAPI_DISABLE_HW_ACCEL=1` 或 `--disable-gpu` 强制软件渲染（`electron/gpu-policy.js`）；不弹窗、不加设置/状态 UI、不采样 FPS、不改 OS 设置、不改 E376 动效/视觉。要求 `tests/test_gpu_compositing.js`（策略/静态/打包/账本）、`tests/test_startup_motion.py`、`electron/tests/packaging-contract.js`、SMOKE E382 | dev 合成 fixture 默认路径：启动幕布 91–93fps / 揭开 100fps、0 长帧；3 行主页进入 90.7fps；显式关闭回 WARP；安装版 2.5.3 真机默认 GPU/显式关闭通过（真实 2500 段启动 56–72fps、揭开 84.5–96.4fps，少量长帧；见 SMOKE_RESULTS） |
| E383 确认核验提速 + 待核验徽标（ADR-0030，修订 ADR-0028 §B）：bridge ack 仍要求连续两次 confirmed 整行读回（首次 poll 250→0ms、间隔 350→200ms）；coordinator ack 后立即单次只读 `rowStatuses` ≥ ack 等级即结算，低于回退、读空失败、新编辑/代次取消，零重确认/补写；确认受理即 `_confirmSettling`：列表「待核验」替代「草稿」、`targetState` 加 `· 待核验`；结算清徽标/草稿，回退/失败/新编辑/新保存退回草稿；核验前后不重建正文。要求 `tests/test_confirm_settlement.js`、`tests/test_new_editor_actions.js`（两次读回+后置 refresh）、`tests/test_write_flow_guards.js`、`tests/test_confirm_badge_e383.js`、`electron/tests/*`、SMOKE E383 | 离线通过（见 UNRELEASED）；真实 dev/安装版待真机 |
| E384 Ctrl+X 剪切接入 E378 自包含剪贴板协议（ADR-0030）：`cut` 与 `copy` 共用列裁剪/`buildPayload`，写 plain/html/MIME；仅可编辑译文选区 `preventDefault` + `execCommand("delete")` 走原生 input；只读原文、mixed、锁定段只复制不删除（mixed 仅纯文本并提示未删除）；`execCommand` 失败保留 payload 并提示按复制处理；E378 copy/paste 绑定/跳过不变。要求 `tests/test_clipboard_e378.js`（真实 target-selection DOM 事件行为：copy/cut MIME、mixed 提示、准备/跳过、execCommand 失败等）、`electron/tests/workspace-contract.js`、SMOKE E384 | fixture 实测通过；真实 memoQ/安装版待真机 |
| E385 重开/恢复/切换文档首个窗口直接定位记忆段（根治，非遮罩延迟显示）：`rememberedRowForDocument(doc)` 读取记忆 `{no,key}`；`engine-sync` 在首个 snapshot 前 `jumpToRows(no)` 原子取回记忆段中心窗口（校验 payload 含目标行），`loadEngineSnapshot` 走 `readInitialRowsForDocument()`；规范化后 `snapshot.current`=记忆段（no+key 校验），`enableVirtualRows` 扩脚手架按段号保留当前行；`restoreRememberedRow` 在首次列表/编辑器渲染之前完成，暂态首窗/缺块先 key 校验预取，失败回落既有 pending restore；`jumpToRows` 不可用/失败回退 listRows 首窗。要求 `tests/test_engine_generation_guards.js`（jump 先于 listRows、首 snapshot 目标窗口/current=记忆段、restore 先于首渲染、失败回退、boot 路径）、`tests/test_segment_memory.js`（暂态 total 预取恢复）、`tests/test_workspace_perf_guards.js`、`tests/test_virtual_block_generation.js`、`electron/tests/*`、SMOKE E385 | fixture 2500 段记忆 1040 E2E 通过（首可见 active=1040）；真实 memoQ/安装版待验证 |
| E386 确认后核验/状态刷新不重建编辑器 + 原文可拖选（2026-12-25）：同文档 `listRows` 轮询按 raw/live 内容比较，仅 status/rate 变化时原位投影（不 `applySnapshot`/不 `renderEditor`/不重读 detail；新确认当前段仍刷新右栏 TM/TB）；`row-changed` 不再排 detail/全量刷新；确认不再为 pending 状态重绘（含末行）；自动前进 focus recovery 遇 pointerdown 让位；`renderEditor` 在 contenteditable root 持焦时按 selection anchor 恢复 caret；状态原位投影统一 `normalizeStatus`（修 raw `partiallyEdited` 失色） | `tests/test_engine_generation_guards.js`（`periodicStatusOnlyRefreshKeepsLiveEditor`）、`tests/test_write_flow_guards.js`（`confirmedLastRowDoesNotRebuildTheEditor`）、`tests/test_engine_events.js`（row-changed）、`tests/test_segment_memory.js`（pointerdown/repaint focus recovery）、`tests/test_editor_render_guard.js`（root-focus caret）、`electron/tests/*`、SMOKE E386 | 离线 183/183 + Electron 12/12 + check_arch PASS；隔离 fixture 确认后 0 次后置重建/光标保持、原文首次拖选成功；真实 memoQ/安装版待验证 |
| E387 完整词典浮窗搜索栏（2026-12-25，A/workspace-dictionary）：默认值优先当前编辑器选区，其次 selectionchange 记住的最近编辑区选区（点击收选区竞态仍保留）、卡片词/currentLookupWord；`openForWord` 同步输入框并复用既有 dictionary.query + renderResult/renderEmpty；Enter/表单同一 submitSearch，IME Enter 不查询，空提交提示；打开输入框聚焦 caret 末尾、重复搜索保持焦点；Tab trap 含 input | `tests/test_dictionary_view.js`（行为 harness）、`tests/test_dictionary_view.py`（目标 token）、`electron/tests/*`、SMOKE E387 | 离线行为/契约通过 + 隔离 Electron fixture 实测；真实 memoQ/安装版待验证 |
| E388 quick-add 空响应体诊断（A/terms_api）：HTTP 失败且无显式服务端消息时，空 409 → `术语已存在`、其余 → `HTTP <status>` 且 body 为空追加 ` · 空响应体`；显式 ErrorMessage/ErrorDetails 与 HTTP 200 业务错误保持原样；日志不变且无 raw body/query | `tests/test_term_add_diagnostics.js`（行为，修复前失败/修复后通过）、SMOKE E252 | 离线行为通过；真实 memoQ 合成文档成功路径 + 页面响应注错 5/5；自然空响应/409 待复现 |
