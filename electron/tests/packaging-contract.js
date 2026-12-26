// Static guard for the Electron packaging contract.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { getPackagedSidecarPath } = require('../platform-paths');

const root = path.join(__dirname, '..');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const main = fs.readFileSync(path.join(root, 'main.js'), 'utf8');
const sidecarBuild = fs.readFileSync(path.join(root, 'scripts', 'build-sidecar.cjs'), 'utf8');
const build = pkg.build || {};

assert.equal(pkg.main, 'main.js');
assert.equal(build.appId, 'com.serapi.app');
assert.equal(build.asar, true, 'asar must stay enabled');
assert.ok(pkg.scripts['build:sidecar'], 'sidecar build script is wired');
for (const name of ['dist', 'dist:dir', 'dist:installer', 'dist:zip']) {
  assert.match(pkg.scripts[name] || '', /build:sidecar/, `${name} rebuilds the sidecar so packaged dictionary logic is current`);
  assert.match(pkg.scripts[name] || '', /prepare-app-build\.cjs/,
    `${name} regenerates the bridge, stages optional dictionaries and cleans local Chromium profiles first`);
  assert.match(pkg.scripts[name] || '', /verify-clean-package\.cjs/, `${name} verifies no user data leaked`);
  const steps = (pkg.scripts[name] || '').split(/\s*&&\s*/);
  const prepareStep = steps.findIndex((step) => step.includes('prepare-app-build.cjs'));
  const packStep = steps.findIndex((step) => step.startsWith('electron-builder'));
  assert.ok(prepareStep >= 0 && packStep > prepareStep,
    `${name} prepares the build (and its bridge bundle) before electron-builder runs`);
}
const prepareBuild = fs.readFileSync(path.join(root, 'scripts', 'prepare-app-build.cjs'), 'utf8');
const verifyClean = fs.readFileSync(path.join(root, 'scripts', 'verify-clean-package.cjs'), 'utf8');
assert.match(prepareBuild, /build-bridge-bundle\.cjs/,
  'build prep regenerates ../bridge/bundle.js from the bridge sources before packaging');
