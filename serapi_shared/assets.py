# -*- coding: utf-8 -*-
"""个人资产：本地词典查询、StarDict 读取/编译、个人库与活用还原（纯本地）。"""

from __future__ import annotations

import json
import gzip
import struct
import sys
import time
import uuid
from pathlib import Path

try:
    from serapi_shared.userdata import data_dir
except Exception:  # pragma: no cover - direct script import
    from userdata import data_dir

ASSET_DIR = data_dir() / "assets"
PERSONAL_JSON = ASSET_DIR / "personal.json"
PERSONAL_STARDICT = ASSET_DIR / "personal"
CONFIG_PATH = ASSET_DIR / "config.json"

# P2-07 local dictionary resource limits. Reference measurement (2026-12-26):
# Tomoshi installer asset has .ifo 231 B, .idx 11,867,009 B / 495,646 entries,
# .dict.dz 7,472,683 B -> 23,092,698 B decompressed (ratio 3.09). The limits
# leave headroom for legitimate dictionaries while bounding memory/CPU use.
MAX_IFO_BYTES = 1 * 1024 * 1024            # 1 MiB
MAX_IDX_BYTES = 64 * 1024 * 1024           # 64 MiB
MAX_IDX_ENTRIES = 1_000_000                # ~2x Tomoshi 495,646
MAX_DICT_BYTES = 64 * 1024 * 1024          # 64 MiB plain or decompressed (.dz)
MAX_DICT_COMPRESSED_BYTES = 64 * 1024 * 1024  # 64 MiB .dict.dz on disk
MAX_DICT_RATIO = 64                        # decompressed / compressed cap
MAX_JSON_DICT_BYTES = 16 * 1024 * 1024     # JSON glossary / thesaurus file
MAX_JSON_DICT_ENTRIES = 200_000
MAX_PERSONAL_JSON_BYTES = 16 * 1024 * 1024
MAX_PERSONAL_ENTRIES = 200_000
_GZIP_CHUNK_BYTES = 256 * 1024


class DictionaryReadError(ValueError):
    """Path-free error code for a rejected local dictionary."""


def _read_gzip_limited(path, compressed_size):
    """Stream a .dict.dz into memory with decompressed-size and ratio caps.

    Uses gzip.GzipFile chunked reads instead of gzip.decompress() so a gzip
    bomb is rejected before it is materialized in memory.
    """
    limit = min(MAX_DICT_BYTES, max(1024 * 1024, max(1, int(compressed_size)) * MAX_DICT_RATIO))
    out = bytearray()
    try:
        with open(path, "rb") as raw, gzip.GzipFile(fileobj=raw, mode="rb") as gz:
            while True:
                chunk = gz.read(_GZIP_CHUNK_BYTES)
                if not chunk:
                    break
                if len(out) + len(chunk) > limit:
                    if limit < MAX_DICT_BYTES and len(out) + len(chunk) <= MAX_DICT_BYTES:
                        raise DictionaryReadError("dictionary-compression-ratio")
                    raise DictionaryReadError("dictionary-too-large")
                out += chunk
    except DictionaryReadError:
        raise
    except Exception:
        raise DictionaryReadError("dictionary-compressed-corrupt")
    return out


def _bundled_dict_roots():
    """词典目录：用户数据目录优先，其次安装目录/源码仓库。"""
    roots = []
    # Setup 不再打包词典；用户自行安装到 ~/.serapi/dictionaries。
    try:
        roots.append(data_dir() / "dictionaries")
    except Exception:
        pass
    if getattr(sys, "frozen", False):
        try:
            exe_dir = Path(sys.executable).resolve().parent
            roots.append(exe_dir / "dictionaries")          # resources/sidecar/dictionaries
            roots.append(exe_dir.parent / "dictionaries")   # resources/dictionaries (extraResources)
            roots.append(exe_dir.parent.parent / "dictionaries")  # installer app-root/dictionaries
        except Exception:
            pass
    try:
        roots.append(Path(__file__).resolve().parent.parent / "dictionaries")
    except Exception:
        pass
    return roots


