# -*- coding: utf-8 -*-
"""P2-07 (security/privacy audit 2026-12-26): local dictionary read limits.

Offline, synthetic StarDict/JSON fixtures in a temp dir; never touches the real
user dictionary/profile. Covers file-size limits, streaming gzip decompression
caps/ratio rejection, idx entry-count/malformed/out-of-range rejection, JSON and
personal-library limits with no silent overwrite, and the clear error channel
through DictionaryService + sidecar dictionary.query/dictionary.info.
"""
import gzip
import json
import struct
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
sys.path.insert(0, str(ROOT / "electron"))

from serapi_shared import assets  # noqa: E402
import sidecar  # noqa: E402

LIMIT_NAMES = (
    "MAX_IFO_BYTES", "MAX_IDX_BYTES", "MAX_IDX_ENTRIES", "MAX_DICT_BYTES",
    "MAX_DICT_COMPRESSED_BYTES", "MAX_DICT_RATIO", "MAX_JSON_DICT_BYTES",
    "MAX_PERSONAL_JSON_BYTES",
)
for name in LIMIT_NAMES:
    assert hasattr(assets, name), "missing dictionary resource limit constant: " + name

# Measured Tomoshi reference (installer-assets/tomoshi, 2026-12-26):
#   ifo 231 B; idx 11,867,009 B / 495,646 entries; dict.dz 7,472,683 B ->
#   23,092,698 B decompressed (ratio 3.09). Limits must not reject it.
assert assets.MAX_IFO_BYTES >= 231
assert assets.MAX_IDX_BYTES >= 11_867_009
assert assets.MAX_IDX_ENTRIES >= 495_646
assert assets.MAX_DICT_BYTES >= 23_092_698
assert assets.MAX_DICT_COMPRESSED_BYTES >= 7_472_683
assert assets.MAX_DICT_RATIO >= 3.1


def _ifo_text(wordcount=1, idxsize=0):
    return (
        "StarDict's dict ifo file\nversion=3.0.0\nbookname=Synthetic Dictionary\n"
        "wordcount=%d\nidxfilesize=%d\nsametypesequence=h\n" % (wordcount, idxsize)
    )


def _idx_bytes(entries):
    out = bytearray()
    for word, offset, size in entries:
        out += word.encode("utf-8") + b"\x00" + struct.pack(">II", offset, size)
    return bytes(out)


def _base(root, name, idx_bytes, dict_bytes=None, dict_dz=None, ifo_text=None):
    base = root / name
    ifo = ifo_text if ifo_text is not None else _ifo_text(1, len(idx_bytes))
    Path(str(base) + ".ifo").write_text(ifo, encoding="utf-8")
    Path(str(base) + ".idx").write_bytes(idx_bytes)
    if dict_dz is not None:
        Path(str(base) + ".dict.dz").write_bytes(dict_dz)
    elif dict_bytes is not None:
        Path(str(base) + ".dict").write_bytes(dict_bytes)
    return base


def _star(root, name, entries, payload, gzip_dict=False):
    idx = _idx_bytes(entries)
    if gzip_dict:
        return _base(root, name, idx, dict_dz=gzip.compress(payload))
    return _base(root, name, idx, dict_bytes=payload)


def _patch(names_values):
    """Temporarily override module constants; returns a restore callable."""
    saved = {name: getattr(assets, name) for name, _ in names_values}
    for name, value in names_values:
        setattr(assets, name, value)
    def restore():
        for name, value in saved.items():
            setattr(assets, name, value)
    return restore


