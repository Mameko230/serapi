# -*- coding: utf-8 -*-
"""Policy guard for pinned dependencies and Dependabot triage groups."""
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PACKAGE = ROOT / "electron" / "package.json"
LOCK = ROOT / "electron" / "package-lock.json"
DEPENDABOT = ROOT / ".github" / "dependabot.yml"
CI = ROOT / ".github" / "workflows" / "ci.yml"
WORKFLOWS = (ROOT / ".github" / "workflows" / "ci.yml", ROOT / ".github" / "workflows" / "release.yml")
EXACT = re.compile(r"^\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?$")


def main() -> int:
    package = json.loads(PACKAGE.read_text(encoding="utf-8"))
    lock = json.loads(LOCK.read_text(encoding="utf-8"))
    for field in ("dependencies", "devDependencies"):
        for name, version in package.get(field, {}).items():
            assert EXACT.fullmatch(version), f"{name}: must be pinned, got {version!r}"
            locked = lock["packages"][""].get(field, {}).get(name)
            assert locked == version, f"{name}: lockfile root spec {locked!r} != {version!r}"
    for name in ("electron-builder", "ws"):
        assert name in package.get("devDependencies", {}) or name in package.get("dependencies", {})

    text = DEPENDABOT.read_text(encoding="utf-8")
    for marker in (
        "version: 2",
        "package-ecosystem: npm",
        "directory: /electron",
        "package-ecosystem: github-actions",
        "electron-builder:",
        "ws:",
        "dev-minor-patch:",
        "actions-minor-patch:",
        "interval: weekly",
    ):
        assert marker in text, f"dependabot.yml missing {marker!r}"
    assert "automerge" not in text.lower(), "dependency updates must stay manual"
    assert "npm audit --omit=dev --audit-level=high" in CI.read_text(encoding="utf-8"), \
        "ci.yml must run the runtime-only npm audit"
    for workflow in WORKFLOWS:
        for action in re.findall(r"uses:\s+([^\s#]+)", workflow.read_text(encoding="utf-8")):
            assert re.search(r"@[0-9a-f]{40}$", action), f"{workflow.name}: action is not SHA-pinned: {action}"
    print("DEPENDENCY_POLICY_TEST: PASS")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
