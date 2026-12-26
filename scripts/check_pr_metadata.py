#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Validate required governance fields in a pull-request body.

This is a structure guard, not a judge of whether the chosen tier/impact is
correct.  It catches the cheap failure mode: a PR that skips or contradicts
the required declarations.  Reviewers still own the semantic decision.
"""
from __future__ import annotations

import argparse
import json
import os
import re
import sys
from pathlib import Path

TIER_RE = re.compile(
    r"^[ \t]*[-*][ \t]*\[[xX]\][ \t]*([ABC])[ \t]*类(?:[ \t]|[：:]|$)", re.M
)
OP_IMPACT_RE = re.compile(
    r"^[ \t]*[-*][ \t]*操作影响[ \t]*[：:][ \t]*(.*?)[ \t]*$", re.M
)
DATA_IMPACT_RE = re.compile(
    r"^[ \t]*[-*][ \t]*数据与操作影响[ \t]*[：:][ \t]*(.*?)[ \t]*$", re.M
)
DOCS_IMPACT_RE = re.compile(
    r"^[ \t]*[-*][ \t]*Docs impact[ \t]*[：:][ \t]*(.*?)[ \t]*$", re.M | re.I
)
ARTIFACT_FORM_RE = re.compile(
    r"^[ \t]*[-*][ \t]*产物形态[ \t]*[：:][ \t]*(.*?)[ \t]*$", re.M
)
EXTERNAL_ENV_RE = re.compile(
    r"^[ \t]*[-*][ \t]*外部环境[ \t]*[：:][ \t]*(.*?)[ \t]*$", re.M
)
HEADING_RE = re.compile(r"^##\s+(.+?)\s*$", re.M)
IMPACT_CATEGORIES = ("无持久副作用", "本地可逆", "真实外部写入", "不可逆")
ARTIFACT_FORMS = ("OFFLINE", "DEV", "PACKAGED", "INSTALLED")
EXTERNAL_ENVS = ("SYNTHETIC", "REAL_EXTERNAL")


def _remove_comments_and_fences(markdown: str) -> str:
    text = re.sub(r"<!--.*?-->", "", markdown, flags=re.S)
    lines: list[str] = []
    fence: str | None = None
    for line in text.splitlines():
        stripped = line.lstrip()
        if fence is not None:
            if stripped.startswith(fence):
                fence = None
            lines.append("")
        elif stripped.startswith("```") or stripped.startswith("~~~"):
            fence = stripped[:3]
            lines.append("")
        else:
            lines.append(line)
    return "\n".join(lines)


def _section(markdown: str, prefix: str) -> str | None:
    headings = list(HEADING_RE.finditer(markdown))
    for index, heading in enumerate(headings):
        if heading.group(1).strip().casefold().startswith(prefix.casefold()):
            end = headings[index + 1].start() if index + 1 < len(headings) else len(markdown)
            return markdown[heading.end() : end]
    return None


def read_event_body(path: Path) -> str:
    event = json.loads(path.read_text(encoding="utf-8"))
    return ((event.get("pull_request") or {}).get("body")) or ""


def _leading_code(value: str, allowed: tuple[str, ...]) -> str | None:
    """Parse one exact leading CODE, tolerating a backtick and a note after it."""
    text = value.strip()
    token = re.match(r"^`?([A-Za-z_]+)`?(?=$|[\s（(—–\-:：,，])", text)
    if token and token.group(1).upper() in allowed:
        rest = text[token.end():].lstrip()
        if not rest.startswith(("/", "／")):
            return token.group(1).upper()
    return None


def _valid_docs_impact(value: str) -> bool:
    text = value.strip()
    no_impact = re.match(
        r"^Docs:\s*no-impact\s*[—–-]?\s*原因\s*[：:]\s*(.+)$",
        text,
        re.I,
    )
    if no_impact:
        reason = no_impact.group(1).strip()
        return bool(re.search(r"[\w\u4e00-\u9fff]", reason))
    if text.startswith("已更新"):
        if "no-impact" in text.casefold():
            return False
        detail = text[len("已更新") :].strip(" \t：:—–-()（）")
        return bool(detail) and "列出权威文档" not in detail
    return False


def validate_pr_body(markdown: str | None) -> list[str]:
    """Return a list of human-readable problems; empty means structurally valid."""
    errors: list[str] = []
    if not markdown or not markdown.strip():
        return ["PR body is empty"]

    text = _remove_comments_and_fences(markdown)

    tier_section = _section(text, "变更分级")
    if tier_section is None:
        errors.append("missing '## 变更分级' section")
    else:
        tiers = TIER_RE.findall(tier_section)
        if len(tiers) != 1:
            errors.append(
                f"expected exactly one checked A/B/C box in '变更分级', got {len(tiers)}"
            )

    op_section = _section(text, "操作影响")
    task_section = _section(text, "任务卡")
    op_values = OP_IMPACT_RE.findall(op_section or "") + DATA_IMPACT_RE.findall(task_section or "")
    if not op_values:
        errors.append(
            "missing operation impact line in '## 操作影响' or '## 任务卡'; "
            "use '- 操作影响：…' or '- 数据与操作影响：…'"
        )
    else:
        chosen: set[str] = set()
        for value in op_values:
            found = [category for category in IMPACT_CATEGORIES if category in value]
            if len(found) != 1:
                errors.append(
                    "operation impact must name exactly one category "
                    f"({', '.join(IMPACT_CATEGORIES)}); got: {value[:100]}"
                )
            else:
                chosen.add(found[0])
        if len(chosen) > 1:
            errors.append(
                "conflicting operation impact categories: " + ", ".join(sorted(chosen))
            )

    docs_section = _section(text, "Docs impact")
    docs_values = DOCS_IMPACT_RE.findall(docs_section or "")
    if docs_section is None:
        errors.append("missing '## Docs impact' section")
    elif len(docs_values) != 1:
        errors.append(
            f"expected exactly one '- Docs impact：…' field, got {len(docs_values)}"
        )
    elif not _valid_docs_impact(docs_values[0]):
        errors.append(
            "Docs impact must say '已更新 <what>' or 'Docs: no-impact — 原因：<reason>'"
        )

    verification_section = _section(text, "最小验证")
    if verification_section is None:
        errors.append("missing '## 最小验证' section")
    else:
        for field, regex, allowed in (
            ("产物形态", ARTIFACT_FORM_RE, ARTIFACT_FORMS),
            ("外部环境", EXTERNAL_ENV_RE, EXTERNAL_ENVS),
        ):
            values = regex.findall(verification_section)
            if len(values) != 1 or _leading_code(values[0], allowed) is None:
                errors.append(
                    f"'最小验证' needs exactly one '- {field}：<CODE>' with CODE in "
                    f"{', '.join(allowed)}; got: {values[0][:100] if values else '(missing)'}"
                )

    return errors


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    source = parser.add_mutually_exclusive_group(required=True)
    source.add_argument("--body-file", type=Path, help="read the PR body from this UTF-8 file")
    source.add_argument("--body-env", metavar="NAME", help="read the PR body from this env var")
    source.add_argument(
        "--event-path",
        type=Path,
        help="read pull_request.body from a GitHub Actions event JSON file",
    )
    args = parser.parse_args(argv)

    try:
        if args.event_path is not None:
            body = read_event_body(args.event_path)
        elif args.body_file is not None:
            body = args.body_file.read_text(encoding="utf-8")
        else:
            body = os.environ.get(args.body_env, "")
    except (OSError, json.JSONDecodeError, AttributeError) as exc:
        print(f"PR_METADATA: FAIL - cannot read PR body: {exc}", file=sys.stderr)
        return 1

    errors = validate_pr_body(body)
    if errors:
        for error in errors:
            print(f"PR_METADATA: FAIL - {error}", file=sys.stderr)
        return 1
    print("PR_METADATA: PASS")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
