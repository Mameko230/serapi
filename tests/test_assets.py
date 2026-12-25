# -*- coding: utf-8 -*-
"""个人资产纯本地核心：StarDict 往返、活用、优先级、个人库多译法。"""
import sys
import tempfile
import gzip
import shutil
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from serapi_shared import assets

assert "们" in assets.to_simplified("他們")
assert "食べる" in assets.deinflect("食べた")
assert "行く" in assets.deinflect("行った")

with tempfile.TemporaryDirectory() as tmp:
    root = Path(tmp)
    lib = assets.PersonalLibrary(root / "personal.json", root / "personal")
    entry = lib.add("攻撃力", "攻击力", reading="こうげきりょく", note="UI 属性",
                    tags=["UI", "战斗"], example="攻撃力が上がる", status="已验证")
    lib.add("攻撃力", "攻击力（旧译）", note="旧版", status="废弃")
    assert len(lib.search("攻撃力")) == 1
    assert len(lib.search("攻撃力")[0]["translations"]) == 2
    assert (root / "personal.ifo").exists()
    st = assets.StarDict(root / "personal")
    assert st.ok, "StarDict 编译后应可读"
    assert st.lookup("攻撃力"), st.words
    svc = assets.DictionaryService(lib, root / "config.json")
    got = svc.query("攻撃力")
    assert got["hits"] and got["hits"][0]["name"] == "个人库", got
    # 活用查询：食べた → 食べる
    lib.add("食べる", "吃")
    got = svc.query("食べた")
    assert any(h["name"] == "个人库" for h in got["hits"]), got
    # 无 TB 命中来源
    assert all(h["name"] != "TB" for h in got["hits"])

    # Legacy config points personal at the old .memodesk base. The service must
    # resolve that path instead of silently falling back to an empty library.
    legacy = root / "legacy"
    legacy_lib = assets.PersonalLibrary(legacy / "personal.json", legacy / "personal")
    legacy_lib.add("回復", "恢复")
    legacy_config = root / "legacy-config.json"
    import json
    legacy_config.write_text(
        json.dumps({"dictionaries": [
            {"name": "personal", "path": str(legacy / "personal")},
            {"name": "ja-zh", "path": ""},
        ]}),
        encoding="utf-8",
    )
    legacy_svc = assets.DictionaryService(config_path=legacy_config)
    legacy_hits = legacy_svc.query("回復")["hits"]
    assert legacy_hits and legacy_hits[0]["name"] == "个人库", legacy_hits

    # 压缩 StarDict（.dict.dz）读取：内置词典使用该格式。
    gzroot = root / "gz"
    gzroot.mkdir()
    shutil.copy(root / "personal.ifo", gzroot / "personal.ifo")
    shutil.copy(root / "personal.idx", gzroot / "personal.idx")
    (gzroot / "personal.dict.dz").write_bytes(
        gzip.compress((root / "personal.dict").read_bytes()))
    gz = assets.StarDict(gzroot / "personal")
    assert gz.ok and gz.lookup("攻撃力"), "压缩 StarDict 应可读"

    # Bundled common dictionary is gone. Only Tomoshi is auto-discovered when
    # present; a missing Tomoshi stays absent and is never installed implicitly.
    empty_lib = assets.PersonalLibrary(root / "empty-personal.json", root / "empty-personal")
    original_bundled = assets.bundled_dict_path
    try:
        assets.bundled_dict_path = lambda name: str(root / ("found-" + name)) if name == "tomoshi" else ""
        tomoshi_only = assets.DictionaryService(personal=empty_lib, config_path=root / "missing-config.json")
        assert [p["name"] for p in tomoshi_only.paths if p["name"] == "tomoshi"] == ["tomoshi"], tomoshi_only.paths
        assert all(p["name"] != "ja-zh-thesaurus" for p in tomoshi_only.paths), tomoshi_only.paths
        assets.bundled_dict_path = lambda name: ""
        no_dict = assets.DictionaryService(personal=empty_lib, config_path=root / "missing-config.json")
        assert all(not (p["name"] == "tomoshi" and p["path"]) for p in no_dict.paths), no_dict.paths
    finally:
        assets.bundled_dict_path = original_bundled
    assert "ja-zh-thesaurus" not in assets.DICT_LABELS
    assert all(item["name"] != "ja-zh-thesaurus" for item in assets.DEFAULT_DICTS)

    # A stale legacy personal path must resolve and report the migrated target.
    old_personal_json, old_personal_base = assets.PERSONAL_JSON, assets.PERSONAL_STARDICT
    try:
        migrated = root / "migrated"
        migrated.mkdir()
        assets.PERSONAL_JSON = migrated / "personal.json"
        assets.PERSONAL_STARDICT = migrated / "personal"
        assets.PERSONAL_JSON.write_text('{"entries":[]}', encoding="utf-8")
        stale_config = root / "stale-config.json"
        stale_config.write_text(json.dumps({"dictionaries": [
            {"name": "personal", "path": str(legacy / "missing-personal")},
        ]}), encoding="utf-8")
        stale_svc = assets.DictionaryService(config_path=stale_config)
        assert stale_svc.paths[0]["path"] == str(migrated / "personal"), stale_svc.paths
    finally:
        assets.PERSONAL_JSON, assets.PERSONAL_STARDICT = old_personal_json, old_personal_base

    # E396: rich personal entries round-trip through structured export/replace
    # without mixing status into the definition text. The sidecar add/replace
    # handlers preserve the user's saved status and field values.
    rich = assets.PersonalLibrary(root / "rich-personal.json", root / "rich-personal")
    rich.add("年中行事", "岁时节俗", reading="ねんちゅうぎょうじ", note="节日",
             tags="文化，节日", example="年中行事を楽しむ", status="已验证")
    exported = rich.export_entries()
    assert exported[0]["status"] == "已验证", exported
    assert exported[0]["tags"] == "文化, 节日", exported
    assert exported[0]["translations"] == [{"text": "岁时节俗", "note": "节日"}], exported
    assert "[已验证]" not in assets.format_personal(rich.search("年中行事")[0])
    rich_star = assets.StarDict(root / "rich-personal")
    assert rich_star.ok and rich_star.lookup("年中行事"), "个人库 StarDict 应可读"
    assert all("[已验证]" not in line for line in rich_star.lookup("年中行事")), \
        "状态不应写入 StarDict 定义正文"
    replaced = assets.PersonalLibrary(root / "replaced-personal.json", root / "replaced-personal")
    replaced.replace_entries([
        {"term": "改订", "reading": "かいてい", "status": "废弃", "tags": "旧",
         "example": "例句", "translations": [{"text": "修订", "note": "备注"}]},
        {"term": "无译法", "translations": []},
    ])
    assert [e["term"] for e in replaced.export_entries()] == ["改订"]
    assert replaced.export_entries()[0]["status"] == "废弃"
    assert (root / "replaced-personal.ifo").exists(), "replace_entries 应重编译 StarDict"
    assert "[废弃]" not in assets.format_personal(replaced.search("改订")[0])

    import importlib.util
    spec = importlib.util.spec_from_file_location(
        "serapi_sidecar_e396", Path(__file__).resolve().parent.parent / "electron" / "sidecar.py")
    sidecar_module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(sidecar_module)
    handler_lib = assets.PersonalLibrary(root / "handler-personal.json", root / "handler-personal")
    handler_svc = assets.DictionaryService(handler_lib, root / "handler-config.json")
    original_service = sidecar_module._DICT_SERVICE
    sidecar_module._DICT_SERVICE = handler_svc
    try:
        added = sidecar_module._dictionary_add({
            "term": "年中行事", "translation": "岁时节俗", "reading": "ねんちゅうぎょうじ",
            "note": "节日", "tags": "文化，节日", "example": "年中行事を楽しむ", "status": "已验证",
        })
        assert added["ok"] and added["status"] == "已验证", added
        hit = sidecar_module._dictionary_query({"word": "年中行事"})["hits"][0]
        assert hit["name"] == "个人库" and hit["entries"], hit
        assert "[已验证]" not in hit["entries"][0], "状态不应混入释义文本"
        exp = sidecar_module._dictionary_personal_export({})
        assert exp["ok"] and exp["entries"][0]["status"] == "已验证", exp
        assert exp["entries"][0]["tags"] == "文化, 节日", exp
        rep = sidecar_module._dictionary_personal_replace({"entries": [
            {"term": "年中行事", "reading": "ねんちゅうぎょうじ", "status": "废弃",
             "tags": [], "example": "", "translations": [{"text": "岁时节俗", "note": ""}]},
        ]})
        assert rep["ok"] and rep["count"] == 1, rep
        after = sidecar_module._dictionary_personal_export({})["entries"][0]
        assert after["status"] == "废弃", after
        assert sidecar_module._dictionary_personal_replace({"entries": "bad"})["ok"] is False
        assert sidecar_module._dictionary_add({"term": "", "translation": "x"})["ok"] is False
    finally:
        sidecar_module._DICT_SERVICE = original_service

