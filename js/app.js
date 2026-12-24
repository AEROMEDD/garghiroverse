/**
 * GARGHIROVERSE 2.0 — Core Portal Controller (Milestone 4 · Pop Caos + Creator Studio)
 */
(function () {
  const THEME_STORAGE_KEY = "garghiroverse_v2_theme";
  const THEME_ORDER = ["pop", "bar", "pizzeria"];
  const THEME_LABELS = { pop: "🎪 POP", bar: "🪩 BAR", pizzeria: "🍕 BIZZA" };

  const FALLBACK_CONFIG = {
    slogan: "TE SE UN GARGHIR",
    subtitle: "Sfide bastarde 18+ tra amici: corna, tradimenti, figure di merda e zero pietà.",
    defaultTheme: "pop",
    defaultStudioPin: "1234",
    gameplay: { defaultRounds: 5, defenseSeconds: 15, turboSeconds: 10, modifierChance: 0.45 },
    nfcRoutes: [
      { label: "Quadro A4", query: "" },
      { label: "Coaster 1 · Infame", query: "?mode=infame" },
      { label: "Coaster 2 · Garghir", query: "?mode=garghir" },
      { label: "Coaster 3 · Corna", query: "?deck=corna" },
      { label: "Coaster 4 · 18+", query: "?deck=senza_filtri" },
      { label: "Stanza Live", query: "?mode=online" },
      { label: "Creator Studio", query: "?studio=1" }
    ]
  };

  const FALLBACK_QUOTES = [
    { milanese: "Te se mat nel DNA, ostia!", translation: "La follia ce l'hai scritta direttamente nel codice genetico.", character: "sciura", expression: "angry", comment: "Apri la cartella tramite VS Code Live Server per caricare tutti i file JSON." }
  ];

  const FALLBACK_EMERGENCIES = [
    { code: "CODICE ROSSO · GM-404", headline: "PICCO ANOMALO DE GARGHIRAGGINE", detail: "Livello di facce toste fuori scala.", prescription: "Smetti di inventare scuse e bevi un bicchier d'acqua.", character: "sciura", expression: "panicking" }
  ];

  const FALLBACK_EXPRESSIONS = {
    expressionCatalog: [
      { id: "neutral", label: "Neutro", defaultAnim: "entrance" },
      { id: "welcoming", label: "Accogliente", defaultAnim: "bounce" },
      { id: "thinking", label: "Pensieroso", defaultAnim: "tilt" },
      { id: "suspicious", label: "Sospettoso", defaultAnim: "tilt" },
      { id: "shocked", label: "Scioccato", defaultAnim: "zoom" },
      { id: "laughing", label: "Risata", defaultAnim: "bounce" },
      { id: "angry", label: "Arrabbiato", defaultAnim: "shake" },
      { id: "confident", label: "Sicuro", defaultAnim: "entrance" },
      { id: "panicking", label: "Panico", defaultAnim: "panic" },
      { id: "celebrating", label: "Esulta", defaultAnim: "bounce" },
      { id: "disappointed", label: "Deluso", defaultAnim: "tilt" },
      { id: "mischievous", label: "Malizioso", defaultAnim: "tilt" },
      { id: "exhausted", label: "Esaurito", defaultAnim: "tilt" },
      { id: "questioning", label: "Dubbioso", defaultAnim: "tilt" },
      { id: "facepalm", label: "Facepalm", defaultAnim: "shake" }
    ],
    characters: {
      musta: { id: "musta", name: "Musta", role: "Primario della Bizza", accent: "#00D26A", useImages: false, images: {} },
      sciura: { id: "sciura", name: "La Sciura", role: "Giudice Supremo", accent: "#FFD23F", useImages: false, images: {} }
    },
    sampleDialogues: {
      duel: [
        { character: "musta", expression: "mischievous", animation: "tilt", sfx: "pop", text: "Uè Sciura, pronti a smascherare questi due infami?" },
        { character: "sciura", expression: "angry", animation: "shake", sfx: "stamp", text: "TE SE MAT NEL DNA, baloss!" }
      ]
    }
  };

  const FALLBACK_DECKS = {
    spiceLevels: [{ level: 1, id: "soft", label: "Soft", emoji: "😇", desc: "Leggero" }, { level: 2, id: "infame", label: "Infami", emoji: "🌶️", desc: "Cattivo" }, { level: 3, id: "uncensored", label: "18+", emoji: "🔥", desc: "Zero filtri" }],
    decks: [{ id: "amici", label: "Amici Infami", emoji: "🗡️", color: "#00D26A", description: "Tradimenti e conti" }]
  };

  const state = {
    config: FALLBACK_CONFIG,
    baseQuotes: FALLBACK_QUOTES,
    quotes: FALLBACK_QUOTES,
    emergencies: FALLBACK_EMERGENCIES,
    expressions: FALLBACK_EXPRESSIONS,
    decksData: FALLBACK_DECKS,
    modifiers: [],
    punishments: [],
    baseInfame: [],
    baseGarghir: [],
    promptsInfame: [],
    promptsGarghir: [],
    quoteIndex: 0,
    currentTheme: "pop",
    labChar: "musta",
    labExpr: "neutral",
    labAnim: "entrance",
    labUseImages: false,
    secretTaps: 0,
    secretTapTimer: null
  };

  let sharedDeps = null;

  async function loadJson(path, fallback) {
    try {
      const res = await fetch(path, { cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return { data: await res.json(), ok: true };
    } catch (_) {
      return { data: fallback, ok: false };
    }
  }

  function applyTheme(themeId, persistLocal = false) {
    const valid = THEME_ORDER.includes(themeId) ? themeId : "pop";
    state.currentTheme = valid;
    document.body.setAttribute("data-theme", valid);
    const btn = document.getElementById("btn-theme");
    if (btn) btn.textContent = THEME_LABELS[valid] || "🎪 POP";
    if (persistLocal) {
      try { window.localStorage.setItem(THEME_STORAGE_KEY, valid); } catch (_) {}
    }
  }

  function renderHeroTexts(sloganStr, subStr) {
    const sloganEl = document.getElementById("hero-slogan");
    const sloganText = (sloganStr || state.config.slogan || "TE SE UN GARGHIR").trim();
    const parts = sloganText.split(" ");
    if (parts.length > 1) {
      const last = parts.pop();
      sloganEl.textContent = parts.join(" ") + " ";
      const accentSpan = document.createElement("span");
      accentSpan.textContent = last;
      sloganEl.appendChild(accentSpan);
    } else {
      sloganEl.textContent = sloganText;
    }
    document.getElementById("hero-sub").textContent = subStr || state.config.subtitle || "";
  }

  function renderHeroDuo() {
    window.CharacterStage.renderPortrait(document.getElementById("hero-musta-portrait"), "musta", "mischievous", "bounce");
    window.CharacterStage.renderPortrait(document.getElementById("hero-sciura-portrait"), "sciura", "angry", "tilt");
  }

  function showView(viewId) {
    document.querySelectorAll(".view").forEach((el) => el.classList.add("hidden"));
    const target = document.getElementById(`view-${viewId}`);
    if (target) target.classList.remove("hidden");

    if (viewId === "emergency") {
      document.body.classList.add("emergency-active");
    } else {
      document.body.classList.remove("emergency-active");
    }
    if (viewId === "home") {
      renderHeroDuo();
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function renderQuote() {
    if (!state.quotes || state.quotes.length === 0) return;
    const q = state.quotes[state.quoteIndex % state.quotes.length];
    document.getElementById("quote-milanese").textContent = `“${q.milanese}”`;
    document.getElementById("quote-trans").textContent = q.translation;
  }

  function renderNfcRoutes() {
    const container = document.getElementById("nfc-sim-grid");
    if (!container) return;
    container.innerHTML = "";
    (state.config.nfcRoutes || []).forEach((route) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "route-pill";
      btn.textContent = route.label;
      btn.title = route.description || route.query || "Home";
      btn.addEventListener("click", () => {
        window.GarghirAudio.play("pop");
        window.GarghirRouter.applyQueryToUrl(route.query);
        handleRoute(route.query);
      });
      container.appendChild(btn);
    });
  }

  function renderLab() {
    const exprGrid = document.getElementById("lab-expr-grid");
    const catalog = state.expressions.expressionCatalog || [];
    exprGrid.innerHTML = "";
    catalog.forEach((expr) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "expr-btn" + (state.labExpr === expr.id ? " is-selected" : "");
      btn.textContent = expr.label;
      btn.addEventListener("click", () => {
        state.labExpr = expr.id;
        document.getElementById("lab-anim-select").value = expr.defaultAnim || "entrance";
        state.labAnim = expr.defaultAnim || "entrance";
        window.GarghirAudio.play("pop");
        updateLabPreview();
        renderLab();
      });
      exprGrid.appendChild(btn);
    });
    updateLabPreview();
  }

  function updateLabPreview() {
    const portrait = document.getElementById("lab-portrait");
    const metaPill = document.getElementById("lab-meta-pill");
    const charData = window.CharacterStage.getCharacter(state.labChar);
    const exprMeta = window.CharacterStage.getExpressionMeta(state.labExpr);

    window.CharacterStage.setForceUseImages(state.labUseImages);
    window.CharacterStage.renderPortrait(portrait, state.labChar, state.labExpr, state.labAnim);
    const srcMap = { "cloud-custom": "CLOUD STUDIO", webp: "IMMAGINE LOCALE", "svg-fallback": "SVG FALLBACK", svg: "FUMETTO SVG" };
    metaPill.textContent = `${charData ? charData.name : state.labChar} · ${exprMeta.id} · ${srcMap[portrait.dataset.source] || "SVG"}`;
  }

  function triggerEmergency() {
    window.GameEngine.stopTimers();
    const list = state.emergencies;
    const item = list[Math.floor(Math.random() * list.length)];
    document.getElementById("emg-code").textContent = item.code;
    document.getElementById("emg-title").textContent = item.headline;
    document.getElementById("emg-detail").textContent = item.detail;
    document.getElementById("emg-rx").textContent = `Prescrizione: ${item.prescription}`;
    window.CharacterStage.renderPortrait(
      document.getElementById("emg-portrait"),
      item.character || "sciura",
      item.expression || "panicking",
      "panic"
    );
    showView("emergency");
    window.GarghirAudio.play("siren");
  }

  function handleRoute(searchStr) {
    window.GameEngine.stopTimers();
    const route = window.GarghirRouter.parseQuery(searchStr);
    const statusEl = document.getElementById("route-status");
    if (statusEl) statusEl.textContent = `Rotta attiva: ${route.raw}`;

    if (route.mode === "emergency") {
      triggerEmergency();
    } else if (route.mode === "lab") {
      showView("lab");
      renderLab();
    } else if (route.mode === "infame" || route.mode === "garghir") {
      window.GameEngine.openLobby({ mode: route.mode, onlyDeck: route.deck || null });
    } else if (route.deck) {
      const normalized = route.deck === "18plus" ? "senza_filtri" : route.deck;
      window.GameEngine.openLobby({ onlyDeck: normalized });
    } else if (route.mode === "escape") {
      window.EscapeGame.open("");
    } else if (route.mode === "bizza") {
      window.BizzaGame.open("");
    } else if (route.mode === "online") {
      window.MultiplayerEngine.openHub("");
    } else if (route.mode === "archive") {
      window.GarghirArchive.open();
    } else if (route.room) {
      window.MultiplayerEngine.openHub(route.room);
    } else if (route.studio) {
      window.CreatorStudio.open();
    } else {
      showView("home");
    }
  }

  function wireEvents() {
    // Brand home button + hidden 5-tap shortcut to Creator Studio
    document.getElementById("btn-home").addEventListener("click", () => {
      state.secretTaps += 1;
      clearTimeout(state.secretTapTimer);
      state.secretTapTimer = setTimeout(() => { state.secretTaps = 0; }, 1400);
      if (state.secretTaps >= 5) {
        state.secretTaps = 0;
        window.GarghirAudio.play("chime");
        window.CreatorStudio.open();
        return;
      }
      window.GameEngine.stopTimers();
      window.MultiplayerEngine.leaveRoom();
      if (window.EscapeGame) window.EscapeGame.leaveRace();
      if (window.BizzaGame) window.BizzaGame.leaveRoom();
      window.GarghirAudio.play("pop");
      window.GarghirRouter.applyQueryToUrl("");
      const statusEl = document.getElementById("route-status");
      if (statusEl) statusEl.textContent = "Rotta attiva: (nessun parametro)";
      showView("home");
    });

    document.getElementById("btn-theme").addEventListener("click", () => {
      const idx = THEME_ORDER.indexOf(state.currentTheme);
      const next = THEME_ORDER[(idx + 1) % THEME_ORDER.length];
      applyTheme(next, true);
      window.GarghirAudio.play("pop");
    });

    const muteBtn = document.getElementById("btn-mute");
    muteBtn.addEventListener("click", () => {
      const muted = window.GarghirAudio.toggleMute();
      muteBtn.textContent = muted ? "🔇" : "🔊";
      muteBtn.classList.toggle("is-muted", muted);
    });

    // Interactive Musta & La Sciura right on Hero!
    document.getElementById("btn-hero-musta").addEventListener("click", () => {
      const mustaLines = [
        { character: "musta", expression: "laughing", animation: "bounce", sfx: "pop", text: "Yalla ya habibi! Smetti di toccare mia faccia e apri una stanza live, wallahi oggi finisce male!" },
        { character: "musta", expression: "mischievous", animation: "tilt", sfx: "gasp", text: "Io già vedo tua faccia da innocente... mish mumkin, tu nascondi almeno tre corna in archivio!" }
      ];
      window.CharacterStage.showReactionQueue([mustaLines[Math.floor(Math.random() * mustaLines.length)]]);
    });

    document.getElementById("btn-hero-sciura").addEventListener("click", () => {
      const sciuraLines = [
        { character: "sciura", expression: "angry", animation: "shake", sfx: "stamp", text: "Uè baloss, còssa te tocchet?! Tira foeura el coragg e giuga a 18+! TE SE MAT NEL DNA!" },
        { character: "sciura", expression: "suspicious", animation: "zoom", sfx: "sting", text: "Ma dàmm a trà, guarda lì che faccia de pirla... chì stasira salta foeura tucc i altaritt!" }
      ];
      window.CharacterStage.showReactionQueue([sciuraLines[Math.floor(Math.random() * sciuraLines.length)]]);
    });

    document.getElementById("btn-hero-online").addEventListener("click", () => {
      window.GarghirAudio.play("pop");
      window.MultiplayerEngine.openHub("");
    });

    document.getElementById("btn-hero-play").addEventListener("click", () => {
      window.GarghirAudio.play("pop");
      window.GameEngine.openLobby({ mode: "infame" });
    });

    document.getElementById("btn-open-lab").addEventListener("click", () => {
      window.GarghirAudio.play("pop");
      showView("lab");
      renderLab();
    });

    document.getElementById("btn-play-duel").addEventListener("click", () => {
      const lines = (state.expressions.sampleDialogues && state.expressions.sampleDialogues.duel) || [];
      window.CharacterStage.showReactionQueue(lines);
    });

    document.getElementById("btn-quote-next").addEventListener("click", () => {
      state.quoteIndex = (state.quoteIndex + 1) % state.quotes.length;
      renderQuote();
      window.GarghirAudio.play("pop");
    });

    document.getElementById("btn-quote-react").addEventListener("click", () => {
      const q = state.quotes[state.quoteIndex % state.quotes.length];
      window.CharacterStage.showReactionQueue([
        {
          character: q.character,
          expression: q.expression,
          sfx: q.character === "sciura" ? "stamp" : "sting",
          text: `${q.milanese} — ${q.comment}`
        }
      ]);
    });

    document.querySelectorAll("[data-action]").forEach((el) => {
      el.addEventListener("click", () => {
        const action = el.getAttribute("data-action");
        if (action === "play-infame") {
          window.GarghirAudio.play("pop");
          window.GameEngine.openLobby({ mode: "infame" });
        } else if (action === "play-garghir") {
          window.GarghirAudio.play("pop");
          window.GameEngine.openLobby({ mode: "garghir" });
        } else if (action === "open-lab") {
          window.GarghirAudio.play("pop");
          showView("lab");
          renderLab();
        } else if (action === "open-online") {
          window.GarghirAudio.play("pop");
          window.MultiplayerEngine.openHub("");
        } else if (action === "open-archive") {
          window.GarghirAudio.play("pop");
          window.GarghirArchive.open();
        } else if (action === "open-emergency") {
          triggerEmergency();
        } else if (action === "open-escape") {
          window.GarghirAudio.play("pop");
          window.EscapeGame.open("");
        } else if (action === "open-bizza") {
          window.GarghirAudio.play("pop");
          window.BizzaGame.open("");
        } else if (action === "open-studio") {
          window.GarghirAudio.play("pop");
          window.CreatorStudio.open();
        }
      });
    });

    document.querySelectorAll("[data-sfx]").forEach((btn) => {
      btn.addEventListener("click", () => {
        window.GarghirAudio.play(btn.getAttribute("data-sfx"));
      });
    });

    document.getElementById("btn-lab-back").addEventListener("click", () => {
      window.GarghirAudio.play("pop");
      showView("home");
    });

    document.getElementById("lab-char-select").addEventListener("change", (e) => {
      state.labChar = e.target.value;
      window.GarghirAudio.play("pop");
      updateLabPreview();
    });

    document.getElementById("lab-anim-select").addEventListener("change", (e) => {
      state.labAnim = e.target.value;
      updateLabPreview();
    });

    document.getElementById("lab-source-toggle").addEventListener("click", (e) => {
      state.labUseImages = !state.labUseImages;
      e.currentTarget.textContent = state.labUseImages ? "Fonte: Immagini (fallback SVG)" : "Fonte: Fumetto SVG";
      e.currentTarget.classList.toggle("is-active", state.labUseImages);
      window.GarghirAudio.play("pop");
      updateLabPreview();
    });

    document.getElementById("btn-lab-card").addEventListener("click", () => {
      const charData = window.CharacterStage.getCharacter(state.labChar);
      const exprMeta = window.CharacterStage.getExpressionMeta(state.labExpr);
      window.CharacterStage.showReactionQueue([
        {
          character: state.labChar,
          expression: state.labExpr,
          animation: state.labAnim,
          sfx: state.labExpr === "angry" ? "stamp" : state.labExpr === "panicking" ? "siren" : "pop",
          text: `Test Expression Director: «${exprMeta.label}» (${state.labAnim}). ${charData ? charData.catchphrase : ""}`
        }
      ]);
    });

    document.querySelectorAll("[data-stamp]").forEach((btn) => {
      btn.addEventListener("click", () => {
        window.CharacterStage.fireStamp(btn.getAttribute("data-stamp"));
      });
    });

    document.getElementById("btn-emg-new").addEventListener("click", triggerEmergency);
    document.getElementById("btn-emg-exit").addEventListener("click", () => {
      window.GarghirAudio.play("chime");
      window.GarghirRouter.applyQueryToUrl("");
      showView("home");
    });
  }

  function applyCloudMeta(meta) {
    if (!meta) return;
    renderHeroTexts(meta.slogan || state.config.slogan, meta.subtitle || state.config.subtitle);
    let localTheme = null;
    try { localTheme = window.localStorage.getItem(THEME_STORAGE_KEY); } catch (_) {}
    applyTheme(localTheme || meta.theme || state.config.defaultTheme || "pop", false);
    renderHeroDuo();
  }

  function mergeCloudContent(cloud) {
    // Mutate arrays in place so GameEngine & MultiplayerEngine always see live cloud additions!
    state.promptsInfame.length = 0;
    state.promptsInfame.push(...(cloud.infame || []), ...state.baseInfame);

    state.promptsGarghir.length = 0;
    state.promptsGarghir.push(...(cloud.garghir || []), ...state.baseGarghir);

    state.quotes = (cloud.quotes || []).concat(state.baseQuotes);
    renderQuote();
  }

  async function init() {
    const [cfg, quotes, emergencies, expressions, decksData, modifiers, infame, garghir, punishments] = await Promise.all([
      loadJson("data/config.json", FALLBACK_CONFIG),
      loadJson("data/quotes.json", FALLBACK_QUOTES),
      loadJson("data/emergencies.json", FALLBACK_EMERGENCIES),
      loadJson("characters/expressions.json", FALLBACK_EXPRESSIONS),
      loadJson("data/decks.json", FALLBACK_DECKS),
      loadJson("data/modifiers.json", []),
      loadJson("data/prompts_infame.json", []),
      loadJson("data/prompts_garghir.json", []),
      loadJson("data/punishments.json", [])
    ]);

    state.config = cfg.data;
    state.baseQuotes = quotes.data;
    state.quotes = quotes.data.slice();
    state.emergencies = emergencies.data;
    state.expressions = expressions.data;
    state.decksData = decksData.data;
    state.modifiers = modifiers.data;
    state.punishments = punishments.data;
    state.baseInfame = infame.data;
    state.baseGarghir = garghir.data;
    state.promptsInfame = infame.data.slice();
    state.promptsGarghir = garghir.data.slice();

    const allOk = cfg.ok && quotes.ok && emergencies.ok && expressions.ok && decksData.ok && modifiers.ok && infame.ok && garghir.ok;
    if (!allOk) {
      document.getElementById("offline-banner").classList.remove("hidden");
    }

    let savedTheme = null;
    try { savedTheme = window.localStorage.getItem(THEME_STORAGE_KEY); } catch (_) {}
    applyTheme(savedTheme || state.config.defaultTheme || "pop", false);

    window.CharacterStage.setManifest(state.expressions);
    window.CloudTransport.init();

    sharedDeps = {
      config: state.config,
      decksData: state.decksData,
      modifiers: state.modifiers,
      punishments: state.punishments,
      expressions: state.expressions,
      promptsInfame: state.promptsInfame,
      promptsGarghir: state.promptsGarghir,
      showView,
      applyCloudMeta,
      mergeCloudContent
    };

    window.GameEngine.init(sharedDeps);
    window.GarghirArchive.init(sharedDeps);
    window.MultiplayerEngine.init(sharedDeps);
    window.EscapeGame.init(sharedDeps);
    window.BizzaGame.init(sharedDeps);

    state.quoteIndex = Math.floor(Math.random() * state.quotes.length);
    renderHeroTexts(state.config.slogan, state.config.subtitle);
    renderHeroDuo();
    renderQuote();
    renderNfcRoutes();
    wireEvents();

    // Load Cloud Studio overrides & check for Secret Drops!
    try { await window.CreatorStudio.init(sharedDeps); } catch (err) { console.error('CreatorStudio init error:', err); }
    handleRoute(window.location.search);
  }

  document.addEventListener("DOMContentLoaded", init);
})();
