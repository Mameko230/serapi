# P0 守卫索引

> 用途：把 `docs/MUST_DO.md` 的 P0 红线映射到具体守卫、真机步骤和当前状态。
> 非 P0 的功能维持清单见 `docs/FEATURE_GUARD_INDEX.md`。
> 修改任何涉及 P0 的代码前，先找到对应编号；改完后必须让对应守卫变绿，或明确标记“待真机验证”。
> 守卫分层与写法统一按 [GUARD_STANDARD.md](GUARD_STANDARD.md)。
> 2026-12-25 存量迁移收口：`workspace-contract` 仅作接线/登记/策略/稳定 token 补充，不再替代行为测试；P0 行为守卫见各行行为测试文件与 `host-contract`。计数、A→行为映射与保留理由见 [GUARD_MIGRATION_2026-12-25.md](design/GUARD_MIGRATION_2026-12-25.md)。

状态：
- ✅ 有离线守卫且通过
- 🧪 有守卫，但仍需真实 memoQ 文档验证
- ⏳ 尚未有可用守卫 / 需要补运行时校验

| 编号 | P0 不变量 | 离线守卫 | 运行时/真机 | 状态 |
|---|---|---|---|---|
| P0-01 | 不写错行：写回只能落到当前选中段的 rowId；TM/TB 命中不得跨行串用 | `tests/test_direct_write.js`（E381：即使 Engine view 已挂载也只走一次 rowId PUT、不 dispatch 活编辑器）；`tests/test_hits_manager.js`；`tests/test_filter_runtime.js`；`tests/test_editor_input.js`；`tests/test_term_editor.js`；`electron/tests/workspace-contract.js` 的 direct row PUT、hits 生命周期、target 输入与术语局部失效断言；`tests/test_segment_memory.js`（E303 切换事务闸门禁止旧列表建立新选择） | SMOKE E65、E68、E268、E270、E271、E303、E381；写后服务器回读 rowId，乱序命中按行隔离，术语只失效当前行且双 cache 按序失效 | 🧪 |
| P0-02 | 不假保存：服务器未确认就不能显示成功 | `tests/test_direct_write.js`；`tests/test_row_statuses_api.js`；`tests/test_write_flow_guards.js`（失败不显示已保存/已确认、dirty/草稿保留；E381：首次 ack 只报「待核验」，静默核验后才清草稿/报「已核验」，回退保留草稿并提示；E474：确认保存快照在结算后恢复并清草稿）；`tests/test_confirm_settlement.js`（E381/E474：settle 与 watchdog 终态快照透传；回落 `onRegressed` 且零重确认）；`tests/test_confirm_coordinator.js`（E474：稳定 confirmed 或 reviewer2 watchdog 走统一 onSettled，不留下草稿）；`tests/test_reject_transaction.js`（保存失败零拒绝、拒绝只认真实 row-action-result）；workspace contract 状态只读刷新断言 + 慢网确认 pending | 写后重新读取目标行内容；失败保留草稿；E326、E381、E474；2026-12-30 v2.6.2 安装版 Setup 第 3 段 Ctrl+Enter 显示 R2「已核验」、无草稿残留（真实 ack 丢失未注入） | 🧪 |
| P0-03 | 不丢译文：切段/滚动/刷新/重启后已保存内容仍在 | `tests/test_editor_input.js`（E284 IME 组合根目标保护）；`tests/test_local_edit_state.js`；`tests/test_e288_apply_snapshot_local_edits.py`；`tests/test_persistence_core.js`；`tests/test_draft_cleanup.js`（E474：保存/丢弃清当前文档当前行全部 v3/v2 别名）；`tests/test_quiet_notifications.js`（E474：保存后旧恢复选择不覆盖新正文）；`tests/test_row_switch_orchestrator.js`；`tests/test_document_switch.js`；`tests/test_e283_write_guards.py`（E283 写回权威：远端滞后副本三路不得顶掉本地写回）；`tests/test_segment_memory.js`（E303 暂态 total 不清理深段记忆并可重试恢复）；`tests/test_virtual_block_generation.js`（跨文档虚拟块响应丢弃）；`tests/test_inline_assist_v3.js`（E328 只读校验失配不插入、替换式续写走普通编辑不自动保存） | 真实长文档保存后刷新/切文档回读；E267 切行竞态；E269 文档 fallback；E283 确认后回看文本完整性；E303 冷/热缓存切换；E328；E474；2026-12-30 v2.6.2 安装版 Setup 第 3 段确认后等待/重新选回保持、移除标记后 Ctrl+S 恢复 edited 无草稿，第 7 段拒绝后再拒绝回看保留新正文；真实长文档刷新/切文档回读仍待 | 🧪 |
| P0-04 | 确认不错行：写回和确认使用同一 rowId | `tests/test_new_editor_actions.js`（确认/拒绝显式 rowId、拒绝显式覆盖与 requestId）；`tests/test_reject_transaction.js`（拒绝使用写回 rowId 并等匹配回执）；`electron/tests/workspace-contract.js`；row_ops 接受并校验显式 rowId | SMOKE E68/E87/E326；确认后服务器状态回读 | 🧪 |
| P0-05 | 不无意改状态：无编辑时已确认行保持已确认 | `tests/test_row_status.js`；`tests/test_row_statuses_api.js`；`tests/test_status_authority.js`；`tests/test_filter_runtime.js`；`tests/test_reject_transaction.js`（watchdog 被拒绝/保存作废、拒绝失败不置 rejected）；`tests/test_inline_assist_v3.js`（E328 显示/校验/替换不置 dirty、不自动保存/确认/写回）；`tests/test_engine_generation_guards.js`（E377 虚拟列表周期 `listRows` 补丁不降级已确认/已审校行，低状态走只读双源校验）；`tests/test_direct_write.js`（E381：不向活 Editor dispatch，避免原生 autosave 二次写入改回 edited）；`tests/test_confirm_settlement.js`（E381/E474：settle 期间 pin 保持、成功后清 pin）；`tests/test_confirm_coordinator.js`（E474：stable confirmed/reviewer2 watchdog 统一结算，不遗留草稿）；`tests/test_write_flow_guards.js`；workspace contract 无修改不写回 + 不永久 pin + rowIds/双源校验断言；`tests/test_similar.js`（相似句只进本地草稿，不自动保存）；`tests/test_segment_memory.js`（E303 切换期间旧列表点击不改变选择） | SMOKE 历史归档 E57/E71/E80/E88、E266、E303、E327、E328、E377、E381、E474；自动跳转/Engine 直接编辑后检查状态；E381 真实 dev 挂载/未挂载对照通过；2026-12-30 v2.6.2 安装版 Setup Ctrl+Enter→R2 无残留草稿、第 7 段再拒绝后保持「拒绝」（真实新编辑/回退仍由守卫覆盖） | 🧪 |
| P0-06 | 换行 Tag 不丢/不多：对齐行不产生尾部 Tag；编号与源 tag 一致 | `tests/test_newline_runs.js`；`tests/test_newline_tags.py`；`tests/test_newline_write_attrs.js`；`tests/test_tag_core.js`（重复 occurrence 绑定、逐序 output/属性验真、弱编号服务端补发权威）；`tests/test_tag_identity.js`（bridge 仅消费 nativeRef，明确副本不重复消费）；`tests/test_tag_write_plan.js`（部分同形组、有序项目换行与额外副本）；`tests/test_f9_occurrence.js`；`tests/test_segment_detail.js`（弱快照不降级、真实源变化不复用旧身份）；`tests/test_editor_render_guard.js`（真实 codeRows：source-only 对齐行不产生尾部 Tag/幻影行；repairTargetTagIdentities 按序绑定源 occurrence）；`tests/test_target_edit.js`（beforeinput route B 结构删除合并行 + Ctrl+Z 单步精确恢复）；`tests/test_sidecar_hit_tokens.py`；`tests/test_inline_assist_v3_core.js` / `tests/test_inline_assist_v3.js`（E328 软换行 token 保留、含 Tag/换行不做替换删尾、模糊零 Tag 跳过） | SMOKE E56/E72/E82/E272/E274/E275/E328；真实多换行、重复同形 Tag/TM 插入对比 | 🧪 |
| P0-07 | 不绕过权限：只读/锁定/跟踪修改/WritePolicy 必须拒绝 | `tests/test_write_policy.py`；`tests/test_write_flow_guards.js`（策略拒绝零 PUT、dirty/草稿保留）；`tests/test_reject_transaction.js`（拒绝 policy intent 阻止零 reject、写前 save policy 阻止）；`electron/tests/host-contract.js`（workspace 先问 WritePolicy） | 真实只读/锁定/跟踪修改文档冒烟；E326 | 🧪 |
| P0-08 | 不泄露隐私：真实 URL/GUID/项目名/正文不进提交、日志、截图、fixture | `tests/test_api_fixtures.py` 的 synthetic/URL/GUID 检查；`tests/test_process_guards.py` 账本守卫 | 提交前人工脱敏检查；截图/日志抽查 | 🧪 |
| P0-09 | 失败不破坏内容：写回/确认/拒绝失败不清空本地编辑 | `tests/test_write_flow_guards.js`（失败保留 dirty/草稿、确认失败不冒充成功）；`tests/test_reject_transaction.js`（保存失败/拒绝失败/确认 watchdog 作废，新编辑保留）；`tests/test_local_edit_state.js`；`tests/test_draft_restore_guards.py`；`tests/test_quiet_notifications.js`（E474：保存后旧恢复/丢弃选择不得改当前草稿）；workspace-contract（Tag attrs 预检/分阶段失败文案） | 真实写回失败后切段再回来，内容仍在；E168/E326/E327、E474；2026-12-30 v2.6.2 安装版 Setup 正常路径无旧草稿/假徽标、拒绝后回看保留；真实失败注入沿用既有证据，本轮未注入 | 🧪 |

