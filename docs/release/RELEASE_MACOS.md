# macOS 验证（暂停）

> **当前状态：暂停。** 本文的打包、回执、promote/upload 步骤仅作为恢复 macOS 发布后的历史流程参考；暂停期间不要执行。当前发布门禁以 `RELEASE_WINDOWS_PRERELEASE.md` / `RELEASE_CHECKLIST.md` 为准。

> **2026-12-02 起暂停**：Windows 直接发正式 release，不再等待 macOS 回执；macOS 贡献者暂停，恢复前不要按本文件构建/上传。

> 目的：macOS 不再占用本仓库的 GitHub runner；Windows CI 保持必需，macOS 由贡献者在本机验证。

## 1. 打 tag 后发生什么

- `v*` tag 触发 `.github/workflows/release.yml`；
- workflow **只构建 Windows Setup**；
- macOS 发布暂停；恢复时 Release channel 仍由 `docs/release-evidence.json` 决定，不直接假定 latest；
- 不再运行 `build-mac`，不需要 macOS runner。

## 2. 贡献者 macOS 验证

贡献者需要一台 macOS 机器，以及 Node 22、Python 3.14 + PyInstaller（或使用仓库指定的侧车构建环境）。

```bash
git clone https://github.com/Mameko230/serapi.git
cd serapi
git checkout vX.Y.Z          # 使用本次 Prerelease 的 tag/commit
cd electron
npm ci
npm test                    # 宿主/平台/打包/错误码/i18n 契约
npm run dist:mac            # 构建 dmg + zip；未签名时右键打开
```

回到仓库根目录，至少验证：

```bash
python tests/run_all.py --full
python scripts/check_i18n.py
```

然后在 macOS 上打开构建出的 dmg/zip，按 [docs/SMOKE.md](../SMOKE.md) 的 macOS 项（M1–M8）做最少冒烟：

- 启动、单实例、托盘/菜单栏；
- 登录、打开文档、读取段；
- 写回、确认；
- 重启后登录态（如本轮涉及 cookie/登录）；
- 主题/背景不变；
- 如有 i18n 改动，切换 `SERAPI_LOCALE=en` 看主要界面。

## 3. 回执格式

贡献者在 PR 或 Release 下回复：

```text
macOS 验证回执
- commit/tag:
- macOS 版本 / 架构:
- npm test: PASS/FAIL
- npm run dist:mac: PASS/FAIL（产物路径）
- python tests/run_all.py --full: PASS/FAIL
- 冒烟 M1–M8: PASS/FAIL，失败项：
- 备注（未签名/Gatekeeper/其他）:
```

不得附带真实项目 URL/GUID/正文/截图。恢复 macOS 发布后，只要一项 FAIL 就不要 promote 为 latest，先修再重跑；当前暂停期间不执行 release 操作。

## 4. 维护者 promote（仅恢复 macOS 发布后适用）

确认回执后，在 GitHub 上把同一 Release 取消 Prerelease 并设为 latest，或使用：

```bash
gh release edit vX.Y.Z --prerelease=false --latest
```

如果贡献者构建了 macOS dmg/zip，可由贡献者提供文件，维护者手动上传：

```bash
gh release upload vX.Y.Z path/to/Serapi-X.Y.Z-arm64-mac.dmg --clobber
gh release upload vX.Y.Z path/to/Serapi-X.Y.Z-arm64-mac.zip --clobber
```

macOS 产物按贡献者实际架构命名；没有 Mac 构建时保持 Windows-only latest，不要伪造产物。

## 5. 边界

- 本仓库 `ci.yml` 只要求 `offline / Windows`；
- 不在本仓库添加 `offline / macOS` 或 `build-mac` job；
- 未来有稳定的 self-hosted macOS runner，再另开 `workflow_dispatch` 工作流，不要直接塞回 PR CI；
- 恢复 macOS 发布后，稳定版判定 = Windows CI 通过 + 本轮改动面 Windows 真机验证 + 贡献者 macOS 回执（涉及 macOS 时）。当前暂停期间不要求 macOS 回执。
