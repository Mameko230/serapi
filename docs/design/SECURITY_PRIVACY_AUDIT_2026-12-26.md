# Serapi 隐私 / 安全 / 外发数据风险审计（2026-12-26）

> 类型：只读专项审计报告（不是修复记录；本次唯一新增/写入的文件即本报告）。
> 审计分支：`arch/invariant-hardening`，`HEAD 2d0f65c`。审计读取时点为 2026-12-26 15:31–15:47（Asia/Shanghai）。
> Owner：security-privacy-auditor（团队 task-7）；日期：2026-12-26。
> 约束遵守：未连接真实网络、未启动真实 memoQ 会话、未运行任何写回/确认、未读取真实用户 profile / cookie / 草稿；全部证据来自只读源码、现有离线测试与合成静态探针。

> **后续处置（2026-12-26 集成时更新）**：P1-01→E438、P1-02→E439、P1-03→E440、P1-04→E441 已在 PR #394 落地并补行为/负向测试（`electron/tests/security-contract.js`、`host-contract.js` 等），离线通过、待真机；下文 P1 行与行号保留审计当时表述。**P2-01…P2-11 已在随后的 E443–E453 全部收口**（ADR-0033：Cookie 范围、结构脱敏、CSP、诊断 env、perf schema、删除 host:capture、证书 hash、默认无 body、bridge pathname、词典上限、localStorage 隐私/清理）；离线行为通过、待真实环境复测。真实 memoQ、安装版、SSO 弹窗继承语义与更新下载链路仍需真机复测。

**审计期间并行改动（已复核并吸收到本报告）**：审计进行中其他 task 并发修改了 `electron/main.js`、`sidecar.py`、`sidecar-client.js`、`engine-events.js`、`host-contract.js` 等（工作树还新增了多份 audit/editor 文档与测试，与本报告无关，未触碰）。本报告行号已按 15:47 左右的当前工作树重核；其中与本审计直接相关的已有改动：
- `main.js:971-987,1033-1066` 新增 `redactResponseBody` + `host-contract.js:2070-2147` 新增 `testEngineBodyLogRedaction` → 原 P1-05 降级为 **P2-11**（非 URL/GUID 的自由文本仍原样记录）。
- `main.js:2139-2158,2260-2262,2326` 的更新链路现在要求 Setup 文件名与 release tag 版本一致、安装包仅 Windows 下载 → 收窄了版本错配，但 **P1-02 的渲染端 `url`/`digest` 信任仍未闭合**。
- `engine-events.js:13-28` 新增 bridge `injectId` 代次单调守卫 → 只防旧代次迟到；**不覆盖 P1-03 的 sender/origin/无 injectId 伪造**。
- 其他并发修改（sidecar 行身份/状态词表、更新 UI、背景清理、注入文档等）不在本审计范围；若后续继续改动，实施前请以当时 `git diff` 复核行号。
> 工作树中与本审计无关的既有未提交改动（如 `AGENTS.md`、`ARCHITECTURE.md`、`docs/adr/0032-*` 及并行新增的 audit/editor 文档与测试）非本审计产物。

## 0. 范围、方法与限制

**已读权威文档**：`AGENTS.md` 的「数据流向」与隐私红线；`docs/MUST_DO.md` §0（P0-08 不泄露隐私）；`docs/P0_GUARD_INDEX.md`（P0-08 行及运行时/真机要求）；ADR-0023（bridge ready 握手、脱敏）、ADR-0024（version/schema）、ADR-0025（adapter 隔离、fiber bounded、不得用正文做诊断）、ADR-0031（release notes/evidence 数据流）；`docs/release/UPDATE_POLICY.md`；`electron/README.md`、`CONTRIBUTING.md` 相关段落。

**已读代码/测试**：`electron/main.js`、`preload.js`、`engine-preload.js`、`tabstrip-preload.js`、`qwebchannel-shim.js`、`bridge-inject.js`、`bridge-esm.js`、`net-trust.js`、`session-cookies.js`、`sidecar-client.js`、`sidecar.py`、`engine-api-allowlist.json`；`bridge/bridge.js`、`bridge/api_client.js`、`task_list_api.js`、`terms_*.js`、`rows_api.js`、`row_ops.js`、`concordance_api.js` 等外发点；`serapi_shared/{assets,userdata,write_policy,rowref}.py`；`electron/workspace/{index.html, app.js, engine-events.js, update-center.js, target-selection.js, clipboard-core.js, persistence-core.js, segment-select.js, tag-profile.js, editor-*.js, hits-*.js, dictionary-view.js, qa-*.js, ...}` 的渲染与落盘点；`electron/tests/{host,net-trust,session-cookies,workspace,sidecar}-contract.js` 及 `tests/test_assets.py`、`test_audit_bridge_sidecar.py`、`test_process_guards.py`、`test_api_fixtures.py` 等。

**验证执行（本次，离线）**：
- `cd electron && node tests/host-contract.js`、`net-trust-contract.js`、`session-cookies-contract.js`、`workspace-contract.js`、`sidecar-contract.js` → 全部 PASS（并在并行改动后复跑 host/sidecar/workspace 仍 PASS）。
- `python tests/run_all.py --only test_assets.py --only test_dictionary_view.py --only test_sidecar_hit_tokens.py --only test_audit_bridge_sidecar.py --only test_process_guards.py --only test_api_fixtures.py` → 6/6 passed（2.7s）。
- 合成静态探针（不落库、不联网；从 `main.js` 取出真实 `redactRequestUrl`/`redactResponseBody` 语义、直接调用 `electron/session-cookies.js`、正则计数）：确认 URL 脱敏边界、Cookie 提升范围、bridge 默认附 `location.pathname`、workspace 无导航/CSP 守卫。结果见对应条目。

**限制（诚实标注）**：
- 本机当前会话无法完成隔离 Electron 窗口启动（合成探针的 `whenReady`/profile 写入被环境限制），因此 *弹窗 preload 是否继承*、*拖放是否实际导航* 两项标「需运行时验证」；其余均为源码/文档可证事实。
- 未连接真实 memoQ，因此 `#BODY` 实际响应体是否含正文/账号、真实服务端路由是否用非 GUID 的项目/文档名，标「需真机/真实响应验证」。
- 未逐行审计 `bridge/bundle.js`（构建产物）和 `app.js` 全部 4200 行；对 XSS 的结论基于全部 `innerHTML`/`insertAdjacentHTML`/`template.innerHTML`/`DOMParser` 注入点扫描 + 关键渲染器阅读。

### 严重度口径

- **P0**：默认配置、无需额外前置条件即可触发，直接违反 P0 红线（正文/账号/URL 外泄、假保存、绕过权限、任意代码执行）。
- **P1**：需要明确前置条件（工作区被导航到远端页面、渲染端被攻陷、Engine 加载第三方页面、启用诊断 env），但可导致正文/凭据外泄、任意代码执行，或破坏 P0 相邻语义（假确认、草稿被清）；建议按 P0 优先级修。
- **P2**：纵深防御、数据驻留、日志/文档卫生、本地 DoS；不单独构成外泄或执行。

**总判断（审计当时）**：默认配置下未发现「无需前置条件即可外发正文」或「远程代码执行」的 P0；未发现遥测、第三方内容上传或对 workspace 的任意网络请求。审计时开放 **4 组 P1**，其中 P1-01（workspace 导航/preload）是放大器：一旦工作区被导航到任意 http(s) 页面，远程页面即可拿到完整 `window.serapiHost`，再叠加 P1-02（更新器信任渲染端 URL+digest）、P1-04（sidecar 任意方法）即可读取/写回 memoQ 正文、读本地 JSON、下载并执行任意 GitHub 托管安装包，构成事实上的 P0 级链路。P1-03 仅需 Engine 视图出现第三方页面即可伪造 `row-action-result`，影响 P0-02/P0-09 相邻语义。原 P1-05（net log 原样写响应体）审计期间已被并行改动做 URL/GUID 级脱敏，降级为 P2-11 残留。**上述 P1 已在本分支 E438–E441 修复并离线验证，待真机复测；残余风险以下文 P2 为准。**

## 1. 风险总览

### P1（审计时发现；已在 E438–E441 修复，离线通过，待真机）

| ID | 问题 | 关键位置 | 泄露/外发/后果 | 建议归属 |
|---|---|---|---|---|
| P1-01 | workspace WebContents 无 `will-navigate`/`will-redirect`/`setWindowOpenHandler`/`navigateOnDragDrop:false` 守卫；导航后 `preload.js` 全量 `serapiHost` 仍生效 | `electron/main.js:694-708`；`electron/preload.js:89-138` | 远端页面可读 memoQ 正文/TM、读本地 JSON、下载并执行安装包 → 数据可离机 | host |
| P1-02 | `host:download-update` 信任渲染端传入的 `url` + `digest`；允许任意 github.com 路径，未绑定官方 repo / 更新 feed（并行改动只收窄了 Setup 文件名与 tag 版本、平台） | `electron/main.js:2248-2303`；`electron/preload.js:118-119`；`electron/workspace/update-center.js:74-79` | 渲染端被攻陷时可下载并 `/S` 执行任意 GitHub 托管 exe（任意代码执行） | host（update） |
| P1-03 | Engine bridge 对任意 http(s) 页面注入；`engine:bridge` 不校验 sender/origin/待处理请求；第三方页面可伪造 `row-action-result`、`bridge-status`、`bridge-ready`、`row-content-updated` 等；SSO 弹窗可能继承 `engine-preload` | `electron/main.js:1069-1072,1098-1153,1745-1769,784-834`；`electron/engine-preload.js:5-9`；`electron/qwebchannel-shim.js:13-18`；`bridge/bridge.js:17-24,611,627-629`；`electron/workspace/engine-events.js:18-45,69-105,122-190` | 本地状态/草稿完整性（P0-02/P0-09 相邻）；无直接 memoQ 正文外发证据 | bridge + host + write-path（事件相关性） |
| P1-04 | `sidecar:call` 无方法白名单；`cookie.load` 可读任意 JSON 数组文件（无大小上限）、`cookie.save` 可写任意 `cookies.json`、`cookie.load_secure` 可读 DPAPI cookie 快照；均为业务未使用的遗留方法 | `electron/preload.js:98-100`；`electron/main.js:1896-1907`；`electron/sidecar.py:848-877,921-951,955-976` | 渲染端被攻陷后的本地文件读/写、凭据快照读取；叠加 P1-01 可外发 | host + sidecar |

