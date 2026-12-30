# Serapi 开发操作清单（agent 执行版）

> 目的：在最少 token 消耗下保持质量。核心思想一句话：**让失败发生在便宜的位置——离线测试 < 打包自检 < 真机冒烟 < 用户手上，越靠右越贵。**
> 适用：按需用于 Serapi 开发 session 的执行核对。冲突时以 `AGENTS.md`、`ARCHITECTURE.md`、P0/MUST_DO 与 `MODULE_GOVERNANCE.md` 为准；本清单不替代权威规范。
> 仓库固化版本：2026-11-27；最近更新：2026-12-27（文档治理真值修复：规则冲突、合成 fixture、事实来源）；来源：维护者提供的 `serapi-agent-checklist.md`。

---

> 架构红线见 `ARCHITECTURE.md`；状态快照见 `CONTEXT_STATE.md`；跨模块决策见 `docs/adr/`。
> 任务先按 `AGENTS.md` 分为 A/B/C；B 类先给两个方案，C 类先写 ADR。

## 0. Session 开场（输入纪律）

- [ ] 先按 `AGENTS.md` 读取其指定文档；需要执行核对时再用本清单；`UNRELEASED`、`LIMITATIONS`、`SMOKE`、`BUGS` 按任务查，不默认读整本历史账本
- [ ] 任务分类：A / B / C（C 类先写 ADR，等批准）
- [ ] 先确定 owner module / Source-of-truth module；功能不默认写进 `app.js`
- [ ] 非平凡任务的开工卡、分工、预算/停止和操作影响按 [docs/AGENT_PROTOCOL.md](AGENT_PROTOCOL.md)；本清单不重复其正文
- [ ] 当前主线是 Electron 2.6.2；先读 `docs/README.md` 入口，不读取已归档的 HANDOFF；1.x/PyQt 历史仅保留在 `docs/archive/1.x-pyqt/`，不要从旧代码继续开发
- [ ] 接收任务时只要三样：最小复现步骤、期望行为、实际行为（+相关日志片段，不要整份日志）
- [ ] 改代码/提交 PR 时读 [docs/PR_COLLABORATION.md](PR_COLLABORATION.md)；新建或修改模块、公开面或跨模块时读 [docs/MODULE_GOVERNANCE.md](MODULE_GOVERNANCE.md)

## 1. 提交纪律（小 diff 即省 token）

- [ ] **行为保持的重构**与**新功能/新 API 接线**不得混入同一提交
- [ ] 重构提交只做搬代码，搬完即跑全量测试，绿即合入
- [ ] 单个提交控制在可一次审完的体量；一次 session 一个主题
- [ ] 功能改动先找 owner module；`app.js` 只做组合根/wiring，不在里面加业务逻辑
- [ ] 跨模块改动先说明 Source-of-truth module、公开面变化和失败归属

## 2. 三层防线（质量门禁，按顺序执行）

- [ ] **L0 离线测试**：每次提交前本地跑全量测试；只回报失败用例，不粘贴全量输出
  - 其中包含两个静态守卫：`test_platform_guards.py`（平台写法 + 契约命名/顺序）、`test_process_guards.py`（BUGS 账本），两者都是秒级纯扫描
  - 模块 owner/测试/冒烟和 app.js 组合根预算由 `test_module_contract.py` / `test_architecture_limits.py` 守卫
- [ ] **L1 打包自检**：提交前通过静态资源清单检查（新增 JS/CSS/资源必须同步打包清单，清单测试不过不许推）
- [ ] **L2 真机冒烟**：打 tag 前，在**打包好的安装包**（非源码目录）上验证本次改动面；patch 不强制跑完全部 N1–N24，但未覆盖项必须写入 `SMOKE_RESULTS.md` 和 Release notes。minor/major 仍要求 N1–N24 全过。

## 3. API 接线纪律（不猜语义）

- [ ] 接 memoQ 任何接口前，先查 `tests/fixtures/api/` 有无该接口的已批准合成夹具；按夹具验证字段语义（枚举值、状态映射、错误格式），不凭命名臆测
- [ ] 无夹具：在代码和 PR 中显式标注 `待真机验证`，并给 `SMOKE.md` 增加对应冒烟步骤；**禁止静默假设**
- [ ] 真机响应只做本地只读比对或脱敏记录，**不提交为 fixture**；需要真实派生样本时先按 C 类写 ADR，设计来源标记、审批与脱敏守卫，不能把它标成 `synthetic` 或直接回填
- [ ] 所有提交的 API fixture 必须是 `synthetic: true`；只保留字段结构、枚举、错误格式，不写真实 URL/GUID/项目名/账号/正文/注释

