/* Selection and request lifecycle for row-scoped asynchronous work. Pure. */
(function () {
  if (window.SerapiRowSwitchOrchestrator) return;

  function create() {
    let selectionSequence = 0;
    let requestSequence = 0;
    let current = null;

    function identityOf(seg) {
      if (!seg) return "";
      if (seg.key !== undefined && seg.key !== null && String(seg.key)) {
        return `key:${String(seg.key)}`;
      }
      return `row:${Number(seg.no)}`;
    }

    function begin(seg) {
      current = {
        id: ++selectionSequence,
        identity: identityOf(seg),
        request: null,
      };
      return current;
    }

    function capture(seg) {
      if (current && current.identity === identityOf(seg)) return current;
      return begin(seg);
    }

    function beginRequest(selection) {
      if (!isCurrent(selection)) return null;
      const request = {
        id: ++requestSequence,
        selectionId: selection.id,
      };
      selection.request = request;
      return request;
    }

    function isCurrent(selection, request) {
      if (!selection || selection !== current || selection.id !== selectionSequence) return false;
      if (request === undefined) return true;
      return !!request && selection.request === request
        && request.selectionId === selection.id;
    }

    function invalidate() {
      current = null;
      return ++selectionSequence;
    }

    return { begin, capture, beginRequest, isCurrent, invalidate };
  }

  window.SerapiRowSwitchOrchestrator = { create };
})();