### P2（加固/数据驻留/卫生）

| ID | 问题 | 关键位置 | 备注 | 建议归属 |
|---|---|---|---|---|
| P2-01 | 会话 Cookie 提升范围是共享 `persist:serapi` 全量 Cookie，不限于 memoQ；第三方 SSO/OAuth 会话 Cookie 也被续期为 30 天 | `electron/session-cookies.js:43-54`；`electron/main.js:1598-1634,756,2618` | 合成探针已确认提升 `login.microsoftonline.com` 等；本地凭据面扩大 | host |
| P2-02 | `redactRequestUrl` 只遮蔽 GUID / ≥16 位十六进制段；其它项目/文档名、短 ID 原样写入（新增 `redactResponseBody` 同样只做 GUID/URL/hex/query） | `electron/main.js:959-987`；`electron/tests/host-contract.js:168-171,2070-2147`；`electron/README.md:76-81` | 合成探针确认 `my-secret-project` / `secret-doc-name` 原样保留；真实路由当前文档称 GUID，非 GUID 场景「需验证」 | host + docs |
| P2-03 | 本地持久化：`serapi:lastDocumentUrl` 存完整真实文档 URL；`serapi:lastSegmentByDocument` 以完整 URL 为 key 存 rowId；`serapi:tagProfile:<origin>|<projectGuid>`；草稿正文存 localStorage；清除登录态/profile 迁移均保留 localStorage，默认记住上次文档为开启 | `electron/workspace/home-view.js:45-46,69-85,191-199`；`segment-select.js:168-228`；`tag-profile.js:293-322`；`app.js:784-793`；`persistence-core.js:35-50`；`main.js:1578-1588` | 不出机；但 profile 内含正文草稿与真实 URL/GUID，属于未在数据流中显式登记的数据驻留 | workspace/feature |
| P2-04 | workspace 无 Content-Security-Policy（无 meta、无 `onHeadersReceived`）；`preload.js` 暴露全量 `serapiHost` | `electron/workspace/index.html:1-10`；`electron/main.js:694-708`；`electron/preload.js:89-138` | 本次未找到可直接利用的 XSS；CSP 缺失使任何未来逃逸直接等于 host 全权限 | host + workspace |
| P2-05 | 诊断/调试 env 风险面：`SERAPI_REMOTE_DEBUG` 开 CDP 且 `--remote-allow-origins=*`；`SERAPI_ENGINE_INVOKE` 打印 API 结果（截 300 字符，可能含行内容）；`SERAPI_CAPTURE_WRITE` 启动时会改当前行并保存；`SERAPI_DEBUG` 打印 workspace console 与源 URL | `electron/main.js:203-207,1143-1147,1200-1211,705-708`；`electron/README.md:30-32` | 均需本机 env，默认关闭；未限制仅 dev 可用 | host + docs |
| P2-06 | bridge 所有未显式设置 `url` 的事件仍自动附 `location.pathname`（含项目/文档 GUID）；ADR-0023 只清理了 `bridge-ready`/`bridge-status` | `bridge/bridge.js:17-24,611,627-629`；`electron/main.js:1764-1766` | 仅进 workspace 内存，未见落日志；与 ADR-0023 的脱敏方向不一致 | bridge |
| P2-07 | 本地词典读取无文件大小/解压后大小/条目数上限：StarDict 全量 `read_bytes` + `gzip.decompress`；`.ifo/.idx/.dict`、JSON 词典均可超大；`dictionary.info` 会加载全部词典 | `serapi_shared/assets.py:154-206,307-349`；`electron/sidecar.py:624-652,655-684` | 恶意/超大词典可致 sidecar OOM/UI 卡死；无路径穿越（查询词只做 key）；需用户本机安装词典 | sidecar |
| P2-08 | `perf:log` 接收渲染端任意 ≤64KB JSON 原样写入 perf 日志，无 schema/脱敏；「绝不写正文/URL/GUID」只靠调用方自觉 | `electron/main.js:1909-1920`；`electron/workspace/app.js:672-715` | 合法调用方只传数值；SERAPI_PERF 默认关闭 | host |
| P2-09 | `host:capture` 接受任意 `target` 路径写 PNG；当前 preload 未暴露（不可达），但属于无路径校验的跨进程写文件死代码 | `electron/main.js:2561-2566` | 建议移除或限制到应用目录；不算可利用漏洞 | host |
| P2-10 | `certificate-error` 日志会输出真实 origin（含客户内部主机名）及证书 issuer/subject | `electron/main.js:449-468`（`origin` 于 462-465） | 非持久日志，但进入终端/调试抓取；不含路径/GUID/正文；是否接受需 maintainer 决定 | host |
| P2-11 | `SERAPI_NET_LOG` 的 `#BODY` 仍写入 4xx/5xx 响应体自由文本（400 字符）；新增 `redactResponseBody` 只遮蔽 URL/query/GUID/长 hex，账号、项目名、正文片段等普通文本仍原样记录；`CONTRIBUTING.md:66` 仍称「可直接贴 issue」 | `electron/main.js:971-987,1033-1066`（body 于 1057-1059）；`CONTRIBUTING.md:66`；`electron/README.md:76-81`；`host-contract.js:2070-2147` | 仅 env 开启；可能把账号/正文写进本地日志并按文档公开贴出 → 需真机验证实际 body 内容 | host + docs |

> P2-05 中列出的 env 都是本机显式设置才会生效，不按远程漏洞计；列出的目的是给出数据流/风险边界与文档约束。

## 2. P1 详细问题

### P1-01 workspace 任意导航后仍持有完整 `serapiHost`（根放大器）

**位置**
- `electron/main.js:694-708` — `createViews()` 创建 workspace `BrowserView`（`preload: PRELOAD` 697、`contextIsolation:true`、`nodeIntegration:false`、`sandbox:true`），随后**没有**注册 `will-navigate` / `will-redirect` / `setWindowOpenHandler`，也未设 `navigateOnDragDrop:false`。正则探针（15:47 工作树）：`main.js` 中 `will-navigate` 0 处；3 处 `setWindowOpenHandler` 全在 engine view（`main.js:588,784`）与 engine 子窗口（`main.js:823`），workspace 为 0。
- `electron/preload.js:89-138` — 通过 `contextBridge.exposeInMainWorld('serapiHost', ...)` 暴露：`loadEngine`、`invokeEngineApi`、`lintEngine`、`sidecar.call`、`rememberServer`、`checkUpdate`/`downloadUpdate`、`openExternal`、`loadBackground`/`saveBackground`、`projectInfo` 等。
- `electron/main.js:1818-1851` — `invokeEngineApi` 允许 `engine-api-allowlist.json` 中全部方法（`1820` 校验），其中包括 `listRows`/`readSegment`/`readSource`/`tmHitsReq`/`writeSegment`/`confirmSegment`/`rejectSegment`/`term*` 写方法。
- `electron/main.js:1896-1907` — `sidecar:call` 转发任意方法（见 P1-04）。
- `electron/main.js:2248-2303` — `host:download-update` 信任渲染端 URL+digest（见 P1-02）。
- 工作区没有全局 `drop`/`dragover` `preventDefault`（grep：`electron/workspace/*.js` 无 `drop` 监听），Electron 默认 `navigateOnDragDrop=true`。当前 workspace HTML 无外部 `<a href>`、无 `window.open`（grep 确认），所以常规点击不是入口；**把链接或本地 HTML 文件拖进窗口**即可触发默认导航。

**触发 / 攻击面**
1. 用户被诱导把外部链接或本地 HTML 文件拖入 Serapi 窗口（编辑器外区域没有 drop 拦截）；或
2. 未来任何一个外部链接/HTML 注入/`window.open`（workspace 无 `setWindowOpenHandler`，默认会开新窗口并继承安全相关 webPreferences，弹出的窗口同样可能带 preload）；或
3. 任何 XSS（本次未发现可直接利用的，但没有 CSP，见 P2-04）。

**影响**
- Navigation 后新页面继续运行 `preload.js`：远程页面可直接调用 `window.serapiHost.invokeEngineApi('listRows'/'readSegment'/'tmHitsReq', ...)` 读取 memoQ 正文与 TM/术语（经 main 在 Engine 中执行，返回给远端页面；远端页面可 `fetch` 到自己的服务器 → **正文/TM 可离开本机**）。
- 可直接调用 `downloadUpdate` 执行任意安装包（P1-02 → 任意代码执行）；可调用 `sidecar.call` 读本地 JSON / 写 `cookies.json`（P1-04）；可调用 `openExternal`、读取背景图/项目名/engineUrl 等。
- 可直接调用 allowlist 里的写方法（`writeSegment`/`confirmSegment`/`termAddReq` 等），**绕过** workspace 侧 `write.decide` WritePolicy（P0-07 的只读/锁定/跟踪修改门只存在于渲染端逻辑）。
- 信任边界：`sandbox:true` 仍会执行 preload；`contextIsolation` 只隔离原型，不阻止 main world 页面调用 `window.serapiHost`。

**证据**
- 静态：上面行号；`will-navigate`=0、`setWindowOpenHandler`=3（均 engine/child）、无 workspace drop 拦截、无 CSP。
- 语义：Electron 的 preload 属于 WebContents，每次顶层导航都会重新执行；现有 `host-contract.js` 没有任何 workspace 导航守卫断言。
- 运行时触发（拖放）在本机当前受限会话未能实测 → **需运行时验证**；但「无守卫 + preload 随导航执行」两项为静态事实。

