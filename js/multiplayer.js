/**
 * GARGHIROVERSE 2.0 — Milestone 3 Live Online Multiplayer Engine
 * - Stanze con codice a 4 lettere (es. GARG, BIZZ) + link invito WhatsApp (?room=XXXX)
 * - Turni SIMULTANEI su due telefoni (o due schede PC in Demo Locale)
 * - Bottoni "Disturbo" live: spara timbri BUGIARDO / INFAME / WALLAHI FALSO sull'altro schermo!
 * - Difesa d'Ufficio sincronizzata + Scudo di Musta + Salva nell'Archivio
 */
window.MultiplayerEngine = (function () {
  let deps = null;
  let unsubRoom = null;
  let currentRoomCode = null;
  let mySlot = 0; // 0 = Host, 1 = Guest
  let myName = "Tu";
  let lastStampTs = 0;
  let lastViewKey = "";
  let activeTimerId = null;
  let lastRoomData = null;

  const lobbyConfig = {
    mode: "infame",
    rounds: 5,
    spiceMax: 3,
    activeDecks: new Set(["amici", "corna", "senza_filtri", "privato"])
  };

  function el(id) {
    return document.getElementById(id);
  }

  function clearTimer() {
    if (activeTimerId) {
      clearInterval(activeTimerId);
      activeTimerId = null;
    }
  }

  function escapeHtml(str) {
    return String(str || "")
      .split("&").join("&amp;")
      .split("<").join("&lt;")
      .split(">").join("&gt;")
      .split('"').join("&quot;");
  }

  function shuffle(arr) {
    const out = arr.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }

  function genRoomCode() {
    const letters = "ABCDEFGHJKLMNPQRSTUVWXYZ";
    let code = "";
    for (let i = 0; i < 4; i++) {
      code += letters[Math.floor(Math.random() * letters.length)];
    }
    return code;
  }

  function roomPath(code) {
    return "rooms/" + code;
  }

  function getRoomUrl(code) {
    return window.location.origin + window.location.pathname + "?room=" + code;
  }

  function init(dependencies) {
    deps = dependencies;
    const saved = window.GarghirStorage.getPlayers();
    myName = saved.p1 || "Tu";
    wireEvents();
  }

  function leaveRoom() {
    clearTimer();
    if (unsubRoom) {
      unsubRoom();
      unsubRoom = null;
    }
    currentRoomCode = null;
    lastRoomData = null;
    lastViewKey = "";
  }

  function openHub(prefillCode) {
    leaveRoom();
    const isFirebase = window.CloudTransport.getMode() === "firebase";
    const badge = el("online-mode-badge");
    badge.textContent = isFirebase
      ? "🟢 FIREBASE LIVE CONNESSO (GIOCA DA TELEFONI DIVERSI)"
      : "🟡 DEMO 2 SCHEDE (LOCALE) — Apri 2 finestre del browser per testare subito!";
    badge.className = "sync-banner " + (isFirebase ? "is-live" : "is-local");

    el("online-nickname").value = myName;
    el("online-join-code").value = prefillCode ? prefillCode.toUpperCase().slice(0, 4) : "";
    el("online-status-msg").textContent = prefillCode
      ? `Codice stanza ${prefillCode.toUpperCase()} pronto! Inserisci il tuo nome e premi ENTRA.`
      : "";
    deps.showView("online");
  }

  async function createRoom() {
    const nick = (el("online-nickname").value || "Host").trim().slice(0, 18);
    myName = nick;
    window.GarghirStorage.savePlayers(nick, window.GarghirStorage.getPlayers().p2);

    const code = genRoomCode();
    mySlot = 0;
    currentRoomCode = code;
    lastStampTs = Date.now();
    lastViewKey = "";

    const initialRoom = {
      code,
      createdAt: Date.now(),
      phase: "lobby", // lobby | playing | reveal | defense | summary
      config: {
        mode: lobbyConfig.mode,
        rounds: lobbyConfig.rounds,
        spiceMax: lobbyConfig.spiceMax,
        decks: Array.from(lobbyConfig.activeDecks)
      },
      players: {
        0: { name: nick, online: true },
        1: null
      },
      scores: [0, 0],
      shame: [0, 0],
      infamiaSums: [0, 0],
      infamiaCounts: [0, 0],
      shieldsUsed: [false, false],
      queue: [],
      roundIdx: 0,
      modifierId: null,
      submissions: {},
      defense: null,
      lastStamp: null,
      shieldEvent: null,
      caseId: null,
      recorded: false
    };

    await window.CloudTransport.set(roomPath(code), initialRoom);
    window.GarghirAudio.play("chime");
    window.GarghirRouter.applyQueryToUrl("?room=" + code);
    subscribeToRoom(code);
  }

  async function joinRoom() {
    const nick = (el("online-nickname").value || "Ospite").trim().slice(0, 18);
    const code = (el("online-join-code").value || "").trim().toUpperCase().slice(0, 4);
    if (code.length !== 4) {
      el("online-status-msg").textContent = "Inserisci un codice stanza valido di 4 lettere (es. GARG).";
      window.GarghirAudio.play("buzzer");
      return;
    }
    const existing = await window.CloudTransport.get(roomPath(code));
    if (!existing) {
      el("online-status-msg").textContent = `Stanza ${code} non trovata! Controlla il codice o chiedi all'host di ricrearla.`;
      window.GarghirAudio.play("buzzer");
      return;
    }

    myName = nick;
    mySlot = 1;
    currentRoomCode = code;
    lastStampTs = Date.now();
    lastViewKey = "";

    const updatedPlayers = Object.assign({}, existing.players || {});
    updatedPlayers[1] = { name: nick, online: true };
    await window.CloudTransport.update(roomPath(code), { players: updatedPlayers });

    window.GarghirAudio.play("chime");
    window.GarghirRouter.applyQueryToUrl("?room=" + code);
    subscribeToRoom(code);
  }

  function subscribeToRoom(code) {
    if (unsubRoom) unsubRoom();
    unsubRoom = window.CloudTransport.subscribe(roomPath(code), (room) => {
      if (!room) return;
      lastRoomData = room;
      handleIncomingStamp(room.lastStamp);
      renderRoomState(room);
    });
  }

  function handleIncomingStamp(stamp) {
    if (!stamp || !stamp.ts || stamp.ts <= lastStampTs) return;
    lastStampTs = stamp.ts;
    if (stamp.from !== mySlot) {
      window.CharacterStage.fireStamp(stamp.text || "INFAME!");
    }
  }

  async function sendSabotageStamp(text) {
    if (!currentRoomCode) return;
    const payload = { text, from: mySlot, ts: Date.now() };
    window.GarghirAudio.play("pop");
    await window.CloudTransport.update(roomPath(currentRoomCode), { lastStamp: payload });
  }

  function getMergedPrompts(mode) {
    const base = mode === "garghir" ? deps.promptsGarghir : deps.promptsInfame;
    const custom = window.GarghirStorage.getCustomPrompts(mode);
    return base.concat(custom);
  }

  function findPromptById(mode, id) {
    return getMergedPrompts(mode).find((p) => p.id === id) || null;
  }

  function findModifierById(id) {
    if (!id) return null;
    return (deps.modifiers || []).find((m) => m.id === id) || null;
  }

  function getPlayerName(room, slot) {
    if (room && room.players && room.players[slot] && room.players[slot].name) {
      return room.players[slot].name;
    }
    return slot === 0 ? "Host" : "Ospite";
  }

  function renderSabotageBar(containerEl) {
    if (!containerEl) return;
    containerEl.innerHTML = "";
    const stamps = (deps.config && deps.config.sabotageStamps) || [
      { label: "BUGIARDO!", style: "red" },
      { label: "INFAME!", style: "gold" },
      { label: "WALLAHI FALSO!", style: "green" }
    ];
    stamps.forEach((st) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `btn btn-${st.style || "red"} btn-sm`;
      btn.textContent = st.label;
      btn.addEventListener("click", () => sendSabotageStamp(st.label));
      containerEl.appendChild(btn);
    });
  }

  async function updateHostConfig() {
    if (mySlot !== 0 || !currentRoomCode) return;
    await window.CloudTransport.update(roomPath(currentRoomCode), {
      config: {
        mode: lobbyConfig.mode,
        rounds: lobbyConfig.rounds,
        spiceMax: lobbyConfig.spiceMax,
        decks: Array.from(lobbyConfig.activeDecks)
      }
    });
  }

  async function hostStartMatch() {
    if (mySlot !== 0 || !lastRoomData) return;
    const cfg = lastRoomData.config || lobbyConfig;
    const decksSet = new Set(cfg.decks || ["amici", "corna", "senza_filtri", "privato"]);
    const pool = getMergedPrompts(cfg.mode).filter(
      (p) => decksSet.has(p.deck) && (p.spice || 1) <= (cfg.spiceMax || 3)
    );
    if (pool.length === 0) {
      window.GarghirAudio.play("buzzer");
      return;
    }

    const picked = shuffle(pool).slice(0, Math.min(cfg.rounds || 5, pool.length));
    const queueIds = picked.map((p) => p.id);

    await window.CloudTransport.update(roomPath(currentRoomCode), {
      phase: "playing",
      scores: [0, 0],
      shame: [0, 0],
      infamiaSums: [0, 0],
      infamiaCounts: [0, 0],
      shieldsUsed: [false, false],
      queue: queueIds,
      roundIdx: 0,
      modifierId: null,
      submissions: {},
      defense: null,
      shieldEvent: null,
      caseId: "GM-" + Math.floor(100 + Math.random() * 900),
      recorded: false
    });
    window.GarghirAudio.play("sting");
  }

  function renderRoomState(room) {
    if (room.phase === "lobby") {
      renderRoomLobby(room);
    } else if (room.phase === "playing") {
      renderOnlinePlaying(room);
    } else if (room.phase === "reveal" || room.phase === "defense") {
      renderOnlineReveal(room);
    } else if (room.phase === "summary") {
      renderOnlineSummary(room);
    }
  }

  // ===================== ROOM LOBBY =====================
  function renderRoomLobby(room) {
    clearTimer();
    const p0 = room.players && room.players[0];
    const p1 = room.players && room.players[1];

    el("rl-code").textContent = room.code;
    el("rl-p0").innerHTML = `<strong>${escapeHtml(p0 ? p0.name : "Host")}</strong><span>${mySlot === 0 ? "Tu · Host" : "Host"} ✅</span>`;
    el("rl-p1").innerHTML = p1
      ? `<strong>${escapeHtml(p1.name)}</strong><span>${mySlot === 1 ? "Tu · Ospite" : "Connesso"} ✅</span>`
      : `<strong>In attesa…</strong><span>Condividi il codice ${room.code}</span>`;

    const cfg = room.config || {};
    const isHost = mySlot === 0;
    el("rl-host-controls").classList.toggle("hidden", !isHost);
    el("rl-guest-wait").classList.toggle("hidden", isHost);

    if (isHost) {
      document.querySelectorAll("[data-rl-mode]").forEach((b) => {
        b.classList.toggle("is-selected", b.getAttribute("data-rl-mode") === cfg.mode);
      });
      document.querySelectorAll("[data-rl-rounds]").forEach((b) => {
        b.classList.toggle("is-selected", Number(b.getAttribute("data-rl-rounds")) === cfg.rounds);
      });
      document.querySelectorAll("[data-rl-spice]").forEach((b) => {
        b.classList.toggle("is-selected", Number(b.getAttribute("data-rl-spice")) === cfg.spiceMax);
      });
      const startBtn = el("btn-rl-start");
      startBtn.disabled = !p1;
      startBtn.textContent = p1 ? "AVVIA SFIDA LIVE →" : "In attesa del secondo giocatore…";
    } else {
      el("rl-guest-summary").textContent =
        `Modalità: ${cfg.mode === "garghir" ? "Chi è più Garghir?" : "Quanto sei Infame?"} · ${cfg.rounds || 5} Round · Piccantezza ${cfg.spiceMax || 3}/3`;
    }

    renderSabotageBar(el("rl-sabotage-bar"));
    deps.showView("room-lobby");
  }

  // ===================== ONLINE PLAYING (SIMULTANEOUS) =====================
  function renderOnlinePlaying(room) {
    const mode = room.config.mode;
    const promptId = room.queue && room.queue[room.roundIdx];
    const prompt = findPromptById(mode, promptId);
    if (!prompt) return;

    const mod = findModifierById(room.modifierId);
    const subs = room.submissions || {};
    const mySub = subs[mySlot];
    const otherSub = subs[1 - mySlot];
    const otherName = getPlayerName(room, 1 - mySlot);

    // If Host sees both submitted -> compute reveal atomically!
    if (mySlot === 0 && subs[0] && subs[1]) {
      hostResolveRound(room, prompt, mod);
      return;
    }

    el("og-code-pill").textContent = `STANZA ${room.code}`;
    el("og-round-pill").textContent = `ROUND ${room.roundIdx + 1}/${room.queue.length}`;
    el("og-p0-hud").innerHTML = `<strong>${escapeHtml(getPlayerName(room, 0))}</strong>: <em>${room.scores[0]} pt</em>`;
    el("og-p1-hud").innerHTML = `<strong>${escapeHtml(getPlayerName(room, 1))}</strong>: <em>${room.scores[1]} pt</em>`;

    // Modifier banner
    const modBanner = el("og-mod-banner");
    if (mod) {
      modBanner.style.setProperty("--mod-color", mod.color || "#FFC845");
      modBanner.innerHTML = `<span class="mod-badge">${mod.emoji} IMPREVISTO: ${escapeHtml(mod.title)}</span><span class="mod-rule">${escapeHtml(mod.rule)}</span>`;
      modBanner.classList.remove("hidden");
    } else {
      modBanner.classList.add("hidden");
    }

    el("og-prompt").textContent = prompt.prompt;

    const viewKey = `play_${room.roundIdx}_${mySub ? "wait" : "input"}`;
    const isNewView = viewKey !== lastViewKey;
    lastViewKey = viewKey;

    if (mySub) {
      el("og-input-infame").classList.add("hidden");
      el("og-input-garghir").classList.add("hidden");
      el("og-waiting-box").classList.remove("hidden");
      el("og-wait-text").textContent = `🔒 Risposta bloccata! In attesa di ${otherName}… Disturbalo coi timbri qui sotto!`;
      renderSabotageBar(el("og-sabotage-bar"));
      clearTimer();
    } else {
      el("og-waiting-box").classList.add("hidden");

      if (mode === "infame") {
        el("og-input-infame").classList.remove("hidden");
        el("og-input-garghir").classList.add("hidden");
        const isMirror = mod && mod.id === "specchio";

        el("og-self-label").textContent = isMirror
          ? `SPECCHIO: cosa risponderebbe ${otherName}?`
          : `La TUA risposta segreta (${myName})`;
        el("og-bet-label").textContent = isMirror
          ? `E tu che valore reale diresti per te?`
          : `Scommetti: cosa sceglierà ${otherName}?`;

        const sSelf = el("og-self-slider");
        const sBet = el("og-bet-slider");
        if (isNewView) {
          [sSelf, sBet].forEach((sl) => {
            sl.min = prompt.min;
            sl.max = prompt.max;
            sl.step = prompt.step;
            sl.value = prompt.defaultVal;
          });
          el("og-low-label").textContent = prompt.lowLabel || `${prompt.min}${prompt.unit}`;
          el("og-high-label").textContent = prompt.highLabel || `${prompt.max}${prompt.unit}`;
        }
        const sync = () => {
          el("og-self-val").textContent = `${sSelf.value}${prompt.unit}`;
          el("og-bet-val").textContent = `${sBet.value}${prompt.unit}`;
        };
        sSelf.oninput = sync;
        sBet.oninput = sync;
        sync();

        el("btn-og-lock-infame").onclick = async () => {
          clearTimer();
          window.GarghirAudio.play("stamp");
          const nextSubs = Object.assign({}, (lastRoomData && lastRoomData.submissions) || {});
          nextSubs[mySlot] = { self: Number(sSelf.value), bet: Number(sBet.value) };
          await window.CloudTransport.update(roomPath(currentRoomCode), { submissions: nextSubs });
        };
      } else {
        el("og-input-infame").classList.add("hidden");
        el("og-input-garghir").classList.remove("hidden");
        const n0 = getPlayerName(room, 0);
        const n1 = getPlayerName(room, 1);
        const v0 = el("btn-og-vote-0");
        const v1 = el("btn-og-vote-1");
        v0.innerHTML = `<span class="vote-emoji">${mySlot === 0 ? "🙋" : "👉"}</span><strong>${escapeHtml(n0)}</strong><small>${mySlot === 0 ? "Sono io!" : "È colpa sua!"}</small>`;
        v1.innerHTML = `<span class="vote-emoji">${mySlot === 1 ? "🙋" : "👉"}</span><strong>${escapeHtml(n1)}</strong><small>${mySlot === 1 ? "Sono io!" : "È colpa sua!"}</small>`;

        const submitVote = async (targetSlot) => {
          clearTimer();
          window.GarghirAudio.play("stamp");
          const nextSubs = Object.assign({}, (lastRoomData && lastRoomData.submissions) || {});
          nextSubs[mySlot] = { vote: targetSlot };
          await window.CloudTransport.update(roomPath(currentRoomCode), { submissions: nextSubs });
        };
        v0.onclick = () => submitVote(0);
        v1.onclick = () => submitVote(1);
      }

      // Scudo di Musta online
      const usedShield = room.shieldsUsed && room.shieldsUsed[mySlot];
      const shieldBtn = el("btn-og-shield");
      shieldBtn.disabled = Boolean(usedShield);
      shieldBtn.textContent = usedShield ? "Scudo già usato" : "🛡️ Scudo di Musta (salta)";
      shieldBtn.onclick = async () => {
        if (usedShield) return;
        clearTimer();
        const nextShields = (room.shieldsUsed || [false, false]).slice();
        const nextShame = (room.shame || [0, 0]).slice();
        nextShields[mySlot] = true;
        nextShame[mySlot] += 1;
        await window.CloudTransport.update(roomPath(currentRoomCode), {
          shieldsUsed: nextShields,
          shame: nextShame,
          shieldEvent: { by: mySlot, name: getPlayerName(room, mySlot) },
          phase: "reveal"
        });
      };

      // Turbo timer if modifier active
      if (isNewView && mod && mod.timerSeconds) {
        startOnlineTimer(mod.timerSeconds, el("og-timer-wrap"), el("og-timer-bar"), el("og-timer-label"), "TURBO ANSIA");
      } else if (!mod || !mod.timerSeconds) {
        el("og-timer-wrap").classList.add("hidden");
      }
    }

    el("og-other-status").textContent = otherSub
      ? `⚡ ${otherName} ha già bloccato la risposta!`
      : `⏳ ${otherName} sta ancora decidendo…`;

    deps.showView("online-game");
  }

  function startOnlineTimer(totalSec, wrapEl, barEl, labelEl, prefix) {
    clearTimer();
    let rem = totalSec;
    wrapEl.classList.remove("hidden");
    barEl.style.width = "100%";
    labelEl.textContent = `${prefix}: ${rem}s`;
    activeTimerId = setInterval(() => {
      rem -= 1;
      barEl.style.width = `${Math.max(0, (rem / totalSec) * 100)}%`;
      if (rem > 0) {
        labelEl.textContent = `${prefix}: ${rem}s`;
        if (rem <= 3) window.GarghirAudio.play("tick");
      } else {
        clearTimer();
        labelEl.textContent = "TEMPO SCADUTO!";
        window.GarghirAudio.play("buzzer");
      }
    }, 1000);
  }

  function scoreBet(guess, actual, span) {
    if (span <= 0) return { pts: 0, label: "—" };
    const diffPct = (Math.abs(guess - actual) / span) * 100;
    if (diffPct <= 6) return { pts: 3, label: "CHIRURGICO! (+3)" };
    if (diffPct <= 16) return { pts: 2, label: "Quasi preso (+2)" };
    if (diffPct <= 28) return { pts: 1, label: "Vicino (+1)" };
    return { pts: 0, label: "Fuori strada (0)" };
  }

  function computeInfamiaPct(val, prompt) {
    const span = prompt.max - prompt.min;
    if (span <= 0) return 50;
    const raw = (val - prompt.min) / span;
    const pct = prompt.invertInfamia ? (1 - raw) * 100 : raw * 100;
    return Math.round(Math.max(0, Math.min(100, pct)));
  }

  async function hostResolveRound(room, prompt, mod) {
    const mode = room.config.mode;
    const mult = (mod && mod.pointMultiplier) || 1;
    const isOath = mod && mod.id === "giuramento";
    const scores = (room.scores || [0, 0]).slice();
    const shame = (room.shame || [0, 0]).slice();
    const infSums = (room.infamiaSums || [0, 0]).slice();
    const infCounts = (room.infamiaCounts || [0, 0]).slice();

    if (mode === "infame") {
      const isMirror = mod && mod.id === "specchio";
      const s0 = room.submissions[0];
      const s1 = room.submissions[1];
      const a0 = isMirror ? s0.bet : s0.self;
      const a1 = isMirror ? s1.bet : s1.self;
      const b0 = isMirror ? s0.self : s0.bet;
      const b1 = isMirror ? s1.self : s1.bet;
      const span = prompt.max - prompt.min;

      const r0 = scoreBet(b0, a1, span);
      const r1 = scoreBet(b1, a0, span);
      scores[0] += r0.pts * mult;
      scores[1] += r1.pts * mult;

      const inf0 = computeInfamiaPct(a0, prompt);
      const inf1 = computeInfamiaPct(a1, prompt);
      infSums[0] += inf0;
      infCounts[0] += 1;
      infSums[1] += inf1;
      infCounts[1] += 1;
      if (isOath && Math.abs(inf0 - inf1) <= 10) {
        shame[0] += 1;
        shame[1] += 1;
      }

      await window.CloudTransport.update(roomPath(currentRoomCode), {
        phase: "reveal",
        scores,
        shame,
        infamiaSums: infSums,
        infamiaCounts: infCounts,
        revealData: { a0, a1, b0, b1, inf0, inf1, r0, r1, mult, isOath }
      });
    } else {
      const v0 = room.submissions[0].vote;
      const v1 = room.submissions[1].vote;
      const agreed = v0 === v1;

      if (agreed) {
        const target = v0;
        const other = 1 - target;
        shame[target] += 1;
        scores[other] += 2 * mult;
        scores[target] += 1 * mult;
        await window.CloudTransport.update(roomPath(currentRoomCode), {
          phase: "reveal",
          scores,
          shame,
          revealData: { agreed: true, v0, v1, target, mult }
        });
      } else {
        if (isOath) {
          shame[0] += 1;
          shame[1] += 1;
        }
        const accused = Math.random() < 0.5 ? 0 : 1;
        const excuses = prompt.defenses || ["È colpa del segnale Wi-Fi!"];
        const excuse = excuses[Math.floor(Math.random() * excuses.length)];
        await window.CloudTransport.update(roomPath(currentRoomCode), {
          phase: "defense",
          shame,
          revealData: { agreed: false, v0, v1, mult, isOath },
          defense: { accused, judge: 1 - accused, excuse, startedAt: null, verdict: null }
        });
      }
    }
  }

  // ===================== ONLINE REVEAL & SYNCED DEFENSE =====================
  function renderOnlineReveal(room) {
    const mode = room.config.mode;
    const promptId = room.queue && room.queue[room.roundIdx];
    const prompt = findPromptById(mode, promptId);
    if (!prompt) return;

    const viewKey = `rev_${room.roundIdx}_${room.phase}_${room.defense ? room.defense.startedAt : ""}`;
    const isFresh = viewKey !== lastViewKey;
    lastViewKey = viewKey;

    const p0Name = getPlayerName(room, 0);
    const p1Name = getPlayerName(room, 1);

    el("or-prompt").textContent = prompt.prompt;
    renderSabotageBar(el("or-sabotage-bar"));

    let archivePayload = null;

    if (room.shieldEvent) {
      el("or-title").textContent = "SCUDO DI MUSTA ATTIVATO!";
      el("or-grid").innerHTML = `<div class="rev-card" style="grid-column: span 2;"><div class="rev-big">🛡️ ${escapeHtml(room.shieldEvent.name)} È SCAPPATO!</div><div class="rev-sub">+1 Timbro Vergogna per fuga vigliacca.</div></div>`;
      el("or-note").textContent = "Questo round viene saltato, ma la vergogna resta negli atti.";
      window.CharacterStage.renderPortrait(el("or-portrait"), "musta", "laughing", "bounce");
      el("or-char-name").textContent = "Musta";
      el("or-char-line").textContent = `Wallahi ${room.shieldEvent.name} ha premuto scudo e ha preso paura! Coniglio certificato!`;
      el("or-defense-box").classList.add("hidden");
      if (isFresh) window.CharacterStage.fireStamp("CONIGLIO!");
    } else if (mode === "infame" && room.revealData) {
      const rd = room.revealData;
      el("or-title").textContent = "RIVELAZIONE LIVE SIMULTANEA";
      el("or-grid").innerHTML = `
        <div class="rev-card">
          <div class="rev-player">${escapeHtml(p0Name)}</div>
          <div class="rev-big">${rd.a0}${escapeHtml(prompt.unit)}</div>
          <div class="rev-sub">Infamità: ${rd.inf0}%</div>
          <div class="rev-bet">Scommessa su ${escapeHtml(p1Name)}: ${rd.b0}${escapeHtml(prompt.unit)}</div>
          <div class="rev-pts">${escapeHtml(rd.r0.label)}${rd.mult > 1 ? ` ×${rd.mult}` : ""}</div>
        </div>
        <div class="rev-card">
          <div class="rev-player">${escapeHtml(p1Name)}</div>
          <div class="rev-big">${rd.a1}${escapeHtml(prompt.unit)}</div>
          <div class="rev-sub">Infamità: ${rd.inf1}%</div>
          <div class="rev-bet">Scommessa su ${escapeHtml(p0Name)}: ${rd.b1}${escapeHtml(prompt.unit)}</div>
          <div class="rev-pts">${escapeHtml(rd.r1.label)}${rd.mult > 1 ? ` ×${rd.mult}` : ""}</div>
        </div>
      `;
      const worstVal = rd.inf0 >= rd.inf1 ? rd.a0 : rd.a1;
      const worstPct = Math.max(rd.inf0, rd.inf1);
      const span = prompt.max - prompt.min;
      const rawRatio = span > 0 ? (worstVal - prompt.min) / span : 0.5;
      const tier = rawRatio <= 0.33 ? "low" : rawRatio >= 0.67 ? "high" : "mid";
      const reactObj = (prompt.reactions && prompt.reactions[tier]) || { character: "musta", expression: "laughing", sfx: "stamp", text: "Smascherati!" };

      el("or-note").textContent = `Soggetto più infame del round: ${rd.inf0 === rd.inf1 ? "Parità marcia" : rd.inf0 > rd.inf1 ? p0Name : p1Name}!`;
      window.CharacterStage.renderPortrait(el("or-portrait"), reactObj.character, reactObj.expression, "zoom");
      el("or-char-name").textContent = window.CharacterStage.getCharacter(reactObj.character).name;
      el("or-char-line").textContent = reactObj.text;
      el("or-defense-box").classList.add("hidden");

      archivePayload = {
        modeLabel: "Quanto sei Infame? (Live)",
        prompt: prompt.prompt,
        p1: p0Name, a1: `${rd.a0}${prompt.unit} (${rd.inf0}% infamità)`,
        p2: p1Name, a2: `${rd.a1}${prompt.unit} (${rd.inf1}% infamità)`,
        roast: reactObj.text
      };

      if (isFresh) {
        window.GarghirAudio.play(reactObj.sfx || "stamp");
        if (worstPct >= 75) window.CharacterStage.fireStamp("INFAME!");
      }
    } else if (mode === "garghir" && room.revealData) {
      const rd = room.revealData;
      el("or-title").textContent = rd.agreed ? "VERDETTO UNANIME!" : "SCONTRO FRONTALE!";
      el("or-grid").innerHTML = `
        <div class="rev-card">
          <div class="rev-player">${escapeHtml(p0Name)} ha votato</div>
          <div class="rev-big">${escapeHtml(getPlayerName(room, rd.v0))}</div>
        </div>
        <div class="rev-card">
          <div class="rev-player">${escapeHtml(p1Name)} ha votato</div>
          <div class="rev-big">${escapeHtml(getPlayerName(room, rd.v1))}</div>
        </div>
      `;

      if (rd.agreed) {
        const tName = getPlayerName(room, rd.target);
        const reactObj = (prompt.reactions && prompt.reactions.agree) || { character: "sciura", expression: "angry", sfx: "stamp", text: "{target} colpevole!" };
        const line = reactObj.text.split("{target}").join(tName);
        el("or-note").textContent = `🎯 Unanimità su ${tName}! +1 Timbro Vergogna!`;
        window.CharacterStage.renderPortrait(el("or-portrait"), reactObj.character, reactObj.expression, "shake");
        el("or-char-name").textContent = window.CharacterStage.getCharacter(reactObj.character).name;
        el("or-char-line").textContent = line;
        el("or-defense-box").classList.add("hidden");

        archivePayload = {
          modeLabel: "Chi è più Garghir? (Live)",
          prompt: prompt.prompt,
          p1: p0Name, a1: `Ha votato ${getPlayerName(room, rd.v0)}`,
          p2: p1Name, a2: `Ha votato ${getPlayerName(room, rd.v1)}`,
          roast: line
        };
        if (isFresh) window.CharacterStage.fireStamp("COLPEVOLE!");
      } else if (room.defense) {
        const def = room.defense;
        const accName = getPlayerName(room, def.accused);
        const judName = getPlayerName(room, def.judge);
        const reactObj = (prompt.reactions && prompt.reactions.split) || { character: "musta", expression: "mischievous", sfx: "sting", text: "Difesa d'ufficio!" };

        el("or-note").textContent = `⚖️ ${accName} deve difendere questa scusa (a voce o vocale) e ${judName} giudica!`;
        window.CharacterStage.renderPortrait(el("or-portrait"), reactObj.character, reactObj.expression, "tilt");
        el("or-char-name").textContent = window.CharacterStage.getCharacter(reactObj.character).name;
        el("or-char-line").textContent = reactObj.text;

        el("or-defense-box").classList.remove("hidden");
        el("or-def-excuse").textContent = `“${def.excuse}”`;

        const isJudge = mySlot === def.judge;
        el("or-def-judge-btns").classList.toggle("hidden", !isJudge);
        el("or-def-wait-judge").classList.toggle("hidden", isJudge);
        el("or-def-wait-judge").textContent = `⏳ Tocca a ${judName} emettere il verdetto dopo la tua difesa!`;

        if (isFresh) {
          startOnlineTimer(15, el("or-def-timer-wrap"), el("or-def-timer-bar"), el("or-def-timer-label"), "DIFESA D'UFFICIO");
          window.GarghirAudio.play("sting");
        }

        el("btn-or-def-pass").onclick = () => resolveOnlineDefense(room, true);
        el("btn-or-def-fail").onclick = () => resolveOnlineDefense(room, false);

        archivePayload = {
          modeLabel: "Chi è più Garghir? (Difesa)",
          prompt: prompt.prompt,
          p1: p0Name, a1: `Ha votato ${getPlayerName(room, rd.v0)}`,
          p2: p1Name, a2: `Ha votato ${getPlayerName(room, rd.v1)}`,
          roast: `Scusa di ${accName}: "${def.excuse}"`
        };
      }
    }

    // Pin to Archive button
    const pinBtn = el("btn-or-archive");
    pinBtn.disabled = false;
    pinBtn.textContent = "📌 Salva nell'Archivio";
    pinBtn.onclick = async () => {
      if (!archivePayload) return;
      pinBtn.disabled = true;
      await window.GarghirArchive.pinEntry(archivePayload);
      pinBtn.textContent = "✅ Salvato nell'Archivio!";
    };

    // Host next round button (only shown when not in active defense)
    const nextWrap = el("or-next-wrap");
    if (room.phase === "defense") {
      nextWrap.classList.add("hidden");
    } else {
      nextWrap.classList.remove("hidden");
      const nextBtn = el("btn-or-next");
      const waitNext = el("or-wait-next");
      if (mySlot === 0) {
        nextBtn.classList.remove("hidden");
        waitNext.classList.add("hidden");
        nextBtn.textContent = room.roundIdx + 1 >= room.queue.length ? "VEDI REFERTO FINALE 🏆" : "PROSSIMO ROUND →";
        nextBtn.onclick = () => hostAdvanceRound(room);
      } else {
        nextBtn.classList.add("hidden");
        waitNext.classList.remove("hidden");
        waitNext.textContent = `⏳ In attesa che ${p0Name} passi al prossimo round…`;
      }
    }

    deps.showView("online-reveal");
  }

  async function resolveOnlineDefense(room, passed) {
    clearTimer();
    const def = room.defense;
    const mult = (room.revealData && room.revealData.mult) || 1;
    const scores = (room.scores || [0, 0]).slice();
    const shame = (room.shame || [0, 0]).slice();

    if (passed) {
      scores[def.accused] += 2 * mult;
      window.GarghirAudio.play("win");
    } else {
      scores[def.judge] += 2 * mult;
      shame[def.accused] += 1;
      window.GarghirAudio.play("buzzer");
    }

    // Advance immediately to next round or summary
    const nextIdx = room.roundIdx + 1;
    if (nextIdx >= room.queue.length) {
      await window.CloudTransport.update(roomPath(currentRoomCode), {
        phase: "summary",
        scores,
        shame,
        defense: null
      });
    } else {
      const nextMod = pickOnlineModifier(room.config.mode);
      await window.CloudTransport.update(roomPath(currentRoomCode), {
        phase: "playing",
        scores,
        shame,
        roundIdx: nextIdx,
        modifierId: nextMod ? nextMod.id : null,
        submissions: {},
        revealData: null,
        defense: null,
        shieldEvent: null
      });
    }
  }

  function pickOnlineModifier(mode) {
    const chance = (deps.config.gameplay && deps.config.gameplay.modifierChance) ?? 0.45;
    if (Math.random() > chance) return null;
    const eligible = (deps.modifiers || []).filter((m) => !Array.isArray(m.appliesTo) || m.appliesTo.includes(mode));
    if (eligible.length === 0) return null;
    return eligible[Math.floor(Math.random() * eligible.length)];
  }

  async function hostAdvanceRound(room) {
    clearTimer();
    window.GarghirAudio.play("pop");
    const nextIdx = room.roundIdx + 1;
    if (nextIdx >= room.queue.length) {
      await window.CloudTransport.update(roomPath(currentRoomCode), { phase: "summary" });
      return;
    }
    const nextMod = pickOnlineModifier(room.config.mode);
    await window.CloudTransport.update(roomPath(currentRoomCode), {
      phase: "playing",
      roundIdx: nextIdx,
      modifierId: nextMod ? nextMod.id : null,
      submissions: {},
      revealData: null,
      defense: null,
      shieldEvent: null
    });
  }

  // ===================== ONLINE SUMMARY =====================
  function renderOnlineSummary(room) {
    clearTimer();
    const viewKey = `sum_${room.caseId}`;
    const isFresh = viewKey !== lastViewKey;
    lastViewKey = viewKey;

    const p0 = getPlayerName(room, 0);
    const p1 = getPlayerName(room, 1);
    const s0 = room.scores[0];
    const s1 = room.scores[1];
    const tie = s0 === s1;
    const winnerIdx = tie ? -1 : s0 > s1 ? 0 : 1;
    const winnerLabel = tie ? "Parità Clamorosa" : winnerIdx === 0 ? p0 : p1;

    const avg0 = room.infamiaCounts[0] > 0 ? Math.round(room.infamiaSums[0] / room.infamiaCounts[0]) : null;
    const avg1 = room.infamiaCounts[1] > 0 ? Math.round(room.infamiaSums[1] / room.infamiaCounts[1]) : null;

    el("os-case").textContent = `REFERTO LIVE · ${room.caseId || "GM-LIVE"} · STANZA ${room.code}`;
    el("os-winner").textContent = tie ? "PARITÀ DE FOLLIA!" : `CAMPIONE: ${winnerLabel.toUpperCase()}`;
    el("os-grid").innerHTML = `
      <div class="rev-card ${winnerIdx === 0 ? "is-winner" : ""}">
        <div class="rev-player">${escapeHtml(p0)}</div>
        <div class="rev-big">${s0} PT</div>
        <div class="rev-sub">Timbri Vergogna: ${room.shame[0]}</div>
        ${avg0 !== null ? `<div class="rev-bet">Infamità media: <strong>${avg0}%</strong></div>` : ""}
      </div>
      <div class="rev-card ${winnerIdx === 1 ? "is-winner" : ""}">
        <div class="rev-player">${escapeHtml(p1)}</div>
        <div class="rev-big">${s1} PT</div>
        <div class="rev-sub">Timbri Vergogna: ${room.shame[1]}</div>
        ${avg1 !== null ? `<div class="rev-bet">Infamità media: <strong>${avg1}%</strong></div>` : ""}
      </div>
    `;

    window.CharacterStage.renderPortrait(el("os-portrait"), tie ? "musta" : "sciura", tie ? "laughing" : "celebrating", "bounce");
    el("os-quote").textContent = tie
      ? "Wallahi pari! Siete tutti e due stesso livello di pazzia, fate rivincita subito!"
      : `Brav ${winnerLabel}, ma ricòrdet ben: TE SE SEMPER ON GARGHIR!`;

    el("btn-os-rematch").classList.toggle("hidden", mySlot !== 0);
    el("btn-os-rematch").onclick = async () => {
      await window.CloudTransport.update(roomPath(currentRoomCode), { phase: "lobby" });
    };

    if (isFresh) {
      window.GarghirAudio.play("win");
      window.CharacterStage.launchConfetti(32);
      if (mySlot === 0 && !room.recorded) {
        window.CloudTransport.update(roomPath(currentRoomCode), { recorded: true });
        window.GarghirArchive.recordMatchResult({
          caseId: room.caseId,
          mode: room.config.mode,
          online: true,
          players: [p0, p1],
          scores: [s0, s1],
          shame: room.shame,
          infamiaAvg: [avg0, avg1],
          winnerIdx,
          winnerLabel
        });
      }
    }

    deps.showView("online-summary");
  }

  function wireEvents() {
    el("btn-online-back").addEventListener("click", () => {
      leaveRoom();
      window.GarghirAudio.play("pop");
      deps.showView("home");
    });
    el("btn-online-create").addEventListener("click", createRoom);
    el("btn-online-join").addEventListener("click", joinRoom);
    el("btn-online-fb-help").addEventListener("click", () => {
      window.GarghirAudio.play("pop");
      el("firebase-help-modal").classList.remove("hidden");
    });
    el("btn-fb-help-close").addEventListener("click", () => {
      el("firebase-help-modal").classList.add("hidden");
    });

    el("btn-rl-leave").addEventListener("click", () => {
      leaveRoom();
      window.GarghirAudio.play("pop");
      window.GarghirRouter.applyQueryToUrl("");
      deps.showView("online");
    });

    el("btn-rl-copy").addEventListener("click", async () => {
      if (!currentRoomCode) return;
      const url = getRoomUrl(currentRoomCode);
      try {
        await navigator.clipboard.writeText(url);
        el("rl-copy-msg").textContent = `✅ Link copiato! Incollalo su WhatsApp o in una seconda scheda.`;
      } catch (_) {
        el("rl-copy-msg").textContent = url;
      }
      window.GarghirAudio.play("pop");
    });

    el("btn-rl-whatsapp").addEventListener("click", () => {
      if (!currentRoomCode) return;
      const url = getRoomUrl(currentRoomCode);
      const txt = `🔥 Entra nella mia stanza GARGHIROVERSE (${currentRoomCode})! Vediamo chi è più infame: ${url}`;
      window.open("https://wa.me/?text=" + encodeURIComponent(txt), "_blank");
    });

    document.querySelectorAll("[data-rl-mode]").forEach((btn) => {
      btn.addEventListener("click", () => {
        lobbyConfig.mode = btn.getAttribute("data-rl-mode");
        window.GarghirAudio.play("pop");
        updateHostConfig();
      });
    });

    document.querySelectorAll("[data-rl-rounds]").forEach((btn) => {
      btn.addEventListener("click", () => {
        lobbyConfig.rounds = Number(btn.getAttribute("data-rl-rounds"));
        window.GarghirAudio.play("pop");
        updateHostConfig();
      });
    });

    document.querySelectorAll("[data-rl-spice]").forEach((btn) => {
      btn.addEventListener("click", () => {
        lobbyConfig.spiceMax = Number(btn.getAttribute("data-rl-spice"));
        window.GarghirAudio.play("pop");
        updateHostConfig();
      });
    });

    el("btn-rl-start").addEventListener("click", hostStartMatch);
    el("btn-og-leave").addEventListener("click", () => {
      leaveRoom();
      window.GarghirAudio.play("pop");
      deps.showView("home");
    });
    el("btn-os-home").addEventListener("click", () => {
      leaveRoom();
      window.GarghirAudio.play("pop");
      deps.showView("home");
    });
    el("btn-os-archive").addEventListener("click", () => {
      leaveRoom();
      window.GarghirAudio.play("pop");
      window.GarghirArchive.open();
    });
  }

  return { init, openHub, leaveRoom };
})();
