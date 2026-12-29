#!/usr/bin/env python3
"""Serapi Python sidecar (migration skeleton).

Newline-delimited JSON-RPC over stdio. This process is intentionally free of
PyQt imports; later steps add the real data/QA services behind the same
protocol.

Request:  {"id": 1, "method": "ping", "params": {}}
Response: {"id": 1, "ok": true, "result": {...}}
"""
import json
import math
import os
import sys
from pathlib import Path
from urllib.parse import urlsplit

if getattr(sys, "frozen", False):
    ROOT = Path(getattr(sys, "_MEIPASS", Path(sys.executable).resolve().parent))
else:
    ROOT = Path(__file__).resolve().parent.parent


def _ping(_params):
    return {
        "ok": True,
        "pid": os.getpid(),
        "python": sys.version.split()[0],
        "root": str(ROOT),
    }


def _version(_params):
    try:
        sys.path.insert(0, str(ROOT))
        from serapi_shared.version import APP_VERSION
        return {"version": APP_VERSION}
    except Exception as exc:  # pragma: no cover - sidecar bootstrap path
        return {"version": "unknown", "error": str(exc)}


def _config_path() -> Path:
    override = os.environ.get("SERAPI_CONFIG_PATH")
    if override:
        return Path(override)
    try:
        sys.path.insert(0, str(ROOT))
        from serapi_shared.userdata import data_dir
        return data_dir() / "app.json"
    except Exception:
        return Path.home() / ".serapi" / "app.json"


CONFIG_SCHEMA_VERSION = 2


def _default_config():
    return {
        "schema": CONFIG_SCHEMA_VERSION,
        "memoq_url": "",
        "server_history": [],
        "server_names": {},
        "outer_theme": "paper",
        "editor_theme": "follow",
        "tag_palette": "follow",
        "tag_display": "long",
        "hit_order": "tm",
        "hit_insert_mode": "caret",
        "line_count_mode": "all",
        "dict_personal_first": True,
        "filter_keep_on_status_change": True,
    }



_LEGACY_OUTER_THEMES = {"teal": "paper", "blue": "mist", "violet": "mist", "warm": "paper", "dark": "graphite"}
_LEGACY_EDITOR_THEMES = {"light": "follow", "sepia": "follow", "green": "follow", "dark": "graphite"}


def _normalize_ui_themes(cfg):
    outer = str(cfg.get("outer_theme") or "paper")
    outer = _LEGACY_OUTER_THEMES.get(outer, outer)
    if outer not in ("paper", "mist", "graphite"):
        outer = "paper"
    editor = str(cfg.get("editor_theme") or "follow")
    editor = _LEGACY_EDITOR_THEMES.get(editor, editor)
    if editor not in ("follow", "paper", "mist", "graphite"):
        editor = "follow"
    palette = str(cfg.get("tag_palette") or "follow")
    if palette not in ("follow", "neutral", "jade", "mist", "plum", "sand", "rose"):
        palette = "follow"
    cfg["outer_theme"] = outer
    cfg["editor_theme"] = editor
    cfg["tag_palette"] = palette
    hit_order = str(cfg.get("hit_order") or "tm")
    cfg["hit_order"] = hit_order if hit_order in ("tm", "tb") else "tm"
    insert_mode = str(cfg.get("hit_insert_mode") or "caret")
    cfg["hit_insert_mode"] = insert_mode if insert_mode in ("caret", "replace") else "caret"
    line_count = str(cfg.get("line_count_mode") or "all")
    cfg["line_count_mode"] = line_count if line_count in ("all", "over") else "all"
    cfg["dict_personal_first"] = cfg.get("dict_personal_first") is not False
    cfg["filter_keep_on_status_change"] = cfg.get("filter_keep_on_status_change") is not False
    return cfg

def _load_config():
    defaults = _default_config()
    saved = {}
    path = _config_path()
    try:
        loaded = json.loads(path.read_text(encoding="utf-8"))
        if isinstance(loaded, dict):
            saved = loaded
    except Exception:
        pass
    # Preserve unknown keys written by the legacy PyQt app (update state,
    # quick-term preferences, etc.). Only normalize the keys we own.
    cfg = dict(saved)
    for key, value in defaults.items():
        cfg.setdefault(key, value)
    history = [str(url) for url in cfg.get("server_history") or [] if str(url)]
    url = str(cfg.get("memoq_url") or "").strip()
    if url and url not in history:
        history.insert(0, url)
    cfg["memoq_url"] = url
    cfg["server_history"] = history
    names = cfg.get("server_names") or {}
    cfg["server_names"] = {
        str(k): str(v) for k, v in names.items()
        if str(k) in history and str(v).strip()
    } if isinstance(names, dict) else {}
    # Config is monotonic: older files gain the current schema on next save.
    cfg["schema"] = CONFIG_SCHEMA_VERSION
    return _normalize_ui_themes(cfg)