**最小修复建议（owner: host，+ workspace）**
- 在 `createViews()` 创建 workspace 后立即：
  - `workspace.webContents.on('will-navigate', (event, url) => { if (!isWorkspaceEntryUrl(url)) event.preventDefault(); });` 与 `will-redirect` 同理；只允许 `file://` 下精确的 `WORKSPACE_ENTRY`（按 `new URL(url).pathname` 比较）及其 hash。
  - `workspace.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))`。
  - `webPreferences: { navigateOnDragDrop: false }`（或在 `will-navigate` 拦截）。
  - 更稳妥：`app.on('web-contents-created', ...)` 对未显式登记的内容统一 deny navigate/window-open（默认安全）。
- 添加 `host-contract` 行为守卫：用 VM/伪 webContents 断言 workspace 对 `https://evil.invalid/`、`file:///C:/x.html` 的导航被 `preventDefault`；`window.open` 被 deny；`navigateOnDragDrop` 为 false。`workspace` 现有 `setWindowOpenHandler` 仅对 engine，测试应区分。
- 顺带：P2-04 CSP、`docs` 数据流向说明。

**现有守卫**：无。`host-contract.js:75` 仅断言 `engine:load` 存在；不覆盖 workspace 导航/弹窗。

### P1-02 更新安装信任渲染端提供的 URL + SHA-256（未绑定官方 feed）

**位置**
- `electron/main.js:2248-2262` — `downloadAndInstallUpdate` 从 `payload` 取 `version`、`url`、`digest`；`allowedHosts = {github.com, objects.githubusercontent.com, release-assets.githubusercontent.com}`（`2255`），**只校验主机名**；`expected` 必须为 64 位十六进制，但该值也是渲染端给的。
- `electron/main.js:2281-2303` — 下载源 = `[url, ...updateMirrorUrls(url)]`；hash 与 `expected` 一致即 `renameSync` → `spawn(finalTarget, ['/S'(,'/tomoshi')], {detached:true})`。
- `electron/preload.js:118-119` 暴露 `checkUpdate`/`downloadUpdate`；合法调用在 `electron/workspace/update-center.js:74-79`，值来自 `host.checkUpdate()` 的返回值；但 main 端不验证「这个值来自它自己刚检查的 release」。
- 并行改动（`main.js:2139-2158,2326`）要求 `Serapi-Setup-*.exe` 文件名里的版本等于 release tag（避免旧资产错配）、非 Windows 不再下载安装包（`main.js:2260-2262`）；这是正确收窄，但**不改变**「URL 主机只要 github.com、digest 由调用方给」的信任模型。
- 策略文档：`docs/release/UPDATE_POLICY.md:122-129` 声称「只允许 GitHub release 资产域名（原始 URL 校验）」「不接受 release body 中任意 URL 直接执行」「不在没有用户操作时静默安装」。

**触发 / 攻击面**
- 需要 workspace 渲染端被控制：即 P1-01（远端页面）或 XSS；正常 UI 只会传官方 release 的值。
- 任一被控页面执行：
  `serapiHost.downloadUpdate({version:'1.0.0', url:'https://github.com/<attacker>/<repo>/releases/download/v1.0.0/Serapi-Setup-1.0.0.exe', digest:'sha256:<该文件 sha256>'})`
  → 初始 URL 主机为 `github.com` → 通过校验 → 下载后 hash 与渲染端自给的 digest 相同 → **以当前用户权限运行安装程序 `/S`**。
- 攻击者只需一个 GitHub 仓库的 release 资产（可用自己的哈希），无需入侵官方 repo；也可用 `objects.githubusercontent.com`/`release-assets.githubusercontent.com` 直链。

**影响**
- 任意代码执行（用户级安装程序）；不涉及数据离机，但可进一步读取本地一切、读取 memoQ profile、外发正文。是 P1-01 的最强变现路径。

**证据**
- 现有 `electron/tests/host-contract.js:398-402,443-483`：`updatePayload` 的 URL 是 `https://github.com/example/serapi/releases/download/v1.2.0/Serapi-Setup-1.2.0.exe`（**不是** `Mameko230/serapi`），digest 由测试自行计算；断言结果是 `{ok:true, installing:true}` 并 spawn。即现有测试本身就证明「任意 github.com 路径 + 调用方给的 digest」会被接受；`:538-549` 还证明 hash 不匹配时换镜像、镜像字节只要匹配**调用方 digest** 即可安装。
- `host-contract.js:552-569` 只覆盖 `evil.invalid` / `http://` / 空/非法 digest 被拒；没有「URL 必须属于官方 repo 的 release / digest 必须等于 feed」的断言。
- `docs/release/UPDATE_POLICY.md:124-129` 与上述实际校验边界不一致（它写的是「原始 URL 校验」；实际只校验 host）。

**最小修复建议（owner: host/update）**
- main 侧保存「最近一次由 main 自己解析出的安装包描述」：`checkForUpdates` 产出 `installer` 时记录 `{version, url, digest}`（或按 version 缓存 `expectedInstallers`），`host:download-update` 只接受 `{version, tomoshi}` 或校验 `payload.url === expected.url && payload.digest === expected.digest`，不接受渲染端自由指定。
- 若保留参数化接口：限定 `https://github.com/Mameko230/serapi/releases/download/v${version}/Serapi-Setup-${version}.exe`（repo、tag、文件名三者与 version 绑定），并要求 digest 命中该 version 的 feed/API 返回值；对 `objects/release-assets` 仅在官方 URL 的 302 链内允许，不接受渲染端直接给。
- 增加负向测试：`github.com/attacker/repo/...` + 自洽 digest ⇒ `invalid-update`；`url` 属官方但 digest 与 feed 不一致 ⇒ 拒绝；`version` 与 feed 不一致 ⇒ 拒绝。
- 更新 `UPDATE_POLICY.md` 与 README 的表述（当前写「原始 URL 校验」易被误读为 repo 绑定）。

**现有守卫**：有「hash 对调用方 digest」「host 白名单」「缺 digest 不装」「Setup 文件名=tag 版本」；**无**「绑定官方 release/feed」守卫。

### P1-03 Engine 视图任意 http(s) 注入 bridge；`engine:bridge` 事件通道无 sender/origin/请求相关性校验

**位置**
- `electron/main.js:1069-1072` — `shouldInject(url)` 仅判断 `ENGINE_FIXTURE_MODE && file:` 或 `/^https?:\/\//`，**没有 memoQ origin 白名单**。
- `electron/main.js:1098-1153` — 任何 http(s) 页面 `dom-ready` 后注入完整 bundle（含 `window.__SERAPI_BOOTSTRAP = {injectId, buildId}`，`1132`）；`injectId` 形如 `inj-N`，页面可读。
- `electron/engine-preload.js:5-9` — 任何加载进该 WebContents 的页面都得到 `window.serapiEngine.push`；`qwebchannel-shim.js:13-18` 将 `qt.push` 接到它。
- `electron/main.js:1745-1769` — `ipcMain.on('engine:bridge')`：`JSON.parse` 后只对 `bridge-ready` 校验 `injectId/buildId`（`1753-1762`，而这两个值就在页面的 `window.__SERAPI_BOOTSTRAP` 里）；其余事件原样 `workspace.webContents.send('engine:event', parsed)`（`1764-1766`），**不检查 `event.sender === engine.webContents`、不检查当前 URL、不限制事件类型**。
- `electron/main.js:784-819` — Engine 的 `setWindowOpenHandler` 对跨站 http(s) 一律 `allow`（SSO/OAuth 弹窗，`809-814` 的 webPreferences 只写了 partition/contextIsolation/nodeIntegration/sandbox，**没有显式去掉 preload**）；`820-834` 的 `did-create-window` 只做菜单/再弹窗 deny/回 memoQ 自动关闭。
- `electron/workspace/engine-events.js:122-190` — workspace 对 `row-action-result` 的信任：只要 `rowNo` 命中且（若提供）`rowId` 匹配、（若提供）`requestId` 匹配，就 `seg.status = mapped`、`clearDraft(seg)`（`153,163`）、`statusAuthority.begin(...)`（`162`）；**未要求「本地确实有 pending 的 confirm/save 事务」**；`d.action === 'confirm'` 且没有 `seg._confirmRequestId` 时不会被拦。另 `30-40` 的 `bridge-status`、`43-45` 的 `row-content-updated`、`69-105` 的 bridge-ready/rows-updated/row-changed、`107-118` concordance 等均接受页面事件。
- 并行新增 `engine-events.js:13-28` 的 `acceptBridgeGeneration`：能拒绝带更小 `injectId` 数字后缀的迟到事件；但 `if (!text) return true`（无 injectId 直接放行），任意更大数字也能通过 → **不能防伪造来源**。
- `bridge/bridge.js:17-24,611,627-629` — bridge 事件默认带 `d.url = location.pathname`；`bridge-ready`/`bridge-status` 虽显式 `url:null`，但 `row-changed`、`rows-updated`、`row-action-result` 等仍带真实 pathname。

**触发 / 攻击面**
1. **Engine 视图被导航到第三方页面**：memoQ 文档/界面里的普通链接（无 `target=_blank`）、登录 SSO 跳转（同窗口重定向）、或用户输入的服务器地址本身是恶意站点；`dom-ready` 即注入 bridge，页面同时拥有 `window.serapiEngine.push` 与 `window.__SERAPI_BOOTSTRAP`。
2. **跨站弹窗**：`setWindowOpenHandler` 允许任意跨站 http(s) 弹窗并共享 `persist:serapi`；若 Electron 45 按「security-related webPreferences 从 parent 继承」把 `preload` 也带入，则 SSO/OAuth 弹窗（或其中的第三方脚本）直接有 `serapiEngine.push` — 合成 Electron 探针本机未能启动，**需运行时验证**；无论是否继承，`engine:bridge` 无 sender 校验都应修。
3. 用户/页面本身无需知道 memoQ 数据：伪造事件只需要行号，可枚举 1..N。

