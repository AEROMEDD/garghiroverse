/**
 * GARGHIROVERSE 2.0 — Dual Transport (Firebase Realtime Database + Local 2-Tab Sync)
 * Se Firebase è configurato in data/firebase_config.js -> usa Firebase Live su Internet.
 * Altrimenti -> usa localStorage + BroadcastChannel per testare live 2 schede sullo stesso PC!
 */
window.CloudTransport = (function () {
  let mode = "local"; // "firebase" | "local"
  let db = null;
  let channel = null;
  const LOCAL_PREFIX = "garghir_rtdb_";
  const localListeners = new Map();

  function init() {
    const cfg = window.GARGHIR_FIREBASE_CONFIG;
    if (cfg && cfg.enabled && cfg.databaseURL && !cfg.databaseURL.includes("INCOLLA_QUI") && window.firebase) {
      try {
        if (!window.firebase.apps || window.firebase.apps.length === 0) {
          window.firebase.initializeApp(cfg);
        }
        db = window.firebase.database();
        mode = "firebase";
        return mode;
      } catch (err) {
        console.warn("Firebase init fallback to local:", err);
      }
    }

    mode = "local";
    if (typeof BroadcastChannel !== "undefined") {
      channel = new BroadcastChannel("garghiroverse_v2_sync");
      channel.onmessage = (ev) => {
        if (ev.data && ev.data.path) {
          notifyLocal(ev.data.path);
        }
      };
    }
    window.addEventListener("storage", (ev) => {
      if (ev.key && ev.key.startsWith(LOCAL_PREFIX)) {
        const path = ev.key.slice(LOCAL_PREFIX.length);
        notifyLocal(path);
      }
    });
    return mode;
  }

  function readLocal(path) {
    try {
      const raw = window.localStorage.getItem(LOCAL_PREFIX + path);
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  }

  function writeLocal(path, value) {
    try {
      if (value === null || value === undefined) {
        window.localStorage.removeItem(LOCAL_PREFIX + path);
      } else {
        window.localStorage.setItem(LOCAL_PREFIX + path, JSON.stringify(value));
      }
    } catch (_) {}
    if (channel) {
      try {
        channel.postMessage({ path });
      } catch (_) {}
    }
    notifyLocal(path);
  }

  function notifyLocal(changedPath) {
    localListeners.forEach((callbacks, watchedPath) => {
      if (
        changedPath === watchedPath ||
        changedPath.startsWith(watchedPath + "/") ||
        watchedPath.startsWith(changedPath + "/")
      ) {
        const val = readLocal(watchedPath);
        callbacks.forEach((cb) => {
          try {
            cb(val);
          } catch (_) {}
        });
      }
    });
  }

  async function get(path) {
    if (mode === "firebase" && db) {
      const snap = await db.ref(path).once("value");
      return snap.val();
    }
    return readLocal(path);
  }

  async function set(path, data) {
    if (mode === "firebase" && db) {
      await db.ref(path).set(data);
      return;
    }
    writeLocal(path, data);
  }

  async function update(path, partial) {
    if (mode === "firebase" && db) {
      await db.ref(path).update(partial);
      return;
    }
    const existing = readLocal(path) || {};
    const merged = Object.assign({}, existing, partial);
    writeLocal(path, merged);
  }

  function subscribe(path, callback) {
    if (mode === "firebase" && db) {
      const ref = db.ref(path);
      const handler = (snap) => callback(snap.val());
      ref.on("value", handler);
      return () => ref.off("value", handler);
    }

    if (!localListeners.has(path)) {
      localListeners.set(path, new Set());
    }
    localListeners.get(path).add(callback);
    // Fire immediately with current value
    setTimeout(() => callback(readLocal(path)), 0);

    return () => {
      const setObj = localListeners.get(path);
      if (setObj) {
        setObj.delete(callback);
        if (setObj.size === 0) localListeners.delete(path);
      }
    };
  }

  function getMode() {
    return mode;
  }

  return { init, get, set, update, subscribe, getMode };
})();
