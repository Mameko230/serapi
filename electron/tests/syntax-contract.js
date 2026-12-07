// Every script that ships must parse, and no file may carry a merge-conflict
// marker. The workspace contract used to grep only; a committed marker in
// app.js therefore shipped while `npm test` stayed green (PR #6 review).
//
// Covered: the Electron host modules, the renderer bundles, the engine
// fixtures and the injected bridge scripts. HTML/CSS/JSON are marker-scanned
// because a marker there breaks the page just as hard.

const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { transformEsmModule } = require('../bridge-esm');

const root = path.join(__dirname, '..');
const repoRoot = path.join(root, '..');

const SKIP_DIRS = new Set(['node_modules', 'dist', '.git', 'vendor', 'build', '__pycache__']);

function listFiles(dir, extensions, recurse) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (recurse && !SKIP_DIRS.has(entry.name)) out.push(...listFiles(full, extensions, recurse));
      continue;
    }
    if (extensions.some((ext) => entry.name.endsWith(ext))) out.push(full);
  }
  return out;
}

const scripts = [
  ...listFiles(root, ['.js'], false),
  ...listFiles(path.join(root, 'workspace'), ['.js'], true),
  ...listFiles(path.join(root, 'tabstrip'), ['.js'], true),
  ...listFiles(path.join(root, 'engine'), ['.js'], true),
  ...listFiles(path.join(repoRoot, 'bridge'), ['.js'], true),
];
assert.ok(scripts.length >= 20, `expected the shipped scripts, found ${scripts.length}`);

// Parse in-process: `node --check` per file spawns a process each time and made
// the whole suite four times slower. vm.Script compiles without executing, which
// is exactly the "does this file parse" question.
for (const file of scripts) {
  let source = fs.readFileSync(file, 'utf8');
  // bridge ESM source is transformed to classic script at bundle time.
  if (file.startsWith(path.join(repoRoot, 'bridge')) && /^\s*export\s/m.test(source)) {
    source = transformEsmModule(source, path.basename(file));
  }
  try {
    new vm.Script(source, { filename: file });
  } catch (err) {
    assert.fail(`${path.relative(repoRoot, file)} does not parse: ${String(err && err.message || err).split('\n')[0]}`);
  }
}

// Markers are only meaningful at the start of a line; a `=======` inside prose
// is legitimate, so only the two labelled ends are checked.
const marker = /^(<<<<<<< |>>>>>>> )/m;
const textFiles = [
  ...listFiles(root, ['.js', '.html', '.css', '.json'], true),
  ...listFiles(path.join(repoRoot, 'bridge'), ['.js', '.json'], true),
];
for (const file of textFiles) {
  const text = fs.readFileSync(file, 'utf8');
  assert.doesNotMatch(text, marker, `${path.relative(repoRoot, file)} contains a merge-conflict marker`);
}

console.log('SYNTAX_CONTRACT: PASS');
