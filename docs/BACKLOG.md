# 待做需求清单（当前主线）

> 只保留当前 Electron 主线仍需处理的需求。1.x/PyQt 时代的旧需求池已归档到 [archive/1.x-pyqt/BACKLOG_1.x.md](archive/1.x-pyqt/BACKLOG_1.x.md)。
> 当前版本：`v2.5.7`（latest）。
>
> 状态约定：`待确认` / `方案中` / `开发中` / `待真机` / `已完成`。
> 每个实现项落地前先给方案或预览，经用户确认后再改代码。
> 2026-12-08 补充：P1-1 供应链、P1-2 真机矩阵、P1-3 性能基准、P2-1 文档归档、P2-2 module owner 已登记为 15–19。

## P0：输入与发布门禁

### 1. 状态抖动 / 段信息时序验证

- 状态：`已关闭临时 trace`
- 现状：临时诊断 trace 已移除，避免敏感数据落盘；现有离线状态机测试与 `SMOKE_RESULTS` 为唯一依据。
- 后续：如再复现，先补可复现的离线状态机测试，再按 `docs/SMOKE.md` 做真机验证，不重新引入全文诊断日志。

### 2. 真实权限/只读/锁定/跟踪修改复核

- 状态：`部分安装版：锁定行与跟踪修改通过（2026-12-25 v2.5.5 真机）；只读文档待真机`
- 内容：只读文档、锁定行、跟踪修改、缺 rowId 的写保护；确认失败不显示成功、不丢本地内容。
- 守卫：`docs/P0_GUARD_INDEX.md` + `docs/SMOKE.md` 对应条目。

## P1：下一版前

### 3. PR #6 i18n 骨架落地

- 状态：`已完成`
- PR #6 已按评审回复修复并合入 `main`：冲突标记、preload 兜底、文档路径、语法门禁、known-debt 双向断言。
- 后续：按界面域分批迁移，先 workspace 设置/编辑器/toast，再 TM/TB、术语、语词检索；`i18n-known-debt` 只减不增。

### 4. 新编辑器 Ctrl+E 术语添加

- 状态：`已实现，待真机验收`
- 现状：新版编辑器 Ctrl+E 走 `openTermEditor`（`#termOverlay`）与 REST 术语接口；旧版编辑器适配已退役，不再作为 fallback。
- 目标：新版也能打开术语添加浮层，术语库读取/添加/错误提示与旧版行为一致；不允许失败时改写当前译文。
- 守卫：真实术语库读取/添加、关闭浮层后译文不变、只读库拒绝。

### 5. 长文档性能

- 状态：`已实现分块行模型，待更大文档测量`
- 依据：`docs/design/PERFORMANCE.md`
- 先做：500/1000/2500 段下的列表加载、滚动、选段、保存/确认耗时基线；不要先猜优化。
- 可能方向：增量列表、轻量状态接口、窗口化、状态轮询进一步降频。
- 验收：滚动/选段不卡死，选段/保存延迟有基线对比；不牺牲 P0 写回正确性。

### 11. Ctrl+E 默认术语库按项目记忆

- 状态：`已实现，待真机双项目验证`
- 现状：`QuickTermMemory` 已按项目保存到 `serapi:quickTermMemoryByProject`；旧全局记忆作为迁移回退。
- 目标：Ctrl+E（以及 Ctrl+Q 快捷添加）记住**每个项目最后一次选择的术语库**；切回该项目自动选中；没有项目记忆时回退全局/当前默认。
- 约束：项目 key 使用现有 `tagProfileProjectKey` 或工程 URL 的脱敏 hash，不把真实项目名/GUID 写进日志；记忆只存术语库标识和显示名；设置里可清除当前项目默认。
- 守卫：离线配置/项目 key 测试 + 真机两个项目来回切换；SMOKE 新增 E112。

### 12. 首次可编辑延迟与 TMTB 加载关系

- 状态：`窗口化首版已完成，待长文档基线复测`
- 现状：`segmentInfo` / QA 已移出首次可编辑前置条件；编辑器先渲染，段列表重绘延后；2150 段列表改为约 16 行窗口 + 上下 spacer。
- 初步：2,150 段选择未加载第 2000 段，首次可编辑约 172ms（dev，`SERAPI_PERF=1`）；列表真实 DOM 由 2150 行降到约 16 行。
- 后续：继续拆 `readSegment` / normalize / segmentInfo / lint / hits 的独立耗时；观察长距离拖动时的窗口高度校正。
- 守卫：`detailFirstEditable` 计时 + workspace-contract；SMOKE E113。

### 6. 相似句/模板范围与质量

- 状态：`待确认`
- 现状：默认检索已加载段，支持显式全文扫描；子句模板按标点/片段启发式对齐，`『…』` 需人工核对。
- 可选方向：明确“加载范围/全文扫描”的产品边界；为模板增加更强的对齐提示或人工确认。
- 不承诺：未加载段自动全文扫描、自动改写译文。

