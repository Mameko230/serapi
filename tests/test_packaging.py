# -*- coding: utf-8 -*-
"""Electron 打包资源回归：bridge manifest、i18n、sidecar QA 规则和 asar 文件集。"""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

manifest = json.loads((ROOT / "electron" / "bridge-scripts.json").read_text(encoding="utf-8"))
scripts = manifest.get("scripts") or []
assert scripts, "bridge-scripts.json has no scripts"
for name in scripts:
    assert (ROOT / "bridge" / name).exists(), f"missing bridge script: {name}"

pkg = json.loads((ROOT / "electron" / "package.json").read_text(encoding="utf-8"))
files = pkg.get("build", {}).get("files", [])
for required in ("main.js", "preload.js", "i18n.js", "error-codes.js", "workspace/**", "engine/**"):
    assert required in files, f"electron files missing {required!r}"
assert any(item.get("from") == "../bridge" for item in pkg["build"]["extraResources"])
bridge_resource = next(item for item in pkg["build"]["extraResources"] if item.get("to") == "bridge")
assert bridge_resource.get("filter") == ["bundle.js"], "packaged bridge ships only the prebuilt bundle"
assert pkg["scripts"].get("build:bridge") == "node scripts/build-bridge-bundle.cjs", \
    "packaging exposes the bridge bundle build step"
prepare = (ROOT / "electron" / "scripts" / "prepare-app-build.cjs").read_text(encoding="utf-8")
assert "build-bridge-bundle.cjs" in prepare, "packaging must generate the prebuilt bridge bundle"
main = (ROOT / "electron" / "main.js").read_text(encoding="utf-8")
assert "function loadBridgeBundle" in main and "bundle.js" in main, \
    "packaged app must inject the prebuilt bridge bundle"
assert not any(item.get("to") == "sidecar/dictionaries" for item in pkg["build"]["extraResources"]), \
    "bundled dictionaries must not be placed in the PyInstaller sidecar folder"
assert not any(item.get("to") == "dictionaries" for item in pkg["build"]["extraResources"]), \
    "no bundled dictionary resources remain; Tomoshi is installer-optional"
assert not (ROOT / "dictionaries" / "ja-zh-thesaurus").exists(), \
    "bundled common dictionary payload stays removed"
assert pkg["build"]["nsis"].get("include") == "installer/installer.nsh", \
    "installer optional Tomoshi page include is wired"
assert "installer-assets" in prepare and "installer-dictionaries" in prepare, \
    "build prep stages the optional Tomoshi payload"
assert "nsis" in pkg["build"]["win"]["target"], "Windows distribution must be Setup-only"
assert "portable" not in pkg["build"]["win"]["target"], "portable must not be built"

sidecar_build = (ROOT / "electron" / "scripts" / "build-sidecar.cjs").read_text(encoding="utf-8")
for token in ("PyInstaller", "--onedir", "serapi_shared.write_policy", "qa_rules.json", "sidecar.py"):
    assert token in sidecar_build, f"build-sidecar.cjs missing {token!r}"
for locale in ("zh-CN", "en"):
    for ns in ("app", "electron", "inject"):
        assert (ROOT / "i18n" / locale / f"{ns}.json").exists(), f"missing i18n {locale}/{ns}.json"
assert (ROOT / "serapi_shared" / "qa_rules.json").exists(), "shared QA rules missing"

sys.path.insert(0, str(ROOT / "electron"))
import sidecar  # noqa: E402
qa = sidecar._qa_config({})
assert qa.get("rules"), "sidecar must load serapi_shared/qa_rules.json"
assert not (ROOT / "app").exists(), "PyQt6 app/ must stay archived"
assert not (ROOT / "Serapi.spec").exists(), "legacy PyInstaller spec must stay archived"
print("PACKAGING_TEST: PASS", len(scripts), "bridge scripts")