## 2026-12-17 dev 受控抽测（非安装版）

- P0-01/P0-02：行1041 写入临时标记 → 服务器回读长度 32→36 且哈希一致、rowId 匹配、状态 edited；移除并保存后回原长度/哈希，状态 edited。
- P0-04：行1041 确认后服务器 edited→reviewer2，rowId 匹配；本地先 confirmed、自动前进到1042；随后编辑+保存使服务器 reviewer2→edited，移除临时编辑并保存后正文/状态恢复。
- P0-05：行11（confirmed）无编辑保存 → 「无修改，未写回」，local/server confirmed，无 dirty。
- P0-07：行1（locked）尝试确认 → 「当前行已锁定，不能保存/确认/拒绝」，状态/内容不变。
- P0-06 Tag 行：行1040（3 Tag/3 pill）追加标记保存回读长度 26→30/哈希一致/tag 数 3，移除后回 26/原哈希/3 Tag。
- P0-04/P0-05 R2 行：行7（reviewer2）编辑保存→server edited→确认→reviewer2（3 秒仍 reviewer2）→移除编辑保存→edited→再次确认→reviewer2，最终原正文/状态恢复，自动前进到行8。
- P0-09 写入失败：行1041 编辑后 Engine 离线保存 → server 未变、local dirty/userEdited/临时文本保留、提示草稿已保留；恢复网络并清合成草稿刷新后干净。本次行无 detail 基线，未生成 localStorage 草稿槽；切走恢复与草稿持久化仍待。
- P0-09 确认失败：行1041 仅阻断 confirm endpoint → write 成功（server 36 字/edited/rowId 匹配），toast「确认未生效」，local 正文保留、current 自动前进到1042；解除阻断后移除临时编辑并保存 → server 原32字/edited。
- E306 真实 IME 上屏：2500 段测试文档第 2 段 CDP 合成 1 字；修复前 compositionend 后 DOM 行 22→23、model 仍 57、dirty=false，切到下一行 Enter 后回 22 丢字；修复后 compositionend 即 model=58、dirty/userEdited=true、localEditSeq=1，Enter 后第 0 行保持 23、新行建立。无服务端写回，草稿集合已恢复；非物理 IME。
- 以上是 dev 抽测，不改变 P0 行 🧪 状态；安装版/完整矩阵（只读/跟踪修改、写入失败后的切走恢复/草稿持久化、安装版确认状态稳定、物理中文 IME/E306 等）仍待。详见 `docs/SMOKE_RESULTS.md` 2026-12-17 节。

## 2026-12-17 v2.4.1 安装版用户复核/验收（latest 依据）

- 用户安装版 v2.4.1 复核/验收：E306 已修复；E307 启动仍短暂显示前窗（骨架未出现），用户接受为已知问题；E308/E309 未见问题。
- 用户确认 release-evidence 的 P0 evidence 可记为 pass、channel=latest。本表逐项行与更细待办仍保留 🧪，不把发布验收写成所有后续核对完成。

## Tag 原子选区补充（2026-12-04，已实现待真机）

`P0-06` 目前守的是换行 Tag 不丢/不多；用户进一步要求 Tag 插入遵守原子选区和原文校验：

- Tag 是图形/原子 token，不能拆成文本；
- 用户选区覆盖到的 Tag 整个写入，没覆盖的不写；
- 不自动扩选、不自动补全、不因“不完整”直接拒绝；
- 原文没有的同类/同空值 Tag 不写入；
- 整句插入和片段插入共用 token 路径；
- 跨行按 newline token 拆行，覆盖范围由当前译文选区决定。

