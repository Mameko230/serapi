/* Fail the build if any local Chromium profile or user-data file leaked into
 * the packaged app. Run after electron-builder. */
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const unpacked = path.join(root, 'dist', 'win-unpacked');
const forbidden = ['SerapiSession', 'profile-test', '.profile', 'SerapiData', 'User Data', 'Default'];
const errors = [];

for (const name of forbidden) {
  if (fs.existsSync(path.join(unpacked, name))) errors.push(name);
}
for (const name of ['Cookies', 'Local State', 'Preferences', 'Login Data']) {
  if (fs.existsSync(path.join(unpacked, name))) errors.push(name);
}
if (!fs.existsSync(path.join(unpacked, 'Serapi.exe'))) {
  errors.push('missing Serapi.exe');
}
if (!fs.existsSync(path.join(unpacked, 'resources', 'bridge', 'bundle.js'))) {
  errors.push('missing prebuilt bridge bundle');
}
if (errors.length) {
  console.error('UNSAFE PACKAGE: local user data found:', errors.join(', '));
  process.exit(1);
}
console.log('PACKAGE_CLEAN: no local Chromium profile/user data in win-unpacked');
