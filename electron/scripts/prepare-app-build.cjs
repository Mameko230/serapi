/* Remove local Chromium profiles from electronDist before packaging.
 *
 * `electronDist` points at node_modules/electron/dist for reproducible builds,
 * and a dev run may leave its profile there. Packaging that directory would
 * ship the developer's cookies, memoQ URL and session. Never allow that. */
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const { execFileSync } = require('node:child_process');
// Generate the bridge bundle before packaging so runtime never splices sources.
execFileSync(process.execPath, [path.join(__dirname, 'build-bridge-bundle.cjs')], { stdio: 'inherit' });

const electronDist = path.join(root, 'node_modules', 'electron', 'dist');
const output = path.join(root, 'dist');
const tomoshiSource = path.join(root, '..', 'installer-assets', 'tomoshi');
const tomoshiStaged = path.join(root, 'build', 'installer-dictionaries', 'tomoshi');
for (const required of ['tomoshi.ifo', 'tomoshi.idx', 'tomoshi.dict.dz', 'LICENSE.md', 'NOTICE.md']) {
  if (!fs.existsSync(path.join(tomoshiSource, required))) {
    throw new Error(`optional dictionary payload missing: installer-assets/tomoshi/${required}`);
  }
}
fs.rmSync(tomoshiStaged, { recursive: true, force: true });
fs.mkdirSync(path.dirname(tomoshiStaged), { recursive: true });
fs.cpSync(tomoshiSource, tomoshiStaged, { recursive: true });
console.log('staged optional Tomoshi dictionary for NSIS');
const knownProfiles = ['SerapiSession', 'profile-test', '.profile', 'SerapiData', 'User Data', 'Default'];

function removeProfile(base, name) {
  const target = path.join(base, name);
  if (!fs.existsSync(target)) return;
  fs.rmSync(target, { recursive: true, force: true });
  console.log(`removed local profile: ${path.relative(root, target)}`);
}

if (fs.existsSync(electronDist)) {
  for (const name of knownProfiles) removeProfile(electronDist, name);
  // Refuse to package a distribution that still looks like a Chromium profile.
  for (const name of knownProfiles) {
    if (fs.existsSync(path.join(electronDist, name))) {
      throw new Error(`user profile still present in electronDist: ${name}`);
    }
  }
  for (const name of ['Cookies', 'Local State', 'Preferences', 'Login Data']) {
    if (fs.existsSync(path.join(electronDist, name))) {
      throw new Error(`unexpected user-data file in electronDist: ${name}`);
    }
  }
} else {
  console.warn('electronDist not found; packaging will use electron-builder default');
}

// electron-builder can reuse stale output directories; remove only the app
// output (never the artifacts themselves, which are rebuilt below).
const unpacked = path.join(output, 'win-unpacked');
if (fs.existsSync(unpacked)) {
  fs.rmSync(unpacked, { recursive: true, force: true });
  console.log('removed stale dist/win-unpacked');
}
