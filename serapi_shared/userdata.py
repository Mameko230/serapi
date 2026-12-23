# -*- coding: utf-8 -*-
"""Serapi user-data directory and one-time migration from the legacy MemoDesk path."""

from __future__ import annotations

import json
import os
import shutil
from pathlib import Path

DATA_DIR_NAME = ".serapi"
LEGACY_DIR_NAME = ".memodesk"
MIGRATION_MARKER = ".migrated-from-memodesk"

# Only real user data. Never copy Chromium/Qt caches or crash logs.
MIGRATE_FILES = (
    "app.json",
    "drafts.json",
    "ui.json",
    "ui_state.json",
    "tag_rules.json",
    "qa_rules.json",
    "bg.png",
    "bg.jpg",
    "bg.jpeg",
    "update.json",
)
MIGRATE_DIRS = ("assets",)


def data_dir() -> Path:
    override = os.environ.get("SERAPI_DATA_DIR")
    if override:
        return Path(override).expanduser()
    return Path.home() / DATA_DIR_NAME


def legacy_dir() -> Path:
    return Path.home() / LEGACY_DIR_NAME


def _copy_missing_tree(src: Path, dst: Path) -> None:
    if not src.exists():
        return
    if src.is_dir():
        dst.mkdir(parents=True, exist_ok=True)
        for child in src.iterdir():
            _copy_missing_tree(child, dst / child.name)
        return
    if src.is_file() and not dst.exists():
        dst.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(src, dst)


def _repair_personal_assets(target: Path, legacy: Path, report: dict) -> None:
    """Repair the personal dictionary once, even if the old migration marker exists.

    Older versions skipped the whole legacy assets directory when .serapi/assets
    had already been created for config/history. That left personal.json and
    personal/ behind forever.
    """
    legacy_assets = legacy / "assets"
    target_assets = target / "assets"
    marker = target_assets / ".personal-migration-v2"
    if not legacy_assets.exists() or marker.exists():
        return
    for name in ("personal.json", "personal"):
        _copy_missing_tree(legacy_assets / name, target_assets / name)
    target_assets.mkdir(parents=True, exist_ok=True)
    marker.write_text("migrated", encoding="utf-8")
    report.setdefault("copied", []).append("assets/personal*")


def _repair_personal_dictionary_path(target: Path, legacy: Path, report: dict) -> None:
    """Rewrite a stale legacy personal-library path in assets/config.json.

    The old config points at ``.memodesk\\assets\\personal`` even after the
    actual personal files were migrated to ``.serapi``. Keeping that path made
    dictionary diagnostics and the dictionary card look at the wrong place.
    """
    cfg = target / "assets" / "config.json"
    if not cfg.is_file():
        return
    try:
        data = json.loads(cfg.read_text(encoding="utf-8"))
        entries = data.get("dictionaries") if isinstance(data, dict) else None
        if not isinstance(entries, list):
            return
        target_base = str(target / "assets" / "personal")
        legacy_prefix = str(legacy).replace("\\", "/").rstrip("/").lower()
        changed = False
        for item in entries:
            if not isinstance(item, dict) or str(item.get("name") or "") != "personal":
                continue
            old = str(item.get("path") or "").strip()
            if not old:
                continue
            normalized = old.replace("\\", "/").lower()
            if not (legacy_prefix and normalized.startswith(legacy_prefix)
                    or "/.memodesk/" in normalized or normalized.endswith("/.memodesk")):
                continue
            if old != target_base:
                item["path"] = target_base
                changed = True
        if changed:
            cfg.write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
            report.setdefault("copied", []).append("assets/config.json:personal-path")
    except Exception:
        # A malformed config must never block startup or personal migration.
        pass


def migrate_legacy_data(target: Path | None = None, legacy: Path | None = None) -> dict:
    target = Path(target) if target is not None else data_dir()
    legacy = Path(legacy) if legacy is not None else legacy_dir()
    report = {"ok": True, "target": str(target), "legacy": str(legacy), "copied": []}
    target.mkdir(parents=True, exist_ok=True)
    if not legacy.exists() or legacy.resolve() == target.resolve():
        _repair_personal_dictionary_path(target, legacy, report)
        return report
    marker = target / MIGRATION_MARKER
    if marker.exists():
        report["skipped"] = True
        try:
            _repair_personal_assets(target, legacy, report)
            _repair_personal_dictionary_path(target, legacy, report)
        except Exception as exc:  # repair must never block startup
            report["ok"] = False
            report["error"] = str(exc)
        return report
    try:
        for name in MIGRATE_FILES:
            src = legacy / name
            if not src.is_file():
                continue
            dst = target / name
            if dst.exists():
                continue
            shutil.copy2(src, dst)
            report["copied"].append(name)
        for name in MIGRATE_DIRS:
            src = legacy / name
            if not src.is_dir():
                continue
            dst = target / name
            _copy_missing_tree(src, dst)
            report["copied"].append(name + "/")
        marker.write_text(
            json.dumps({"from": str(legacy), "copied": report["copied"]}, ensure_ascii=False, indent=1),
            encoding="utf-8",
        )
        _repair_personal_assets(target, legacy, report)
        _repair_personal_dictionary_path(target, legacy, report)
    except Exception as exc:  # migration must never block startup
        report["ok"] = False
        report["error"] = str(exc)
    return report
