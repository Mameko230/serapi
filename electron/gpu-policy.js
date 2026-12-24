// E382 / ADR-0029: Windows GPU compositing policy.
//
// Electron's default is hardware acceleration when the platform, GPU blocklist
// and driver allow it. Serapi used to call app.disableHardwareAcceleration()
// unconditionally on Windows, which forced software WARP compositing and made
// the E376 startup veil / home transition stutter.
//
// Policy (user-approved, option B):
// - Default: do NOT disable hardware acceleration; follow Electron/Chromium.
//   OS/GPU blocklists, remote-session fallback and GPU-process crash recovery
//   remain Chromium's responsibility. Serapi never writes OS/driver settings.
// - Explicit opt-out only: `SERAPI_DISABLE_HW_ACCEL=1` or the standard
//   Chromium `--disable-gpu` switch. Never override an explicit choice.
// - No prompt, no settings UI, no performance sampling: if the user/OS turned
//   hardware acceleration off, leave it off.
//
// Pure (no Electron import) so the policy can be unit-tested with plain node.

function shouldDisableHardwareAcceleration(env, argv) {
  const raw = String((env && env.SERAPI_DISABLE_HW_ACCEL) || "").trim().toLowerCase();
  if (raw === "1" || raw === "true" || raw === "yes" || raw === "on") return true;
  const args = Array.isArray(argv) ? argv : [];
  return args.some((arg) => arg === "--disable-gpu");
}

module.exports = { shouldDisableHardwareAcceleration };