**影响**
- **P0 相邻（本地状态/草稿）**：第三方页面可发送
  `{type:'row-action-result', data:{action:'confirm', ok:true, rowNo:N, mappedStatus:'confirmed'}}`
  → workspace 把第 N 段标成「已确认」、`clearDraft(seg)`（**未保存草稿被清掉**，P0-09 相邻）、`statusAuthority.begin(...,'row-action-ack')`；即便随后只读刷新会回落，草稿已丢。也可发 `ok:false` 触发「确认未生效」并清 pin；可发 `rows-updated`/`row-content-updated`/`preview-context`/`term-*` 注入伪造数据；`row-view-stale`（`main.js:1749-1752`）强制 reload Engine。
- 可伪造 `bridge-status {state:'ready', adapterSchema:1}` 或 `bridge-ready`（`injectId/buildId` 从 `__SERAPI_BOOTSTRAP` 读取）使 main/workspace 标记 bridge ready，可能重新打开写入口的 UI 门（真正的 `engine:api` 写调用仍要求页面存在 `window.__md.api`；恶意页可自行定义同名 `api` 函数并返回 `{ok:true}`，但那是本地伪造响应，不写服务器）。
- **未证明可把 memoQ 正文带到第三方 origin**：`bridge/*` 的 `fetch` 均基于 `location.origin`（同源），第三方页上的 bridge 只会请求第三方自己的 origin；它读不到 memoQ 域的响应（同源策略/CSRF）。但 `engine:bridge` 事件通道可被滥用，且第三方页面可调用 `window.__md.api` 的本地实现做任意同源请求。
- 注意：第三方页面上的 bridge 还暴露 `window.__md.api`（含写方法名）给该页面；虽然它不能直接跨域读 memoQ，但会扩大可被第三方脚本调用的攻击面。

**证据**
- 上述代码行静态可证；`shouldInject` 无 origin 判断（正则/通读）。
- `host-contract.js` 只断言 `bridge-ready` 需要 `injectId/buildId`，没有 `event.sender` / URL / 事件类型 / 恶意 ack 的行为测试；`engine-events.js` 新加的 generation 守卫也不覆盖无 injectId/伪造来源。
- 弹窗 preload 继承：Electron 45 `electron.d.ts` 对 `window.open` 的说明是「options merged ... security-related webPreferences inherited from the parent, and options given by setWindowOpenHandler」；`preload` 属安全相关项，故「大概率继承」，但**需运行时验证**（本机合成探针未完成启动）。

**最小修复建议（owner: bridge + host；事件相关性交 write-path）**
- `shouldInject(url)` 改为只对「受信 memoQ 源」注入：从 `ENGINE_URL`、`config.memoq_url`、或 `lastEngineDocumentUrl` 的 origin 派生白名单（至少要求 host 与配置服务器一致，或 path 前缀 `/memoqweb/` 且 origin 匹配）；对 SSO/第三方域名（含弹窗）绝不注入。对登录前页面，若需注入，限定 memoQ 自身登录路由。
- `ipcMain.on('engine:bridge')`：校验 `event.sender === engine.webContents`（多 tab 时校验 `activeTab.view.webContents` 或维护已登记 webContents 集合），并校验 `event.sender.getURL()` 当前 origin 受信；否则丢弃并（debug 下）计数。限制可转发事件类型白名单；`bridge-ready` 改为 main 主动 `executeJavaScript` 校验 `__serapiBridgeReady`（真实走 `injectBridge` 的握手），不要仅凭页面 push。
- workspace `row-action-result`：只接受与本地 pending 事务匹配的 ack（`requestId` 必须存在并等于本地 `_confirmRequestId`，或 `save` 有本地 pending 请求与 rowId），无 pending 的 ack 仅忽略；`ok:true` 的 confirm 不得清草稿除非随后的只读校验确认；`bridge-status` 的 ready 门不应由页面事件单独打开。
- 弹窗：显式确保子窗口不继承 `engine-preload`（如 `preload: undefined` 无效时，改用 `webPreferences: { preload: '' }` 并测试；或改为不给子窗口 `persist:serapi` 之外的桥）。同时考虑在 `did-create-window` 对子窗口也加 `will-navigate`/权限收窄。
- 加测试：伪造 `engine:bridge`（非 engine sender / 非受信 URL / 非法 type）必须被拒绝；第三方 origin 不注入；无 pending 的 `row-action-result` 不改变状态/不清草稿。

**现有守卫**：无 origin/event 校验守卫。`host-contract.js:72-74,84-86` 只断言存在 `engine:bridge`/`injectBridge`；`tests/test_engine_events.js` 等测正常事件流，不覆盖伪造来源；新增 `acceptBridgeGeneration` 仅防旧代次。

### P1-04 `sidecar:call` 任意方法：遗留 `cookie.load` 任意 JSON 读 + `cookie.save` 任意 `cookies.json` 写 + DPAPI 快照读

**位置**
- `electron/preload.js:98-100` — `sidecar: { call: (method, params) => ipcRenderer.invoke('sidecar:call', String(method), params || {}) }`，方法名无约束。
- `electron/main.js:1896-1907` — `ipcMain.handle('sidecar:call', ...)` 只检查 `sidecar` 存在，直接把 `name` 传给 Python sidecar，**没有 allowlist**。
- `electron/sidecar.py:848-877` — `_cookie_save`：仅要求 `Path(...).name == "cookies.json"`，内容可为任意 list，会 `mkdir -p` 并原子写入任意路径下的 `cookies.json`；`_cookie_load`：**任意路径** `read_text` → `json.loads`，若为 list 就原样返回（无大小上限）。
- `electron/sidecar.py:921-951` — `_cookie_save_secure` / `_cookie_load_secure`：用 DPAPI 写/读 `HKCU\Software\Serapi\CookieSnapshot`；旧实现遗留（当前启动会 `removeCookieSnapshots()` 清该值，但方法仍可被调用）。
- `electron/sidecar.py:955-976` — `METHODS` 注册了 `cookie.save`、`cookie.save_secure`、`cookie.load_secure`、`cookie.load`、`workspace.snapshot` 等，全部可经 `sidecar:call` 到达。
- 当前业务实际调用的 sidecar 方法（grep `electron/workspace`）：`config.get/update/remember_server/forget_server`、`workspace.normalize`、`workspace.normalize_hits`、`workspace.normalize_segment`、`dictionary.query`、`dictionary.personal.export/replace`、`qa.config`、`write.decide` 等。**没有任何业务代码调用 `cookie.*` 或 `workspace.snapshot`**。

**触发 / 攻击面**
- 任何能在 workspace 页面执行 JS 的主体（P1-01 的远端页面、XSS、未来的任何渲染端注入）调用：
  - `serapiHost.sidecar.call('cookie.load', {path:'C:/Users/Administrator/.../some.json'})` → 读取任意可读、内容为 JSON 数组（或可被 `json.loads` 解析为 list）的文件，返回给页面；无大小限制（大文件会经 stdio+IPC 传输，可能卡死/占内存）。
  - `serapiHost.sidecar.call('cookie.save', {path:'C:/.../cookies.json', cookies:[...]})` → 在任意可写目录创建/覆盖名为 `cookies.json` 的文件（可创建父目录）。
  - `cookie.load_secure` → 若 HKCU `Software\Serapi\CookieSnapshot` 存在（旧版遗留/启动清理失败时），DPAPI 解出 cookie 列表返回；`cookie.save_secure` 可写入该键。
- 无需任何用户手势之外的交互；正常 UI 没有入口。

**影响**
- 本地任意「JSON 数组文件」读取（可能包含其它应用导出的 cookie/会话备份、消息记录等）、任意 `cookies.json` 写入（可破坏其它工具数据）；旧 DPAPI cookie 快照可读。均属于本机读取/写入；若同时有 P1-01 远端页面则随内容外发。
- `cookies.json` 文件名限制降低了写危害，但 `mkdir -p` + 可覆盖同名文件仍属越权写入面。

**证据**
- 静态行号 + 合成探针确认 `METHODS` 存在这些方法（`cookie.load=true, cookie.save=true, cookie.load_secure=true, cookie.save_secure=true, workspace.snapshot=true`），业务调用无 `cookie.*`（grep）。
- `sidecar-contract.js` / `workspace-contract.js` / `host-contract.js` 无 sidecar 方法白名单断言（grep `cookie.load|cookie.save` 无命中）。

**最小修复建议（owner: host + sidecar）**
- `main.js` 的 `sidecar:call` 增加 allowlist（只放 workspace grep 到的方法；可按调用域拆分，如仅允许只读方法集合给渲染端）；`sidecar.py` 把 `cookie.*`、`workspace.snapshot` 从 `METHODS` 移除或移到仅 main 可在启动时直接调用的独立入口（当前 main 已不调用）。
- 如仍需兼容旧版本：`_cookie_load`/`_cookie_save` 限制 `path` 必须在 `sessionDataDir` 内（`Path.resolve()` + `is_relative_to`）、大小上限（如 2MB）、拒绝符号链接越界。
- 加测试：`sidecar:call` 对 `cookie.load`/`cookie.save`/`workspace.snapshot` 返回 `method-not-allowed`；正常业务方法仍可用；`_cookie_load` 越界路径拒绝。

**现有守卫**：无方法白名单守卫；`sidecar-contract.js` 只做静态接线与正常方法行为。

## 3. P2 详细问题

### P2-01 会话 Cookie 提升范围是全 profile，不限于 memoQ

