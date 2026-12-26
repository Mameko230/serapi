# Serapi 架构宪法

> 只写红线、依赖方向和决策边界，不写成长篇设计文档。  
> 当前事实快照见 `CONTEXT_STATE.md`；重要决策见 `docs/adr/`。

## 1. 分层与依赖方向

允许的依赖：

```text
electron/workspace/*  ->  window.serapiHost（preload 暴露的窄接口）
electron/preload.js   ->  electron/main.js 的 IPC 白名单
electron/main.js      ->  BrowserView / sidecar / 本地文件
bridge/*              ->  memoQ 页面 DOM、页面 API、同一页面内的 window.__md*
electron/sidecar.py   ->  serapi_shared/*
serapi_shared/*       ->  Python 标准库
tests/fixtures/*      ->  合成、脱敏数据
```

禁止：

- workspace 直接使用 Node `fs`、`child_process`、Electron 内部对象；
- bridge 直接调用 Electron/sidecar 模块或依赖 workspace 文件；
- sidecar 导入 PyQt/Electron，或读取页面 DOM；
- 在 `window.__md*` 里增加第二套 Tag、行、状态模型；
- 绕过 `window.serapiHost` / `engine-api-allowlist.json` 直接调用 Engine API；
- 把真实 URL、GUID、项目名、账号、正文、注释写进代码、日志、fixture 或截图。

## 2. Canonical 模型

- **Tag** 的唯一身份是 `electron/workspace/tag-core.js` 的 canonical token；DOM 只保存 `data-tag-id` registry id，写回必须保留 `targetSymbols` 验真。
- **Segment/row** 的原文/译文/行号以 workspace 投影为准；bridge 只提供页面数据，不另建第三套状态。
- **Store** 是 workspace 可观察状态的单一入口；读取用 selector，写回通过明确 action/setter。
- **Async**：QA、hits、detail、context 的迟到响应必须走 generation gate，旧响应不得覆盖新段。
- **Persistence**：草稿、Tag rules、sidecar config 都有 schema 版本；迁移必须兼容旧版本并拒绝未来版本。
- **Privacy by default（ADR-0033）**：本地文档/项目标识落盘必须用 hash key；记住上次文档默认 opt-in；清除入口必须显式危险确认并说明是否含草稿；日志默认不含正文/真实项目名/主机名，诊断开关只记录安全 shape；外部词典/JSON 资源必须有大小/解压/条目上限。

## 2.1 单一语义路径与结构不变式（ADR-0032）

同一语义只允许一个 owner、一个公开入口、一个提交点：不得让“挂载/未挂载”“虚拟/非虚拟”“完整/增量”“本地/镜像”“安装/静默更新”各走一套业务规则。新增第二条路径按 C 类处理，先更新 ADR。

- 行操作是事务状态机：唯一 writer、明确 `rowId`/期望内容、幂等；`ack` 不是成功，服务端核验后的 settled 才是终态；后台任务只读。
- 编辑器 model-first：DOM 是投影，输入（含 IME）先进入 model 或显式组合层；写回/草稿/QA 不从 DOM 取正文；纯状态变化不重建编辑器。
- 异步事件/响应统一进入一个 reducer/gate，令牌含文档代次、rowId、行版本、请求代次；缓存是纯 memo，key 覆盖全部输入版本，不靠手写字段白名单/失效清单。
- 外部边界（memoQ、IPC、磁盘、安装器）只归一一次为 canonical 模型；未知字段显式表示，不猜、不回退任意 active view；Tag/QA/高亮/剪贴板共用同一内核。
- 一个概念一个持久化 owner；可选外部资源默认不装；构建产物由单一清单生成并做版本握手。低价值、高状态组合的功能优先删除而不是继续修。

详情、后果与守卫见 [ADR-0032](docs/adr/0032-single-semantic-path-and-structural-invariants.md)。

## 3. P0 红线

任何涉及写回、确认、状态、换行 Tag、权限、隐私的改动，必须先读 `docs/MUST_DO.md` 和 `docs/P0_GUARD_INDEX.md`。

```text
P0-01 不写错行        P0-06 换行 Tag 不丢不多
P0-02 不假保存        P0-07 不绕过权限
P0-03 不丢译文        P0-08 不泄露隐私
P0-04 确认不错行      P0-09 失败不破坏内容
P0-05 不无意改状态
```

红线不是“建议”：违反任一项的改动不得以 A 类直接提交。

## 4. 变更分级

- **A 类**：模块内局部改动，不新增跨层依赖，不碰公共模型/IPC/存储/写回语义。
- **B 类**：跨模块或新增依赖，但不违反红线；先给两个方案，默认选改动最小者。
- **C 类**：触碰 P0、公共数据模型、IPC、存储迁移、自动更新/外发数据、移除兼容层；必须先写 ADR 并获得批准。

## 5. 何时必须写 ADR

- 改 canonical Tag、Segment、store 状态模型；
- 改 IPC/Engine API allowlist、sidecar 协议；
- 改持久化 schema 或迁移策略；
- 改写回/确认/权限语义；
- 新增或移除跨层依赖；
- 退役或重新引入旧编辑器/旧兼容层；
- 改变发布、自动更新、隐私边界。

ADR 状态：`proposed` / `accepted` / `deprecated` / `superseded`，必须有 owner 和 guard。

## 6. 文件膨胀与豁免

- **新文件**原则上不超过 600 行；超过必须在 `CONTEXT_STATE.md` 或 ADR 里说明拆分计划。
- 现有超限文件只降不升，硬上限以 `tests/architecture_budget.py` 为唯一预算源（守卫见 `tests/test_architecture_limits.py` / `tests/test_module_contract.py`）：

```text
bridge/bridge.js                 650
electron/workspace/app.js        4500
electron/tests/workspace-contract.js 1200
```

- 生成文件、CSS、fixture、归档文档不套 600 行规则；
- 连续两次同类补丁必须评估模式化/ADT，而不是继续加分支。

## 7. 自动门禁

```text
python scripts/check_arch.py
python tests/run_all.py --full
cd electron && npm test
```

`check_arch` 是统一入口，包装现有 architecture/bridge/packaging/platform/release/governance 检查；不新增重复实现。

## 8. 决策与协作

- 关键目录由 `.github/CODEOWNERS` 保护；
- 模块 owner、公开面、状态所有权和依赖方向见 `docs/MODULE_GOVERNANCE.md`；
- B/C 类通过 PR，PR 模板强制填写分级、边界、依赖、ADR、守卫和检查结果；
- 上下文压缩只恢复 `ARCHITECTURE.md`、`CONTEXT_STATE.md`、`AGENTS.md` 和相关 ADR，不依赖聊天记忆。
