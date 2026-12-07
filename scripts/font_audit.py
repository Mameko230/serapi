#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Inventory hard-coded UI font declarations.

This is an audit, not a migration tool. It intentionally reports what is in
the product stylesheet; a value is only "needs review" until layout ownership
is checked by a human. Regenerate docs/FONT_AUDIT.md with:

    python scripts/font_audit.py --write
"""
from __future__ import annotations

import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CSS = ROOT / "electron" / "workspace" / "styles.css"
PRODUCT_FILES = [
    ROOT / "electron" / "workspace" / "styles.css",
    ROOT / "electron" / "tabstrip" / "index.html",
]
PROPS = ("font-family", "font-size")


def module_sections(text: str) -> list[tuple[int, str]]:
    return [(m.start(), m.group(1).strip()) for m in re.finditer(r"/\*\s*module:\s*([^*]+?)\s*\*/", text)]


def line_of(text: str, offset: int) -> int:
    return text.count("\n", 0, offset) + 1


def nearest_section(sections: list[tuple[int, str]], offset: int) -> str:
    current = "unassigned"
    for position, name in sections:
        if position > offset:
            break
        current = name
    return current


def tokenized(value: str) -> bool:
    return "var(" in value or "calc(" in value or value.strip() in ("inherit", "revert", "unset")


def layout_bound(block: str, selector: str) -> bool:
    text = block + " " + selector
    if re.search(r"(height|line-height|min-height|max-height|width|size|padding)", text):
        return True
    return bool(re.search(r"(icon|btn|button|tag|pill|badge|canvas|editor|seg|hit)", text, re.I))


def audit_file(path: Path):
    text = path.read_text(encoding="utf-8")
    sections = module_sections(text) if path == CSS else []
    rows = []
    for match in re.finditer(r"([^{}]+)\{([^{}]*)\}", text):
        selector = " ".join(match.group(1).split())
        if selector.startswith("@"):
            continue
        block = match.group(2)
        for declaration in block.split(";"):
            decl = " ".join(declaration.split())
            prop = next((p for p in PROPS if decl.lower().startswith(p + ":")), "")
            if not prop:
                continue
            value = decl.split(":", 1)[1].strip()
            if not value:
                continue
            rows.append({
                "file": path.relative_to(ROOT).as_posix(),
                "line": line_of(text, match.start()),
                "section": nearest_section(sections, match.start()),
                "selector": selector,
                "prop": prop,
                "value": value,
                "tokenized": tokenized(value),
                "layout": layout_bound(block, selector),
            })
    return rows


def main() -> int:
    rows = []
    for path in PRODUCT_FILES:
        if path.is_file():
            rows.extend(audit_file(path))
    total = len(rows)
    token = sum(1 for row in rows if row["tokenized"])
    raw_family = [row for row in rows if row["prop"] == "font-family" and not row["tokenized"]]
    raw_size = [row for row in rows if row["prop"] == "font-size" and not row["tokenized"]]
    layout = [row for row in rows if row["layout"]]

    print("# 字体/字号审计")
    print()
    print("> 生成命令：`python scripts/font_audit.py --write`。这是清单，不是自动迁移；layout 列只是风险提示。")
    print()
    print("## 汇总")
    print()
    print("```text")
    print(f"文件: {', '.join(path.relative_to(ROOT).as_posix() for path in PRODUCT_FILES if path.is_file())}")
    print(f"font-family/font-size 声明: {total}")
    print(f"已走 token/calc: {token}")
    print(f"裸 font-family: {len(raw_family)}")
    print(f"裸 font-size: {len(raw_size)}")
    print(f"可能布局绑定（含 height/line-height/组件 selector）: {len(layout)}")
    print("```")
    print()
    print("## 分类与批次")
    print()
    print("- `token`：已经使用 `var()`/`calc()`/继承值，不改。")
    print("- `裸值` + 无布局风险：优先迁移到 `--ui-font-*` 语义 token；一批只改同一类选择器。")
    print("- `裸值` + 布局风险：先确认是否与固定行高/控件高度/画布绑定；保留时必须在选择器旁注释原因。")
    print("- 编辑器 `--editor-fs`、Tag pill、按钮/图标固定尺寸不机械替换。")
    print("- 每批迁移后跑全量测试、Electron contracts，并用合成数据做字号/行高视觉对比；不要一次改 262 处。")
    print()
    print("## 清单")
    print()
    print("| # | 文件:行 | 模块段 | 选择器 | 属性 | 当前值 | 状态 | 布局风险 |")
    print("|---:|---|---|---|---|---|---|---|")
    for index, row in enumerate(rows, 1):
        status = "token" if row["tokenized"] else "裸值"
        layout_text = "审查" if row["layout"] else ""
        print(
            f"| {index} | `{row['file']}:{row['line']}` | {row['section']} | `{row['selector']}` | "
            f"`{row['prop']}` | `{row['value']}` | {status} | {layout_text} |"
        )
    return 0


if __name__ == "__main__":
    if "--write" in sys.argv:
        import io
        buffer = io.StringIO()
        original = sys.stdout
        sys.stdout = buffer
        try:
            code = main()
        finally:
            sys.stdout = original
        (ROOT / "docs" / "FONT_AUDIT.md").write_text(buffer.getvalue(), encoding="utf-8")
        raise SystemExit(code)
    raise SystemExit(main())
