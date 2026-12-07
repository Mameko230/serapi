# -*- coding: utf-8 -*-
"""CSS module ownership markers and generated font-audit contract."""
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CSS = ROOT / "electron" / "workspace" / "styles.css"
AUDIT = ROOT / "docs" / "FONT_AUDIT.md"

REQUIRED_MARKERS = ("filter", "target-editor", "hits", "tag", "settings", "update")


def main():
    css = CSS.read_text(encoding="utf-8")
    markers = [m.group(1).strip() for m in re.finditer(r"/\*\s*module:\s*([^*]+?)\s*\*/", css)]
    assert len(markers) >= 6, f"styles.css needs at least 6 module section markers, got {len(markers)}"
    for required in REQUIRED_MARKERS:
        assert any(required in marker for marker in markers), (
            f"styles.css has no module marker for {required!r}; got {markers}"
        )

    assert AUDIT.is_file(), "docs/FONT_AUDIT.md is missing; run python scripts/font_audit.py --write"
    audit = AUDIT.read_text(encoding="utf-8")
    assert "## 清单" in audit and "font-size" in audit and "font-family" in audit, (
        "docs/FONT_AUDIT.md must be the generated audit table"
    )
    assert "python scripts/font_audit.py --write" in audit, "audit must document its generation command"

    print(f"STYLE_MODULES_TEST: PASS ({len(markers)} markers, audit {len(audit.splitlines())} lines)")


if __name__ == "__main__":
    main()
