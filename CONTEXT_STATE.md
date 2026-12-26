# Context State

> 换 agent / 压缩上下文时先读这里，再看 `ARCHITECTURE.md`、`AGENTS.md` 和 `docs/README.md`。
> 这是当前事实快照，不是路线图；逐次变更只查 `docs/UNRELEASED.md`、`docs/SMOKE.md` 和 `docs/adr/`，不在本文件堆历史流水账。

- 更新时间：2026-12-27
- 分支：`main`（以 `git branch --show-current` 与 `git log -1` 为准；v2.5.7 发布准备）
- 发布：`v2.5.7`（latest；2026-12-27，E457 修复 PR #407 + 发布准备 PR #408；Release https://github.com/Mameko230/serapi/releases/tag/v2.5.7；资产 `Serapi-Setup-2.5.7.exe` **143,000,917 bytes**，SHA256 `a3e9600040e87f6ab9e648f83efb3328992d755c3d7de4ae6f9325336c3bf639`，CI Run 51985217033）。范围 E397–E457（2.5.6 为 E397–E456，2.5.7 为 E457 安装版清理修复）：删除语境卡片与冗余提示、Ctrl+R 连接标签、过滤清除/TM 跳转/相似句缓存；写回/确认/状态权威加固、编辑器/Tag/跨行粘贴一致性、E405 Tag 警示、E454 撤销、E455/E456 stale Engine 视图刷新、E404 自动返回；bridge/sidecar 状态/rowId/信封校验；安全 P1 与 P2 隐私收口（ADR-0033，ADR-0032）；宿主/构建加固。离线 218/218、Electron 17/17、check_arch PASS（33 ADR）；真实 memoQ 合成 2500 段测试文档 dev（2026-12-26）、2.5.6 打包版 win-unpacked 隔离 smoke（2026-12-27）与真实安装版 2.5.5→2.5.6→2.5.7 覆盖升级/profile 迁移/清理确认：E405/E454/E455/E456、保存/确认 R2/自动前进、ack 注入/21s 延迟/外部重新确认、诊断 env/证书 tag 等真机通过；清理后测试文档恢复 baseline。未重跑 N1–N24 全量；已知边界见 `docs/release/RELEASE_2.5.6.md`。
- 文档入口：`docs/README.md`；模块开发先读 `docs/MODULE_GOVERNANCE.md` / `docs/MODULE_OWNERSHIP.md`。
- 待发版：暂无（2.5.7 的 E457 与 2.5.6 的 E397–E456 已折入 `CHANGELOG.md`、`docs/release/RELEASE_2.5.7.md` 与归档的 `RELEASE_2.5.6.md`；详细记录保留在 `docs/UNRELEASED.md`）。

## 验证状态（2026-12-27，v2.5.7 发布准备）

```text
python tests/run_all.py --full    218/218 passed（E397–E456 存量与新增行为守卫）
Electron contracts                17/17 passed（electron/package.json 的 npm test）
python scripts/check_arch.py      PASS（33 ADR；governance/arch limits/workspace graph/bridge/platform/packaging）
```

