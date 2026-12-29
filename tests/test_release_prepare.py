# -*- coding: utf-8 -*-
"""Release preparation helper: local version/evidence/changelog sync."""
from __future__ import annotations

import importlib.util
import json
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SCRIPT = ROOT / "scripts" / "release_prepare.py"
spec = importlib.util.spec_from_file_location("_serapi_release_prepare", SCRIPT)
release_prepare = importlib.util.module_from_spec(spec)
spec.loader.exec_module(release_prepare)

SUMMARY = "- **新增**：合成功能\n- **修复**：合成问题\n\n- 边界：合成限制"


def write_repo(root: Path, *, p0_latest_ready: bool = False,
               summary: str | None = SUMMARY, changelog_newline: str = "\n") -> None:
    (root / "serapi_shared").mkdir(parents=True, exist_ok=True)
    (root / "electron").mkdir(exist_ok=True)
    (root / "docs").mkdir(exist_ok=True)
    (root / "serapi_shared" / "version.py").write_text(
        '# -*- coding: utf-8 -*-\nAPP_VERSION = "1.2.3"\n', encoding="utf-8"
    )
    (root / "electron" / "package.json").write_text(
        '{\n  "name": "serapi-electron",\n  "version": "1.2.3",\n'
        '  "private": true\n}\n',
        encoding="utf-8",
    )
    (root / "electron" / "package-lock.json").write_text(
        '{\n  "name": "serapi-electron",\n  "version": "1.2.3",\n'
        '  "lockfileVersion": 3,\n  "packages": {\n    "": {\n'
        '      "name": "serapi-electron",\n      "version": "1.2.3",\n'
        '      "dependencies": {}\n    },\n'
        '    "node_modules/demo": {\n      "version": "9.9.9"\n    }\n  }\n}\n',
        encoding="utf-8",
    )
    evidence = {
        "schema": 1,
        "version": "1.2.3",
        "channel": "prerelease",
        "p0_touched": True,
        "p0_latest_ready": p0_latest_ready,
        "p0_evidence": [{"id": "P0-01", "status": "pending", "smoke": "E65"}],
        "notes": "- 旧摘要",
    }
    (root / "docs" / "release-evidence.json").write_text(
        json.dumps(evidence, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    unreleased = [
        "# 未发版变更",
        "",
        "## 待发版摘要",
        "",
        "（待发版）",
        "",
    ]
    if summary is not None:
        unreleased.extend([
            "## 发布摘要",
            "",
            "<!-- 发版时由 scripts/release_prepare.py 读取 -->",
            summary,
            "",
        ])
    unreleased.extend([
        "## 条目",
        "",
        "| 状态 | 类型 | 标题 | PR / commit | 作者 | 真机/冒烟 |",
        "|---|---|---|---|---|---|",
        "| 待发版 | 功能 | 合成功能（E1） | 待开 PR | lead | 离线通过 |",
        "",
        "## 详细记录",
        "",
        "### E1 合成功能",
        "",
        "- synthetic",
        "",
    ])
    (root / "docs" / "UNRELEASED.md").write_text(
        "\n".join(unreleased), encoding="utf-8"
    )
    changelog = (
        "# 更新记录\n\n> 说明\n\n## 1.2.3（2026-01-02，latest）\n\n- 当前版本\n\n"
        "## 1.2.2（2026-01-01，latest）\n\n- 旧版本\n\n"
    )
    (root / "CHANGELOG.md").write_bytes(
        changelog.replace("\n", changelog_newline).encode("utf-8")
    )


def read(path: Path) -> str:
    return path.read_text(encoding="utf-8")


def main() -> int:
    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp)
        write_repo(root)
        assert release_prepare.check_repo(root) == [], release_prepare.check_repo(root)

        dry = release_prepare.prepare(root, "1.2.4", "prerelease", date="2026-12-30")
        assert dry["written"] is False
        assert dry["version"] == "1.2.4"
        assert dry["notes"] == SUMMARY
        assert read(root / "serapi_shared" / "version.py").count("1.2.3") == 1
        assert len(dry["changed"]) >= 5

        result = release_prepare.prepare(
            root, "1.2.4", "prerelease", date="2026-12-30", write=True
        )
        assert result["written"] is True
        assert 'APP_VERSION = "1.2.4"' in read(root / "serapi_shared" / "version.py")
        pkg = json.loads(read(root / "electron" / "package.json"))
        lock = json.loads(read(root / "electron" / "package-lock.json"))
        assert pkg["version"] == "1.2.4"
        assert lock["version"] == "1.2.4"
        assert lock["packages"][""]["version"] == "1.2.4"
        assert lock["packages"]["node_modules/demo"]["version"] == "9.9.9"
        evidence = json.loads(read(root / "docs" / "release-evidence.json"))
        assert evidence["version"] == "1.2.4"
        assert evidence["channel"] == "prerelease"
        assert evidence["notes"] == SUMMARY
        assert evidence["p0_evidence"] == [
            {"id": "P0-01", "status": "pending", "smoke": "E65"}
        ]
        changelog = read(root / "CHANGELOG.md")
        assert changelog.startswith("# 更新记录\n\n> 说明\n\n## 1.2.4（2026-12-30，prerelease）\n")
        assert SUMMARY in changelog
        assert "## 1.2.3（2026-01-02，latest）" in changelog
        assert "## 1.2.2（2026-01-01，latest）" in changelog
        assert release_prepare.check_repo(root) == []

        # Re-running the same version updates notes/changelog without duplicating.
        rerun = release_prepare.prepare(
            root, "1.2.4", "prerelease", date="2026-12-30",
            notes="- 修订后的摘要", write=True,
        )
        assert rerun["notes"] == "- 修订后的摘要"
        changelog = read(root / "CHANGELOG.md")
        assert changelog.count("## 1.2.4（") == 1
        assert "- 修订后的摘要" in changelog

    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp)
        write_repo(root, p0_latest_ready=False)
        before = read(root / "serapi_shared" / "version.py")
        try:
            release_prepare.prepare(
                root, "1.2.5", "latest", date="2026-12-30", write=True
            )
        except release_prepare.EvidenceError:
            pass
        else:
            raise AssertionError("latest with pending P0 evidence must fail closed")
        assert read(root / "serapi_shared" / "version.py") == before

    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp)
        write_repo(root)
        assert release_prepare.main(["--repo", str(root), "--check"]) == 0
        assert release_prepare.main([
            "--repo", str(root), "--version", "1.2.4",
            "--channel", "prerelease", "--date", "2026-12-30",
        ]) == 0
        assert 'APP_VERSION = "1.2.3"' in read(root / "serapi_shared" / "version.py")
        assert release_prepare.main([
            "--repo", str(root), "--version", "1.2.4",
            "--channel", "prerelease", "--date", "2026-12-30",
            "--write",
        ]) == 0
        assert 'APP_VERSION = "1.2.4"' in read(root / "serapi_shared" / "version.py")

    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp)
        write_repo(root, summary=None)
        try:
            release_prepare.prepare(root, "1.2.4", "prerelease", date="2026-12-30")
        except release_prepare.EvidenceError as exc:
            assert "发布摘要" in str(exc)
        else:
            raise AssertionError("missing release summary must fail closed")

    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp)
        write_repo(root)
        try:
            release_prepare.prepare(
                root, "1.2.4", "prerelease", date="2026-12-30",
                notes="- 合法摘要\n## 手加标题",
            )
        except release_prepare.EvidenceError:
            pass
        else:
            raise AssertionError("notes with '## ' headings must fail closed")

    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp)
        write_repo(root, changelog_newline="\r\n")
        release_prepare.prepare(
            root, "1.2.4", "prerelease", date="2026-12-30", write=True
        )
        raw = (root / "CHANGELOG.md").read_bytes()
        assert b"\r\n" in raw and b"\n\n" not in raw.replace(b"\r\n", b"")
        assert b"## 1.2.4" in raw

    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp)
        write_repo(root)
        package = root / "electron" / "package.json"
        package.write_text(
            package.read_text(encoding="utf-8").replace('"version": "1.2.3"', '"version": "0.0.0"'),
            encoding="utf-8",
        )
        assert release_prepare.check_repo(root), "version mismatch must be reported"
        assert release_prepare.main(["--repo", str(root), "--check"]) == 1

    print("RELEASE_PREPARE_TEST: PASS")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
