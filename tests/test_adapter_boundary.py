"""ADR-0025 phase 1: private memoQ React/ProseMirror/DOM access cannot grow.

The baseline is a migration ledger: extraction phases may lower a count, but
adding a new file or raising an existing count requires an explicit ADR-0025
review. This is intentionally a static guard, not a claim that extraction is
complete.
"""
import json
import pathlib
import re

ROOT = pathlib.Path(__file__).resolve().parents[1]
PATTERN = re.compile(r"__reactFiber\$|__reactProps\$|pmViewDesc|div\.ProseMirror|querySelector(?:All)?\(")
baseline = json.loads((ROOT / "tests" / "adapter-access-baseline.json").read_text(encoding="utf-8"))
actual = {}
for path in sorted((ROOT / "bridge").glob("*.js")):
    if path.name == "bundle.js":
        continue
    count = len(PATTERN.findall(path.read_text(encoding="utf-8", errors="replace")))
    if count:
        actual[path.name] = count
for name, count in actual.items():
    assert name in baseline["files"], f"new private memoQ access file not in ADR-0025 baseline: {name}"
    assert count <= baseline["files"][name], f"private memoQ access grew in {name}: {count} > {baseline['files'][name]}"
assert sum(actual.values()) <= baseline["total"]
PRIVATE = re.compile(r"__reactFiber\$|__reactProps\$|pmViewDesc|div\.ProseMirror")
for path in sorted((ROOT / "bridge").glob("*.js")):
    if path.name in ("bundle.js", "adapter_dom.js"):
        continue
    assert not PRIVATE.search(path.read_text(encoding="utf-8", errors="replace")), f"private memoQ token outside adapter_dom.js: {path.name}"
print("ADAPTER_BOUNDARY_TEST: PASS (ADR-0025 inventory baseline; extraction still staged)")
