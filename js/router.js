/**
 * GARGHIROVERSE 2.0 — NFC & URL Query Router
 * Legge i parametri URL dai tag NFC dei sottobicchieri o dal quadro A4:
 *   ?mode=infame | garghir | emergency | lab | archive
 *   ?deck=corna | amici | 18plus | privato
 *   ?room=GARG
 *   ?studio=1
 */
window.GarghirRouter = (function () {
  function parseQuery(searchString) {
    const raw = typeof searchString === "string" ? searchString : window.location.search;
    const params = new URLSearchParams(raw);
    return {
      raw: raw || "(nessun parametro)",
      mode: params.get("mode") ? params.get("mode").toLowerCase() : null,
      deck: params.get("deck") ? params.get("deck").toLowerCase() : null,
      room: params.get("room") ? params.get("room").toUpperCase() : null,
      studio: params.get("studio") === "1"
    };
  }

  function applyQueryToUrl(queryString) {
    const clean = queryString || "";
    const nextUrl = window.location.pathname + clean;
    try {
      window.history.replaceState({}, "", nextUrl);
    } catch (_) {
      // Alcuni ambienti locali bloccano history.replaceState; ignoriamo senza crash
    }
  }

  return { parseQuery, applyQueryToUrl };
})();