def bundled_dict_path(name):
    """按目录名找用户/安装目录中的词典基名（.../dictionaries/<name>/<name>）。"""
    name = str(name or "").strip()
    if not name:
        return ""
    for root in _bundled_dict_roots():
        base = root / name / name
        if Path(str(base) + ".json").exists():
            return str(base) + ".json"
        if Path(str(base) + ".ifo").exists() or Path(str(base) + ".dict.dz").exists():
            return str(base)
    return ""


STATUSES = ("验证中", "已验证", "废弃")


def normalize_status(value):
    status = str(value or "").strip()
    return status if status in STATUSES else "验证中"


def normalize_tags(value):
    if isinstance(value, str):
        parts = value.replace("，", ",").replace("、", ",").split(",")
    elif isinstance(value, (list, tuple)):
        parts = [str(item or "") for item in value]
    else:
        parts = []
    return [part.strip() for part in parts if part.strip()]


DEFAULT_DICTS = [
    {"name": "personal", "path": str(PERSONAL_STARDICT)},
    {"name": "tomoshi", "path": ""},
    {"name": "ja-zh", "path": ""},
    {"name": "ja-ja", "path": ""},
    {"name": "zh-ja", "path": ""},
    {"name": "jmdict", "path": ""},
]

DICT_LABELS = {
    "tomoshi": "Tomoshi 日中词典 · CC BY-SA 4.0",
}

# 常见繁体→简体（仅释义展示；查询词不动）。够覆盖游戏文本和词典释义高频字。
_T2S = str.maketrans({
    "們": "们", "個": "个", "這": "这", "說": "说", "對": "对", "與": "与", "為": "为",
    "來": "来", "時": "时", "會": "会", "開": "开", "關": "关", "問": "问", "題": "题",
    "學": "学", "國": "国", "語": "语", "詞": "词", "義": "义", "讀": "读", "書": "书",
    "體": "体", "點": "点", "麼": "么", "樣": "样", "現": "现", "發": "发", "經": "经",
    "過": "过", "還": "还", "進": "进", "運": "运", "動": "动", "裝": "装", "備": "备",
    "屬": "属", "於": "于", "並": "并", "級": "级", "給": "给", "確": "确", "認": "认",
    "證": "证", "據": "据", "轉": "转", "換": "换", "擊": "击", "敵": "敌", "傷": "伤",
    "復": "复", "藥": "药", "術": "术", "戰": "战", "鬥": "斗", "攻": "攻",
    "防": "防", "禦": "御", "級": "级", "驗": "验", "經": "经",
})

_DEINFLECT = [
    ("ませんでした", "る"), ("ません", "る"), ("ました", "る"), ("ます", "る"),
    ("なかった", "い"), ("なくて", "い"), ("かった", "い"), ("ければ", "い"),
    ("でした", "だ"), ("だった", "だ"), ("だったら", "だ"),
    ("られる", "る"), ("させる", "る"), ("られる", "る"),
    ("れる", "る"), ("せる", "る"), ("たい", "る"), ("ながら", "る"),
    ("れば", "る"), ("よう", "る"), ("ろう", "る"), ("って", "う"),
    ("った", "う"), ("んで", "む"), ("んだ", "む"), ("いて", "く"),
    ("いた", "く"), ("いで", "ぐ"), ("いだ", "ぐ"), ("して", "す"),
    ("した", "す"), ("って", "つ"), ("った", "つ"), ("て", "る"), ("た", "る"),
    ("で", "だ"), ("な", "だ"), ("に", "る"), ("は", "る"),
]

_DEINFLECT_MAP = {
    "食べ": ["食べる"], "見": ["見る"], "来": ["来る"], "し": ["する"], "し": ["する"],
    "行っ": ["行く"], "行った": ["行く"], "来た": ["来る"], "した": ["する"], "して": ["する"],
    "ない": ["ない"], "良": ["良い"], "よ": ["良い"], "良い": ["良い"],
}


def to_simplified(text: str) -> str:
    return str(text or "").translate(_T2S)


