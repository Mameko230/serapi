/* Build the classic bridge bundle once at package time.
 * Runtime still falls back to the same builder during development, but the
 * packaged app injects this prebuilt artifact instead of re-splicing sources.
 * i18n is injected as a prefix by main.js so one artifact serves every locale. */
const fs = require('node:fs');
const path = require('node:path');
const { buildBundle } = require('../bridge-inject');

function buildBundleArtifact(appDir, outFile) {
  const source = buildBundle(appDir, null);
  fs.writeFileSync(outFile, source, 'utf8');
  return { source, outFile };
}

if (require.main === module) {
  const root = path.resolve(__dirname, '..');
  const appDir = path.join(root, '..', 'bridge');
  const outFile = process.argv[2] || path.join(appDir, 'bundle.js');
  const { source } = buildBundleArtifact(appDir, outFile);
  console.log(`[serapi] bridge bundle written: ${outFile} (${source.length} bytes)`);
}

module.exports = { buildBundleArtifact };
