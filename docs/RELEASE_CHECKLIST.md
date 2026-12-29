> Windows/macOS 分工见 [RELEASE_WINDOWS_PRERELEASE.md](RELEASE_WINDOWS_PRERELEASE.md)。

## 0. P0 功能不变量门禁（2026-11-30 起，发布前置）

> 详细映射见 `docs/P0_GUARD_INDEX.md`；任何一项未过，不得声称 P0 完整实现。

- [ ] 写回只作用于当前选中 rowId；写后服务器回读内容一致（P0-01/P0-02）
- [ ] 确认与写回使用同一 rowId；确认后服务器状态回读正确（P0-04）
- [ ] 无编辑操作不改状态；确认后自动跳转到已确认段仍保持已确认（P0-05）
- [ ] 源多行/目标单行写回不产生多余换行 Tag；主动加行才产生（P0-06）
- [ ] 只读/锁定/跟踪修改/WritePolicy 拒绝路径已验证（P0-07）
- [ ] 写回/确认失败保留本地编辑，不显示假成功（P0-09）
- [ ] 真实长文档滚动加载后写回、刷新、切文档仍存在（P0-01/P0-02/P0-03）
- [ ] 隐私脱敏检查通过，fixture 均标注 `synthetic: true`（P0-08）
- [ ] `docs/P0_GUARD_INDEX.md` 状态已更新；待真机项未写成已通过

# 发布检查清单（Release Gate）

> **Windows Release（2026-12-02 起）**：tag 只触发 Windows workflow；Release channel 由 `docs/release-evidence.json` 决定，P0 真机未复测时只能 prerelease。Windows 包必须构建。本轮 macOS 包不打、不等待 macOS 回执，也不跑 mac workflow/runner。细则见 `RELEASE_WINDOWS_PRERELEASE.md`。未跑全量 N1–N24 时，必须在 Release notes 明列未覆盖项。

## 0.5 发布准备自动化

1. 先把面向用户的 2–5 条更新摘要写进 `docs/UNRELEASED.md` 的 `## 发布摘要`（Markdown 列表，不含 `## ` 标题），并确认 `docs/release-evidence.json` 的 P0 evidence/channel 状态。
2. 校验当前版本单源/package/lock/evidence/CHANGELOG 一致：
   ```powershell
   python scripts/release_prepare.py --check
   ```
3. 先 dry-run，再写入：
   ```powershell
   python scripts/release_prepare.py --version 2.5.9 --channel latest
   python scripts/release_prepare.py --version 2.5.9 --channel latest --write
   ```
   脚本同步 `serapi_shared/version.py`、`electron/package.json`、`electron/package-lock.json`、`docs/release-evidence.json`（version/channel/notes）和 `CHANGELOG.md` 新版本小节；默认 dry-run，`--write` 才落盘，不会提交、打 tag 或推送。
4. 脚本不会自动清空 `docs/UNRELEASED.md` 候选池或归档旧 `docs/release/RELEASE_$ver.md`；按本清单 1/5 节人工复核后再提交 PR、打 tag。

## 1. 代码与测试

- [ ] `python tests/run_all.py --full` 全绿
- [ ] `node --check bridge/bridge.js` 通过
- [ ] 桥接选择器契约测试通过（`test_bridge_contract.js`）
- [ ] 结构回归测试通过（`test_architecture_limits.py`）
- [ ] 没有新增真实 URL / GUID / 正文 / 客户数据
- [ ] `docs/UNRELEASED.md` 已整理进 CHANGELOG 和 `docs/release-evidence.json` 的 `notes`，候选池已清空
- [ ] 已优先使用 `python scripts/release_prepare.py --check` 与 `--version X.Y.Z --channel ... --write` 同步版本/evidence/CHANGELOG（默认 dry-run；脚本不提交/tag）
- [ ] CHANGELOG 已更新，版本号与 tag 一致

## 2. 契约与页面结构

- [ ] `bridge/page_rules.json` 与当前 memoQ 版本匹配
- [ ] 合成/脱敏 fixture 与新选择器一致
- [ ] 如果 memoQ 改版：已记录差异，更新规则包与 fixture，而不是只改代码

## 3. 真机冒烟

- [ ] 在 Setup 安装包上验证本次改动面
- [ ] patch：未跑全量 N1–N24 时，Release notes 明列未覆盖项
- [ ] minor/major：新版 N1–N24 全部通过
- [ ] macOS 当前暂停：不打、不等回执；恢复时另评审
- [ ] 失败项已修复并重跑

## 3.1 改动类型 → 验证矩阵

| 改动类型 | 离线测试 | contract | 真机 |
|---|---|---|---|
| UI 文案/样式 | 模块测试 | workspace contract | 非必须 |
| 过滤/命中/详情 | 模块测试 | workspace contract | 建议 SMOKE |
| 写回/确认/状态 | 模块测试 | workspace + bridge contract | 必须 |
| Tag canonical / newline | 模块测试 | bridge contract | 必须 |
| 存储迁移 | 模块测试 | persistence contract | 必须 |
| 更新/自动下载 | 模块测试 | host/net contract | 必须 |
| 性能优化 | benchmark | 相关 contract | 长文档建议 |

