# Serapi Electron host

This is the shipping Serapi mainline: Electron host + `bridge/` page bridge +
Python sidecar + local workspace UI. The PyQt 1.x app is retired and is no
longer the shipping app.

Start with the repository entry map: [`docs/README.md`](../docs/README.md).

## Layout

```text
electron/
├─ main.js                 BrowserWindow + Workspace/Engine BrowserViews
├─ preload.js              host API exposed to the local workspace UI
├─ engine-preload.js       placeholder for memoQ bridge injection
├─ workspace/              local web workspace UI
├─ engine/placeholder.html Engine WebView placeholder
└─ tests/host-contract.js  static host contract guard
```

## Run

```bash
cd electron
npm ci
npm run build:bridge
npm start
```

Sidecar development uses the repository `.venv314` Python. Override it with
`SERAPI_PYTHON`; set `SERAPI_REMOTE_DEBUG=<port>` to expose the CDP endpoint
for real-machine diagnostics. It is honored only in an unpacked/dev run
(`!app.isPackaged`; packaged builds ignore it) and allows only loopback
origins (`http://127.0.0.1:<port>`, `http://localhost:<port>`) — never `*`.

GPU compositing (E382 / [ADR-0029](../docs/adr/0029-windows-gpu-compositing.md)):
Windows follows Electron/Chromium's default — hardware acceleration when it is
available (OS policy, GPU blocklists and GPU-process crash fallback remain
Chromium's). Serapi never changes OS/driver settings. To force software
rendering explicitly, set `SERAPI_DISABLE_HW_ACCEL=1` (also accepts
`true`/`yes`/`on`) or pass `--disable-gpu`; these are the only opt-outs. There
is no in-app GPU toggle, no prompt and no FPS-based suggestion.

Gates before a PR:

```bash
python scripts/check_arch.py
python tests/run_all.py --full
cd electron && npm test
```

On the current development machine, Chromium's profile under roaming
`%APPDATA%` is rejected by the network sandbox, so the host stores its profile
under `%LOCALAPPDATA%\Serapi`. Start with `--no-sandbox` only if this machine
requires it:

```bash
npm start -- --no-sandbox
```

On Windows, run the same command from the repository's `electron` directory:
`npm start -- --no-sandbox`. For the packaged app, launch
`electron\dist\win-unpacked\Serapi.exe --no-sandbox`; the legacy repository-root
`.cmd` launchers were removed.

## Profile state and memoQ login 400

The Chromium profile is an artifact. A profile written by an older Chromium major
can make memoQ reject login with HTTP 400 while the page shows “服务器不可用” —
the page loads, the login POST fails, and nothing in the app code is wrong.

- The host records the writing Chromium major in `<userData>/profile-version.json`.
- When the major changes — or the first run of this build finds an existing,
  unmarked profile — it clears **only** cookies, CacheStorage, service workers,
  HTTP cache and the JSON cookie snapshot. `localStorage` (theme, tag rules, TB
  prefs) is kept.
- Manual escape hatch: Windows: close Serapi and remove the login state under `%LOCALAPPDATA%\Serapi`; macOS: `bash reset-login.command`.
- Diagnosis without DevTools: `SERAPI_NET_LOG=<file>` writes method/status and
  redacted request URLs. Hosts/ports/userinfo/query strings/fragments are
  dropped; `/projects/<x>/docs/<y>` becomes `/projects/<project>/docs/<doc>`
  for any value (readable names and short ids included), and other GUIDs/long
  hex ids become `<guid>`/`<id>`. **Response bodies are not logged by default**;
  set `SERAPI_NET_LOG_BODY=1` to add structurally-redacted 4xx/5xx bodies. The
  body may still contain free text (account, project/document names, translation
  fragments) even after redaction — inspect and re-redact before sharing.
  `SERAPI_ISOLATED_PROFILE=1` plus a separate `SERAPI_SESSION_DIR` gives a
  clean-room login test that neither reads nor overwrites the snapshot.
- All of these are off unless the env var is set; `electron/tests/host-contract.js`
  and `electron/tests/log-redact-contract.js` assert the structural redaction,
  the no-body default and the “keep localStorage” behaviour.

## Certificates and the engine User-Agent

A second, unrelated way to "not log in" is a certificate the system does not
trust: a self-signed or private-CA memoQ server never reaches the login form
(`did-fail-load -202`, `ERR_CERT_AUTHORITY_INVALID`). QtWebEngine shows a native
prompt there; Electron denies by default, so the host has to answer it.

- `certificate-error` is denied unless the page's **origin** is listed in the
  app config (`<userData>/app.json`):

  ```json
  { "trusted_origins": ["https://memoq.example.com", "https://memoq.example.com:8443"] }
  ```

  Matching is exact: scheme, host and non-default port must match; an entry does
  not cover a subdomain. Every decision logs `origin`/`originTag` and
  `subject`/`subjectTag` (stable 8-char sha256 prefixes), error, trusted and
  issuer under `[serapi] net: certificate-error`; the raw customer
  hostname/subject is never written to the log. No certificate is accepted
  silently.
- The engine UA is built from the real platform and the real Chromium version,
  because memoQ picks its editor from it. `SERAPI_UA=<string>` overrides it for
  one run (A/B a memoQ change without rebuilding).
- Guards: `electron/tests/net-trust-contract.js`; real-machine steps in
  `docs/SMOKE.md` E52.

## Capture

```powershell
$env:SERAPI_CAPTURE="preview-electron.png"
npm start -- --no-sandbox
```

Captures the workspace View, then exits.

`SERAPI_CAPTURE_WRITE=1` appends `X` to the current target segment and saves it
for real (and `SERAPI_CAPTURE_ENGINE`/`SERAPI_CAPTURE_CONNECT_URL`/
`SERAPI_CAPTURE_SETTINGS`/`SERAPI_CAPTURE_SELECT` can drive a live page).
Use capture only on an **isolated profile with a synthetic test document**:
it can really write back, and screenshots/logs can contain real user data.
Never point it at a real profile or real document without a verified backup.

## Diagnostic env safety

`SERAPI_REMOTE_DEBUG`, `SERAPI_DEBUG`, `SERAPI_NET_LOG`,
`SERAPI_NET_LOG_BODY`, `SERAPI_ENGINE_INVOKE` and `SERAPI_CAPTURE*` are local
diagnostics, off by default. They can log or modify real data, so use them only
in a controlled/isolated run and review/redact any file before sharing.
`SERAPI_ENGINE_INVOKE` prints only a safe shape (ok/error code, value type/keys,
serialized size) and never the API result content. `SERAPI_DEBUG` console
messages and source URLs go through structural redaction.

## Current state

- Workspace WebView loads the local UI and reports host info through preload.
- Engine BrowserView is detached until the workspace calls `serapiHost.showEngine()`
  (the toolbar’s “引擎” button).
- Both views share the `persist:serapi` profile.
- The engine page defaults to a placeholder; step 2 injects the same bridge bundle
  through `bridge-inject.js` + `qwebchannel-shim.js`.
- Set a server URL for the engine only through the environment at this stage:

  ```powershell
  $env:SERAPI_ENGINE_URL="https://your-server/memoqweb"
  npm start -- --no-sandbox
  ```

- Web welcome surface: server input, recent servers, connect, and “先看工作区”.
  Connect saves the URL through the sidecar, then loads it in the Engine View.
  `Ctrl+Shift+W` returns from the Engine View.
- `sidecar.py` is spawned on startup (JSON-lines RPC); `ping`, `version`,
  `config.*`, and `workspace.snapshot` are available. Workspace API:
  `serapiHost.sidecar.call(method, params)`.
- The workspace boots from `workspace.snapshot`. It first tries the real path
  (`Engine listRows` → sidecar `workspace.normalize`) and falls back to the
  synthetic fixture `fixtures/workspace-demo.json` when the Engine is not ready.
- Real-path E2E fixture: `fixtures/engine-rows-demo.json` +
  `engine/fixture-api.html`; run with `SERAPI_ENGINE_FIXTURE_API=1` and
  `SERAPI_WORKSPACE_ONLY=1` to see synthetic rows rendered through the
  Engine → sidecar → workspace chain. Selecting a row loads `readSegment`
  detail, `segmentInfo`, and runs the real `lint.js` QA engine.
- QA rules come from sidecar `qa.config` (`serapi_shared/qa_rules.json`); the lint
  execution stays in the Engine page via `engine:lint`.
- TM/TB hits: Engine `tmHitsReq` + `tmHitsPoll` → sidecar
  `workspace.normalize_hits` → right-rail list and pinned detail.
- Context: `previewContextReq` + `preview-context` events are forwarded from the
  Engine through `engine:event`; sidecar `workspace.normalize_context` builds the
  five-line ribbon.
- Dictionary: selecting a word in the paired editor calls sidecar
  `dictionary.query` (reuses `serapi_shared/assets.py`, personal library first, no TB).
  No full-text scan; no hit → section stays hidden.
- Write path (synthetic fixture only): `Ctrl+S` / `Ctrl+Enter` asks sidecar
  `write.decide` first, then calls Engine `writeSegment` / `confirmSegment`.
  Segments containing tags are currently blocked. Real memoQ write-back is
  **待真机验证**.
- Settings surface: theme (warm jade/dark), editor font size 12–28, line style
  (zebra/focus), shortcut hints. Persisted via sidecar `config.update`; unknown
  legacy app.json keys are preserved.
- Reverse Engine API: `serapiHost.invokeEngineApi(method, args)` → restricted
  `window.__md.api.<method>` call. The allowlist is `engine-api-allowlist.json`.
- Tests: `npm test` runs host + sidecar contract guards.

  The IPC path `serapiHost.loadEngine(url)` validates http/https and rejects
  credentials embedded in the URL. It will be wired to the Web account/welcome
  page in step 4.

## Engine smoke

The host can verify a real memoQ login page without logging its URL:

```powershell
$env:SERAPI_ENGINE_URL=$url
$env:SERAPI_ENGINE_SHOW="1"
$env:SERAPI_ENGINE_SMOKE="1"
$env:SERAPI_SMOKE_EXIT="1"
npm start -- --no-sandbox
```

Expected line: `ENGINE_SMOKE: ready (login page loaded, bridge injected)`.
Logs must not include the server origin, project GUID or page content.

## Launch the packaged app

Launch the packaged app directly with:

```text
electron\dist\win-unpacked\Serapi.exe --no-sandbox
```

Clear `ELECTRON_RUN_AS_NODE` first. The legacy root `.cmd` launchers were removed.

## Build

Windows:

```powershell
npm install
npm run build:sidecar   # one-directory Python sidecar (requires .venv314 + pyinstaller)
npm run dist:dir        # unpacked app in dist/win-unpacked
npm run dist:zip        # unsigned distributable zip
```

macOS (arm64, built and smoke-tested on Apple silicon):

```bash
python3 -m venv .venv314          # repo-root venv; .venv314/bin/python3 is auto-detected
.venv314/bin/python3 -m pip install pyinstaller
cd electron
npm install
npm run dist:mac:dir   # unpacked dist/mac-arm64/Serapi.app
npm run dist:mac       # dist/Serapi-<version>-arm64-mac.dmg + .zip
```

To start the unpacked app from Finder, double-click the repository-root
`start-serapi.command` (already `chmod +x`). For source development, `npm start`
works on macOS without `--no-sandbox` or `SERAPI_DISABLE_SINGLE_INSTANCE=1`.

The sidecar binary is platform-specific: `serapi-sidecar.exe` on Windows,
extension-less Mach-O on macOS. PyInstaller data paths use the host platform
separator. macOS builds are unsigned (no Developer ID certificate); Gatekeeper
requires right-click → Open on first launch of the zip/dmg build.

Packaged layout:

```text
resources/
├─ bridge/                 injected page scripts + page_rules
├─ sidecar/                one-directory Python sidecar
│  └─ serapi-sidecar(.exe)
└─ app.asar                workspace/engine/main/preload
```

### Icon assets

There is one Serapi mark: `workspace/icon-a.svg` (the same file the in-app brand
and the design prototype use). Everything else is derived from it, so the Dock
icon, the menu bar icon and the brand inside the window cannot drift apart:

| file | derived from | used by |
|---|---|---|
| `assets/Serapi.icns` | `icon-a.svg` at 16…1024 | macOS bundle icon (`build.mac.icon`) |
| `assets/trayTemplate.png`, `trayTemplate@2x.png` | page + star glyph, alpha only | macOS status item (template image: macOS picks the colour and inverts it in dark mode) |
| `assets/tray-mac-22.png`, `tray-mac-44.png` | `icon-a.svg` at 22 and 44 px | macOS status item fallback if the template is missing |
| `assets/icon-32.png`, `icon-64.png`, `icon-256.png` | upstream raster set | Windows tray + Windows packaging |

Regenerating the macOS icons after an artwork change (macOS only: `iconutil`):

```bash
bash electron/scripts/build-icons.sh
```

The script renders `icon-a.svg` at every size the .icns needs, builds
`Serapi.iconset`, converts it with `iconutil`, and re-exports the 22/44 px status
item. It exists so this step stays reproducible: when it was prose, the honest
failure mode was a third artwork set appearing in a later PR.

Do not add a second artwork set: the earlier macOS bundle icon was a different
design, and having two identities in one binary is what made the tray and the
Dock icon disagree.

Note: the menu bar uses a *Template Image* on purpose (`…Template.png` +
`…Template@2x.png`): a coloured tile disappears against a dark menu bar, while a
template glyph is redrawn by the system in the bar's own colour and inverted in
dark mode. Keep the file name ending in `Template` — that is how Electron
recognises it, and the `@2x` file next to it is picked up automatically. The
coloured 22/44 pair stays as a fallback so the status item never ends up empty.

The Windows NSIS portable target is currently blocked by an NSIS mmap
failure; use the zip target for now.

## Profile locations

`electron/platform-paths.js` picks the per-user data directory per platform
and `tests/platform-contract.js` guards the mapping:

- Windows: `%LOCALAPPDATA%\Serapi` (roaming AppData is rejected by Chromium's
  network sandbox on the development machine)
- macOS: `~/Library/Application Support/Serapi`
- Linux: `$XDG_CONFIG_HOME/Serapi` or `~/.config/Serapi`

The Chromium session/cookie directory (`app.setPath('sessionData', …)`) follows
the same split but is not the same directory:

- Windows: `SerapiSession` next to the executable (the LocalAppData profile can be
  ACL-denied there, and the install directory stays writable across upgrades)
- macOS/Linux: `<userData>/session`, i.e. `~/Library/Application Support/Serapi/session`.
  Never inside `Serapi.app`: writing into the bundle breaks its signature and the
  session is lost on the next upgrade.

`SERAPI_SESSION_DIR` overrides the session directory for tests.

## Host shell

- Single-instance lock; the second instance focuses the existing window.
  If Chromium/PID lock creation is denied (ACL-limited profile), startup falls
  back to running without a lock and logs a warning; `SERAPI_STRICT_SINGLE_INSTANCE=1`
  forces strict refusal instead.
- System tray: workspace / memoQ engine / settings / quit.
- Closing the window hides it to the tray; “退出 Serapi” is the explicit exit.
- Global `Ctrl+Shift+W` toggles workspace ↔ engine.
- On this machine the Electron singleton lock file is denied by AppData ACLs;
  smoke/capture runs with `SERAPI_DISABLE_SINGLE_INSTANCE=1`. Normal user
  environments should not need it. Tray/second-instance interaction still needs
  a real-desktop check.

## Bridge fixture

A synthetic page verifies the injection pipeline without a memoQ server:

```bash
SERAPI_ENGINE_FIXTURE=1 SERAPI_ENGINE_SHOW=1 SERAPI_ENGINE_SMOKE=1 \
SERAPI_SMOKE_EXIT=1 SERAPI_CAPTURE=preview-electron.png npm start
```

Expected main-process log: `[serapi] engine event: bridge-ready` and
`ENGINE_SMOKE: ready`. On the Windows dev machine append `--no-sandbox`;
macOS does not need it.

The fixture contains no project data, credentials or real server URL.

## Not done yet

- Real memoQ login/project navigation and cookie persistence verification.
- SSO popups, downloads, certificate errors and proxy parity.
- macOS tray / second-instance / close-to-tray interaction on a real desktop.
- Signed macOS builds (dmg/zip are unsigned; no auto-update path yet).
- PyQt removal.
