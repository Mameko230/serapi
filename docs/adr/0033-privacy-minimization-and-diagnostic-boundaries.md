# ADR-0033: 本地数据最小化、隐私默认值与诊断边界（P2-01…P2-11）

- Status: accepted
- Owner: maintainer
- Date: 2026-12-26
- Supersedes: none
- Amends: ADR-0023、ADR-0031、ADR-0032

## Context

`docs/design/SECURITY_PRIVACY_AUDIT_2026-12-26.md` 的 P1 已在 E438–E441 收口，但留下 11 项 P2：Cookie 提升范围过宽、日志只识别 GUID/长 hex、localStorage 存真实文档/项目标识且默认记住上次文档、workspace 无 CSP、诊断 env 可写回/打正文、bridge 事件默认附 pathname、词典读取无上限、perf:log 无 schema、host:capture 死代码可任意写文件、证书错误日志写真实主机名、NET_LOG body 自由文本仍可能含正文。这些问题多数是“功能默认值/诊断便利”与隐私红线的张力，不能靠单个调用点补丁解决。

## Decision

1. **Cookie 提升默认 fail-closed**：`sessionCookiesToPromote` 必须接收 memoQ 受信 host allowlist；allowlist 由当前 `memoq_url`/`SERAPI_ENGINE_URL`/`server_history`/受信 `lastEngineDocumentUrl` 的 origin 派生。只提升精确目标 host 或 memoQ 共享父域（`.memoqworld.com`）；第三方 SSO/OAuth Cookie 不续期。
2. **日志不保存可读的项目/文档标识**：URL/body 脱敏按路径结构把 `/projects/<任意>/docs/<任意>` 替换为 `<project>`/`<doc>`，不依赖 GUID 形状；GUID/长 hex/query/userinfo 继续遮蔽。`SERAPI_NET_LOG` 默认不附加 body/#BODY；只有显式 `SERAPI_NET_LOG_BODY=1` 才启用（仍先结构脱敏、截断，并警告需人工检查）。`SERAPI_NET_LOG` 请求行只写脱敏 URL/状态。
3. **本地文档数据用不可逆键 + 显式选择**：row memory 的 key 用 canonical document URL 的既有 hash；tag profile 的落盘 key/body `projectKey` 与 quick-term map key 用 `h:<hash>` alias。旧 plaintext key 可读并迁移，先写新并校验成功才删旧；hash 函数输出不变以保证草稿 key 兼容。`rememberLastDocument` 默认 opt-out，只有显式勾选才写/恢复真实 `lastDocumentUrl`。关闭开关或 `config.forget_server` 成功时清除 lastDocumentUrl + row memory + 全部项目 tag profile（不删草稿）。设置提供“清除本机文档痕迹”危险确认入口，确认后同时删除全部本地草稿（含未保存译文），不影响登录/词典/其他设置。登录态清理与 profile 迁移不会清除 localStorage 文档数据，文案必须如实说明。
4. **草稿正文本地驻留的边界**：为 P0-03 崩溃恢复，草稿仍写入本机 localStorage（按文档 hash 隔离），不做伪加密、不上传、不进入日志；用户可通过上述显式入口全部删除。若需静态加密，另立 ADR（OS key/迁移/性能）。
5. **workspace CSP**：`index.html` 首个脚本前使用 `default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'`。不允许 `unsafe-eval`/内联脚本/远程 script；内联样式属性只作为已有 UI 的受控例外。
6. **诊断开关不变成数据通道**：`SERAPI_REMOTE_DEBUG` 仅未打包且只允许 loopback origin；`SERAPI_ENGINE_INVOKE` 只打印安全 shape（ok/error 码/value 类型与白名单键/大小），绝不打结果内容；`SERAPI_DEBUG` 的文本/URL 结构脱敏；`SERAPI_CAPTURE_WRITE` 保留但仅限隔离 profile + 合成文档，并文档警告会真实写回/截图。
7. **结构化诊断**：`perf:log` 只接受固定顶层键与有限数值/布尔/安全短标识，丢弃未知字符串/对象/长文本；`certificate-error` 只记录 origin/subject 的稳定 8 位 hash（保留 issuer/error/trusted）；删除不可达的 `host:capture` 任意路径写 PNG handler。
8. **bridge 事件不带 pathname**：`window.__md.push` 默认不附 `url`，显式 `url:null` 保留；pathname/绝对 URL 型 `doc` 剥离。main 转发到 workspace 前再次删除 `data.url` 与 pathname 型 `data.doc`；`filterState` 的 `doc` 不再返回真实 pathname。
9. **外部资源有界读取**：StarDict/JSON/个人库读取设置文件、解压后大小、压缩比、条目数上限；`.dict.dz` 流式 `gzip.GzipFile` 计数，禁止全量解压；超限/畸形返回明确错误码，不静默成功，不覆盖原文件；Tomoshi 实测（idx ~11.9MB、495,646 条、dict 解压 ~23.1MB、ratio 3.09）在限内。

## Consequences

- 正面：即使渲染端 future XSS/日志被分享，可读项目/文档名、第三方 SSO 续期、证书主机名、误写 PII 的诊断/perf 面都被结构性收窄；P2-03 的标识与默认选择也转向数据最小化。
- 负面/兼容：`rememberLastDocument` 默认不再自动恢复（旧无 key 用户需要手动开启一次；已显式 `'1'` 的保持）；hash 化后旧版本降级可能看不到本项目记忆/Tag 规则（服务端数据不受影响）；超限词典会明确拒绝而非尝试加载；`SERAPI_NET_LOG` 默认排障信息变少（需 opt-in body）。这些是隐私/资源安全的可接受代价。
- 回滚：各模块可独立 revert；P2-03 的 key 迁移是单向的，回滚前需保留/导出旧 profile 记忆；安全回滚会重新暴露原 P2，不推荐。无外发协议/服务端数据变更。

## Guards

- Host/privacy：`electron/tests/session-cookies-contract.js`、`electron/tests/log-redact-contract.js`、`electron/tests/privacy-hardening-contract.js`、`electron/tests/host-contract.js`（默认无 body、opt-in 脱敏）、`electron/tests/net-trust-contract.js`（origin/subject hash）。
- Workspace：`tests/test_audit_privacy_workspace.js`、`tests/test_audit_privacy_clear.js`、`tests/test_home_view.js`、`tests/test_segment_memory.js`、`tests/test_tag_profile.js`、`tests/test_workspace_preferences.js`、`tests/test_persistence_core.js`、`electron/tests/workspace-contract.js`（remember 不默认 checked/CSP）。
- Bridge/assets：`tests/test_audit_bridge_privacy.js`、`tests/test_audit_bridge_dictionary_limits.py`、`tests/test_assets.py`、`tests/test_bridge_ready_handshake.js`。
- 真机/安装版验证与残余风险见 `docs/SMOKE.md` 的 P2 节和审计报告；离线通过不替代真实 memoQ/SSO/更新/物理 IME 证据。
