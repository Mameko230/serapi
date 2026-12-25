"""Behavior guard: secret preflight reports location only and rejects known shapes."""
import contextlib
import importlib.util
import io
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location("check_secrets", ROOT / "scripts" / "check_secrets.py")
check_secrets = importlib.util.module_from_spec(spec)
spec.loader.exec_module(check_secrets)

synthetic_url = "https://" + "redacted.memoqworld.com" + "/memoqweb/editor/projects/" + "00000000-0000-0000-0000-000000000000"
assert check_secrets.scan_text("clean text\n" + synthetic_url) == [(2, "memoq-editor-url")]
assert check_secrets.scan_text("contact .memoqworld.com for docs only") == []
assert check_secrets.scan_text("// " + "secret-scan: allow " + synthetic_url) == []
token = "ghp_" + "A" * 36
assert check_secrets.scan_text("token=" + token) == [(1, "github-token")]
assert check_secrets.scan_text("-----BEGIN " + "PRIVATE KEY-----") == [(1, "private-key")]

# CLI must never echo the matched value.
buffer = io.StringIO()
old = check_secrets.candidate_paths
check_secrets.candidate_paths = lambda _staged: [ROOT / "scripts" / "check_secrets.py"]
try:
    with contextlib.redirect_stdout(buffer):
        check_secrets.main([])
finally:
    check_secrets.candidate_paths = old
assert "SECRET_SCAN: PASS" in buffer.getvalue()
assert "ghp_AAAA" not in buffer.getvalue()
print("SECRET_SCAN_TEST: PASS")
