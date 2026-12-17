# Context State

> 换 agent / 压缩上下文时先读这里，再看 `ARCHITECTURE.md`、`AGENTS.md` 和 `docs/README.md`。
> 这是事实快照，不是路线图；最近变更见 `docs/UNRELEASED.md`。

- 更新时间：2026-12-17
- 分支：`main`（以 `git log -1` 为准）
- 最近主线：以 `git log -1` 为准（2026-12-17 #216–#219 E306–E309 修复）；当前发布 v2.4.1（latest，已由用户安装版复测/验收）
- 当前目标：用户确认 E313/E314 dev 测试通过（2026-12-17）。E315 #233、E316 #235、E317 #237、E318 #239、E319 #241 已合（详见 #233–#241）。用户重开 dev 后现场复现未加载段仍“未找到”：第2段窗口1–100的命中可见源省略换行空格（长29），工作区 `srcLines` join 后带空格（长31），精确匹配失败。E320 #243 增加可选 ignoreWhitespace 第二遍（去所有空白）匹配，候选顺序/target tie-break 保留；dev 实测点同一 `.hit-jump[1]` → 跳到 #222、`← 回到先前段 #2` 可见且点击回2并隐藏。155/155、Electron 12/12、check_arch PASS；E315–E320 待 dev 复测。E313/E314 已 dev 通过但安装版证据仍待；inline assist v1 四片 #223/#225/#226/#227 离线已合（[docs/INLINE_ASSIST_PLAN.md](docs/INLINE_ASSIST_PLAN.md)，ADR-0016 accepted），E310–E312 待安装版；E307 已知前窗闪烁。
- 文档入口：`docs/README.md`；模块开发先读 `docs/MODULE_GOVERNANCE.md` / `docs/MODULE_OWNERSHIP.md`

## 验证状态

```text
python tests/run_all.py --full    155/155 passed
Electron contracts                12/12 passed（逐个执行 electron/package.json 的 npm test 脚本；本机无系统 npm）
python scripts/check_arch.py      PASS（治理文件 + 快速门禁）
```

## 当前架构事实

- workspace 模块图：`electron/workspace/module-graph.json`（87 scripts）；`app.js` 4,447 行组合根；bridge 38/38 ESM 源 + 预构建 bundle。
- 已抽 workspace 模块：autosave-manager/confirm-coordinator/status-authority/row-switch-orchestrator/hits-manager/hits/filter/qa/term/similar/settings/confirm/editor-insert/f9/hit-insert/editor-input/editor-actions/inline-assist/onboarding-tour/update-center/assets/settings/font/window-background/jump-dialog/home-view/concordance/punctuation/task-picker/target-caret/target-edit/document-switch/workspace-splitter/engine-events/ui-config/preferences/filter-native/hit-menu/filter-run/segment-detail/status-sync/page-meta/virtual-block/write-back/engine-sync/local-edit-state/segment-select 等；完整脚本与依赖顺序见 `electron/workspace/module-graph.json`，模块职责见 `docs/MODULE_GOVERNANCE.md`。
- 模块治理：`docs/MODULE_GOVERNANCE.md` 定义 owner/公开面/状态所有权；`docs/MODULE_OWNERSHIP.md` + `docs/module-owners.json` 登记 20 个高风险模块；`tests/test_module_contract.py` 守卫 owner/测试/冒烟/依赖，`tests/test_architecture_limits.py` 与 `tests/test_module_contract.py` 共用唯一预算源 `tests/architecture_budget.py`（app.js 4,500 行）。
- ADR：16 份；ADR-0016（inline assist 层）、ADR-0014（文档切换事务）与 ADR-0015（切段不自动写回）accepted，ADR-0011 superseded（未实施自动写回）。
- 状态：`state`、`segments`、`hits`、hits loading/error/epoch、`qaIssues`、filter 状态由 store 接管；异步 QA/detail/context 使用 generation gate，hits 使用 rowId 关联的请求 token；文档切换事务锁与 document generation 由 `engine-sync` 持有（ADR-0014），segment-select 只读消费。
- 持久化：草稿 v2、Tag rules v2、sidecar config v2；用户数据目录为 `~/.serapi/`。
- Bridge：旧编辑器适配已退役；生产包只带 `bridge/bundle.js`，由 `bridge-inject.js` 注入。
- P0：离线守卫齐全；真实写回/确认以 `docs/SMOKE_RESULTS.md` 为准，未真机结果只能写“待真机”。

## 最近合入