def _save_config(cfg):
    cfg["schema"] = CONFIG_SCHEMA_VERSION
    path = _config_path()
    try:
        path.parent.mkdir(parents=True, exist_ok=True)
        tmp = path.with_name(path.name + ".tmp")
        tmp.write_text(json.dumps(cfg, ensure_ascii=False, indent=1), encoding="utf-8")
        tmp.replace(path)
        return None
    except Exception as exc:
        return str(exc)


def _public_config(cfg):
    return {
        "memoq_url": cfg.get("memoq_url") or "",
        "server_history": cfg.get("server_history") or [],
        "server_names": cfg.get("server_names") or {},
        "outer_theme": cfg.get("outer_theme") or "paper",
        "editor_theme": cfg.get("editor_theme") or "follow",
        "tag_palette": cfg.get("tag_palette") or "follow",
        "editor_font_size": cfg.get("editor_font_size") or 16,
        "detail_font_size": cfg.get("detail_font_size") or 16,
        "editor_line_style": cfg.get("editor_line_style") or "zebra",
        "tag_display": cfg.get("tag_display") or "long",
        "hit_order": cfg.get("hit_order") or "tm",
        "hit_insert_mode": cfg.get("hit_insert_mode") or "caret",
        "line_count_mode": cfg.get("line_count_mode") or "all",
        "ui_font_size": cfg.get("ui_font_size") if cfg.get("ui_font_size") in ("standard", "comfortable") else "comfortable",
        "show_dict_card": cfg.get("show_dict_card") is True,
        "dict_personal_first": cfg.get("dict_personal_first") is not False,
        "filter_keep_on_status_change": cfg.get("filter_keep_on_status_change") is not False,
    }


def _valid_server_url(raw):
    text = str(raw or "").strip()
    if not text or len(text) > 2048:
        return ""
    try:
        parts = urlsplit(text)
    except ValueError:
        return ""
    if parts.scheme not in ("http", "https") or not parts.netloc:
        return ""
    if parts.username or parts.password:
        return ""
    return text


def _config_get(_params):
    return _public_config(_load_config())


def _config_remember(params):
    url = _valid_server_url((params or {}).get("url"))
    if not url:
        return {"ok": False, "error": "invalid-server-url"}
    name = " ".join(str((params or {}).get("name") or "").split())[:120]
    cfg = _load_config()
    history = [item for item in cfg["server_history"] if item != url]
    history.insert(0, url)
    cfg["memoq_url"] = url
    cfg["server_history"] = history
    if name:
        cfg["server_names"][url] = name
    else:
        cfg["server_names"].pop(url, None)
    err = _save_config(cfg)
    if err:
        return {"ok": False, "error": "save-failed", "detail": err[:200]}
    return {"ok": True, "config": _public_config(cfg)}


def _config_forget(params):
    url = str((params or {}).get("url") or "").strip()
    if not url:
        return {"ok": False, "error": "invalid-server-url"}
    cfg = _load_config()
    cfg["server_history"] = [item for item in cfg["server_history"] if item != url]
    cfg["server_names"].pop(url, None)
    if cfg["memoq_url"] == url:
        cfg["memoq_url"] = ""
    err = _save_config(cfg)
    if err:
        return {"ok": False, "error": "save-failed", "detail": err[:200]}
    return {"ok": True, "config": _public_config(cfg)}



def _workspace_snapshot(_params):
    """Read-only synthetic snapshot used until Engine data is wired.

    The fixture is explicitly marked synthetic and contains no real memoQ
    project, GUID, account or source text.
    """
    fixture = Path(os.environ.get("SERAPI_WORKSPACE_FIXTURE")
                   or (ROOT / "electron" / "fixtures" / "workspace-demo.json"))
    data = json.loads(fixture.read_text(encoding="utf-8"))
    if not data.get("synthetic"):
        raise ValueError("workspace fixture must be synthetic")
    return data


# Canonical status vocabulary shared with bridge/row_status.js and
# app.normalizeStatus; values are the canonical workspace statuses. Unknown raw
# spellings are preserved explicitly below, never guessed as edited/draft.
_STATUS_MAP = {
    "manuallyConfirmed": "confirmed",
    "trConfirmed": "confirmed",
    "translated": "confirmed",
    "translatedConfirmed": "confirmed",
    "confirmed": "confirmed",
    "proofread": "reviewer2",
    "reviewer2Confirmed": "reviewer2",
    "r2Confirmed": "reviewer2",
    "reviewer2": "reviewer2",
    "reviewed": "reviewer1",
    "reviewer1Confirmed": "reviewer1",
    "r1Confirmed": "reviewer1",
    "reviewer1": "reviewer1",
    "partiallyEdited": "edited",
    "edited": "edited",
    "rejected": "rejected",
    "notStarted": "untranslated",
    "untranslated": "untranslated",
    "draft": "draft",
}


