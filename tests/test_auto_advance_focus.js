// Confirm/auto-advance transition guards: one list paint, stale rAF ignored,
// focus recovered after detail/status repaint.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const app = fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'app.js'), 'utf8');
const editorRender = fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'editor-render.js'), 'utf8');
const sel = fs.readFileSync(path.join(__dirname, '..', 'electron', 'workspace', 'segment-select.js'), 'utf8');
assert.ok(editorRender.includes('renderSeq !== state.editorRenderSeq'), 'stale render rAFs must not move the caret');
assert.ok(sel.includes('if (getFilterIsActive() || source === "auto-advance") renderSegmentList();'),
  'auto-advance paints the new active row without the 60ms stale highlight');
assert.ok(sel.includes('if (source !== "auto-advance") { setTimeout(() => ensureSegmentVisible(no), 120); setTimeout(() => ensureSegmentVisible(no), 320); }'),
  'auto-advance does not schedule duplicate visibility corrections');
assert.ok(sel.includes('document.addEventListener("focusout", recover)'),
  'auto-advance recovers focus lost to a late detail/status repaint');
assert.ok(editorRender.includes('activeInside && !seg._detailLoading'),
  'late detail render must not move an already-focused caret back to line start');
console.log('AUTO_ADVANCE_FOCUS_TEST: PASS');
