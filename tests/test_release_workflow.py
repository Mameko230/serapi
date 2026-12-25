# -*- coding: utf-8 -*-
"""发布流水线守卫：Windows-only；release channel 由 evidence 决定。

策略：tag 触发的 release 只构建 Windows 产物；`docs/release-evidence.json`
决定 prerelease/latest，P0 真机未复测时只能是 prerelease。
macOS 不在本仓库的 GitHub runner 上跑，当前阶段也不等待 macOS 补包。
"""
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
WORKFLOW = ROOT / ".github" / "workflows" / "release.yml"
CI_WORKFLOW = ROOT / ".github" / "workflows" / "ci.yml"


def check(text):
    problems = []
    if "build-mac:" in text:
        problems.append("release.yml 仍包含 build-mac：不应在本仓库跑 macOS 产物")
    if "runs-on: macos" in text or "runs-on: macos-latest" in text:
        problems.append("release.yml 仍使用 macOS runner：本轮 macOS 包不打")
    policy = ROOT / "docs" / "RELEASE_WINDOWS_PRERELEASE.md"
    if not policy.exists():
        problems.append("缺少 Windows Prerelease 规则文档")
    else:
        policy_text = policy.read_text(encoding="utf-8")
        if "Windows Setup 必须构建" not in policy_text:
            problems.append("规则文档没有明确 Windows Setup 必须构建")
        if "macOS 包本轮不打" not in policy_text:
            problems.append("规则文档没有明确本轮 macOS 包不打")
    if "scripts/release_channel.py" not in text:
        problems.append("release workflow 必须调用 release_channel.py")
    if "id: channel" not in text:
        problems.append("release workflow 缺少 channel 输出步骤")
    if "prerelease: ${{ steps.channel.outputs.prerelease == 'true' }}" not in text:
        problems.append("release workflow 的 prerelease 必须由 evidence 决定")
    if "make_latest: ${{ steps.channel.outputs.make_latest }}" not in text:
        problems.append("release workflow 的 make_latest 必须由 evidence 决定")
    if "prerelease: false" in text or "make_latest: true" in text:
        problems.append("release workflow 不应硬编码 latest/prerelease")
    if "fetch-depth: 0" not in text:
        problems.append("release workflow 必须 fetch-depth: 0 以比较上一 tag")
    if "electron/dist/Serapi ${{ env.APP_VERSION }}.exe" in text:
        problems.append("Windows 只发布 Setup，不应再上传 portable")
    if "electron/dist/Serapi-Setup-${{ env.APP_VERSION }}.exe" not in text:
        problems.append("Windows Setup 附件名必须从 APP_VERSION 取")
    if "release_notes.py" not in text:
        problems.append("release workflow 必须调用 scripts/release_notes.py")
    if "..\\scripts\\release_notes.py" not in text:
        problems.append("release workflow 必须从 electron/ 目录调用 release_notes.py")
    if "RELEASE_$ver.md" in text:
        problems.append("release workflow 不能再读取手写 RELEASE_$ver.md 作为发布正文")
    if "dist\\release-body.md" not in text:
        problems.append("release body 必须来自 release_notes.py 生成的 dist/release-body.md")
    if "from release_channel" not in (ROOT / "scripts" / "release_notes.py").read_text(encoding="utf-8"):
        problems.append("release_notes.py 必须复用 release_channel 校验")
    if not re.search(r"\$wanted\s*-ne\s*\$env:APP_VERSION", text):
        problems.append("必须校验 tag 与 APP_VERSION 一致")
    if "npm test" not in text:
        problems.append("release offline gate must run all Electron contracts")

    if "python tests/run_all.py --full" not in text:
        problems.append("release offline gate must run the full test suite")
    if "app\\*.py" in text:
        problems.append("release offline gate still compiles removed PyQt app")

    if not CI_WORKFLOW.exists():
        problems.append("缺少 ci.yml：PR 没有 Windows CI 门禁")
    else:
        ci = CI_WORKFLOW.read_text(encoding="utf-8")
        if "pull_request" not in ci:
            problems.append("ci.yml 没有在 pull_request 上触发")
        if "offline-macos:" in ci:
            problems.append("ci.yml 仍包含 offline-macos：会一直排队且消耗 runner")
        if "npm test" not in ci:
            problems.append("ci.yml 没有跑 Electron 契约")
        for marker in ("pull_request:", "workflow_dispatch:", "offline-windows:",
                       "python tests/run_all.py --full", "npm ci", "contents: read"):
            if marker not in ci:
                problems.append("ci.yml 缺少 " + marker)
        if "windows-latest" not in ci:
            problems.append("ci.yml 缺少 Windows 离线 job")
        if "offline-macos:" in ci:
            problems.append("ci.yml 仍包含 offline-macos，会占用 runner")
    return problems


def main():
    text = WORKFLOW.read_text(encoding="utf-8")
    problems = check(text)
    if problems:
        for p in problems:
            print("RELEASE_WORKFLOW: FAIL -", p)
        return 1
    print("RELEASE_WORKFLOW: PASS")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
