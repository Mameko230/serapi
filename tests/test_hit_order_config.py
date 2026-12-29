import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "electron"))

import sidecar  # noqa: E402

old_path = sidecar._config_path
with tempfile.TemporaryDirectory() as tmp:
    target = Path(tmp) / "app.json"
    sidecar._config_path = lambda: target
    try:
        assert sidecar._config_get({}).get("hit_order") == "tm"
        assert sidecar._config_get({}).get("hit_insert_mode") == "caret"
        result = sidecar._config_update({"hit_order": "tb"})
        assert result.get("ok"), result
        assert result["config"].get("hit_order") == "tb"
        assert sidecar._config_get({}).get("hit_order") == "tb"
        bad = sidecar._config_update({"hit_order": "other"})
        assert not bad.get("ok")
        assert bad.get("error") == "bad-hit-order"
        insert_mode = sidecar._config_update({"hit_insert_mode": "replace"})
        assert insert_mode.get("ok"), insert_mode
        assert insert_mode["config"].get("hit_insert_mode") == "replace"
        bad_insert = sidecar._config_update({"hit_insert_mode": "overwrite"})
        assert not bad_insert.get("ok")
        assert bad_insert.get("error") == "bad-hit-insert-mode"
        assert sidecar._config_get({}).get("line_count_mode") == "all"
        count_result = sidecar._config_update({"line_count_mode": "over"})
        assert count_result.get("ok"), count_result
        assert count_result["config"].get("line_count_mode") == "over"
        bad_count = sidecar._config_update({"line_count_mode": "bad"})
        assert not bad_count.get("ok")
        assert bad_count.get("error") == "bad-line-count-mode"
        cards = sidecar._config_update({"show_dict_card": True})
        assert cards.get("ok"), cards
        assert "show_context_card" not in cards["config"]
        assert cards["config"].get("show_dict_card") is True
        assert sidecar._config_get({}).get("show_dict_card") is True
        assert sidecar._config_get({}).get("dict_personal_first") is True
        personal_off = sidecar._config_update({"dict_personal_first": False})
        assert personal_off.get("ok"), personal_off
        assert personal_off["config"].get("dict_personal_first") is False
        assert sidecar._config_get({}).get("dict_personal_first") is False
        personal_on = sidecar._config_update({"dict_personal_first": True})
        assert personal_on.get("ok"), personal_on
        assert personal_on["config"].get("dict_personal_first") is True
        assert sidecar._config_get({}).get("filter_keep_on_status_change") is True
        keep_off = sidecar._config_update({"filter_keep_on_status_change": False})
        assert keep_off.get("ok"), keep_off
        assert keep_off["config"].get("filter_keep_on_status_change") is False
        assert sidecar._config_get({}).get("filter_keep_on_status_change") is False
        keep_on = sidecar._config_update({"filter_keep_on_status_change": True})
        assert keep_on.get("ok"), keep_on
        assert keep_on["config"].get("filter_keep_on_status_change") is True
        font = sidecar._config_update({"ui_font_size": "comfortable"})
        assert font.get("ok"), font
        assert font["config"].get("ui_font_size") == "comfortable"
        bad_font = sidecar._config_update({"ui_font_size": "huge"})
        assert not bad_font.get("ok")
        assert bad_font.get("error") == "bad-ui-font-size"
        target.write_text('{"schema": 1, "memoq_url": "demo"}', encoding="utf-8")
        assert sidecar._load_config().get("schema") == sidecar.CONFIG_SCHEMA_VERSION
        sidecar._save_config({"memoq_url": "demo"})
        assert sidecar._load_config().get("schema") == sidecar.CONFIG_SCHEMA_VERSION
    finally:
        sidecar._config_path = old_path

print("HIT_ORDER_CONFIG_TEST: PASS")
