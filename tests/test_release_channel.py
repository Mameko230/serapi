# -*- coding: utf-8 -*-
"""Release channel is evidence-driven; latest cannot bypass P0 real-machine proof."""
import importlib.util
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location("release_channel", ROOT / "scripts" / "release_channel.py")
release_channel = importlib.util.module_from_spec(spec)
spec.loader.exec_module(release_channel)


def base(**overrides):
    data = {
        "schema": 1,
        "version": "9.9.9",
        "channel": "prerelease",
        "p0_touched": True,
        "p0_latest_ready": False,
        "p0_evidence": [{"id": "P0-01", "status": "pending", "smoke": "E65"}],
    }
    data.update(overrides)
    return data


def expect_error(data, changed=(), version="9.9.9"):
    try:
        release_channel.decide(data, version, list(changed))
    except release_channel.EvidenceError:
        return
    raise AssertionError("expected EvidenceError")


# prerelease is allowed while P0 is pending
result = release_channel.decide(base(), "9.9.9", [])
assert result["prerelease"] is True
assert result["make_latest"] is False

# latest requires explicit readiness + all listed P0 evidence pass
expect_error(base(channel="latest", p0_latest_ready=False), [])
expect_error(base(channel="latest", p0_latest_ready=True), [])
result = release_channel.decide(base(
    channel="latest",
    p0_latest_ready=True,
    p0_evidence=[{"id": "P0-01", "status": "pass", "smoke": "E65"}],
), "9.9.9", [])
assert result["prerelease"] is False
assert result["make_latest"] is True

# non-P0 release may be latest only when no P0-sensitive path moved
result = release_channel.decide(base(
    channel="latest", p0_latest_ready=True, p0_touched=False, p0_evidence=[],
), "9.9.9", ["docs/README.md"])
assert result["make_latest"] is True
expect_error(base(
    channel="latest", p0_latest_ready=True, p0_touched=False, p0_evidence=[],
), ["bridge/row_ops.js"])

# version is single-source
expect_error(base(), [], version="9.9.8")

example = json.loads((ROOT / "docs" / "RELEASE_EVIDENCE.example.json").read_text(encoding="utf-8"))
release_channel.validate_evidence(example, "X.Y.Z")
assert example["channel"] == "prerelease"

print("RELEASE_CHANNEL_TEST: PASS")