> 2026-12-27 发布准备：离线 218/218、Electron 17/17、check_arch PASS（33 ADR）；真实 dev（2026-12-26）与 2.5.6 打包版 win-unpacked（隔离 smoke profile，2026-12-27）完成真实 memoQ 合成 2500 段文档冒烟（E405/E454/E455/E456、保存/确认 R2/自动前进、ack 注入/外部重新确认、诊断 env/证书 tag 等，见 `docs/SMOKE_RESULTS.md`），清理后测试文档恢复 baseline。未重跑完整 N1–N24；安装版补测：已安装 2.5.5 实际覆盖升级 2.5.6（真实 profile 31→29 keys hash 迁移通过），再升级 2.5.7，2.5.6 pre-fix 清理只删段记忆/漏草稿，2.5.7 修复后确认清理 29→24 keys、5 草稿清零并提示成功，安装版 Ctrl+R 标记保留；物理系统 IME、跨文档同 rowId、真实 SSO 续期、服务端主动 confirmed→edited、文档切换代次失效旧 ack、安装版升级 localStorage hash 迁移/清理入口及 CAPTURE/CAPTURE_WRITE/REMOTE_DEBUG 打包态未覆盖，详见 `docs/release/RELEASE_2.5.6.md`。草稿正文仍按 P0-03 本机 localStorage 明文驻留，仅显式“清除本机文档痕迹”危险确认后删除（ADR-0033 已记录边界）。
> 本轮 E376–E380 的 dev 合成 fixture 冒烟与离线门禁通过；真实 memoQ 长文档/安装版未逐项复跑（SMOKE_RESULTS 2026-12-24；P0 既有真机证据沿用）。
> E381（A+C，ADR-0028）与 E382（B，ADR-0029）的证据保留在 `docs/SMOKE_RESULTS.md` E381/E382 真机节（2.5.3 安装版）。
> E383（ADR-0030，修订 ADR-0028 §B）：离线通过；真实 memoQ 合成测试文档（隔离 dev + 2.5.4 打包版 win-unpacked）确认回执后立即单次只读核验，旧 9.115s → 1.31s/1.343s（约 7.0×/6.8×），徽标显示 `待核验` 后清；仍 1 次 PUT + 1 次确认、无第二次 PUT。E384：row9 单 target Tag `Ctrl+X→Ctrl+V` 恢复 1 pill/1 行/34 字、无额外换行；source-only/mixed 不删除。NSIS 静默安装本次未完成，未覆盖 `D:\软件\Serapi`；详见 `docs/SMOKE_RESULTS.md` 2026-12-24 E383/E384 节。
> E385–E396 真机：见 `docs/SMOKE_RESULTS.md`「2026-12-25 v2.5.5 打包版真机冒烟」；E392/E394/E386/E387/E391/E396 均通过；已知基线问题（工作区重载后手动深跳初始窗口外行停在加载）与未覆盖项见 `docs/archive/releases/RELEASE_2.5.5.md`。

## 当前架构事实

