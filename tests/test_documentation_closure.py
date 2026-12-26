"""Documentation Closure guard (AGENTS rule 14).

Checks the repository-level documentation contract:
- removed root entry stubs cannot return;
- root docs and docs/** cannot contain broken relative Markdown links;
- active docs cannot contain broken backticked repository paths;
- the closure rule is present in the authoritative rule/checklist/template.
"""
import re
import urllib.parse
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DOCS = ROOT / "docs"

for gone in ("ROADMAP.md", "TESTING.md", "桌面端UI规范.md"):
    assert not (ROOT / gone).exists(), f"removed root entry stub returned: {gone}"

for moved in (
    "docs/release/UPDATES.md",
    "docs/design/REQUIREMENTS_AND_PROCESS_COMPARISON.md",
):
    assert not (ROOT / moved).exists(), f"archived duplicate returned: {moved}"

for required in (
    "AGENTS.md",
    "docs/PR_COLLABORATION.md",
    "docs/AGENT_CHECKLIST.md",
    ".github/pull_request_template.md",
):
    text = (ROOT / required).read_text(encoding="utf-8")
    assert "文档同步闭环" in text or "Docs impact" in text, f"missing closure rule in {required}"

assert "Docs impact" in (ROOT / ".github/pull_request_template.md").read_text(encoding="utf-8")
assert "Docs: no-impact" in (ROOT / "AGENTS.md").read_text(encoding="utf-8")

markdown = [p for p in ROOT.glob("*.md")] + list(DOCS.rglob("*.md"))
link_re = re.compile(r"\]\(([^)\s]+)(?:\s+\"[^\"]*\")?\)")
broken = []
for file in markdown:
    text = file.read_text(encoding="utf-8")
    for match in link_re.finditer(text):
        raw = match.group(1).strip()
        if raw.startswith(("http://", "https://", "mailto:", "#")):
            continue
        target = raw.split("#", 1)[0]
        if not target:
            continue
        try:
            target = urllib.parse.unquote(target)
        except Exception:
            pass
        if not (file.parent / target).resolve().exists():
            broken.append(f"{file.relative_to(ROOT)} -> {raw}")

assert not broken, "broken documentation links:\n" + "\n".join(broken)

# Backticked paths are common in governance/ledger docs and are not Markdown
# links.  Check them too, but limit the scan to current docs: archived material
# may keep historical paths, and superseded ADRs may name files that were
# intentionally removed.  Placeholders and build outputs are not repo files.
code_span_re = re.compile(r"`([^`\n]+)`")
active_path_re = re.compile(
    r"^(?:\./)?(?:docs|scripts|tests|electron|bridge|\.github)/"
    r"[^\s`<>]+\.(?:md|py|js|json|ya?ml|ps1|css|html)$"
)
generated_or_placeholder = re.compile(r"[$*<>{}]|RELEASE_x\.y\.z")
generated_paths = {"bridge/bundle.js", "electron/dist/release-body.md"}
active_docs = (
    [p for p in ROOT.glob("*.md")]
    + [
        p
        for p in DOCS.rglob("*.md")
        if "archive" not in p.relative_to(ROOT).parts
        and "adr" not in p.relative_to(ROOT).parts
    ]
)
missing_code_paths = []
checked_code_paths = 0
for file in sorted(active_docs):
    text = file.read_text(encoding="utf-8")
    for line_no, line in enumerate(text.splitlines(), 1):
        for match in code_span_re.finditer(line):
            raw = match.group(1).strip().rstrip(".,;:")
            if not active_path_re.fullmatch(raw):
                continue
            if generated_or_placeholder.search(raw) or raw in generated_paths:
                continue
            checked_code_paths += 1
            if not (ROOT / raw).exists():
                missing_code_paths.append(f"{file.relative_to(ROOT)}:{line_no} -> {raw}")

assert not missing_code_paths, (
    "broken backticked repository paths:\n" + "\n".join(missing_code_paths)
)

# Contract counts drift whenever a contract is added.  Current docs must point
# to electron/package.json (or run the command) instead of copying a count.
manual_contract_count = re.compile(
    r"(?:当前|现在)\s*\d+\s*个[^\n]{0,20}contracts?|"
    r"contracts?[^\n]{0,10}(?:当前|现在)\s*\d+\s*个",
    re.I,
)
manual_count_hits = []
for file in sorted(active_docs):
    for line_no, line in enumerate(file.read_text(encoding="utf-8").splitlines(), 1):
        if manual_contract_count.search(line):
            manual_count_hits.append(f"{file.relative_to(ROOT)}:{line_no}")
assert not manual_count_hits, (
    "manual current contract count found; link electron/package.json instead:\n"
    + "\n".join(manual_count_hits)
)
print(
    f"DOCUMENTATION_CLOSURE_TEST: PASS ({len(markdown)} markdown files, "
    f"0 broken links, {checked_code_paths} backticked paths checked)"
)