def deinflect(word: str) -> list[str]:
    """日语活用还原候选，按可信度排序；不追求完整 Yomitan 覆盖，覆盖游戏文本常见形。"""
    word = str(word or "").strip()
    if not word:
        return []
    out = [word]
    if word in _DEINFLECT_MAP:
        out.extend(_DEINFLECT_MAP[word])
    for suffix, base in _DEINFLECT:
        if word.endswith(suffix) and len(word) > len(suffix):
            stem = word[: -len(suffix)]
            cand = stem + base
            if cand not in out:
                out.append(cand)
            if len(out) >= 12:
                break
    # 一段动词词干：食べ + る
    if len(word) >= 2 and word[-1] in "えけげせぜてでねへべめれ":
        cand = word + "る"
        if cand not in out:
            out.append(cand)
    return out[:12]


class StarDict:
    """最小 StarDict 读取器：支持 .ifo/.idx/.dict，不支持压缩 idx。"""

    def __init__(self, base: str | Path):
        self.base = Path(base)
        if self.base.suffix.lower() == ".ifo":
            self.base = self.base.with_suffix("")
        self.ifo = self._find(".ifo")
        self.idx = self._find(".idx")
        self.dict = self._find(".dict") or self._find(".dict.dz")
        self.name = self.base.name
        self.preserve_script = False
        self.entries = {}
        self.words = []
        self.ok = False
        self.error = ""
        if not (self.ifo and self.idx and self.dict):
            # A missing base path is simply "not installed" (silent, no error).
            # A partially present dictionary is malformed and reports why.
            if self.base.exists() or self.ifo or self.idx or self.dict:
                self.error = "dictionary-missing-files"
            return
        try:
            self._load()
            self.ok = True
        except DictionaryReadError as exc:
            self.ok = False
            self.error = str(exc)
        except Exception:
            self.ok = False
            self.error = "dictionary-corrupt"

    def _find(self, suffix):
        direct = Path(str(self.base) + suffix)
        if direct.exists():
            return direct
        return None

    def _load(self):
        meta = {}
        try:
            ifo_size = self.ifo.stat().st_size
        except OSError:
            raise DictionaryReadError("dictionary-missing-files")
        if ifo_size > MAX_IFO_BYTES:
            raise DictionaryReadError("dictionary-ifo-too-large")
        try:
            ifo_text = self.ifo.read_text(encoding="utf-8", errors="replace")
        except OSError:
            raise DictionaryReadError("dictionary-corrupt")
        for line in ifo_text.splitlines():
            if "=" in line:
                k, v = line.split("=", 1)
                meta[k.strip()] = v.strip()
        if not meta:
            raise DictionaryReadError("dictionary-ifo-malformed")
        self.name = meta.get("bookname") or self.base.name
        try:
            idx_size = self.idx.stat().st_size
        except OSError:
            raise DictionaryReadError("dictionary-missing-files")
        if idx_size > MAX_IDX_BYTES:
            raise DictionaryReadError("dictionary-idx-too-large")
        try:
            data = self.idx.read_bytes()
        except OSError:
            raise DictionaryReadError("dictionary-corrupt")
        i = 0
        while i < len(data):
            end = data.find(b"\x00", i)
            if end < 0 or end + 9 > len(data):
                raise DictionaryReadError("dictionary-idx-malformed")
            if len(self.words) >= MAX_IDX_ENTRIES:
                raise DictionaryReadError("dictionary-too-many-entries")
            word = data[i:end].decode("utf-8", "replace")
            offset, size = struct.unpack(">II", data[end + 1:end + 9])
            self.words.append(word)
            self.entries.setdefault(word, []).append((offset, size))
            i = end + 9
        if self.dict.suffix.lower() == ".dz":
            try:
                compressed_size = self.dict.stat().st_size
            except OSError:
                raise DictionaryReadError("dictionary-missing-files")
            if compressed_size > MAX_DICT_COMPRESSED_BYTES:
                raise DictionaryReadError("dictionary-compressed-too-large")
            self._dict = _read_gzip_limited(self.dict, compressed_size)
        else:
            try:
                plain_size = self.dict.stat().st_size
            except OSError:
                raise DictionaryReadError("dictionary-missing-files")
            if plain_size > MAX_DICT_BYTES:
                raise DictionaryReadError("dictionary-too-large")
            try:
                self._dict = self.dict.read_bytes()
            except OSError:
                raise DictionaryReadError("dictionary-corrupt")
        dict_len = len(self._dict)
        for refs in self.entries.values():
            for offset, size in refs:
                if offset + size > dict_len:
                    raise DictionaryReadError("dictionary-corrupt")
        self._seq = meta.get("sametypesequence") or ""
        self.preserve_script = "simplified" in (
            str(meta.get("description") or "") + " " + str(meta.get("bookname") or "")
        ).lower()

    def lookup(self, word: str) -> list[str]:
        word = str(word or "")
        if not self.ok or not word:
            return []
        refs = self.entries.get(word)
        if not refs:
            low = word.casefold()
            for candidate in self.words:
                if candidate.casefold() == low:
                    refs = self.entries.get(candidate)
                    break
        out = []
        for offset, size in refs or []:
            raw = bytes(self._dict[offset:offset + size])
            if not self._seq and raw and raw[:1] in b"mhgxt":
                raw = raw[1:]
            text = raw.decode("utf-8", "replace")
            out.append(text)
        return out