- #201：ADR-0015 accepted，ADR-0011 superseded（E298 切段仅保留本地草稿）。
- #202：P0 守卫索引替换失效的 PyQt 引用 + write-flow 失败/策略拒绝行为守卫。
- #203：E284 IME `compositionstart` 目标改为 `.b-target-editor` 编辑器范围，覆盖 contenteditable 根。
- #204：E288 非虚拟窗口滑动保留非活动脏行本地编辑。
- #205：`test_filter_runtime` 局部状态断言与后台轮询隔离。
- #206：E303 残余 generation 丢弃与同文档重选强制刷新守卫。
- #207：tag-projection 属性转义疑点核对（非 bug，补特殊字符测试）。
- #208：文档事实同步、旧 Release/历史文档归档与根 ROADMAP 重定向。
- #209：E288 窗口滑动按真实 `workspace.normalize` 结果形状判定（真实 result 无 `ok` 字段）。
- #210：E302/E303/E284/E288 dev 冒烟结果入账。
- #211：P0-01/P0-02/P0-04/P0-05/P0-07 受控 dev 抽测入账。
- #212：P0 二轮 dev 账本与 2.4.0 目标登记。
- #213：确认失败 dev 证据入账。
- #214：QA 语义换行/置信度/忽略、Tag 规则显隐与全局同义冲突一键统一。
- #215：2.4.0 prerelease 发版准备。
- #216–#219：E306 IME 收编、E307 深段启动首屏、E308 标点分类、E309 全角拉丁字体；进入 v2.4.1（后提升 latest）。
- #220：2.4.1 prerelease 发版准备、发布说明、证据与安装版复测入口。
- #221：2.4.1 提升 latest：用户安装版验收记录、E307 已知残余、release evidence 更新。
- #222：inline assist v1 开发计划与 ADR-0016（proposed）入仓；未实现。
- #223：inline assist T1 只读 ghost 壳 + 当前段 TB 术语前缀补全；离线守卫 155/155，待安装版 E310。
- #225：inline assist T2 近形术语纠错（4–6 字 ≤1、≥7 字 ≤2、≤3 字不纠）+ 精确片段替换；离线守卫通过，待安装版 E311。
- #226：inline assist S1 句级纯核心（最小句切/标准化/变量保护/保守配对/最近保存选择）；离线 core 守卫通过，待 S2 接线。
- #227：inline assist S2 句级 ghost、进入触发、整句 token 插入与 Tag 映射/跳过提示；四片离线实现，待安装版 E310–E312。
- #229：E313 状态/详情同步绑定恢复、跨文档状态隔离、Ctrl+S 已确认段左栏状态刷新；离线守卫通过，待 dev 复测。
- #231：E314 确认自动前进后抑制 status ack/status-only 收敛的 editor/detail 重绘，TMTB 无缓存加载保留旧列表与段号 loading，保护译文光标；离线守卫通过，待 dev 复测。
- #233：E315 快速切段 TM/TB 偶发漏读：同 rowId 请求代数隔离、旧代响应不写/不缓存/不 finish；远端 hits 全局失效后自动为当前行重开新 epoch 读取；离线守卫通过，待 dev 复测。
- #235：E316 未缓存段 loading 收尾（接管 loading 的 background 失败/结束必须重绘）、同文档 TM 跳转 source 优先匹配与 target/rowNo tie-break、去对比面板改“回到先前段”按钮（原行原列/滚动恢复、切文档/新跳转生命周期）；离线守卫通过，待 dev 复测。
- #237：E317 同文档 TM 跳转真实路径修复：懒加载 jump-dialog 的 factory.create 补 `focusTargetLine` 与 `applySegmentWindow`；runtime 改走真实 ensureSelected 并断言实际切段/返回按钮，lazy deps 静态守卫补洞；离线守卫通过，待 dev 复测。
- #239：E318 同文档 TM 跳转文本源修正：候选数组保序；`[hit.src, hit.srcPlain]` 先可见 src 再 symbol plain，`[hit.tgt, hit.tgtPlain]` 仅 tie-break；runtime E183 形状、hits-core 守卫通过，待 dev 复测。
- #241：E319 “回到先前段”按钮实际被 `.segments::before` 阅读遮罩压住（z-index:0）；CSS 把 `.segments > .tm-return` 加进 z-index:1 白名单，workspace-contract 加 CSS 守卫；用户 dev 现场实测已加载/未加载目标跳转与 z-index 修复验证，待 dev 复测。
- #243：E320 同文档 TM 未加载段换行空格差异：hits-core 增加 `ignoreWhitespace` 第二遍匹配（去全部空白），app 每个 source 候选先 exact 后 loose；E318/E319 已补齐 visible-src 与按钮可见；dev 现场验证未加载跳转成功并回到先前段，待安装版复测。
- #112：退役旧入口文档并清理现行引用。
- #113：新增 ADR-0009 行会话模块化共识。
- #114：修复 i18n loader 测试的多行 node eval 兼容性。
- #115：接受 ADR-0009 并更新 ADR-0006/0008 关系。
- #116：同步当前代码、测试与真机账本。
- #117：完成 Phase A 只读审计并登记 G1–G8 缺口。
- #118：合入 autosave-manager 薄接口与 G1 草稿快照守卫。
- #119：合入 confirm-coordinator 薄接口与 G8 只读 watchdog。
- #120：合入 status-authority 薄接口与 G4 pending 投影闸门。
- #121：合入 row-switch-orchestrator 薄接口与 G3 切行详情会话。
- #122：合入 hits-manager 薄接口与 G2 命中行关联。
- #124：合入 document-switch 的 G5 fallback rows 复用。
- #126：合入 target-editor 的 G6 输入触发矩阵。
- #128：合入术语修改的当前行局部失效。
- #131/#132/#134/#136：合入 Tag 原生 occurrence、单一写回计划、TM/F9/项目换行与弱快照身份保护。
- #199：E302 深段记忆暂态 total 修复（B 类）。
- 2.3.6（latest）：Tag 徽章文本污染修复（E293，P0 相邻）；dev CDP 实测修复前未编辑行 reconcile 误收编置脏、修复后不再置脏。
- 2.3.5（latest）：换行 Tag 写回被拒修复（E286）、草稿卡死（E280）、滚动/光标（E281）、TMTB 假空态（E282）、写回保护（E283）、IME 跳行尾（E284）、状态抖动（E285）、写回与编辑稳定（E287–E292，#157–#166）、dev 双实例（#153/#154）；真机冒烟 17/17 + 9/9。
- 2.3.4（prerelease）：Tag 规则两层模型、写回不阻塞语义（E275–E278）、emoji 写回与 Ctrl+A 全选删除（E279）、更新弹窗进度不倒退（#110）。
- 2.3.3（prerelease）：编辑会话、TM/TB 行关联与 Tag 原生身份修复；P0 真机矩阵仍待复测。
- 2.3.2（prerelease）：右栏可读性、跨节点术语高亮、TM/TB loading 稳定性；P0 真机矩阵仍待复测。
- 2.3.1：TDZ 修复、工作区自动打开提速。
- #69：TM 同文件跳转先加载虚拟 block。
- #70：R2 watchdog 不再重新确认旧内容（ADR-0006）。
- #71：筛选结果草稿行加徽标，说明服务端数据源。
- #72：术语添加 500 增加 endpoint/status/body 诊断。
- #75：确认后自动跳转焦点稳定。
- #77：段列表/TM 面板加载完成后不再重复重绘；hover 预加载只 patch 占位行。