现状：**已实现（2026-12-04）**。`insertHit` / `insertConcordance` 已支持 token 选区、原文 Tag 过滤、跨行拆行；仍需要补/复核：

- token slice 单测（整句/片段/半 Tag 选区）仍待补；
- source tag 存在/不存在已有 dev 合成冒烟；
- 多行 newline 拆行已有 dev 合成冒烟；
- 目标 caret/选区两种插入已接入；
- P0-06 行数/tag 数回归仍待补；
- E164 真机冒烟。

规范见 [UI_TAG_SPEC.md](design/UI_TAG_SPEC.md)。真机通过前只能写“已实现，待真机验证”。

## 运行时守卫要求（P0 完成前必须补）

- 写回成功后从服务器重新读取目标 rowId 内容，不一致就报错，不显示成功；
- 确认成功后重新读取目标行状态，不能只改本地 badge；
- 写回和确认使用同一个 rowId，并在失败时保留 `_dirty` 和编辑器内容；
- 没有用户编辑/保存意图时，不调用改状态的 Engine 写操作。

## 每次改动的检查顺序

1. 找到受影响的 P0 编号；
2. 先跑对应离线守卫；
3. 跑全量离线测试；
4. 跑全部 Electron contracts（清单以 `electron/package.json` 的 `test` 为准，不在本文手抄）；
5. 涉及真实行为的，执行对应 SMOKE；
6. 没有真机结果时，交付说明只能写“已实现，待真机验证”。

## 当前明确待真机

- P0-01/P0-02/P0-04/P0-06：真实长文档滚动加载后写回、确认、刷新持久化；
- P0-05：确认后自动跳转，下一段已确认时状态不变；
- P0-03/P0-09：真实失败后内容保留；
- P0-08：提交前人工脱敏。

## 2026-12-14 v2.3.3 后 Tag 修复（E275）

- 弱编号放行：已绑定源 occurrence 但 output/NumID 未载入的 Tag，F9/写回预检不再硬挡；view readback 接受服务端补发的权威编号，期望有编号而服务端缺编号仍拒。输出编号全空的文档当前不可用，该写回路径与 direct:true 待真机；状态 🧪。
- Tag 规则换行分类只按内部名匹配，display 文本不再触发换行语义（`<br>` 事故修复，E275 dev 复测通过）；写回/换行语义未放宽，状态 🧪。

## 2026-12-14 v2.3.3 后 Tag 修复（E276）

- Enter 真实路径拦截（keydown 目标是编辑器根时从 selection 回退解析行 + isComposing 守卫），浏览器默认 insertParagraph 不再进入 DOM；连带消除写回 `nodeType` 空指针（畸形 DOM 下游），写回推进到 token 绑定层。E276 dev Enter/Backspace/写回链路复测通过，状态 🧪。
- 点源 pill 规则显示名称人读化（`<br>`→`br`，剥 `#NumID` 与尖括号），定位仍只由 pattern（内部名）决定，分类语义未变；E276 单测覆盖，状态 🧪。
- E277 已闭环：源换行 Tag 弱编号（同名同号）时多换行位置写回不再被桥接拒绝。编号只标记"相同内容"（memoQ 语义，用户 grilling 确认）：重复 occurrence、弱编号、陈旧 ref、外来种类一律不阻塞写回；绑定分显式 ref → 种类级（copyOfSource）→ 外来自身身份三层；唯一硬拒绝只剩形不成服务端结构的 Token；readback 保留写回保真（数量/顺序/完整属性）。外来 Tag 走 QA 警告制（含 `invokeEngineLint` 注册表回退修复）。dev 真机：第 5 段重复弱编号 Tag + 额外换行写回及 readback 通过，恢复后 5 行 4 pill；状态 🧪（direct 路径与恢复后正文目检待补）。

> 本索引不代替 `docs/SMOKE.md`。SMOKE 才是真实 memoQ 行为的验收记录。

## 2026-11-30 2.0.4 真机补充

- 2150 段真实文档完成滚动、选中、编辑器 skeleton、基本写回/确认、刷新后状态保持；
- 失败写入/只读/权限/多换行 Tag/隐私抓包仍需按对应 P0 与 SMOKE 条目复核。

## 2026-12-01 2.0.5 过滤与行绑定

- 段列表全文过滤只决定“显示哪些行”，不替换完整段号骨架/文档总数；点击命中段、编辑器、TM/TB、
  写回/确认仍绑定真实 rowId（P0-01/P0-04 的既有写路径不变，仅列表投影变化）。
- 过滤状态下确认/拒绝/写回只补单行状态并重算命中，不清空本地草稿、不改服务器状态（P0-02/P0-05）。
- 过滤清空后恢复原骨架与滚动位置；过滤状态下不自动跳到被过滤掉的段（P0-05 自动跳转）。
- 离线守卫：`tests/test_status_filter.js`、`electron/tests/workspace-contract.js`、
  `tests/test_full_document_ops.py`；真机待 `docs/SMOKE.md` E104/E105。
- 状态仍为 🧪：没有真机结果前不能写“已修复/已通过”。

## 模块化收尾（2026-12-07）

- 本轮只做行为保持抽取与离线守卫，未修改写回/确认/状态/权限/持久化语义。
- 真机验收统一按 `docs/SMOKE.md` E224 执行；未执行前，P0 项不得标记为「已修复」。

## E280 草稿恢复与确认提示（2026-12-15，dev 通过）

- 写回内容来源不变：写回仍以编辑器 DOM 为准（P0-01）；`restoreDraft` 恢复后补置 `_dirty/_userEdited`，使恢复行通过「活动行编辑保护」门，不再被轮询渲染成服务器文本（P0 写回/确认路径可见性修复，非语义变更）。
- baseTgt 基线：`_serverTgt` 未定义时拒绝落盘，杜绝「用户首击文本当基线 → 恢复必假冲突」；冲突判定语义不变（服务器版本变了仍拒绝覆盖，保留草稿）。
- 虚拟补丁路径跳过 `_dirty/_userEdited` 行：服务器投影不再覆盖未保存编辑的行模型，防止切行冲刷把服务器文本写进草稿槽（数据丢失防护）。
- 「确认状态未收敛」且该段存在本地草稿时，提示升级为明示草稿恢复路径；不自动二次确认语义不变（P0-05 既有设计）。
- 离线守卫：`tests/test_persistence_core.js`、`tests/test_segment_detail.js`、`tests/test_draft_restore_guards.py`；真机 `docs/SMOKE.md` E280 dev 通过，用户日常文档复核待做。