class ThesaurusDictionary:
    """User-supplied term -> plain-text simplified-Chinese glossary (JSON object)."""

    def __init__(self, path: str | Path):
        self.path = Path(path)
        self.name = self.path.stem
        self.entries: dict[str, str] = {}
        self.ok = False
        self.preserve_script = True
        self.error = ""
        if not self.path.exists():
            return
        try:
            size = self.path.stat().st_size
        except Exception:
            self.error = "dictionary-read-failed"
            return
        if size > MAX_JSON_DICT_BYTES:
            self.error = "dictionary-too-large"
            return
        try:
            data = json.loads(self.path.read_text(encoding="utf-8"))
        except Exception:
            self.error = "dictionary-invalid-json"
            return
        if not isinstance(data, dict):
            self.error = "dictionary-invalid-json"
            return
        entries = {
            str(term): str(meaning)
            for term, meaning in data.items()
            if str(term).strip() and isinstance(meaning, str) and meaning.strip()
        }
        if len(entries) > MAX_JSON_DICT_ENTRIES:
            self.error = "dictionary-too-many-entries"
            return
        self.entries = entries
        self.ok = bool(self.entries)

    def lookup(self, word: str) -> list[str]:
        word = str(word or "")
        if not self.ok or not word:
            return []
        meaning = self.entries.get(word)
        if meaning is None:
            low = word.casefold()
            for term, value in self.entries.items():
                if term.casefold() == low:
                    meaning = value
                    break
        return [f"{word}\n{meaning}"] if meaning is not None else []


