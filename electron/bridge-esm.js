/* Build-time ESM source transform for the injected classic bridge bundle.
   Modules listed in module-graph.json#esm are authored with export syntax but
   the page still receives one classic script; this helper only strips the
   module keywords and rejects imports until the entry itself is bundled. */
function transformEsmModule(source, id) {
  if (/^\s*import\s/m.test(source)) {
    throw new Error('bridge esm: imports are not supported yet: ' + id);
  }
  if (/^\s*export\s+default\b/m.test(source)) {
    throw new Error('bridge esm: default export is not supported yet: ' + id);
  }
  const out = source.replace(/^\s*export\s+(?=(?:async\s+)?function\b|class\b|const\b|let\b|var\b)/gm, '');
  if (/^\s*(?:import|export)\s/m.test(out)) {
    throw new Error('bridge esm: unsupported module syntax: ' + id);
  }
  return out;
}

function jsLiteral(value) {
  return JSON.stringify(value)
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

module.exports = { transformEsmModule, jsLiteral };