- workspace 模块职责与依赖顺序以 module graph 与 `docs/MODULE_GOVERNANCE.md` / `docs/MODULE_OWNERSHIP.md` 为准；以下事实块由 `scripts/sync_docs.py` 生成，不要手改。
<!-- BEGIN GENERATED:workspace-facts -->
- `electron/workspace/module-graph.json` 登记 **92** 个 scripts；`app.js` **4,205** 行（预算 **4,318**）；bridge **39/39** 个 ESM 源；高风险 owner **21** 个。
<!-- END GENERATED:workspace-facts -->
- 确认写回（E381/E383，ADR-0028/0030）：`writeSegment` 只走一次 rowId `PUT /rows/{rowId}`（不 dispatch Engine 活 ProseMirror）；挂载 view 只读，写后发 `row-view-stale`，main 下次显示 Engine 时只读 reload。bridge ack 仍要求连续两次 confirmed 整行读回（非确认态复位 streak）；coordinator 在 ack 后立即单次只读 `rowStatuses` 结算（低于先 250ms 重读一次，两次都低才 `onRegressed`；读空/异常 `verification-failed` 并清 pin），不自动重确认。确认受理即 `_confirmSettling` 显示「待核验」替代「草稿」，结算通过才清草稿；回退/失败/新编辑/新保存退回草稿；正文核验前后不变。
- GPU 合成（E382，ADR-0029）：Windows 不再无条件 `app.disableHardwareAcceleration()`，默认跟随 Electron/Chromium（GPU 可用即硬件加速；黑名单/远程会话/GPU 崩溃回退由 Chromium 负责）；仅显式 `SERAPI_DISABLE_HW_ACCEL=1` 或 `--disable-gpu` 走软件 WARP（纯函数 `electron/gpu-policy.js`）。不弹窗、不加设置项/状态提示、不采样 FPS、不改 OS/驱动/注册表设置；不改 E376 动效与视觉。2026-12-24 安装版 2.5.3 真机验证通过；真实重文档启动仍有少量长帧，待后续启动任务分片优化。
- 剪贴板（E378/E384）：编辑器复制/剪切按列裁剪（原文 `.source-text` / 译文 `.b-target-line`），排除行号、网格、目标计数、另一列与右侧字数；跨行保留普通 Tag 与换行 Tag 身份；混合跨列只复制纯文本并 toast。payload 为 v2 自包含（`application/x-serapi-fragment` + 带 metadata 的 `text/html` + `text/plain`），不依赖 30s 内存缓存/blur，不写盘/localStorage/网络。`cut` 仅可编辑译文选区 `preventDefault` + 写三格式 + `execCommand("delete")` 走原生 input；只读原文/mixed/锁定只复制不删除。粘贴（仅译文编辑器）按当前目的地原文用 `TagCore.sourceOccurrences`/`bindSourceTags` 校验：未匹配普通 Tag 跳过、无目的地模板的换行 Tag 退化为普通换行，N>0 toast `跳过 N 个当前原文没有的 Tag`；外部纯文本/HTML 不猜 Tag。粘贴后刷新右侧行列统计；守卫 `tests/test_clipboard_e378.js`、`tests/test_confirm_badge_e383.js`。
- 记忆段首窗（E385）：`rememberedRowForDocument(doc)` 读记忆 `{no,key}`；`engine-sync.jumpToRememberedRows` 在首个 snapshot 前用既有 `jumpToRows(no)` 取目标中心窗口（boot 走 `readInitialRowsForDocument`），规范化后 `snapshot.current`=记忆段（no+key 校验）；`enableVirtualRows` 扩脚手架按段号保留当前行；`restoreRememberedRow` 先于首次列表/编辑器渲染，暂态 total/缺块先 key 校验预取；jump 失败回退 listRows 首窗 + pending restore。不改写回/确认/存储 schema；fixture 2500 段 E2E 见 `docs/SMOKE_RESULTS.md`。
- 确认后刷新/光标（E386）：同文档非虚拟 3 s `listRows` 轮询先 `liveRowsMatchListed` 比对 raw/live 内容（允许 240 字摘要对更长 detail 文本）；仅 status/rate 变化由 `applyStatusOnlyRefresh` 原位投影 live segment 对象，不 `applySnapshot`/不 `renderEditor`/不重读 detail；新确认当前段仍 `refreshHitsAfterAction`（右栏 TM/TB 独立刷新）。`row-changed` 不排 detail/全量刷新；末行确认不重绘；自动前进 focus recovery 遇 pointerdown 让位；`renderEditor` 在 contenteditable 根持焦时按 selection anchor 恢复 caret；状态原位投影统一 `normalizeStatus`（raw `partiallyEdited` 不再丢 badge class/颜色）。真实文本变化/切文档/force/虚拟路径仍原全量逻辑；2026-12-25 2.5.5 真机通过（确认后自动前进新行、settle 后 2.6s 0 次编辑 DOM 变更、原文拖选 21 字）。
- Workspace chrome：右栏参考/QA tabs、三栏拖拽、无底栏；QA 统一问题清单并按规则卡片；TM 当前原文干净、TM 行统一差异、只看差异为明细列表；折叠详情默认最大高度 `clamp(260px, 38vh, 420px)`；账户/服务器连接页保留返回工作区，Esc 返回并收起引擎页，Ctrl+Shift+W 在连接页同样返回（E368）；Ctrl+K 搜索栏三列等宽严格窗口居中（E374）。
- 高亮渲染：`editor-render` 拥有编辑 DOM，`term-highlight` 拥有术语 CSS ranges，`punctuation-view` 拥有标点/引号/空格绘制与唯一合并 rAF 入口 `scheduleHighlightView`（`schedulePunctuationView` 为别名）；E380 修复 `_detailLoading` 清除后不 `renderEditor` 的失败/本地编辑路径不补发标点高亮（详见 `docs/design/PERFORMANCE.md` E380）。
- 文字对比度：标准 / 柔和 / 高对比（E374）；浅色柔和只把 `--source-ink` 提到标准译文 `--ink`，不改译文/标题，高对比与深色保持；旧 `strong` 配置兼容。
- 词典：不再随包内置常用词库（`dictionaries/ja-zh-thesaurus` 已删除，安装包/配置不再出现）；只保留 Tomoshi 全量日中词典作为可选组件（`installer-assets/tomoshi` → `%USERPROFILE%\.serapi\dictionaries\tomoshi`），全新安装页与更新弹层默认不勾选，旧版/静默更新不自动安装（E373 取代 E369 的随包常用词库部分与 E371 的自动补装）；E370 更新浮层/原生对话框可选复选框保留，E371 的 Windows dist 先重建 sidecar 保留。个人库旧 `.memodesk` 路径迁移后在 `dictionary.info`/config 中回报 `.serapi` 实际路径；用户 StarDict 仍放用户词典目录。完整词典弹层由 `dictionary-view.js` 承接（E372）：全部来源/同来源多词条、加载/空/错、逐条展开；来源不用编号/专属颜色，材质跟随主题/背景/面板透明度；侧车不再截断 `entries`/`hits`。
- 词典搜索（E387）：完整词典浮窗新增 `#dictSearchForm`/`#dictSearchInput`/`#dictSearchSubmit`；`openFromCard` 优先级：当前窗口选区 → `selectionchange` 记住的最近 `#codePane` 选区 → 卡片词 → `currentLookupWord()`（点击收选区竞态仍保留选中文本）；`openForWord` 同步输入框并复用既有 `dictionary.query`/`renderResult`/`renderEmpty`；Enter/表单共用 `submitSearch`，IME Enter 不查询，空提交只提示；打开聚焦输入框 caret 末尾，重复搜索保持焦点；Tab trap 含 input；不改 sidecar/存储/网络。
- 启动与短动效（E376，v2.5.2）：`index.html` 首帧真实 `#startupSplash`（纸白/雾青→纸幕，石墨→墨玉；主题缓存 `localStorage["serapi:startup-tone"]`，`ui-config` 写、`boot-glue` 首帧同步读）；`bootWorkspace()` 就绪即退，最短 650ms / 最长 2800ms / 820ms rAF 蒙版揭开，reduced-motion 与 `perf-lite` 仅 200ms 淡出。真实落地页是 `#homeScreen`（不是 `#welcome`）。`applySnapshot()` 的 `enterWorkspaceView({ animate: true })` 做主页 280ms 退 + 工作区 360ms 进（顺序交接，无 filter 动画）；`chrome-layout.js` 的 `.rail-tab-indicator` 用 `translateX + scaleX` 160ms + 面板 6px 淡入；`mask-image` 是 MOTION 规范唯一例外。守卫：`tests/test_startup_motion.py`、`test_home_view.js`、`test_chrome_layout.js`、`test_ui_config.js`、SMOKE E376。
- 模块治理：`docs/MODULE_OWNERSHIP.md` + `docs/module-owners.json` 登记高风险 owner；`tests/test_module_contract.py`、`tests/test_architecture_limits.py` 共用 `tests/architecture_budget.py` 预算源；新业务逻辑必须落 owner module，`app.js` 只做组合根/wiring。
- ADR：33 份（`docs/adr/0001`–`0033`；0026/0027 为 2026-12-23 模块边界审计补齐的 retro-ADR；0031 固定 Release notes 由 evidence 生成；0032 为历史 bug 复盘后的单一语义路径与结构性不变式；0033 为 P2 本地数据最小化/隐私默认值/诊断边界）。V3-lite 当前决策是 ADR-0018；E332 性能实现登记在 `docs/UNRELEASED.md`、`docs/BUGS.md`、`docs/SMOKE.md` 与 `docs/design/PERFORMANCE.md`。E382 的 GPU 合成决策见 ADR-0029；E383/E384 见 ADR-0030。
- 文档切换与状态：`documentGeneration`、切换锁和 `engine-sync` 负责快照/切换事务；`local-edit-state` 捕获/恢复本地编辑；`segment-select` 只读消费门闩。虚拟块/详情/hits 请求按代次或 rowId 请求 token 丢弃迟到响应。
- 虚拟列表：E332 后只有视口附近 `.seg` DOM；高度测量 rAF 合并、批量读→写并缓存。进一步合并编辑区布局/滚动调度等未验证试验未保留。切换回深段仍有约 0.3s 残余间隔，GC 后常驻内存未明显下降，详见 `docs/design/PERFORMANCE.md` E329–E332 与 `docs/SMOKE.md` E332。
- 持久化：草稿 v2、Tag rules v2、sidecar config v2；用户数据目录 `~/.serapi/`。P0 状态与写回规则以 `ARCHITECTURE.md`、`docs/MUST_DO.md`、`docs/P0_GUARD_INDEX.md` 为准。
- Bridge：旧编辑器适配已退役；生产包只带 `bridge/bundle.js`，由 `bridge-inject.js` 注入。

