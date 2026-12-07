/* Minimal observable state store. Slices are Proxy objects so existing
   state.current/state.selectedHit style code keeps working while writes become
   observable and testable. */
(function () {
  if (window.SerapiStoreCore) return;

  function createStore(initial) {
    const data = Object.assign({}, initial || {});
    const subscribers = new Set();

    function notify(event) {
      for (const listener of Array.from(subscribers)) {
        try { listener(event); } catch (_) {}
      }
    }

    function set(key, value) {
      const name = String(key);
      if (data[name] === value) return value;
      data[name] = value;
      notify({ type: "set", key: name, value });
      return value;
    }

    function get(key) {
      return data[String(key)];
    }

    function slice(key, defaults) {
      const name = String(key);
      if (!data[name] || typeof data[name] !== "object") data[name] = {};
      const target = data[name];
      for (const property of Object.keys(defaults || {})) {
        if (!(property in target)) target[property] = defaults[property];
      }
      return new Proxy(target, {
        get(object, property) {
          return object[property];
        },
        set(object, property, value) {
          if (object[property] === value) return true;
          const previous = object[property];
          object[property] = value;
          notify({ type: "slice", key: name, property: String(property), value, previous });
          return true;
        },
        deleteProperty(object, property) {
          if (!Object.prototype.hasOwnProperty.call(object, property)) return true;
          delete object[property];
          notify({ type: "delete", key: name, property: String(property) });
          return true;
        },
      });
    }

    function subscribe(listener) {
      if (typeof listener !== "function") return () => {};
      subscribers.add(listener);
      return () => subscribers.delete(listener);
    }

    function snapshot() {
      return JSON.parse(JSON.stringify(data));
    }

    return { get, set, slice, subscribe, snapshot };
  }

  window.SerapiStoreCore = { createStore };
})();
