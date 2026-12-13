# Serapi Electron migration — handoff

Branch: `electron-migration` (main untouched)

## Done

- Electron 30.5.1 host with Workspace + Engine BrowserViews
- Real memoQ login-page bridge injection verified (`bridge-ready`)
- Real F9 verified on a real tag-bearing row (source 4, target 0 → inserted 1, token rebuilt)
- Personal dictionary capture verified locally; sidecar falls back to workspace library
- Connect button boot crash fixed (restored workspace functions)
- Real test-document read chain verified: `listRows` 5 段, `readSegment`, `segmentInfo`,
  TM/TB hits, context, auto-return to workspace, selection, `Ctrl+R` refresh
- Same-site memoQ `window.open` project/document links are kept inside the Engine
  BrowserView (no stray bridge-less window)
- Real write chain verified once on a disposable test segment: `writeSegment` →
  marker read-back → `confirmSegment` (status advanced) → original target restored;
  no marker left behind
- Tag rule editor verified on a real tag-bearing row (color pill + colored text)
- Status jitter final sequence: edited → confirmed → reviewer1, no revert
- Draft drift guard verified: stale local draft did not overwrite newer server text
- Confirm race fixed: `row-action-result` updates the real server status; pending
  optimistic status is not overwritten by stale list refreshes. Verified via UI:
  1s 已确认 → 5s reviewer1 → 10s reviewer1, no revert.
- Web welcome/account surface, server history, config persistence
- Web settings: theme, editor font size, line style
- Workspace real-data path: listRows → sidecar normalize
- Current segment detail: readSegment → token normalization
- QA via existing `lint.js`, segment info, TM/TB hits, context, selected-word dictionary
- Write path skeleton: `Ctrl+S` / `Ctrl+Enter` → sidecar WritePolicy → Engine writeSegment
- Python sidecar with JSON-lines RPC; no PyQt imports
- PyInstaller one-directory sidecar; packaged app launches and talks to it
- Electron builder `--dir` and zip; unsigned zip ~111 MB
- Single instance, tray, global `Ctrl+Shift+W`
- Host / platform / sidecar / workspace / packaging / net-trust / session-cookies / error-codes / i18n contract tests; L1 PASS
- macOS arm64 packaging: dmg + zip, `Serapi.icns`, `.command` launcher, platform-specific profile and extension-less Mach-O sidecar; nine Electron contract guards, packaged sidecar ping/version PASS on Python 3.14.10 (author's machine)

## Only remaining

1. Cookie persistence: this machine's Chromium profile cannot write `Network/Cookies`,
   so a restart requires logging in again. Treat as environment/profile bug.
2. Validate tracking / read-only / locked documents (real write policy variants).
3. Validate SSO popups, refresh injection, and project switching.
4. Validate tray / close-to-tray / second-instance on a normal desktop.
5. macOS arm64: unsigned dmg/zip first launch + Gatekeeper flow, menu-bar icon in
   light/dark, and Developer ID signing/notarization.

PyQt/Qt source is intentionally kept in this branch as the legacy fallback and
test baseline. The packaged Electron artifact does not depend on it.

## Run

Use the launcher (this machine needs `--no-sandbox`):

```text
repo\start-electron.cmd
```

Or the packaged launcher:

```text
repo\electron\dist\win-unpacked\run-serapi.cmd
```

Development:

```powershell
cd electron
npm install
npm run build:sidecar
npm run dist:zip
npm start -- --no-sandbox
```

Development on macOS:

```bash
python3 -m venv .venv314
.venv314/bin/python3 -m pip install pyinstaller
cd electron
npm install
npm start               # no --no-sandbox / singleton workaround needed
npm run dist:mac
```

This Windows machine needs `SERAPI_DISABLE_SINGLE_INSTANCE=1` for capture/dev because
the LocalAppData singleton lock file is denied by ACLs.

## Safety

- No real server URL, GUID, account or text is committed or logged.
- Real-project captures must not be committed.
- The synthetic fixtures are marked `synthetic: true`.
