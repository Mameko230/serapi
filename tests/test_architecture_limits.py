# -*- coding: utf-8 -*-
"""结构回归：bridge.js 只增必要逻辑，页面模块必须被 Electron manifest 收录。"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(Path(__file__).resolve().parent))

from architecture_budget import (  # noqa: E402
    APP_MAX_LINES,
    BRIDGE_MAX_LINES,
    WORKSPACE_CONTRACT_MAX_LINES,
)

BRIDGE = ROOT / "bridge" / "bridge.js"
APP = ROOT / "electron" / "workspace" / "app.js"
WORKSPACE_CONTRACT = ROOT / "electron" / "tests" / "workspace-contract.js"

text = BRIDGE.read_text(encoding="utf-8")
lines = len(text.splitlines())
assert lines <= BRIDGE_MAX_LINES, f"bridge.js {lines} lines exceeds {BRIDGE_MAX_LINES}"
app_lines = len(APP.read_text(encoding="utf-8").splitlines())
assert app_lines <= APP_MAX_LINES, f"app.js {app_lines} lines exceeds {APP_MAX_LINES}"
contract_lines = len(WORKSPACE_CONTRACT.read_text(encoding="utf-8").splitlines())
assert contract_lines <= WORKSPACE_CONTRACT_MAX_LINES, (
    f"workspace-contract.js {contract_lines} lines exceeds {WORKSPACE_CONTRACT_MAX_LINES}")
raw_fetch = len(re.findall(r"(?<!\.)\bfetch\(", text))
assert raw_fetch <= 4, f"bridge.js has {raw_fetch} raw fetch calls; use api_client.js"
assert "fetch(base" not in text and "fetch(packed.base" not in text

manifest = json.loads((ROOT / "electron" / "bridge-scripts.json").read_text(encoding="utf-8"))
for name in manifest.get("scripts") or []:
    assert (ROOT / "bridge" / name).exists(), name
assert (ROOT / "bridge" / "page_rules.json").exists()
assert not (ROOT / "app").exists(), "PyQt6 app/ must be archived"
print("ARCH_LIMITS_TEST: PASS", lines, len(manifest.get("scripts") or []), app_lines, contract_lines)
