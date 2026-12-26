# -*- coding: utf-8 -*-
"""Governance files are part of the build, not optional documentation."""
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
REQUIRED = [
    "ARCHITECTURE.md",
    "CONTEXT_STATE.md",
    "AGENTS.md",
    "docs/adr/README.md",
    "docs/adr/0001-canonical-tag-model.md",
    "docs/adr/0002-workspace-store-and-gates.md",
    "docs/adr/0003-retire-legacy-editor.md",
    "docs/adr/0004-persistence-schema-versions.md",
    "docs/AGENT_PROTOCOL.md",
    ".github/CODEOWNERS",
    ".github/pull_request_template.md",
    "scripts/check_arch.py",
]


def read(rel):
    return (ROOT / rel).read_text(encoding="utf-8")


for rel in REQUIRED:
    assert (ROOT / rel).is_file(), f"missing governance file: {rel}"

architecture = read("ARCHITECTURE.md")
for marker in ("P0-01", "P0-09", "Canonical", "ADR", "check_arch"):
    assert marker in architecture, f"ARCHITECTURE.md missing {marker}"

agents = read("AGENTS.md")
for marker in ("A 类", "B 类", "C 类", "scripts/check_arch.py"):
    assert marker in agents, f"AGENTS.md missing {marker}"
for marker in ("docs/AGENT_PROTOCOL.md", "docs/AGENT_CHECKLIST.md", "docs/adr/template.md"):
    assert marker in agents, f"AGENTS.md must route to {marker}"
protocol = read("docs/AGENT_PROTOCOL.md")
for marker in (
    "## 1. 任务卡（开工前）",
    "## 2. 默认单写者与条件分工",
    "## 3. 预算、停止与升级",
    "## 4. 操作影响与批准（独立于 A/B/C）",
    "独占运行时资源",
    "不能代替人类授权",
    "worktree",
):
    assert marker in protocol, f"AGENT_PROTOCOL.md missing {marker}"
assert "AGENT_PROTOCOL.md" in read("docs/README.md"), "docs/README.md must route to AGENT_PROTOCOL.md"

pr = read(".github/pull_request_template.md")
for marker in ("变更分级", "操作影响（独立于 A/B/C）", "跨边界", "ADR", "check_arch"):
    assert marker in pr, f"PR template missing {marker}"
pr_collab = read("docs/PR_COLLABORATION.md")
for marker in ("五个维度", "操作影响"):
    assert marker in pr_collab, f"PR_COLLABORATION.md missing {marker}"

adrs = sorted((ROOT / "docs" / "adr").glob("[0-9][0-9][0-9][0-9]-*.md"))
assert adrs, "no ADR files"
for path in adrs:
    text = path.read_text(encoding="utf-8")
    assert re.search(r"^- Status:\s*(proposed|accepted|deprecated|superseded)\s*$", text, re.M), path
    assert re.search(r"^- Owner:\s*\S+", text, re.M), path
    assert "## Guards" in text, path

context = read("CONTEXT_STATE.md")
assert "验证状态" in context
assert "治理文件" in context
assert "未完成" in context or "后续" in context

print(f"GOVERNANCE_TEST: PASS ({len(adrs)} ADR)")