## E288 整快照替换保留非活动行本地编辑（2026-12-15，待真机）

- 现象：打字后立刻切走再切回，刚输入的字/标点消失（model 回退成服务端旧文本）。机制已页面内复现：签名变化的引擎刷新触发 `applySnapshot` 整快照替换，旧实现只保留 status，非活动行的未保存编辑（tgt 三件套 + `_dirty/_userEdited/_serverTgt/_localWrittenTgt`）随段对象被抹掉；刷新前置守卫只保护活动行；草稿兜底在基线未知时按 E280 规则静默拒存。
- 修复：刷新路径替换前按 key 捕获本地编辑态（`local-edit-state` 模块，`capture`），尽力落盘草稿（崩溃安全，基线未知时仍拒存不造假）；`applySnapshot` 后恢复到新段对象（`restore`，按 key 匹配，缺失行静默跳过）。非虚拟文档的窗口滑动路径（`applySegmentWindow`/`loadMoreSegments`）同类风险已登记 BUGS.md，下轮处理。
- 不变式：整快照替换永远不得使未保存编辑行的可见文本回退；与 E280 基线拒存语义兼容（恢复后 `_serverTgt` 一并带回，后续草稿可正常落盘）。
- 离线守卫：`tests/test_local_edit_state.js`（行为）、`tests/test_e288_apply_snapshot_local_edits.py`（接线）；修复前页面内模拟复现丢字、修复后同一模拟文本保留；dev 真机复测待用户执行。

## E290 切走前收编 DOM 未同步文本（IME preedit，2026-12-15，待真机）

- 现象：在已确认基线上新打五六个字（IME 转换中）立刻切走，一个字都没留下——切回只剩基线，`dirty=false`、草稿拒存。
- 机制（CDP 模拟复现）：IME preedit 只存在于 DOM（`editor-input` 对 `isComposing` 的 input 早退，model/草稿全程无感知，`_dirty` 闸与 E288 恢复全部不可见），切走即被 `renderEditor` 销毁。
- 修复（两版）：① `selectSegment` 脏行冲刷前先 `editorInput.reconcile(previous)`——比较 DOM 与 model，不一致即按 handle 同款规则收编进 model 并置 `_dirty/_userEdited/_localEditSeq`；锁定段拒绝；一致时零开销短路。② dev 实测①不够：事件时间线显示浏览器在 focusout 之后、click 之前就丢弃组合文本，selectSegment 触发时 DOM 已被还原——故在 `editor-input` 增加 focusout **捕获阶段**监听，失焦瞬间（组合被丢弃前的最后时机）立即收编当前段。
- 不变式：DOM 是编辑器真值（P0-01）；切走前任何「DOM 有、model 无」的文本都必须先收编再冲刷。
- 离线守卫：`tests/test_editor_input.js`（reconcile 行为）、`tests/test_e290_reconcile.py`（接线）；dev 真机复测待用户执行。

## E294 剩余根因：干净文本行投影（ADR-0013，2026-12-16，已实现待真机）

- 现象：#182 去掉 `[label]` 后，含 `mq:ch`/项目换行 Tag 的段或长段仍会在 detail 到达、周期 listRows 补丁或切走时被 reconcile 误置脏；model 文本与编辑器 DOM 基线不一致。
- 根因：换行 Tag 的行边界只在 workspace 行投影中成立（sidecar/摘要文本不拆行）；sidecar `src`/`tgt` 截断 240 字符而同次返回的 runs/lines/DOM 是全文；engine-sync 周期补丁直接用 plainText 摘要覆盖 `seg.tgt/src`；草稿/快照/自愈各自重建文本行。
- 修复（ADR-0013 accepted）：`workspace-tag` 提供唯一 `projectSegmentText` / `cleanText` / `tokensToCleanText`；`applySnapshot`、`mergeVirtualRows`、segment-detail、engine-sync 周期/远端补丁、`local-edit-state`、`persistence-core` 草稿恢复统一消费；模型使用全文基线，sidecar 摘要仅展示/兼容；草稿 key/srcLen 通过 `_legacySrcLen` 兼容旧草稿，不迁移存储 schema。
- 不变式：已加载未编辑行必须满足 `seg.tgt/tgtLines/src/srcLines` 等于 runs 的 workspace 干净文本行投影；编辑中 DOM 仍是真值（P0-01），收编后满足同一不变式。
- 离线守卫：`tests/test_clean_text_projection.js`、`tests/test_segment_detail.js`、`tests/test_filter_runtime.js`、`tests/test_workspace_lines.py`、`tests/test_local_edit_state.js`、`tests/test_persistence_core.js`、`tests/test_e288_apply_snapshot_local_edits.py`。
- 真机：按 `docs/SMOKE.md` E294 在真实文档复测含 tag/换行 Tag 段与 >240 字符长段；未通过前只写“已实现，待真机验证”。

## E299 渲染前收编守卫回归：跨段串文与 Enter 建行回滚（2026-12-16，dev 修复前 FAIL / 修复后 PASS，待真机）

- 现象：确认或上下键自动前进到下一段后，上一段译文串进下一段；下一段 Enter 建行无效（状态栏仍显示“已插入第 2 行”）；上一段只有一行且无换行时更易复现。
- 根因：E297 渲染前收编守卫只判断“当前段 + 编辑区有焦点/选区”，漏掉两项身份判定——① 编辑 DOM 是否属于当前段（`#editorKey`）；② model 是否自上次渲染后被有意更新。自动前进/上下键跨段时上一段 DOM 被收编进下一段模型（串段并置脏）；Enter 等程序化编辑先改 model 再渲染，旧 DOM 反向覆盖 model。
- 修复：`editor-render` 仅在同一段 DOM（`#editorKey === seg.key`）且 model 自上次渲染后未变时允许 DOM→model 收编；渲染后以 `WeakMap` 记录 model 文本基线。程序化编辑、远端/detail 更新等 model 变更路径不再被旧 DOM 回滚；同段 DOM-only 输入（IME preedit、遗漏 input）仍收编。
- 不变式：DOM 只在“同一段、未被程序化 model 更新替代”时才是编辑真值；model 有意更新后以 model 为准，避免跨段串文与编辑回滚（P0-03 语义）。
- 离线守卫：`tests/test_editor_render_guard.js`（旧代码 FAIL：model-authoritative render 仍调用 reconcile；修复后 PASS；段间 stale DOM 不收编）；E290/E297 既有收编守卫保持。
- 真机/dev 复现：2500 段测试文档、`engine-listRows`；段 6 单行 Enter → 修复前 `modelLines=1/domLines=1` 且状态栏“已插入第 2 行”，修复后 2/2；段 3 单行段按 ArrowDown 到段 4 → 修复前段 4 model/DOM 等于段 3 译文且脏，修复后段 4 保持自身译文、`dirty=false`。测试仅本地修改，已 reload 丢弃。
- 待真机：真实文档确认后自动前进、上下键跨段、Enter 建行/合并行/撤销/清空/采用相似句/多行插入逐项复核。