class DictionaryService:
    """查询优先级：个人库 > 配置的词典（Tomoshi / 用户 StarDict）；不含 TB。"""

    def __init__(self, personal: "PersonalLibrary | None" = None, config_path=None):
        self.config_path = Path(config_path or CONFIG_PATH)
        self.paths = self._load_paths()
        if personal is not None:
            self.personal = personal
        else:
            spec = next((item for item in self.paths if item.get("name") == "personal"), {})
            personal_json, personal_base = self._personal_paths(spec.get("path"))
            self.personal = PersonalLibrary(personal_json, personal_base)
        # The resolved personal library may have fallen back from a stale
        # legacy config path. Report the real location, not the stale path.
        for item in self.paths:
            if item.get("name") == "personal":
                item["path"] = str(self.personal.stardict_base)
        self._cache = {}

    @staticmethod
    def _personal_paths(configured):
        """Resolve the personal library from the legacy config path.

        Older PyQt configs point at .../assets/personal (a StarDict base) while
        the JSON lives beside it as personal.json. A configured path that no
        longer exists must not make the new default library disappear.
        """
        candidates = []
        raw = str(configured or "").strip()
        if raw:
            p = Path(raw)
            if p.suffix.lower() == ".json":
                candidates.append(p.with_suffix(""))
            else:
                candidates.append(p)
                candidates.append(p / "personal")
        for base in candidates:
            json_path = Path(str(base) + ".json")
            if json_path.exists() or Path(str(base) + ".ifo").exists() \
                    or Path(str(base) + ".dict.dz").exists():
                return json_path, base
        return PERSONAL_JSON, PERSONAL_STARDICT

    def _load_paths(self):
        config = {}
        try:
            config = json.loads(self.config_path.read_text(encoding="utf-8"))
        except Exception:
            config = {}
        entries = config.get("dictionaries") if isinstance(config, dict) else None
        if not isinstance(entries, list) or not entries:
            entries = DEFAULT_DICTS
        out = []
        for item in entries:
            if not isinstance(item, dict):
                continue
            name = str(item.get("name") or "").strip()
            path = str(item.get("path") or "").strip()
            if not path and name and name != "personal":
                path = bundled_dict_path(name)
            if name:
                out.append({"name": name, "path": path})
        names = [x["name"] for x in out]
        if "personal" not in names:
            out.insert(0, {"name": "personal", "path": str(PERSONAL_STARDICT)})
        names = [x["name"] for x in out]
        insert_at = 1 if out and out[0].get("name") == "personal" else 0
        for name in ("tomoshi",):
            if name in names:
                continue
            path = bundled_dict_path(name)
            if not path:
                continue
            out.insert(insert_at, {"name": name, "path": path})
            insert_at += 1
            names.append(name)
        return out

    def _dict(self, path):
        if not path:
            return None
        if path not in self._cache:
            self._cache[path] = (ThesaurusDictionary(path)
                                 if str(path).lower().endswith(".json")
                                 else StarDict(path))
        return self._cache[path]

    def query(self, word: str, max_candidates=3) -> dict:
        word = str(word or "").strip()
        if not word:
            return {"word": "", "hits": [], "candidates": []}
        candidates = deinflect(word)[:max_candidates]
        hits = []
        errors = []
        personal_error = str(getattr(self.personal, "load_error", "") or "")
        if personal_error:
            errors.append({"name": "personal", "error": personal_error})
        personal_hits = []
        for entry in self.personal.search(word) + self.personal.search_candidates(candidates):
            if entry not in personal_hits:
                personal_hits.append(entry)
        if personal_hits:
            hits.append({"name": "个人库", "priority": 0,
                         "entries": [format_personal(entry) for entry in personal_hits]})
        for spec in self.paths:
            if spec["name"] == "personal" or not spec["path"]:
                continue
            try:
                d = self._dict(spec["path"])
            except Exception:
                errors.append({"name": str(spec.get("name") or "词典"), "error": "dictionary-load-failed"})
                continue
            if d is None:
                continue
            if not d.ok:
                err = str(getattr(d, "error", "") or "")
                if err:
                    errors.append({"name": str(spec.get("name") or d.name), "error": err})
                continue
            found = []
            simplify = not bool(getattr(d, "preserve_script", False))
            try:
                for cand in candidates:
                    for text in d.lookup(cand):
                        found.append(_clean_definition(text, simplify=simplify))
                    if found:
                        break
            except Exception:
                errors.append({"name": str(spec.get("name") or d.name), "error": "dictionary-query-failed"})
                continue
            if found:
                label = DICT_LABELS.get(spec["name"], spec["name"] or d.name)
                hits.append({"name": label, "priority": len(hits),
                             "entries": found[:5]})
        return {"word": word, "hits": hits, "candidates": candidates, "errors": errors}


def _clean_definition(text: str, simplify: bool = True) -> str:
    import html
    import re
    text = str(text or "")
    text = re.sub(r"<br\s*/?>", "\n", text, flags=re.I)
    text = re.sub(r"<[^>]+>", " ", text)
    text = html.unescape(text)
    text = re.sub(r"[ \t]+", " ", text)
    if simplify:
        text = to_simplified(text)
    return text.strip()[:1200]


