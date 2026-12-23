# -*- coding: utf-8 -*-
"""User data path migration: legacy .memodesk -> .serapi."""
import sys
import tempfile
import json
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from serapi_shared.userdata import MIGRATION_MARKER, migrate_legacy_data


def main():
    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp)
        legacy = root / ".memodesk"
        target = root / ".serapi"
        (legacy / "assets").mkdir(parents=True)
        (legacy / "webengine" / "Cache").mkdir(parents=True)
        (legacy / "app.json").write_text('{"memoq_url":"demo"}', encoding="utf-8")
        (legacy / "drafts.json").write_text("[]", encoding="utf-8")
        (legacy / "assets" / "personal.json").write_text("[]", encoding="utf-8")
        (legacy / "webengine" / "Cache" / "x").write_text("cache", encoding="utf-8")

        first = migrate_legacy_data(target=target, legacy=legacy)
        assert first["ok"], first
        assert (target / "app.json").exists()
        assert (target / "drafts.json").exists()
        assert (target / "assets" / "personal.json").exists()
        assert not (target / "webengine").exists(), "Chromium cache must not migrate"
        assert (target / MIGRATION_MARKER).exists()

        (target / "app.json").write_text('{"memoq_url":"new"}', encoding="utf-8")
        second = migrate_legacy_data(target=target, legacy=legacy)
        assert second.get("skipped") is True
        assert "new" in (target / "app.json").read_text(encoding="utf-8")

    # Existing installs already have the old migration marker. The personal
    # dictionary must still be repaired once without overwriting new assets.
    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp)
        legacy = root / ".memodesk"
        target = root / ".serapi"
        (legacy / "assets" / "personal").mkdir(parents=True)
        (legacy / "assets" / "personal.json").write_text("[]", encoding="utf-8")
        (legacy / "assets" / "personal" / "personal.ifo").write_text("legacy", encoding="utf-8")
        (target / "assets").mkdir(parents=True)
        (target / "assets" / "config.json").write_text('{"new":true}', encoding="utf-8")
        (target / MIGRATION_MARKER).write_text("{}", encoding="utf-8")

        repaired = migrate_legacy_data(target=target, legacy=legacy)
        assert repaired.get("skipped") is True
        assert (target / "assets" / "personal.json").exists()
        assert (target / "assets" / "personal" / "personal.ifo").exists()
        assert '{"new":true}' == (target / "assets" / "config.json").read_text(encoding="utf-8")

    # A legacy assets/config.json personal path must be rewritten to the
    # migrated .serapi location, including when the legacy tree is already gone.
    for legacy_exists in (True, False):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            legacy = root / ".memodesk"
            target = root / ".serapi"
            (target / "assets").mkdir(parents=True)
            if legacy_exists:
                (legacy / "assets" / "personal").mkdir(parents=True)
                (legacy / "assets" / "personal.json").write_text("[]", encoding="utf-8")
                (target / MIGRATION_MARKER).write_text("{}", encoding="utf-8")
            (target / "assets" / "config.json").write_text(json.dumps({"dictionaries": [
                {"name": "personal", "path": str(legacy / "assets" / "personal")},
                {"name": "ja-zh", "path": ""},
            ]}), encoding="utf-8")
            migrated = migrate_legacy_data(target=target, legacy=legacy)
            assert migrated["ok"], migrated
            config = json.loads((target / "assets" / "config.json").read_text(encoding="utf-8"))
            assert config["dictionaries"][0]["path"] == str(target / "assets" / "personal"), config
            assert config["dictionaries"][1] == {"name": "ja-zh", "path": ""}, config

    print("USERDATA_MIGRATION_TEST: PASS")


if __name__ == "__main__":
    main()
