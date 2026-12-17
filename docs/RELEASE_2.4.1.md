# Serapi 2.4.1（预发布 / Prerelease）

Windows x64 **预发布版**。channel=`prerelease`，不替代稳定版通道；本版是 E306–E309 的小修复版本，用于安装版复测，Setup 完整 P0 矩阵与物理 IME 回执仍待补充。macOS 本轮暂停，不包含 macOS 包。

## 更新摘要

- **真实 IME 吞字修复**：输入法上屏后的文字先收编进编辑器模型；Enter/行合并/删除等结构编辑前不再用旧模型回退，Enter 建行使用干净 token 文本（E306）。
- **深段启动首屏修复**：记忆深段启动时不再先闪出首窗口；目标块提前预取，不再等待 `listRows` 的暂态 total 变权威（E307）。
- **标点分类修复**：全角拉丁字母/数字、CJK 文字标记和非标点符号不再被当作标点；全角字母/数字不再被转换提示转半角（E308）。
- **全角拉丁字体归属修复**：全角拉丁字母/数字进入 Latin 字体 run；全角标点与半角片假名仍使用 CJK 字体（E309）。

## 重点变化

### IME 上屏收编（E306）

- Chromium 最终 composition `input` 在 `compositionend` 前且 `isComposing=true`；`editor-input` 不再只清组合状态，而是在 `compositionend` 先执行 DOM→model 的 `commit`，并置 `_dirty/_userEdited/_localEditSeq`。
- Enter 建行、行合并、结构化删除前先 flush；编辑器处于 IME 组合中时，快捷键与行编辑让给输入法。Enter 建行的 before/after 文本改用干净 token→runs 投影，不带 Tag 徽章。
- dev CDP 合成验证：修复前上屏后换行会回退丢字，修复后保留；用户初步反馈 E306 已修复（不替代安装版回执）。

### 深段启动首屏（E307）

- boot 在 `restoreRememberedRow` 完成前隐藏工作区，避免先绘制首窗口再跳到记忆段；目标块在快照后提前并行预取，不等暂态 total，目标 key 校验通过后才扩展暂态脚手架。
- 预取复用既有内存虚拟块缓存，不新增持久内容缓存、localStorage key 或网络目的地；失败回落 E302 pending restore。
- dev 三次重载：改前首次可见是首窗口，改后首次可见即记忆段附近；目标可见时延与改前同量级，主要收益是消除错误首屏。

### 标点与字体分类（E308/E309）

- E308：`punctKind` 不再按 U+FF01–U+FF5E / U+3000–U+303F 整块判定；`punctReplacement` 不再把被误分类的全角字母/数字转半角。实际全角标点仍正常高亮/转换；用户截图里 `P.S.` 的绿色 `S` 属于选区记忆，不改选区记忆。
- E309：`splitScriptRuns` 先识别全角拉丁字母/数字，再判断宽泛 CJK 块；半角片假名与全角标点仍归 CJK。
- 用户初步反馈 E308、E309 未见问题（不替代安装版目检）。

## 验证

- 离线门禁：`python tests/run_all.py --full` 153/153；`python scripts/check_arch.py` PASS；Electron contracts 12/12 PASS。
- dev 证据：E306 CDP 合成上屏→换行；E307 三次页面重载首屏探针；E308/E309 模块运行时分类探针。详见 `docs/SMOKE_RESULTS.md` 与 `docs/SMOKE.md` E306–E309。
- 用户初步反馈：E306 已修复，E308/E309 未见问题；E307 与安装版全项仍待本版复测。
- P0：E306 触及 P0-03 编辑器内容收编不变量；离线守卫通过，但安装版物理 IME 与 E306/E307/E308/E309 的 Setup 复测尚未做，`docs/release-evidence.json` 记 `channel=prerelease`、`p0_latest_ready=false`。本 patch 未重跑 Setup 完整 P0 矩阵与 N1–N24，不得把 dev/初步反馈当安装版通过。

## 数据流向

- E306 只读写当前编辑器 DOM 与内存 model，沿用既有草稿与用户显式保存路径；不自动写回。
- E307 通过既有 `windowRows`/`workspace.normalize` 读取目标块并写入内存虚拟块缓存，不新增网络目的地或持久文件/localStorage。
- E308/E309 只做字符分类与字体 run 判定，不读取或发送项目数据。
- 本版未新增遥测、第三方 API、自动上传或日志中的正文/敏感字段。

## 未覆盖与已知边界

- 本版是 patch prerelease；Setup 安装版上的 E306 物理 IME、E307 冷/热启动与首屏、E308/E309 标点/字体目检待用户复测。
- E307 的 Engine 未就绪空分支冷启动仍走既有 home/自动恢复路径，需一并复核。
- 既有 P0 partial 项（只读/跟踪修改权限、写入失败后的切走恢复/草稿持久化、安装版确认状态稳定等）未在本 patch 重跑。
- macOS 产物本轮不构建、不等待。

## 安装包

- Windows Setup 由 `v2.4.1` tag 触发的 Windows workflow 构建；资产文件名、大小、SHA256 由 Release 自动附加。本轮 channel 为 prerelease。