def _workspace_normalize(params):
    """Normalize a raw Engine `listRows` result into the workspace snapshot.

    Pure data mapping: no network, no PyQt, no logging of text or GUIDs.
    """
    raw_rows = (params or {}).get("rows") or []
    if not isinstance(raw_rows, list):
        return {"ok": False, "error": "rows-not-list"}
    rows = []
    seen_row_ids = set()
    for item in raw_rows:
        if not isinstance(item, dict):
            continue
        try:
            row_no = int(item.get("rowNo"))
        except (TypeError, ValueError):
            continue
        raw_row_id = item.get("rowId")
        if isinstance(raw_row_id, str):
            row_id = raw_row_id
        elif isinstance(raw_row_id, (int, float)) and not isinstance(raw_row_id, bool) and math.isfinite(raw_row_id):
            row_id = str(raw_row_id)
        else:
            row_id = ""
        # ADR-0022: a server-supplied rowId is the only valid identity. Do not
        # fabricate "row-<no>" for rows that lack one, and fail closed on
        # duplicate identities instead of letting a later row overwrite.
        if not row_id:
            continue
        if row_id in seen_row_ids:
            return {"ok": False, "error": "duplicate-row-id"}
        seen_row_ids.add(row_id)
        src = str(item.get("src") or "")
        tgt = str(item.get("tgt") or "")
        src_lines = src.splitlines() or [""]
        tgt_lines = tgt.splitlines() or [""]
        raw_status = str(item.get("status") or "")
        source = str(item.get("source") or "")
        if source == "new-api" and raw_status == "translated":
            status = "draft"
        elif raw_status in _STATUS_MAP:
            status = _STATUS_MAP[raw_status]
        elif raw_status:
            # Unknown/new memoQ status stays explicit; the workspace renders it
            # as unknown rather than mislabeling it as edited.
            status = raw_status
        else:
            status = "draft"
        rate = item.get("tmRate")
        try:
            rate = int(rate) if rate is not None and rate != "" else None
        except (TypeError, ValueError):
            rate = None
        def tag_views(raw_runs, raw_tags):
            runs_out = []
            tags_out = []
            for run in raw_runs or []:
                if not isinstance(run, dict):
                    continue
                if run.get("t") == "newline":
                    projected_newline = {"t": "newline"}
                    newline_token = run.get("token")
                    if isinstance(newline_token, dict) and newline_token.get("t") == "tag":
                        projected_newline["token"] = newline_token
                    runs_out.append(projected_newline)
                elif run.get("t") == "text":
                    value = str(run.get("v") or "")
                    if value:
                        runs_out.append({"t": "text", "v": value})
                elif run.get("t") == "tag":
                    name = str(run.get("name") or "")
                    label = str(run.get("label") or name)
                    # Native newlines stay tags in the raw stream. Only the
                    # workspace's built-in/project rules may project a line break.
                    projected = {"t": "tag", "name": name, "label": label}
                    token = run.get("token")
                    if isinstance(token, dict) and token.get("t") == "tag":
                        projected["token"] = token
                    runs_out.append(projected)
            for tag in raw_tags or []:
                if not isinstance(tag, dict):
                    continue
                display = tag.get("display") or {}
                label = ""
                if isinstance(display, dict):
                    label = str(display.get("text") or "")
                elif isinstance(display, str):
                    label = display
                name = str(tag.get("name") or "")
                if name == "mq:ch":
                    continue
                tags_out.append({"name": name, "label": label or name})
            return runs_out, tags_out

        def runs_to_lines(runs):
            lines = [""]
            for run in runs or []:
                if run.get("t") == "newline":
                    lines.append("")
                elif run.get("t") == "text":
                    lines[-1] += str(run.get("v") or "")
            return lines or [""]

        src_runs, src_tags = tag_views(item.get("srcRuns"), item.get("srcTags"))
        tgt_runs, tgt_tags = tag_views(item.get("tgtRuns"), item.get("tgtTags"))
        # Prefer the token/run projection when it actually carries line breaks.
        # Older fixtures/API responses only provide a plain string with \n; keep
        # that as the fallback instead of collapsing it to one empty line.
        if src_runs:
            projected = runs_to_lines(src_runs)
            if len(projected) > 1 or len(src_lines) <= 1:
                src_lines = projected
        if tgt_runs:
            projected = runs_to_lines(tgt_runs)
            if len(projected) > 1 or len(tgt_lines) <= 1:
                tgt_lines = projected
        rows.append({
            "no": row_no,
            "key": row_id,
            "speaker": "",
            "status": status,
            "rate": rate,
            "qa": 0,
            "src": " ".join(src_lines)[:240],
            "tgt": " ".join(tgt_lines)[:240],
            "srcTags": src_tags,
            "srcRuns": src_runs,
            "tgtTags": tgt_tags,
            "tgtRuns": tgt_runs,
            "srcLines": src_lines,
            "tgtLines": tgt_lines,
            "locked": bool(item.get("locked")),
        })
    if not rows:
        return {"ok": False, "error": "no-rows"}
    rows.sort(key=lambda r: r["no"])
    current = 0
    project = (params or {}).get("project") or {}
    snapshot = {
        "synthetic": False,
        "source": "engine-listRows",
        "project": {
            "name": str(project.get("name") or "memoQ"),
            "file": str(project.get("file") or ""),
            "languages": str(project.get("languages") or ""),
            # Do not invent progress from the loaded row window. The workspace
            # uses the native /rows/meta response; None renders as "—" until
            # that response arrives.
            "progress": project.get("progress"),
            "current": current,
        },
        "current": current,
        "currentLine": 0,
        "segments": rows,
        "qa": [],
        "dictionary": None,
    }
    return snapshot


