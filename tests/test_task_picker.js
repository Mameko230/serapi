// Task picker: grouping render, status labels and project memory.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const context = { window: {}, console, Date, JSON, Array, String, Object, Number, Math, setTimeout, clearTimeout, Map, Set };
context.window = context;
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'task-picker.js'), 'utf8'), context);

const list = { innerHTML: '', querySelectorAll: () => [] };
const status = { textContent: '', classList: { add() {}, remove() {} } };
const document = {
  querySelector(sel) { if (sel === '#taskPickerList') return list; if (sel === '#taskPickerStatus') return status; return null; },
};
const taskPicker = { tasks: [{ documentName: 'Doc A', projectName: 'Project', projectGuid: 'g1', documentGuid: 'd1', sourceLangCode: 'zh', targetLangCode: 'en', workflowStatus: 'trInProgress', wordsAll: 100 }], loading: false, expanded: new Set(), seq: 0 };
const taskPickerCache = { tasks: [], at: 0 };
const storage = { data: {}, getItem(k) { return this.data[k] || null; }, setItem(k, v) { this.data[k] = String(v); } };
const api = context.window.SerapiTaskPicker.create({
  document, window: context.window, esc: (s) => String(s), taskPicker, taskPickerCache,
  openTaskDocument: () => {}, storage,
});
api.render();
assert.ok(list.innerHTML.includes('Doc A'));
assert.ok(list.innerHTML.includes('Project'));
assert.strictEqual(api.statusLabel('trInProgress'), '编辑中');
api.rememberProject('g1');
assert.ok(storage.getItem('serapi:lastTaskProject'));
console.log('TASK_PICKER_TEST: PASS');
