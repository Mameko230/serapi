"""Documentation Closure guard (AGENTS rule 14).

Checks the repository-level documentation contract:
- removed root entry stubs cannot return;
- root docs and docs/** cannot contain broken relative Markdown links;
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
print(f"DOCUMENTATION_CLOSURE_TEST: PASS ({len(markdown)} markdown files, 0 broken links)")