def _tokens_to_clean_lines(tokens):
    """Token stream -> per-line plain text for the workspace model baseline.

    Tag tokens contribute NOTHING to the text: the listRows path uses
    symbolsPlain (type-1 only) and the editor strips pills (E293), so the
    detail baseline must be the same clean serialization. A tag serialized
    as ``[label]`` here made every untouched tag row read as modified
    (false dirty draft on switch-away, document-switch modal). Runs keep the
    full tag token; only the text projection is clean. Text is never logged.
    """
    lines = [""]
    for token in tokens or []:
        if not isinstance(token, dict):
            continue
        kind = token.get("t")
        if kind == "text":
            lines[-1] += str(token.get("v") or "")
        elif kind == "newline":
            lines.append("")
        elif kind == "tag":
            continue
    return lines or [""]


def _tokens_to_runs(tokens):
    """Token stream -> per-line runs for the Web capsule editor (no logging)."""
    lines = [[]]
    for token in tokens or []:
        if not isinstance(token, dict):
            continue
        kind = token.get("t")
        if kind == "text":
            value = str(token.get("v") or "")
            if not value:
                continue
            previous = lines[-1][-1] if lines[-1] else None
            if previous and previous.get("t") == "text":
                previous["v"] += value
            else:
                lines[-1].append({"t": "text", "v": value})
        elif kind == "newline":
            lines.append([])
        elif kind == "tag":
            display = token.get("display") or {}
            label = ""
            if isinstance(display, dict):
                label = str(display.get("text") or "")
            elif isinstance(display, str):
                label = display
            name = str(token.get("name") or (token.get("attrs") or {}).get("name") or "")
            # Keep every native Tag in the raw run stream. The workspace applies
            # built-in/project newline rules later; collapsing mq:ch or display=br
            # here irreversibly discards output/NumID and the original ordering.
            label = label or name or "tag"
            lines[-1].append({
                "t": "tag",
                "label": label,
                "name": name,
                "token": token,
            })
    return lines or [[]]


def _workspace_normalize_segment(params):
    """Merge a raw Engine readSegment result into one workspace segment."""
    raw = (params or {}).get("segment") or {}
    if not isinstance(raw, dict) or not raw.get("ok", True):
        return {"ok": False, "error": "read-segment-failed"}
    out = {}
    src_tokens = raw.get("srcTokens")
    tgt_tokens = raw.get("tokens")
    if isinstance(src_tokens, list):
        out["srcLines"] = _tokens_to_clean_lines(src_tokens)
        out["srcRuns"] = _tokens_to_runs(src_tokens)
        out["src"] = " ".join(out["srcLines"])[:240]
    if isinstance(tgt_tokens, list):
        out["tgtLines"] = _tokens_to_clean_lines(tgt_tokens)
        out["tgtRuns"] = _tokens_to_runs(tgt_tokens)
        out["tgt"] = " ".join(out["tgtLines"])[:240]
    if raw.get("rowId") is not None:
        out["key"] = str(raw.get("rowId"))
    if raw.get("rowNo") is not None:
        try:
            out["no"] = int(raw.get("rowNo"))
        except (TypeError, ValueError):
            pass
    out["locked"] = bool(raw.get("locked"))
    if "srcLines" not in out and "tgtLines" not in out:
        return {"ok": False, "error": "no-tokens"}
    return {"ok": True, "segment": out}


def _qa_config(_params):
    path = ROOT / "serapi_shared" / "qa_rules.json"
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except Exception:
        data = {}
    return {
        "rules": data.get("rules") or {},
        "options": data.get("options") or {},
    }


