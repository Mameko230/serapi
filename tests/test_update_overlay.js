const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const { pathToFileURL } = require('node:url');
const vm = require('node:vm');

const workspace = path.join(__dirname, '..', 'electron', 'workspace');
const app = fs.readFileSync(path.join(workspace, 'update-center.js'), 'utf8');
const html = fs.readFileSync(path.join(workspace, 'index.html'), 'utf8');
const css = fs.readFileSync(path.join(workspace, 'styles.css'), 'utf8');
const markup = html.match(/^<div [^\n]*\bid="updateOverlay"[\s\S]*?^<\/div>/m)?.[0];
const start = app.indexOf('function setUpdateState(');
const end = app.indexOf('function maybeAutoUpdateCheck(');
assert.ok(markup && start >= 0 && end > start, 'update dialog and its renderer are present');
const script = [
  'const UPDATE_LAST_KEY = "test:lastCheck", UPDATE_SKIP_KEY = "test:skip";',
  'const storage = { getItem: () => null, setItem: () => {}, removeItem: () => {} };',
  '',
  'let lastUpdateInfo;',
  'const toast = () => {};',
  'const i18nText = (key, values, fallback) => fallback;',
  app.slice(start, end),
].join('\n');

async function assertUpdateOverlay(equal, visible) {
  const select = (selector) => document.querySelector(selector);
  const close = select('#updateOverlayClose');
  const download = select('#updateDownload');
  const version = 'v9.0.0';
  const latest = 'v9.1.0';
  const release = {
    synthetic: true, ok: true, newer: true, current: version, latest,
    url: 'https://release.invalid/latest',
    installer: { url: 'https://release.invalid/installer.exe', digest: 'sha256:' + 'a'.repeat(64) },
    notes: '合成更新摘要',
  };
  let finishCheck, finishDownload, progress, request, opened;
  window.serapiHost = {
    checkUpdate: () => new Promise((resolve) => { finishCheck = resolve; }),
    downloadUpdate: (payload) => new Promise((resolve) => { request = payload; finishDownload = resolve; }),
    openExternal: async (url) => { opened = url; return true; },
    onUpdateProgress: (handler) => { progress = handler; },
  };
  initUpdateProgress();

  const versionRow = '.update-version';
  const actions = '.update-actions';
  const notes = '#updateNotes';
  const progressBox = '#updateProgress';
  const installingText = '正在启动安装程序…';
  const verifiedText = '校验通过，准备安装…';
  const sourceText = '正在连接下载源…';
  const downloadText = '正在下载安装包…';
  const mirror = 'https://mirror.invalid/installer.exe';
  const reportProgress = (phase, percent, source) => progress({ synthetic: true, phase, percent, source });
  const expectProgress = (text, percent, label) => {
    equal(select('#updateProgressPct').textContent, percent + '%', label + ' percent');
    equal(select('#updateProgressText').textContent, text, label + ' text');
    equal(select('#updateProgressBar').style.transform, 'scaleX(' + percent / 100 + ')', label + ' bar');
  };
  const expect = (title, detail, ...shown) => {
    equal(visible('#updateOverlay'), true, 'dialog is open');
    equal(select('#updateTitle').textContent, title, 'dialog title');
    equal(select('#updateSummary').textContent, detail, 'dialog detail');
    equal(close.textContent, shown.includes(actions) ? '稍后' : '关闭', 'close label');
    for (const selector of [versionRow, actions, notes, progressBox, '.setting-note']) {
      equal(visible(selector), shown.includes(selector), title + ': ' + selector);
    }
  };
  const checking = () => expect('检查更新', '正在连接 GitHub 检查更新…');

  const currentCheck = runUpdateCheck(true);
  checking();
  finishCheck({ synthetic: true, ok: true, newer: false, current: version, latest: version });
  await currentCheck;
  expect('已是最新版本', version);
  close.onclick();
  equal(visible('#updateOverlay'), false, 'up-to-date dialog can close');

  const failedCheck = runUpdateCheck(true);
  checking();
  finishCheck({ synthetic: true, ok: false, status: 503 });
  await failedCheck;
  expect('检查失败', 'HTTP 503');
  close.onclick();
  equal(visible('#updateOverlay'), false, 'failure dialog can close');

  const newCheck = runUpdateCheck(true);
  finishCheck(release);
  await newCheck;
  const foundTitle = '发现新版本 ' + latest;
  const installerDetail = '点击“下载并安装”后自动下载、校验 SHA256，并调用 Windows 安装程序静默安装。';
  progress({ synthetic: true, phase: 'download', percent: 40 });
  expect(foundTitle, installerDetail, versionRow, actions, notes);
  equal(select(notes).textContent, release.notes, 'release summary from the host is shown in the dialog');
  equal(select('#updateCurrent').textContent, '当前 ' + version, 'version comparison current');
  equal(select('#updateLatest').textContent, '最新 ' + latest, 'version comparison latest');
  equal(download.textContent, '下载并安装', 'installer action');
  equal(visible('#updateTomoshiRow'), true, 'Tomoshi option is offered for an installer update');
  equal(select('#updateTomoshi').checked, false, 'Tomoshi option defaults off');

  const pendingDownload = download.onclick();
  expect(foundTitle, installerDetail, versionRow, actions, notes, progressBox);
  equal(request.version, latest, 'installer request version');
  equal(request.url, release.installer.url, 'installer request URL');
  equal(request.digest, release.installer.digest, 'installer request digest');
  equal(request.tomoshi, false, 'Tomoshi is not requested unless checked');
  equal(download.disabled, true, 'install action disabled during download');
  equal(select('#updateProgressPct').textContent, '0%', 'initial progress');
  reportProgress('source', 0, release.installer.url);
  reportProgress('download', 40, release.installer.url);
  expectProgress(downloadText, 40, 'reported progress');
  reportProgress('source', 0, mirror);
  expectProgress(sourceText, 0, 'mirror fallback can reset progress');
  reportProgress('download', 30, mirror);
  expectProgress(downloadText, 30, 'mirror download can advance');
  reportProgress('verified', 100);
  reportProgress('installing', 100);
  expectProgress(installingText, 100, 'installation starts before success receipt');
  reportProgress('download', 90, mirror);
  expectProgress(installingText, 100, 'late download before success receipt');
  reportProgress('verified', 100);
  reportProgress('source', 0, release.installer.url);
  expectProgress(installingText, 100, 'late verified or source cannot replace installing');

  close.onclick();
  equal(visible(progressBox), false, 'closing hides download progress');
  const reopened = runUpdateCheck(true);
  progress({ synthetic: true, phase: 'download', percent: 75 });
  checking();
  finishCheck({ ...release, notes: '' });
  await reopened;
  progress({ synthetic: true, phase: 'download', percent: 85 });
  expect(foundTitle, installerDetail, versionRow, actions);
  finishDownload({ synthetic: true, ok: true });
  await pendingDownload;
  expect(foundTitle, installerDetail, versionRow, actions);
  equal(download.disabled, false, 'reopened action is enabled');
  equal(download.textContent, '下载并安装', 'late completion cannot change the reopened action');
  equal(select(notes).textContent, '', 'old release notes cleared');

  const blockedDownload = download.onclick();
  reportProgress('source', 0, release.installer.url);
  reportProgress('verified', 100);
  reportProgress('download', 90, release.installer.url);
  expectProgress(verifiedText, 100, 'late download cannot replace verification result');
  reportProgress('source', 0, release.installer.url);
  expectProgress(sourceText, 0, 'explicit new source attempt is allowed before installing');
  reportProgress('download', 20, release.installer.url);
  expectProgress(downloadText, 20, 'download can advance again after source retry');
  reportProgress('verified', 100);
  finishDownload({ synthetic: true, ok: false, code: 'permission', error: 'EACCES' });
  await blockedDownload;
  equal(opened, release.url, 'permission fallback opens the release page');
  equal(visible(progressBox), false, 'no progress remains after switching to browser');
  equal(download.textContent, '重试下载', 'download failure leaves a retry action');
  reportProgress('installing', 100);
  equal(visible(progressBox), false, 'old progress cannot restore failed download');

  select('#updateTomoshi').checked = true;
  const successfulDownload = download.onclick();
  equal(request.tomoshi, true, 'checked Tomoshi option is forwarded to the installer');
  expectProgress('准备下载…', 0, 'retry starts with fresh progress');
  reportProgress('download', 45, release.installer.url);
  expectProgress(downloadText, 45, 'retry accepts fresh download events');
  finishDownload({ synthetic: true, ok: true });
  await successfulDownload;
  progress({ synthetic: true, phase: 'download', percent: 90 });
  equal(select('#updateProgressPct').textContent, '100%', 'late progress cannot replace completion');
  equal(select('#updateProgressText').textContent, '正在启动安装程序…', 'completed progress stays in install state');

  const installedCheck = runUpdateCheck(true);
  finishCheck({ ...release, tomoshiInstalled: true, notes: '' });
  await installedCheck;
  expect(foundTitle, installerDetail, versionRow, actions);
  equal(visible('#updateTomoshiRow'), false, 'Tomoshi option is hidden when already installed');

  const browserCheck = runUpdateCheck(true);
  finishCheck({ ...release, installer: { url: release.installer.url }, notes: '' });
  await browserCheck;
  expect(foundTitle, '将通过系统浏览器打开 GitHub Release 页面。', versionRow, actions);
  equal(visible('#updateTomoshiRow'), false, 'Tomoshi option is hidden without a silent installer');
  equal(download.textContent, '打开下载页', 'browser-only action');
  request = opened = null;
  await download.onclick();
  equal(opened, release.url, 'browser-only action opens the release page');
  equal(request, null, 'browser-only action does not start a download');
  equal(visible(progressBox), false, 'browser-only action never shows progress');

  window.serapiHost.downloadUpdate = undefined;
  const unavailableCheck = runUpdateCheck(true);
  finishCheck({ ...release, notes: '' });
  await unavailableCheck;
  expect(foundTitle, '暂无可用的下载方式。', versionRow, actions);
  equal(visible('#updateDownload'), false, 'no action when the required host method is missing');
  opened = null;
  await download.onclick();
  equal(opened, null, 'unavailable installer action does not open a browser');
}