## 4. Bug 处理纪律（攒批 + 留守卫）

- [ ] 小 bug 攒成一批再开 session，不随崩随修（每开一个 session 都要重建全项目上下文，是最大 token 浪费源）
- [ ] 修每个真机 bug 前，先分类：产物完整性 / API 语义 / 集成崩溃 / 逻辑错误
- [ ] **守卫闭环**：bug 关闭前必须二选一留下防线——能离线测的写回归测试；测不了的写进 `SMOKE.md`
- [ ] 登记 `docs/BUGS.md`：`bug 现象 → 根因类别 → 守卫位置（测试文件或冒烟编号）`
- [ ] 同类 bug 出现第二次，先问“上一次的守卫为什么没拦住”，再修

## 5. 收尾定义（Definition of Done）

一个任务只有同时满足才算完成：

- [ ] 全量离线测试绿
- [ ] L1 清单检查过
- [ ] 涉及真机行为的：对应冒烟步骤已跑并记录（或明确标注“待用户真机”，列入交付说明）
- [ ] `docs/UNRELEASED.md` / `LIMITATIONS.md` 已同步（`CHANGELOG.md` 只在发版时更新）
- [ ] 交付说明里列出：改了什么、守卫在哪、待真机验证清单

## 6. 版本纪律

- [ ] **Windows Setup-only Release**：tag 只跑 Windows workflow；Release channel 由 `docs/release-evidence.json` 决定，P0 未真机只能 prerelease；只发 Setup，不构建 portable、不把 StarDict 放进 `sidecar/dictionaries`；内置常见词库与安装器可选 Tomoshi 须附来源/许可；macOS 包不打、不跑 mac workflow；细则见 `docs/RELEASE_WINDOWS_PRERELEASE.md`
- [ ] minor/major 版本仍要求完整 N1–N24 冒烟通过
- [ ] patch 未跑全量冒烟时，Release notes 必须明列未覆盖项
- [ ] `docs/UNRELEASED.md` 的待发版条目已整理进 `docs/release-evidence.json` 的 `notes` 和 `CHANGELOG.md`，并清空候选池；`notes` 用 Markdown 列表（每行 `- `）排版、不含 `## ` 标题
- [ ] 发版准备优先用 `python scripts/release_prepare.py --check` 校验版本/证据/CHANGELOG 一致，再用 `python scripts/release_prepare.py --version X.Y.Z --channel latest|prerelease --write` 从 `docs/UNRELEASED.md` 的 `## 发布摘要` 同步版本/evidence/CHANGELOG（默认 dry-run，不提交/tag；清空候选池与归档旧 Release 说明仍需人工）
- [ ] Release body 由 `scripts/release_notes.py` 生成并含 `## 更新摘要`，供应用内更新弹窗读取；不再依赖手写 `docs/release/RELEASE_$ver.md`
- [ ] UI 字体全部走 `--font-ui`/`--font-brand`/`--font-mono`，没有硬编码字体族
- [ ] 字体字号/字重默认走 UI token；只有与固定行高、控件高度或画布尺寸强绑定时才允许局部显式值，并注明原因
- [ ] 改 `styles.css` 时只改对应 `/* module: ... */` 段；字号迁移先查 `docs/FONT_AUDIT.md`，不要机械替换 262 处裸字号
- [ ] 术语增删改后同时失效前端 hits cache 与 Engine `invalidateHits`，禁止显示/插入旧 TM/TB
- [ ] 不日内连发版本：每次发布 = CI + 文档 + 潜在热修的一整条 token 链，取消发布就是省钱

## 7. 跨平台纪律（2026-11-29 起）

背景：唯一的验收机是 Windows，贡献者可能在 macOS/Linux 上开发。

