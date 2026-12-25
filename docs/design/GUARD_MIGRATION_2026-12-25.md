# 守卫迁移收口账本（2026-12-25）

> 回答：**存量守卫按 [GUARD_STANDARD.md](../GUARD_STANDARD.md) 迁移到什么程度、哪些行为现在由什么守护、保留的静态项为什么保留？**
> 权威规则仍是 `GUARD_STANDARD.md`；本文件只记录本次迁移的计数、映射、保留理由与证据。迁移基线 `v2.5.4`；相关 E385–E396 随后随 **2.5.5** 发布（历史记录）。

## 1. 结论

- **收口标准**：`GUARD_STANDARD.md` §6.5 / §8。`electron/tests/workspace-contract.js` 中**不再存在行为逻辑只靠源码 pin 的 A 类守卫**；保留的静态项全部是接线/登记/依赖/架构/预算/安全策略/稳定视觉 token，并带分组理由与行为测试/SMOKE 链接。
- **workspace-contract**：`447` → **`205`** 条断言；静态 `415` → **`173`**（−242，−58%）；6 个 VM 行为块 / 32 条断言保持原样（26 条真实行为 + 6 条切片存在性）。最终 173 条静态断言全部位于理由注释之后的 B/C 组；107 个注释组中 106 个链接了行为测试或 `host-contract`，Windows caption 几何组明确写为不可在 Node 执行的视觉 SMOKE 项。
- **行为层面**：迁移批次 8–12 在测试文件净增 **+217 / +797 / +1044 / +243** 条断言（另有大量 `fail()`/行为检查未计入），全部执行真实模块、VM 源码切片或真实主进程/宿主片段；不复制被测算法。
- **P0**：P0-01…P0-09 的行为守卫只增不减；写回 Tag 水合 + 严格 readback、确认/状态、hits 生命周期、选区/焦点、剪贴板等均有行为覆盖。真机状态不变：E385–E390 仍待发版/待真机，不写成已安装版验证。
- **迁移中发现的真实产品缺陷**按准则单开修复 PR，不夹带进 test-only PR：E388（PR #338）、E389（PR #345）、E390（PR #348）。

## 2. 批次与计数

| 批次 / PR | 合入 | workspace-contract | 主要迁移内容 |
|---|---|---:|---|
| 起始（`0efa8b4`，准则合入） | #341 | 447（32 VM + 415 静态） | 审计基线：A 类行为逻辑大量由源码 pin 代替 |
| batch 6 | #342 `dacf59d` | 365（−82） | 桥接 fail-closed、hits 失效策略、highlight 单通道/IME、stale rAF/focus、detail dedupe、E340 aliases、targetStateText |
| batch 7 | #343 `cc3fe96` | 350（−15） | F9、零 activateRow、TM Tag 映射、滚动/background 不改焦点、慢 partiallyEdited pending、虚拟文档切换顺序、hits chips/detail/row patch、page-meta、uiConfig setter |
| batch 8 | #344 `c64f014` | 348（−2） | E282 hits 生命周期、E281/E301/seg-return 光标与布局、clipboard DOM copy/cut/paste、full_document_ops；净 +217 assert；发现 E389 |
| E389 fix | #345 `43726c2` | 348 | sidecar normalize 快照省略 `hits`，修复同文档全量快照误清空命中；修复前红/后绿 |
| batch 9 | #346 `0286ed2` | 310（−38） | 主进程更新/隐藏 Engine 路由/宿主生命周期（host-contract 163→384）、context/QA/jump/preview/selection、settings/dictionary/background/hits cache；净 +797 assert；发现 E390 |
| batch 10 | #347 `2097a8a` | 279（−31） | 虚拟块缓存/脚手架/列表滚动/splitter、Tag 渲染/规则编辑/写回绑定、标点 range/overlay、native status filter 顺序、line-count、相似句、文档切换、task picker、startup motion/draft/dictionary/status probe/layout batching/F9 reveal/hits timeout；净 +1044 assert |
| E390 fix | #348 `e84a2ff` | 279 | `removeCookieSnapshots` 的 HKCU 键单反斜杠转义丢失 → 修正为真实 `HKCU\Software\Serapi`；行为测试修复前红/后绿 |
| batch 11–12（本 PR，收口） | 本 PR | 279 → 247（−32） | 末端 12 个 A 残余（写回 Tag 水合/readback、dom-status 行刷新、详情历史、状态映射、超限提示、TB 名、整句插入路由、quick-term 迁移、缓存重聚焦、tooltip 门/锚点、sidecar 进度）+ 22 条已覆盖 A pin + 3 个其他文件弱 A；净 +243 assert（含 batch 12 行为新增） |
| batch 13–14（本 PR，收口） | 本 PR | 247 → **205**（−42；静态 215→173） | workspace-contract C 类 trim（49 删 / 22 收敛）+ 173/173 静态 B/C 理由与行为链接；其他文件 C 类（ui contrast/startup motion/motion spec/dictionary/similar/hits view/clipboard 等）收敛为稳定结构 token，行为 harness 不变 |