## E303 文档切换事务与深段记忆暂态 total（2026-12-16，离线守卫 + dev 通过，待真机）

- 现象：长文档 A→B 切换，任务选择界面关闭后新 rows 尚未安装/恢复，旧段列表仍可点击；点击会建立旧/混合选择会话，目标恢复被中止，当前段文本/段号可与记忆目标不一致。另一条独立问题是冷启动/切文档时首批 total 可能只报当前 100 行窗口，深段 `no > total` 被当成越界而删除，重载后回到第 1 段；浅段因为 `no <= 100` 不受影响。
- 修复（C，ADR-0014）：`engine-sync` 持有文档切换事务锁、document generation 和任务预期总段数；`document-switch` 在导航前登记事务/期望 total，提交前不关闭任务选择器，并等待目标 rows、恢复结果和后续恢复尝试都稳定；`segment-select` 在事务期间拒绝非 `restore` 来源的选择，内部恢复与自动重试仍可进行。首批 total 可能是暂态窗口时不删除记忆，保留并按退避重试；任务列表的权威 `segmentsAll` 仍作为越界清理依据。虚拟块/远端补丁补齐 generation 闸门。
- 不变式：事务 commit 时当前文档、current 和段内容必须属于同一目标；旧响应不得写入新文档；恢复目标有效时直接落到目标段；失败/超时不能把半新半旧内容当作已提交。
- 离线守卫：`tests/test_document_switch.js`（先登记事务、期望 total、picker 提交前不关闭、失败保持可重试、目标已安装时不重复 listRows）、`tests/test_segment_memory.js`（暂态 total 保留/重试、恢复闸门、切换期间旧选择被拒绝）、`tests/test_jump_dialog.js`（跳转入口尊重闸门且不残留锁）、`tests/test_virtual_block_generation.js`（跨代虚拟块丢弃）。
- dev 复测（2026-12-16，脱敏结构/时序）：冷启动深段记忆重载后恢复；A→B 任务切换时 `switching=true`、picker 仍打开，事务中调用 `selectSegment` 被拒且旧记忆不变；settle 后目标 current=1040/1061 且 pending=false；切换约 0.55s–1.4s（不同缓存/首次加载状态）。未修改安装版。
- 真机/构建：按 `docs/SMOKE.md` E303 在真实文档冷、热缓存各跑一次；切换后 0.5s–2s 内点旧段列表、键盘上下、程序化选择，核对 current 段号/内容身份/记忆目标；重载深段恢复；修复前/后结果和构建版本记录在 E303。未真机前不写“已修复”。

## E306 真实 IME 上屏后收编与程序化编辑前 flush（2026-12-17，dev CDP 合成通过，待物理 IME/安装版）

- 现象：用户 MTPE 中补或改一个字后继续往下编辑，几秒后回看该字被吞（真实 IME 报障；P0-03）。此前 E284/E290/E297/E299 守卫均未覆盖这条组合事件链。
- 根因：Chromium 最后一次 composition `input` 在 `compositionend` 之前且 `isComposing=true`，`editor-input.handle` 按组合早退；`compositionend` 只清除组合标志，不把 DOM 中已上屏文本收编进 model。之后 Enter 建行、行合并等程序化编辑先改 model 并触发 render，E299 的 model 权威守卫跳过 DOM 收编，整段按陈旧 model 重建，DOM-only 的新字被覆盖。`insertLineBreak` 还用原始 `textContent` 生成 `tgtLines`，Tag 徽章会混入文本。
- 修复：`editor-input.commit` 复用 handle 的收编与置脏路径；`compositionend` 捕获阶段在 deferred render/remote 之前调用 commit；Enter 建行、行合并、删除前注入 commit；editor-actions/workspace-panels 在编辑器组合状态中把编辑操作让给 IME；`insertLineBreak` 的 before/after 文本改由干净 token→runs 投影派生。写回、确认和草稿三态语义不变。
- 不变式：已上屏的 IME 文本必须在任何 model 权威重建之前进入 `seg.tgtRuns/tgtLines/tgt` 并置 `_dirty/_userEdited/_localEditSeq`；任何结构性编辑不得让 DOM 中未收编的文本被沉默丢弃；Tag 徽章永不进入文本基线。
- 离线守卫：`tests/test_editor_input.js`（compositionend 收编/空组合/非当前段拒绝）、`tests/test_editor_insert.js`（commit 顺序、干净文本、组合中拒绝）、`tests/test_target_edit.js`（合并前 commit、组合中拒绝）、`tests/test_editor_actions.js`（组合状态守卫）、`tests/test_e283_write_guards.py`、`tests/test_e290_reconcile.py`。
- dev 复现（2500 段测试文档第 2 段，CDP 合成 1 字；无服务端写回；草稿集合已恢复）：修复前 compositionend 后 model 57 字不变、DOM 第 0 行 22→23、`dirty=false`；切到第 1 行按 Enter 后第 0 行回 22 字。修复后 compositionend 即 `model=58`、`dirty/userEdited=true`、`localEditSeq=1`；切到第 1 行按 Enter 后第 0 行保持 23 字、新行建立、`localEditSeq=2`。
- 待真机：物理中文 IME（用户当前输入法）+ 安装版按 `docs/SMOKE.md` E306 复测 MTPE 补/改字→换行/续写/几秒回看；真实 Tag 行的 Enter 分拆；组合中 Enter/Ctrl+S/Ctrl+Enter、远端刷新、切段、跨行等全路径。未真机前只写“已实现，待真机验证”。

## E313 状态/详情同步声明、跨文档状态隔离与 Ctrl+S 保存后左栏状态（2026-12-17，离线守卫通过，待 dev 复测）