- **位置**：`electron/session-cookies.js:43-54`（`sessionCookiesToPromote` 遍历全部 `profile.cookies.get({})` 返回，仅按 `name/value/expiry/domain` 过滤，不按 host 过滤）；`electron/main.js:1598-1634`（`scheduleSessionCookiePromotion(profile)`，`profile.cookies.on('changed')` 触发，`main.js:2618`；`did-finish-load` 也触发，`main.js:756`）；`main.js:2613` 的 `persist:serapi` 由 workspace 与 engine/SSO 弹窗共享。
- **触发**：登录走跨站 SSO/OAuth 弹窗，或 Engine 视图访问了任意第三方页面并种下 session cookie；`cookies.on('changed')` 或 `did-finish-load` 触发提升 → 这些第三方无过期 Cookie 被改写成 `now + 30 天` 的持久 Cookie（`persistentPayload`）。
- **证据（合成探针）**：`sessionCookiesToPromote` 对 `[.memoq.example.com/CSRF-TOKEN, login.microsoftonline.com/SSO_SESSION, .example.org/other]` 返回全部 3 个（输出：`.memoq.example.com:CSRF-TOKEN, login.microsoftonline.com:SSO_SESSION, .example.org:other`）。`session-cookies-contract.js:32-45` 只测试 memoQ 域，没测非 memoQ 域被过滤。
- **影响**：第三方 SSO 会话在共享电脑/失窃笔记本上从「关浏览器即失效」延长为 30 天；与「Keep the memoQ login」的注释目标不符；仅本地（profile 内），不直接外发。
- **最小修复**：只提升 memoQ 目标 origin 的 Cookie（用当前 `memoq_url`/`ENGINE_URL`/`lastEngineDocumentUrl` 的 host 派生可接受域，含精确 host 与 `.host` 后缀）；或提供显式 allowlist（`memoqworld.com`、用户配置服务器域）。`sessionCookiesToPromote(cookies, allowedHosts)` 加参数并测试第三方域被跳过。Owner：host。
- **现有守卫**：`session-cookies-contract.js:32-45` 只测 memoQ 示例，不覆盖范围过滤；无失败保护。

### P2-02 `redactRequestUrl`/`redactResponseBody` 只遮蔽 GUID/长 hex；非 GUID 名称路径与自由文本仍原样

- **位置**：`electron/main.js:959-969`（GUID `8-4-4-4-12` → `<guid>`；`/^[0-9a-f]{16,}$/i` → `<id>`；其余 path segment 原样）；`electron/main.js:971-987`（body 同样仅 URL/`?query`/GUID/hex 脱敏）；`electron/tests/host-contract.js:168-171`（静态 token 断言）与 `:2070-2147`（新增 `testEngineBodyLogRedaction` 行为测试，覆盖 URL/GUID/hex/query/base64 与 `bad request` 等自由文本保留）；`electron/README.md:76-81` 称「host-contract asserts the redaction」。
- **证据（合成探针，直接 eval 真实 `redactRequestUrl`）**：
  - `/projects/11111111-2222-3333-4444-555555555555/docs/aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee/rows?x=1` → `https://<host>/memoqweb/editor/projects/<guid>/docs/<guid>/rows?<query>`（OK）。
  - `/projects/1234567890abcdef1234567890abcdef/docs/abcdef1234/rows` → `.../projects/<id>/docs/abcdef1234/rows`（短 id 未遮蔽）。
  - `/projects/my-secret-project/docs/secret-doc-name/rows` → 原样保留 `my-secret-project`/`secret-doc-name`。
- **说明/需验证**：`docs/design/TASK_LIST_API.md:96` 写文档 URL 为 `/projects/<projectGuid>/docs/<documentGuid>`，若真实服务器始终用标准 GUID，则当前脱敏有效；若未来/部分部署用名称、短 id 或带前缀 id，则 `SERAPI_NET_LOG` 会写项目/文档名。标「需真实路由验证」。
- **影响**：启用 net log 时可能把项目/文档标识写入日志；本地文件 + 可能按文档外贴。仅 P2（需条件）。
- **最小修复**：把 `/memoqweb/editor/projects/<任意段>/docs/<任意段>` 的 project/doc 两段一律替换为 `<project>`/`<doc>`（结构脱敏而非只认 GUID）；其它可能含名称的路径段用 allowlist 或 hash；把 `redactRequestUrl`/`redactResponseBody` 作为可 require 的纯函数放进独立模块，并在 `host-contract` 增加非 GUID 段/项目名的行为断言。Owner：host + docs。
- **现有守卫**：已有 `testEngineBodyLogRedaction`（URL/GUID/hex/base64）；**不覆盖**非 GUID 名称路径/自由文本。

### P2-03 本地持久化：真实文档 URL/GUID、rowId、草稿正文写入 workspace localStorage；清理/迁移不覆盖 localStorage

- **位置/事实**：
  - `electron/workspace/home-view.js:45-46` `serapi:rememberLastDocument`、`serapi:lastDocumentUrl`；`:53-57` 默认 `true`；`:69-85` 原样存/读完整 URL；`:191-199` 在 `host.info().engineUrl` 为文档路由时写入；`:233-235,301-304` 用于「打开上次文档」。
  - `electron/workspace/segment-select.js:168-228`：`serapi:lastSegmentByDocument` 是 JSON map，**key 为完整文档 URL**，value 含 `{no,key(rowId)}`；`writeRememberedRows` 原样落盘。
  - `electron/workspace/tag-profile.js:293-305,307-322`：`serapi:tagProfile:<origin>|<projectGuid>` 存项目 Tag profile。
  - `electron/workspace/app.js:784-793` + `persistence-core.js:35-50`：草稿（含未保存译文正文）存 `serapi:draft:v3:<hash>:<rowKey>:<srcLen>` 到 localStorage（key 中 doc 已 hash，value 含正文 `tgt`/tokens）。
  - `electron/main.js:1578-1588`：`clearStaleLoginState` 只清 `cookies/cachestorage/serviceworkers` + cache + cookie snapshots，**不清 localStorage**。
- **触发**：正常使用即发生（默认开启）；`SERAPI_SESSION_DIR` 等 profile 目录内的 `Local Storage/leveldb` 落盘。
- **影响**：文档正文草稿、真实文档完整 URL（含主机名、projectGuid/documentGuid）、rowId 与项目 GUID 以明文形式驻留在本机 Chromium profile；同机其他进程/恶意软件/被攻陷的渲染端可读（远端 http 页面不能直接读 file:// 的 localStorage；但若同 webContents 被导航到 `file://` 页面可同源读取，或经 P1-04 读文件）。**不自动离机**；不在 P0-08「提交/日志/截图/fixture/公开回复」枚举中；属于需在数据流/隐私说明中披露的数据驻留。
- **最小修复**：数据流登记（README/数据流向）；把 `lastSegmentByDocument` 的 key 改为 `documentKeyHash`（复用 `persistence-core` 的 hash）；`lastDocumentUrl` 可只存 `origin + hash`，或明确「记住上次文档」开关与清理入口并同步清 tag profile/row memory；「清除登录态/迁移」文案不要暗示清除了最近文档；增加隐私说明。Owner：workspace/feature。
- **现有守卫**：无；`host-contract` 只测登录态清理保留 localStorage 的行为（设计如此），无「本地存了哪些敏感字段」守卫。

### P2-04 workspace 无 CSP（缺失 workspace 导航守卫已在 P1-01）

- **位置**：`electron/workspace/index.html:1-10` 无 `Content-Security-Policy` meta；`electron/main.js` 无 `session.webRequest.onHeadersReceived` 设置 CSP（正则计数 0；`webRequest` 只出现在 net log，`main.js:989-1031`）；`electron/preload.js:89-138` 暴露完整 host API。
- **现状**：本次对 88 处 `innerHTML`/`insertAdjacentHTML`/`template.innerHTML`/`DOMParser` 注入点做了扫描；动态文本经 `esc`（`app.js:670`，转义 `& < > "`；未转义 `'`，但未发现单引号属性插值）或 `textContent`；更新说明 `update-center.js:125-131,171-174` 用 `textContent`；剪贴板外部 HTML 只取纯文本（`target-selection.js:478-506` + `clipboard-core.js:178-236`）；`editor-insert.js:152` 的 `template.innerHTML` 只接收内部转义后的 tag/text HTML；未发现可直接利用的 XSS。**这是一个「当前干净」结论，不是永久保证。**
- **风险**：无 CSP 时任何未来逃逸（一个漏 `esc`）直接获得 `window.serapiHost` 全权限；且无 `script-src` 约束内联 handler/`eval`。`index.html` 的脚本全部是外部 `src`，无内联 `<script>`/`onclick`，加 CSP 成本低（样式多为内联 style 属性/JS 设置，可 `style-src 'self' 'unsafe-inline'`）。
- **最小修复**：给 workspace 加 CSP meta（`default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'` 按实际资源调整并跑 smoke）；或在 main 对 workspace file 响应注入 CSP。加 host-contract 断言 CSP 存在且无 `unsafe-eval`/`script-src *`。Owner：host + workspace。
- **现有守卫**：无 CSP 断言。

### P2-05 诊断/调试 env 的隐私与完整性面（默认关闭）

- **位置**：
  - `electron/main.js:203-207`：`SERAPI_REMOTE_DEBUG=<port>` → `remote-debugging-port` + `remote-allow-origins=*`（任意 origin 可连 CDP；本机/网页均可驱动）。
  - `electron/main.js:1143-1147`：`SERAPI_ENGINE_INVOKE=<api>` 在 bridge ready 后调用并 `console.log('[serapi] engine invoke', api, JSON.stringify(result).slice(0,300))` — 若该 API 返回行/命中数据，可含正文，写入终端日志。
  - `electron/main.js:1200-1211`：`SERAPI_CAPTURE` + `SERAPI_CAPTURE_WRITE=1` 的 `captureAndQuit` 会对当前译文追加 `X` 并调用 `saveCurrentSegment(false)`（真实写回），然后写 PNG 到 `SERAPI_CAPTURE`；`SERAPI_CAPTURE_ENGINE`/`SERAPI_CAPTURE_CONNECT_URL` 等也可自动操作真实页面。
  - `electron/main.js:705-708`：`SERAPI_DEBUG=1` 时把 workspace console message（300 字符）与未脱敏的 `source` 打印；`main.js:559,738,2614` 的 `SERAPI_NET_LOG` 对每个 engine webContents attach CDP。