- [ ] **平台分支必须可离线判定**：路径拼接、文件名、命令行参数、默认值、`if (platform === …)` 选分支——只要「输入是参数、输出是值」，就抽成不 `require('electron')` 的纯函数模块（范式：PR #1 的 `electron/platform-paths.js` 思路），并配一个能 `node` 直跑的断言文件
- [ ] **不适用**：Electron/Qt API 调用、渲染、系统对话框、签名、打包动作一律留在原地，由真机冒烟守；不要为了统一而给 `app.dock.hide()` 之类包壳
- [ ] **例外**：确实抽不动的平台分支，在 PR 里标 `待真机验证` 并加 `docs/SMOKE.md` 条目（规则 3 的精神）
- [ ] **守卫本身不许只在某一个平台成立**：`fs.statSync().mode`、执行位、`iconutil` 之类 POSIX-only 判定必须 `process.platform` 门控，Windows 侧改断言 shebang / 文件存在
- [ ] 自动校验：`python tests/test_platform_guards.py`（已进 L0）。已知存量欠账登记在 `tests/platform_guard_allowlist.json`，按最大出现次数登记，只减不增
- [ ] 契约测试统一 `<name>-contract.js` + `<NAME>_CONTRACT: PASS`；`electron/package.json` 的 `test` 必须列全当前 contracts（清单以该脚本为准，不在本文手抄），由同一脚本校验

**理由**：`main.js` 依赖 `electron`，离线跑不起来；平台逻辑写在里面就永远进不了 L0，只能靠真机。抽出来之后，mac 的「判定」在 Windows 上也能回归，真机只管「行为」——后者本来就只有 mac 能验，前者不是。

## 8. 文档与账本纪律（2026-11-29 起）

- [ ] **PR 必须写分叉点**：`.github/pull_request_template.md` 要求填「分叉点 commit / base tip / 落后提交数」；落后 >10 个提交先 rebase 再请求 review
- [ ] **账本有守卫**：`python tests/test_process_guards.py`。L0 里只提醒（自动化分不清「新 bug」和「已有条目的同类修补」）；严格模式 `--strict`，或一次性安装钩子 `git config core.hooksPath .githooks` 让提交时直接挡住。本机无 git 时打印 SKIP，不阻塞
- [ ] **冒烟结果只有两种**：`☑ 通过` / `☐ 未验证`。环境没触发（未打 quarantine、没有第二实例、没有真实服务器）一律算 `☐`，备注里写清为什么没触发
- [ ] **文档里的命令必须整段可复制**：生成、打包、图标、导出这类步骤要给成「复制 → 粘贴 → 成功」的完整脚本；跨平台不可执行的（`iconutil`、`sips`）单独放 `scripts/` 并标注平台，禁止只写散文步骤

**理由**：不可执行的生成流程 = 下一次一定有人手搓第二套资产；而「☑ 但没触发」比红更危险，因为它把「没测到」记成了「测过了」，直接掏空三层防线。

---

## 附：`docs/BUGS.md` 账本格式

```markdown
## 2026-11-27
| bug | 根因类别 | 守卫 |
|---|---|---|
| 打包漏 preview_context.js | 产物完整性 | tests 静态资源清单回归测试 |
| proofread 误映射为已编辑 | API 语义 | tests/fixtures/api/rows_confirm.json + 冒烟 N-x |
| Ctrl+Enter 闪退 | 集成崩溃 | SMOKE.md 步骤（真机不可离线测） |
```


## 9. 人类可读 Tag 值（2026-11-29 起）

- [ ] QA、段列表、语境、编辑器、术语/资产等所有面向人的 Tag 展示，必须优先使用 memoQ `displaytext` 值（如 `${Playername}`），无值再用 `#编号` 或通用“Tag”。
- [ ] 禁止在面向人的文案里默认输出 `mq:*` 原始标签名；原始名只允许出现在内部 API、调试日志和必须匹配模式的高级规则输入中。
- [ ] QA“缺少/多出 tag”必须带值或编号；lint 返回 `tagLabel`，UI 不得重新退化为原始名。
- [ ] 新增 UI 表面沿用同一规则，并在 SMOKE/BUGS 留下检查项。

## 10. Electron/Chromium 升级与本地 profile（2026-11-29 起）

背景：Electron 30.5.1 → 45.5.0 后，登录页能打开，点登录却永远 400，页面显示“服务器不可用”。根因不是代码、证书或 UA，而是**旧 Chromium profile 里的旧 cookie/防伪令牌跨大版本失效**；干净 profile 同一请求返回 200。一晚的排查成本换来下面几条。