- 现象（P0-05/P0-03 相邻）：切文档后左栏残留旧文档 R2/确认状态；编辑已确认段并 Ctrl+S 后内容写回但左栏仍是“确认”。根因是上次拆分漏声明 `statusSyncInFlight/statusRefreshSeq/detailSyncTimer/detailSyncInFlight`，状态与详情同步首次读取即 ReferenceError；另有 `applySnapshot` 跨文档按 row key 继承旧状态、旧文档在途状态响应无 generation 隔离、保存 PUT 返回状态未投影/写前 poll 压住写后刷新。
- 修复：恢复 4 个 app 级绑定；`documentChanged` 不继承 previousStatus；状态 refresh ticket + document generation 丢弃迟到旧文档响应并允许新门票；普通保存采用 PUT status 并强制刷新状态。既有确认/写回/拒绝/状态保护窗语义不变；TBTM 重绘与光标问题另待 grilling。
- 守卫：`tests/test_auto_advance_focus.js`、`tests/test_status_authority.js`、`tests/test_write_flow_guards.js`、`tests/test_e288_apply_snapshot_local_edits.py`；离线全量 155/155、Electron 12/12、check_arch PASS。按 `docs/SMOKE.md` E313 做 dev 复测后才可更新结果。

## E314 确认自动前进后的 TMTB 原位 loading 与光标保持（2026-12-17，离线守卫通过，待 dev 复测）

- 现象（P0-05/P0-03 相邻）：确认并自动前进到下一段后 TMTB 面板整体重绘、译文框光标消失，打断连续输入。用户 grilling Q1–Q4：保留下一段正常 TM/TB 查询/核验；只修 editor/detail 的不必要重绘和焦点；有缓存原位显示，无缓存旧列表淡化禁用+段号 loading，不整块 skeleton；自动前进立即聚焦下一段，之后任何响应不重建/不抢焦点/不覆盖已输入内容。
- 根因：状态 ack `row-action-result` 直接 `renderEditor`；确认成功在 auto-advance 前又重建旧行编辑器；状态/详情同步恢复后，status-only `rows-updated` 仍触发 detail/全量刷新，纯状态 `applyRemoteSegment` 也失效 detail；无缓存 TM/TB loading 用 `innerHTML` 替换整个列表。
- 修复：ack 只原位更新 `#targetState`；有下一段时确认不预渲染旧行（无下一段时才刷新）；status-only `rows-updated` 不 schedule detail/全量刷新；`applyRemoteSegment` 仅真实文本变化才失效 detail/重绘；hits-view 保留旧列表/详情淡化禁用，独立 `#hitsLoadingHint` 显示当前段号，响应后原位更新。正常新段查询/缓存 revalidate 未改。
- 守卫：`tests/test_engine_events.js`、`tests/test_engine_generation_guards.js`、`tests/test_hits_view.js`、`tests/test_write_flow_guards.js`；离线全量 155/155、Electron 12/12、check_arch PASS。按 `docs/SMOKE.md` E314 做 dev 复测。

## E315 快速切段 TM/TB 偶发漏读（2026-12-17，离线守卫通过，待 dev 复测）

- 现象：快速切段时偶发读不到 TM/TB，再点同一段列表恢复。复现：同 rowId 的旧请求迟到失败/成功会写共享槽或提前完成新请求；远端全局 hits 失效后当前在途加载被弃且无人重启。
- 修复：`bridge/tm_hits.js` 每 rowId 请求代数隔离，只有最新代可写槽/发事件；`bridge/hits_api.js` 旧代成功不缓存/不 finish，bridge wrapper 转发守卫；`app.js` 远端 hits 全局失效后为当前行 schedule 新 epoch 读取。正常 prefetch/查询未改。
- 守卫：`tests/test_hits_manager.js`（`bridgeSameRowStaleFailure`、invalidate 后新请求成为当前）、`tests/test_filter_runtime.js`（真实 app 的 E315 hitsEpoch/重开请求、正常选择不失效、force/invalidate/remote 门）、`tests/test_hits_invalidate_policy.py`（仅 engineSync `scheduleRemoteHitsInvalidation` 接线）；离线全量 183/183、Electron 12/12、check_arch PASS。按 `docs/SMOKE.md` E315 做 dev 复测。

## E316 未缓存段 loading 收尾、同文档 TM 跳转与“回到先前段”（2026-12-17，离线守卫通过，待 dev 复测）

- 加载：远端失效自愈的 background 请求可能接管仍在前台的 loading；其失败/提前 return 原先只清 `hitsLoading` 不重绘，DOM 停在“正在读取第 N 段…”。修复为后台接管 loading 时按可见失败收尾；finally 以 `wasLoading` 决定是否重绘；普通后台失败仍静默保留旧命中。
- TM 跳转：旧逻辑要求 source+target 同时相等，旧 target 与当前 target 不同就报“未找到”；改为 source 归一化优先、target 同分 tie-break、显式 rowNo 同分 tie-break/最后兜底，不误用 target-only。纯 helper 归 `hits-core`。
- 返回 UX（grilling Q1–Q4）：删除 `TM 跳转对比` 与“恢复原左栏”，左栏段列表上方静态 `← 回到先前段 #N`，无临时筛选；普通选择/编辑不隐藏，点击/切文档/新成功跳转才更新或隐藏；回跳优先恢复原段原行原 offset 与原滚动，行文本变化回原行行首，行不存在回首行；锁定不抢焦点。
- 守卫：`tests/test_filter_runtime.js`、`tests/test_hits_core.js`、`tests/test_e282_hits_pane.py`、`electron/tests/workspace-contract.js`；离线全量 155/155、Electron 12/12、check_arch PASS。按 `docs/SMOKE.md` E316 做 dev 复测。

## E317 同文档 TM 跳转懒加载依赖漏接（2026-12-17，离线守卫通过，待 dev 复测）

- 用户复测 E316 后仍不能跳转，因而测不到“回到先前段”。真实 `ensureSegmentSelected` 暴露 `getJumpDialogController()` 的 lazy `factory.create({...})` 漏传 `focusTargetLine`（选中后 rAF 抛错）与 `applySegmentWindow`（未加载非虚拟窗口的 Promise 抛错不跳转）。
- 修复：jump-dialog deps 补上两者；runtime TM jump 改走真实 ensureSelected/selectSegment（不再 stub），并断言当前段切换/返回按钮；`tests/test_tm_jump_virtual.js` 增加 lazy deps 块静态守卫。未改 E316 的按钮/光标/无筛选设计。
- 守卫：`tests/test_filter_runtime.js`、`tests/test_tm_jump_virtual.js`；离线全量 155/155、Electron 12/12、check_arch PASS。按 `docs/SMOKE.md` E317 做 dev 复测。

## E318 同文档 TM 跳转：命中可见原文优先（2026-12-17，离线守卫通过，待 dev 复测）

