# Code signing policy

> Last updated: 2026-12-25
> 技术接入步骤见 [SIGNING_SIGNPATH.md](SIGNING_SIGNPATH.md)；申请与审批状态见本文末尾。

Free code signing provided by [SignPath.io](https://about.signpath.io), certificate by [SignPath Foundation](https://signpath.org).

Serapi 是 MIT 许可的 Windows 开源桌面工具，源码与发布构建均在 [Mameko230/serapi](https://github.com/Mameko230/serapi)。

## Signing scope

Only artifacts built by this repository's Windows release workflow from this repository's source are in scope:

- `Serapi.exe` from `electron/dist/win-unpacked/` before packaging;
- `Serapi-Setup-<version>.exe` built by that workflow after `Serapi.exe` is signed.

Upstream OSS libraries included in the installer are not signed as Serapi's own binaries. No binaries from other projects, customer deliverables, or locally modified private builds are submitted under this policy.

## Roles and responsibilities

Role membership follows GitHub repository permissions; a person must be a member of the named permission group before acting in that role. Current membership is the repository's GitHub permission groups (currently the repository owner, [@Mameko230](https://github.com/Mameko230)).

| Role | Member group | Responsibility |
|---|---|---|
| Authors / committers | GitHub collaborators with write access | Make and review source changes through the normal branch/PR process; do not approve their own signing request |
| Reviewers | Maintainers and repository owners | Review proposed changes, especially build scripts, workflow files and release evidence; non-committer changes need a team review |
| Approvers | Repository owners | Manually approve each production signing request after checking scope, build provenance and release evidence |

All role holders must use multi-factor authentication for both GitHub and SignPath access. Adding a role holder does not grant permission to approve a release automatically.

## Release and approval controls

- Production signing requests require manual approval by an Approver for **each release**. A merged PR, passing CI, or a pushed tag is not approval.
- Signing is limited to a clean build from this repository at the reviewed commit. Build scripts and workflow changes receive the same review as application code.
- Signing order is `Serapi.exe` first, then the NSIS installer; the signed inner executable is the one packaged into the installer. See [SIGNING_SIGNPATH.md](SIGNING_SIGNPATH.md).
- Signing tokens and API credentials stay in the SignPath console and GitHub Actions Secrets; never in this repository, release logs or screenshots.
- If a release artifact or signing credential is suspected compromised, production signing stops, the SignPath Foundation is contacted, and the affected certificate/release is handled through its revocation process.
- This policy does not make a release signed by itself. The current application/approval status is recorded below and in [SIGNING_SIGNPATH.md](SIGNING_SIGNPATH.md).

## Privacy

Serapi does not collect telemetry or upload project content. TMs and terms are queried only against the user's own memoQ server; update checks read GitHub's public release feed. Local dictionaries, drafts and personal dictionaries stay on the user's computer. See [README 隐私与安全](https://github.com/Mameko230/serapi#隐私与安全).

## Application status

As of 2026-12-25, SignPath Foundation application approval has **not** been confirmed. No Serapi artifact should be represented as SignPath-signed or Foundation-signed until a real signing receipt exists. The maintained application record is [SIGNING_SIGNPATH.md](SIGNING_SIGNPATH.md).