### 7. 行状态过滤 / 跳行边界

- 状态：`开发完成，待真机`
- 现状（2.0.5）：段列表分类改为 `全部 / 确认 / R1 / R2 / 拒绝`，正常路径走 memoQ 原生
  `filterSet.status`（全文 API，`rangesByRowIds` rowId → 段号）；原生不可用/失败才回退全文状态
  扫描并标注；原文/译文过滤统一为一次性全文语料扫描 + 缓存 + debounce + 序号守卫，结果段号驱动
  列表；清除过滤恢复完整骨架/滚动。过滤状态下跳行只允许命中段。
- 目标（已实现）：不再静默显示不完整结果；扫不全时明确报错并保留上次结果。
- 剩余：真实长文档分类命中/原生返回行/状态枚举/耗时待真机（SMOKE E104/E105）。
- 依据：`docs/design/FULL_DOCUMENT_OPS.md`、`docs/design/PERFORMANCE.md`。


### 13. 自定义 QA 规则构建器（B 项，后续）

- 状态：`待确认 / 后续`
- 本次只做 A：QA 无启用规则时的空态 CTA 打开现有质量检查规则面板。
- B 目标：新增自定义 QA 规则数据结构（规则名、类型、范围、模式/参数、严重级别、是否启用），接入 lint 执行、规则构建器、导入导出与设置持久化。
- 约束：不要把 Tag 规则构建器直接当 QA 规则构建器复用；两者领域不同。
- 需要确认：支持哪些规则类型（数字、术语、正则、行长、Tag、禁用词等）和默认规则迁移策略。
- 守卫：规则匹配单测 + 空态/构建器 contract + 真机冒烟。

### 14. 个人词库 XLSX / CSV / ZIP 双语导入（issue #17）

- 状态：`待确认 / 方案评审`
- 现状：2.2.1 只接受 Serapi JSON；非 JSON 已给格式提示。现有资产模型为 `term + translations[]`。
- 目标：CSV/TSV 先行；XLSX 先评审解析依赖（SheetJS/ExcelJS 或 sidecar openpyxl）；ZIP 只做受限解包并复用 JSON/CSV 路径，不执行任意文件。
- 交互：导入前预览原文/译文/备注；同 source 多行合并为多条 translations；资产列表补译文小字，详情显示释义数。
- 守卫：解析/合并单测 + 导入预览 contract + SMOKE E169；不得使用真实项目数据。

### 15. 供应链治理：pin + lock + grouped updates

- 状态：`已实现（2026-12-25；精确 pin、Dependabot 分组、runtime audit；守卫 tests/test_dependency_policy.py）`
- 现状：Electron 本体已精确钉死，但 `electron-builder`、`ws` 仍有 caret 范围；依赖升级主要靠记忆。
- 目标：
  - `electron-builder`、`ws` 改为精确版本并保留 `package-lock.json`；
  - Dependabot/Renovate 分组：electron-builder 单独 PR、ws 单独 PR、普通 dev patch/minor 一组；
  - CI 增加 `npm audit --omit=dev` 或 runtime dependency 漏洞检查；
  - GitHub Actions 尽量 pin 到 commit SHA。
- 验收：runtime dependency 精确 pin；依赖 PR 必跑 CI；升级失败可回滚 lockfile；不靠关闭依赖机器人解决噪音。
- 非范围：不做自动合并依赖升级。

### 16. 真机验证矩阵执行

- 状态：`矩阵已进 release checklist，待持续执行`
- 现状：`docs/RELEASE_CHECKLIST.md` 3.1 已加入“改动类型 → 离线测试/contract/真机”矩阵；P0 项仍需真实 memoQ 回执。
- 目标：每次 PR/发版按矩阵选择最小验证，不再靠记忆；P0 项不得长期停留在 🧪 而无回执。
- 验收：
  - 每个改动类型都有明确最小验证；
  - release checklist 引用矩阵；
  - P0 待真机项和 `docs/P0_GUARD_INDEX.md` 状态一致；
  - 未跑真机的 P0 只能写“待真机”，不得写“已修复”。

### 17. 性能基准门槛

- 状态：`部分实现（2026-12-25）：CPU 路径预算见 tests/test_perf_budget.js；真实 memoQ 网络/启动路径仍待脚本化与真机采样`
- 目标：把已有性能优化固化成可复现脚本：
  - 100 / 500 / 1000 / 2500 段加载；
  - 滚动 30 秒帧率；
  - 选段延迟；
  - Ctrl+Enter 写回延迟；
  - TM/TB 命中刷新延迟；
  - 启动到工作区可用时间。
- 建议门槛：2500 段滚动不白屏；常规选段 <100ms；正常网络 Ctrl+Enter <300ms；自动进入工作区按 SMOKE 记录 3 次。
- 验收：脚本可复现；结果写入性能记录；重大性能 PR 附前后对比；基准不牺牲 P0 写回正确性。