const exercise = '(' + assertUpdateOverlay.toString() + ')';

function checkInChromium(browser) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'serapi-update-overlay-'));
  try {
    const fixture = path.join(directory, 'overlay.html');
    fs.writeFileSync(fixture, [
      '<!doctype html><meta charset="utf-8">',
      '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; script-src \'unsafe-inline\'">',
      '<style>', css, '</style>', markup, '<output id="result">not run</output>', '<script>', script,
      'const equal = (actual, expected, label) => {',
      '  if (actual !== expected) throw new Error(label + ": expected " + expected + ", got " + actual);',
      '};',
      'const visible = (selector) => {',
      '  const element = document.querySelector(selector);',
      '  return !!element && getComputedStyle(element).display !== "none";',
      '};',
      exercise + '(equal, visible).then(',
      '  () => { document.querySelector("#result").textContent = "passed"; },',
      '  (error) => { document.querySelector("#result").textContent = error.message; }',
      ');',
      '</script>',
    ].join('\n'));
    const output = execFileSync(browser, [
      '--headless', '--disable-background-networking', '--disable-component-update',
      '--host-resolver-rules=MAP * ~NOTFOUND', '--no-first-run', '--no-default-browser-check',
      '--user-data-dir=' + path.join(directory, 'profile'), '--dump-dom', pathToFileURL(fixture).href,
    ], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 20000 });
    assert.equal(output.match(/<output id="result">([^<]*)<\/output>/)?.[1], 'passed');
  } finally {
    fs.rmSync(directory, { recursive: true, force: true });
  }
}

