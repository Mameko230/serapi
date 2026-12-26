#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Unified architecture gate.

This is intentionally a wrapper, not a second implementation of the existing
guards. It validates the governance files and then runs the small, fast
architecture/packaging/platform/release checks. The full behavior suite and
Electron contracts remain separate commands.
"""
from __future__ import annotations

import json
import os
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ADR_DIR = ROOT / "docs" / "adr"

REQUIRED = [
    "ARCHITECTURE.md",
    "CONTEXT_STATE.md",
    "AGENTS.md",
    "docs/adr/README.md",
    "docs/adr/0001-canonical-tag-model.md",
    "docs/adr/0002-workspace-store-and-gates.md",
    "docs/adr/0003-retire-legacy-editor.md",
    "docs/adr/0004-persistence-schema-versions.md",
    "docs/MODULE_GOVERNANCE.md",
    "docs/MODULE_OWNERSHIP.md",
    "docs/AGENT_PROTOCOL.md",
    "docs/module-owners.json",
    "docs/FONT_AUDIT.md",
    "scripts/check_pr_metadata.py",
    ".github/CODEOWNERS",
    ".github/pull_request_template.md",
    "scripts/check_arch.py",
]

FAST_CHECKS = [
    "tests/test_governance.py",
    "tests/test_docs_taxonomy.py",
    "tests/test_documentation_closure.py",
    "tests/test_architecture_limits.py",
    "tests/test_workspace_graph.py",
    "tests/test_module_contract.py",
    "tests/test_style_modules.py",
    "tests/test_bridge_graph.py",
    "tests/test_sync_docs.py",
    "tests/test_dependency_policy.py",
    "tests/test_platform_guards.py",
    "tests/test_packaging.py",
    "tests/test_release_workflow.py",
    "tests/test_release_notes.py",
    "tests/test_signing_policy.py",
    "tests/test_smoke_matrix.py",
]


def fail(message: str) -> None:
    print(f"CHECK_ARCH: FAIL - {message}")
    raise SystemExit(1)


def check_files() -> None:
    for rel in REQUIRED:
        if not (ROOT / rel).is_file():
            fail(f"missing governance file: {rel}")


def check_adrs() -> None:
    adrs = sorted(ADR_DIR.glob("[0-9][0-9][0-9][0-9]-*.md"))
    if not adrs:
        fail("docs/adr has no numbered ADR")
    for path in adrs:
        text = path.read_text(encoding="utf-8")
        if not re.search(r"^- Status:\s*(proposed|accepted|deprecated|superseded)\s*$", text, re.M):
            fail(f"{path.name}: missing valid Status")
        if not re.search(r"^- Owner:\s*\S+", text, re.M):
            fail(f"{path.name}: missing Owner")
        if "## Guards" not in text:
            fail(f"{path.name}: missing Guards section")
    print(f"CHECK_ARCH: ADR OK ({len(adrs)})")


def check_redlines() -> None:
    architecture = (ROOT / "ARCHITECTURE.md").read_text(encoding="utf-8")
    for marker in ("P0-01", "P0-09", "Canonical", "ADR", "check_arch"):
        if marker not in architecture:
            fail(f"ARCHITECTURE.md missing {marker!r}")
    agents = (ROOT / "AGENTS.md").read_text(encoding="utf-8")
    for marker in ("A 类", "B 类", "C 类", "scripts/check_arch.py"):
        if marker not in agents:
            fail(f"AGENTS.md missing {marker!r}")
    allow = ROOT / "electron" / "engine-api-allowlist.json"
    try:
        json.loads(allow.read_text(encoding="utf-8"))
    except Exception as exc:
        fail(f"engine-api-allowlist.json is not valid JSON: {exc}")


def check_retired_modules() -> None:
    for rel in ("bridge/old_editor.js", "bridge/old_rows.js", "bridge/row_list_old.js"):
        if (ROOT / rel).exists():
            fail(f"retired module reappeared: {rel}")


def run_checks() -> None:
    env = dict(os.environ)
    env["PYTHONIOENCODING"] = "utf-8"
    for rel in FAST_CHECKS:
        print(f"CHECK_ARCH: run {rel}")
        result = subprocess.run(
            [sys.executable, str(ROOT / rel)],
            cwd=str(ROOT), env=env, text=True, encoding="utf-8", errors="replace",
        )
        if result.returncode != 0:
            fail(f"{rel} exited {result.returncode}")


def main() -> int:
    check_files()
    check_adrs()
    check_redlines()
    check_retired_modules()
    if "--no-tests" not in sys.argv:
        run_checks()
    print("CHECK_ARCH: PASS")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