def _workspace_normalize_hits(params):
    """Normalize Engine tm/tb hits for the right rail. No text is logged."""
    raw = (params or {}).get("raw")
    if isinstance(raw, str):
        try:
            raw = json.loads(raw)
        except Exception:
            return {"ok": False, "error": "bad-hits-json"}
    if not isinstance(raw, dict):
        return {"ok": False, "error": "bad-hits"}
    status = str(raw.get("status") or "")
    if status not in ("done", "ok"):
        return {"ok": False, "error": "hits-not-ready"}
    out = []
    for hit in raw.get("tm") or []:
        if not isinstance(hit, dict):
            continue
        rate = hit.get("rate")
        try:
            rate = int(rate)
        except (TypeError, ValueError):
            rate = None
        out.append({
            "type": "TM",
            "rate": ("%d%%" % rate) if rate is not None else "TM",
            "res": str(hit.get("res") or "").strip()[:160],
            "doc": str(hit.get("doc") or "").strip()[:240],
            "rowNo": hit.get("rowNo") if isinstance(hit.get("rowNo"), int) else None,
            "creator": str(hit.get("user") or "").strip()[:120],
            "created": str(hit.get("time") or "").strip()[:40],
            "modifiedBy": str(hit.get("modifiedBy") or hit.get("modifier") or "").strip()[:120],
            "modifiedTime": str(hit.get("modifiedTime") or hit.get("lastModified") or "").strip()[:40],
            "src": str(hit.get("srcDisp") or hit.get("src") or "").strip()[:240],
            "tgt": str(hit.get("tgtDecorated") or hit.get("tgt") or "").strip()[:240],
            "srcPlain": str(hit.get("srcPlain") or "").strip()[:240],
            "tgtPlain": str(hit.get("tgtPlain") or "").strip()[:240],
            "srcTokens": hit.get("srcTokens") if isinstance(hit.get("srcTokens"), list) else [],
            "tgtTokens": hit.get("tgtTokens") if isinstance(hit.get("tgtTokens"), list) else [],
            "srcDetailTokens": hit.get("srcDetailTokens") if isinstance(hit.get("srcDetailTokens"), list) else [],
            "tgtDetailTokens": hit.get("tgtDetailTokens") if isinstance(hit.get("tgtDetailTokens"), list) else [],
            "tagDefs": hit.get("tagDefs") if isinstance(hit.get("tagDefs"), list) else [],
            "detail": hit.get("detail") if isinstance(hit.get("detail"), dict) else None,
            "strictTags": bool(hit.get("strictTags")),
            "tagPlanOk": hit.get("tagPlanOk") is not False,
            "meta": " · ".join(
                [str(x).strip() for x in (hit.get("res"), hit.get("user"), hit.get("time")) if str(x or "").strip()]
            )[:240] or "TM",
        })
    for hit in raw.get("tb") or []:
        if not isinstance(hit, dict):
            continue
        out.append({
            "type": "TB",
            "rate": "术语",
            "res": str(hit.get("res") or hit.get("tbName") or "").strip()[:160],
            "creator": str(hit.get("user") or "").strip()[:120],
            "created": str(hit.get("time") or "").strip()[:40],
            "src": str(hit.get("s") or hit.get("src") or "").strip()[:240],
            "tgt": str(hit.get("t") or hit.get("tgt") or "").strip()[:240],
            "meta": " · ".join(
                [str(x).strip() for x in (hit.get("res"), hit.get("user"), hit.get("time")) if str(x or "").strip()]
            )[:240] or "术语库",
            "tbName": str(hit.get("tbName") or hit.get("TBName") or "").strip()[:160],
            "tbGuid": str(hit.get("tbGuid") or hit.get("TBGuid") or "").strip(),
            "entryId": str(hit.get("entryId") or hit.get("EntryId") or "").strip(),
            "modifiedBy": str(hit.get("modifiedBy") or hit.get("modifier") or "").strip()[:120],
            "modifiedTime": str(hit.get("modifiedTime") or hit.get("lastModified") or "").strip()[:40],
            "readOnly": bool(hit.get("readOnly") or hit.get("ReadOnlyTb")),
        })
    return {"ok": True, "hits": out[:60]}


_DICT_SERVICE = None
_DICT_ERROR = ""


def _dictionary_service():
    global _DICT_SERVICE, _DICT_ERROR
    if _DICT_SERVICE is not None:
        return _DICT_SERVICE
    sys.path.insert(0, str(ROOT))
    try:
        from serapi_shared import assets
        override = os.environ.get("SERAPI_ASSETS_DIR")
        if override:
            base = Path(override)
            assets.ASSET_DIR = base
            assets.PERSONAL_JSON = base / "personal.json"
            assets.PERSONAL_STARDICT = base / "personal"
            assets.CONFIG_PATH = base / "config.json"
        _DICT_SERVICE = assets.DictionaryService()
    except Exception as exc:
        _DICT_ERROR = str(exc)[:200]
        _DICT_SERVICE = None
    return _DICT_SERVICE


