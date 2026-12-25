# -*- coding: utf-8 -*-
"""Policy guard for the public code-signing statement."""
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
POLICY = ROOT / "docs" / "release" / "CODE_SIGNING_POLICY.md"
README = ROOT / "README.md"
SIGNING = ROOT / "docs" / "release" / "SIGNING_SIGNPATH.md"


def main() -> int:
    text = POLICY.read_text(encoding="utf-8")
    for marker in (
        "# Code signing policy",
        "Free code signing provided by [SignPath.io]",
        "certificate by [SignPath Foundation]",
        "Authors / committers",
        "Reviewers",
        "Approvers",
        "multi-factor authentication",
        "each release",
        "Manually approve",
        "## Privacy",
        "has **not** been confirmed",
    ):
        assert marker in text, f"signing policy missing {marker!r}"
    assert "CODE_SIGNING_POLICY.md" in README.read_text(encoding="utf-8")
    assert "Code signing policy" in README.read_text(encoding="utf-8")
    assert "CODE_SIGNING_POLICY.md" in SIGNING.read_text(encoding="utf-8")
    print("SIGNING_POLICY_TEST: PASS")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