class PersonalLibrary:
    def __init__(self, path=None, stardict_base=None):
        self.path = Path(path or PERSONAL_JSON)
        self.stardict_base = Path(stardict_base or PERSONAL_STARDICT)
        self.load_error = ""
        self.entries = self._load()

    def _load(self):
        if not self.path.exists():
            return []
        try:
            size = self.path.stat().st_size
        except Exception:
            self.load_error = "personal-json-invalid"
            return []
        if size > MAX_PERSONAL_JSON_BYTES:
            self.load_error = "personal-json-too-large"
            return []
        try:
            data = json.loads(self.path.read_text(encoding="utf-8"))
        except Exception:
            self.load_error = "personal-json-invalid"
            return []
        entries = data.get("entries") if isinstance(data, dict) else data
        if entries is None:
            entries = []
        if not isinstance(entries, list):
            self.load_error = "personal-json-invalid"
            return []
        items = [e for e in entries if isinstance(e, dict)]
        if len(items) > MAX_PERSONAL_ENTRIES:
            self.load_error = "personal-too-many-entries"
            return []
        return items

    def save(self):
        if self.load_error:
            raise DictionaryReadError(self.load_error)
        self.path.parent.mkdir(parents=True, exist_ok=True)
        self.path.write_text(json.dumps(
            {"version": 1, "entries": self.entries},
            ensure_ascii=False, indent=2), encoding="utf-8")
        self.compile_stardict()

    def add(self, term, translation, *, reading="", note="", tags=None,
            example="", status="验证中", source="") -> dict:
        if self.load_error:
            raise DictionaryReadError(self.load_error)
        term = str(term or "").strip()
        translation = str(translation or "").strip()
        if not term:
            raise ValueError("词条不能为空")
        if not translation:
            raise ValueError("译法不能为空")
        entry = None
        for item in self.entries:
            if str(item.get("term") or "") == term:
                entry = item
                break
        if entry is None:
            entry = {"id": uuid.uuid4().hex[:12], "term": term, "reading": "",
                     "translations": [], "created": time.strftime("%Y-%m-%d %H:%M:%S")}
            self.entries.append(entry)
        if reading:
            entry["reading"] = str(reading).strip()
        trans = {"text": translation, "note": str(note or "").strip(),
                 "tags": normalize_tags(tags),
                 "example": str(example or "").strip(), "status": normalize_status(status),
                 "source": str(source or "").strip()}
        entry.setdefault("translations", []).append(trans)
        self.save()
        return entry

    def export_entries(self):
        """Return asset-shaped entries for the workspace personal library.

        The Electron workspace keeps the editable copy in localStorage. This
        stable shape lets it migrate legacy personal.json entries and push
        updates back without parsing the formatted definition text.
        """
        out = []
        for entry in self.entries:
            if not isinstance(entry, dict):
                continue
            term = str(entry.get("term") or "").strip()
            if not term:
                continue
            translations = []
            first = {}
            for tr in entry.get("translations") or []:
                if not isinstance(tr, dict):
                    continue
                text = str(tr.get("text") or "").strip()
                if not text:
                    continue
                if not first:
                    first = tr
                translations.append({"text": text, "note": str(tr.get("note") or "").strip()})
            if not translations:
                continue
            out.append({
                "term": term,
                "reading": str(entry.get("reading") or "").strip(),
                "tags": ", ".join(normalize_tags(first.get("tags"))),
                "status": normalize_status(first.get("status")),
                "example": str(first.get("example") or "").strip(),
                "created": entry.get("created") or "",
                "translations": translations,
            })
        return out

    def replace_entries(self, entries):
        """Replace the personal library from asset-shaped workspace entries."""
        normalized = []
        for entry in entries or []:
            if not isinstance(entry, dict):
                continue
            term = str(entry.get("term") or "").strip()
            if not term:
                continue
            status = normalize_status(entry.get("status"))
            tags = normalize_tags(entry.get("tags"))
            example = str(entry.get("example") or "").strip()
            translations = []
            for tr in entry.get("translations") or []:
                if not isinstance(tr, dict):
                    continue
                text = str(tr.get("text") or "").strip()
                if not text:
                    continue
                translations.append({
                    "text": text,
                    "note": str(tr.get("note") or "").strip(),
                    "tags": tags,
                    "example": example,
                    "status": normalize_status(tr.get("status") or status),
                    "source": str(tr.get("source") or "").strip(),
                })
            if not translations:
                continue
            normalized.append({
                "id": str(entry.get("id") or uuid.uuid4().hex[:12]),
                "term": term,
                "reading": str(entry.get("reading") or "").strip(),
                "translations": translations,
                "created": entry.get("created") or time.strftime("%Y-%m-%d %H:%M:%S"),
            })
        previous = self.entries
        previous_error = self.load_error
        self.entries = normalized
        self.load_error = ""
        try:
            self.save()
        except Exception:
            self.entries = previous
            self.load_error = previous_error
            raise
        return self.entries

    def all_entries(self):
        return list(self.entries)

    def search(self, term: str):
        term = str(term or "").strip()
        if not term:
            return []
        return [e for e in self.entries if str(e.get("term") or "") == term]

    def search_candidates(self, candidates):
        seen = set()
        out = []
        for term in candidates or []:
            for entry in self.search(term):
                key = str(entry.get("id"))
                if key not in seen:
                    seen.add(key)
                    out.append(entry)
        return out

    def compile_stardict(self):
        """把个人库编译成 StarDict 三件套；定义内是 HTML，供其他工具直接复用。"""
        self.stardict_base.parent.mkdir(parents=True, exist_ok=True)
        rows = []
        for entry in self.entries:
            term = str(entry.get("term") or "")
            if not term:
                continue
            html_parts = []
            reading = str(entry.get("reading") or "")
            if reading:
                html_parts.append("<b>读音：</b>" + _esc(reading))
            for tr in entry.get("translations") or []:
                if not isinstance(tr, dict):
                    continue
                line = "<div><b>" + _esc(str(tr.get("text") or "")) + "</b>"
                if tr.get("note"):
                    line += "　<span>" + _esc(str(tr.get("note"))) + "</span>"
                if tr.get("example"):
                    line += "<br><span>例：" + _esc(str(tr.get("example"))) + "</span>"
                html_parts.append(line + "</div>")
            rows.append((term, "\n".join(html_parts)))
        rows.sort(key=lambda x: x[0].encode("utf-8"))
        dict_data = bytearray()
        idx_data = bytearray()
        for term, definition in rows:
            raw = definition.encode("utf-8")
            idx_data += term.encode("utf-8") + b"\x00" + struct.pack(">II", len(dict_data), len(raw))
            dict_data += raw
        base = self.stardict_base
        base.parent.mkdir(parents=True, exist_ok=True)
        Path(str(base) + ".dict").write_bytes(bytes(dict_data))
        Path(str(base) + ".idx").write_bytes(bytes(idx_data))
        Path(str(base) + ".ifo").write_text(
            "StarDict's dict ifo file\nversion=3.0.0\nbookname=Serapi 个人库\n"
            "wordcount=%d\nidxfilesize=%d\nsametypesequence=h\n"
            % (len(rows), len(idx_data)), encoding="utf-8", newline="\n")


def _esc(value):
    import html
    return html.escape(str(value or ""))


def format_personal(entry: dict) -> str:
    lines = []
    reading = str(entry.get("reading") or "")
    lines.append(str(entry.get("term") or "") + (("　【" + reading + "】") if reading else ""))
    for tr in entry.get("translations") or []:
        if not isinstance(tr, dict):
            continue
        text = str(tr.get("text") or "")
        bits = [text]
        if tr.get("note"):
            bits.append("备注：" + str(tr["note"]))
        if tr.get("tags"):
            bits.append("标签：" + "·".join(str(x) for x in tr["tags"]))
        if tr.get("example"):
            bits.append("例：" + str(tr["example"]))
        lines.append("・" + "　".join(x for x in bits if x))
    return to_simplified("\n".join(lines))
