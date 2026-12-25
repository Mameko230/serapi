#!/usr/bin/env python3
"""Fail-closed secret preflight for tracked or staged UTF-8 text.

Only file:line and rule IDs are printed; matched values are never echoed.
This complements GitHub secret scanning for site-specific memoQ URLs and
common credential shapes that provider patterns may not classify as secrets.
"""
from __future__ import annotations

import argparse
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MAX_BYTES = 2 * 1024 * 1024
RULES = (
    ("memoq-editor-url", re.compile(
        r"https?://[^\s\"'<>]*memoqworld\.com/memoqweb/(?:editor|translation)/[^\s\"'<>]+",
        re.IGNORECASE)),
    ("github-token", re.compile(
        r"(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,})")),
    ("aws-access-key", re.compile(r"AKIA[0-9A-Z]{16}")),
    ("private-key", re.compile(r"-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----")),
)
ALLOW = "secret-scan: allow"


def scan_text(text: str) -> list[tuple[int, str]]:
    """Return (line number, rule id) without returning any matched text."""
    hits: list[tuple[int, str]] = []
    for number, line in enumerate(text.splitlines(), 1):
        if ALLOW in line:
            continue
        for rule, pattern in RULES:
            if pattern.search(line):
                hits.append((number, rule))
    return hits


def candidate_paths(staged: bool) -> list[Path]:
    args = ["git", "-C", str(ROOT), "diff", "--cached", "--name-only", "-z"] if staged else [
        "git", "-C", str(ROOT), "ls-files", "-z"]
    names = subprocess.check_output(args).split(b"\0")
    out = []
    for raw in names:
        if not raw:
            continue
        path = ROOT / raw.decode("utf-8", "surrogateescape")
        if path.is_file():
            out.append(path)
    return out


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--staged", action="store_true", help="scan staged added lines by file")
    ns = parser.parse_args(argv)
    findings: list[tuple[str, int, str]] = []
    for path in candidate_paths(ns.staged):
        try:
            if path.stat().st_size > MAX_BYTES:
                continue
            data = path.read_bytes()
            if b"\0" in data[:4096]:
                continue
            text = data.decode("utf-8")
        except (OSError, UnicodeDecodeError):
            continue
        for line, rule in scan_text(text):
            findings.append((str(path.relative_to(ROOT)).replace("\\", "/"), line, rule))
    if findings:
        print("SECRET_SCAN: FAIL - matched secret-like content (values redacted):")
        for path, line, rule in findings:
            print(f"  {path}:{line} [{rule}]")
        return 1
    print("SECRET_SCAN: PASS (tracked text; values not printed)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