with tempfile.TemporaryDirectory() as tmp:
    root = Path(tmp)

    # 1) Normal small StarDict (plain + gzip) still works and reports no error.
    payload = b"synthetic definition"
    for gz in (False, True):
        base = _star(root, "normal-dz" if gz else "normal", [("synthetic", 0, len(payload))], payload, gzip_dict=gz)
        st = assets.StarDict(base)
        assert st.ok, (gz, st.error)
        assert st.error == "", st.error
        assert st.lookup("synthetic") == [payload.decode("utf-8")], st.lookup("synthetic")
        assert st.words == ["synthetic"], st.words

    # 2) Real Tomoshi asset (if checked out) loads under the default limits.
    tomoshi_base = ROOT / "installer-assets" / "tomoshi" / "tomoshi"
    if Path(str(tomoshi_base) + ".ifo").exists():
        tomoshi = assets.StarDict(tomoshi_base)
        assert tomoshi.ok, "Tomoshi must fit the resource limits: %r" % (tomoshi.error,)
        assert tomoshi.error == ""
        assert len(tomoshi.words) == 495_646, len(tomoshi.words)
        assert tomoshi.lookup("食べる") and "吃" in tomoshi.lookup("食べる")[0]
    else:
        print("Tomoshi asset not present in this checkout; reference-size assertions still enforced")

    # 3) gzip bomb: streaming GzipFile with ratio/decompressed caps, never the
    # one-shot gzip.decompress() that would materialize the whole bomb.
    original_decompress = assets.gzip.decompress
    def _forbidden_decompress(*_a, **_k):
        raise AssertionError("P2-07: must not call gzip.decompress() for .dict.dz")
    assets.gzip.decompress = _forbidden_decompress
    try:
        bomb_payload = b"\x00" * (2 * 1024 * 1024)
        bomb_idx = _idx_bytes([("bomb", 0, 16)])
        bomb_base = _base(root, "bomb", bomb_idx, dict_dz=gzip.compress(bomb_payload))
        st = assets.StarDict(bomb_base)
        assert st.ok is False, "gzip bomb must be rejected"
        assert "ratio" in st.error or "too-large" in st.error, st.error
    finally:
        assets.gzip.decompress = original_decompress

    # 4) Decompressed-size cap applies even when the compression ratio is low.
    restore = _patch([("MAX_DICT_BYTES", 1000), ("MAX_DICT_COMPRESSED_BYTES", 10 ** 6), ("MAX_DICT_RATIO", 1000)])
    try:
        base = _star(root, "big-decompressed", [("big", 0, 10)], b"A" * 5000, gzip_dict=True)
        st = assets.StarDict(base)
        assert st.ok is False and "too-large" in st.error, st.error
    finally:
        restore()

    # 5) Per-file size limits (sparse files: no large allocations in the test).
    def oversized(name, attr, suffix):
        base = _star(root, name, [("synthetic", 0, 4)], b"abcd")
        target = Path(str(base) + suffix)
        if suffix == ".dict":
            target.write_bytes(b"abcd")
        # grow sparsely past the (possibly patched) limit
        with open(target, "wb") as fh:
            fh.truncate(getattr(assets, attr) + 1)
        return base

    restore = _patch([("MAX_IFO_BYTES", 32)])
    try:
        base = _star(root, "big-ifo", [("synthetic", 0, 4)], b"abcd")
        Path(str(base) + ".ifo").write_text(_ifo_text(1, 1) + "pad" * 40, encoding="utf-8")
        st = assets.StarDict(base)
        assert st.ok is False and "ifo" in st.error and "too-large" in st.error, st.error
    finally:
        restore()

    restore = _patch([("MAX_IDX_BYTES", 32)])
    try:
        base = oversized("big-idx", "MAX_IDX_BYTES", ".idx")
        st = assets.StarDict(base)
        assert st.ok is False and "idx" in st.error and "too-large" in st.error, st.error
    finally:
        restore()

    restore = _patch([("MAX_DICT_BYTES", 32)])
    try:
        base = oversized("big-dict", "MAX_DICT_BYTES", ".dict")
        st = assets.StarDict(base)
        assert st.ok is False and "too-large" in st.error, st.error
    finally:
        restore()

    restore = _patch([("MAX_DICT_COMPRESSED_BYTES", 32)])
    try:
        base = _star(root, "big-dz", [("synthetic", 0, 4)], b"abcd", gzip_dict=True)
        with open(str(base) + ".dict.dz", "wb") as fh:
            fh.truncate(33)
        st = assets.StarDict(base)
        assert st.ok is False and "compressed" in st.error and "too-large" in st.error, st.error
    finally:
        restore()

    # 6) idx entry-count limit (small override; default limit is checked against
    # the real Tomoshi 495,646-entry dictionary above).
    restore = _patch([("MAX_IDX_ENTRIES", 4)])
    try:
        base = _star(root, "too-many-entries",
                     [("e%d" % i, 0, 4) for i in range(5)], b"abcd")
        st = assets.StarDict(base)
        assert st.ok is False and "too-many" in st.error, st.error
    finally:
        restore()

    # 7) Malformed / truncated idx and out-of-range dict references fail closed.
    base = _base(root, "bad-idx", b"broken\x00\x01\x02", dict_bytes=b"abcd")
    st = assets.StarDict(base)
    assert st.ok is False and ("malformed" in st.error or "corrupt" in st.error), st.error

    base = _base(root, "out-of-range", _idx_bytes([("x", 0, 999)]), dict_bytes=b"abcd")
    st = assets.StarDict(base)
    assert st.ok is False and ("corrupt" in st.error or "range" in st.error), st.error

    # Missing parts: silent-unavailable when the base path simply does not
    # exist; a half-present dictionary reports an explicit error.
    missing = assets.StarDict(root / "does-not-exist")
    assert missing.ok is False and missing.error == "", missing.error
    half = root / "half"
    Path(str(half) + ".ifo").write_text(_ifo_text(), encoding="utf-8")
    st = assets.StarDict(half)
    assert st.ok is False and "missing" in st.error, st.error

    # 8) JSON thesaurus limits: size, entry count, malformed JSON.
    big_json = root / "big.json"
    big_json.write_text(json.dumps({"synthetic": "x" * 200}), encoding="utf-8")
    restore = _patch([("MAX_JSON_DICT_BYTES", 64)])
    try:
        td = assets.ThesaurusDictionary(big_json)
        assert td.ok is False and "too-large" in td.error, td.error
    finally:
        restore()

    many_json = root / "many.json"
    many_json.write_text(json.dumps({"a": "1", "b": "2", "c": "3"}), encoding="utf-8")
    restore = _patch([("MAX_JSON_DICT_ENTRIES", 2)])
    try:
        td = assets.ThesaurusDictionary(many_json)
        assert td.ok is False and "too-many" in td.error, td.error
    finally:
        restore()

    bad_json = root / "bad.json"
    bad_json.write_text("{not json", encoding="utf-8")
    td = assets.ThesaurusDictionary(bad_json)
    assert td.ok is False and "invalid" in td.error, td.error

    good_json = root / "good.json"
    good_json.write_text(json.dumps({"synthetic term": "synthetic gloss"}), encoding="utf-8")
    td = assets.ThesaurusDictionary(good_json)
    assert td.ok is True and td.error == "" and td.lookup("synthetic term"), td.error

    # 9) Personal library over-limit/malformed: load reports the error and an
    # implicit save (add) must NOT overwrite the rejected file (P0-09).
    original_personal = '{"entries":[{"term":"synthetic","translations":[{"text":"syn"}]}]}'
    for name, content, expected in (
        ("personal-too-big.json", original_personal + " " * 200, "too-large"),
        ("personal-bad.json", "{broken", "invalid"),
    ):
        p = root / name
        p.write_text(content, encoding="utf-8")
        restore = _patch([("MAX_PERSONAL_JSON_BYTES", 64)])
        try:
            lib = assets.PersonalLibrary(p, root / (name + "-star"))
            assert lib.entries == [], lib.entries
            assert expected in lib.load_error, lib.load_error
            try:
                lib.add("new term", "new translation")
                raised = False
            except Exception:
                raised = True
            assert raised, "over-limit/malformed personal.json must not be silently overwritten"
            assert p.read_text(encoding="utf-8") == content, "original personal.json content must stay intact"
            assert lib.entries == [], "a rejected personal add must not leave an unsaved in-memory entry"
        finally:
            restore()

    # Explicit replace remains the user-controlled way to repair the library.
    bad = root / "personal-repair.json"
    bad.write_text("{broken", encoding="utf-8")
    repair = assets.PersonalLibrary(bad, root / "personal-repair-star")
    repair.replace_entries([{"term": "synthetic", "translations": [{"text": "syn"}]}])
    assert repair.export_entries() and repair.export_entries()[0]["term"] == "synthetic"

    # 10) DictionaryService collects errors; sidecar query/info reuse the clear
    # error channel (ok:false + error/detail; info per-path error).
    personal_lib = assets.PersonalLibrary(root / "svc-personal.json", root / "svc-personal")
    cfg = root / "svc-config.json"
    cfg.write_text(json.dumps({"dictionaries": [
        {"name": "personal", "path": str(root / "svc-personal")},
        {"name": "bomb", "path": str(big_json)},
        {"name": "good", "path": str(good_json)},
    ]}), encoding="utf-8")
    restore = _patch([("MAX_JSON_DICT_BYTES", 64)])
    try:
        svc = assets.DictionaryService(personal=personal_lib, config_path=cfg)
        result = svc.query("synthetic term")
        assert any(e.get("name") == "bomb" and "too-large" in e.get("error", "") for e in result.get("errors", [])), result
        assert any(h.get("name") == "good" for h in result.get("hits", [])), result

        original_service = sidecar._DICT_SERVICE
        sidecar._DICT_SERVICE = svc
        try:
            reply = sidecar._dictionary_query({"word": "synthetic term"})
            assert reply["ok"] is True and reply.get("hits"), reply
            assert any(e.get("error", "").endswith("too-large") for e in reply.get("errors", [])), reply

            only_bad = assets.DictionaryService(personal=personal_lib, config_path=cfg)
            # Query a word with no hit from any valid dictionary: the bomb error
            # must surface as a clear sidecar error rather than an empty success.
            sidecar._DICT_SERVICE = only_bad
            missing = sidecar._dictionary_query({"word": "unmatched synthetic word"})
            assert missing["ok"] is False, missing
            assert "too-large" in (str(missing.get("error", "")) + " " + str(missing.get("detail", ""))), missing

            info = sidecar._dictionary_info({})
            assert info["ok"] is True, info
            bomb_info = next(p for p in info["paths"] if p["name"] == "bomb")
            assert bomb_info["ready"] is False and "too-large" in bomb_info.get("error", ""), bomb_info
        finally:
            sidecar._DICT_SERVICE = original_service
    finally:
        restore()

    # 11) Sidecar personal export reports a rejected personal file instead of
    # pretending the library is empty.
    broken = root / "personal-export-bad.json"
    broken.write_text("{broken", encoding="utf-8")
    bad_export_lib = assets.PersonalLibrary(broken, root / "personal-export-bad-star")
    svc_bad = assets.DictionaryService(personal=bad_export_lib, config_path=cfg)
    original_service = sidecar._DICT_SERVICE
    sidecar._DICT_SERVICE = svc_bad
    try:
        exp = sidecar._dictionary_personal_export({})
        assert exp["ok"] is False, exp
        assert "invalid" in (str(exp.get("error", "")) + " " + str(exp.get("detail", ""))), exp
        added = sidecar._dictionary_add({"term": "synthetic", "translation": "syn"})
        assert added["ok"] is False, added
        assert "invalid" in str(added.get("error", "")), added
        assert broken.read_text(encoding="utf-8") == "{broken", "rejected personal file is not overwritten"
    finally:
        sidecar._DICT_SERVICE = original_service

print("AUDIT_BRIDGE_DICTIONARY_LIMITS_TEST: PASS")