## P2：macOS 与发布信任

### 8. macOS 签名 / 公证

- 状态：`待外部条件`
- 现状：arm64/x64 dmg/zip 未 Developer ID 签名、未公证；Gatekeeper 需手动放行。
- 目标：签名 + 公证 + 首次打开流程文档化；真实登录/写回/菜单栏/托盘真机验证。
- 相关：`docs/release/RELEASE_MACOS.md`、`docs/release/SIGNING_SIGNPATH.md`。

### 9. 文档与社区

- 状态：`已完成归档 / 持续维护`
- 本次已将 1.x/PyQt 交接、路线、限制、需求归档到 `docs/archive/1.x-pyqt/`；
- 后续：README/ROADMAP 与入口文档保持当前 Electron 主线信息；文档和截图只用假数据。

### 18. 文档账本瘦身与归档

- 状态：`已完成第一阶段（2026-12-08），后续按版本滚动`
- 本次结果：
  - `CHANGELOG.md` 只保留 2.3.1 摘要，2.3.0 及更早移入 `docs/archive/changelog/`；
  - 历史 `BUGS.md` 移入 `docs/archive/bugs/`，主文件只保留当前未闭环/最近版本；
  - `SMOKE_RESULTS.md` 只保留 2.3.1 + 当前待办，历史移入 `docs/archive/smoke/`；
  - `FEATURE_GUARD_INDEX.md` 按 P0/P1/P2 保留核心索引，完整历史移入 `docs/archive/feature-guard/`；
  - 2.2.2/2.2.3/2.3.0 发布说明移入 `docs/archive/releases/`，2.3.1 作为当前版本直链；
  - 各文档顶部写明“这个文件回答什么问题”。
- 后续：2.3.2 发布后把 2.3.1 说明移入 archive，按同一保留窗口滚动。

### 19. 下一批 module owner

- 状态：`待方案（部分已登记）`
- 剩余候选：`editor-actions`、`filter-view`、`qa-view`、`assets-core`（`term-editor`、`document-switch` 已登记 owner）。
- 原则：先覆盖“状态多、跨模块多、容易写回错”的模块；不为 64 个模块一次性造形式主义 owner 表。
- 每个新 owner 必须补：files、public、state、deps、tests、SMOKE、P0；没有 owner 的模块不得合入新功能。
- 验收：`docs/module-owners.json` 与 `docs/MODULE_OWNERSHIP.md` 同步；`tests/test_module_contract.py` 通过。

## 已完成但保留回归

- 写回/确认同一 rowId、空基线不 PUT、异步详情不覆盖正在编辑正文；
- 换行 Tag/视觉行/字数限制统一投影；
- 相似句组、QA 点击跳行高亮、标点浮窗字形触发；
- 词典随包、旧配置迁移、个人库补迁；
- 背景图 Blob URL、设置持久化、页面内文件选择。

## 不在本轮范围

- PyQt6 / 1.x 源码已从 main 移除，仅保留归档 tag 供历史查阅，不属于当前开发或发布链。
- 托盘/签名以外的系统集成大改；
- 未确认的全文级相似句扫描或自动改写。


## 代码风险审计后续（2026-12-22，E334 后仍未完成）

- [ ] 确认乐观策略：真实 confirm POST 前已成功提示/自动前进；失败需完整 rollback 原行/草稿或改为等真实终态再前进，需产品+ADR 决定（审计 D-02）。
- [x] E337 已修 B-06：autosave-manager.saveSoon 接受显式 lines/tokens；清空、多行插入、相似句采用、copySource 传新 model 快照并补排草稿。
- [x] E336 已修 B-14/B-15/B-17：hidden ghost → inactive/Tab 不消费；async verify 后重算完整上下文并在新 active 时放弃；V3 verify 比 source/target token signatures（Tag-only 变化失效）。
- [x] E339 已修 B-16：V3 refreshRow 可补缺失行/清空删除；成功写回与远端 row update 刷新；docChanged invalidateDocument 立即丢快照。剩余 D-04/D-08 soft-newline 契约待决定、B-20 perf。
- [ ] E338 已修 B-21：row-status 刷新在途时新 rowIds 被 drop 无重排，需 queued retry（B-21）；completion/cancel 多路径生成代次继续统一到 ADR-0014 owner（D-01/D-05）。
- [ ] memoQ 适配后续：rowId 改 opaque string/server cursor（A-02）；状态词表单一 canonical 映射（A-04）；术语 REST/旧 RPC 统一 envelope 校验并移除 raw body 诊断日志（E338 已修 A-05：术语）；native filter 完整性信号（A-06）；preview 去本地化/硬编码选择器（A-07）；真实注入 ready 握手与失败重试（A-08）；按 memoQ 版本维护脱敏 contract fixtures（A-09）。
