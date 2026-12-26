# -*- coding: utf-8 -*-
"""Behavior guard for the generated governance fact blocks."""
import importlib.util
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SCRIPT = ROOT / "scripts" / "sync_docs.py"
TMP_ROOT = ROOT / ".dev-runtime" / "test-sync-docs"
spec = importlib.util.spec_from_file_location("_serapi_sync_docs", SCRIPT)
sync_docs = importlib.util.module_from_spec(spec)
spec.loader.exec_module(sync_docs)


def run_cli(flag: str) -> subprocess.CompletedProcess:
    return subprocess.run(
        [sys.executable, str(SCRIPT), flag],
        text=True,
        encoding="utf-8",
        errors="replace",
        capture_output=True,
    )


def main() -> int:
    current = run_cli("--check")
    assert current.returncode == 0, current.stderr or current.stdout
    assert "SYNC_DOCS: PASS" in current.stdout
    facts = sync_docs.collect_facts(ROOT)
    for key in (
        "workspace_modules",
        "app_lines",
        "app_budget",
        "bridge_modules",
        "bridge_esm",
        "owner_modules",
    ):
        assert isinstance(facts[key], int) and facts[key] > 0, (key, facts[key])
    assert facts["bridge_esm"] <= facts["bridge_modules"]
    block = sync_docs.render_block(facts)
    TMP_ROOT.mkdir(parents=True, exist_ok=True)
    docs = (TMP_ROOT / "a.md", TMP_ROOT / "b.md")
    original_docs = sync_docs.DOC_FILES
    try:
        for rel, doc in zip(original_docs, docs):
            shutil.copyfile(ROOT / rel, doc)
        sync_docs.DOC_FILES = tuple(str(doc) for doc in docs)
        assert not sync_docs.run(ROOT), "copied docs must pass before mutation"
        original = docs[0].read_text(encoding="utf-8")
        first_bullet = next(line for line in block.splitlines() if line.startswith("- "))
        # Change a machine-owned number; --check must report drift, not repair it.
        wrong_bullet = first_bullet.replace(
            f"**{facts['workspace_modules']}**", "**999**", 1
        )
        assert wrong_bullet != first_bullet
        docs[0].write_text(original.replace(first_bullet, wrong_bullet, 1), encoding="utf-8")
        drift = sync_docs.run(ROOT)
        assert any("out of date" in problem for problem in drift), "hand-edited block must fail"

        docs[0].write_text(original.replace(sync_docs.BEGIN, "", 1), encoding="utf-8")
        missing = sync_docs.run(ROOT)
        assert any("block markers" in problem for problem in missing), "missing marker must fail closed"
    finally:
        sync_docs.DOC_FILES = original_docs
        for doc in docs:
            doc.unlink(missing_ok=True)

    print("SYNC_DOCS_TEST: PASS")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
