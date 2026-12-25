# -*- coding: utf-8 -*-
"""Release body comes from evidence, never from a hand-written metadata line."""
import hashlib
import importlib.util
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SCRIPT = ROOT / "scripts" / "release_notes.py"
spec = importlib.util.spec_from_file_location("_serapi_release_notes", SCRIPT)
release_notes = importlib.util.module_from_spec(spec)
spec.loader.exec_module(release_notes)

TMP = ROOT / ".dev-runtime" / "test-release-notes"
INSTALLER = TMP / "Serapi-Setup-9.9.9.exe"
NOTES = "- 合成修复 A\n- 合成修复 B"


def evidence(**overrides):
    data = {
        "schema": 1,
        "version": "9.9.9",
        "channel": "latest",
        "p0_touched": True,
        "p0_latest_ready": True,
        "p0_evidence": [{"id": "P0-01", "status": "pass", "smoke": "E65"}],
        "notes": NOTES,
    }
    data.update(overrides)
    return data


def main() -> int:
    TMP.mkdir(parents=True, exist_ok=True)
    INSTALLER.write_bytes(b"fake-installer")
    try:
        digest = hashlib.sha256(b"fake-installer").hexdigest()
        body = release_notes.render(evidence(), "9.9.9", INSTALLER)
        assert "# Serapi 9.9.9（稳定版 / Latest）" in body
        assert "release-channel: latest" in body
        assert NOTES in body
        assert f"installer: Serapi-Setup-9.9.9.exe 14 bytes SHA256 {digest}" in body
        assert "| P0-01 | pass | E65 |" in body

        summary = re.search(r"##\s*更新摘要\s*\n([\s\S]*?)(?=\n##\s|$)", body)
        assert summary and summary.group(1).strip() == NOTES

        pre = evidence(channel="prerelease", p0_latest_ready=False,
                       p0_evidence=[{"id": "P0-01", "status": "pending", "smoke": "E65"}])
        pre_body = release_notes.render(pre, "9.9.9", INSTALLER)
        assert "预发布 / Prerelease" in pre_body and "release-channel: prerelease" in pre_body
        assert "release-channel: latest" not in pre_body

        changed = release_notes.render(evidence(notes="- 另一份摘要"), "9.9.9", INSTALLER)
        assert "- 另一份摘要" in changed and NOTES not in changed
        assert release_notes.render(evidence(), "9.9.9", INSTALLER) == body

        for bad in (evidence(notes="摘要\n## 手加小节"), evidence(notes="")):
            try:
                release_notes.render(bad, "9.9.9", INSTALLER)
            except release_notes.EvidenceError:
                pass
            else:
                raise AssertionError("invalid evidence notes must fail closed")
        for args in (("9.9.8", INSTALLER), ("9.9.9", TMP / "wrong.exe")):
            try:
                release_notes.render(evidence(), args[0], args[1])
            except release_notes.EvidenceError:
                pass
            else:
                raise AssertionError("mismatched version/installer must fail closed")
    finally:
        INSTALLER.unlink(missing_ok=True)
        try:
            TMP.rmdir()
        except OSError:
            pass
    print("RELEASE_NOTES_TEST: PASS")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