def _dictionary_query(params):
    word = str((params or {}).get("word") or "").strip()[:80]
    if not word:
        return {"ok": False, "error": "empty-word"}
    service = _dictionary_service()
    if service is None:
        return {"ok": False, "error": "dictionary-unavailable", "detail": _DICT_ERROR}
    try:
        result = service.query(word, max_candidates=3)
    except Exception as exc:
        return {"ok": False, "error": "query-failed", "detail": str(exc)[:200]}


    hits = []
    for hit in result.get("hits") or []:
        if not isinstance(hit, dict):
            continue
        # The full dictionary overlay groups every source and shows all of its
        # entries (e.g. かける has five Tomoshi entries). Do not trim to the
        # two-entry preview shape used by the right-rail card.
        entries = [str(e).strip()[:1200] for e in hit.get("entries") or [] if str(e).strip()]
        if entries:
            hits.append({"name": str(hit.get("name") or "词典"), "entries": entries})
    errors = []
    for item in result.get("errors") or []:
        if not isinstance(item, dict):
            continue
        errors.append({
            "name": str(item.get("name") or "词典")[:80],
            "error": str(item.get("error") or "dictionary-invalid")[:80],
        })
    if not hits and errors:
        # P2-07: reuse the clear query error channel; the workspace renders
        # result.error/detail as "词典查询失败：…", never as a silent empty list.
        return {
            "ok": False,
            "error": errors[0]["error"],
            "detail": "; ".join("%s: %s" % (e["name"], e["error"]) for e in errors)[:200],
        }
    response = {
        "ok": True,
        "word": result.get("word") or word,
        "hits": hits,
        "candidates": [str(c) for c in result.get("candidates") or []][:3],
    }
    if errors:
        response["errors"] = errors[:10]
    return response


def _dictionary_info(_params):
    service = _dictionary_service()
    if service is None:
        return {"ok": False, "error": "dictionary-unavailable", "detail": _DICT_ERROR}
    paths = []
    for spec in service.paths:
        name = str(spec.get("name") or "")
        path = str(spec.get("path") or "")
        ready = False
        error = ""
        if name != "personal" and path:
            try:
                dictionary = service._dict(path)
                ready = bool(dictionary and dictionary.ok)
                if dictionary is not None and not ready:
                    error = str(getattr(dictionary, "error", "") or "")[:80]
            except Exception:
                ready = False
                error = "dictionary-load-failed"
        entry = {
            "name": name,
            "path": path,
            "exists": bool(path) and (
                Path(str(path)).exists() if str(path).lower().endswith(".json")
                else Path(str(path) + ".ifo").exists() or Path(str(path) + ".dict.dz").exists()
            ),
            "ready": ready,
        }
        if error:
            entry["error"] = error
        paths.append(entry)
    response = {
        "ok": True,
        "personal": str(service.personal.path),
        "personal_exists": bool(service.personal.path.exists()),
        "paths": paths,
    }
    personal_error = str(getattr(service.personal, "load_error", "") or "")
    if personal_error:
        response["personal_error"] = personal_error[:80]
    return response


_WRITE_INTENTS = {"save", "confirm", "reject", "structural", "comment"}


def _dictionary_add(params):
    term = str((params or {}).get("term") or "").strip()[:120]
    translation = str((params or {}).get("translation") or "").strip()[:500]
    if not term or not translation:
        return {"ok": False, "error": "empty-term-or-translation"}
    service = _dictionary_service()
    if service is None:
        return {"ok": False, "error": "dictionary-unavailable"}
    personal_error = str(getattr(service.personal, "load_error", "") or "")
    if personal_error:
        return {"ok": False, "error": personal_error}
    try:
        entry = service.personal.add(
            term, translation,
            reading=str((params or {}).get("reading") or "").strip()[:200],
            note=str((params or {}).get("note") or "").strip()[:500],
            tags=(params or {}).get("tags") or [],
            example=str((params or {}).get("example") or "").strip()[:500],
            status=str((params or {}).get("status") or "").strip() or "验证中",
            source=str((params or {}).get("source") or "").strip()[:200],
        )
    except Exception as exc:
        return {"ok": False, "error": "save-failed", "detail": str(exc)[:200]}
    first = (entry.get("translations") or [{}])[-1]
    return {"ok": True, "term": str(entry.get("term") or term),
            "status": str(first.get("status") or "验证中")}


def _dictionary_personal_export(_params):
    service = _dictionary_service()
    if service is None:
        return {"ok": False, "error": "dictionary-unavailable", "detail": _DICT_ERROR}
    personal_error = str(getattr(service.personal, "load_error", "") or "")
    if personal_error:
        # P2-07: do not pretend a rejected/oversized personal library is empty
        # (the migration consumer treats ok:false as "no import", preserving
        # both the file and any workspace-local entries).
        return {"ok": False, "error": personal_error}
    try:
        entries = service.personal.export_entries()
    except Exception as exc:
        return {"ok": False, "error": "export-failed", "detail": str(exc)[:200]}
    return {"ok": True, "entries": entries}


