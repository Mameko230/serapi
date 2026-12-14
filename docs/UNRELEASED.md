# 未发版变更

> 基线：`v2.3.2`
> 最后更新：2026-12-14
> 维护规则：**每个合入 `main` 的功能或修复，作者在同一个 PR 里加一条**。`CHANGELOG.md` 和 `docs/RELEASE_$ver.md` 只在发版时由 release manager 从本文件整理，不在这里写发布历史。

## 待发版摘要

- 已合入 R2 行编辑/确认写回、Engine 网页端实时行刷新、长文档 TM/TB 显式 rowId 三项修复；E261–E263 仍待 2.3.2 Setup 复测。
- autosave-manager 草稿快照与逐行 timer 生命周期已实现，E264 待真机验证。
- confirm-coordinator 只读 watchdog 已实现，禁止后台自动二次确认；E250/E265 待真机验证。
- status-authority 统一状态来源分类与 pending 投影闸门，防止旧后台响应覆盖 save/confirm；E266 待真机验证。
- row-switch-orchestrator 统一切行选择会话与请求代际，A→B→A 重新读取且旧响应不污染行详情或缓存；E267 待真机验证。
- hits-manager 与 Bridge 按显式 rowId 隔离 TM/TB 请求和结果，旧 error/finally 不污染新请求；E268 待真机验证。
- document-switch fallback 成功后复用同一次明确 rows，避免额外 `listRows` 与空 preloaded 竞态；E269 待真机验证。
- target 输入不再默认失效并重新请求 TM/TB hits，本地高亮、草稿、live QA 与编辑代际保持独立；E270 待真机验证。
- 术语新增、编辑、快速新增和删除统一只失效当前行，保留其他行 cache/timer，不再重建工作区；Engine raw hits 在当前行请求前失效，E271 待真机验证。
- Tag canonical token 新增原生 occurrence 引用、PM/行 API 边界转换与逐序写回验真，规则样式改为局部 pill 投影；TM 整句/片段和换行拆分统一单次 token→run 投影。E272 普通 Tag、重复同形 F9/TM 整句/片段 view 与 E273 颜色规则已做 dev 真机验证，不同原生编号组合、direct 和其他规则操作待覆盖。
- F9 部分同形组、混合原生换行及明确额外副本统一由 workspace 写回计划绑定；`<br>` 改为项目规则，旧全局规则仅可显式导入。E274 的 4/7 F9、混合换行、额外副本、外来 Tag 零 PUT 和纯样式局部投影已做 dev view 真机验证，direct 待覆盖。
- 同语义弱行列表／后台／详情快照不再覆盖更强的源 Tag 原生身份，源内容真实变化时仍接受新快照；弱原生证据下 F9 零插入并提示等待详情。E274 dev 已验证列表刷新前后 7/7 身份保持、4 个 F9 写回与恢复；direct 场景未覆盖。

## 条目

| 状态 | 类型 | 标题 | PR / commit | 作者 | 真机/冒烟 |
|---|---|---|---|---|---|
| 待发版 | fix | R2 行文本差异允许写回，修复 Ctrl+S/确认静默跳过 | #100 / 8cbcec5 | lead | E261 |
| 待发版 | fix | Engine 网页端 input/状态变化触发实时行刷新 | #100 / 8cbcec5 | lead | E262 |
| 待发版 | fix | TM/TB 请求显式使用 rowId，修复长文档术语漏检 | #100 / 8cbcec5 | lead | E263 |
| 待发版 | fix | 切行草稿使用输入时快照，旧 timer 不读取新行 DOM | #118 / b3b6765 | lead | E264 待真机 |
| 待发版 | fix | 确认 watchdog 改为只读验证，禁止后台自动二次确认 | #119 | lead | E250/E265 待真机 |
| 待发版 | fix | 统一状态来源与 pending 投影闸门，旧后台响应不覆盖 save/confirm | #120 | lead | E266 待真机 |
| 待发版 | fix | A→B→A 重新读取详情，旧选择/请求不覆盖行或缓存 | #121 | lead | E267 待真机 |
| 待发版 | fix | TM/TB 按显式 rowId 分槽，旧请求不污染新状态 | #122 | lead | E268 待真机 |
| 待发版 | fix | 文档 fallback 复用明确 rows，避免空 preloaded 与重复读取 | #124 | lead | E269 待真机 |
| 待发版 | fix | target 输入不默认刷新 TM/TB，保留本地高亮、草稿与 QA | #126 | lead | E270 待真机 |
| 待发版 | fix | 术语修改只失效当前行，不重建工作区或清其他行缓存 | #128 | lead | E271 待真机 |
| 待发版 | fix | Tag 原生 occurrence、单一写回计划与局部规则投影 | #131 | lead | E272/E273 部分 dev 真机通过 |
| 待发版 | fix | TM 整句/片段与换行拆分保留同形 Tag 原生身份 | #132 | lead | E272 view 真机通过，direct 待覆盖 |
| 待发版 | fix | F9 部分同形组、项目换行及明确副本统一原生写回计划 | #134 | lead | E274 dev view 通过，direct 待覆盖 |
| 待发版 | fix | 弱段快照不得降级强 Tag 原生身份，弱证据 F9 零插入 | 本 PR | lead | E274 dev 身份保持通过，direct 待覆盖 |