## 最近合入 main（当前主线节点）

- #253：V3-lite 计划/评测/文档合入（E328）。
- #254：保存后拒绝事务、watchdog 生命周期修复（E326/E327，ADR-0019）；待真机项仍见 `docs/BUGS.md`。
- #255：V3-lite 实现及分页快照/逐页释放修复（E329–E331）；V3 索引额外瞬态约 50MB 级。
- #256：E332 整体切换内存/性能（虚拟列表切换期保留、批量测量、preview Map/紧凑字段、编辑器布局批读批写）；主方向 READY 约 6s→0.4s、峰值 private 997→约600MB、最多挂载3618→14行；反向残余 ~0.3s。
- #324：E381 确认写回单通道（仅 rowId 一次 PUT）+ 确认后静默核验（ADR-0028）；2026-12-24 安装版 2.5.3 真机关键路径通过。
- #325：E382 Windows 默认跟随 Electron GPU 合成 + 显式软件回退（ADR-0029）；2026-12-24 安装版 2.5.3 真机通过（仍有少量启动长帧）。
- #330：E385 重开/切换文档首个窗口直接定位记忆段（根因修复：`jumpToRows` 目标中心首窗 + snapshot current=记忆段 + 首渲染前 restore）；离线 183/183 + fixture 2500 段 E2E 通过；真实 memoQ/安装版待验证，未发版。

