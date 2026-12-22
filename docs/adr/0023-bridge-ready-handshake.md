# ADR-0023: Bridge 注入 ready 握手、失败诊断与有界重试

- Status: accepted
- Owner: maintainer
- Date: 2026-12-22
- Supersedes: none
- Amends: ADR-0005（bridge 单 bundle）；ADR-0022 adapter schema

## Context

当前 `injectBridge` 在 `executeJavaScript(bundle)` 前就把 `target.__serapiInjected = true` 并设置 `engineInjected`；成功只写 console。bridge 尾部把 `window.__md.ready = true` 并 push `bridge-ready {url, t}`。

这不能证明真正 ready：

- bundle 中多模块 best-effort，部分 API 注册失败时 `window.__md.ready` 仍可能被设为 true，workspace 只能看到“某个功能不存在/超时”。
- `executeJavaScript` 返回只说明脚本求值完成，不包含 build/schema/模块失败列表；main 也无法把可诊断的失败传给 workspace。
- 失败后 `__serapiInjected` 被重置为 false，但没有有界重试；成功路径以后也不验证 bridge 是否仍完整。
- `bridge-ready` 事件带真实 `location.href`，违反脱敏要求；sendWorkspaceEvent 路径可能把 URL 带进渲染端/日志。
- 导航后旧注入的迟到 ready/执行结果没有注入代次（injectId/navigation token），可能把旧页面的 ready 归到新页。
- A-01 版本能力为空、A-02 adapter row identity 等只能靠后续 capabilities 调用探知，无统一启动身份/失败原因。

本 ADR 只处理 bridge 注入/启动握手、诊断与重试；版本与 schema 能力断言由后续 ADR 扩展握手 payload，不在本文实现业务适配。

## Decision

### 1. 一次注入是一笔有 injectId 的事务

- main 每次开始注入生成单调 `injectId`，同时记录目标 webContents 当前导航 `navigationEpoch`；任何 ready 回报必须回传两者，不匹配的结果丢弃。
- 注入开始不能先把 `__serapiInjected` 当成功标志；状态区分 `idle / injecting / ready / degraded / failed`。
- 只有 handshake 验证通过且 injectId 仍为当前，才设置 injected/ready。
- 同一 webContents 的并发注入 single-flight；新导航立即使旧 injectId 失效并允许新一轮注入。

### 2. 结构化 ready 必须由实际启动完成产生

- bridge bundle 带不可变 `buildId`（bundle 内容 hash 或构建生成的短 hash）和 `protocolVersion`；main 注入时写入期望值。
- bridge 启动必须显式验证所有必需模块工厂/API 已注册，再发布 `window.__serapiBridgeReady = { ok, injectId, protocolVersion, buildId, adapterSchema, modules:{loaded,failed}, errorCode }`。
- 部分可选能力失败可 report `degraded`，并按 capability 明确禁用；核心模块（api facade、editor detection、row/list transport、write path 依赖的 tag/token）任一项失败只允许 `failed`/只读，不得 `ready:true`。
- `ready` 不带真实 URL、GUID、正文、cookie。可带安全枚举 `editor:"new"|"legacy"|null`（editor 未出现时不要当失败，由 capabilities 后续报告）、模块名、脱敏错误码/截断 stack。
- main 用带超时的只读查询/回报读取 handshake；`executeJavaScript` resolve 不是 ready。超时是 `handshake-timeout`，不是 success。

### 3. 失败可见与写策略

- main 向 workspace 发送脱敏 `bridge-status {injectId, state, errorCode, modules, adapterSchema, buildId, retryInMs}`；不发送 location.href/原始异常消息中的 URL。现有 `bridge-ready {url}` payload 必须移除 URL。
- workspace 维护 bridge status：failed/handshake-timeout/degraded 时 fail-closed 写操作入口（save/confirm/reject/TM/TB 写等依赖完整性），显示可复制但脱敏的“Bridge 未就绪/能力降级”诊断；可读列表/preview 仅在对应 API 已验证可用时继续。
- A-01 后续可用此 status 报告 adapter schema/version 不兼容；本 ADR 不猜版本号。
- 错误只在当前代次展示，旧页面 timeout 不覆盖新页面 ready。

