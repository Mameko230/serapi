#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Prepare release metadata locally from docs/UNRELEASED.md.

The script only updates local files: version single-source/package metadata,
release evidence version/channel/notes, and the matching CHANGELOG section.
It never commits, tags, pushes, or creates/edits a GitHub Release.
"""
from __future__ import annotations

import argparse
import datetime as _dt
import json
import re
import sys
from pathlib import Path

SCRIPTS = Path(__file__).resolve().parent
ROOT = SCRIPTS.parent
if str(SCRIPTS) not in sys.path:
    sys.path.insert(0, str(SCRIPTS))

from release_channel import EvidenceError, load_evidence, validate_evidence  # noqa: E402
from release_notes import validate_notes  # noqa: E402

VERSION_RE = re.compile(r"\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?")
APP_VERSION_RE = re.compile(r'(APP_VERSION\s*=\s*")([^"]+)(")')
SUMMARY_HEADING_RE = re.compile(r"^## 发布摘要\s*$", re.M)
CHANGELOG_HEADING_RE = re.compile(r"^##\s", re.M)


def _read_text(path: Path) -> tuple[str, str]:
    raw = path.read_bytes().decode("utf-8")
    newline = "\r\n" if "\r\n" in raw else "\n"
    return raw.replace("\r\n", "\n"), newline


def _write_text(path: Path, text: str, newline: str) -> None:
    if newline == "\r\n":
        text = text.replace("\r\n", "\n").replace("\n", "\r\n")
    path.write_bytes(text.encode("utf-8"))


def read_app_version(repo: Path) -> str:
    path = repo / "serapi_shared" / "version.py"
    text, _ = _read_text(path)
    match = APP_VERSION_RE.search(text)
    if not match:
        raise EvidenceError("serapi_shared/version.py missing APP_VERSION")
    value = match.group(2)
    if not VERSION_RE.fullmatch(value):
        raise EvidenceError(f"invalid APP_VERSION: {value!r}")
    return value


def _replace_version_py(text: str, version: str) -> str:
    updated, count = APP_VERSION_RE.subn(
        lambda m: m.group(1) + version + m.group(3), text, count=1
    )
    if count != 1:
        raise EvidenceError("APP_VERSION replacement failed")
    return updated


def _replace_package_json(text: str, old_version: str, version: str) -> str:
    try:
        data = json.loads(text)
    except json.JSONDecodeError as exc:
        raise EvidenceError(f"invalid electron/package.json: {exc}") from exc
    if data.get("version") != old_version:
        raise EvidenceError(
            f"electron/package.json version {data.get('version')!r} != APP_VERSION {old_version!r}"
        )
    pattern = re.compile(r'("version"\s*:\s*")' + re.escape(old_version) + r'(")')
    updated, count = pattern.subn(
        lambda m: m.group(1) + version + m.group(2), text, count=1
    )
    if count != 1:
        raise EvidenceError("electron/package.json version replacement failed")
    if json.loads(updated).get("version") != version:
        raise EvidenceError("electron/package.json version did not update")
    return updated


def _replace_package_lock(text: str, old_version: str, version: str) -> str:
    try:
        data = json.loads(text)
    except json.JSONDecodeError as exc:
        raise EvidenceError(f"invalid electron/package-lock.json: {exc}") from exc
    root_version = data.get("version")
    package_version = ((data.get("packages") or {}).get("") or {}).get("version")
    if root_version != old_version or package_version != old_version:
        raise EvidenceError(
            "electron/package-lock.json root/package version does not match APP_VERSION"
        )
    updated = re.sub(
        r'(^  "version": ")' + re.escape(old_version) + r'(")',
        lambda m: m.group(1) + version + m.group(2),
        text,
        count=1,
        flags=re.M,
    )
    updated = re.sub(
        r'(^      "version": ")' + re.escape(old_version) + r'(")',
        lambda m: m.group(1) + version + m.group(2),
        updated,
        count=1,
        flags=re.M,
    )
    parsed = json.loads(updated)
    if parsed.get("version") != version or (
        ((parsed.get("packages") or {}).get("") or {}).get("version") != version
    ):
        raise EvidenceError("electron/package-lock.json version fields did not update")
    return updated


def extract_release_summary(repo: Path) -> str:
    path = repo / "docs" / "UNRELEASED.md"
    text, _ = _read_text(path)
    match = SUMMARY_HEADING_RE.search(text)
    if not match:
        raise EvidenceError(
            "docs/UNRELEASED.md missing '## 发布摘要' (add Markdown release bullets)"
        )
    rest = text[match.end():]
    next_heading = re.search(r"^##\s", rest, re.M)
    body = rest[:next_heading.start()] if next_heading else rest
    body = re.sub(r"<!--.*?-->", "", body, flags=re.S).strip()
    return validate_notes(body)


def _update_changelog(text: str, version: str, date: str, channel: str, notes: str) -> str:
    section = f"## {version}（{date}，{channel}）\n\n{notes}\n\n"
    heading = re.search(rf"^## {re.escape(version)}（[^\n]*）\s*$", text, re.M)
    if heading:
        after = text[heading.end():]
        next_heading = CHANGELOG_HEADING_RE.search(after)
        end = heading.end() + next_heading.start() if next_heading else len(text)
        return text[:heading.start()] + section + text[end:]
    first_heading = CHANGELOG_HEADING_RE.search(text)
    if first_heading:
        return text[:first_heading.start()] + section + text[first_heading.start():]
    return text.rstrip() + "\n\n" + section


def check_repo(repo: Path) -> list[str]:
    problems: list[str] = []
    try:
        version = read_app_version(repo)
    except EvidenceError as exc:
        return [str(exc)]
    for rel, key in (
        ("electron/package.json", "version"),
        ("electron/package-lock.json", "version"),
    ):
        try:
            data = json.loads((repo / rel).read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError) as exc:
            problems.append(f"{rel}: {exc}")
            continue
        if data.get(key) != version:
            problems.append(f"{rel} version {data.get(key)!r} != APP_VERSION {version!r}")
        if rel.endswith("package-lock.json"):
            package_version = ((data.get("packages") or {}).get("") or {}).get("version")
            if package_version != version:
                problems.append(
                    f"{rel} packages[''].version {package_version!r} != APP_VERSION {version!r}"
                )
    try:
        evidence = load_evidence(repo / "docs" / "release-evidence.json")
        validate_evidence(evidence, version)
        validate_notes(evidence.get("notes"))
    except EvidenceError as exc:
        problems.append(f"docs/release-evidence.json: {exc}")
    try:
        changelog, _ = _read_text(repo / "CHANGELOG.md")
        if not re.search(rf"^## {re.escape(version)}（", changelog, re.M):
            problems.append(f"CHANGELOG.md missing section for {version}")
    except OSError as exc:
        problems.append(f"CHANGELOG.md: {exc}")
    return problems


def prepare(
    repo: Path,
    version: str,
    channel: str,
    *,
    date: str = "",
    notes: str | None = None,
    write: bool = False,
) -> dict:
    if not VERSION_RE.fullmatch(str(version or "")):
        raise EvidenceError(f"invalid release version: {version!r}")
    if channel not in ("latest", "prerelease"):
        raise EvidenceError("channel must be latest or prerelease")
    if not date:
        date = _dt.date.today().isoformat()
    if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", date):
        raise EvidenceError(f"invalid release date: {date!r}")
    old_version = read_app_version(repo)
    if notes is None:
        notes = extract_release_summary(repo)
    else:
        notes = validate_notes(notes)

    evidence_path = repo / "docs" / "release-evidence.json"
    evidence, evidence_newline = _read_text(evidence_path)
    evidence_data = json.loads(evidence)
    if evidence_data.get("version") != old_version:
        raise EvidenceError(
            f"release evidence version {evidence_data.get('version')!r} != APP_VERSION {old_version!r}"
        )
    new_evidence = dict(evidence_data)
    new_evidence["version"] = version
    new_evidence["channel"] = channel
    new_evidence["notes"] = notes
    validate_evidence(new_evidence, version)
    new_evidence_text = json.dumps(new_evidence, ensure_ascii=False, indent=2) + "\n"

    files: dict[Path, tuple[str, str, str]] = {}
    version_path = repo / "serapi_shared" / "version.py"
    version_text, version_newline = _read_text(version_path)
    files[version_path] = (
        version_text,
        _replace_version_py(version_text, version),
        version_newline,
    )
    package_path = repo / "electron" / "package.json"
    package_text, package_newline = _read_text(package_path)
    files[package_path] = (
        package_text,
        _replace_package_json(package_text, old_version, version),
        package_newline,
    )
    lock_path = repo / "electron" / "package-lock.json"
    lock_text, lock_newline = _read_text(lock_path)
    files[lock_path] = (
        lock_text,
        _replace_package_lock(lock_text, old_version, version),
        lock_newline,
    )
    files[evidence_path] = (evidence, new_evidence_text, evidence_newline)
    changelog_path = repo / "CHANGELOG.md"
    changelog_text, changelog_newline = _read_text(changelog_path)
    files[changelog_path] = (
        changelog_text,
        _update_changelog(changelog_text, version, date, channel, notes),
        changelog_newline,
    )

    changed = [
        path for path, (old, new, _newline) in files.items() if old != new
    ]
    if write:
        for path in changed:
            _old, new, newline = files[path]
            _write_text(path, new, newline)
    return {
        "old_version": old_version,
        "version": version,
        "channel": channel,
        "date": date,
        "notes": notes,
        "changed": changed,
        "files": files,
        "written": bool(write),
    }


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--repo", default=str(ROOT))
    parser.add_argument("--check", action="store_true", help="validate the current release metadata")
    parser.add_argument("--version", default="")
    parser.add_argument("--channel", choices=("latest", "prerelease"), default="")
    parser.add_argument("--notes-file", type=Path, default=None)
    parser.add_argument("--date", default="", help="YYYY-MM-DD; defaults to today")
    parser.add_argument("--write", action="store_true", help="write files (default is dry-run)")
    args = parser.parse_args(argv)
    repo = Path(args.repo).resolve()
    if args.check:
        problems = check_repo(repo)
        if problems:
            for problem in problems:
                print(f"RELEASE_PREPARE: FAIL - {problem}", file=sys.stderr)
            return 1
        print("RELEASE_PREPARE: PASS")
        return 0
    if not args.version or not args.channel:
        parser.error("--version and --channel are required unless --check is used")
    notes = None
    if args.notes_file is not None:
        notes = validate_notes(args.notes_file.read_text(encoding="utf-8"))
    try:
        result = prepare(
            repo,
            args.version,
            args.channel,
            date=args.date,
            notes=notes,
            write=args.write,
        )
    except (EvidenceError, OSError, json.JSONDecodeError) as exc:
        print(f"RELEASE_PREPARE: FAIL - {exc}", file=sys.stderr)
        return 1
    action = "updated" if result["written"] else "would update (dry-run)"
    print(
        f"RELEASE_PREPARE: {action} {result['old_version']} -> {result['version']} "
        f"({result['channel']})"
    )
    for path in result["changed"]:
        print(f"  {path.relative_to(repo).as_posix()}")
    if not result["written"]:
        print("Pass --write to apply. This script never commits, tags, or pushes.")
    else:
        print(
            "Next: review/clear docs/UNRELEASED.md, archive the previous release doc, "
            "run check_arch + full tests + Electron contracts, then open a PR."
        )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
