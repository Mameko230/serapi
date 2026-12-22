# -*- coding: utf-8 -*-
"""E335: app.js is the composition root. New functions there must be one-line
delegates; legacy business functions are frozen in an explicit shrink-only
allowlist. New behavior belongs in an owner module and is wired from app.js.
"""
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
APP = ROOT / "electron" / "workspace" / "app.js"
BASELINE = ROOT / "tests" / "app_wiring_allowlist.json"


def scan_functions(text):
    lines = text.splitlines()
    found = {}
    for index, line in enumerate(lines):
        match = re.match(r"^(?:async\s+)?function\s+([A-Za-z0-9_$]+)\s*\(", line)
        if not match:
            continue
        name = match.group(1)
        if re.search(r"\}\s*$", line.strip()) and index + 1 < len(lines) and not lines[index + 1].startswith((" ", "\t")):
            span = 1
        else:
            end = index + 1
            while end < len(lines) and lines[end] != "}":
                end += 1
            assert end < len(lines), f"unterminated top-level function {name}"
            span = end - index + 1
        assert name not in found, f"duplicate top-level function {name}"
        found[name] = span
    return found


def is_one_line_delegate(line, name):
    pattern = (
        r"^(?:async\s+)?function\s+" + re.escape(name)
        + r"\([^)]*\)\s*\{\s*return\s+[A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)*"
        + r"(?:\([^;{}]*\))?;\s*\}\s*$"
    )
    return bool(re.match(pattern, line))


def main():
    lines = APP.read_text(encoding="utf-8").splitlines()
    actual = scan_functions("\n".join(lines))
    baseline = json.loads(BASELINE.read_text(encoding="utf-8"))

    missing = sorted(set(baseline) - set(actual))
    assert not missing, (
        "extracted app.js functions were removed; shrink tests/app_wiring_allowlist.json: "
        + ", ".join(missing)
    )

    added = sorted(set(actual) - set(baseline))
    for name in added:
        line = next(x for x in lines if re.match(r"^(?:async\s+)?function\s+" + re.escape(name) + r"\s*\(", x))
        assert actual[name] == 1 and is_one_line_delegate(line, name), (
            f"new app.js function {name} is not a one-line delegate; put behavior in an owner module "
            "and only wire it from app.js"
        )

    grown = [name for name in actual if name in baseline and actual[name] > baseline[name]]
    assert not grown, (
        "legacy app.js functions grew (move new behavior to an owner module): "
        + ", ".join(f"{name} {baseline[name]}->{actual[name]}" for name in sorted(grown))
    )

    print(f"APP_WIRING_ONLY_TEST: PASS ({len(actual)} functions, {len(added)} new one-line delegates)")


if __name__ == "__main__":
    main()
