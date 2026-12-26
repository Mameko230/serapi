# 贡献指南与红线

> 开发 agent 必须遵守 [AGENTS.md](AGENTS.md)、[docs/PR_COLLABORATION.md](docs/PR_COLLABORATION.md) 与 [docs/AGENT_PROTOCOL.md](docs/AGENT_PROTOCOL.md)；[docs/AGENT_CHECKLIST.md](docs/AGENT_CHECKLIST.md) 是执行辅助清单，不替代权威规范。以下为面向人的补充说明。

## PR-only 与范围

- `main` 受保护：**禁止直接 commit/push `main`**；所有改动开 PR，由仓库主合并。
- PR 必须关联 issue，并声明 `Scope` / `Out of scope`；一个 PR 只做一个主题（纯 docs/chore 可由仓库主同意例外）。
- 不顺手改格式、改名、升级依赖、调整无关 UI 或测试；相邻问题另开 issue。
- 超过 10 个文件或 400 行净改动，PR 必须说明为什么不能拆，并由仓库主确认。
- 多个 agent 不要并发修改同一组文件；先声明 write scope，冲突时由仓库主协调。
- 合入前必须通过 CI 和仓库要求的 review/checks。当前 required approving review 数为 0，仓库主可直接合并；作者仍需完成 Scope lock、验证与文档同步。落后超过 10 个提交先 rebase。

## 红线（PR 必须遵守）

1. **只通过 memoQ 页面公开 API / 页面状态交互**。
   - 允许：页面 `fetch` 行接口、ProseMirror 状态、页面 DOM 结构。
   - 禁止：直连数据库、绕过认证、伪造服务端请求、注入未授权脚本、抓取客户正文上传。
2. **不提交真实数据**：URL、GUID、项目名、文档名、用户名、正文、注释、截图。
3. **不新增遥测/自动上传/自动下载**；更新检查只能访问公开 GitHub API。
4. **写操作必须经过 `WritePolicy`**，跟踪修改/只读/锁定/缺 rowId 时禁止整段 PUT。
5. **不新增结构写操作 UI**，除非已完成真机冒烟并明确授权。

## 结构规则

- workspace 新逻辑按 `docs/MODULE_GOVERNANCE.md` 归入 owner module；`electron/workspace/app.js` 只做组合根与 wiring。
- `bridge.js` 只做页面门面；新 REST/状态/领域逻辑放 `bridge/*_api.js` / `bridge/*_model.js`。
- 新功能必须补独立测试；全量 `tests/run_all.py --full` 通过。
- 不允许提高 `tests/test_architecture_limits.py` 的行数上限；只能在拆分后下调。
- 页面选择器只能改 `bridge/page_rules.json`，并同步 fixture。

## 提交流程

1. 先看 [docs/BACKLOG.md](docs/BACKLOG.md) 与 [docs/design/BRIDGE_CONTRACT.md](docs/design/BRIDGE_CONTRACT.md)。
2. 跑 `--fast`；提交前跑 `--full`。
3. 涉及桥接/选择器：跑 `test_bridge_contract.js`、`test_bridge_graph.py`。
4. 涉及发布：按 [docs/RELEASE_CHECKLIST.md](docs/RELEASE_CHECKLIST.md) 与 [docs/SMOKE.md](docs/SMOKE.md)。

提交标题和 AI 参与披露统一按 [docs/PR_COLLABORATION.md](docs/PR_COLLABORATION.md) 第 5.1 节；这里不复制正文。

### 最小验证

- 每个 bug/fix 必须写出可复制的针对性命令，并记录修复前失败、修复后通过。
- 最小验证不能替代全量门禁：`python scripts/check_arch.py`、`python tests/run_all.py --full`、`cd electron && npm test`。
- 能离线的行为必须离线测；只能真实服务器验证的，补 `docs/SMOKE.md` 编号，不能直接写“已修复”。
- A/B/C 对应的验证深度见 [docs/PR_COLLABORATION.md](docs/PR_COLLABORATION.md)。

### 未发版记录（必填）

每个合入 `main` 的功能/修复，**同一个 PR** 必须在 [docs/UNRELEASED.md](docs/UNRELEASED.md) 增加一条：

- 类型：feat / fix / perf / docs / chore；
- 一句话用户可见摘要；
- PR/commit、作者；
- 守卫（测试文件或 SMOKE 编号）；
- 待真机编号（没有写“无”）。

`CHANGELOG.md` 只记录已发布版本，不在功能 PR 里更新；发版时由 release manager 从 `docs/UNRELEASED.md` 整理摘要到 `docs/release-evidence.json.notes`，Release body 由 `scripts/release_notes.py` 生成。PR 模板有对应勾选项。

## macOS 贡献者（Electron 版）

- 运行：`cd electron && npm install && npm start`（Apple Silicon 不需要 `--no-sandbox`；`npm run dist:mac` 出 dmg/zip）。
- 本地 profile 在 `~/Library/Application Support/Serapi`（Chromium session 在其下 `session/`），**不要**放进 `.app` 包内，会破坏签名。
- 升级 Electron 后如果登录返回 400 / 页面显示“服务器不可用”，先跑 `bash reset-login.command`：只清本地登录态，不动服务器地址与设置；然后重新登录一次。
- 应用在 Chromium 主版本变化时会自动做同样的清理（日志：`[serapi] profile migration:`），并保留主题/Tag 规则等 localStorage 设置。
- 需要抓证据时用 `SERAPI_NET_LOG=/tmp/serapi-net.log`：默认只记录请求状态与结构脱敏后的 URL（主机名/端口/账号信息/query 丢弃，`/projects/<x>/docs/<y>` 等结构段、GUID 与长 hex 打码），**默认不写响应体**；仅当显式设置 `SERAPI_NET_LOG_BODY=1` 才追加脱敏后的 4xx/5xx body，而 body 普通文本仍可能含账号、项目/文档名或正文片段——**分享前必须人工检查并再次脱敏，不要直接贴到 issue 或公开渠道**。
- 相关流程见 [docs/AGENT_CHECKLIST.md](docs/AGENT_CHECKLIST.md) 第 10 节与 [docs/SMOKE.md](docs/SMOKE.md) E18。
