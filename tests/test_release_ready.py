# -*- coding: utf-8 -*-
"""Release readiness for the Serapi Electron app.

Offline only: version single-source, Electron packaging/installer config,
Setup-only distribution, user data migration, release workflow and release notes.
"""
import json
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def read(rel):
    with open(os.path.join(ROOT, rel), "r", encoding="utf-8") as f:
        return f.read()


def read_json(rel):
    return json.loads(read(rel))


# 1) Version is single-source and the compatibility shim points at it.
version_py = read(os.path.join("serapi_shared", "version.py"))
match = re.search(r'APP_VERSION\s*=\s*"([^"]+)"', version_py)
assert match, "serapi_shared/version.py missing APP_VERSION"
version = match.group(1)
assert re.fullmatch(r"\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?", version), version
assert "tag" in version_py.lower(), "version file must document tag/APP_VERSION"

# 2) Electron package: release scripts, icon, resources and NSIS settings.
pkg = read_json(os.path.join("electron", "package.json"))
assert pkg["version"] == version, (pkg["version"], version)
scripts = pkg["scripts"]
for name in ("build:sidecar", "dist", "dist:installer"):
    assert name in scripts, f"electron package missing script {name}"
build = pkg["build"]
assert build["win"]["icon"].endswith("app.ico")
assert any(item.get("from") == "../bridge" for item in build["extraResources"])
assert any(item.get("from") == "vendor/serapi-sidecar" for item in build["extraResources"])
assert not any(item.get("to") == "sidecar/dictionaries" for item in build["extraResources"]), \
    "bundled dictionaries must not be placed inside the PyInstaller sidecar folder"
assert not any(item.get("to") == "dictionaries" for item in build["extraResources"]), \
    "no bundled dictionary resources remain; Tomoshi is installer-optional"
assert not os.path.exists(os.path.join("dictionaries", "ja-zh-thesaurus")), \
    "bundled common dictionary payload stays removed"
assert build["win"]["target"] == ["nsis"], "Windows distribution must be Setup-only"
assert any("workspace/**" == item for item in build["files"])
nsis = build["nsis"]
assert nsis.get("include") == "installer/installer.nsh", \
    "optional Tomoshi installer page is wired"
assert nsis["allowToChangeInstallationDirectory"] is True
assert nsis["installerIcon"].endswith("app.ico")
assert nsis["installerHeader"].endswith(".bmp") and nsis["installerSidebar"].endswith(".bmp")
assert "Setup" in nsis["artifactName"]

# 3) PyInstaller sidecar build; the optional Tomoshi payload is staged for NSIS.
sidecar_build = read(os.path.join("electron", "scripts", "build-sidecar.cjs"))
for token in ["PyInstaller", "--onedir", "--hidden-import", "serapi_shared.assets", "sidecar.py"]:
    assert token in sidecar_build, f"build-sidecar.cjs missing {token!r}"
assert "installer-dictionaries" in read(os.path.join("electron", "scripts", "prepare-app-build.cjs")), \
    "build prep stages the optional Tomoshi dictionary payload"

# 4) User dictionaries live under the user data directory.
assets = read(os.path.join("serapi_shared", "assets.py"))
assert 'data_dir() / "dictionaries"' in assets, "add the user dictionary root"

# 5) User data: new .serapi path + one-time legacy migration.
userdata = read(os.path.join("serapi_shared", "userdata.py"))
for token in [".serapi", ".memodesk", "migrate_legacy_data", "MIGRATION_MARKER"]:
    assert token in userdata, f"userdata.py missing {token!r}"
assert "data_dir" in read(os.path.join("serapi_shared", "assets.py"))
assert ".serapi" in read(os.path.join("electron", "main.js"))
assert "serapi_shared.userdata" in read(os.path.join("electron", "sidecar.py"))

# 6) Release workflow details are covered by tests/test_release_workflow.py.

# 7) Release notes mention changes, contributors and the WebTrans delete limit.
notes = read(os.path.join("docs", "archive", "releases", "RELEASE_2.0.0.md"))
for token in ["更新内容", "贡献者", "Mameko230", "Guan Wei", "HTTP 405", "WebTrans"]:
    assert token in notes, f"release notes missing {token!r}"
assert "Serapi-Setup-2.0.0.exe" in notes

# 8) The contributor-facing unreleased ledger is the release-note source.
unreleased = read(os.path.join("docs", "UNRELEASED.md"))
for token in ["# 未发版变更", "## 待发版摘要", "## 条目", "## 详细记录", "docs/release-evidence.json"]:
    assert token in unreleased, f"docs/UNRELEASED.md missing {token!r}"
assert "## 未发布" not in read("CHANGELOG.md"), \
    "CHANGELOG must contain released versions only; put pending work in docs/UNRELEASED.md"
assert "docs/UNRELEASED.md" in read(os.path.join(".github", "pull_request_template.md")), \
    "PR template must require an UNRELEASED entry"
assert "docs/UNRELEASED.md" in read(os.path.join("docs", "RELEASE_CHECKLIST.md")), \
    "release checklist must move UNRELEASED entries into the release notes"

print("RELEASE_READY_TEST: PASS (offline only)")
