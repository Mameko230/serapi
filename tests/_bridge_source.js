/* Load a bridge source file; ESM modules are transformed the same way the
   build does so contract tests exercise the shipped classic code. */
const fs = require('fs');
const path = require('path');
const { transformEsmModule } = require(path.join(__dirname, '..', 'electron', 'bridge-esm'));
const graph = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'bridge', 'module-graph.json'), 'utf8'));
const ESM = new Set(Array.isArray(graph.esm) ? graph.esm : []);

function readBridgeSource(name) {
  const source = fs.readFileSync(path.join(__dirname, '..', 'bridge', name), 'utf8');
  return ESM.has(name) ? transformEsmModule(source, name) : source;
}

function installBridgeShim(context) {
  const win = context.window || context;
  win.__serapiBridge = {
    require(id) {
      const globalName = (graph.exports || {})[id];
      if (!globalName || !win[globalName]) throw new Error('bridge shim missing module: ' + id);
      return win[globalName];
    },
  };
  return win.__serapiBridge;
}

module.exports = { readBridgeSource, installBridgeShim };