assert.match(prepareBuild, /SerapiSession/, 'build prep knows the dev profile name');
assert.match(verifyClean, /PACKAGE_CLEAN/, 'package verifier emits a clear pass marker');
assert.ok(!build.files.includes('SerapiSession'), 'user profile is not a packaged file');
assert.ok(pkg.scripts['dist:dir'], 'Windows unpacked build script is wired');
assert.ok(pkg.scripts['dist:zip'], 'Windows zip distributable script is wired');
for (const name of ['dist:mac:dir', 'dist:mac']) {
  const steps = (pkg.scripts[name] || '').split(/\s*&&\s*/);
  const bundleStep = steps.indexOf('npm run build:bridge');
  const packStep = steps.findIndex((step) => step.startsWith('electron-builder --mac '));
  assert.ok(bundleStep >= 0 && packStep > bundleStep, `${name} generates bridge/bundle.js before packaging`);
}
const launcher = path.join(root, '..', 'start-serapi.command');
assert.ok(fs.existsSync(launcher), 'macOS launcher exists');
assert.match(fs.readFileSync(launcher, 'utf8'), /^#!/, 'macOS launcher declares a shebang');
// Windows reports mode 0o100666 for every file (git core.filemode=false there),
// so the exec bit can only be asserted on POSIX. Guarded rather than dropped:
// without it the launcher cannot be double-clicked on macOS.
if (process.platform !== 'win32') {
  assert.ok(fs.statSync(launcher).mode & 0o111, 'macOS launcher is executable');
}

const files = build.files || [];
for (const required of ['main.js', 'platform-paths.js', 'preload.js', 'engine-preload.js', 'i18n.js', 'error-codes.js', 'workspace/**', 'engine/**', 'assets/**']) {
  assert.ok(files.includes(required), `packaged files must include ${required}`);
}
// Every local module main.js requires must be in the allowlist. A required
// module missing from `files` only fails in the packaged app (the dev tree has
// it), and it fails at startup: this is the "missing preview_context.js" class
// of bug, so assert it mechanically instead of trusting the list by eye.
const localRequires = [...main.matchAll(/require\('\.\/([^']+)'\)/g)].map((match) => match[1]);
assert.ok(localRequires.length >= 5, 'main requires its sibling modules');
for (const dep of localRequires) {
  const file = dep.endsWith('.js') || dep.endsWith('.json') ? dep : `${dep}.js`;
  assert.ok(files.includes(file), `packaged files must include required module ${file}`);
}
const i18nFiles = files.find((item) => item && typeof item === 'object' && item.to === 'i18n');
assert.ok(i18nFiles, 'root i18n catalog is packed into asar');
assert.match(String(i18nFiles.from), /i18n$/);
const resources = build.extraResources || [];
assert.ok(resources.some((resource) => resource.to === 'bridge'), 'packaged bridge assets are copied');
assert.deepEqual(resources.find((resource) => resource.to === 'bridge').filter, ['bundle.js'], 'packaged bridge ships only the prebuilt bundle');
assert.match(verifyClean, /prebuilt bridge bundle/, 'package verifier checks the prebuilt bridge bundle');
assert.ok(!resources.some((resource) => resource.to === 'app'), 'PyQt6 app tree is not packaged');
assert.ok(resources.some((resource) => resource.to === 'sidecar'), 'sidecar folder is packaged');
assert.ok(!resources.some((resource) => resource.to === 'sidecar/dictionaries'),
  'Setup must not bundle StarDict dictionaries');
assert.ok(!resources.some((resource) => resource.to === 'dictionaries'),
  'no bundled dictionary resource is packaged; Tomoshi stays installer-optional');
assert.ok(!fs.existsSync(path.join(root, '..', 'dictionaries')),
  'bundled common dictionary payload is removed from the repo');
assert.equal(build.nsis.include, 'installer/installer.nsh', 'NSIS custom page include is wired');
const installerInclude = fs.readFileSync(path.join(root, 'installer', 'installer.nsh'), 'utf8');
for (const token of ['Uninstall Serapi.exe', 'tomoshi.dict.dz', 'customPageAfterChangeDir', 'customInstall', 'TomoshiChoice']) {
  assert.ok(installerInclude.includes(token), 'NSIS optional dictionary include missing ' + token);
}
assert.ok(installerInclude.includes('"/tomoshi"'), 'silent updates can request the optional Tomoshi payload');
assert.ok(!installerInclude.includes('/update-choice') && !installerInclude.includes('auto-installs'),
  'installer never forces Tomoshi on legacy/manual updates; opt-in only');
assert.ok(installerInclude.includes('STR:可选词典') && installerInclude.includes('STR:Tomoshi 完整日中词典'),
  'the optional dictionary page sets its own MUI header instead of inheriting the directory page header');
for (const name of ['tomoshi.ifo', 'tomoshi.idx', 'tomoshi.dict.dz', 'LICENSE.md', 'NOTICE.md', 'README.md']) {
  assert.ok(fs.existsSync(path.join(root, '..', 'installer-assets', 'tomoshi', name)),
    'optional Tomoshi installer payload missing ' + name);
}
assert.match(prepareBuild, /installer-assets[\s\S]*tomoshi/, 'build prep stages the optional Tomoshi payload');
assert.ok(build.win.target.includes('nsis') && !build.win.target.includes('portable'),
  'Windows distribution is Setup-only (no portable target)');
assert.ok(!build.win.extraFiles || !build.win.extraFiles.length,
  'portable-only launcher files are removed');
assert.ok(build.mac.target.includes('dmg') && build.mac.target.includes('zip'),
  'macOS dmg and zip targets are configured');
assert.ok(fs.existsSync(path.join(root, build.mac.icon)), 'macOS app icon exists');
assert.match(build.mac.artifactName, /\$\{arch\}/, 'macOS artifact names distinguish CPU architecture');

assert.match(main, /app\.isPackaged/, 'main switches to packaged resources');
assert.match(main, /function tomoshiInstalled\s*\(/, 'main can tell whether Tomoshi is already installed');
assert.match(main, /payload\.tomoshi/, 'main accepts the optional Tomoshi flag from the update UI');
assert.match(main, /'\/S', '\/tomoshi'/, 'main forwards the opt-in Tomoshi flag to the silent installer');
assert.ok(!main.includes('/update-choice'), 'main no longer asks the installer to force Tomoshi on legacy updates');
assert.match(main, /checkboxLabel[^\n]*Tomoshi/, 'the native update dialog offers the optional Tomoshi dictionary');
assert.match(main, /process\.resourcesPath/, 'main resolves packaged resources');
assert.match(main, /getPackagedSidecarPath/, 'main resolves the sidecar for the current platform');
assert.equal(getPackagedSidecarPath('/resources', 'win32'), path.win32.join('/resources', 'sidecar', 'serapi-sidecar.exe'));
assert.equal(getPackagedSidecarPath('/resources', 'darwin'), '/resources/sidecar/serapi-sidecar');
assert.match(sidecarBuild, /path\.delimiter/, 'PyInstaller data paths use the host platform separator');
assert.match(sidecarBuild, /--onedir/, 'sidecar is built as an onedir resource bundle');
assert.match(sidecarBuild, /serapi_shared\.assets/, 'sidecar build imports the PyQt-free shared package');
assert.ok(!sidecarBuild.includes("path.join(repo, 'app')"), 'sidecar build no longer copies the PyQt6 app tree');

console.log('PACKAGING_CONTRACT: PASS');