## 详细记录

<!-- 发版时将此处内容整理到 CHANGELOG.md 与 docs/RELEASE_$ver.md，并清空待发版条目。-->

### fix: R2 行写回/实时刷新/术语检测（#100，已合入）

- R2 行：`shouldWrite = userEdited || changed`；已确认行文本确实变化时即使 `_userEdited` 丢失也允许 PUT，纯无修改 Ctrl+S 仍 no-op。
- 实时刷新：bridge `row_status.observe` 捕获 Engine input/组合输入，并可从选中行推断 rowId，触发 row-content refresh。
- 术语：TM/TB/prefetch/invalidate 传递显式 rowId，长文档虚拟行不再用 rowNo 推测 rowId。
- 守卫：`electron/tests/workspace-contract.js`、`tests/test_bridge_bundle.js`、`tests/test_hits_prefetch.js`；E261/E262/E263。

### fix: 切行草稿快照（#118，已实现，待真机验证）

- 新增 `autosave-manager`，统一拥有输入时 draft snapshot、逐行防抖 timer、立即保存与取消。
- 普通切行和切文档通过 `saveNow` 取消旧回调并保存明确快照；同 row 采用 latest snapshot wins。
- 仅改变本地草稿保存时序，不新增服务端写回、自动确认、队列、retry 或远端状态语义。
- 守卫：`tests/test_autosave_manager.js`、`tests/test_document_switch.js`、`electron/tests/workspace-contract.js`；E264 待真机。

### fix: 确认 watchdog 只读验证（#119，已实现，待真机验证）

- 新增 `confirm-coordinator`，统一拥有 watchdog timer 生命周期、状态读取和文本比较；`status-sync` 不再承担该职责。
- 普通 confirmed 行与 R2 行均只读验证；未收敛、文本变化或读取失败时保留现场并提示手动处理，不自动二次 `confirmSegment`，不伪造本地 confirmed。
- 新编辑或 `clear` 使读取中的旧验证失效；pending 窗口内不提前读取。
- 守卫：`tests/test_confirm_coordinator.js`、`tests/test_status_watchdog.js`、`electron/tests/workspace-contract.js`；E250/E265 待真机。

### fix: 多源状态投影统一 pending 权威（#120，已实现，待真机验证）

- 新增 `status-authority`，统一拥有来源分类、save/confirm pending 生命周期与投影闸门；ack/readback/明确用户操作是权威来源。
- 读取开始后新建的 pending 也不会被旧 `rowStatuses`、`listRows`、整文档快照、单行缓存刷新、后台事件或筛选状态覆盖，不再按状态 rank 放行；过期后恢复观察语义。
- 保存期间同样建立 pending，成功后清除并保持“保存不等于确认”；确认受理后保留 pending 等明确回执。未实现完整 confirm single-flight、跳行事务或 hits/document-switch 改造。
- 守卫：`tests/test_status_authority.js`、`tests/test_filter_runtime.js`、`tests/test_confirm_coordinator.js`、`electron/tests/workspace-contract.js`；E266 待真机。

### fix: A→B→A 切行详情会话（#121，已实现，待真机验证）