### 4. 有界重试规则

- 自动重试仅对可重试启动失败（脚本注入失败、handshake 超时、模块初始化失败且 window 仍可注入）。
- 同一 navigationEpoch 最多 3 次，延迟 300ms / 1000ms / 3000ms 加轻微抖动；手动“重试诊断”可以重置预算但必须显式用户操作。
- 每次重试新 injectId，旧结果失效；若注入可能在页面留下半初始化状态，bridge 提供幂等启动/版本检查，main 可先探测 `__serapiBridgeReady` 再决定重新注入；不能盲目叠加 module registrations。
- 认证页/非 memoQ 页面不 endless 注入；页面未就绪由 dom-ready/navigation 驱动。
- 重试耗尽进入 failed，停止自动；workspace 显示原因与手动重试入口。禁止把 timeout 标成 ready。

### 4.1 实现修订（2026-12-22，用户确认）

真机故障注入发现 bundle 顶层注册不是幂等的：一旦 `window.__md` 已建立，再跑整包会 duplicate module，且旧 timers/QWebChannel 无法安全撤销。最终策略收紧为：

- 仅当失败时 `window.__md` 尚未建立（纯脚本注入失败）才允许同导航自动整包重试，仍有最多 3 次有界退避。
- `window.__md` 已建立后的 handshake/模块失败不再自动重注入，直接保持 failed、ready=false、写入口 fail-closed；通过 workspace 状态与 UI 告知用户手动刷新/重载 Engine Tab。
- 禁止为了自动恢复清理/覆盖已启动 bridge 的 timers、回调或注册状态；后续若做幂等重建必须另立 ADR。

### 5. Owner 与数据流

- main/host adapter 拥有注入事务、injectId/navigationEpoch、重试计数、期望 buildId；bridge 拥有实际模块启动检查并报告；workspace 拥有接收 status 和 UI/写策略，不自行重注入。
- 不新增网络目的地；不读取项目正文。仅本地进程/内存状态和现有 engine-event 通道。日志仅 buildId/injectId/模块名/errorCode。

## Consequences

- 半注入/部分模块缺失不再被当作 ready，诊断可定位到 build/模块/失败阶段。
- 注入失败有界恢复；正常路径只增加一次小握手成本。
- 需要修改 main 注入生命周期、bridge 启动尾部、事件通道与 workspace bridge status；必须独立实现 PR 与真实故障注入（坏 bundle/缺模块/超时/导航竞态）。
- 不改变 memoQ adapter 业务行为；A-01/A-02 schema 字段只预留扩展。

## Alternatives considered

- 仅增加 console 日志/重试 executeJavaScript：无法确认模块真正注册/准备，不能 fail-closed，否决。
- 始终注入直到 `window.__md.ready`：该布尔值可由尾部无条件设置，不代表完整性，否决。
- 全局禁用整个 workspace：读取能力可能仍可用，产品体验过度；本 ADR 选择按能力禁用写。

## Guards

- main/host contract：executeJavaScript resolve 但无 handshake/超时/错误 injectId/buildId 必须 failed；旧 ready 不覆盖新注入。
- bridge 合约：缺一个必需模块不发布 ok；degraded/failed 有脱敏模块列表与 errorCode；ready payload 不含 URL/GUID。
- workspace：bridge failed/timeout 时 save/confirm/reject 入口拒绝且原因可见；旧注入 status 不覆盖新代次；手动重试可用。
- 重试：同 navigationEpoch 最多 3 次有界退避；成功/导航重置；耗尽不自动再试。
- 真机/故障注入：正常启动 ready；故意 load 坏 bundle、缺失模块、延迟启动、导航中迟到 ready 各一次。SMOKE 只记录 injectId/state/errorCode。
- 本 ADR 已获用户批准（2026-12-22）；实现 PR 必须补齐上述守卫。
