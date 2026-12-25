// Source-only smoke over CDP. Requires the dev app running with
// SERAPI_REMOTE_DEBUG=<port>. Does not write memoQ data; opens/closes overlays.
const http = require('node:http');
const port = Number(process.env.SERAPI_REMOTE_DEBUG || 9224);

function getJson(path) {
  return new Promise((resolve, reject) => {
    http.get({ host: '127.0.0.1', port, path }, (res) => {
      let data = '';
      res.on('data', (chunk) => { data += chunk; });
      res.on('end', () => { try { resolve(JSON.parse(data)); } catch (err) { reject(err); } });
    }).on('error', reject);
  });
}

function evaluate(wsUrl, expression) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(wsUrl);
    const timer = setTimeout(() => { try { ws.close(); } catch (_) {} reject(new Error('timeout')); }, 30000);
    ws.onopen = () => ws.send(JSON.stringify({
      id: 1, method: 'Runtime.evaluate',
      params: { expression, returnByValue: true, awaitPromise: true, userGesture: true },
    }));
    ws.onmessage = (event) => {
      const message = JSON.parse(event.data);
      if (message.id !== 1) return;
      clearTimeout(timer);
      ws.close();
      resolve(message.result && message.result.result ? message.result.result.value : null);
    };
    ws.onerror = (err) => { clearTimeout(timer); reject(err); };
  });
}

(async () => {
  const targets = await getJson('/json');
  const workspace = targets.find((t) => t.type === 'page' && t.url.indexOf('/workspace/') >= 0);
  const engine = targets.find((t) => t.type === 'page' && /^https?:/.test(t.url));
  const tabstrip = targets.find((t) => t.type === 'page' && t.url.indexOf('/tabstrip/') >= 0);
  if (!workspace) throw new Error('workspace target not found');

  const wsResult = JSON.parse(await evaluate(workspace.webSocketDebuggerUrl, `(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const out = {};
    try {
      await wait(1200);
      out.segments = segments.length;
      out.headerLanguage = (document.querySelector('.crumb .lang') || {}).textContent || '';
      openTagRules(); await wait(120);
      out.tagBuilder = !document.querySelector('#tagProfileOverlay').hidden;
      out.tagRules = document.querySelectorAll('#tagProfileList .tag-profile-row').length;
      closeTagProfile();
      openSettings(); await wait(120);
      out.settings = !!document.querySelector('#engineAutoClose');
      out.update = (document.querySelector('#updateState') || {}).textContent || '';
      document.querySelector('#settingsClose')?.click();
      await openTermEditor(); await wait(900);
      out.termBases = document.querySelectorAll('#termBase option').length;
      out.termStatus = (document.querySelector('#termStatus') || {}).textContent || '';
      closeTermEditor();
      toggleFilterBar(true); await wait(80);
      out.filterBar = !document.querySelector('#filterBar').hidden;
      out.nativeFilter = typeof window.serapiHost.invokeEngineApi === 'function';
      toggleFilterBar(false);
      const h = buildAutoreplaceHit({ src: '2026年3月5日の件' }, [
        { type: 'TM', rate: 90, src: '2026年3月4日の件', tgt: '2026年3月4日的事情' },
      ]);
      out.ar = !!(h && h.type === 'AR' && h.tgt.indexOf('3月5日') >= 0);
      out.assetHistory = typeof rememberAssetQuery === 'function';
      out.speakers = segments.map((s) => contextSpeaker(s)).filter(Boolean).length;
    } catch (err) { out.error = String(err && err.message || err); }
    return JSON.stringify(out);
  })()`));

  const engineResult = engine
    ? JSON.parse(await evaluate(engine.webSocketDebuggerUrl, `(async () => JSON.stringify({
        ready: !!(window.__md && window.__md.ready),
        api: !!(window.__md && window.__md.api),
        meta: await (async function () { try { const m = await window.__md.api.pageMeta(); return { ok: m.ok, langs: m.languages }; } catch (e) { return { err: String(e.message || e) }; } })(),
      }))()`))
    : {};
  const tabs = tabstrip
    ? JSON.parse(await evaluate(tabstrip.webSocketDebuggerUrl, `(async () => { try { return JSON.stringify(await window.tabbar.list()); } catch (e) { return JSON.stringify({ error: String(e.message || e) }); } })()`))
    : {};

  const checks = {
    segments: wsResult.segments > 0,
    headerLanguage: !!wsResult.headerLanguage,
    tagBuilder: !!wsResult.tagBuilder,
    settings: !!wsResult.settings,
    termBases: wsResult.termBases > 0,
    filterBar: !!wsResult.filterBar,
    ar: !!wsResult.ar,
    assetHistory: !!wsResult.assetHistory,
    engineReady: !!engineResult.ready,
    engineMeta: !!(engineResult.meta && engineResult.meta.ok),
    tabStrip: Array.isArray(tabs.tabs) && tabs.tabs.length > 0,
  };
  const failed = Object.keys(checks).filter((key) => !checks[key]);
  console.log(JSON.stringify({ checks, wsResult, engineResult, tabs }, null, 2));
  if (failed.length) {
    console.error('SOURCE_SMOKE: FAIL', failed.join(','));
    process.exitCode = 1;
  } else {
    console.log('SOURCE_SMOKE: PASS');
  }
})().catch((err) => {
  console.error('SOURCE_SMOKE: ERROR', String(err && err.message || err));
  process.exitCode = 1;
});