- **说明**：全部本机 env 显式开启，默认关闭；代码对 `SERAPI_REMOTE_DEBUG` 没限制 `!app.isPackaged`，`remote-allow-origins=*` 偏宽；文档只说明「用于诊断」未标注风险。`SERAPI_CAPTURE_WRITE` 可对真实文档写回，必须在隔离 profile/合成文档上用（与既有 N23/N24 个人词典事故教训一致）。
- **最小修复**：`remote-allow-origins` 收窄到必要 origin（或去掉通配）；只在 `!app.isPackaged` 启用 remote debug；README 给这些 env 加「勿对真实文档/真实 profile 使用；会写回/截图/记录数据」的警告；`SERAPI_ENGINE_INVOKE` 只打印 safe shape 而非结果内容。Owner：host + docs。
- **现有守卫**：无；仅 `SERAPI_CAPTURE`/`SERAPI_NET_LOG` 静态存在断言。

### P2-06 bridge 事件默认附 `location.pathname`（真实项目/文档 GUID）进入 workspace

- **位置**：`bridge/bridge.js:17-24`（`__md.push`：`if (!hasOwnProperty(d,'url')) d.url = location.pathname`）；`:611`（`row-changed` 未带 url → 自动附）；`:627-629`（`bridge-ready`/`bridge-status` 显式 `url:null`）；`electron/main.js:1764-1766` 把整个 `parsed`（含 `data.url`）转发到 workspace；`bridge/bridge.js:636-644` 只在 `memoqworld.com` 域保活请求，没问题。
- **影响**：真实项目/文档路径（含 GUID）随几乎所有 bridge 事件进入 workspace renderer 内存与 `engine:event` IPC；目前未见 workspace 把它写日志/落盘（grep `data.url` 无消费）；但违反 ADR-0023「ready 不带真实 URL、GUID」的脱敏方向，扩大渲染端可见的标识面；若未来 debug 日志打印事件/诊断复制会泄露。**不在本机外发**。
- **最小修复**：在 `__md.push` 默认不附 `url`（或仅附脱敏 route kind），改为 `d.url = null`；在 main 转发前也剥离 `data.url`；加 host/contract 断言所有转发事件的 data 不含真实 pathname。Owner：bridge。
- **现有守卫**：ADR-0023 的握手守卫只覆盖 `bridge-ready`/`bridge-status` 的 url 为 null；未覆盖其他事件。

### P2-07 词典文件读取无大小/解压上限（本地 DoS）

- **位置**：`serapi_shared/assets.py:154-206` — `StarDict._load` 全量 `self.idx.read_bytes()`、`self.dict.read_bytes()`，`.dz` 用 `gzip.decompress(...)`（解压后大小不受控）；`.idx` 循环按文件大小无条目上限；`ThesaurusDictionary` 全量 `json.loads`；`PersonalLibrary` 全量 JSON；无文件/条目大小检查。`assets.py:307-349` — `_load_paths` 的 `path` 来自本机 `~/.serapi/assets/config.json`，可以是任意绝对路径；`_dict(path)` 对未知路径直接读取（本机配置可控才可触发）。`electron/sidecar.py:655-684` — `_dictionary_info` 对每个非 personal 词典调用 `service._dict(path)`（会实际加载），`dictionary.query`（`624-652`）也会逐个加载；`word` 只做 lookup key（不拼路径），查询结果有 `[:1200]`/`[:5]` 上限。
- **触发**：用户从网络安装/放入超大、gzip 炸弹或畸形 StarDict/JSON 词典到 `~/.serapi/dictionaries` 或在 `assets/config.json` 配置大文件路径；打开词典/查询 → sidecar 全量读入+解压 → 内存/CPU 峰值、IPC 响应缓慢或 OOM。
- **影响**：本地 DoS/卡死（sidecar 崩溃后词典/规范化不可用；`workspace.normalize` 等也依赖 sidecar）。无路径穿越（查询词非路径）；无外发。
- **最小修复**：限制 `.ifo/.idx/.dict/.dz` 与 JSON 文件大小（如 idx ≤ 32MB、dict 解压后 ≤ 64MB、压缩比上限）；用 `gzip.GzipFile` 流式读取并计上限；限制 idx 条目数；`config.json` 的 `path` 规范化/白名单根目录（仅允许用户数据/安装目录下）；`dictionary.info` 懒加载/超时。加畸形/压缩炸弹合成测试。Owner：sidecar。
- **现有守卫**：`tests/test_assets.py` 只测正常词典往返；无大小/畸形上限测试。

### P2-08 `perf:log` 未实现自身宣称的字段约束

- **位置**：`electron/main.js:1909-1920` — `perf:log` 只要 `SERAPI_PERF=1` 且 `JSON.stringify(payload).length <= 64KB` 就 `perfWrite({type:'workspace-perf', ...data})`，无字段 schema/敏感值过滤；`perfWrite`（`main.js:61-71`）原样 `JSON.stringify` 落盘到 `PERF_LOG_PATH`（默认 `os.tmpdir()/serapi-perf.log`）。合法调用 `electron/workspace/app.js:672-715` 只聚合 duration/count/meta 数值；注释「never logs selection text or document content」靠调用方守。
- **触发**：`SERAPI_PERF=1` + 渲染端被控/未来调用方把文本放进 payload（如 `buckets` 的 key/`meta` 字符串，或直接调用 `perfLog({text:'...'})`）→ 文本写入 perf 日志。默认关闭；合法产品路径无文本。
- **影响**：本地日志、可能被分享分析；属于 P0-08 日志边界的潜在缺口（但需渲染端被控/未来回归）。
- **最小修复**：main 侧对 payload 做结构白名单（只允许 number/boolean/固定 key），或对字符串字段长度/字符集限制；文档写明 perf 日志可被分享前检查；增加负向测试（含文本的 payload 被拒或清洗）。Owner：host。
- **现有守卫**：无。

### P2-09 `host:capture` 死代码：任意路径写 PNG（当前不可达）

- **位置**：`electron/main.js:2561-2566` — `ipcMain.handle('host:capture', async (_event, target) => { if (!target) return false; const image = await win.capturePage(); fs.writeFileSync(target, image.toPNG()); ... })`。`preload.js` 未暴露它（grep `capture` 不在 `serapiHost`；仅 `SERAPI_CAPTURE` env 走 `captureAndQuit` 自己的 path）；`preload.js` 无泛化 `invoke`，因此当前从渲染端不可调用。
- **风险**：无路径校验的跨进程写文件；一旦未来 preload 暴露/被复用为通用截图 API，即成为任意文件覆盖写（PNG 内容）。非可利用漏洞。
- **最小修复**：删除未使用的 handler；若保留，限制 target 在应用临时目录并校验扩展名/路径；增加 host-contract 断言 preload 不暴露 capture。Owner：host。
- **现有守卫**：无（也没有「未暴露」的断言）。

### P2-10 `certificate-error` 日志含真实 origin（主机名）

- **位置**：`electron/main.js:449-468`：`app.on('certificate-error', ...)` 在放行/拒绝时 `console.warn('[serapi] net: certificate-error', JSON.stringify({origin, error, trusted, issuer, subject}))`，`origin` 由 `netTrust.normalizeOrigin(url)` 得到（`https://memoq.customer.example[:port]`）。注释与 `net-trust.js` 头注释明确「every decision names the origin」——这是有意的诊断设计。
- **影响**：真实客户服务器主机名进入 console/终端/调试抓取；不含路径/GUID/正文。与「日志不得含真实 URL」的最严格读法存在张力；是否接受需 maintainer 决策。非持久文件（除终端录制/日志重定向）。
- **最小修复**：若要严格脱敏，改打 `origin: <host:hash8>` 或仅 `trusted/error/issuer`；保留诊断可用性（可比较 hash 判断同一主机）。若保留现设计，在隐私说明/日志政策中标注「证书错误会记 origin host」。Owner：host。
- **现有守卫**：`net-trust-contract.js` 覆盖 origin 精确匹配；不覆盖日志脱敏。

### P2-11 `SERAPI_NET_LOG` 的 `#BODY` 仍有自由文本（原 P1-05，部分修复后的残留）

- **现状（并行改动后）**：`electron/main.js:971-987` 的 `redactResponseBody` 先遮蔽 `http(s)` URL（host→`<host>`）、任意 `?query`、GUID、≥16 位 hex，再截 400 字符；`:1033-1066` 的 `attachEngineBodyLog` 会在写 `#BODY` 前调用它（`:1057-1059`，并解码 base64 正文）。`electron/tests/host-contract.js:2070-2147` 的 `testEngineBodyLogRedaction` 用合成 body 断言 host/GUID/hex/query 被遮蔽、base64 被解码、`bad request` 文本保留。
- **残留问题**：响应体中的**普通文本**（账号/用户名、项目名、文档名、校验错误里的正文片段、HTML 错误页正文）不经任何脱敏，仍然原样写入本地日志（最多 400 字符）。代码注释只承诺 URL/GUID 级；但 `CONTRIBUTING.md:66` 仍写「记录请求状态与 400 响应体，主机名打码、query/GUID 脱敏，**可直接贴 issue**」，`docs/AGENT_CHECKLIST.md:127` 也引导用户查看 `#BODY` 排障。普通文本是否真的会出现在真实 memoQ 的 4xx/5xx body 中 **需真机验证**；但「日志可安全公开粘贴」的表述目前没有保证。
- **影响**：启用 `SERAPI_NET_LOG` 并按文档贴日志时，可能把账号/项目/正文片段带离本机；本地日志本身也只是被用户截胡。
- **最小修复**：默认不写 body，或改为只写安全字段白名单（`errorCode`/`status`/`code`/`title` 等匹配 `^[A-Za-z0-9_.:-]{1,80}$` 的值；HTML 只取 `<title>` 的 ASCII 安全串）；如需完整 body，另设 `SERAPI_NET_LOG_BODY=1` 并明确警告「可能含正文/账号，勿公开粘贴」。把 CONTRIBUTING/AGENT_CHECKLIST 的「可直接贴 issue」改为「仍需人工检查/脱敏」；补「body 含账号/正文标记 ⇒ 日志不出现」的行为测试（现有测试故意保留 `bad request` 自由文本，需新增更严格模式或默认关闭 body）。
- **现有守卫**：`testEngineBodyLogRedaction`（URL/GUID/hex/query/base64）已覆盖；**无**自由文本/账号/正文脱敏守卫；文档仍过度承诺。Owner：host + docs。