def _dictionary_personal_replace(params):
    entries = (params or {}).get("entries")
    if not isinstance(entries, list):
        return {"ok": False, "error": "bad-entries"}
    if len(entries) > 5000:
        return {"ok": False, "error": "too-many-entries"}
    service = _dictionary_service()
    if service is None:
        return {"ok": False, "error": "dictionary-unavailable", "detail": _DICT_ERROR}
    try:
        service.personal.replace_entries(entries)
    except Exception as exc:
        return {"ok": False, "error": "replace-failed", "detail": str(exc)[:200]}
    return {"ok": True, "count": len(service.personal.entries)}


def _write_decide(params):
    intent = str((params or {}).get("intent") or "")
    if intent not in _WRITE_INTENTS:
        return {"ok": False, "error": "bad-intent"}
    state = (params or {}).get("state") or {}
    try:
        sys.path.insert(0, str(ROOT))
        from serapi_shared.write_policy import DocumentState, WriteIntent, decide
        decision = decide(
            WriteIntent(intent),
            DocumentState(
                tracking=bool(state.get("tracking")),
                read_only=bool(state.get("read_only") or state.get("readOnly")),
                locked=bool(state.get("locked")),
                has_row_id=bool(state.get("has_row_id", True)),
                author=str(state.get("author") or ""),
            ),
        )
    except Exception as exc:
        return {"ok": False, "error": "policy-failed", "detail": str(exc)[:200]}
    return {
        "ok": True,
        "allowed": bool(decision.allowed),
        "reason": decision.reason,
        "needsConfirmation": bool(decision.needs_confirmation),
    }


_UI_THEMES = {"paper", "mist", "graphite"}
_EDITOR_THEMES = {"follow", "paper", "mist", "graphite"}
_LINE_STYLES = {"zebra", "focus"}
_TAG_DISPLAY = {"short", "long"}
_TAG_PALETTES = {"follow", "neutral", "jade", "mist", "plum", "sand", "rose"}


def _config_update(params):
    cfg = _load_config()
    data = params or {}
    if "outer_theme" in data:
        value = str(data.get("outer_theme") or "")
        if value not in _UI_THEMES:
            return {"ok": False, "error": "bad-outer-theme"}
        cfg["outer_theme"] = value
    if "editor_theme" in data:
        value = str(data.get("editor_theme") or "")
        if value not in _EDITOR_THEMES:
            return {"ok": False, "error": "bad-editor-theme"}
        cfg["editor_theme"] = value
    if "editor_line_style" in data:
        value = str(data.get("editor_line_style") or "")
        if value not in _LINE_STYLES:
            return {"ok": False, "error": "bad-line-style"}
        cfg["editor_line_style"] = value
    if "tag_palette" in data:
        value = str(data.get("tag_palette") or "")
        if value not in _TAG_PALETTES:
            return {"ok": False, "error": "bad-tag-palette"}
        cfg["tag_palette"] = value
    if "tag_display" in data:
        value = str(data.get("tag_display") or "")
        if value not in _TAG_DISPLAY:
            return {"ok": False, "error": "bad-tag-display"}
        cfg["tag_display"] = value
    if "hit_order" in data:
        value = str(data.get("hit_order") or "")
        if value not in ("tm", "tb"):
            return {"ok": False, "error": "bad-hit-order"}
        cfg["hit_order"] = value
    if "hit_insert_mode" in data:
        value = str(data.get("hit_insert_mode") or "")
        if value not in ("caret", "replace"):
            return {"ok": False, "error": "bad-hit-insert-mode"}
        cfg["hit_insert_mode"] = value
    if "line_count_mode" in data:
        value = str(data.get("line_count_mode") or "")
        if value not in ("all", "over"):
            return {"ok": False, "error": "bad-line-count-mode"}
        cfg["line_count_mode"] = value
    if "editor_font_size" in data:
        try:
            size = int(data.get("editor_font_size"))
        except (TypeError, ValueError):
            return {"ok": False, "error": "bad-font-size"}
        cfg["editor_font_size"] = max(12, min(28, size))
    if "detail_font_size" in data:
        try:
            size = int(data.get("detail_font_size"))
        except (TypeError, ValueError):
            return {"ok": False, "error": "bad-detail-font-size"}
        cfg["detail_font_size"] = max(13, min(20, size))
    if "ui_font_size" in data:
        value = str(data.get("ui_font_size") or "")
        if value not in ("standard", "comfortable"):
            return {"ok": False, "error": "bad-ui-font-size"}
        cfg["ui_font_size"] = value
    if "show_dict_card" in data:
        cfg["show_dict_card"] = bool(data.get("show_dict_card"))
    if "dict_personal_first" in data:
        cfg["dict_personal_first"] = bool(data.get("dict_personal_first"))
    if "filter_keep_on_status_change" in data:
        cfg["filter_keep_on_status_change"] = bool(data.get("filter_keep_on_status_change"))
    err = _save_config(cfg)
    if err:
        return {"ok": False, "error": "save-failed", "detail": err[:200]}
    return {"ok": True, "config": _public_config(cfg)}



