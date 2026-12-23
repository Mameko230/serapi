#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Build the optional Tomoshi StarDict payload from the Open Data SQLite export.

Usage:
    python scripts/build_tomoshi_dictionary.py --db <tomoshi-dict-open.db> --out installer-assets/tomoshi

The Open Data export is downloaded separately from Zenodo (DOI
10.5281/zenodo.22672054) and decompressed with zstd. This script only reads the
local SQLite file; it never downloads or sends data.
"""
import argparse
import gzip
import json
import sqlite3
import struct
from pathlib import Path

POS = {
    "noun (common) (futsuumeishi)": "名",
    "noun or participle which takes the aux. verb suru": "名·サ变",
    "Ichidan verb": "一段",
    "transitive verb": "他动",
    "intransitive verb": "自动",
    "adverb (fukushi)": "副",
    "adjective (keiyoushi)": "い形",
    "na-adjective (keiyodoshi)": "な形",
    "interjection (kandoushi)": "叹",
    "expressions (phrases, clauses, etc.)": "惯用",
    "particle": "助",
    "auxiliary verb": "助动",
    "pronoun": "代",
    "conjunction": "接续",
    "prefix": "前缀",
    "suffix": "后缀",
    "proper noun": "专名",
    "numeric": "数",
    "counter": "量词",
    "adnominal": "连体",
    "adverb taking the to particle": "副（と）",
}


def pos_label(pos):
    out = []
    for value in pos or []:
        if value in POS:
            label = POS[value]
        elif str(value).startswith("Godan verb"):
            label = "五段"
        elif str(value).startswith("Ichidan verb"):
            label = "一段"
        elif str(value).startswith("adjective"):
            label = "形"
        elif str(value).startswith("noun"):
            label = "名"
        else:
            label = value
        if label not in out:
            out.append(label)
    return "・".join(out)


def definition(entry, zh):
    kanji = [k.get("text", "") for k in entry.get("kanji", []) if k.get("text")]
    kana = [k.get("text", "") for k in entry.get("kana", []) if k.get("text")]
    head = " / ".join(dict.fromkeys(kanji + kana))
    reading = " / ".join(dict.fromkeys(kana))
    lines = [head] if head else []
    if reading and reading != head:
        lines.append(reading)
    all_pos = []
    for sense in entry.get("senses") or []:
        for value in sense.get("pos") or []:
            if value not in all_pos:
                all_pos.append(value)
    label = pos_label(all_pos)
    if label:
        lines.append("【" + label + "】")
    senses = zh.get("senses") or {}
    keys = sorted(senses, key=lambda value: int(value) if str(value).isdigit() else 999)
    rows = []
    for key in keys:
        glosses = [
            str(g.get("text") or "").strip()
            for g in (senses.get(key) or {}).get("glosses") or []
            if str(g.get("text") or "").strip()
        ]
        if glosses:
            rows.append("；".join(glosses))
    if not rows:
        for sense in entry.get("senses") or []:
            glosses = [
                str(g.get("text") or "").strip()
                for g in sense.get("glosses") or []
                if g.get("lang") == "zho" and str(g.get("text") or "").strip()
            ]
            if glosses:
                rows.append("；".join(glosses))
    for index, text in enumerate(rows[:12], start=1):
        lines.append(f"{index}. {text}")
    if len(rows) > 12:
        lines.append(f"… 还有 {len(rows) - 12} 个义项")
    return "\n".join(lines).strip()


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--db", required=True)
    parser.add_argument("--out", required=True)
    args = parser.parse_args()
    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    con = sqlite3.connect("file:" + str(Path(args.db).resolve()) + "?mode=ro", uri=True)
    forms = {}
    for text, entry_id in con.execute("select text, entry_id from forms"):
        forms.setdefault(entry_id, []).append(text)
    query = ("select e.id,e.is_common,e.data,z.data from entries e "
             "join zh_defs z on z.entry_id=e.id and z.locale='zh-CN'")
    entries = []
    for entry_id, _is_common, entry_data, zh_data in con.execute(query):
        entries.append((entry_id, definition(json.loads(entry_data), json.loads(zh_data))))
    dict_data = bytearray()
    refs = []
    for entry_id, text in entries:
        raw = text.encode("utf-8")
        offset = len(dict_data)
        dict_data += raw
        for form in sorted(set(forms.get(entry_id) or [])):
            if form:
                refs.append((form, offset, len(raw)))
    refs.sort(key=lambda item: item[0].encode("utf-8"))
    idx = bytearray()
    for form, offset, size in refs:
        idx += form.encode("utf-8") + b"\x00" + struct.pack(">II", offset, size)
    (out / "tomoshi.dict.dz").write_bytes(gzip.compress(bytes(dict_data), compresslevel=9, mtime=0))
    (out / "tomoshi.idx").write_bytes(bytes(idx))
    (out / "tomoshi.ifo").write_text(
        "StarDict's dict ifo file\nversion=3.0.0\n"
        "bookname=Tomoshi Japanese Dictionary (Open Data, zh-CN)\n"
        f"wordcount={len(refs)}\nidxfilesize={len(idx)}\n"
        "sametypesequence=h\n"
        "description=Simplified Chinese (zh-CN) open data; Japanese headwords preserved\n",
        encoding="utf-8", newline="\n")
    print(f"Tomoshi StarDict: {len(entries)} entries, {len(refs)} forms, {len(dict_data)} dict bytes")


if __name__ == "__main__":
    main()
