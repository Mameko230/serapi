# Windows Release 与 macOS 暂停规则

> 建立于 2026-11-30；2026-12-02 起 Windows 直接发正式 Release。此文件给维护者和贡献者 agent 共用；如果与旧文档冲突，以本文件为准。

## Windows 发版

1. `vX.Y.Z` tag 只触发 `.github/workflows/release.yml`，runner 固定 `windows-latest`；
2. Release channel 由 `docs/release-evidence.json` 决定（从 `docs/RELEASE_EVIDENCE.example.json` 复制）：
   - `channel: latest`：要求 `p0_latest_ready=true`；若 `p0_touched=true`，列出的 P0 evidence 必须全部 `pass`；
   - `channel: prerelease`：P0 真机未复测时使用，`make_latest=false`；
   - workflow 调 `scripts/release_channel.py`，不再硬编码 latest；
3. **Windows Setup 必须构建**，由 tag 触发的 workflow 构建并上传；本地也可构建用于冒烟/校验；不再构建 portable；
4. 必须更新 `docs/release-evidence.json`（含 `notes`）；发版准备优先用 `scripts/release_prepare.py --check` / `--write` 从 `docs/UNRELEASED.md` 的 `## 发布摘要` 同步版本单源/package/evidence/CHANGELOG（默认 dry-run，不提交/tag）；最终 Release body 由 `scripts/release_notes.py` 从 evidence 与构建出的 Setup 生成，`## 更新摘要` 同时供应用内更新弹窗读取；不再用手写 `docs/release/RELEASE_$ver.md` 作为正文输入；
5. 仍需 L0 全量测试 + Electron contracts 通过。

## macOS：暂停

1. 不在本仓库增加 `offline / macOS`、`build-mac` 或 macOS runner；
2. 本轮及后续一段时间 **macOS 包不打**，不等待 macOS 回执；
3. macOS 贡献者暂停贡献，不阻塞 Windows 正式 release；
4. 恢复时另开规则和 workflow 评审，不沿用旧的 Prerelease 等待逻辑。

## 当前轮次

- Windows 包要打：只构建 Setup，或由 tag 触发的 Windows workflow 构建；
- macOS 包本轮不打：不等待、不补传 macOS artifact；
- Release channel 由 evidence 决定；P0 未真机复测发 prerelease，不因缺少 macOS 包而阻塞。

## 检查点

- [ ] tag 只触发 Windows workflow，没有 mac job
- [ ] `docs/release-evidence.json` 的 channel 与 workflow 输出一致
- [ ] channel=latest 时 P0 evidence 全部 pass；否则发 prerelease
- [ ] 本机没有把 dist/vendor 产物提交进仓库
- [ ] workflow 生成的 Release body 含 `## 更新摘要`，其内容来自 `release-evidence.json.notes`