- [ ] **本地 profile 也是产物**：升级 Electron/Chromium 主版本时，profile、cookie 快照、service worker 与二进制一起进入冒烟范围；“页面能打开”不算过，必须看到登录 POST 200。
- [ ] **升级前先做干净环境对照**：`SERAPI_ISOLATED_PROFILE=1` + 独立 `SERAPI_SESSION_DIR`（Windows：设置 `SERAPI_ISOLATED_PROFILE=1` 与独立 `SERAPI_SESSION_DIR` 后运行 `cd electron; npm start -- --no-sandbox`）。干净环境 200、旧环境 400 = 会话污染，不是应用 bug。
- [ ] **自愈机制不许退化**：`electron/main.js` 用 `userData/profile-version.json` 记录写 profile 的 Chromium 主版本；主版本变化、或“首次运行但已有旧 profile”时，只清 `cookies/cachestorage/serviceworkers` + HTTP 缓存 + cookie 快照，**保留 localStorage（主题/Tag 规则/TB 偏好）**。改动这段必须保留 host-contract 里的迁移断言。
- [ ] **手动逃生口**：Windows 关闭 Serapi 后清理 `%LOCALAPPDATA%\Serapi` 下的登录态；macOS `bash reset-login.command`。只删本地登录态，不动服务器地址、设置和账号。
- [ ] **macOS 路径不同**：profile 在 `~/Library/Application Support/Serapi`（session 在其下 `session/`），cookie 快照在 userData / `~/Documents/Serapi` / `~/.serapi`；脚本里禁止写死 Windows 路径。
- [ ] **升级后真机登录两次**：干净环境一次 + 正常环境一次；`SERAPI_NET_LOG` 导出的脱敏请求日志里 `POST .../login/api/account/login` 必须是 200（默认只记状态与结构脱敏 URL，不写响应体）。
- [ ] 仍失败时按顺序看：`SERAPI_NET_LOG` 的 `#REQ`（默认无 `#BODY`）→ 需要看 4xx/5xx 响应体时显式设置 `SERAPI_NET_LOG_BODY=1`（已脱敏标识，但自由文本仍可能含账号/项目/正文，仅本地诊断，分享前必须人工检查/脱敏）→ `docs/BUGS.md` 同日条目 → `docs/SMOKE.md` E18。

**理由**：二进制升级是显式的，profile 升级是隐式的——它不会出现在 diff 里，却能让服务器对所有请求回 400。把它写进流程，比下次再花一晚便宜。



## 11. 功能维持与 P0 不变量守卫（2026-11-30 起）

- [ ] 新功能/真机 bug 已登记到 `docs/FEATURE_GUARD_INDEX.md`，并写清守卫文件或 SMOKE 编号。

- [ ] 改动开始时对照 `docs/MUST_DO.md`，标明受影响的 P0 编号。
- [ ] 能离线验证的：必须在 `tests/` 或 `electron/tests/*-contract.js` 留守卫，且先确认它在修复前会失败。
- [ ] 新增/修改/迁移守卫按 [GUARD_STANDARD.md](GUARD_STANDARD.md)：能行为测试的已行为化（真实生产代码、失败/竞态/边界/零副作用）；静态仅用于接线/边界/策略/构建且最小、可辨红、写明理由。
- [ ] 行为守卫做过红验证（P0/bug：修复前失败、修复后通过）；删除静态 pin 前已有等价行为覆盖。
- [ ] 只能真机验证的：补 `docs/SMOKE.md` 步骤，并在 `docs/BUGS.md` 登记根因/守卫。
- [ ] 涉及写回/确认：检查目标 rowId 严格一致；确认与写回同一 rowId；失败不显示成功。
- [ ] 涉及状态：无编辑操作不得改状态；自动跳转/普通点选不得激活并改写已确认行。
- [ ] 涉及换行 Tag：源-only 对齐行不得进入目标 tokens；写前后对比行数/tag 数。
- [ ] 涉及隐私：不得提交或打印真实 URL/GUID/项目名/正文；fixture 必须 `synthetic: true`。
- [ ] 完成前跑全量 L0 和全部 Electron contracts（清单以 `electron/package.json` 的 `test` 为准）；涉及真实行为必须做 L2 冒烟。
- [ ] 在 `docs/P0_GUARD_INDEX.md` 更新状态，不能把“待真机”写成“已通过”。