- 新增 `row-switch-orchestrator`，统一拥有 selection token、request token、同显式切行重建和切文档失效；`segment-detail` 改经该窄接口。
- 详情请求开始只标记 loading，成功且通过 selection/request/当前行校验后才标记 loaded 并写入缓存；A→B→A 会重新读取，旧 A/B 响应不得覆盖新 A。
- 本地编辑保护、hits 触发和 prefetch 逻辑保持原样；未实现完整 hits-manager、document-session、confirm single-flight 或跳行事务。
- 守卫：`tests/test_row_switch_orchestrator.js`、`tests/test_segment_detail.js`、`tests/test_filter_runtime.js`、`electron/tests/workspace-contract.js`；E267 待真机。

### fix: TM/TB 行关联与请求生命周期（#122，已实现，待真机验证）

- 新增 `hits-manager`，统一拥有显式 rowId 请求 token、响应行匹配和失效；缓存命中也会使旧请求失效，旧 catch/finally 不得写新状态或清除新 loading。
- Bridge 使用 `_tmByRow` 按 rowId 分槽，保留 `_tm` 仅作最近结果兼容视图；`tmHitsPoll(rowNo,rowId)`、结果和 `tm-hits` 事件都带 rowId，缺少显式 rowId 的请求/prefetch 直接拒绝，不再回退 rowNo-1。
- 仅实现 G2 行关联与请求生命周期；G5 document fallback、G6 target edit 触发矩阵、G7 术语局部失效及 document-session 不在本 PR。
- 守卫：`tests/test_hits_manager.js`、`tests/test_filter_runtime.js`、`tests/test_new_editor_hits.js`、`tests/test_hits_prefetch.js`、`electron/tests/workspace-contract.js`；E268 待真机。

### fix: 文档 fallback 复用明确 rows（#124，已实现，待真机验证）

- `document-switch` 登记为高风险 owner module；`waitForTaskDocument` 成功时返回并缓存同一次 `listRows` 的 rows/total/docUrl，不再只返回 boolean。
- fallback 成功后把这份明确投影传给 `refreshWorkspaceFromEngine(true, preloaded)`，避免额外读取观察到不同文档状态；空 rows、失败和过期切换仍走原路径。
- 仅实现 G5；G6 target edit 触发矩阵、G7 术语局部失效和完整 document-session 不在本 PR。
- 守卫：`tests/test_document_switch.js`、`electron/tests/workspace-contract.js`；E269 待真机。

### fix: target 输入触发矩阵（#126，已实现，待真机验证）

- `editor-input.js` 纳入现有 `target-editor` owner；删除每次有效 target 输入后的 `scheduleHitsRefresh` 依赖、调用与组合根 wiring，不再默认失效并重新请求服务端 TM/TB。
- dirty/localEditSeq、target-only 术语高亮、草稿快照、live QA、限制/标点和确认失效保持原路径；locked/IME 输入仍不触碰模型。
- AR 继续根据当前 source 与已有 hits 本地生成，不新增 AR 状态或服务端刷新；切行和显式刷新保持原语义。G7 术语局部失效不在本 PR。
- 守卫：`tests/test_editor_input.js`、`electron/tests/workspace-contract.js`；E270 待真机。

### fix: 术语修改的当前行局部失效（#128，已实现，待真机验证）

- `hits-manager` 新增 `afterTermMutation(deps)`，统一拥有当前行术语修改后的前端 cache/timer 失效、可见旧 hits 清理和局部刷新；不再递增全局 epoch、清空所有行或设置全局 Engine raw-hit dirty。
- `term-editor` 登记为高风险 owner；add/edit/quick-add/delete 成功路径统一只做局部失效，不再调用 `refreshWorkspaceFromEngine()` 重建工作区。
- 当前行局部请求使用 force/invalidate，保证 `invalidateHits(rowNo,rowId)` 先于 `tmHitsReq`；旧响应代际守卫和 stale-hit 插入保护保持。完整 document-session 不在本 PR。
- 守卫：`tests/test_hits_manager.js`、`tests/test_term_editor.js`、`tests/test_filter_runtime.js`、`electron/tests/workspace-contract.js`；E271 待真机。

### fix: Tag 原生 occurrence 与局部显示投影（#131）

