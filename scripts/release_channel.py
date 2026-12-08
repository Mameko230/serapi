#!/usr/bin/env python3
"""Validate release evidence and decide prerelease vs latest.

The release workflow must never hardcode latest. It reads
docs/release-evidence.json (copied from RELEASE_EVIDENCE.example.json), checks
the P0 evidence and, for latest releases, refuses moved P0-sensitive paths that
were declared untouched.
"""
from __future__ import annotations

import argparse
import json
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

# Paths whose changes normally mean P0 write/confirm/status/permission/storage
# semantics were touched. app.js is intentionally not listed wholesale: it is a
# composition root and UI changes are too broad. Release review must still set
# p0_touched=true when app.js changes hit a P0 path.
P0_SENSITIVE_PATHS = (
    "bridge/row_ops.js",
    "bridge/segment_api.js",
    "bridge/rows_api.js",
    "bridge/rows_store.js",
    "bridge/row_fetch.js",
    "bridge/row_status.js",
    "electron/sidecar.py",
    "electron/main.js",
    "serapi_shared/userdata.py",
    "serapi_shared/assets.py",
)

VALID_CHANNELS = {"prerelease", "latest"}
VALID_STATUSES = {"pass", "partial", "pending", "skip"}


class EvidenceError(ValueError):
    pass


def load_evidence(path: Path) -> dict:
    if not path.exists():
        raise EvidenceError(
            f"missing release evidence: {path} (copy docs/RELEASE_EVIDENCE.example.json)"
        )
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as exc:
        raise EvidenceError(f"invalid release evidence JSON: {exc}") from exc
    if not isinstance(data, dict):
        raise EvidenceError("release evidence must be a JSON object")
    return data


def _require_bool(data: dict, key: str) -> bool:
    value = data.get(key)
    if not isinstance(value, bool):
        raise EvidenceError(f"{key} must be true or false")
    return value


def validate_evidence(data: dict, version: str | None = None) -> dict:
    if data.get("schema") != 1:
        raise EvidenceError("release evidence schema must be 1")
    evidence_version = str(data.get("version") or "").strip()
    if version and evidence_version != version:
        raise EvidenceError(
            f"release evidence version {evidence_version!r} != APP_VERSION {version!r}"
        )
    channel = str(data.get("channel") or "").strip()
    if channel not in VALID_CHANNELS:
        raise EvidenceError("channel must be prerelease or latest")
    touched = _require_bool(data, "p0_touched")
    latest_ready = _require_bool(data, "p0_latest_ready")
    items = data.get("p0_evidence")
    if not isinstance(items, list):
        raise EvidenceError("p0_evidence must be a list")
    normalized = []
    for index, item in enumerate(items):
        if not isinstance(item, dict):
            raise EvidenceError(f"p0_evidence[{index}] must be an object")
        p0_id = str(item.get("id") or "").strip()
        status = str(item.get("status") or "").strip()
        smoke = str(item.get("smoke") or "").strip()
        if not p0_id:
            raise EvidenceError(f"p0_evidence[{index}].id is required")
        if status not in VALID_STATUSES:
            raise EvidenceError(
                f"p0_evidence[{index}].status must be one of {sorted(VALID_STATUSES)}"
            )
        normalized.append({"id": p0_id, "status": status, "smoke": smoke})
    if channel == "latest":
        if not latest_ready:
            raise EvidenceError(
                "channel=latest requires p0_latest_ready=true; use prerelease until "
                "the listed P0 evidence is real-machine verified"
            )
        if touched:
            if not normalized:
                raise EvidenceError("p0_touched=true requires p0_evidence entries")
            not_passed = [item["id"] for item in normalized if item["status"] != "pass"]
            if not_passed:
                raise EvidenceError(
                    "channel=latest but P0 evidence is not pass: " + ", ".join(not_passed)
                )
    return {
        "version": evidence_version,
        "channel": channel,
        "p0_touched": touched,
        "p0_latest_ready": latest_ready,
        "p0_evidence": normalized,
    }


def changed_paths(repo: Path, prev_tag: str, current_tag: str) -> list[str]:
    if not prev_tag:
        return []
    result = subprocess.run(
        ["git", "-C", str(repo), "diff", "--name-only", f"{prev_tag}..{current_tag}"],
        check=False,
        capture_output=True,
        text=True,
        encoding="utf-8",
    )
    if result.returncode != 0:
        raise EvidenceError(
            f"cannot diff {prev_tag}..{current_tag}: {result.stderr.strip() or result.returncode}"
        )
    return [line.strip() for line in result.stdout.splitlines() if line.strip()]


def decide(data: dict, version: str | None, changed: list[str]) -> dict:
    evidence = validate_evidence(data, version)
    touched_by_path = sorted(
        path for path in changed if path.replace("\\", "/") in P0_SENSITIVE_PATHS
    )
    if not evidence["p0_touched"] and touched_by_path:
        raise EvidenceError(
            "P0-sensitive paths changed but evidence says p0_touched=false: "
            + ", ".join(touched_by_path)
        )
    channel = evidence["channel"]
    return {
        **evidence,
        "channel": channel,
        "prerelease": channel == "prerelease",
        "make_latest": channel == "latest",
        "p0_paths_changed": touched_by_path,
    }


def write_github_output(path: Path, decision: dict) -> None:
    lines = [
        f"channel={decision['channel']}",
        f"prerelease={'true' if decision['prerelease'] else 'false'}",
        f"make_latest={'true' if decision['make_latest'] else 'false'}",
        f"p0_touched={'true' if decision['p0_touched'] else 'false'}",
        f"p0_latest_ready={'true' if decision['p0_latest_ready'] else 'false'}",
    ]
    with path.open("a", encoding="utf-8") as handle:
        handle.write("\n".join(lines) + "\n")


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--evidence", default=str(ROOT / "docs" / "release-evidence.json"))
    parser.add_argument("--version", default="")
    parser.add_argument("--tag", default="")
    parser.add_argument("--prev-tag", default="")
    parser.add_argument("--repo", default=str(ROOT))
    parser.add_argument("--output", default="")
    parser.add_argument("--env-output", default="")
    args = parser.parse_args(argv)

    try:
        data = load_evidence(Path(args.evidence))
        changed = changed_paths(Path(args.repo), args.prev_tag, args.tag) if args.tag else []
        decision = decide(data, args.version or None, changed)
    except EvidenceError as exc:
        print(f"RELEASE_CHANNEL: FAIL - {exc}", file=sys.stderr)
        return 1

    print(
        "RELEASE_CHANNEL: "
        f"{decision['channel']} "
        f"(prerelease={decision['prerelease']}, make_latest={decision['make_latest']}, "
        f"p0_touched={decision['p0_touched']}, p0_latest_ready={decision['p0_latest_ready']})"
    )
    if decision["p0_paths_changed"]:
        print("P0 sensitive paths: " + ", ".join(decision["p0_paths_changed"]))
    if args.output:
        write_github_output(Path(args.output), decision)
    if args.env_output:
        with Path(args.env_output).open("a", encoding="utf-8") as handle:
            handle.write(f"RELEASE_CHANNEL={decision['channel']}\n")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
