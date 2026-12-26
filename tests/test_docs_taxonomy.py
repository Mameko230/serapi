"""Documentation taxonomy guard (2026-12-22).

Current ledgers/governance/path-contract files stay at docs/ root; current
design/release specs live in their category directories; history stays in
docs/archive. New root docs must be deliberately added to this guard.
"""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DOCS = ROOT / "docs"
ROOT_ALLOW = {
    "AGENT_CHECKLIST.md", "AGENT_PROTOCOL.md", "BACKLOG.md", "BUGS.md",
    "FEATURE_GUARD_INDEX.md", "FONT_AUDIT.md", "GUARD_STANDARD.md",
    "LIMITATIONS.md", "MODULE_GOVERNANCE.md", "MODULE_OWNERSHIP.md",
    "MUST_DO.md", "P0_GUARD_INDEX.md", "PR_COLLABORATION.md",
    "README.md", "RELEASE_CHECKLIST.md", "RELEASE_EVIDENCE.example.json",
    "RELEASE_WINDOWS_PRERELEASE.md", "release-evidence.json", "SMOKE.md",
    "SMOKE_RESULTS.md", "UNRELEASED.md", "module-owners.json",
}
# After the reorganization these names must only exist under design/.
for moved in ("BRIDGE_CONTRACT.md", "FULL_DOCUMENT_OPS.md", "MOTION.md"):
    assert not (DOCS / moved).exists(), f"moved design spec returned to root: {moved}"
    assert (DOCS / "design" / moved).exists(), f"missing design spec: {moved}"
actual = {p.name for p in DOCS.iterdir() if p.is_file()}
assert actual == ROOT_ALLOW, f"unexpected root docs: {sorted(actual - ROOT_ALLOW)}; missing: {sorted(ROOT_ALLOW - actual)}"
assert (DOCS / "design" / "README.md").exists()
assert (DOCS / "release" / "README.md").exists()
assert (DOCS / "archive" / "README.md").exists()
print("DOCS_TAXONOMY_TEST: PASS")

assert not (ROOT / "ROADMAP.md").exists(), "entry-only ROADMAP wrapper must not return"
assert not (ROOT / "TESTING.md").exists(), "TESTING merged into docs/PR_COLLABORATION.md"
assert not (ROOT / "桌面端UI规范.md").exists(), "legacy desktop UI spec archived"
