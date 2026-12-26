# ADR-0032: 单一语义路径与结构性不变式（历史 bug 复盘结论）

- Status: accepted
- Owner: maintainer
- Date: 2026-12-26
- Supersedes: none
- Amends: ADR-0002、ADR-0009、ADR-0010、ADR-0013、ADR-0014、ADR-0024、ADR-0025、ADR-0028

## Context

对 `docs/BUGS.md` 与 `docs/archive/bugs/BUGS_2026-12-08.md` 的复盘显示，反复出现的根因不是单个模块少了一个 `if`，而是**同一个语义存在两条执行路径**：

- 写回同时走 Engine 活 view `dispatch` 与 `PUT /rows/{rowId}`（E381）；
- 状态保护只覆盖 `applySnapshot`，虚拟列表补丁另走一条（E377）；
- 正文同时以 contenteditable DOM 与 model 为真相（E290/E297/E299/E306/E293）；
- 快照用显式 `hits: []` 绕过“缺 hits 才保留”的契约（E389）；
- 个人词典同时存工作区 localStorage 与 sidecar `personal.json`（E396）；
- 更新走安装器与静默更新两条路径，产物里的 bridge/sidecar 可能滞后（E333/E371）；
- Tag 的相等判断、QA 归一化、高亮与剪贴板各自解释 raw Tag（E275/E277/E286/E304/E308/E320）。

这些缺陷每次都靠新增调用点守卫追回，但下一条旁路很快出现。ADR-0002/0009/0028 已经给出方向（generation gate、单一权威源、单写者、终态核验）；本 ADR 把这些方向提升为**结构性约束**：让合规路径成为唯一可表达路径，而不是继续增加事后断言。

## Decision

1. **单一语义路径**：同一个业务语义只能有一个 owner module、一个公开入口与一个提交点。不得为“挂载/未挂载”“虚拟/非虚拟”“完整/增量”“本地/镜像”“安装/静默更新”各写一套业务规则；差异只能在 adapter 或纯策略层，并共用同一个领域内核。新增第二条路径视为 C 类，必须先评估并更新 ADR。
2. **行级事务状态机**：保存、确认、拒绝都是针对明确 `rowId` 的命令；同一行同一时刻只有一个 writer；命令携带期望内容/版本与幂等标识。`ack` 不是终态：确认必须经服务端核验进入 settled；背景轮询只读，不得自动补写或重确认。UI 状态由事务状态机（pending → submitted → settling → settled/failed/conflict）派生，不靠多个布尔标记拼徽标。
3. **model-first 编辑器协议**：model 是正文、Tag 与选区意图的唯一真相；DOM 只是投影。输入（含 IME/组合态）必须先进入 model 或显式的临时组合层，再触发渲染；写回、草稿、QA 不得从 DOM 取正文；纯状态变化不得重建编辑器 DOM。允许的例外必须写进模块契约并由行为测试锁定。
4. **单一异步入口与版本化派生**：所有异步响应、事件与定时器回调进入同一个 reducer/gate；令牌至少包含文档代次、rowId、行版本与请求代次。缓存不是状态，key 由全部输入版本决定（doc/row/内容版本/hits 版本/词典版本）；不得靠手写字段白名单或失效清单维持正确性。比较“内容是否变化”必须基于完整版本/签名，而不是只枚举 status/rate/文本中的几个字段。
5. **边界只归一一次**：memoQ 页面/接口、IPC、磁盘、安装器都是外部世界。只有 adapter 读取原始形状，并一次归一为 canonical 类型：opaque rowId、显式未知枚举、`{items,total?,complete}` 分页、显式弱 Tag/nativeRef；缺字段就是“未知/待核验”，不得猜、不得回退任意 active view、不得按中文 label 分类。Tag 的 canonical 建模、写回计划、QA、高亮、剪贴板与 TM 跳转共用同一内核。
6. **一个概念一个持久化 owner**：个人词典、草稿、配置、发布产物各只有一个权威源；镜像/索引必须可重建。可选外部资源默认不随包、不静默补装；只由用户显式选择。发布物由单一清单构建并带运行时版本/能力握手；不得靠人工同步“新包里的旧 sidecar/bridge”。
7. **产品减法优先**：新增设置、模式、自动行为或并行的快捷路径前，先证明它不会产生新的状态组合；低使用率或只服务小众习惯、却引入独立状态机的功能优先删除（参照 E401 语境卡片、E373 随包词典），而不是继续修。后台成功回执默认静默，只有失败/冲突/需要用户决定才打断。
8. **守卫只是最后一道，不是架构的替代品**：现有行为守卫继续保留；新修复遵循 GUARD_STANDARD 的先红后绿。静态守卫只用于接线/边界/构建/安全策略，不得用它证明行为不变量。出现第二次同类补丁时必须回答“为什么还有第二条路径”，先消除旁路，再补守卫。

## Consequences

- 正面：整类 E283/E290/E297/E299/E306/E313/E315/E321/E326/E327/E333/E377/E381/E383/E386/E389/E394/E396 类问题从“记得处理”变成“写不出来”；失败能集中在 reducer/事务/适配层定位与测试。
- 负面：旧代码存在大量逐调用点判断，一次性重写风险高；本 ADR 不授权大爆炸重构。按“新增代码立即遵守、存量热点随修复迁移、每步单独 PR/守卫”的方式推进。
- 回滚：ADR 文档本身可按提交回退；任何据此实施的单模块改造仍以各自 PR 回滚，数据/写回语义不回退到双写者。

## Guards

- 现有：`tests/test_direct_write.js`、`tests/test_confirm_settlement.js`、`tests/test_write_flow_guards.js`、`tests/test_engine_generation_guards.js`、`tests/test_editor_render_guard.js`、`tests/test_editor_input.js`、`tests/test_local_edit_state.js`、`tests/test_tag_core.js`、`tests/test_hits_manager.js`、`tests/test_document_switch.js`。
- 逐条新增的行为守卫登记到 `docs/FEATURE_GUARD_INDEX.md`，P0 相关同步到 `docs/P0_GUARD_INDEX.md` 与 `docs/SMOKE.md`；本 ADR 不替代真机证据。
- 评审必须回答“这个语义是否已有第二条执行路径？能否删掉它而不是再加判断？缓存 key 是否覆盖全部输入版本？事件是否携带完整代次/身份？”
