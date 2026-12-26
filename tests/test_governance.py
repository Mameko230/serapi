# -*- coding: utf-8 -*-
"""Governance files are part of the build, not optional documentation."""
import importlib.util
import json
import os
import re
import tempfile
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

# PR metadata is parsed inside the existing required PR CI.  Test the real
# validator with filled/broken bodies so the check itself cannot silently rot.
pr_meta_script = ROOT / "scripts" / "check_pr_metadata.py"
pr_meta_spec = importlib.util.spec_from_file_location("_serapi_check_pr_metadata", pr_meta_script)
assert pr_meta_spec and pr_meta_spec.loader
pr_metadata = importlib.util.module_from_spec(pr_meta_spec)
pr_meta_spec.loader.exec_module(pr_metadata)


def pr_body(tier="- [x] A 类：示例", impact="- 操作影响：本地可逆（文档修改）",
            docs="- Docs impact：已更新 `docs/README.md`", with_impact_section=True,
            task_section="", extra_section="", artifact="- 产物形态：OFFLINE（示例）",
            external="- 外部环境：SYNTHETIC（示例）"):
    impact_block = f"## 操作影响（独立于 A/B/C）\n\n{impact}\n\n" if with_impact_section else ""
    task_block = f"## 任务卡\n\n{task_section}\n\n" if task_section else ""
    return (
        task_block + "## 变更分级\n\n" + tier + "\n\n" + impact_block + extra_section +
        "## 最小验证\n\n" + artifact + "\n" + external + "\n\n" +
        "## Docs impact（文档同步闭环）\n\n" + docs + "\n"
    )


assert pr_metadata.validate_pr_body(pr_body()) == []
assert pr_metadata.validate_pr_body(read(".github/pull_request_template.md"))
assert pr_metadata.validate_pr_body(pr_body(tier="- [ ] A 类：未填"))
assert pr_metadata.validate_pr_body(pr_body(tier="- [x] A 类：一\n- [x] C 类：二"))
assert pr_metadata.validate_pr_body(
    pr_body(impact="- 操作影响：无持久副作用 / 本地可逆 / 真实外部写入 / 不可逆")
)
assert pr_metadata.validate_pr_body(pr_body(docs="- Docs impact：已更新（列出权威文档/账本/守卫索引） / Docs: no-impact — 原因："))
assert pr_metadata.validate_pr_body(pr_body(docs="- Docs impact：Docs: no-impact — 原因："))
assert pr_metadata.validate_pr_body(pr_body(docs=""))
assert pr_metadata.validate_pr_body(pr_body(docs="- Docs impact：no-impact — 原因：理由"))
assert pr_metadata.validate_pr_body(pr_body(
    docs="- Docs impact：已更新 `docs/a.md`\n- Docs impact：已更新（列出权威文档/账本/守卫索引） / Docs: no-impact — 原因："
))
assert pr_metadata.validate_pr_body(
    pr_body(artifact="- 产物形态：OFFLINE / DEV / PACKAGED / INSTALLED")
)
assert pr_metadata.validate_pr_body(pr_body(artifact="- 产物形态：OFFLINE_FAKE"))
assert pr_metadata.validate_pr_body(pr_body(external="- 外部环境：SYNTHETIC / REAL_EXTERNAL"))
assert pr_metadata.validate_pr_body(pr_body(external="- 外部环境：NOT_SYNTHETIC"))
assert pr_metadata.validate_pr_body(pr_body(artifact="- 产物形态：只跑了单元测试"))
assert pr_metadata.validate_pr_body(pr_body(artifact="", external=""))
assert pr_metadata.validate_pr_body(pr_body(
    artifact="- 产物形态：OFFLINE（尚未触达 REAL_EXTERNAL）",
    external="- 外部环境：SYNTHETIC（mock）",
)) == []
assert pr_metadata.validate_pr_body(pr_body(
    artifact="- 产物形态：DEV 仅源码运行", external="- 外部环境：SYNTHETIC，仅mock"
)) == []
assert pr_metadata.validate_pr_body(
    pr_body(artifact="- 产物形态：DEV\n- 产物形态：PACKAGED")
)
assert pr_metadata.validate_pr_body(
    pr_body(artifact="- 产物形态：DEV（未安装）", external="- 外部环境：REAL_EXTERNAL（合成文档）")
) == []

valid_task_card = (
    pr_body(
        with_impact_section=False,
        task_section="- 数据与操作影响：本地可逆（只改治理文档）",
    )
)
assert pr_metadata.validate_pr_body(valid_task_card) == []
assert pr_metadata.validate_pr_body(
    valid_task_card.replace("本地可逆（只改治理文档）", "真实外部写入 / 不可逆")
)
assert pr_metadata.validate_pr_body(
    pr_body(docs="- Docs impact：Docs: no-impact — 原因：仅补测试，不改行为")
) == []
assert pr_metadata.validate_pr_body(
    pr_body(task_section="- 数据与操作影响：不可逆（二）")
)
assert pr_metadata.validate_pr_body(
    pr_body(extra_section="## 变更说明\n\n- 操作影响：不可逆（stray bullet）\n\n")
) == []

with tempfile.TemporaryDirectory() as tmp:
    event_file = Path(tmp) / "event.json"
    event_file.write_text(
        json.dumps({"pull_request": {"body": pr_body()}}), encoding="utf-8"
    )
    assert pr_metadata.read_event_body(event_file) == pr_body()
    event_file.write_text(
        json.dumps({"pull_request": {"body": None}}), encoding="utf-8"
    )
    assert pr_metadata.read_event_body(event_file) == ""

# Existing CI already runs this module under pull_request.  Validate the real
# event body there, without adding a second workflow/check.
if os.environ.get("GITHUB_EVENT_NAME") == "pull_request" and os.environ.get("GITHUB_EVENT_PATH"):
    actual_body = pr_metadata.read_event_body(Path(os.environ["GITHUB_EVENT_PATH"]))
    actual_errors = pr_metadata.validate_pr_body(actual_body)
    assert not actual_errors, "PR metadata invalid: " + "; ".join(actual_errors)

print(f"GOVERNANCE_TEST: PASS ({len(adrs)} ADR)")