- 用户复测 E317 仍提示同文档内没有对应段。旧匹配优先 `hit.srcPlain`（symbols 派生）；E183 已知可见 `hit.src`（segments.source.text）与 symbols 可能是不同行（symbols 可能是当前焦点行），故可见原文指向目标段时仍匹配到当前段/失败。
- 修复：hits-core 保序候选数组 `tmJumpTextCandidates` 与数组支持；app 按 `[hit.src, hit.srcPlain]` 优先顺序在 loaded→corpus 匹配，target 用 `[hit.tgt, hit.tgtPlain]` 仅做同分 tie-break；没有可见原文命中才回退到 srcPlain，不改变 E316/E317 的返回按钮/真实导航/loading 修复。
- 守卫：`tests/test_filter_runtime.js`（E183 形状真实跳转，修复前失败）、`tests/test_hits_core.js`；离线全量 155/155、Electron 12/12、check_arch PASS。按 `docs/SMOKE.md` E318 做 dev 复测。

## E319 “回到先前段”按钮被阅读遮罩覆盖（2026-12-17，用户 dev 现场核查，待复测）

- E318 后用户已加载窗口可跳，但看不到新按钮（用户确认为 `← 回到先前段 #N`）。dev 现场：`#tmReturn` 存在、hidden=false、textContent 正确、rect 288×25，但 `.segments::before` 阅读遮罩（position:absolute; z-index:0）覆盖；白名单 `.segments > ...` 才获得 position:relative; z-index:1，新按钮漏掉，截图里文字几乎不可见。
- 修复：styles.css 的白名单加入 `.segments > .tm-return`；workspace-contract CSS 静态守卫。无 JS 状态逻辑改动。
- 同轮未加载目标现场测试：E318 已加载真实 `.hit-jump` 成功；目标块移出虚拟缓存（行变 `_virtual`）后实际点击仍加载 block 并跳目标；corpus cache 失效后真 scanRows（约3.8s）也成功跳未加载 #999。E318 后“未加载段未找到”的报告本轮未复现，待 E319 复测；若复现记录具体命中/提示。
- 守卫：`electron/tests/workspace-contract.js`；离线全量 155/155、Electron 12/12、check_arch PASS。按 `docs/SMOKE.md` E319 复测。

## E320 同文档 TM 未加载段：换行空格差异第二遍匹配（2026-12-17，dev 现场通过）

- 用户重开 dev、第2段窗口1–100（总2500、块[1]）5条同文档命中都指未加载段；点第2条等约4.7s仍提示“同一文档中未找到”，filterTextCorpus.rows由0→2500。命中可见源 `[0222] ... 第一行第二行第三行`（归一化长度29），语料段222 src `[0222] ... 第一行 第二行 第三行`（长度31）：memoQ 命中显示省略换行空格、工作区 srcLines join 加入空格；normalizeTmJumpText 只压连续空白，不能归一有/无空格。压缩全部空白后5条各唯一命中2/222/202/362/182。
- 修复：hits-core `tmJumpMatchScore/tmJumpPick` 加可选 ignoreWhitespace（去全部空白的第二遍）；app `pickFrom` 每个 source 候选先 exact 再 ignoreWhitespace，仍先 hit.src→srcPlain、loaded→corpus、target/rowNo tie-break 保留。不改显示文本。
- 守卫：`tests/test_hits_core.js`（换行空格 case）、`tests/test_filter_runtime.js`（可见源去空格后走真实 ensureSelected）；**live dev**：reload 后点同一 `.hit-jump[1]` → toast 已跳到 #222，当前段2→222，出现 `← 回到先前段 #2`，点击回2并隐藏。离线全量155/155、Electron12/12、check_arch PASS；待安装版复测。

## 2026-12-27 E457 清理入口与 settings-actions storage 注入（P0-03 本地数据）

- **P0-03 本地数据清理**：E457 修复 `boot-glue.js` 创建 settings-actions 时漏传 `storage`，导致确认“清除本机文档痕迹”只清段记忆、未清全部草稿/项目 Tag 且报部分失败，settings 分区/TB 偏好持久化静默失效。修复为工厂实参注入 `storage: localStorage`，不改清理核心/存储格式。守卫 `tests/test_audit_privacy_clear.js` 接线断言先红后绿；真实已安装 2.5.6 pre-fix 复现，2.5.7 重建安装复测见 release PR/SMOKE_RESULTS；无新存储/网络/日志。

## 2026-12-27 E456 未挂载 Engine view 保存与 P0-03 内容一致性

- **P0-03 不丢译文/显示一致（E456）**：Engine 后台 reload 后目标行未挂载时，workspace 保存成功也必须发 `row-view-stale`（bridge `writeSegment` 无条件 push），让既有 E455 workspace 重载 helper/下次显示只读 reload 刷新 Engine，避免 `readSegment` 返回旧标记。守卫 `tests/test_direct_write.js` 未挂载 stale 断言（先红后绿）、`test_audit_bridge_privacy.js`、`test_audit_write_path.js`、`electron/tests/security-contract.js`；2.5.6 打包版 pre-fix 复现，修复后重建包复测见 release PR/SMOKE_RESULTS。无新存储/网络/日志，写回仍单 PUT、不 dispatch 活编辑器。

## 2026-12-26 E455 保存后 workspace 重载显示 stale Engine 与 P0-03 内容一致性

- **P0-03 不丢译文/显示一致**：E455 修复保存后 Engine 旧视图未随 workspace 重载刷新、`readSegment` 返回旧译文覆盖新 `listRows` 的问题。workspace `did-finish-load` 时对 `engineViewStale` 调用既有 `reloadEngineNow`；不改变写回/确认/状态权威，也不丢弃数据。守卫 `electron/tests/security-contract.js::testWorkspaceReloadRevivesStaleEngineView`（先红后绿）；真实 dev 主进程重启后复测通过（保存→重载保留新标记、清理后 baseline，重载瞬间 pending 详情可由显示 Engine 挂载恢复），安装版待复测。

## 2026-12-26 E454 跨行粘贴 Ctrl+Z 与 P0-03 内容恢复

- **P0-03 不丢译文**：E454 修复 `target-edit.restoreTargetUndo` 恢复模型后调用 renderEditor 被 DOM custody reconcile 覆盖的问题。undo render 传 `{skipReconcile:true}`，明确程序化模型恢复时 model 权威、跳过本次 DOM 收编；常规 input/focusout reconcile 与 E297/E299 守卫不变。守卫 `tests/test_editor_render_guard.js`、`tests/test_target_edit.js`、`tests/test_audit_editor_multiline_paste.js`、`tests/test_audit_editor_reconcile.js`；离线通过，真实 dev 测试文档复测通过，安装版/物理输入待复测。无持久化/网络/写回语义变化。

## 2026-12-26 P2-01…P2-11 隐私/诊断/资源上限对 P0 的增补（E443–E453，ADR-0033）

