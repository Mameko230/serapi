/* Tiny classic-script module registry for the injected bridge bundle.
   It is intentionally not a bundler: it only enforces define/require order
   and makes the module graph executable before the ESM build exists. */
(function () {
  if (window.__serapiBridge) return;

  const definitions = Object.create(null);
  const cache = Object.create(null);
  const stack = [];
  const failures = [];

  function define(id, deps, factory) {
    if (!id || typeof id !== "string") throw new Error("bridge registry: module id required");
    if (definitions[id]) throw new Error("bridge registry: duplicate module " + id);
    if (!Array.isArray(deps)) throw new Error("bridge registry: deps must be an array: " + id);
    if (typeof factory !== "function") throw new Error("bridge registry: factory must be a function: " + id);
    definitions[id] = { deps, factory };
  }

  function requireModule(id) {
    if (Object.prototype.hasOwnProperty.call(cache, id)) return cache[id];
    const definition = definitions[id];
    if (!definition) throw new Error("bridge registry: missing module " + id);
    if (stack.includes(id)) throw new Error("bridge registry: cycle " + stack.concat(id).join(" -> "));
    stack.push(id);
    try {
      const args = definition.deps.map(requireModule);
      cache[id] = definition.factory.apply(null, args);
      return cache[id];
    } finally {
      stack.pop();
    }
  }

  function start(id) {
    try {
      return requireModule(id);
    } catch (err) {
      try { console.error("[serapi:bridge] " + (err && err.message ? err.message : err)); } catch (_) {}
      return null;
    }
  }

  function fail(id, error) {
    failures.push({ id: String(id || "unknown"), code: "module-init-failed" });
    try { console.error("[serapi:bridge] module failed: " + String(id || "unknown")); } catch (_) {}
  }

  function status() {
    return {
      defined: Object.keys(definitions).length,
      loaded: Object.keys(cache).length,
      failed: failures.slice(),
    };
  }

  window.__serapiBridge = {
    define,
    require: requireModule,
    start,
    fail,
    status,
    has: (id) => !!definitions[id],
  };
})();
