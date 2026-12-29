# 模块治理与按模块开发规范

> 目的：让功能改动落在正确的模块里，避免“文件拆了，状态和行为又回到 app.js”。  
> 关系：本文件是 `ARCHITECTURE.md` / `AGENTS.md` / `docs/PR_COLLABORATION.md` 的模块维度补充；冲突时以架构红线、P0 和 `AGENTS.md` 为准。  
> 当前事实由 `scripts/sync_docs.py` 维护生成块；不要手改标记之间的计数。修改事实来源后运行 `python scripts/sync_docs.py --write`。
<!-- BEGIN GENERATED:workspace-facts -->
- `electron/workspace/module-graph.json` 登记 **92** 个 scripts；`app.js` **4,206** 行（预算 **4,318**）；bridge **39/39** 个 ESM 源；高风险 owner **21** 个。
<!-- END GENERATED:workspace-facts -->

## 1. 什么是“模块”

模块是：

```text
一段可独立负责的行为
+ 它拥有的状态/缓存/生命周期
+ 明确的公开面（create/factory、event、命令）
+ 明确的依赖方向
+ 能独立失败的测试和冒烟入口
```

模块不是：

- 单个文件（一个模块可以包含多个文件）；
- `module-graph.json` 里的一个 group（group 只是加载/分层分组）；
- 为了减少某个文件的代码行数而机械抽出的文件；
- 可以随便读写其他模块内部状态的作用域。

### workspace 模块

workspace 模块以 classic IIFE + `create(deps)` 为主，由 `app.js` 注入依赖并创建。允许的跨模块入口是：

```text
deps 注入的窄接口
明确的 event / command
store selector / action
```

不允许：

- 直接读写另一个模块的闭包状态；
- 通过新全局 `window.__*` 建立第二套跨模块通道；
- 把业务逻辑重新塞回 `app.js`。

### bridge 模块

bridge 模块通过 `bridge/registry.js` 的 exports 暴露，必须遵守 registry/module-graph 的依赖和导出约定；生产 bundle 只暴露入口 API。

## 2. 模块契约

每个高风险模块必须有模块契约。先落在 `docs/MODULE_OWNERSHIP.md`（模块 owner 表），机器可读版本是 `docs/module-owners.json`；成熟后再考虑更多自动校验字段。契约至少写：

```text
module:       模块名
owner:        负责人/agent 角色
files:        归属文件
state:        owned state / cache / lifecycle
public:       create(deps) / event / command
deps:         允许依赖的模块
tests:        直接模块测试
smoke:        对应 SMOKE 编号
p0:           是否触碰 P0
```

模块契约变更（公开面、状态所有权、跨模块依赖）必须在 PR 中显式声明，不能夹带在功能 PR 里。

## 3. 功能改动的顺序

1. **选 owner 模块**：先确定行为、状态和公开面由哪个模块负责。
2. **判断是否需要新边界**：没有合适 owner 时，先写 ADR/提案，不默认塞进 `app.js` 或 core。
3. **声明 Scope**：`Writable modules`、`Read-only modules`、`app.js` 是否只做 wiring。
4. **在 owner 模块实现**：状态、渲染、命令、校验尽量在模块内闭环。
5. **只做最小接线**：`app.js` 只创建模块、注入依赖、启动；不承载业务规则。
6. **留模块守卫**：owner 模块的直接测试；跨模块的加集成测试或 smoke。
7. **更新账本**：`UNRELEASED`、`BUGS`、`FEATURE_GUARD_INDEX`、必要的 module owner 表。

跨模块功能的源模块必须在 PR 里写明：

```text
Source-of-truth module:
Consumer modules:
Cross-module contract:
Failure ownership:
```

失败不能由“最后一个看到的 UI 模块”吞掉；错误归属和重试必须明确。

## 4. A/B/C 在模块维度的定义

| 分类 | 模块维度 |
|---|---|
| A | 只改一个 owner 模块，不改公开面，不新增跨模块依赖，不改 `app.js` 业务逻辑 |
| B | 跨两个及以上模块，或新增/兼容扩展公开 API、event、跨模块依赖，或新增模块接线 |
| C | 破坏性修改既有公开 API/event 契约，新增/删除模块边界、移动状态所有权、改 P0/canonical/IPC/存储/自动更新语义 |

A 类仍然需要 Scope lock 和最小验证；“都在一个大文件里”不等于 A；“只动了几个文件”也不等于 A。

## 5. `app.js` 只能是组合根

- 新业务逻辑不得进入 `app.js`；只允许创建/注入/事件接线/启动顺序。
- 功能 PR 的 `app.js` 行数净增长必须有明确理由；没有理由时默认回退到 owner 模块。
- `app.js` 只降不升；硬上限来自 `tests/architecture_budget.py`，由上方生成块同步，守卫见 `tests/test_architecture_limits.py`。
- 新增全局状态、全局 DOM、全局事件监听前，先问：owner 模块是谁？生命周期由谁清理？
- 退出/切文档/切任务时的清理逻辑必须有 owner，不能继续堆在 app 的全局 handler 里。

## 6. 模块测试与冒烟

每个功能模块至少具备：