- **P0-03 不丢译文/本地驻留**：E445 本地记忆/Tag 规则 key hash 迁移（写失败不丢）；“清除本机文档痕迹”危险确认后删除草稿且明示不可撤销，登录态清理/profile 迁移不清 localStorage 的文案已说明；草稿 key/schema/恢复语义不变（`tests/test_audit_privacy_workspace.js`、`test_audit_privacy_clear.js`、`test_persistence_core.js`、`test_document_switch.js`）。
- **P0-08 不泄露隐私**：E443 Cookie 范围、E444 结构脱敏、E446 CSP、E447 诊断 env、E448 bridge pathname、E450 perf schema、E452 证书 hash、E453 默认无 body，以及 E440/previous 的 sidecar 白名单。守卫：`session-cookies-contract.js`、`log-redact-contract.js`、`privacy-hardening-contract.js`、`host-contract.js`、`net-trust-contract.js`、`test_audit_bridge_privacy.js`；全部离线通过，真实 memoQ/安装版/SSO/真实证书/真实 400 待按 SMOKE P2 节复测。
- **P0-09 失败不破坏内容**：E449 词典超限/畸形返回明确错误（`dictionary-*`/`personal-*`），`add` 不覆盖原文件、`replace_entries` 是显式修复入口；`tests/test_audit_bridge_dictionary_limits.py`。
- **P0-07 不绕过权限**：E451 `host:capture` 任意路径写文件 handler 删除；E446 CSP + 既有 workspace 导航守卫限制渲染端权限面。
- **P0-02 不假保存**：E449 词典查询仅坏词典时 `{ok:false,error,detail}` 而不再“空命中成功”；E453 默认日志无 body 不影响写回路径。
- 本批未改 canonical Tag/Segment/写回/确认/Wire 协议；未新增遥测/网络目的地/草稿 schema。真机步骤见 `docs/SMOKE.md` 的 P2 节；离线通过不写成真机通过。

## 2026-12-26 单一语义路径与安全加固对 P0 的增补（E406–E442）

- **P0-01 不写错行**：E412 锁定段零修改（`tests/test_audit_editor_locked_edit.js`）；E420 opaque rowId 全链（`tests/test_audit_bridge_rows.js`）；E438 workspace 不让任意页继承 `serapiHost`（`electron/tests/security-contract.js`）；E441 `sidecar:call` 仅 workspace + 方法白名单。全部离线通过，真实 memoQ/Windows 待真机。
- **P0-02 不假保存**：E406/E407 写回/确认后切行与过期 ack（`tests/test_audit_write_path.js`）；E423/E424 术语 200 业务失败不再当成功（`tests/test_audit_bridge_terms.js`）；E433 安装包版本绑定；E439 更新下载官方三元组绑定。离线通过，待真机。
- **P0-03 不丢译文**：E410 非当前脏行保存草稿 tokens（`tests/test_audit_write_draft_tokens.js`）；E411 按行 runs 保 Tag；E413/E414 光标/滚动归属；E415 reconcile 单一事务；E416 跨行选区替换（`tests/test_audit_editor_*.js`）。离线通过，物理 IME 与真实 memoQ 待真机。
- **P0-04 确认不错行**：E406/E407 confirm token/编辑代次与切行；E442 TM 跳转显式 rowNo 全文匹配（`tests/test_filter_runtime.js`；`tests/test_hits_core.js`）。离线通过，待真机。
- **P0-05 不无意改状态**：E408 降级放行一次性消费（bulk/targeted/virtual/status-only/app 快照）；E409 loaded-status 刷新真实 host + 代次门禁；E436 旧 injectId 不覆盖新健康；E440 Engine 事件只接受受信 mainFrame + 白名单（页面推送 bridge-ready/status 不再改健康）。离线通过，待真机。
- **P0-06 换行 Tag 不丢不多**：E411 Tag identity 跨渲染；E412 locked 零修改；E415 reconcile 走 handle；E416 跨行选区结构删除合并行。离线通过，待真机。
- **P0-07 不绕过权限**：E412 locked merge/delete/多行 TM insert；E438 workspace 导航/弹窗守卫；E441 sidecar 方法白名单与 legacy cookie 方法移除。离线通过，待真机。
- **P0-08 不泄露隐私**：E437 `SERAPI_NET_LOG` #BODY 先脱敏后截断（`electron/tests/host-contract.js`）；E438/E440 关闭任意页面拿 host/伪造事件；E441 移除任意 JSON/DPAPI 读取。完整审计与剩余 P2 见 `docs/design/SECURITY_PRIVACY_AUDIT_2026-12-26.md`；离线通过，真实环境/安装版待真机。
- **P0-09 失败不破坏内容**：E406/E410/E415/E416 失败/切行/收编路径保留草稿；E422 非数组/无 id 响应不猜；E425 缺 shape 不显示 0 成功。离线通过，待真机。
- 本批次所有条目均遵循 `docs/GUARD_STANDARD.md` 的“行为优先、先红后绿”，未用新静态源码 pin 替代行为断言；旧 `tests/test_editor_input.js`/`test_f9_insert.js`/`test_document_switch.js` 的过时断言已迁移为正确契约（见 `docs/UNRELEASED.md`）。

## E377 虚拟列表周期 listRows 补丁状态单调（2026-12-24，已实现，离线通过，待真机）

- 现象（P0-05 相邻，v2.5.1 用户报告）：确认当前行后，先前已确认行偶发变回“已编辑”/“确认不上”；长文档（虚拟列表）更明显。
- 根因：`engine-sync.js` 虚拟列表周期补丁分支直接 `seg.status = row.status`，缺少 `applySnapshot` / status-sync 的单调保护。确认保护窗到期后，滞后的 `listRows` 行缓存 `edited` 投影把先前 confirmed/reviewer 行降级；非虚拟路径 `applySnapshot` 已有保护，故只在长文档命中。
- 修复：复用同一单调规则——当前 rank ≥ confirmed、incoming rank 更低且 `statusDowngradeAllowed` 未放行本机写回时，不直接降级，改为调用既有 `scheduleStatusVerification` 只读双源校验；`statusDowngradeAllowed` 本机写回放行与 `getFreshStatusAvailable() === false` 旧适配器语义保持，正文/锁定/字数更新照常应用。`app.js` 仅补两行依赖接线（4270→4272，预算 4318）。
- 守卫：`tests/test_engine_generation_guards.js`（虚拟列表 stale `listRows`：修复前 row1 confirmed→edited FAIL，修复后 PASS；正文更新、`statusDowngradeAllowed`、无 `rowStatuses` 旧适配器、双源验证可降级均覆盖）、`electron/tests/module-wiring-contract.js`、SMOKE E377；真机未复测前只写“已实现，待真机验证”。
