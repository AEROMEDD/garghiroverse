/**
 * GARGHIROVERSE 2.0 — Local Persistence & Smart No-Repeat Engine
 * Salva in localStorage:
 *  - prompt già giocati (zero ripetizioni finché il mazzo filtrato finisce!)
 *  - domande custom aggiunte al volo dalla lobby
 *  - nomi giocatori ricordati
 *  - mini storico locale (anteprima della bacheca Firebase M3)
 */
window.GarghirStorage = (function () {
  const PREFIX = "garghiroverse_v2_";
  const KEYS = {
    seenInfame: PREFIX + "seen_infame",
    seenGarghir: PREFIX + "seen_garghir",
    customInfame: PREFIX + "custom_infame",
    customGarghir: PREFIX + "custom_garghir",
    players: PREFIX + "players",
    stats: PREFIX + "local_stats"
  };

  function readJson(key, fallback) {
    try {
      const raw = window.localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (_) {
      return fallback;
    }
  }

  function writeJson(key, val) {
    try {
      window.localStorage.setItem(key, JSON.stringify(val));
      return true;
    } catch (_) {
      return false;
    }
  }

  function getSeenIds(mode) {
    const key = mode === "garghir" ? KEYS.seenGarghir : KEYS.seenInfame;
    const arr = readJson(key, []);
    return Array.isArray(arr) ? arr : [];
  }

  function markSeen(mode, promptId) {
    const key = mode === "garghir" ? KEYS.seenGarghir : KEYS.seenInfame;
    const seen = new Set(getSeenIds(mode));
    seen.add(promptId);
    writeJson(key, Array.from(seen));
  }

  function resetSeen(mode) {
    if (!mode || mode === "all") {
      writeJson(KEYS.seenInfame, []);
      writeJson(KEYS.seenGarghir, []);
    } else {
      const key = mode === "garghir" ? KEYS.seenGarghir : KEYS.seenInfame;
      writeJson(key, []);
    }
  }

  function getCustomPrompts(mode) {
    const key = mode === "garghir" ? KEYS.customGarghir : KEYS.customInfame;
    const arr = readJson(key, []);
    return Array.isArray(arr) ? arr : [];
  }

  function addCustomPrompt(mode, item) {
    const key = mode === "garghir" ? KEYS.customGarghir : KEYS.customInfame;
    const arr = getCustomPrompts(mode);
    arr.push(item);
    writeJson(key, arr);
    return arr;
  }

  function clearCustomPrompts() {
    writeJson(KEYS.customInfame, []);
    writeJson(KEYS.customGarghir, []);
  }

  function exportCustomJson() {
    return JSON.stringify(
      {
        infame: getCustomPrompts("infame"),
        garghir: getCustomPrompts("garghir")
      },
      null,
      2
    );
  }

  function getPlayers() {
    return readJson(KEYS.players, { p1: "Tu", p2: "L'Infame" });
  }

  function savePlayers(p1, p2) {
    writeJson(KEYS.players, {
      p1: (p1 || "Giocatore 1").trim().slice(0, 18),
      p2: (p2 || "Giocatore 2").trim().slice(0, 18)
    });
  }

  function getLocalStats() {
    return readJson(KEYS.stats, { matches: 0, lastWinner: null, history: [] });
  }

  function recordMatch(summary) {
    const stats = getLocalStats();
    stats.matches = (stats.matches || 0) + 1;
    stats.lastWinner = summary.winnerLabel;
    stats.history = Array.isArray(stats.history) ? stats.history : [];
    stats.history.unshift(summary);
    stats.history = stats.history.slice(0, 12);
    writeJson(KEYS.stats, stats);
    return stats;
  }

  function clearSeenIdsOnly(mode, idsToRemove) {
    const key = mode === "garghir" ? KEYS.seenGarghir : KEYS.seenInfame;
    const removeSet = new Set(idsToRemove);
    const filtered = getSeenIds(mode).filter((id) => !removeSet.has(id));
    writeJson(key, filtered);
  }

  return {
    getSeenIds,
    markSeen,
    resetSeen,
    clearSeenIdsOnly,
    getCustomPrompts,
    addCustomPrompt,
    clearCustomPrompts,
    exportCustomJson,
    getPlayers,
    savePlayers,
    getLocalStats,
    recordMatch
  };
})();
