# ADR-0007: Release channel 与 P0 真机证据绑定

- Status: accepted
- Owner: maintainer
- Date: 2026-12-08
- Supersedes: none

## Context

Windows release workflow 目前固定 `prerelease: false` / `make_latest: true`，而 P0 写回/确认/状态等仍可能只有离线守卫、没有真机回执。2.3.0 就是在 P0 真机未全部复测时直接发布 latest，发现问题后只能用 2.3.1 人工补救。

release notes 的诚实披露不足以阻止“P0 已改但真机未验却 latest”的路径；需要让流程本身读取发布证据并选择 release channel。

## Decision

- 每个正式发布必须提交 `docs/release-evidence.json`（从 `docs/RELEASE_EVIDENCE.example.json` 复制并填写）。
- evidence 是发布通道的单一来源，不是 release notes 的替代：
  - `version` 必须等于 `APP_VERSION`；
  - `channel` 只能是 `prerelease` 或 `latest`；
  - `p0_touched` 表示是否触碰 P0 写回/确认/状态/权限/Tag canonical/存储语义；
  - `p0_latest_ready` 表示本轮是否具备 latest 条件；
  - `p0_evidence` 列出本轮涉及的 P0 编号、离线/真机状态和 SMOKE 编号。
- tag workflow 在构建前运行 `scripts/release_channel.py`：
  - `prerelease`：`prerelease=true`、`make_latest=false`；
  - `latest`：要求 `p0_latest_ready=true`；若 `p0_touched=true`，所有列出的 P0 evidence 必须为 `pass`；
  - 若 evidence 声明 `p0_touched=false`，但相对上一 tag 改动命中 P0 敏感路径（write/confirm/row API、main 权限路径等），直接失败。
- workflow 用脚本输出驱动 `softprops/action-gh-release`，不再硬编码 `prerelease: false` / `make_latest: true`。
- 没有真机结果时：P0 项只能填 `pending`，`p0_latest_ready=false`，发布通道只能 `prerelease`。

## Consequences

- 正式 latest 发布需要提交并 review evidence，发布前多一个文件更新步骤；
- prerelease/latest 不再靠 release notes 或人工记忆；
- 已经存在的 P0 待真机项不会永久阻塞非 P0 的 latest：非 P0 轮次可声明 `p0_touched=false` 并披露既有待真机项；
- 触碰 P0 但真机未回的轮次会发 prerelease，用户不会被自动更新到未验证高风险版本；
- 人工谎填 `pass` 仍无法被机器证明，但会被 release review 和 `docs/P0_GUARD_INDEX.md` 记录约束。

## Guards

- `scripts/release_channel.py`
- `tests/test_release_channel.py`
- `tests/test_release_workflow.py`
- `docs/RELEASE_EVIDENCE.example.json`
- `docs/RELEASE_CHECKLIST.md` 3.2 / 5
- `docs/RELEASE_WINDOWS_PRERELEASE.md`