## 12. 评估、预览与 Tag 交互纪律（2026-12-04 起）

### 12.1 先评估，再动实现

- 用户说“评估/先看看”时，只做分析、对照或设计预览，不直接改生产代码；
- 评估结论要写清：现状、根因、方案、风险、守卫、待真机项；
- UI/交互类改动先给可预览方案，再等用户确认后接应用；
- 用户已确认的发布/force push 指令才允许执行对应操作。

### 12.2 UI/UX skill

- 涉及 UI 结构、视觉、交互、可访问性的任务，先加载并遵循 `ui-ux-pro-max` skill；
- 同时遵守仓库 [PyQt6 历史 UI 规范](archive/1.x-pyqt/DESKTOP_UI_SPEC.md) 的通用原则；
- Tag 的视觉与插入交互以 [UI_TAG_SPEC.md](design/UI_TAG_SPEC.md) 为准；
- skill 的建议不能覆盖 P0、性能边界和隐私红线。

### 12.3 Tag 原子性

- Tag 是图形/原子 token，不能拆成文本；
- 选区覆盖即整体写入，不覆盖不写入；
- 不自动扩选、不自动补全、不因“不完整”直接拒绝；
- 原文没有的同类/同空值 Tag 不写入译文；
- 片段插入与整句插入共用同一条 token 路径；
- 多行按换行 token 拆行，覆盖范围由当前译文选区决定；
- 关联 P0-06，必须补 token 守卫与 E164 真机冒烟。

### 12.4 玻璃与性能

- 大面板不做实时 backdrop blur；
- 编辑框不给每颗 Tag 开 blur；
- 玻璃集中在 Tag、按钮、小浮层；
- 动效不能制造 hover/滚动抽搐；会抖的局部动效宁可删除；
- 支持 `prefers-reduced-motion` 和可见 focus。

### 12.5 更新与下载

- 检查更新优先 Atom，API 只在缺资产/digest 时回退；
- 镜像只服务安装包下载；
- 当前不做断点续传；详见 [UPDATE_POLICY.md](release/UPDATE_POLICY.md)；
- Release body 必须保留 `installer:` 机器行，禁止乱码。

## 13. PR 范围与最小验证（2026-12-07 起）

- [ ] 禁止直接 commit/push `main`；所有改动走 PR，由仓库主合并。
- [ ] PR 关联 issue，声明 `Scope` / `Out of scope`；只改声明范围。
- [ ] 一个 PR 只做一个主题；不顺手格式/改名/依赖/无关 UI。
- [ ] bug 修复先留“修复前失败”证据，再给“修复后通过”证据。
- [ ] 能离线的必须离线测；只能真机的补 `docs/SMOKE.md`，不写“已修复”。
- [ ] A/B/C 验证深度按 `docs/PR_COLLABORATION.md`；全量门禁不得省略。
- [ ] 超过 10 文件或 400 行净改动，PR 说明不能拆的原因。
- [ ] 多 agent 不并发改同一组文件；先声明 write scope。
- [ ] Agent 交接写清：分类、Scope、P0、最小验证、全量结果、真机、base/落后、回滚。
- [ ] 真机写回后恢复测试内容/状态，清理临时 CDP/perf/备份文件。

## 14. 文档同步闭环（Documentation Closure，2026-12-23 起）

- [ ] 本次 commit/PR 的影响文档已识别并实质更新；仅写 UNRELEASED 不算覆盖全部受影响权威源
- [ ] 行为/P0 账本、API/架构/模块/数据流规范、测试/发布流程、UI 设计规范按影响矩阵更新
- [ ] 移动/重命名/删除：引用、索引、taxonomy/allowlist、归档映射全部更新；未留下纯入口皮套文件
- [ ] 当前状态/日期/计数/版本/ADR 数/测试数已刷新或改为链接/命令来源；未复制第二份易漂移事实
- [ ] 历史材料标注归档/暂停/仅追溯和现役替代入口；单一权威源无重复正文
- [ ] 确实无文档影响时：commit/PR 写明 `Docs: no-impact — 原因`；否则不得省略
- [ ] 运行文档守卫（taxonomy/governance/release/link）；PR 填写 Docs impact
