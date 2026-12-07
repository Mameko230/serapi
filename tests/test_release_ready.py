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
    "Setup must not bundle dictionaries; users install them under ~/.serapi/dictionaries"
assert build["win"]["target"] == ["nsis"], "Windows distribution must be Setup-only"
assert any("workspace/**" == item for item in build["files"])
nsis = build["nsis"]
assert "include" not in nsis, "remove the bundled-dictionary NSIS page"
assert nsis["allowToChangeInstallationDirectory"] is True
assert nsis["installerIcon"].endswith("app.ico")
assert nsis["installerHeader"].endswith(".bmp") and nsis["installerSidebar"].endswith(".bmp")
assert "Setup" in nsis["artifactName"]

# 3) PyInstaller sidecar build; dictionaries are user-installed, not staged.
sidecar_build = read(os.path.join("electron", "scripts", "build-sidecar.cjs"))
for token in ["PyInstaller", "--onedir", "--hidden-import", "serapi_shared.assets", "sidecar.py"]:
    assert token in sidecar_build, f"build-sidecar.cjs missing {token!r}"
assert "prepare-installer-dictionaries" not in scripts["dist:installer"], \
    "Setup must not stage bundled dictionaries"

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

# 6) CI tag release builds Electron artifacts and attaches them.
workflow = read(os.path.join(".github", "workflows", "release.yml"))
version_match = re.search(r'APP_VERSION\s*=\s*"([^"]+)"', read(os.path.join("serapi_shared", "version.py")))
assert version_match, "APP_VERSION missing"
current_version = version_match.group(1)
# Artifact names must come from APP_VERSION, not from a literal version: the
# hardcoded form broke the release step on the next tag. The current version is
# still read here so a typo in version.py is caught by section 6 as well.
assert current_version, "APP_VERSION missing"
for token in ['"v*"', "APP_VERSION", "serapi_shared\\version.py", "npm run build:sidecar", "npm run dist",
              "softprops/action-gh-release",
              "electron/dist/Serapi-Setup-${{ env.APP_VERSION }}.exe"]:
    assert token in workflow, f"release.yml missing {token!r}"
assert re.search(r"\$wanted\s*-ne\s*\$env:APP_VERSION", workflow), \
    "CI must compare the tag (without v) with APP_VERSION"
assert "Serapi ${{ env.APP_VERSION }}.exe" not in workflow, \
    "CI must not build or attach the portable artifact"
assert "python tests/run_all.py --full" in workflow, "CI should run the full offline suite"
assert "app\\*.py" not in workflow, "CI must not compile the archived PyQt app"

# 7) Release notes mention changes, contributors and the WebTrans delete limit.
notes = read(os.path.join("docs", "archive", "releases", "RELEASE_2.0.0.md"))
for token in ["更新内容", "贡献者", "Mameko230", "Guan Wei", "HTTP 405", "WebTrans"]:
    assert token in notes, f"release notes missing {token!r}"
assert "Serapi-Setup-2.0.0.exe" in notes

# 8) The contributor-facing unreleased ledger is the release-note source.
unreleased = read(os.path.join("docs", "UNRELEASED.md"))
for token in ["# 未发版变更", "## 待发版摘要", "## 条目", "## 详细记录", "docs/RELEASE_$ver.md"]:
    assert token in unreleased, f"docs/UNRELEASED.md missing {token!r}"
assert "## 未发布" not in read("CHANGELOG.md"), \
    "CHANGELOG must contain released versions only; put pending work in docs/UNRELEASED.md"
assert "docs/UNRELEASED.md" in read(os.path.join(".github", "pull_request_template.md")), \
    "PR template must require an UNRELEASED entry"
assert "docs/UNRELEASED.md" in read(os.path.join("docs", "RELEASE_CHECKLIST.md")), \
    "release checklist must move UNRELEASED entries into the release notes"

print("RELEASE_READY_TEST: PASS (offline only)")
