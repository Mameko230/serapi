# -*- coding: utf-8 -*-
"""Bridge load graph: one ordered manifest, one explicit group map."""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
scripts = json.loads((ROOT / "electron" / "bridge-scripts.json").read_text(encoding="utf-8"))["scripts"]
graph = json.loads((ROOT / "bridge" / "module-graph.json").read_text(encoding="utf-8"))
flat = []
seen = set()
for group in graph.get("groups") or []:
    assert group.get("name"), group
    assert group.get("modules"), group
    for name in group["modules"]:
        assert name not in seen, f"duplicate bridge module: {name}"
        seen.add(name)
        flat.append(name)
assert flat == scripts, "bridge module graph must exactly match bridge-scripts.json order"
assert flat[-1] == "bridge.js", "bridge.js is the entry and must load last"
for name in flat:
    assert (ROOT / "bridge" / name).exists(), name
index = {name: i for i, name in enumerate(flat)}
for name, requires in (graph.get("requires") or {}).items():
    assert name in index, f"unknown dependent module: {name}"
    for dependency in requires:
        assert dependency in index, f"unknown dependency: {dependency}"
        assert index[dependency] < index[name], f"{dependency} must load before {name}"
esm = graph.get("esm") or []
for name in esm:
    assert name in index, f"unknown esm module: {name}"
    assert name != "bridge.js", "entry cannot be marked esm before the bundler exists"
exports = graph.get("exports") or {}
for name, global_name in exports.items():
    assert name in index, f"unknown exported module: {name}"
    assert isinstance(global_name, str) and global_name.startswith("__md") or global_name == "serapiT", f"invalid export global: {name}"
print("BRIDGE_GRAPH_TEST: PASS", len(flat))