- canonical token 同时持有语义身份与原生 source occurrence；workspace 唯一绑定，bridge 只消费并验真，旧数据仅在唯一原生或语义证据下恢复，歧义保留草稿并拒绝写回。
- 明确区分行 API 属性数组和 PM name-keyed attributes，避免数字下标成为属性名；view 在服务器响应后合并 PM 编号，direct 仅允许行 API 缺失编号，仍严格核对顺序与完整属性。
- 纯样式规则只刷新现有 pill，保留 DOM host、registry id/nativeRef 和光标；修复颜色输入与高级文本框重复 id。不同 output/NumID 的同形组合、direct 真机和其他规则操作仍待覆盖。
- 守卫：`tests/test_tag_core.js`、`tests/test_tag_identity.js`、`tests/test_newline_write_attrs.js`、`tests/test_tag_projection.js`、`tests/test_tag_profile.js`；E272/E273 部分 dev 真机通过。

### fix: TM 同形 Tag 整句/片段身份保留（#132）

- TM 映射直接返回带 source occurrence 的 canonical token，不再把 editor run 二次包装成 token；整句、片段、相似句和 concordance 继续共用 `tokensToRuns()` 唯一投影。
- TM 译文详情补齐既有 `data-hit-side="tgt"` 选区契约；换行拆分先把扁平 token 投影为 run，避免相邻同形 Tag 在 DOM 回读时丢失 nativeRef。
- `bindSourceTags()` 只在完整 native symbol 一致时消费显式 occurrence，无效或歧义引用仍在写回前拒绝，不放宽 preflight。
- 守卫：`tests/test_tag_core.js`、`tests/test_hit_insert.js`、`tests/test_editor_insert.js`、`electron/tests/workspace-contract.js`；E272 第 5 段 F9、TM 整句和含换行片段的 view 写回/恢复真机通过，不同 output/NumID 组合与 direct 待覆盖。

### fix: 部分同形组、项目换行与明确副本（#134，dev view 已验证）

- F9 从统一原始 occurrence 序列选择第一个未使用 Tag，携带完整 nativeRef；4/7 部分同形组不再被 hydration 当成未知重复。bridge 只消费 workspace 绑定结果，不再按 name/display/raw 自行猜配。
- 原始 runs 保留换行 token，workspace 按视觉顺序恢复 `<br>`/`mq:ch` 等原生身份；额外 Enter 使用当前项目最后定义的换行模板，无模板则零 PUT 并保留草稿。显式复制允许额外副本且不消耗 occurrence，无来源 Tag 继续拒绝。
- 全局只内置 `mq:ch`，其他换行由“服务器＋项目”方案定义；旧全局规则仅显式导入。纯样式保存只刷新局部 pill，换行结构或项目切换才完整重投影。
- 守卫：`tests/test_tag_write_plan.js`、`tests/test_f9_occurrence.js`、`tests/test_tag_core.js`、`tests/test_tag_identity.js`、`tests/test_tag_profile.js`、`tests/test_tag_projection.js`、`tests/test_newline_write_attrs.js`、`tests/test_newline_tags.py`、`tests/test_workspace_lines.py`、workspace-contract；E274 的 4/7 F9 保存/确认、明确副本、15 个有序换行及额外 `<br>`、外来 Tag 零 PUT、样式 0 次整树渲染均 dev view 真机通过，direct 待覆盖。

### fix: 弱快照保护 Tag 原生身份（本 PR）

- `segment-detail` 提供唯一同语义源快照合并器，详情、虚拟行列表和后台远端刷新复用；仅当完整文本／行结构／语义 token 序列一致且新快照更弱时保留既有强身份，真实源变化不继承旧 output/NumID。
- F9 选择后增加统一 `hasWritableNativeRef` 防线，弱证据零 DOM 插入、零 PUT；`missingTagAttrs()` 和服务器验真未放宽。
- 守卫：`tests/test_segment_detail.js`、`tests/test_f9_occurrence.js`、`tests/test_tag_core.js`；E274 dev 行列表刷新前后 7/7 原生身份保持，4 个 F9 occurrence `0–3` 写回、行接口回读与恢复通过。5 段文档 view 始终挂载，direct 未覆盖；latest 仍需完整 P0 真机矩阵。