- [ ] 已按矩阵选择本次最小验证，而不是凭记忆
- [ ] P0 项仍有“待真机”时，没有把它写成“已修复”

## 3.2 数据流向与发布通道

- [ ] 本次 PR/Release notes 已声明数据流向（读取、离开本机、网络目的地、本地写入、日志敏感字段）
- [ ] 默认无新增遥测、无第三方 API、无自动上传
- [ ] 如果本轮改了写回/确认/状态/权限/Tag canonical/存储语义但未真机复测：**只能发 Prerelease，不得 latest**
- [ ] 如果本轮只改 UI/性能/文档且未碰 P0：披露既有待真机项后可发 latest
- [ ] `docs/release-evidence.json` 已从 `docs/RELEASE_EVIDENCE.example.json` 填写并提交
- [ ] evidence 的 `channel` 与 workflow 的 `prerelease`/`make_latest` 一致（由 `scripts/release_channel.py` 校验）

## 4. 打包

- [ ] `npm run build:sidecar` 成功，sidecar 包内包含 `serapi_shared/qa_rules.json`，无 `app/`/PyQt/Qt DLL
- [ ] `npm run dist` / `npm run dist:installer` 成功（或由 tag 触发的 Windows workflow）
- [ ] `bridge/` 全部页面模块随 `resources/bridge` 打进包
- [ ] `bridge/page_rules.json` 已随 `resources/bridge` 打进包
- [ ] 只发 Setup：无 portable、无 `sidecar/dictionaries`、无随包常用词库（`resources/dictionaries/ja-zh-thesaurus` 必须不存在）；Tomoshi 为唯一可选词典，NSIS 全新安装页与应用内更新页默认不勾选；旧版/静默更新不自动安装 Tomoshi；已安装 Tomoshi 时跳过提示
- [ ] 干净环境安装/启动一次

## 5. 发布节奏

- [ ] **Windows Release**：tag 只触发 Windows workflow；`docs/release-evidence.json` 决定 prerelease/latest；Windows 包必须构建
- [ ] `docs/release-evidence.json` 版本与 `APP_VERSION` 一致；latest 时 `p0_latest_ready=true` 且 P0 evidence 全 pass
- [ ] minor/major 仍按完整冒烟执行
- [ ] Release notes 明列未覆盖的真机项
- [ ] Release body 由 `scripts/release_notes.py` 从 evidence 与构建出的 Setup 生成；含 `## 更新摘要`（应用内更新弹窗读取）；`notes` 使用 Markdown 列表排版、不含 `## ` 标题；P0 证据明细折叠展示
- [ ] 不在 GitHub 页面手改生成的 Release body；如需修正，改 evidence/生成器并重跑；紧急手改也必须保留 `installer:` checksum 行
- [ ] 生成 body 使用 UTF-8；发布前检查中文无乱码
- [ ] force push 同版本 tag 后重新下载/校验资产，并重跑 tag workflow 重新生成 body；size/SHA256 必须与资产一致
- [ ] 更新说明中的未覆盖真机项与实际 SMOKE_RESULTS 一致

## 5.1 macOS（暂停）

- [ ] 本轮 macOS 包不打；macOS 贡献者暂停，不等待 macOS 回执
- [ ] 不在本仓库添加 `offline / macOS` 或 `build-mac` job；恢复时另评审
- [ ] 没有 macOS 包不影响 Windows 正式 release


## 6. 合规

- [ ] `CONTRIBUTING.md` 红线未被违反（只走 memoQ 公开 API / 页面状态）
- [ ] 隐私声明与部署安全说明已更新
- [ ] 没有新增遥测、上传或自动下载行为

## 7. Electron/Chromium 升级专项（本次发布升级 Electron 时必跑）

> 背景：30.5.1 → 45.5.0 升级后，旧 profile 的 cookie 让登录永远 400、页面显示“服务器不可用”。详见 `docs/AGENT_CHECKLIST.md` 第 10 节。

- [ ] 干净会话登录：`SERAPI_ISOLATED_PROFILE=1` 下 `POST .../login/api/account/login` 返回 200
- [ ] 旧 profile 自动迁移：启动日志出现 `[serapi] profile migration:`，迁移后正常登录 200，且主题/Tag 规则/TB 偏好等 localStorage 设置未丢
- [ ] `userData/profile-version.json` 的 `chromiumMajor` 与运行时 Chromium 主版本一致
- [ ] macOS：`bash reset-login.command` 可用；profile 在 `~/Library/Application Support/Serapi`
- [ ] Release notes 写明“升级后可能需要重新登录 memoQ 一次”；`docs/SMOKE.md` E18 已按新版本更新