## 已知未完成

- Phase A 只读审计已完成；G1–G8 已按各自模块 PR 合入并有离线守卫。E264–E274 的已覆盖 dev 真机结果见 `docs/SMOKE_RESULTS.md`；真实 R2、实际 AR 插入、术语删除、不同 output/NumID、direct:true、确认收敛与 Setup 复核仍未闭环。ADR-0009 其余目标行为仍待各自模块 PR，不得写成当前实现。
- E303/ADR-0014：离线守卫与 dev 已通过；2026-12-16 本轮 dev A↔B/同文档重选/重启恢复通过（见 `SMOKE_RESULTS`），待安装版/构建按 `docs/SMOKE.md` E303 复测；E302 深段记忆 B 类修复已在 #199 独立合入。
- #65/#66/#68：修复已合入并 dev 验证，待安装包正式复测。
- #74：自动跳转 dev 真机通过，待安装包复测 E253。
- #67：术语添加 HTTP 500 未能复现；诊断已合入，等待具体术语库/日志。
- Release channel 已改为 `docs/release-evidence.json` 驱动；P0 未真机复测只能 prerelease（ADR-0007）。
- 文档账本第一批归档已完成：BUGS/SMOKE_RESULTS/FEATURE_GUARD_INDEX/CHANGELOG/release notes 已迁移，后续按版本滚动。
- `app.js` 只降不升；新业务逻辑必须进 owner module。

## 当前治理文件

```text
ARCHITECTURE.md
CONTEXT_STATE.md
AGENTS.md
docs/README.md
docs/adr/0001-0016
docs/MODULE_GOVERNANCE.md
docs/PR_COLLABORATION.md
scripts/check_arch.py
.github/pull_request_template.md
.github/CODEOWNERS
```
