# -*- coding: utf-8 -*-
"""Full dictionary overlay contract: states, all entries, neutral sources, glass sync."""
import importlib.util
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
WORKSPACE = ROOT / "electron" / "workspace"
HTML = (WORKSPACE / "index.html").read_text(encoding="utf-8")
CSS = (WORKSPACE / "styles.css").read_text(encoding="utf-8")
VIEW = (WORKSPACE / "dictionary-view.js").read_text(encoding="utf-8")
APP = (WORKSPACE / "app.js").read_text(encoding="utf-8")
FILTER = (WORKSPACE / "filter-glue.js").read_text(encoding="utf-8")
SIDECAR = (ROOT / "electron" / "sidecar.py").read_text(encoding="utf-8")


def main():
    # Overlay chrome and dynamic targets exist.
    for token in ("dictOverlay", "dictModal", "dictTitle", "dictReadingRow", "dictSourceNav",
                  "dictEntries", "dictClose", "dictSummary", "dictSearchForm", "dictSearchInput"):
        assert token in HTML, f"missing full-dictionary target: {token}"
    assert 'id="dictOverlay" hidden' in HTML, "full dictionary is a closed overlay by default"
    assert 'role="dialog"' in HTML and 'aria-modal="true"' in HTML

    # "查看全部" opens the full overlay for the current card word, not a second lookup.
    assert "function openDictionaryAll(" in APP and "dictionaryViewController.openFromCard()" in APP
    assert "dictionaryViewController = window.SerapiDictionaryView.create({" in APP
    assert "openDictionaryAll" in FILTER
    assert '$("#openDict").addEventListener("click", () => openDictionaryAll());' in FILTER
    assert '$("#openDict").addEventListener("click", () => lookupCurrentWord());' not in FILTER

    # Real multi-entry shape: iterate every entry of every source, never first-only.
    assert "for (const raw of hit.entries)" in VIEW
    assert "entry.items.map(" in VIEW
    assert "dictv-source-count" in VIEW and "条词条" in VIEW
    assert "senseCount" in VIEW and "个义项" in VIEW

    # Loading / empty / error / retry / candidate / long-entry controls.
    for token in ("dictv-loading", "dictv-spinner", "dictv-state-empty", "dictv-state-error",
                  "data-dict-retry", "data-dict-candidate", "data-dict-toggle",
                  "data-dict-long", "dictv-sense-list", "measureLongEntries",
                  "aria-busy", "prefers-reduced-motion"):
        assert token in VIEW or token in CSS, f"missing dictionary state/control: {token}"
    assert "openForWord(currentWord)" in VIEW, "retry repeats the current word"
    assert "dictionary.query" in VIEW
    assert "entries[:2]" not in SIDECAR and "hits[:3]" not in SIDECAR, "sidecar must not truncate the full-dictionary shape"

    # No source numbering / no source hue: source identity is text (name + license).
    for token in ("nav-order", "source-order", "dictv-source-order"):
        assert token not in VIEW and token not in CSS, f"source numbering must stay removed: {token}"
    dict_section = CSS[CSS.index("/* module: dictionary-view"):]
    for token in ("--amber", ".jade", ".amber", "#175847", "#85450d"):
        assert token not in dict_section, f"dictionary sources must not bind a hue: {token}"

    # Glass material follows the main workspace settings.
    for token in (
        "body.has-window-bg #dictOverlay .dictv-modal",
        "body.dark.has-window-bg #dictOverlay .dictv-modal",
        "body.bg-edge-only #dictOverlay .dictv-modal",
        "body.perf-lite.has-window-bg #dictOverlay .dictv-modal",
        "backdrop-filter: blur(18px)",
        "backdrop-filter: blur(22px) saturate(1.04)",
        "--panel-alpha",
        "body.dark #dictOverlay .dictv-modal",
        "var(--panel-soft)",
        "var(--panel-dim)",
    ):
        assert token in dict_section, f"dictionary glass is not synced with workspace settings: {token}"
    assert "--font-dict-head" in CSS
    assert CSS.count("var(--font-dict-head)") >= 2

    # The sidecar must return every entry and every source for the full view.
    spec = importlib.util.spec_from_file_location("serapi_sidecar_dictv", ROOT / "electron" / "sidecar.py")
    sidecar_module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(sidecar_module)
    class FakeService:
        def query(self, word, max_candidates=3):
            return {
                "word": word,
                "candidates": ["かける"],
                "hits": [
                    {"name": "Tomoshi 日中词典 · CC BY-SA 4.0",
                     "entries": ["e%d" % i for i in range(5)]},
                    {"name": "另一部词典", "entries": ["x1", "x2"]},
                    {"name": "第三部词典", "entries": ["y1"]},
                    {"name": "第四部词典", "entries": ["z1"]},
                ],
            }
    original = sidecar_module._dictionary_service
    sidecar_module._dictionary_service = lambda: FakeService()
    try:
        reply = sidecar_module._dictionary_query({"word": "かける"})
    finally:
        sidecar_module._dictionary_service = original
    assert reply["ok"] is True
    assert len(reply["hits"]) == 4, "all matching dictionaries must reach the full view"
    assert len(reply["hits"][0]["entries"]) == 5, "all entries of かける must reach the full view"
    assert reply["hits"][1]["entries"] == ["x1", "x2"]

    print("DICTIONARY_VIEW_CONTRACT: PASS")


if __name__ == "__main__":
    main()
