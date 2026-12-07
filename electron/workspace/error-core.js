/* Normalize the many err/error/message/code shapes used by memoQ, sidecar
   and bridge results before they reach UI text or decisions. */
(function () {
  if (window.SerapiErrorCore) return;

  function normalize(input, fallbackCode) {
    if (input === undefined || input === null) {
      return { code: fallbackCode || "unknown", message: "", detail: "", retryable: false };
    }
    if (typeof input === "string") {
      return { code: fallbackCode || "unknown", message: input, detail: "", retryable: false };
    }
    const code = String(input.code || input.errorCode || input.error || fallbackCode || "unknown");
    const message = String(input.message || input.err || input.reason || input.detail
      || input.error_description || input.raw || input.code || "").trim();
    const retryable = input.retryable === true
      || /timeout|offline|network|busy|rate|temporar|http\s*5\d\d/i.test(code + " " + message);
    return { code, message, detail: String(input.detail || input.raw || ""), retryable };
  }

  function text(input, fallbackCode) {
    const result = normalize(input, fallbackCode);
    return result.message || result.code;
  }

  window.SerapiErrorCore = { normalize, text };
})();