## 4. 已核对、未判为问题的面（避免重复报告）

- **XSS/转义**：见 P2-04。已核对 `esc` 实现（`app.js:670`：`& < > "`；未转义 `'` 但无单引号属性插值，grep `='[^']*\$\{` 无命中）；`hits-view.js`（`rowHtml` 中 `key` 是 FNV hash）、`hits-detail.js`（rate 由 sidecar 规范为 `%d%%`/`术语`；`tbDetail`/history 等均 `esc`）、`segment-list.js`（`rate` 来自 sidecar int；`qa` 数字；`statusLabel` 固定表；`sourceInlineHtml`/`renderTagPill` 转义）、`dictionary-view.js`（释义/词条全部 `esc`）、`concordance-view.js`/`similar-view.js`/`qa-view.js`/`draft-restore.js`/`filter-view.js`/`task-picker.js`/`home-view.js`/`assets-panel.js` 均转义；`renderTagPill` 的 `--tag-accent` 来自本机 tag rule（`esc` 阻止属性逃逸，仅本地样式值）；`editor-render.js` 的 `codeRows` 经 `renderRuns`→`esc`。未发现可直接利用的 XSS；**注意**这不是永久保证，且无 CSP。
- **剪贴板**：外部 HTML 只提取纯文本（`clipboard-core.js:178-236`），只有本应用自产的 `application/x-serapi-fragment`/`data-serapi-fragment` 元数据才会还原 Tag token，并经 `preparePasteTokens` 绑定当前原文（`target-selection.js:478-506`）；`editor-insert.js:152` 的 `template.innerHTML` 只接收内部转义后的片段。
- **`engine:api` allowlist**：`main.js:1818-1820` 用 `ENGINE_API_ALLOWED` 严格校验；`engine-api-allowlist.json` 由 `main.js:35` 加载；`engine:load`（`1772-1787`）校验 http/https + 无 userinfo；`engine:lint`（`1789-1816`）payload ≤1.5MB。`sidecar:call` 是缺口（P1-04）。allowlist 含写方法本身是功能所需；风险来自 P1-01 的渲染端被控。
- **更新元数据解析**：`fetchReleaseFeed`（`main.js:1986-2033`）/`fetchReleaseApi`（`2048-2071`）只访问固定 GitHub URL；Atom body→text 后正则解析 checksum；`updateInstaller`（`2139-2158`）要求 `Serapi-Setup-<ver>.exe` 且 digest 为 `sha256:[0-9a-f]{64}`、Setup 版本=tag 版本；下载后 hash 校验，失败删除并换源（`main.js:2292-2308`）；无 digest 不装、回退 Release 页（`update-center.js:160-166`）。镜像 `ghproxy.net`/`gh-proxy.com` 仅安装包下载（`UPDATE_POLICY.md:78-90`、`DEV_PITFALLS_AND_TASTE.md:92`），仅在直连失败/校验失败时用到，属公开 release URL/IP 外发，无正文；`SERAPI_UPDATE_MIRRORS` 可覆盖。**问题只在 P1-02 的渲染端参数信任**。
- **更新说明渲染**：`update-center.js:172-174` 用 `textContent`；`releaseSummary` 去 Markdown 后截 1800；`host:open-external`（`main.js:2555-2559`）仅 http/https。
- **`net-trust`**：精确 origin 匹配、不覆盖子域/端口/协议（`net-trust.js:13-38`）；`certificate-error` 仅对 engine session 生效（`main.js:449-458`）；`trusted_origins` 仅本机 app.json 配置（渲染端没有写 `trusted_origins` 的 IPC）；`net-trust-contract` PASS。
- **Cookie 值**：`session-cookies.js` 只复制 value/寿命，不改 value、保持 hostOnly、跳过删除标记（`session-cookies.js:43-75`）；日志只打数量（`main.js:948,1621`），不打 value；`onBeforeSendHeaders` 只记录 header 名（`main.js:1012-1024`）。范围问题见 P2-01。
- **`tabstrip`**：title 转义 `&<>` 且属性转义 `"`（`tabstrip.js:10-16`）；`tabPayload` 含完整 `url`，只经 IPC 传入 tabstrip（不渲染、不落盘）；`preload` 只暴露 tab 操作。
- **`engine` 保活**：`bridge/bridge.js:636-644` 仅当 `location.host` 匹配 `memoqworld.com` 时才每 5 分钟同源 `GET /memoqweb/`；不向第三方发数据。
- **token/CSRF**：`task_list_api.js` 只取 `X-CSRF-TOKEN` 用于同源 header；返回值 sanitize 为项目/文档名/语言/进度等（`task_list_api.js:11-41`）；`main.js:2525-2527` 只在 `readEngineProjectInfo` 中读当前 origin 的 CSRF 给当前 origin 的 `/info`；不写日志。
- **未发现**：遥测/分析 SDK、自动上传、workspace 直接 `fetch`/XHR/WebSocket/`sendBeacon`（grep 无）、额外隐藏网络目的地；外发面见 §5。
- **`write_policy.py`**：`decide` 纯函数覆盖只读/跟踪/锁定/缺 rowId；policy 只在渲染端调用，main 的 `invokeEngineApi('writeSegment')` 不复查（P1-01 被控后的绕过是真实风险）；正常路径测试 `test_write_policy.py` PASS。
- **`host:capture` 当前不可达**（P2-09）；`SERAPI_REMOTE_DEBUG` 等默认关闭（P2-05）。
- **`engine-events.js` 新代次守卫**：`acceptBridgeGeneration`（`:13-28`）只防旧 `injectId` 迟到；不改变 P1-03 的结论（无 injectId 的伪造事件直接通过）。

## 5. 外发目的地与本地持久化清单（数据流向）

### 5.1 网络目的地

| 目的地 | 触发 | 携带数据 | 备注 |
|---|---|---|---|
| `https://github.com/Mameko230/serapi/releases.atom` | 启动后约 2.5s 自动检查（`update-center.js:260-263`）及手动检查 | User-Agent（`Serapi-Electron/<version>`）、IP；无正文/GUID | 唯一的启动自动外联；无遥测 |
| `https://api.github.com/repos/Mameko230/serapi/releases?per_page=20` | Atom 无可用 digest 时回退 / ETag 304 重验 | UA、If-None-Match/If-Modified-Since；无正文 | 仅检查更新；缓存 `update-cache.json` |
| `https://github.com/.../releases/download/.../[objects/release-assets].githubusercontent.com` | 用户点「下载并安装」 | UA、IP；无正文 | digest 来自 feed（正常 UI）；P1-02 可被渲染端改写 |
| `https://ghproxy.net/`、`https://gh-proxy.com/`（或 `SERAPI_UPDATE_MIRRORS`） | 直连下载失败/校验失败时回退 | 公开 release URL、IP、UA | 第三方镜像；已文档化；不参与 API/内容 |
| 用户配置的 memoQ 服务器 origin（`memoq_url`/`ENGINE_URL`/任务选择） | 连接、登录、正常读写 | Cookie（session profile）、CSRF header、文档内容/行数据、项目信息 | 主功能；同源 fetch；CSRF 不进日志 |
| SSO/OAuth 第三方（由 memoQ 登录流触发、`setWindowOpenHandler` 允许的任意跨站 http(s)） | memoQ 登录/跳转 | 该第三方自身 origin 的 Cookie/表单；不直接接收 memoQ 正文 | 共享 `persist:serapi`；见 P2-01/P1-03；弹窗 preload 继承需验证 |
| `shell.openExternal` 的 Release 页面 | 用户点击「打开下载页」/下载失败回退 | 仅打开浏览器；URL 来自 GitHub release | 仅 http/https（`main.js:2555-2559`） |

**无**：第三方统计/遥测/错误上报/自动上传正文；workspace 无 fetch/XHR；bridge 的 fetch 全部同源 memoQ；未发现隐藏目的地。

### 5.2 本机写入