# 仓库不再随包内置常用词库；Tomoshi 仍为安装器可选的用户词典。
repo_dicts = Path(__file__).resolve().parent.parent / "dictionaries"
assert not (repo_dicts / "ja-zh-thesaurus").exists(), "bundled common dictionary must stay removed"
if (repo_dicts / "ja-zh" / "ja-zh.ifo").exists():
    assert assets.bundled_dict_path("ja-zh"), "应能发现内置 ja-zh"
    assert assets.bundled_dict_path("ja-ja"), "应能发现内置 ja-ja"
    assert assets.bundled_dict_path("zh-ja"), "应能发现内置 zh-ja"

# 安装器可选的 Tomoshi 载荷：完整 217k 词条、日文词头保留、简中释义。
tomoshi_base = Path(__file__).resolve().parent.parent / "installer-assets" / "tomoshi" / "tomoshi"
if (Path(str(tomoshi_base) + ".ifo")).exists():
    tomoshi = assets.StarDict(tomoshi_base)
    assert tomoshi.ok and tomoshi.preserve_script, "Tomoshi StarDict must load and preserve script"
    tomoshi_entries = tomoshi.lookup("食べる")
    assert tomoshi_entries and "食べる" in tomoshi_entries[0] and "吃" in tomoshi_entries[0], tomoshi_entries

print("ASSETS_TEST: PASS")
