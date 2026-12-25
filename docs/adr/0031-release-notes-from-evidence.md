# ADR-0031: Release notes 由 evidence 生成

- Status: accepted
- Owner: maintainer
- Date: 2026-12-25
- Supersedes: none
- Amends: ADR-0007 的 release notes 表述

## Context

`docs/release-evidence.json` 已经决定 release channel 与 P0 门槛，但 Release body 仍以手写 `docs/release/RELEASE_$ver.md` 为底，再由 workflow 追加 channel 与 checksum。2.0.6/2.0.8 曾出现 channel 与 notes 首行互相矛盾的风险；手写版本号、channel 或 evidence 摘要也可能与机器判定脱节。这个问题在发版流程，不在应用运行时。

用户 2026-12-25 批准继续实施其余加固项，并已确认本项按 C 类先写 ADR。决定只改 release 文本的来源与生成入口，不改 channel/P0 判定、不改应用更新器的协议。

## Decision

1. `docs/release-evidence.json` 是 Release body 的机器事实与摘要的唯一来源：`version`、`channel`、`p0_touched`、`p0_latest_ready`、`p0_evidence` 与 `notes` 都由它提供。
2. 新增 `scripts/release_notes.py`：先复用 `scripts/release_channel.validate_evidence()`，再生成完整 UTF-8 body；写入 GitHub 的 `release-body.md` 不再读取手写 `docs/release/RELEASE_$ver.md`。body 固定包含 `## 更新摘要`（应用内更新器按此节读取）、`release-channel: <channel>`、P0 证据表和 `installer:` checksum 行。
3. `installer:` 行由脚本从 tag workflow 刚构建的 `Serapi-Setup-<version>.exe` 计算 size/SHA256；安装包文件名必须与 evidence version 一致。脚本在 evidence/version/installer 不一致或 notes 为空、notes 含 `##` 标题时失败关闭，不生成假 body。
4. workflow 的 channel 判定、prerelease/make_latest 行为、tag/App version 校验和 checksum 格式保持不变。旧的 `docs/release/RELEASE_$ver.md` 只作为历史快照/人读档案，不再驱动 Release body。
5. 本次不改 evidence schema；未来若扩展字段，必须同时改验证器、渲染器与测试。现有 `notes` 必须写成摘要，不内嵌 `##` 小节；详细说明仍可在发布档案和 `UNRELEASED` 中保留。

## Consequences

- 好处：版本号、channel、P0 状态、checksum 和摘要来自一个来源；手改 notes 不再能改变发版机器事实。
- 代价：summary 的格式受 `notes` 约束；旧的详细发布说明文档与最终 Release body 不再是同一份文本。发布前需要看生成的 body，而不是只看手写文档。
- 回滚：revert 实现 PR 可恢复旧 workflow；若仅临时救急，可让 workflow 在失败时阻止 release，不伪造 release body。
- 数据流：只读仓库 evidence 与本地构建产物，只写 `electron/dist/release-body.md`；不新增网络目的地、遥测、项目正文或账号读取。

## Guards

- `tests/test_release_notes.py`：latest/prerelease 变化、notes/证据变化、缺失/错误 version/installer、含 `##` 的 notes fail closed、`## 更新摘要` 可被应用更新器正则提取。
- `tests/test_release_workflow.py`：workflow 必须调用 `release_notes.py`、使用生成 body、不得再读手写 `RELEASE_$ver.md`；保留 channel/version/fetch-depth 等既有守卫。
- `scripts/check_arch.py`：包含 release/notes 与 workflow 守卫。