| 位置 | 内容 | 触发/默认 | 备注 |
|---|---|---|---|
| Chromium `persist:serapi`（`USER_DATA` + `sessionDataDir`） | Cookies（含 memoQ 登录 + 可能第三方 SSO）、localStorage、cache | 正常使用 | `session-cookies` 将无过期 Cookie 续期 30 天；`USER_DATA` 也可被 `SERAPI_DATA_DIR` 覆盖 |
| `app.json`（`USER_DATA_DIR/app.json`） | `memoq_url`、`server_history`、`server_names`、`trusted_origins`、UI 配置 | 连接服务器/设置 | 真实服务器 URL 本机配置；`config:remember` 不写日志 URL（只 hasUrl/hasName） |
| localStorage keys | `serapi:lastDocumentUrl`（完整 URL）、`serapi:lastSegmentByDocument`（完整 URL → rowId）、`serapi:tagProfile:<origin>|<projectGuid>`、草稿正文（hashed doc key）、asset history、QA ignores 等 | 正常使用；默认记住上次文档 | P2-03；「清除登录态」不动 |
| `drafts`（localStorage） | 未保存译文正文/tokens | 编辑即自动保存（280ms） | 崩溃恢复设计；本机明文 |
| `update-cache.json` | 最近 release 元数据（公开） | 更新检查 | 缓存仅用于网络失败回退 |
| `update` 下载 `.part/.exe` | 安装包 | 用户点更新 | 安装包校验后才执行 |
| `serapi-perf.log`（默认 `os.tmpdir()`） | 性能计数/指标（`SERAPI_PERF=1`） | 默认关 | P2-08（main 不限制字段） |
| `SERAPI_NET_LOG` 指定文件 | 请求状态/脱敏 URL/`#BODY`（URL/GUID/hex/query 已脱敏，自由文本仍在） | 默认关，env 开 | P2-11/P2-02；按文档会公开贴 |
| `SERAPI_CAPTURE` PNG | 窗口/Engine 截图 | env 开 | 可含正文；仅诊断 |
| `~/.serapi/assets/personal.json` + StarDict | 个人词典 | 用户添加/替换 | 本机；`dictionary.personal.replace` 可被渲染端整库替换（已有业务功能，XSS 后可破坏） |
| `background-image` / `background-meta.json` | 用户背景图 | 用户设置 | 8MB 限制，mime 白名单 |
| legacy `cookies.json` / HKCU CookieSnapshot | 旧版遗留 | 启动时删除 | 方法仍可经 sidecar 调用（P1-04） |

## 6. 现有守卫覆盖与缺口

| 主题 | 现有守卫 | 缺口 |
|---|---|---|
| P0-08 隐私（通用） | `tests/test_api_fixtures.py`（fixture 的 synthetic/URL/GUID 检查）、`tests/test_process_guards.py`（账本） | 只查提交/fixture；**不查运行期日志/诊断内容**；无本地持久化数据流守卫 |
| net log 脱敏 | `host-contract.js:168-171`（4 条字面断言）+ `:2070-2147` 新增 `testEngineBodyLogRedaction`（URL/GUID/hex/query/base64 行为断言） | 自由文本/账号/正文不脱敏（P2-11）；非 GUID 项目/文档名不遮蔽（P2-02）；`CONTRIBUTING` 仍称可直接贴 issue |
| workspace 导航/弹窗 | 无 | P1-01；`host-contract` 只测 engine URL 校验 |
| 更新器信任 | `host-contract.js:443-483`（hash 对调用方 digest、spawn、镜像回退）、`:552-569`（非法 host/digest 拒绝）、`host-contract.js:856-885`（Setup 版本=tag 的 `updateInstaller` 行为） | 无「URL/digest 必须来自官方 feed/repo」断言（现有测试用 `github.com/example` 也通过） |
| Engine 注入/事件 | `host-contract.js:72-74,84-86` 存在性；`bridge-contract.js` 握手；`tests/test_engine_events.js` 正常流；`engine-events.js:13-28` 代次守卫 | 无 origin 白名单；无 sender/URL/type 校验；无伪造 `row-action-result` 的负向测试；代次守卫放行无 injectId |
| sidecar 方法 | `sidecar-contract.js` 正常接线/方法；`workspace-contract` engine allowlist | 无 sidecar 方法白名单；`cookie.*`/`workspace.snapshot` 仍可达 |
| Cookie 提升 | `session-cookies-contract.js:17-85`（值不改、hostOnly、TTL、空值跳过、接线） | 不测非 memoQ 域是否被提升（P2-01） |
| CSP | 无 | P2-04 |
| 词典文件安全 | `tests/test_assets.py`（正常 StarDict/gzip/个人库） | 无大小/解压炸弹/畸形上限（P2-07） |
| perf 日志 | 无 | P2-08 |
| 调试 env | `SERAPI_REMOTE_DEBUG`、`SERAPI_CAPTURE`、`SERAPI_NET_LOG` 只有存在性断言（`host-contract.js:45,168-171`；grep） | 无「packaged 禁用/风险说明/不写正文」守卫 |

## 7. 建议修复顺序与归属

**Wave 1（立即，lead 转交；按 P0 优先级）**
1. `host`：P1-01 workspace 导航/弹窗/`navigateOnDragDrop` 守卫（根放大器）+ P2-04 CSP。
2. `host`：P1-02 `host:download-update` 绑定 main 自己的 release/feed，不接受渲染端自由 `url`/`digest`。
3. `host` + `sidecar`：P1-04 `sidecar:call` 方法白名单 + 移除/限制 legacy `cookie.*`。
4. `bridge` + `host` + `write-path`：P1-03 origin 限定注入、`engine:bridge` sender/URL/type 校验、事件 ack 需 pending 事务、弹窗 preload 验证。
5. `host` + `docs`：P2-11 net log body 自由文本（默认不写/白名单字段）+ CONTRIBUTING/AGENT_CHECKLIST 修正 + 更严格行为守卫。

**Wave 2（同批或紧随）**
6. `bridge`：P2-06 默认不附 `location.pathname`（并清理既有事件 data.url）。
7. `host`：P2-01 cookie 提升按 server 域限定；P2-02 结构脱敏 + 非 GUID/自由文本行为测试 + README 纠偏。
8. `host`：P2-05 收窄 remote debug / 调试 env 风险说明 & 不再打印结果内容；P2-08 perf payload 白名单；P2-09 删除 `host:capture`。
9. `sidecar`：P2-07 词典大小/解压/条目上限 + 配置路径限制。
10. `workspace/feature` + `docs`：P2-03 本地持久化数据流登记、URL key hash/清理入口；`host`：P2-10 证书错误 origin 日志的 maintainer 决策。

**按 owner 汇总**
- **host**：P1-01、P1-02、P1-04（main 侧）、P2-01、P2-02、P2-04（main/CSP 亦可）、P2-05、P2-08、P2-09、P2-10、P2-11。
- **bridge**：P1-03（注入/事件/路径）、P2-06。
- **write-path**：P1-03 的 `row-action-result` 相关性加固（`engine-events.js` / status authority / 草稿清理条件）；补「无 pending ack 不改变状态/不清草稿」测试。
- **sidecar**：P1-04（Python 侧）、P2-07。
- **feature/workspace**：P2-03 数据驻留与清理、P2-04 workspace 侧 CSP 配合；UI 目前无外部链接（保持或明确禁止）。
- **editor**：本次未发现新问题；继续保留现有转义/剪贴板纯文本守卫即可（P2-04 的 CSP 是全渲染端）。
- **docs/lead**：CONTRIBUTING.md:66 的「可直接贴 issue」仍过度承诺（即使 URL/GUID 已脱敏）；`docs/design/README.md` 尚未登记本审计（按 task-7 限制本次只写了本文件，需另开 PR 登记）；建议在 `docs/P0_GUARD_INDEX.md` P0-08 行补「运行期日志/诊断脱敏守卫」缺口，避免 P0-08 被静态 fixture 守卫高估。

**需要 lead 立即转交的事项（Top）**
1. **host**：P1-01 workspace 导航守卫（若只修一项，先修它；同时关 `navigateOnDragDrop` + `window.open`）。
2. **host**：P1-02 更新器不接受渲染端自给 `url`/`digest`（修完 P1-01 后这是 RCE 链的最后一段）。
3. **host + sidecar**：P1-04 sidecar 方法白名单/移除 `cookie.load` 等。
4. **bridge + host + write-path**：P1-03 Engine 第三方页面注入与伪造 ack（影响 P0-02/P0-09 相邻语义）。
5. **host + docs**：P2-11 net log 自由文本与 CONTRIBUTING「可直接贴 issue」（URL/GUID 级脱敏已被并行任务补上，但账号/正文/项目名仍可能写入）。

**需要真机/运行时验证（另开 SMOKE，不在本报告里冒充实测）**
- 弹窗是否继承 `engine-preload`（合成 Electron 验证 / 实际 SSO 登录观察）；
- 工作区拖入链接/本地 HTML 是否触发导航（可用隔离 profile 合成页面，不连真实 memoQ）；
- `SERAPI_NET_LOG` 在真实 400/500 下的 `#BODY` 自由文本是否含正文/账号/项目名；
- 真实 memoQ 合并路由是否始终为 GUID（P2-02）；
- `--no-sandbox` / `NetworkServiceSandbox` 禁用（ADR-0029 既有决定）作为残余风险，建议在发布/隐私说明中保留说明。

## 8. 审计结论

- **没有发现默认配置下无条件触发的 P0 外泄**；没有遥测/自动上传/第三方内容 API；workspace 无 fetch；bridge 外联全部同源 memoQ；更新检查是唯一启动自动外联（GitHub Atom）。
- **最需要立即修的是 host 边界**：P1-01（workspace 导航/preload）+ P1-02（更新器 URL+digest 信任）+ P1-04（sidecar 方法白名单）；三者叠加构成「远端页面 → `serapiHost` → 读正文/读本机文件/执行安装包」的完整链，应按 P0 优先级处置。
- **P1-03** 需要 bridge/host/write-path 三方：origin 限定注入 + `engine:bridge` sender/URL 校验 + 无 pending ack 不落状态/不清草稿；P0-02/P0-09 相邻语义目前对伪造事件没有防线。
- **P2-11/P2-02** 说明「诊断日志可公开贴」的文档仍过度承诺；URL/GUID 级脱敏已在本轮并行改动中补上并有行为守卫，但自由文本与非 GUID 名称仍可能入日志；P0-08 当前只有静态 fixture 守卫，没有运行期日志/诊断守卫。
- **P2** 主要是数据驻留（草稿正文/真实 URL/GUID 在 localStorage）、cookie 提升范围、无 CSP、词典大小上限、调试 env 风险面与无害死代码；建议在 Wave 2 一并清理并登记数据流向。
- 本次只改了本文件；所有修复建议均未实施，需由对应 owner 按 A/B/C 分级另开 PR（P1-02/P1-03/P1-01 涉及外发/安全边界，建议按 C 类先立 ADR 或至少走 host 契约与安全评审）。
