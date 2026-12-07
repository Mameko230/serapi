# ADR-0005: Bridge 从 38 脚本到单 bundle，再到 ESM

- Status: accepted
- Owner: maintainer
- Date: 2026-12-07
- Supersedes: none

## Context

当前 bridge 由 38 个 IIFE 组成，但**注入时已经由 `electron/bridge-inject.js` 拼成一个 classic script**，不是 38 次独立注入：

```text
bridge-scripts.json  ->  源码顺序
module-graph.json    ->  分组 + requires
bridge-inject.js     ->  运行时拼接 + 每个模块 try/catch
bridge.js            ->  最后一个入口
```

真正的问题不是注入次数，而是：

- 模块通过 `window.__md*` 互相查找；
- 依赖关系只能在加载后失败；
- bridge.js 仍承担大量 wiring；
- 运行时拼接没有可执行的模块边界。

memoQ 页面不能直接加载 Node 模块，也没有可靠的 ESM 入口；因此“真正模块化”必须经过打包。

## Decision

分三阶段，不直接把 38 个文件改成 ESM：

1. **manifest 硬化**（已完成，E221）
   - `bridge.js` 显式依赖全部模块；
   - `hits.js` 先于 `hits_api.js`；
   - 加载顺序和 requires 由 `test_bridge_graph.py` 校验。

2. **运行时 registry**
   - `bridge/registry.js` 提供 `define(id, deps, factory)` / `require` / `start`；
   - `bridge-inject.js` 用真实 `module-graph.requires` 包装每个模块；
   - 保留现有 `window.__md*` 别名，先让依赖顺序和环检查可执行；
   - 测试覆盖重复定义、缺依赖、环和入口最后执行。

3. **ESM 源码 + build-time bundle**
   - 纯模块先改为 `import/export`；
   - `bridge.js` 作为 entry，通过显式 import 组合；
   - 用构建脚本/打包器输出 classic IIFE，注入页面；
   - 移除 `window.__md*` 查找，只保留 entry 暴露的 `window.__md.api`；
   - 最后删除运行时拼接路径。

## Consequences

- 阶段 2 不改行为，只减少注入/加载顺序风险；
- 阶段 3 才真正消除全局模块；
- 需要 esbuild devDependency、bundle 构建步骤和 source map；
- 测试需要同时覆盖源码模块与 bundle，打包资源清单要包含 bundle；
- 迁移期间保留源码 manifest，禁止同时维护两套 API；
- 旧编辑器已退役，不重新引入旧 bridge 适配。

## Guards

- `tests/test_bridge_graph.py`（当前阶段）
- `electron/tests/packaging-contract.js`
- 10 个 Electron contracts
- P0 写回/确认真机回归
- 新增 bundle contract：验证 bundle API 面、加载 ready、hits/write 路径

## Rollout

- 阶段 2 单独 PR；
- 阶段 3 按纯模块 → rows → hits → write 路径分批 PR；
- 每个阶段跑 `check_arch`、full、contracts；
- 写回/确认变更必须有真机结果，否则只标“待真机验证”。