test('update overlay shows only the controls for its current state', async () => {
  if (process.env.SERAPI_TEST_CHROMIUM) {
    checkInChromium(process.env.SERAPI_TEST_CHROMIUM);
  } else {
    // Stable hidden-override token (GUARD_STANDARD §4.1.6): the dialog's author
    // flex/grid display must not defeat the hidden attribute. The Chromium
    // branch above exercises the real visible() result; without a browser this
    // minimal override is the only cheap guard that hidden controls stay hidden.
    assert.match(css, /#updateOverlay\s+\[hidden\]\s*\{\s*display:\s*none;\s*\}/,
      'the dialog must override the author flex/grid styles on hidden elements');
    const elements = new Map();
    const querySelector = (selector) => elements.get(selector) || null;
    for (const [, attributes] of markup.matchAll(/<[a-z][\w-]*\b([^>]*)>/g)) {
      const element = { hidden: /\shidden\b/.test(attributes), textContent: '', style: {}, querySelector };
      const id = attributes.match(/\bid="([^"]+)"/)?.[1];
      if (id) elements.set('#' + id, element);
      for (const name of (attributes.match(/\bclass="([^"]+)"/)?.[1] || '').split(/\s+/).filter(Boolean)) {
        elements.set('.' + name, element);
      }
    }
    await vm.runInNewContext(script + '\n' + exercise + '(equal, visible)', {
      document: { querySelector },
      window: {},
      equal: assert.equal,
      visible: (selector) => !!querySelector(selector) && !querySelector(selector).hidden,
    });
  }
  console.log('UPDATE_OVERLAY_TEST: PASS');
});