def _cookie_save(params):
    """Legacy cookie snapshot writes are disabled.

    Chromium owns cookie persistence; this handler used to create/overwrite a
    cookies.json anywhere on disk. Keep the name only so an old caller gets a
    clean refusal instead of an exception.
    """
    return {"ok": False, "error": "method-not-allowed"}


def _cookie_load(params):
    """Legacy cookie snapshot reads are disabled (used to read any JSON array
    file on disk and return it to the caller)."""
    return {"ok": False, "error": "method-not-allowed"}




def _dpapi_protect(data: bytes):
    import ctypes
    from ctypes import wintypes

    class DATA_BLOB(ctypes.Structure):
        _fields_ = [("cbData", wintypes.DWORD), ("pbData", ctypes.POINTER(ctypes.c_char))]

    in_buf = ctypes.create_string_buffer(data)
    in_blob = DATA_BLOB(len(data), ctypes.cast(in_buf, ctypes.POINTER(ctypes.c_char)))
    out_blob = DATA_BLOB()
    if not ctypes.windll.crypt32.CryptProtectData(
        ctypes.byref(in_blob), None, None, None, None, 1, ctypes.byref(out_blob)
    ):
        raise OSError("CryptProtectData failed")
    try:
        return ctypes.string_at(out_blob.pbData, out_blob.cbData)
    finally:
        ctypes.windll.kernel32.LocalFree(out_blob.pbData)


def _dpapi_unprotect(data: bytes):
    import ctypes
    from ctypes import wintypes

    class DATA_BLOB(ctypes.Structure):
        _fields_ = [("cbData", wintypes.DWORD), ("pbData", ctypes.POINTER(ctypes.c_char))]

    in_buf = ctypes.create_string_buffer(data)
    in_blob = DATA_BLOB(len(data), ctypes.cast(in_buf, ctypes.POINTER(ctypes.c_char)))
    out_blob = DATA_BLOB()
    if not ctypes.windll.crypt32.CryptUnprotectData(
        ctypes.byref(in_blob), None, None, None, None, 1, ctypes.byref(out_blob)
    ):
        raise OSError("CryptUnprotectData failed")
    try:
        return ctypes.string_at(out_blob.pbData, out_blob.cbData)
    finally:
        ctypes.windll.kernel32.LocalFree(out_blob.pbData)


def _cookie_save_secure(params):
    """Legacy DPAPI cookie snapshot writes are disabled."""
    return {"ok": False, "error": "method-not-allowed"}


def _cookie_load_secure(_params):
    """Legacy DPAPI cookie snapshot reads are disabled."""
    return {"ok": False, "error": "method-not-allowed"}

METHODS = {
    "ping": _ping,
    "version": _version,
    "config.get": _config_get,
    "config.remember_server": _config_remember,
    "config.forget_server": _config_forget,
    "config.update": _config_update,
    "workspace.snapshot": _workspace_snapshot,
    "workspace.normalize": _workspace_normalize,
    "workspace.normalize_segment": _workspace_normalize_segment,
    "qa.config": _qa_config,
    "workspace.normalize_hits": _workspace_normalize_hits,
    "dictionary.query": _dictionary_query,
    "dictionary.info": _dictionary_info,
    "dictionary.add": _dictionary_add,
    "dictionary.personal.export": _dictionary_personal_export,
    "dictionary.personal.replace": _dictionary_personal_replace,
    # Legacy cookie JSON/DPAPI snapshot methods are gone: Chromium's native
    # cookie store is the only persistence, and these handlers allowed arbitrary
    # JSON array reads / cookies.json writes. They are not registered and the
    # Electron renderer allowlist does not include them.
    "write.decide": _write_decide,
}


def handle(line):
    try:
        request = json.loads(line)
    except Exception as exc:
        return {"id": None, "ok": False, "error": "bad-json: %s" % exc}
    req_id = request.get("id")
    method = str(request.get("method") or "")
    params = request.get("params") or {}
    fn = METHODS.get(method)
    if fn is None:
        return {"id": req_id, "ok": False, "error": "unknown-method: %s" % method}
    try:
        return {"id": req_id, "ok": True, "result": fn(params)}
    except Exception as exc:  # pragma: no cover - defensive boundary
        return {"id": req_id, "ok": False, "error": str(exc)}


def main():
    try:
        sys.path.insert(0, str(ROOT))
        from serapi_shared.userdata import migrate_legacy_data
        migrate_legacy_data()
    except Exception:
        pass
    try:
        sys.stdin.reconfigure(encoding="utf-8")
        sys.stdout.reconfigure(encoding="utf-8")
    except Exception:
        pass
    for line in sys.stdin:
        line = line.strip()
        if not line:
            continue
        response = handle(line)
        sys.stdout.write(json.dumps(response, ensure_ascii=False) + "\n")
        sys.stdout.flush()


if __name__ == "__main__":
    main()
