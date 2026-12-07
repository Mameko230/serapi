// Build the document-level script bundle that Serapi injects via
// QWebEngineScript, but for Electron's main world.
const fs = require('node:fs');
const path = require('node:path');
const manifest = require('./bridge-scripts.json');
const { transformEsmModule, jsLiteral } = require('./bridge-esm');

function readRequired(file) {
  try { return fs.readFileSync(file, 'utf8'); } catch (err) {
    throw new Error(`bridge injection: missing ${file}: ${err.message}`);
  }
}

function buildBundle(appDir, i18nPayload) {
  const shim = readRequired(path.join(__dirname, 'qwebchannel-shim.js'));
  const registry = readRequired(path.join(appDir, 'registry.js'));
  const pageRules = readRequired(path.join(appDir, 'page_rules.json'));
  const graph = JSON.parse(readRequired(path.join(appDir, 'module-graph.json')));
  const requires = graph.requires || {};
  const exportsMap = graph.exports || {};
  const esmModules = new Set(Array.isArray(graph.esm) ? graph.esm : []);
  const parts = [
    '/* serapi electron bridge bundle */',
    shim,
    `window.__MD_PAGE_RULES = ${pageRules};`,
    registry,
  ];
  if (i18nPayload) {
    parts.push(`window.__SERAPI_I18N = ${jsLiteral(i18nPayload)};`);
  }
  manifest.scripts.forEach((name) => {
    const raw = readRequired(path.join(appDir, name));
    const source = esmModules.has(name) ? transformEsmModule(raw, name) : raw;
    const deps = Array.isArray(requires[name]) ? requires[name] : [];
    parts.push(`/* ---- ${name} ---- */`);
    parts.push(`window.__serapiBridge.define(${JSON.stringify(name)}, ${JSON.stringify(deps)}, function () {`);
    parts.push('try {');
    parts.push(source);
    parts.push(`} catch (e) { try { console.error('[serapi:inject] ${name} ' + (e && e.message)); } catch (_) {} }`);
    if (exportsMap[name]) {
      const globalName = JSON.stringify(exportsMap[name]);
      parts.push(`const __serapiModuleApi = window[${globalName}];`);
      parts.push(`try { delete window[${globalName}]; } catch (_) {}`);
      parts.push('return __serapiModuleApi;');
    }
    parts.push('});');
  });
  parts.push("window.__serapiBridge.start('bridge.js');");
  parts.push('window.__serapiBridgeInjected = true;');
  return parts.join('\n');
}

module.exports = { buildBundle, jsLiteral };
