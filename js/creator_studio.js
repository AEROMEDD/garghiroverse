/**
 * GARGHIROVERSE 2.0 — Milestone 4: PIN-Protected Creator Studio & Remote Secret Drops
 * Tutto salvato su CloudTransport (Firebase Live se attivo, altrimenti locale):
 *  - studio/meta: { pin, slogan, subtitle, theme, latestDrop }
 *  - studio/prompts_infame: [ ... ]
 *  - studio/prompts_garghir: [ ... ]
 *  - studio/quotes: [ ... ]
 *  - studio/avatars: { musta: { expr: dataUrl/url }, sciura: { expr: dataUrl/url } }
 */
window.CreatorStudio = (function () {
  const PATHS = {
    meta: "studio/meta",
    infame: "studio/prompts_infame",
    garghir: "studio/prompts_garghir",
    quotes: "studio/quotes",
    avatars: "studio/avatars"
  };
  const SEEN_DROP_KEY = "garghiroverse_v2_last_seen_drop";

  let deps = null;
  let unlocked = false;
  let currentTab = "drop";
  let cloudState = {
    meta: { pin: "1234", slogan: "", subtitle: "", theme: "pop", latestDrop: null },
    infame: [],
    garghir: [],
    quotes: [],
    avatars: { musta: {}, sciura: {} }
  };

  function el(id) {
    return document.getElementById(id);
  }

  function escapeHtml(str) {
    return String(str || "")
      .split("&").join("&amp;")
      .split("<").join("&lt;")
      .split(">").join("&gt;")
      .split('"').join("&quot;");
  }

  function toArray(val) {
    if (!val) return [];
    return Array.isArray(val) ? val : Object.values(val);
  }

  async function init(dependencies) {
    deps = dependencies;
    wireEvents();
    await loadCloudContent();
  }

  async function loadCloudContent() {
    const [metaRaw, infRaw, garRaw, quotesRaw, avatarsRaw] = await Promise.all([
      window.CloudTransport.get(PATHS.meta),
      window.CloudTransport.get(PATHS.infame),
      window.CloudTransport.get(PATHS.garghir),
      window.CloudTransport.get(PATHS.quotes),
      window.CloudTransport.get(PATHS.avatars)
    ]);

    const defaultPin = (deps.config && deps.config.defaultStudioPin) || "1234";
    cloudState.meta = Object.assign(
      { pin: defaultPin, slogan: "", subtitle: "", theme: (deps.config && deps.config.defaultTheme) || "pop", latestDrop: null },
      metaRaw || {}
    );
    cloudState.infame = toArray(infRaw);
    cloudState.garghir = toArray(garRaw);
    cloudState.quotes = toArray(quotesRaw);
    cloudState.avatars = {
      musta: (avatarsRaw && avatarsRaw.musta) || {},
      sciura: (avatarsRaw && avatarsRaw.sciura) || {}
    };

    applyCloudOverridesToApp();
    checkForSecretDropAlert();
  }

  function applyCloudOverridesToApp() {
    // 1. Apply avatar overrides
    window.CharacterStage.setCloudImageOverrides(cloudState.avatars);

    // 2. Apply slogan / subtitle / theme overrides
    if (typeof deps.applyCloudMeta === "function") {
      deps.applyCloudMeta(cloudState.meta);
    }

    // 3. Push cloud quotes to app
    if (typeof deps.mergeCloudContent === "function") {
      deps.mergeCloudContent({
        infame: cloudState.infame,
        garghir: cloudState.garghir,
        quotes: cloudState.quotes
      });
    }
  }

  function checkForSecretDropAlert() {
    const drop = cloudState.meta && cloudState.meta.latestDrop;
    if (!drop || !drop.id) return;
    let lastSeen = null;
    try {
      lastSeen = window.localStorage.getItem(SEEN_DROP_KEY);
    } catch (_) {}

    if (lastSeen === drop.id) return;

    // Show celebratory Secret Drop modal!
    el("drop-alert-title").textContent = drop.title || "NUOVO PACCHETTO SEGRETO!";
    el("drop-alert-msg").textContent = drop.message || "Sono appena arrivate nuove domande bastarde dal creatore!";
    el("drop-alert-meta").textContent = `${drop.count || 1} novità · Pubblicato il ${drop.date || "oggi"}`;
    const charId = drop.character || "musta";
    const exprId = drop.expression || "celebrating";
    window.CharacterStage.renderPortrait(el("drop-alert-portrait"), charId, exprId, "bounce");
    el("drop-alert-modal").classList.remove("hidden");
    window.CharacterStage.launchConfetti(34);
    window.GarghirAudio.play("win");

    const dismiss = (openMode) => {
      try {
        window.localStorage.setItem(SEEN_DROP_KEY, drop.id);
      } catch (_) {}
      el("drop-alert-modal").classList.add("hidden");
      if (openMode) {
        window.GarghirAudio.play("pop");
        window.GameEngine.openLobby({ mode: drop.targetMode || "infame", onlyDeck: drop.targetDeck || null });
      }
    };

    el("btn-drop-alert-play").onclick = () => dismiss(true);
    el("btn-drop-alert-close").onclick = () => dismiss(false);
  }

  function open() {
    const isCloud = window.CloudTransport.getMode() === "firebase";
    el("studio-sync-pill").textContent = isCloud
      ? "🟢 FIREBASE CLOUD LIVE — Ogni modifica arriva subito sul telefono del tuo amico!"
      : "🟡 MODALITÀ LOCALE — Collega Firebase per inviare Secret Drops a distanza!";

    if (unlocked) {
      el("studio-lock-box").classList.add("hidden");
      el("studio-panel").classList.remove("hidden");
      renderStudio();
    } else {
      el("studio-lock-box").classList.remove("hidden");
      el("studio-panel").classList.add("hidden");
      el("studio-pin-input").value = "";
      el("studio-pin-error").textContent = "";
    }
    deps.showView("studio");
  }

  function attemptUnlock() {
    const entered = (el("studio-pin-input").value || "").trim();
    const expected = String(cloudState.meta.pin || "1234");
    if (entered === expected) {
      unlocked = true;
      window.GarghirAudio.play("win");
      el("studio-lock-box").classList.add("hidden");
      el("studio-panel").classList.remove("hidden");
      renderStudio();
    } else {
      window.GarghirAudio.play("buzzer");
      el("studio-pin-error").textContent = "❌ PIN sbagliato! (Default iniziale: 1234)";
      window.CharacterStage.fireStamp("INTRUSO!");
    }
  }

  function switchTab(tabId) {
    currentTab = tabId;
    document.querySelectorAll("[data-studio-tab]").forEach((btn) => {
      btn.classList.toggle("is-selected", btn.getAttribute("data-studio-tab") === tabId);
    });
    document.querySelectorAll(".studio-tab-pane").forEach((pane) => {
      pane.classList.toggle("hidden", pane.id !== "studio-pane-" + tabId);
    });
    window.GarghirAudio.play("pop");
    renderStudio();
  }

  function renderStudio() {
    // Tab 1: Drop summary
    const last = cloudState.meta.latestDrop;
    el("studio-last-drop").textContent = last
      ? `Ultimo Drop attivo: «${last.title}» (${last.date}) — ${last.message}`
      : "Nessun Secret Drop pubblicato ancora. Creane uno qui sotto!";

    // Tab 2: Cloud prompts list
    renderCloudPromptList();

    // Tab 3: Avatars selector
    renderAvatarEditor();

    // Tab 4: Settings
    el("studio-slogan-input").value = cloudState.meta.slogan || deps.config.slogan || "TE SE UN GARGHIR";
    el("studio-sub-input").value = cloudState.meta.subtitle || deps.config.subtitle || "";
    el("studio-new-pin").value = "";
    document.querySelectorAll("[data-studio-theme]").forEach((b) => {
      b.classList.toggle("is-selected", b.getAttribute("data-studio-theme") === (cloudState.meta.theme || "pop"));
    });
  }

  function renderCloudPromptList() {
    const listEl = el("studio-cloud-list");
    const all = [
      ...cloudState.infame.map((p) => Object.assign({ _mode: "infame" }, p)),
      ...cloudState.garghir.map((p) => Object.assign({ _mode: "garghir" }, p))
    ];
    el("studio-count-pill").textContent =
      `Cloud live: ${cloudState.infame.length} Infame · ${cloudState.garghir.length} Garghir · ${cloudState.quotes.length} Perle`;

    if (all.length === 0) {
      listEl.innerHTML = `<p class="empty-msg">Nessuna domanda cloud ancora. Aggiungila qui sopra o pubblica un Secret Drop!</p>`;
      return;
    }

    listEl.innerHTML = "";
    all.slice(0, 30).forEach((item) => {
      const row = document.createElement("div");
      row.className = "shame-card";
      row.innerHTML = `
        <div class="shame-head">
          <span>${item._mode === "infame" ? "🎚️ INFAME" : "👉 GARGHIR"} · ${escapeHtml(item.deck)} · 🔥${item.spice || 2}</span>
          <button type="button" class="btn-tiny-del" data-del-cloud="1">Elimina</button>
        </div>
        <div class="shame-prompt">${escapeHtml(item.prompt)}</div>
      `;
      row.querySelector("[data-del-cloud]").addEventListener("click", () => deleteCloudPrompt(item._mode, item.id));
      listEl.appendChild(row);
    });
  }

  async function deleteCloudPrompt(mode, id) {
    if (mode === "infame") {
      cloudState.infame = cloudState.infame.filter((x) => x.id !== id);
      await window.CloudTransport.set(PATHS.infame, cloudState.infame);
    } else {
      cloudState.garghir = cloudState.garghir.filter((x) => x.id !== id);
      await window.CloudTransport.set(PATHS.garghir, cloudState.garghir);
    }
    applyCloudOverridesToApp();
    window.GarghirAudio.play("pop");
    renderCloudPromptList();
  }

  function buildPromptObject(mode, deck, spice, text, scaleType, roastMusta, roastSciura) {
    const id = `cloud_${mode}_${Date.now()}_${Math.floor(Math.random() * 999)}`;
    if (mode === "infame") {
      const presets = {
        percent: { unit: "%", min: 0, max: 100, step: 5, defaultVal: 50, lowLabel: "0% · Zero", highLabel: "100% · Totale", invertInfamia: false },
        euro: { unit: "€", min: 0, max: 2000, step: 50, defaultVal: 500, lowLabel: "0€ · Gratis", highLabel: "2000€ · Caro", invertInfamia: true },
        giorni: { unit: " giorni", min: 0, max: 365, step: 5, defaultVal: 60, lowLabel: "0 giorni · Subito", highLabel: "365+ · Mai", invertInfamia: true }
      };
      const cfg = presets[scaleType] || presets.percent;
      return {
        id,
        deck,
        spice,
        prompt: text,
        unit: cfg.unit,
        min: cfg.min,
        max: cfg.max,
        step: cfg.step,
        defaultVal: cfg.defaultVal,
        lowLabel: cfg.lowLabel,
        highLabel: cfg.highLabel,
        invertInfamia: cfg.invertInfamia,
        reactions: {
          low: { character: "sciura", expression: "shocked", sfx: "gasp", text: roastSciura || "Ostia, questa la brusa davver! Te se on baloss!" },
          mid: { character: "musta", expression: "mischievous", sfx: "stamp", text: roastMusta || "Wallahi ya bro risposta sospetta, io non mi fida per niente!" },
          high: { character: "musta", expression: "laughing", sfx: "win", text: roastMusta || "Khalas, smascherati al cento percento! Che figura di merda!" }
        }
      };
    }
    return {
      id,
      deck,
      spice,
      prompt: text,
      defenses: [
        "Wallahi giuro su bizza di Musta che è stato un malinteso assurdo!",
        "Avevo il cervello in modalità aereo quella sera!",
        "Chiedo il VAR immediato e la ricusazione della Sciura!"
      ],
      reactions: {
        agree: { character: "sciura", expression: "angry", sfx: "stamp", text: roastSciura || "Verdett unanime: {target} l'è colpevol senza scampo! TE SE MAT NEL DNA!" },
        split: { character: "musta", expression: "mischievous", sfx: "sting", text: roastMusta || "Wallahi guerra civile! 15 secondi per inventare bugia buona!" }
      }
    };
  }

  async function publishSecretDrop() {
    const title = (el("drop-title").value || "").trim() || "PACCHETTO SEGRETO A SORPRESA!";
    const message = (el("drop-message").value || "").trim() || "Wallahi habibi, nuove domande bastarde appena sfornate solo per voi!";
    const mode = el("drop-mode").value;
    const deck = el("drop-deck").value;
    const spice = Number(el("drop-spice").value);
    const scale = el("drop-scale").value;
    const rawLines = (el("drop-lines").value || "")
      .split("\n")
      .map((s) => s.trim())
      .filter((s) => s.length >= 8);

    if (rawLines.length === 0) {
      el("drop-feedback").textContent = "Scrivi almeno 1 domanda (una per riga, minimo 8 caratteri)!";
      window.GarghirAudio.play("buzzer");
      return;
    }

    const newItems = rawLines.map((line) => buildPromptObject(mode, deck, spice, line, scale, "", ""));
    if (mode === "infame") {
      cloudState.infame = newItems.concat(cloudState.infame);
      await window.CloudTransport.set(PATHS.infame, cloudState.infame);
    } else {
      cloudState.garghir = newItems.concat(cloudState.garghir);
      await window.CloudTransport.set(PATHS.garghir, cloudState.garghir);
    }

    const dropObj = {
      id: "drop_" + Date.now(),
      title,
      message,
      count: newItems.length,
      targetMode: mode,
      targetDeck: deck,
      character: Math.random() < 0.5 ? "musta" : "sciura",
      expression: "celebrating",
      date: new Date().toLocaleDateString("it-IT")
    };
    cloudState.meta.latestDrop = dropObj;
    await window.CloudTransport.set(PATHS.meta, cloudState.meta);

    // Mark as seen on creator's own device so only the recipient gets surprised, OR let user test!
    applyCloudOverridesToApp();
    el("drop-lines").value = "";
    el("drop-feedback").textContent = `🚀 PUBBLICATO! ${newItems.length} nuove domande inviate nel cloud! La prossima volta che il tuo amico apre il sito o tocca un coaster, gli esplode l'avviso!`;
    window.CharacterStage.launchConfetti(30);
    window.GarghirAudio.play("win");
    renderStudio();
  }

  async function saveSinglePrompt() {
    const mode = el("sp-mode").value;
    const deck = el("sp-deck").value;
    const spice = Number(el("sp-spice").value);
    const scale = el("sp-scale").value;
    const text = (el("sp-text").value || "").trim();
    const roast = (el("sp-roast").value || "").trim();

    if (text.length < 8) {
      el("sp-feedback").textContent = "Scrivi almeno 8 caratteri per la domanda.";
      window.GarghirAudio.play("buzzer");
      return;
    }

    const item = buildPromptObject(mode, deck, spice, text, scale, roast, roast);
    if (mode === "infame") {
      cloudState.infame.unshift(item);
      await window.CloudTransport.set(PATHS.infame, cloudState.infame);
    } else {
      cloudState.garghir.unshift(item);
      await window.CloudTransport.set(PATHS.garghir, cloudState.garghir);
    }
    applyCloudOverridesToApp();
    el("sp-text").value = "";
    el("sp-roast").value = "";
    el("sp-feedback").textContent = "✅ Domanda salvata nel cloud live!";
    window.GarghirAudio.play("chime");
    renderCloudPromptList();
  }

  async function saveCloudQuote() {
    const mil = (el("sq-milanese").value || "").trim();
    const tr = (el("sq-trans").value || "").trim();
    const comm = (el("sq-comment").value || "").trim();
    const ch = el("sq-char").value;
    if (mil.length < 4 || tr.length < 4) {
      el("sq-feedback").textContent = "Inserisci sia la frase milanese che la traduzione!";
      window.GarghirAudio.play("buzzer");
      return;
    }
    cloudState.quotes.unshift({
      id: "cq_" + Date.now(),
      milanese: mil,
      translation: tr,
      character: ch,
      expression: ch === "sciura" ? "angry" : "laughing",
      comment: comm || (ch === "sciura" ? "Te se mat nel DNA!" : "Wallahi verità assoluta ya habibi!")
    });
    await window.CloudTransport.set(PATHS.quotes, cloudState.quotes);
    applyCloudOverridesToApp();
    el("sq-milanese").value = "";
    el("sq-trans").value = "";
    el("sq-comment").value = "";
    el("sq-feedback").textContent = "✅ Nuova perla pubblicata nella Home!";
    window.GarghirAudio.play("chime");
    renderCloudPromptList();
  }

  // ===================== AVATAR EDITOR (15 POSES) =====================
  function renderAvatarEditor() {
    const charId = el("av-char").value;
    const exprSelect = el("av-expr");
    if (exprSelect.options.length === 0 && deps.expressions && deps.expressions.expressionCatalog) {
      deps.expressions.expressionCatalog.forEach((e) => {
        const opt = document.createElement("option");
        opt.value = e.id;
        opt.textContent = `${e.label} (${e.id})`;
        exprSelect.appendChild(opt);
      });
    }
    const exprId = exprSelect.value || "neutral";
    window.CharacterStage.renderPortrait(el("av-preview"), charId, exprId, "bounce");
    const hasCustom = Boolean(cloudState.avatars[charId] && cloudState.avatars[charId][exprId]);
    el("av-status").textContent = hasCustom
      ? "✅ Immagine personalizzata attiva nel Cloud per questa posa!"
      : "🎨 Sta usando il badge fumetto SVG predefinito.";
  }

  function resizeImageToDataUrl(file, maxSize = 280) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = reject;
      reader.onload = () => {
        const img = new Image();
        img.onerror = reject;
        img.onload = () => {
          const canvas = document.createElement("canvas");
          const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
          canvas.width = Math.max(1, Math.round(img.width * scale));
          canvas.height = Math.max(1, Math.round(img.height * scale));
          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL("image/webp", 0.82));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  async function saveAvatarOverride(urlOrData) {
    const charId = el("av-char").value;
    const exprId = el("av-expr").value;
    if (!cloudState.avatars[charId]) cloudState.avatars[charId] = {};
    cloudState.avatars[charId][exprId] = urlOrData;
    await window.CloudTransport.set(PATHS.avatars, cloudState.avatars);
    applyCloudOverridesToApp();
    window.GarghirAudio.play("chime");
    renderAvatarEditor();
  }

  async function resetAvatarOverride() {
    const charId = el("av-char").value;
    const exprId = el("av-expr").value;
    if (cloudState.avatars[charId]) {
      delete cloudState.avatars[charId][exprId];
    }
    await window.CloudTransport.set(PATHS.avatars, cloudState.avatars);
    applyCloudOverridesToApp();
    window.GarghirAudio.play("pop");
    renderAvatarEditor();
  }

  async function saveSettings() {
    const slogan = (el("studio-slogan-input").value || "").trim();
    const subtitle = (el("studio-sub-input").value || "").trim();
    const newPin = (el("studio-new-pin").value || "").trim();
    if (slogan) cloudState.meta.slogan = slogan;
    if (subtitle) cloudState.meta.subtitle = subtitle;
    if (newPin.length >= 4) cloudState.meta.pin = newPin;

    await window.CloudTransport.set(PATHS.meta, cloudState.meta);
    applyCloudOverridesToApp();
    el("studio-new-pin").value = "";
    el("studio-settings-msg").textContent = "✅ Impostazioni e testi salvati nel cloud!";
    window.GarghirAudio.play("chime");
  }

  async function setGlobalTheme(themeId) {
    cloudState.meta.theme = themeId;
    await window.CloudTransport.set(PATHS.meta, cloudState.meta);
    applyCloudOverridesToApp();
    renderStudio();
    window.GarghirAudio.play("pop");
  }

  function wireEvents() {
    el("btn-studio-back").addEventListener("click", () => {
      window.GarghirAudio.play("pop");
      deps.showView("home");
    });

    el("btn-studio-unlock").addEventListener("click", attemptUnlock);
    el("studio-pin-input").addEventListener("keydown", (e) => {
      if (e.key === "Enter") attemptUnlock();
    });

    document.querySelectorAll("[data-studio-tab]").forEach((btn) => {
      btn.addEventListener("click", () => switchTab(btn.getAttribute("data-studio-tab")));
    });

    el("drop-mode").addEventListener("change", () => {
      el("drop-scale-wrap").classList.toggle("hidden", el("drop-mode").value !== "infame");
    });
    el("sp-mode").addEventListener("change", () => {
      el("sp-scale-wrap").classList.toggle("hidden", el("sp-mode").value !== "infame");
    });

    el("btn-publish-drop").addEventListener("click", publishSecretDrop);
    el("btn-test-drop-popup").addEventListener("click", () => {
      try {
        window.localStorage.removeItem(SEEN_DROP_KEY);
      } catch (_) {}
      if (!cloudState.meta.latestDrop) {
        cloudState.meta.latestDrop = {
          id: "preview_" + Date.now(),
          title: "DROP TEST · CAOS DI MEZZANOTTE",
          message: "Wallahi habibi, questo è l'avviso che esplode sul telefono del tuo amico quando pubblichi un pacchetto segreto!",
          count: 5,
          character: "musta",
          expression: "celebrating",
          date: new Date().toLocaleDateString("it-IT")
        };
      }
      checkForSecretDropAlert();
    });

    el("btn-sp-save").addEventListener("click", saveSinglePrompt);
    el("btn-sq-save").addEventListener("click", saveCloudQuote);

    el("btn-studio-export").addEventListener("click", async () => {
      const payload = JSON.stringify(cloudState, null, 2);
      try {
        await navigator.clipboard.writeText(payload);
        el("sp-feedback").textContent = "📋 Backup completo Cloud JSON copiato negli appunti!";
      } catch (_) {
        el("sp-feedback").textContent = payload.slice(0, 300) + "...";
      }
      window.GarghirAudio.play("pop");
    });

    // Avatar controls
    el("av-char").addEventListener("change", renderAvatarEditor);
    el("av-expr").addEventListener("change", renderAvatarEditor);
    el("av-file").addEventListener("change", async (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      try {
        const dataUrl = await resizeImageToDataUrl(file, 280);
        await saveAvatarOverride(dataUrl);
        el("av-status").textContent = "✅ Immagine caricata, ridimensionata e salvata nel Cloud!";
      } catch (_) {
        el("av-status").textContent = "❌ Errore lettura immagine.";
      }
      e.target.value = "";
    });
    el("btn-av-url").addEventListener("click", async () => {
      const url = (el("av-url").value || "").trim();
      if (!url) return;
      await saveAvatarOverride(url);
      el("av-url").value = "";
    });
    el("btn-av-reset").addEventListener("click", resetAvatarOverride);

    // Settings
    el("btn-studio-save-settings").addEventListener("click", saveSettings);
    document.querySelectorAll("[data-studio-theme]").forEach((btn) => {
      btn.addEventListener("click", () => setGlobalTheme(btn.getAttribute("data-studio-theme")));
    });
  }

  return { init, open, loadCloudContent };
})();
