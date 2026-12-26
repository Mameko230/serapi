# -*- coding: utf-8 -*-
"""Policy guard for the current trimmed N1–N24 matrix and accepted-issue ledger."""
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SMOKE = ROOT / "docs" / "SMOKE.md"
BUGS = ROOT / "docs" / "BUGS.md"


def section(text: str, start: str, end: str) -> str:
    head = text.index(start)
    tail = text.index(end, head)
    return text[head:tail]


def main() -> int:
    smoke = SMOKE.read_text(encoding="utf-8")
    matrix = section(smoke, "## N1–N24 全量安装版矩阵", "## F9-REGEX")
    numbers = [int(value) for value in re.findall(r"^\|\s*N(\d+)\s", matrix, re.M)]
    expected_numbers = list(range(1, 19)) + list(range(21, 25))
    assert numbers == expected_numbers, f"remaining N1–N24 rows must be complete (N19/N20 removed), got {numbers}"
    assert "v2.5.5 的全量矩阵尚未重跑" in matrix
    assert matrix.count("☐ 未验证") >= len(expected_numbers), "current matrix must not reuse old pass results"
    assert not re.search(r"^\|\s*N(?:19|20)\s", matrix, re.M), "removed context-card smoke rows must not return"

    bugs = BUGS.read_text(encoding="utf-8")
    ledger = section(bugs, "## 已接受未闭环 / revisit", "## 当前未闭环 / 待真机")
    for column in ("ID", "接受日期", "接受范围与条件", "计划重验版本（revisit）", "当前状态", "关闭/重验证据"):
        assert column in ledger, f"accepted ledger missing column {column!r}"
    rows = [line for line in ledger.splitlines() if re.match(r"^\|\s*E\d+\s*\|", line)]
    assert rows, "accepted ledger needs at least the closed E307 record"
    for row in rows:
        cells = [cell.strip() for cell in row.strip("|").split("|")]
        assert len(cells) == 6 and all(cells), f"accepted row must fill every revisit field: {row[:120]}"
    e307 = next(row for row in rows if "E307" in row)
    assert "closed" in e307 and "E385" in e307
    print("SMOKE_MATRIX_TEST: PASS")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
