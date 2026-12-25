#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Refresh or check the machine-owned fact blocks in governance docs.

The blocks contain only facts that can be recomputed from source files.  The
surrounding prose remains hand-written; this is deliberately not a docs
generator.
"""
from __future__ import annotations

import argparse
import importlib.util
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BEGIN = "<!-- BEGIN GENERATED:workspace-facts -->"
END = "<!-- END GENERATED:workspace-facts -->"
DOC_FILES = ("docs/MODULE_GOVERNANCE.md", "CONTEXT_STATE.md")


class SyncError(RuntimeError):
    pass


def _load_json(path: Path) -> dict:
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        raise SyncError(f"cannot read {path}: {exc}") from exc
    if not isinstance(data, dict):
        raise SyncError(f"{path}: expected an object")
    return data


def _graph_modules(data: dict, path: Path) -> list[str]:
    groups = data.get("groups")
    if not isinstance(groups, list):
        raise SyncError(f"{path}: missing groups")
    modules: list[str] = []
    for group in groups:
        values = group.get("modules") if isinstance(group, dict) else None
        if not isinstance(values, list) or not all(isinstance(value, str) for value in values):
            raise SyncError(f"{path}: invalid module list")
        modules.extend(values)
    if len(modules) != len(set(modules)):
        raise SyncError(f"{path}: duplicate modules")
    return modules


def _budget(root: Path) -> int:
    path = root / "tests" / "architecture_budget.py"
    spec = importlib.util.spec_from_file_location("_serapi_architecture_budget", path)
    if spec is None or spec.loader is None:
        raise SyncError(f"cannot load {path}")
    module = importlib.util.module_from_spec(spec)
    try:
        spec.loader.exec_module(module)
        value = module.APP_MAX_LINES
    except (OSError, AttributeError) as exc:
        raise SyncError(f"cannot read APP_MAX_LINES from {path}: {exc}") from exc
    if not isinstance(value, int) or isinstance(value, bool):
        raise SyncError(f"{path}: APP_MAX_LINES must be an integer")
    return value


def collect_facts(root: Path = ROOT) -> dict[str, int]:
    workspace_path = root / "electron" / "workspace" / "module-graph.json"
    bridge_path = root / "bridge" / "module-graph.json"
    owners_path = root / "docs" / "module-owners.json"
    app_path = root / "electron" / "workspace" / "app.js"
    workspace = _graph_modules(_load_json(workspace_path), workspace_path)
    bridge = _graph_modules(_load_json(bridge_path), bridge_path)
    bridge_data = _load_json(bridge_path)
    esm = bridge_data.get("esm")
    if not isinstance(esm, list) or not all(isinstance(value, str) for value in esm):
        raise SyncError(f"{bridge_path}: esm must be a list of module names")
    if not set(esm) <= set(bridge):
        raise SyncError(f"{bridge_path}: esm contains an unregistered module")
    owners = _load_json(owners_path).get("modules")
    if not isinstance(owners, list):
        raise SyncError(f"{owners_path}: missing modules")
    try:
        app_lines = len(app_path.read_text(encoding="utf-8").splitlines())
    except OSError as exc:
        raise SyncError(f"cannot read {app_path}: {exc}") from exc
    return {
        "workspace_modules": len(workspace),
        "app_lines": app_lines,
        "app_budget": _budget(root),
        "bridge_modules": len(bridge),
        "bridge_esm": len(esm),
        "owner_modules": len(owners),
    }


def render_block(facts: dict[str, int]) -> str:
    return "\n".join(
        [
            BEGIN,
            "- `electron/workspace/module-graph.json` 登记 "
            f"**{facts['workspace_modules']}** 个 scripts；`app.js` "
            f"**{facts['app_lines']:,}** 行（预算 **{facts['app_budget']:,}**）；"
            f"bridge **{facts['bridge_esm']}/{facts['bridge_modules']}** 个 ESM 源；"
            f"高风险 owner **{facts['owner_modules']}** 个。",
            END,
        ]
    )


def sync_text(text: str, block: str) -> str:
    lines = text.splitlines()
    starts = [index for index, line in enumerate(lines) if line.strip() == BEGIN]
    ends = [index for index, line in enumerate(lines) if line.strip() == END]
    if len(starts) != 1 or len(ends) != 1 or starts[0] >= ends[0]:
        raise SyncError("block markers must appear exactly once, in order")
    replacement = block.splitlines()
    return "\n".join(lines[: starts[0]] + replacement + lines[ends[0] + 1 :]) + "\n"


def run(root: Path = ROOT, *, write: bool = False) -> list[str]:
    block = render_block(collect_facts(root))
    problems: list[str] = []
    for rel in DOC_FILES:
        path = root / rel
        try:
            original = path.read_text(encoding="utf-8")
        except OSError as exc:
            problems.append(f"{rel}: cannot read: {exc}")
            continue
        try:
            expected = sync_text(original, block)
        except SyncError as exc:
            problems.append(f"{rel}: {exc}")
            continue
        if original == expected:
            continue
        if write:
            path.write_text(expected, encoding="utf-8", newline="\n")
            print(f"SYNC_DOCS: updated {rel}")
        else:
            problems.append(f"{rel}: generated block is out of date; run python scripts/sync_docs.py --write")
    return problems


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="fail if a generated block is stale")
    parser.add_argument("--write", action="store_true", help="rewrite generated blocks in place")
    parser.add_argument("--root", type=Path, default=ROOT)
    args = parser.parse_args(argv)
    if args.check == args.write:
        parser.error("choose exactly one of --check or --write")
    try:
        problems = run(args.root.resolve(), write=args.write)
    except SyncError as exc:
        print(f"SYNC_DOCS: FAIL - {exc}", file=sys.stderr)
        return 1
    if problems:
        for problem in problems:
            print(f"SYNC_DOCS: FAIL - {problem}", file=sys.stderr)
        return 1
    print("SYNC_DOCS: PASS")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