> 行号会随 trim 变化；对应关系以“行为测试文件/断言消息/模式”为准，不把旧行号写进权威规则。

## 3. A 类行为化映射（现役行为守卫）

| 原静态主题 | 现役行为守卫（示例） |
|---|---|
| 主进程更新管线、SHA-256、`.part`/目录回退、权限→release、feed-first/force/retryAt、Atom→API digest、ETag/304、缓存只作网络失败回退 | `electron/tests/host-contract.js`（真实 main 更新管线 VM）；`tests/test_update_center.js`、`tests/test_update_overlay.js`；`tests/test_e282_hits_pane.py`（E389 载荷） |
| 隐藏 Engine 路由先恢复文档再转发 concordance；宿主激活/第二实例/托盘/did-fail-load/profile 迁移/旧 cookie 清理（含 E390 键名） | `electron/tests/host-contract.js` |
| 隐藏 Engine 仍轮询；长文档状态退避 1200→18000 / 1200→12000 等 | `tests/test_engine_refresh_timing.js` |
| E282 hits 生命周期：detail/同文档快照不清空、docChanged 清理、窗口滑动/loadMore 重载、后台失败静默/接管失败收敛、AR 身份 | `tests/test_segment_detail.js`、`tests/test_filter_runtime.js`、`tests/test_engine_generation_guards.js`、`tests/test_hits_core.js`、`tests/test_hits_view.js` |
| 命中缓存上限 24/淘汰、150ms 重验证、20s 自动刷新、选中项身份、filter counts | `tests/test_filter_runtime.js`、`tests/test_hits_view.js` |
| E281/E301/seg-return 光标/滚动/折行 hit-test、F9 reveal fallback、preventScroll、source-only 跳过 | `tests/test_target_caret.js`、`tests/test_editor_render_guard.js`、`tests/test_editor_insert.js`、`tests/test_editor_input.js`、`tests/test_e281_caret_scroll.py`、`tests/test_seg_return_direction.py` |
| 虚拟块/脚手架：迟到 total、较小快照不替换脚手架、100 行块/8 块缓存、并发/优先级、URL 种子、重载、锚点/nearest/reveal、splitter rAF | `tests/test_virtual_block_generation.js`、`tests/test_engine_generation_guards.js`、`tests/test_segment_list_perf.js`、`tests/test_segment_memory.js`、`tests/test_workspace_splitter.js` |
| 上下文/preview：previous 同说话人≤2、无 after、speaker 传播、preview map、首 preview 单次重试、缓存重聚焦仍刷新 context/hits | `tests/test_preview_context.js`、`tests/test_segment_detail.js` |
| QA：focus 高亮侧别/跨节点/排除 pill、切段 320ms 最新 hits、live lint、ambient idle 取消 | `tests/test_qa_focus.js`、`tests/test_qa_view.js` |
| 跳转：超时/防重入/陈旧 total 接受、filter 警告；首屏可编辑渲染顺序；自动加载；task picker 隐藏 Engine；无权文档清空 | `tests/test_jump_dialog.js`、`tests/test_tm_jump_virtual.js`、`tests/test_segment_detail.js`、`tests/test_engine_events.js`、`tests/test_home_view.js`、`tests/test_task_picker.js` |
| 选区/焦点：pane 选择记忆、toolbar/pane 点击保留、outside 清除、CSS highlights、跨行 covered Tag pill、remembered target selection、preserveCaret | `tests/test_term_editor.js`、`tests/test_editor_actions.js`、`tests/test_editor_insert.js`、`tests/test_editor_render_guard.js` |
| 编辑器/Tag：F3 pair 标记/pointer/focus 切换、f3-mapped、label fallback、source pill 规则编辑、quick-classify 仅 source、repair 绑定、source-only 对齐不产生尾部 Tag、Backspace route B 单步撤销、空行排版 | `tests/test_tag_projection.js`、`tests/test_tag_profile.js`、`tests/test_editor_render_guard.js`、`tests/test_target_edit.js` |
| 标点：range 复用/overlay 节点复用/增删、resize/ResizeObserver、quote-pair 静默、tooltip glyph 门/锚点/clamp、convert | `tests/test_punctuation_initial_highlight.js`、`tests/test_punctuation_core.js`、`tests/test_filter_runtime.js` |
| 写回 P0：Tag 水合→write→verifySymbols readback、重复 occurrence 顺序、错序/重复回读拒绝、`allowMissingNativeIds` 仅 direct、畸形 Tag 零 PUT | `tests/test_write_flow_guards.js`、`tests/test_tag_core.js`、`tests/test_tag_write_plan.js`、`tests/test_direct_write.js`（row-view-stale 重载） |
| 状态：raw memoQ 归一化/标签/class（partiallyEdited 等）、dom-status 行级刷新（120ms 去抖、仅 wanted、冲突/缺失 `refreshRowCacheByRow(seg.no)` 重读、排队、代次丢弃） | `tests/test_row_status.js`、`tests/test_status_authority.js`、`tests/test_engine_events.js`、`tests/test_engine_refresh_timing.js` |
| 详情/历史：TB 内嵌 detail/sourceLang 复用、TM token 校验、历史归一化/创建行抑制/旧 meta/转义、sidecar 旧字段映射 | `tests/test_hits_detail.js`、`tests/test_sidecar_hit_tokens.py`、`tests/test_concordance_view.js` |
| 剪贴板：copy/cut/paste 三格式、混合只纯文本、`execCommand("delete")`/失败回退、选中 Tag 绑定/跳过计数、外部只取 text/plain | `tests/test_clipboard_e378.js`、`tests/test_confirm_badge_e383.js` |
| 设置/词典/账户/背景：info 折叠、line-count、legacy 主题迁移、saveUiConfig 顺序、账户 name/ID opt-in/forget/reopen、remember-last-doc、词典 boot 竞态/搜索、背景 picker/blob/luma、卡片显隐、More、rememberAssetQuery | `tests/test_ui_config.js`、`tests/test_settings_view.js`、`tests/test_settings_actions.js`、`tests/test_home_view.js`、`tests/test_dictionary_view.js`、`tests/test_dictionary_view.py`、`tests/test_window_background.js`、`tests/test_filter_runtime.js` |
| 资产/行/状态探针/性能：非 JSON 拒绝、statusProbe 只读三源、layout 读写批处理、adapter 归一化、saveDraft 诚实、startup veil/主题缓存、progress transform、draft/dictionary | `tests/test_assets_panel.js`、`tests/test_row_status.js`、`tests/test_workspace_perf_guards.js`、`tests/test_adapter_contract.js`、`tests/test_draft_note_honesty.py`、`tests/test_startup_motion.py`、`tests/test_motion_spec.py` |
| 文档切换/任务：dirty 弹窗/save/discard 四标记、cached rows/preloaded total、ready 复用、350ms 一次刷新、分组/角色进度、hideEngine、无权清空 | `tests/test_document_switch.js`、`tests/test_task_picker.js`、`tests/test_segment_memory.js` |