```text
module test:      tests/test_<module>.js 或 electron/tests/<module>-contract.js
integration:      只有跨模块功能需要
smoke:            docs/SMOKE.md 的模块相关编号
failure guard:    能证明修复前失败、修复后通过
```

PR 模板要求写“模块测试文件”，没有直接测试时必须解释为什么只能 smoke，并给出编号。仅靠 `workspace-contract` 的源码字符串断言不算模块行为测试。

守卫层级选择、行为优先/静态允许清单、红验证与存量迁移细则见 [GUARD_STANDARD.md](GUARD_STANDARD.md)。

模块测试的优先级：

1. 纯函数/状态机 → 离线单测；
2. DOM/事件 → jsdom/Chromium 合成测试；
3. 真实 memoQ/DOM/写回 → smoke，并明确待真机；
4. 跨模块 → owner 模块单测 + 一条集成路径。

## 7. 并行开发与写入边界

- PR 必须写 `Writable modules` / `Read-only modules`。
- 多个 agent 不同时修改同一个 owner 模块；需要时由仓库主排序。
- 公共接口/event 变更先于使用方功能合入；使用方 PR 依赖父 PR，不合流前不合。
- CODEOWNERS 与模块 owner 表用于 review 路由；`.github/CODEOWNERS` 先保护高风险文件，逐步补模块粒度。
- 同一模块连续出现两次同类补丁，先评估模式化/ADR，不继续堆分支。

## 8. CSS 也按模块治理

`electron/workspace/styles.css` 不能成为下一个 `app.js`：

- 每段样式用 `/* module: <name> */` 标注归属；
- 模块只改自己的选择器；跨模块共享样式进 token/基础层，并发 PR 先协调；
- 字体族/字号默认走 token；硬编码只能用于和固定行高/控件高度强绑定的局部值，并注释原因；
- 新增 selector 进入模块段时，PR 写明所属模块。

字号/字体总审计和分批迁移见 `docs/FONT_AUDIT.md`；生成命令为 `python scripts/font_audit.py --write`，模块段标记由 `tests/test_style_modules.py` 守卫。

## 9. 何时写 ADR

在现有 ADR 触发条件之外，模块维度补充：

- 新增或删除模块边界；
- 破坏性修改既有模块公开 API/event 契约（只新增兼容入口/字段仍按 B 类，说明兼容策略）；
- 状态所有权从一个模块迁移到另一个；
- 合并/拆分 owner 模块；
- 引入第二套模块注册、事件总线或状态模型；
- 绕过模块依赖方向，引入新的跨模块依赖。

## 10. Definition of Done（模块增量）

在 `docs/PR_COLLABORATION.md` 的通用 DoD 之外，模块功能还需：

- [ ] owner 模块已确定，PR 写了 Source-of-truth module
- [ ] 未把业务逻辑写进 `app.js`
- [ ] 公开 API/event/依赖变更已声明，未超 Scope
- [ ] 模块测试存在，或 smoke 原因/编号已写
- [ ] 跨模块失败归属和清理责任已写
- [ ] 模块 owner 表/CODEOWNERS 已同步（如涉及）
- [ ] `UNRELEASED` / 守卫账本已更新

## 11. 推行顺序

1. 本文件 + PR 模板/AGENTS/PR 协作规范先落地；
2. 给 6–8 个高风险模块建 owner 表并接入 CODEOWNERS；
3. 加 module contract 守卫（owner/测试/依赖方向/app.js 上限）；
4. 再做 CSS 分段和字号审计；
5. 新功能从下一单开始按本规范走，不对 67 个模块做一次性回填。

当前守卫：`tests/test_module_contract.py`（owner/文件/测试/冒烟/依赖路径）和 `tests/test_architecture_limits.py`（app.js 4,318 行组合根预算；只降不升）。

## 12. 模块接线硬规则（新功能 / 新模块必读）

- **显式依赖**：模块只消费 `create(deps)` 传入的依赖，不直接读其他模块闭包状态或未传入全局；`app.js` 任意 `Serapi*.create({...})` 实参改动必须过 `electron/tests/module-wiring-contract.js`（重复键 / 漏传非可选 deps 静态拦截）。`app.js` 只允许 deps 接线 + 一行壳函数；owner module 不反向依赖 `app.js` 状态，一切经 deps 显式传入。
- **新模块三登记**：`electron/workspace/module-graph.json`（所在 group + requires）、`electron/workspace/index.html`（script 标签，按 group 顺序）、`docs/FEATURE_GUARD_INDEX.md`（守卫入口）；漏登记 = 打包契约不过。
- **不变式优先于调用点补丁**：破坏性操作（销毁 DOM、写回、状态迁移）前必须维持模块声明的不变式（如销毁 DOM 前 model 必须是 DOM 的完整投影，E297）；在守卫处闭环，不在逐调用点贴创可贴。连续两个调用点踩同一坑 = 抽不变式或写 ADR。
- **单一语义路径**：见 `ARCHITECTURE.md` §2.1 与 ADR-0032；不得为挂载/未挂载、虚拟/非虚拟、完整/增量等各写一套业务规则。
- **UI 新面板的 owner**：对话框/面板类新 UI 由调用域 owner 模块自持（DOM 注入或 index.html 片段 + 模块内样式段），样式用现有 token，禁止写死字体/字号/颜色。
