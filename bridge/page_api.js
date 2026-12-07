/* 页面诊断 API：readSource / debugState / selectorSnapshot / editorState。 */
(function () {
  if (window.__mdPageApi) return;
  var newEditorStateApi = (window.__serapiBridge && window.__serapiBridge.require('editor_state.js')) || newEditorStateApi;
  function create(deps) {
    function readSource() {
      return { ok: false, err: '新版编辑器请使用 readSegment.srcTokens' };
    }

    // 诊断：返回编辑器内部状态（往返测试排障用）
    function debugState() {
      var kind = deps.detect();
      try {
        var v = deps.activeView() || deps.anyView();
        if (!v) return { kind: kind, hasEd: false };
        return { kind: kind, hasEd: true, str: v.state.doc.toString(), rowId: v.state.doc.attrs.rowId };
      } catch (e) { return { kind: kind, err: e.message }; }
    }

    function selectorSnapshot() {
      return JSON.parse(JSON.stringify(deps.pageRules));
    }

    function editorState() {
      var v = deps.activeView() || deps.anyView();
      var flags = deps.editFlags(v);
      var ref = { rowNo: null, rowId: flags.rowId };
      try {
        if (newEditorStateApi && newEditorStateApi.rowRef) ref = newEditorStateApi.rowRef(v);
      } catch (e) {}
      return { ok: !!v, rowNo: ref.rowNo, rowId: ref.rowId, flags: flags,
               writePolicy: { canWrite: !flags.tracking && !flags.readOnly && !flags.locked } };
    }

    return { readSource, debugState, selectorSnapshot, editorState };
  }
  window.__mdPageApi = { create: create };
})();
