# -*- coding: utf-8 -*-
"""Workspace script order and dependency graph contract."""
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
WORKSPACE = ROOT / "electron" / "workspace"
GRAPH = json.loads((WORKSPACE / "module-graph.json").read_text(encoding="utf-8"))
HTML = (WORKSPACE / "index.html").read_text(encoding="utf-8")

listed = []
for group in GRAPH.get("groups") or []:
    listed.extend(group.get("modules") or [])
assert listed, "workspace module graph is empty"
assert len(listed) == len(set(listed)), "workspace module graph has duplicates"
for name in listed:
    assert (WORKSPACE / name).is_file(), f"missing workspace module: {name}"

html_order = re.findall(r'<script src="([^"]+)"', HTML)
assert html_order == listed, (
    "index.html script order must match module-graph.json\n"
    f"index: {html_order}\ngraph: {listed}"
)

position = {name: index for index, name in enumerate(listed)}
for name, requires in (GRAPH.get("requires") or {}).items():
    assert name in position, f"requires references unknown module: {name}"
    for dep in requires:
        assert dep in position, f"{name} requires unknown module: {dep}"
        assert position[dep] < position[name], f"{name} loaded before dependency {dep}"

print(f"WORKSPACE_GRAPH_TEST: PASS ({len(listed)} scripts)")