历史 PR 流水请查 `docs/UNRELEASED.md`、`docs/SMOKE.md`、`docs/archive/`，不在本入口复述。

## 当前治理文件

```text
ARCHITECTURE.md
CONTEXT_STATE.md
AGENTS.md
README.md
docs/README.md
docs/adr/0001-0019
docs/MODULE_GOVERNANCE.md
docs/PR_COLLABORATION.md
docs/P0_GUARD_INDEX.md
docs/MUST_DO.md
docs/UNRELEASED.md
docs/BUGS.md
docs/SMOKE.md
docs/FEATURE_GUARD_INDEX.md
scripts/check_arch.py
.github/pull_request_template.md
.github/CODEOWNERS
```

## 文档目录（2026-12-23 整理后）

- 根目录只保留入口、当前账本与路径契约文件；不要移动 `BUGS.md`、`UNRELEASED.md`、`SMOKE.md`、`P0_GUARD_INDEX.md`、`FEATURE_GUARD_INDEX.md`、`MODULE_GOVERNANCE.md`、`MODULE_OWNERSHIP.md`、`FONT_AUDIT.md`、`module-owners.json`、`release-evidence.json`、`RELEASE_*` 等被脚本/测试引用文件。
- 新专题文档放 `docs/design/`（设计规范、性能、评测）；发布/更新/签名/分发资料放 `docs/release/`；已完成计划与旧原型放 `docs/archive/`。
- 历史 Inline assist v1/v2 计划与评测已移入 `docs/archive/inline-assist/`；旧 Ctrl+Enter 性能专项已并入 `docs/design/PERFORMANCE.md` 后归档；旧设计原型/预览移入 `docs/archive/design-iterations/`。
- 新文档先遵守 `docs/README.md` 的目录分层和账本规则；已完成计划不再占入口，历史归档只移动不删除。

## 当前未完成 / 后续

- N1–N24 的现行矩阵入口已恢复到 `docs/SMOKE.md`；v2.5.7 全量仍未重跑，旧版归档通过不能当成本轮通过；E307 的 accepted 已按 E385 收口（`docs/BUGS.md` 的 accepted/revisit 表）。
- E332 反向切回深段仍有约 0.3s 最大间隔（>250ms 目标），GC 后常驻内存也没有明显低于初始；用户已接受当前改善并合入 PR #256，残余作为后续专项，不在本轮继续堆未验证补丁。
- E329–E332 的真机结果目前仍是 dev/离线证据；安装版复测清单见 `docs/SMOKE.md` E329–E332，未完成项不得写成已修复。
- v2.5.3 已发布；E381/E382 已通过 2026-12-24 安装版 2.5.3 真机关键路径（真实 memoQ 合成测试文档）；启动重文档仍有少量长帧、Engine 旧视图需显示一次 Engine 后只读 reload，RDP/VM/多屏/高 DPI/录屏/其他显卡与 N1–N24 全量仍待后续观察。
- P0 写回/确认、状态与发布证据的未闭环项以 `docs/BUGS.md`、`docs/SMOKE_RESULTS.md`、`docs/release-evidence.json` 为准；本文件只保留当前事实与入口，不复述历史流水。
