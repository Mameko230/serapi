# -*- coding: utf-8 -*-
"""High-risk module ownership/contract guard.

This is intentionally a small structural guard. It does not try to infer
behavior; it checks that the modules we have declared high-risk have an owner,
owned files, tests, smoke coverage, and valid paths. Behavioral tests remain
in each module's own test file.
"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(Path(__file__).resolve().parent))

from architecture_budget import APP_MAX_LINES  # noqa: E402

OWNERS = ROOT / "docs" / "module-owners.json"
GRAPH = ROOT / "electron" / "workspace" / "module-graph.json"
SMOKE = ROOT / "docs" / "SMOKE.md"
APP = ROOT / "electron" / "workspace" / "app.js"

REQUIRED = ("module", "owner", "files", "public", "state", "deps", "tests", "smoke", "p0")
WORKSPACE = ROOT / "electron" / "workspace"


def load_json(path):
    return json.loads(path.read_text(encoding="utf-8"))


def smoke_ids():
    text = SMOKE.read_text(encoding="utf-8")
    return {int(value) for value in re.findall(r"(?m)^##\s+E(\d+)\b", text)}


def main():
    data = load_json(OWNERS)
    graph = load_json(GRAPH)
    assert data.get("version") == 1, "module-owners.json version must be 1"
    modules = data.get("modules") or []
    assert modules, "module-owners.json has no modules"

    graph_files = set()
    for group in graph.get("groups") or []:
        graph_files.update(group.get("modules") or [])
    requires = graph.get("requires") or {}
    smoke = smoke_ids()

    seen_modules = set()
    seen_files = set()
    for entry in modules:
        missing = [key for key in REQUIRED if key not in entry]
        assert not missing, f"{entry.get('module', '?')} missing fields: {missing}"

        module = entry["module"]
        owner = entry["owner"]
        assert isinstance(module, str) and module.strip(), "module name must be non-empty"
        assert module not in seen_modules, f"duplicate module: {module}"
        seen_modules.add(module)
        assert isinstance(owner, str) and owner.strip(), f"{module}: owner must be non-empty"
        assert isinstance(entry["p0"], bool), f"{module}: p0 must be boolean"

        files = entry["files"]
        assert files, f"{module}: no files"
        for rel in files:
            path = ROOT / rel
            assert path.is_file(), f"{module}: missing file {rel}"
            assert rel not in seen_files, f"file owned twice: {rel}"
            seen_files.add(rel)
            if rel.startswith("electron/workspace/"):
                name = rel.rsplit("/", 1)[-1]
                assert name in graph_files, f"{module}: {rel} not in workspace module graph"

        for key in ("public", "tests", "smoke"):
            values = entry[key]
            assert isinstance(values, list) and values, f"{module}: {key} must be a non-empty list"
            for value in values:
                assert isinstance(value, str) and value.strip(), f"{module}: empty {key} value"
        deps = entry["deps"]
        assert isinstance(deps, list), f"{module}: deps must be a list"
        assert all(isinstance(value, str) and value.strip() for value in deps), f"{module}: empty dep"
        state = entry["state"]
        assert isinstance(state, (str, list)), f"{module}: state must be text or a list"
        assert state.strip() if isinstance(state, str) else state, f"{module}: state is empty"

        for test in entry["tests"]:
            assert (ROOT / test).is_file(), f"{module}: missing test {test}"

        for item in entry["smoke"]:
            match = re.fullmatch(r"E(\d+)", item)
            assert match, f"{module}: smoke id must be E<number>: {item}"
            assert int(match.group(1)) in smoke, f"{module}: smoke {item} has no docs/SMOKE.md section"

        if module == "app":
            raise AssertionError("app.js must not be declared as an owner module")

    # app.js is the composition root; it may only get smaller.
    app_lines = len(APP.read_text(encoding="utf-8").splitlines())
    assert app_lines <= APP_MAX_LINES, (
        f"app.js {app_lines} lines exceeds composition-root budget {APP_MAX_LINES}; "
        "move business logic to an owner module instead of raising the cap"
    )

    # No non-app workspace module may depend on app.js.
    for module, deps in requires.items():
        if module == "app.js":
            continue
        assert "app.js" not in deps, f"{module} must not require app.js"

    print(f"MODULE_CONTRACT_TEST: PASS ({len(modules)} modules, app={app_lines})")


if __name__ == "__main__":
    main()
