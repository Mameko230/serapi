# P0 守卫索引

> 用途：把 `docs/MUST_DO.md` 的 P0 红线映射到具体守卫、真机步骤和当前状态。
> 非 P0 的功能维持清单见 `docs/FEATURE_GUARD_INDEX.md`。
> 修改任何涉及 P0 的代码前，先找到对应编号；改完后必须让对应守卫变绿，或明确标记“待真机验证”。

状态：
- ✅ 有离线守卫且通过
- 🧪 有守卫，但仍需真实 memoQ 文档验证
- ⏳ 尚未有可用守卫 / 需要补运行时校验

| 编号 | P0 不变量 | 离线守卫 | 运行时/真机 | 状态 |
|---|---|---|---|---|
| P0-01 | 不写错行：写回只能落到当前选中段的 rowId | `tests/test_direct_write.js`；`electron/tests/workspace-contract.js` 的 direct row PUT 断言 | SMOKE E65、E68；写后服务器回读 rowId | 🧪 |
| P0-02 | 不假保存：服务器未确认就不能显示成功 | `tests/test_direct_write.js`；`tests/test_row_statuses_api.js`；workspace contract 状态只读刷新断言 + 慢网确认 pending | 写后重新读取目标行内容；失败保留草稿 | 🧪 |
| P0-03 | 不丢译文：切段/滚动/刷新/重启后已保存内容仍在 | `tests/test_save_flow.py`；`tests/test_segment_sync.py`；SMOKE E55/E65 | 真实长文档保存后刷新/切文档回读 | 🧪 |
| P0-04 | 确认不错行：写回和确认使用同一 rowId | `tests/test_row_actions.py`；`electron/tests/workspace-contract.js`；row_ops 接受并校验显式 rowId | SMOKE E68/E87；确认后服务器状态回读 | 🧪 |
| P0-05 | 不无意改状态：无编辑时已确认行保持已确认 | `tests/test_row_status.py`；`tests/test_status_bridge.js`；`tests/test_row_statuses_api.js`；workspace contract 无修改不写回 + 不永久 pin + rowIds/双源校验断言；`tests/test_similar.js`（相似句只进本地草稿，不自动保存） | SMOKE E57/E71/E80/E88；自动跳转/Engine 直接编辑后检查状态 | 🧪 |
| P0-06 | 换行 Tag 不丢/不多：对齐行不产生尾部 Tag；编号与源 tag 一致 | `tests/test_newline_runs.js`；`tests/test_newline_tags.py`；`tests/test_newline_write_attrs.js`（view 节点 + PUT symbol 都带源 output；F9 hydrated token 回退 canonical symbol）；`tests/test_sidecar_hit_tokens.py`（TM Tag 保留） | SMOKE E56/E72/E82；真实多换行 Tag/TM 插入对比 | 🧪 |
| P0-07 | 不绕过权限：只读/锁定/跟踪修改/WritePolicy 必须拒绝 | `tests/test_write_policy.py`；`tests/test_save_flow.py` | 真实只读/锁定/跟踪修改文档冒烟 | 🧪 |
| P0-08 | 不泄露隐私：真实 URL/GUID/项目名/正文不进提交、日志、截图、fixture | `tests/test_api_fixtures.py` 的 synthetic/URL/GUID 检查；`tests/test_process_guards.py` 账本守卫 | 提交前人工脱敏检查；截图/日志抽查 | 🧪 |
| P0-09 | 失败不破坏内容：写回/确认失败不清空本地编辑 | `tests/test_save_flow.py`；`tests/test_incremental_sync.py`；workspace-contract（Tag attrs 预检/分阶段失败文案） | 真实写回失败后切段再回来，内容仍在；E168 | 🧪 |

## 写回回执与文档隔离（2026-12-06，已实现待真机）

- P0-01/04：写回和确认捕获相同 rowId 和 Engine 页面；异步确认按请求号匹配，同号跨文档不得影响当前编辑。`tests/test_workspace_write_receipts.js`、`tests/test_new_editor_actions.js`；PR22-SAVE / PR22-CONFIRM。
- P0-02/05/09：pending 不是确认成功；HTTP 拒绝和缺回执不报成功；新编辑不被回执重绘或清草稿；无修改不 PUT。相同运行时守卫；PR22-SAVE / PR22-CONFIRM。
- P0-03/08/09：草稿槽按服务器、项目、文档和行隔离；复用行窗口仍需核对当前 Engine 页，遗留槽不猜不删，测试只用合成资料。`tests/test_workspace_write_receipts.js`；PR22-DRAFT。
- P0-07：写回和纯文本补确认仍走 WritePolicy；禁止跨页发送，真实只读、锁定、跟踪修改待 PR22-SAVE / PR22-CONFIRM。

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

规范见 [UI_TAG_SPEC.md](UI_TAG_SPEC.md)。真机通过前只能写“已实现，待真机验证”。

## 运行时守卫要求（P0 完成前必须补）

- 写回成功后从服务器重新读取目标 rowId 内容，不一致就报错，不显示成功；
- 确认成功后重新读取目标行状态，不能只改本地 badge；
- 写回和确认使用同一个 rowId，并在失败时保留 `_dirty` 和编辑器内容；
- 没有用户编辑/保存意图时，不调用改状态的 Engine 写操作。

## 每次改动的检查顺序

1. 找到受影响的 P0 编号；
2. 先跑对应离线守卫；
3. 跑全量离线测试；
4. 跑全部 Electron contracts（当前 10 个，以 `electron/package.json` 的 `test` 为准）；
5. 涉及真实行为的，执行对应 SMOKE；
6. 没有真机结果时，交付说明只能写“已实现，待真机验证”。

## 当前明确待真机

- P0-01/P0-02/P0-04/P0-06：真实长文档滚动加载后写回、确认、刷新持久化；
- P0-05：确认后自动跳转，下一段已确认时状态不变；
- P0-03/P0-09：真实失败后内容保留；
- P0-08：提交前人工脱敏。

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