## 4. 保留的静态项（B 类 + 稳定视觉 token）

**原则**：`GUARD_STANDARD.md` §4.1 允许的接线/登记/依赖/架构/预算/构建/安全策略/稳定视觉 token 才保留；行为测试已覆盖的同一逻辑不再 static pin。

- **B 类（workspace-contract 173 条静态的主干）**：模块脚本/注册/依赖注入与 owner shell（如 tag-profile、filter-query、row-switch-orchestrator、tag-core 不被 app 复制）；Engine API allowlist 条目；host IPC/preload 通道（download/progress/checkUpdate、engine-route）；关键 DOM 标记锚点（overlay、jump、limit、bg/theme 控件、home 入口等）；移除旧策略/旧兼容的负向缺席（旧 filter 策略、旧 pane selection bar、旧 exact concordance、旧 limit presets）；安全/隐私策略（无 raw body、无遥测、engine-route 不带 URL 的事件载荷策略）。每组前有 `Static wiring / allowlist policy / ownership / markup anchor / policy negative` 之类理由，并尽量链接行为测试。
- **稳定视觉/结构 token**：字体 token 全量扫描、主题 token 对、highlight 层选择器（`::highlight(...)`）、reading-layer/scrim token 名、caption drag-region、`.seg` 虚拟滚动无过渡的稳定结构检查、行高/space-marker 视觉几何常量、`#updateOverlay [hidden]`、reduced-motion gate 等。它们是稳定 selector/token/结构，不是注释、文案、精确色值或整段 CSS；无法在 Node 执行的外观/几何由 SMOKE/视觉检查记录（E146/E256/E257/E368/E372/E374/E376 等）。
- **C 类清理**：删除注释 pin、中文文案 pin、精确 rgba/hex/px/blur/magic、markup 顺序/缺席负向、巨型混合断言、内联 SVG 路径等 49+；剩余混合断言收窄为稳定 selector/token。其他测试文件（ui contrast/startup motion/motion spec/dictionary/similar/hits view/clipboard/update overlay/home/segment memory）同类清理；行为 harness 一条未删。
- **不保留的 A**：审计在 `e84a2ff` 指出的 12 个残余 A 项（6 gap + 7 partial 中的去重项）及 22 条已覆盖 A pin 全部删除/行为化；其他文件仅 3 个弱 A（`test_direct_write` row-view-stale、`test_segment_memory` focusAfterRender、`test_auto_advance_focus` 状态声明）亦已行为化。最终静态项中无 A 行为逻辑。

## 5. 迁移中发现的缺陷（单开修复）

| 编号 | 发现 | 根因/修复 | 守卫 | 状态 |
|---|---|---|---|---|
| E388 | Ctrl+Q quick-add 空响应体诊断不可达（batch 6/7 间发现） | 空 500/409 错误文本重建；显式服务端消息保留 | `tests/test_term_add_diagnostics.js` | PR #338；离线通过 + 合成文档响应注错 5/5；自然空响应/409 待复现 |
| E389 | sidecar normalize 快照总带 `hits: []` 绕过 applySnapshot 保留门（batch 8 发现） | normalize 快照省略 `hits`；docChanged 路径仍显式清理 | `tests/test_e282_hits_pane.py`（真实 sidecar normalize）+ filter/engine 行为 | PR #345；离线通过；真实 memoQ/安装版待真机 |
| E390 | `removeCookieSnapshots` 的 HKCU 键单反斜杠转义丢失，`reg delete` 实际键 `HKCUSoftwareSerapi`（batch 9 发现） | 改 `'HKCU\\Software\\Serapi'`；其余清理形状不变 | `electron/tests/host-contract.js` 假 reg 精确键名 + 调用形状；修复前红/后绿 | PR #348；离线通过；真实 Windows 旧键清理待 SMOKE E390 真机 |
| E391 | TM 命中详情缺少“更新”历史：bridge TM 映射丢弃 `modifier/lastModified`，sidecar TM 分支无旧键回退（收口复核发现；与 TB 不一致） | bridge TM 转发 `modifiedBy=modifier`/`modifiedTime=lastModified`（19 位）；sidecar TM 补 `|| modifier`/`|| lastModified`，显式 `modified*` 优先 | `tests/test_new_editor_hits.js`（TM push）、`tests/test_sidecar_hit_tokens.py`（旧键/显式优先；修复前红/后绿）、`tests/test_hits_detail.js`（历史渲染） | 独立 PR；离线通过；真实 memoQ TM 响应待 SMOKE E391 真机确认 |

**迁移中记录但未夹带产品改动的边界观察**（留待产品判断/真机证据，不当作已修复 bug）：

- **TM 历史旧键（已由 E391 修复）**：原 bridge TM 映射丢弃 `modifier/lastModified`、sidecar TM 无旧键回退，导致 TM 详情缺“更新”行；已在独立 E391 PR 修复并加行为守卫，真实 memoQ TM 响应待 SMOKE E391 真机确认。
- **`scheduleLiveQaLint(seg, 0)` 的有效延迟（已由 E392 改进）**：原实现传 0 实际仍为 320ms；已单独实现真正 0ms（下一 macrotask），并与在飞 hits 刷新/未完成 detail 合并、QA 结果签名短路，避免重复 lint/旧结果闪烁；输入与切段仍保留 320ms 去抖。守卫见 `tests/test_qa_view.js`、`tests/test_filter_runtime.js`。
- **`HITS_REVALIDATE_AFTER_MS`（已清理）**：原常量已定义但未被读取，实际缓存重验证路径为选中缓存项后的 `scheduleHitsRefresh(seg, "switch", 150)`（已行为覆盖）。已在独立清理 PR 中删除该死常量并修正过时注释；无运行时行为变化。

## 6. 其他现役测试

- `tests/*.js` / `tests/*.py` / `electron/tests/*-contract.js` 全量扫描：未再发现 P0 级行为逻辑只靠源码 pin 的项；其余静态为 B（构建/平台/发布/docs/policy/握手/allowlist）或已收敛的稳定视觉 token。迁移后 P0/feature/bug 索引与测试同在；`workspace-contract` 只作接线/登记/策略/稳定 token 补充，不再被当作模块行为测试。
- 测试文件总数不变：**40 Py / 143 JS**（`run_all.py --full` 口径）；无新增/删除文件。
- P0 真机待办未变：E385–E390 待发版；不把离线行为通过写成安装版通过。

## 7. 验证与回滚

```text
python tests/run_all.py --full        # 183/183 passed
npm --prefix electron test            # 12/12 PASS
python scripts/check_arch.py          # CHECK_ARCH: PASS
git diff --check                      # clean
```

- 迁移批次为 test-only（A 类）；E388/E389/E390 为独立修复 PR，各自含修复前红/修复后绿证据与账本记录。
- 回滚：各批为独立 squash commit（见 §2）；本收口 PR 可整体 revert，不影响产品行为。
- 真机：本账本所有批次未执行真实 memoQ 写回/安装版冒烟；真机证据仍以 `docs/SMOKE_RESULTS.md` 与 `docs/BUGS.md` 标注为准。
