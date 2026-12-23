/**
 * GARGHIROVERSE 2.0 — Milestone 2 Game Engine
 * Gestisce:
 *  - Lobby (scelta modalità, nomi, round, Livello Piccantezza, mazzi attivi, Aggiungi al volo)
 *  - Mode 1: Quanto sei Infame? (slider segreto + scommessa + rivelazione simultanea + Indice Infamità)
 *  - Mode 2: Chi è più Garghir? (voto cieco + 15s Difesa d'Ufficio + timbro unanime)
 *  - Imprevisti dell'Istituto (Doppia Infamità, Specchio, Sotto Giuramento, Turbo Ansia)
 *  - Scudo di Musta (1 utilizzo per giocatore per partita)
 *  - Smart No-Repeat Deck Engine (zero ripetizioni!)
 *  - Certificato Finale pronto da screenshottare
 */
window.GameEngine = (function () {
  let deps = null;
  let activeTimerId = null;

  const session = {
    mode: "infame",
    roundsTotal: 5,
    spiceMax: 3,
    activeDecks: new Set(["amici", "corna", "senza_filtri", "privato"]),
    players: ["Giocatore 1", "Giocatore 2"],
    scores: [0, 0],
    shame: [0, 0],
    infamiaSums: [0, 0],
    infamiaCounts: [0, 0],
    shieldsUsed: [false, false],
    currentRound: 0,
    roundQueue: [],
    currentPrompt: null,
    currentModifier: null,
    turnPlayer: 0,
    infamePicks: [null, null],
    garghirVotes: [null, null],
    defenseTarget: 0,
    defenseExcuse: "",
    reshuffledNotice: false,
    verdictPendingReaction: null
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

  function shuffle(arr) {
    const out = arr.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }

  function escapeHtml(str) {
    return String(str || "")
      .split("&").join("&amp;")
      .split("<").join("&lt;")
      .split(">").join("&gt;")
      .split('"').join("&quot;");
  }

  function getMergedPool(mode) {
    const base = mode === "garghir" ? deps.promptsGarghir : deps.promptsInfame;
    const custom = window.GarghirStorage.getCustomPrompts(mode);
    return base.concat(custom);
  }

  function getFilteredPool(mode) {
    return getMergedPool(mode).filter((p) => {
      const inDeck = session.activeDecks.has(p.deck);
      const inSpice = (p.spice || 1) <= session.spiceMax;
      return inDeck && inSpice;
    });
  }

  function getPoolStats(mode) {
    const filtered = getFilteredPool(mode);
    const seen = new Set(window.GarghirStorage.getSeenIds(mode));
    const unseen = filtered.filter((p) => !seen.has(p.id)).length;
    return { total: filtered.length, unseen };
  }

  function pickRoundPrompts(mode, count) {
    const filtered = getFilteredPool(mode);
    if (filtered.length === 0) return [];
    let seen = new Set(window.GarghirStorage.getSeenIds(mode));
    let unseen = filtered.filter((p) => !seen.has(p.id));
    session.reshuffledNotice = false;

    if (unseen.length < count) {
      // Rimescola SOLO le carte del filtro corrente quando stanno per finire
      const pickedFirst = shuffle(unseen);
      const needed = count - pickedFirst.length;
      const alreadyPickedIds = new Set(pickedFirst.map((p) => p.id));
      window.GarghirStorage.clearSeenIdsOnly(
        mode,
        filtered.map((p) => p.id)
      );
      if (unseen.length === 0) {
        session.reshuffledNotice = true;
      }
      const refillPool = shuffle(filtered.filter((p) => !alreadyPickedIds.has(p.id)));
      const combined = pickedFirst.concat(refillPool.slice(0, needed));
      return combined.slice(0, Math.min(count, filtered.length));
    }

    return shuffle(unseen).slice(0, count);
  }

  function maybePickModifier(mode) {
    const chance = (deps.config.gameplay && deps.config.gameplay.modifierChance) ?? 0.45;
    if (session.currentRound === 0 || Math.random() > chance) return null;
    const eligible = (deps.modifiers || []).filter((m) => {
      if (!Array.isArray(m.appliesTo)) return true;
      return m.appliesTo.includes(mode);
    });
    if (eligible.length === 0) return null;
    return eligible[Math.floor(Math.random() * eligible.length)];
  }

  function init(dependencies) {
    deps = dependencies;
    const saved = window.GarghirStorage.getPlayers();
    session.players = [saved.p1, saved.p2];
    if (deps.config.gameplay && deps.config.gameplay.defaultRounds) {
      session.roundsTotal = deps.config.gameplay.defaultRounds;
    }
    wireLobbyEvents();
    wireGameEvents();
  }

  function openLobby(options = {}) {
    clearTimer();
    if (options.mode === "infame" || options.mode === "garghir") {
      session.mode = options.mode;
    }
    if (options.onlyDeck) {
      session.activeDecks = new Set([options.onlyDeck]);
      // Assicura che anche carte 18+ siano visibili se è il coaster 18+
      if (options.onlyDeck === "senza_filtri") {
        session.spiceMax = 3;
      }
    } else if (session.activeDecks.size === 0) {
      session.activeDecks = new Set(["amici", "corna", "senza_filtri", "privato"]);
    }

    el("input-p1").value = session.players[0];
    el("input-p2").value = session.players[1];
    renderLobby();
    deps.showView("lobby");
  }

  function renderLobby() {
    // Mode pills
    document.querySelectorAll("[data-lobby-mode]").forEach((btn) => {
      btn.classList.toggle("is-selected", btn.getAttribute("data-lobby-mode") === session.mode);
    });

    // Rounds pills
    document.querySelectorAll("[data-lobby-rounds]").forEach((btn) => {
      btn.classList.toggle("is-selected", Number(btn.getAttribute("data-lobby-rounds")) === session.roundsTotal);
    });

    // Spice selector
    const spiceContainer = el("lobby-spice-grid");
    spiceContainer.innerHTML = "";
    (deps.decksData.spiceLevels || []).forEach((s) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "spice-btn" + (session.spiceMax === s.level ? " is-selected" : "");
      btn.innerHTML = `<span>${s.emoji}</span><strong>${escapeHtml(s.label)}</strong><small>${escapeHtml(s.desc)}</small>`;
      btn.addEventListener("click", () => {
        session.spiceMax = s.level;
        window.GarghirAudio.play("pop");
        renderLobby();
      });
      spiceContainer.appendChild(btn);
    });

    // Deck toggles
    const deckContainer = el("lobby-deck-grid");
    deckContainer.innerHTML = "";
    (deps.decksData.decks || []).forEach((d) => {
      const active = session.activeDecks.has(d.id);
      const count = getMergedPool(session.mode).filter(
        (p) => p.deck === d.id && (p.spice || 1) <= session.spiceMax
      ).length;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "deck-card" + (active ? " is-active" : "");
      btn.style.setProperty("--deck-accent", d.color || "#00F076");
      btn.innerHTML = `
        <span class="deck-top"><span>${d.emoji} ${escapeHtml(d.label)}</span><span class="deck-count">${count}</span></span>
        <span class="deck-desc">${escapeHtml(d.description)}</span>
      `;
      btn.addEventListener("click", () => {
        if (session.activeDecks.has(d.id)) {
          if (session.activeDecks.size > 1) session.activeDecks.delete(d.id);
        } else {
          session.activeDecks.add(d.id);
        }
        window.GarghirAudio.play("pop");
        renderLobby();
      });
      deckContainer.appendChild(btn);
    });

    // Pool summary & start button state
    const stats = getPoolStats(session.mode);
    const customCount = window.GarghirStorage.getCustomPrompts(session.mode).length;
    el("lobby-pool-info").textContent =
      `Carte disponibili: ${stats.total} (${stats.unseen} mai viste${customCount ? ` · ${customCount} custom` : ""})`;
    const startBtn = el("btn-start-match");
    startBtn.disabled = stats.total === 0;
    startBtn.textContent = stats.total === 0
      ? "Nessuna carta in questo filtro"
      : `INIZIA SFIDA (${Math.min(session.roundsTotal, stats.total)} ROUND) →`;

    // Local stats preview
    const localStats = window.GarghirStorage.getLocalStats();
    const statsEl = el("lobby-local-stats");
    if (localStats.matches > 0) {
      statsEl.textContent = `Partite salvate su questo telefono: ${localStats.matches} · Ultimo campione: ${localStats.lastWinner}`;
      statsEl.classList.remove("hidden");
    } else {
      statsEl.classList.add("hidden");
    }
  }

  function startMatch() {
    clearTimer();
    const p1 = (el("input-p1").value || "Giocatore 1").trim().slice(0, 18);
    const p2 = (el("input-p2").value || "Giocatore 2").trim().slice(0, 18);
    session.players = [p1, p2];
    window.GarghirStorage.savePlayers(p1, p2);

    const queue = pickRoundPrompts(session.mode, session.roundsTotal);
    if (queue.length === 0) {
      window.GarghirAudio.play("buzzer");
      return;
    }

    session.roundQueue = queue;
    session.roundsTotal = queue.length;
    session.scores = [0, 0];
    session.shame = [0, 0];
    session.infamiaSums = [0, 0];
    session.infamiaCounts = [0, 0];
    session.shieldsUsed = [false, false];
    session.currentRound = 0;

    window.GarghirAudio.play("sting");
    if (session.reshuffledNotice) {
      window.CharacterStage.showReactionQueue(
        [
          {
            character: "musta",
            expression: "celebrating",
            animation: "bounce",
            sfx: "chime",
            text: "Wallahi avete finito tutte carte nuove ya habibi! Ho rimescolato mazzo da capo, yalla!"
          }
        ],
        beginRound
      );
    } else {
      beginRound();
    }
  }

  function updateScoreboardHeader() {
    const roundTxt = `ROUND ${session.currentRound + 1}/${session.roundsTotal}`;
    el("hud-round").textContent = roundTxt;
    el("hud-mode").textContent = session.mode === "garghir" ? "CHI È PIÙ GARGHIR?" : "QUANTO SEI INFAME?";
    el("hud-p1-name").textContent = session.players[0];
    el("hud-p1-score").textContent = `${session.scores[0]} pt`;
    el("hud-p2-name").textContent = session.players[1];
    el("hud-p2-score").textContent = `${session.scores[1]} pt`;
    el("gar-hud-round").textContent = roundTxt;
    el("gar-hud-p1-name").textContent = session.players[0];
    el("gar-hud-p1-score").textContent = `${session.scores[0]} pt`;
    el("gar-hud-p2-name").textContent = session.players[1];
    el("gar-hud-p2-score").textContent = `${session.scores[1]} pt`;
  }

  function renderModifierBanner(containerEl) {
    const mod = session.currentModifier;
    if (!mod) {
      containerEl.classList.add("hidden");
      containerEl.innerHTML = "";
      return;
    }
    containerEl.style.setProperty("--mod-color", mod.color || "#FFC845");
    containerEl.innerHTML = `
      <span class="mod-badge">${mod.emoji} IMPREVISTO: ${escapeHtml(mod.title)}</span>
      <span class="mod-rule">${escapeHtml(mod.rule)}</span>
    `;
    containerEl.classList.remove("hidden");
  }

  function beginRound() {
    clearTimer();
    if (session.currentRound >= session.roundQueue.length) {
      showSummary();
      return;
    }
    session.currentPrompt = session.roundQueue[session.currentRound];
    session.currentModifier = maybePickModifier(session.mode);
    session.infamePicks = [null, null];
    session.garghirVotes = [null, null];
    session.turnPlayer = 0;

    window.GarghirStorage.markSeen(session.mode, session.currentPrompt.id);
    updateScoreboardHeader();

    const startTurn = () => {
      if (session.mode === "infame") {
        showInfameTurn(0);
      } else {
        showGarghirTurn(0);
      }
    };

    if (session.currentModifier) {
      const m = session.currentModifier;
      window.CharacterStage.showReactionQueue(
        [
          {
            character: m.character || "sciura",
            expression: m.expression || "shocked",
            animation: "zoom",
            sfx: m.sfx || "siren",
            text: `IMPREVISTO! ${m.title} — ${m.rule}`
          }
        ],
        startTurn
      );
    } else {
      startTurn();
    }
  }

  function startTurboTimerIfNeeded(timerWrapEl, timerBarEl, timerLabelEl) {
    clearTimer();
    if (!session.currentModifier || !session.currentModifier.timerSeconds) {
      timerWrapEl.classList.add("hidden");
      return;
    }
    const total = session.currentModifier.timerSeconds;
    let remaining = total;
    timerWrapEl.classList.remove("hidden");
    timerBarEl.style.width = "100%";
    timerLabelEl.textContent = `TURBO ANSIA: ${remaining}s`;

    activeTimerId = setInterval(() => {
      remaining -= 1;
      const pct = Math.max(0, (remaining / total) * 100);
      timerBarEl.style.width = `${pct}%`;
      if (remaining > 0) {
        timerLabelEl.textContent = `TURBO ANSIA: ${remaining}s`;
        if (remaining <= 3) window.GarghirAudio.play("tick");
      } else {
        clearTimer();
        timerLabelEl.textContent = "TEMPO SCADUTO! SBRIGATI!";
        window.GarghirAudio.play("buzzer");
        window.CharacterStage.fireStamp("LENTO!");
      }
    }, 1000);
  }

  function showPassCurtain(nextPlayerIdx, callback) {
    clearTimer();
    const nextName = session.players[nextPlayerIdx];
    const otherName = session.players[1 - nextPlayerIdx];
    el("pass-next-name").textContent = nextName;
    el("pass-hint").textContent = `${otherName}, gira la faccia e non sbirciare!`;
    window.CharacterStage.renderPortrait(el("pass-portrait"), "musta", "suspicious", "tilt");
    el("btn-pass-ready").onclick = () => {
      window.GarghirAudio.play("pop");
      callback();
    };
    deps.showView("pass");
  }


  function bindOfflineArchivePin(payload) {
    const btn = el("btn-rev-archive");
    if (!btn) return;
    btn.disabled = false;
    btn.textContent = "📌 Salva nell'Archivio";
    btn.onclick = async () => {
      btn.disabled = true;
      await window.GarghirArchive.pinEntry(payload);
      btn.textContent = "✅ Salvato nell'Archivio!";
    };
  }

  function deckBadgeText(deckId) {
    const d = (deps.decksData.decks || []).find((x) => x.id === deckId);
    return d ? `${d.emoji} ${d.label}` : deckId;
  }

  function handleShieldClick(playerIdx) {
    if (session.shieldsUsed[playerIdx]) return;
    clearTimer();
    session.shieldsUsed[playerIdx] = true;
    session.shame[playerIdx] += 1;
    window.CharacterStage.fireStamp("CONIGLIO!");
    window.CharacterStage.showReactionQueue(
      [
        {
          character: "musta",
          expression: "laughing",
          animation: "bounce",
          sfx: "buzzer",
          text: `${session.players[playerIdx]} ha premuto SCUDO DI MUSTA per scappare! Wallahi che coniglio, +1 Vergogna e passiamo avanti!`
        }
      ],
      () => {
        session.currentRound += 1;
        beginRound();
      }
    );
  }

  // ===================== MODE 1: QUANTO SEI INFAME? =====================
  function showInfameTurn(playerIdx) {
    session.turnPlayer = playerIdx;
    const p = session.currentPrompt;
    const playerName = session.players[playerIdx];
    const otherName = session.players[1 - playerIdx];
    const isMirror = session.currentModifier && session.currentModifier.id === "specchio";

    el("inf-turn-pill").textContent = `TURNO DI ${playerName.toUpperCase()}`;
    el("inf-deck-pill").textContent = deckBadgeText(p.deck);
    el("inf-prompt-text").textContent = p.prompt;
    renderModifierBanner(el("inf-mod-banner"));

    el("inf-self-label").textContent = isMirror
      ? `SPECCHIO: cosa risponderebbe ${otherName}?`
      : `La TUA risposta segreta (${playerName})`;
    el("inf-bet-label").textContent = isMirror
      ? `E tu che valore reale diresti per te?`
      : `Scommetti: cosa sceglierà ${otherName}?`;

    const selfSlider = el("inf-self-slider");
    const betSlider = el("inf-bet-slider");
    [selfSlider, betSlider].forEach((sl) => {
      sl.min = p.min;
      sl.max = p.max;
      sl.step = p.step;
      sl.value = p.defaultVal;
    });

    el("inf-low-label").textContent = p.lowLabel || `${p.min}${p.unit}`;
    el("inf-high-label").textContent = p.highLabel || `${p.max}${p.unit}`;

    const syncLabels = () => {
      el("inf-self-val").textContent = `${selfSlider.value}${p.unit}`;
      el("inf-bet-val").textContent = `${betSlider.value}${p.unit}`;
    };
    selfSlider.oninput = syncLabels;
    betSlider.oninput = syncLabels;
    syncLabels();

    const shieldBtn = el("btn-inf-shield");
    shieldBtn.disabled = session.shieldsUsed[playerIdx];
    shieldBtn.textContent = session.shieldsUsed[playerIdx]
      ? "Scudo già usato"
      : "🛡️ Scudo di Musta (salta)";
    shieldBtn.onclick = () => handleShieldClick(playerIdx);

    el("btn-inf-lock").textContent =
      playerIdx === 0 ? `BLOCCA & PASSA A ${otherName.toUpperCase()}` : "BLOCCA & RIVELA TUTTO!";
    el("btn-inf-lock").onclick = () => {
      clearTimer();
      window.GarghirAudio.play("stamp");
      session.infamePicks[playerIdx] = {
        self: Number(selfSlider.value),
        bet: Number(betSlider.value)
      };
      if (playerIdx === 0) {
        showPassCurtain(1, () => showInfameTurn(1));
      } else {
        revealInfameRound();
      }
    };

    deps.showView("infame");
    startTurboTimerIfNeeded(el("inf-timer-wrap"), el("inf-timer-bar"), el("inf-timer-label"));
  }

  function scoreBet(guess, actual, span) {
    if (span <= 0) return { pts: 0, label: "—", diffPct: 0 };
    const diffPct = (Math.abs(guess - actual) / span) * 100;
    if (diffPct <= 6) return { pts: 3, label: "CHIRURGICO! (+3)", diffPct };
    if (diffPct <= 16) return { pts: 2, label: "Quasi preso (+2)", diffPct };
    if (diffPct <= 28) return { pts: 1, label: "Ci sei vicino (+1)", diffPct };
    return { pts: 0, label: "Completamente fuori (0)", diffPct };
  }

  function computeInfamiaPct(val, prompt) {
    const span = prompt.max - prompt.min;
    if (span <= 0) return 50;
    const raw = (val - prompt.min) / span;
    const pct = prompt.invertInfamia ? (1 - raw) * 100 : raw * 100;
    return Math.round(Math.max(0, Math.min(100, pct)));
  }

  function revealInfameRound() {
    clearTimer();
    const p = session.currentPrompt;
    const span = p.max - p.min;
    const isMirror = session.currentModifier && session.currentModifier.id === "specchio";
    const isOath = session.currentModifier && session.currentModifier.id === "giuramento";
    const mult = (session.currentModifier && session.currentModifier.pointMultiplier) || 1;

    // Se modalità specchio: self di P0 è la predizione su P1, bet di P0 è la risposta vera di P0!
    const actual0 = isMirror ? session.infamePicks[0].bet : session.infamePicks[0].self;
    const actual1 = isMirror ? session.infamePicks[1].bet : session.infamePicks[1].self;
    const bet0on1 = isMirror ? session.infamePicks[0].self : session.infamePicks[0].bet;
    const bet1on0 = isMirror ? session.infamePicks[1].self : session.infamePicks[1].bet;

    const r0 = scoreBet(bet0on1, actual1, span);
    const r1 = scoreBet(bet1on0, actual0, span);

    const pts0 = r0.pts * mult;
    const pts1 = r1.pts * mult;
    session.scores[0] += pts0;
    session.scores[1] += pts1;

    const inf0 = computeInfamiaPct(actual0, p);
    const inf1 = computeInfamiaPct(actual1, p);
    session.infamiaSums[0] += inf0;
    session.infamiaCounts[0] += 1;
    session.infamiaSums[1] += inf1;
    session.infamiaCounts[1] += 1;

    let extraNote = "";
    if (isOath && Math.abs(inf0 - inf1) <= 10) {
      session.shame[0] += 1;
      session.shame[1] += 1;
      extraNote = "⚖️ SOTTO GIURAMENTO: risposte troppo simili da codardi! +1 Vergogna a entrambi!";
    } else if (mult > 1) {
      extraNote = `💣 DOPPIA INFAMITÀ attiva: tutti i punti sono moltiplicati ×${mult}!`;
    }

    // Reazione basata sul picco di infamità della coppia
    const worstVal = inf0 >= inf1 ? actual0 : actual1;
    const worstPct = Math.max(inf0, inf1);
    const tierKey = worstPct >= 67 ? "high" : worstPct >= 34 ? "mid" : "low";
    // Nota: nei prompt con invertInfamia, la reaction "low" corrisponde al valore numerico basso (più infame)
    const rawRatio = span > 0 ? (worstVal - p.min) / span : 0.5;
    const reactionTier = rawRatio <= 0.33 ? "low" : rawRatio >= 0.67 ? "high" : "mid";
    const reactObj = (p.reactions && p.reactions[reactionTier]) || {
      character: "musta",
      expression: "laughing",
      sfx: "stamp",
      text: "Ecco il vero lato oscuro! Nessuno si salva."
    };

    el("rev-title").textContent = "RIVELAZIONE SIMULTANEA";
    el("rev-prompt").textContent = p.prompt;

    const p0Bar = `<div class="rev-bar-track"><div class="rev-bar-fill" style="width:${inf0}%; background:${inf0 >= 65 ? "var(--red)" : "var(--green)"};"></div></div>`;
    const p1Bar = `<div class="rev-bar-track"><div class="rev-bar-fill" style="width:${inf1}%; background:${inf1 >= 65 ? "var(--red)" : "var(--green)"};"></div></div>`;

    el("rev-grid").innerHTML = `
      <div class="rev-card">
        <div class="rev-player">${escapeHtml(session.players[0])}</div>
        <div class="rev-big">${actual0}${escapeHtml(p.unit)}</div>
        <div class="rev-sub">Infamità: ${inf0}%</div>
        ${p0Bar}
        <div class="rev-bet">Ha scommesso ${bet0on1}${escapeHtml(p.unit)} su ${escapeHtml(session.players[1])}</div>
        <div class="rev-pts">${escapeHtml(r0.label)}${mult > 1 ? ` ×${mult}` : ""}</div>
      </div>
      <div class="rev-card">
        <div class="rev-player">${escapeHtml(session.players[1])}</div>
        <div class="rev-big">${actual1}${escapeHtml(p.unit)}</div>
        <div class="rev-sub">Infamità: ${inf1}%</div>
        ${p1Bar}
        <div class="rev-bet">Ha scommesso ${bet1on0}${escapeHtml(p.unit)} su ${escapeHtml(session.players[0])}</div>
        <div class="rev-pts">${escapeHtml(r1.label)}${mult > 1 ? ` ×${mult}` : ""}</div>
      </div>
    `;

    el("rev-note").textContent = extraNote || `Soggetto più sospetto del round: ${inf0 === inf1 ? "Parità assoluta" : inf0 > inf1 ? session.players[0] : session.players[1]}!`;
    el("rev-note").classList.remove("hidden");
    el("rev-actions-standard").classList.remove("hidden");
    el("rev-defense-wrap").classList.add("hidden");

    const winnerStamp = worstPct >= 75 ? "INFAME!" : tierKey === "low" ? "SANTERELLINO?" : "SMASCHERATO!";
    window.CharacterStage.renderPortrait(el("rev-portrait"), reactObj.character, reactObj.expression, "zoom");
    el("rev-char-name").textContent = window.CharacterStage.getCharacter(reactObj.character).name;
    el("rev-char-line").textContent = reactObj.text;

    el("btn-rev-next").textContent =
      session.currentRound + 1 >= session.roundsTotal ? "VEDI VERDETTO FINALE 🏆" : "PROSSIMO ROUND →";
    el("btn-rev-next").onclick = () => {
      window.GarghirAudio.play("pop");
      session.currentRound += 1;
      beginRound();
    };

    bindOfflineArchivePin({
      modeLabel: "Quanto sei Infame?",
      prompt: p.prompt,
      p1: session.players[0], a1: `${actual0}${p.unit} (${inf0}% infamità)`,
      p2: session.players[1], a2: `${actual1}${p.unit} (${inf1}% infamità)`,
      roast: reactObj.text
    });
    deps.showView("reveal");
    window.GarghirAudio.play(reactObj.sfx || "stamp");
    if (worstPct >= 75) window.CharacterStage.fireStamp(winnerStamp);
  }

  // ===================== MODE 2: CHI È PIÙ GARGHIR? =====================
  function showGarghirTurn(playerIdx) {
    session.turnPlayer = playerIdx;
    const p = session.currentPrompt;
    const playerName = session.players[playerIdx];
    const otherName = session.players[1 - playerIdx];

    el("gar-turn-pill").textContent = `VOTO SEGRETO: ${playerName.toUpperCase()}`;
    el("gar-deck-pill").textContent = deckBadgeText(p.deck);
    el("gar-prompt-text").textContent = p.prompt;
    renderModifierBanner(el("gar-mod-banner"));

    const btn0 = el("btn-gar-vote-0");
    const btn1 = el("btn-gar-vote-1");
    btn0.innerHTML = `<span class="vote-emoji">${playerIdx === 0 ? "🙋" : "👉"}</span><strong>${escapeHtml(session.players[0])}</strong><small>${playerIdx === 0 ? "Lo ammetto, sono io" : "È colpa sua!"}</small>`;
    btn1.innerHTML = `<span class="vote-emoji">${playerIdx === 1 ? "🙋" : "👉"}</span><strong>${escapeHtml(session.players[1])}</strong><small>${playerIdx === 1 ? "Lo ammetto, sono io" : "È colpa sua!"}</small>`;

    const castVote = (targetIdx) => {
      clearTimer();
      window.GarghirAudio.play("stamp");
      session.garghirVotes[playerIdx] = targetIdx;
      if (playerIdx === 0) {
        showPassCurtain(1, () => showGarghirTurn(1));
      } else {
        revealGarghirRound();
      }
    };

    btn0.onclick = () => castVote(0);
    btn1.onclick = () => castVote(1);

    const shieldBtn = el("btn-gar-shield");
    shieldBtn.disabled = session.shieldsUsed[playerIdx];
    shieldBtn.textContent = session.shieldsUsed[playerIdx]
      ? "Scudo già usato"
      : "🛡️ Scudo di Musta (salta)";
    shieldBtn.onclick = () => handleShieldClick(playerIdx);

    deps.showView("garghir");
    startTurboTimerIfNeeded(el("gar-timer-wrap"), el("gar-timer-bar"), el("gar-timer-label"));
  }

  function revealGarghirRound() {
    clearTimer();
    const p = session.currentPrompt;
    const v0 = session.garghirVotes[0];
    const v1 = session.garghirVotes[1];
    const isOath = session.currentModifier && session.currentModifier.id === "giuramento";
    const mult = (session.currentModifier && session.currentModifier.pointMultiplier) || 1;

    const agreed = v0 === v1;
    el("rev-title").textContent = agreed ? "VERDETTO UNANIME!" : "SCONTRO FRONTALE!";
    el("rev-prompt").textContent = p.prompt;

    el("rev-grid").innerHTML = `
      <div class="rev-card">
        <div class="rev-player">${escapeHtml(session.players[0])} ha votato</div>
        <div class="rev-big">${escapeHtml(session.players[v0])}</div>
        <div class="rev-sub">${v0 === 0 ? "Autodenuncia!" : "Accusa secca"}</div>
      </div>
      <div class="rev-card">
        <div class="rev-player">${escapeHtml(session.players[1])} ha votato</div>
        <div class="rev-big">${escapeHtml(session.players[v1])}</div>
        <div class="rev-sub">${v1 === 1 ? "Autodenuncia!" : "Accusa secca"}</div>
      </div>
    `;

    if (agreed) {
      const target = v0;
      const other = 1 - target;
      session.shame[target] += 1;
      session.scores[other] += 2 * mult;
      session.scores[target] += 1 * mult; // bonus onestà se ha ammesso

      const reactObj = (p.reactions && p.reactions.agree) || {
        character: "sciura",
        expression: "angry",
        sfx: "stamp",
        text: "Verdetto unanime: {target} colpevole!"
      };
      const line = reactObj.text.split("{target}").join(session.players[target]);

      el("rev-note").textContent =
        `🎯 Unanimità su ${session.players[target]}! +${2 * mult} pt a ${session.players[other]}, +${1 * mult} pt onestà e +1 Vergogna a ${session.players[target]}.`;
      el("rev-note").classList.remove("hidden");
      el("rev-actions-standard").classList.remove("hidden");
      el("rev-defense-wrap").classList.add("hidden");

      window.CharacterStage.renderPortrait(el("rev-portrait"), reactObj.character, reactObj.expression, "shake");
      el("rev-char-name").textContent = window.CharacterStage.getCharacter(reactObj.character).name;
      el("rev-char-line").textContent = line;

      el("btn-rev-next").textContent =
        session.currentRound + 1 >= session.roundsTotal ? "VEDI VERDETTO FINALE 🏆" : "PROSSIMO ROUND →";
      el("btn-rev-next").onclick = () => {
        window.GarghirAudio.play("pop");
        session.currentRound += 1;
        beginRound();
      };

      bindOfflineArchivePin({
        modeLabel: "Chi è più Garghir?",
        prompt: p.prompt,
        p1: session.players[0], a1: `Ha votato ${session.players[v0]}`,
        p2: session.players[1], a2: `Ha votato ${session.players[v1]}`,
        roast: line
      });
      deps.showView("reveal");
      window.CharacterStage.fireStamp("COLPEVOLE!");
    } else {
      // Split vote -> 15-second Difesa d'Ufficio!
      if (isOath) {
        session.shame[0] += 1;
        session.shame[1] += 1;
      }
      const accused = Math.random() < 0.5 ? 0 : 1;
      const judge = 1 - accused;
      session.defenseTarget = accused;
      const excuses = Array.isArray(p.defenses) && p.defenses.length > 0
        ? p.defenses
        : ["È colpa del segnale Wi-Fi e della luna storta, lo giuro!"];
      session.defenseExcuse = excuses[Math.floor(Math.random() * excuses.length)];

      const reactObj = (p.reactions && p.reactions.split) || {
        character: "musta",
        expression: "mischievous",
        sfx: "sting",
        text: "Disaccordo totale! Si apre la Difesa d'Ufficio."
      };

      el("rev-note").textContent = isOath
        ? `⚖️ SOTTO GIURAMENTO: entrambi +1 Vergogna! Ora ${session.players[accused]} si difende e ${session.players[judge]} giudica.`
        : `⚖️ Nessun accordo! Estrazione tribunale: ${session.players[accused]} ha 15 secondi per difendere questa scusa davanti a ${session.players[judge]}:`;
      el("rev-note").classList.remove("hidden");

      el("rev-actions-standard").classList.add("hidden");
      el("rev-defense-wrap").classList.remove("hidden");
      el("def-excuse-text").textContent = `“${session.defenseExcuse}”`;
      el("def-judge-label").textContent = `${session.players[judge]}, emetti il verdetto dopo la difesa:`;

      const defSeconds = (deps.config.gameplay && deps.config.gameplay.defenseSeconds) || 15;
      let rem = defSeconds;
      el("def-timer-label").textContent = `DIFESA D'UFFICIO: ${rem}s`;
      el("def-timer-bar").style.width = "100%";

      el("btn-def-start").classList.remove("hidden");
      el("def-verdict-btns").classList.add("hidden");

      el("btn-def-start").onclick = () => {
        el("btn-def-start").classList.add("hidden");
        el("def-verdict-btns").classList.remove("hidden");
        window.GarghirAudio.play("sting");
        clearTimer();
        activeTimerId = setInterval(() => {
          rem -= 1;
          el("def-timer-bar").style.width = `${Math.max(0, (rem / defSeconds) * 100)}%`;
          if (rem > 0) {
            el("def-timer-label").textContent = `PARLA! ${rem}s`;
            if (rem <= 3) window.GarghirAudio.play("tick");
          } else {
            clearTimer();
            el("def-timer-label").textContent = "TEMPO SCADUTO!";
            window.GarghirAudio.play("buzzer");
          }
        }, 1000);
      };

      el("btn-def-pass").onclick = () => {
        clearTimer();
        session.scores[accused] += 2 * mult;
        window.GarghirAudio.play("win");
        window.CharacterStage.showReactionQueue(
          [
            {
              character: "musta",
              expression: "celebrating",
              animation: "bounce",
              sfx: "chime",
              text: `${session.players[accused]} se l'è cavata con faccia di cemento armato! Wallahi venditore professionista! +${2 * mult} punti!`
            }
          ],
          () => {
            session.currentRound += 1;
            beginRound();
          }
        );
      };

      el("btn-def-fail").onclick = () => {
        clearTimer();
        session.scores[judge] += 2 * mult;
        session.shame[accused] += 1;
        window.CharacterStage.fireStamp("CAZZATA!");
        window.CharacterStage.showReactionQueue(
          [
            {
              character: "sciura",
              expression: "angry",
              animation: "shake",
              sfx: "buzzer",
              text: `Balla respinta! Ostia, gnanca on fioeu de cinch ann ghe credeva! +${2 * mult} pt a ${session.players[judge]} e +1 Vergogna a ${session.players[accused]}.`
            }
          ],
          () => {
            session.currentRound += 1;
            beginRound();
          }
        );
      };

      window.CharacterStage.renderPortrait(el("rev-portrait"), reactObj.character, reactObj.expression, "tilt");
      el("rev-char-name").textContent = window.CharacterStage.getCharacter(reactObj.character).name;
      el("rev-char-line").textContent = reactObj.text;

      bindOfflineArchivePin({
        modeLabel: "Chi è più Garghir? (Difesa)",
        prompt: p.prompt,
        p1: session.players[0], a1: `Ha votato ${session.players[v0]}`,
        p2: session.players[1], a2: `Ha votato ${session.players[v1]}`,
        roast: `Scusa di ${session.players[accused]}: "${session.defenseExcuse}"`
      });
      deps.showView("reveal");
      window.GarghirAudio.play(reactObj.sfx || "sting");
    }
  }

  // ===================== SUMMARY / CERTIFICATE =====================
  function showSummary() {
    clearTimer();
    const s0 = session.scores[0];
    const s1 = session.scores[1];
    const tie = s0 === s1;
    const winnerIdx = s0 >= s1 ? 0 : 1;
    const winnerLabel = tie ? "Parità Clamorosa" : session.players[winnerIdx];

    const avg0 = session.infamiaCounts[0] > 0 ? Math.round(session.infamiaSums[0] / session.infamiaCounts[0]) : null;
    const avg1 = session.infamiaCounts[1] > 0 ? Math.round(session.infamiaSums[1] / session.infamiaCounts[1]) : null;

    const biggestSinner =
      session.mode === "infame" && avg0 !== null && avg1 !== null
        ? avg0 === avg1
          ? "Stessa pasta marcia!"
          : `${avg0 > avg1 ? session.players[0] : session.players[1]} (${Math.max(avg0, avg1)}% infamità)`
        : session.shame[0] === session.shame[1]
          ? "Vergogna condivisa!"
          : `${session.shame[0] > session.shame[1] ? session.players[0] : session.players[1]} (${Math.max(session.shame[0], session.shame[1])} timbri)`;

    const caseId = `GM-${Math.floor(100 + Math.random() * 900)}`;
    el("sum-case-id").textContent = `REFERTO UFFICIALE · ${caseId}`;
    el("sum-winner").textContent = tie ? "PARITÀ DI FOLLIA!" : `CAMPIONE: ${winnerLabel.toUpperCase()}`;
    el("sum-mode-tag").textContent = session.mode === "garghir" ? "Chi è più Garghir?" : "Quanto sei Infame?";

    el("sum-grid").innerHTML = `
      <div class="rev-card ${!tie && winnerIdx === 0 ? "is-winner" : ""}">
        <div class="rev-player">${escapeHtml(session.players[0])}</div>
        <div class="rev-big">${s0} PT</div>
        <div class="rev-sub">Timbri Vergogna: ${session.shame[0]}</div>
        ${avg0 !== null ? `<div class="rev-bet">Indice Infamità: <strong>${avg0}%</strong></div>` : ""}
      </div>
      <div class="rev-card ${!tie && winnerIdx === 1 ? "is-winner" : ""}">
        <div class="rev-player">${escapeHtml(session.players[1])}</div>
        <div class="rev-big">${s1} PT</div>
        <div class="rev-sub">Timbri Vergogna: ${session.shame[1]}</div>
        ${avg1 !== null ? `<div class="rev-bet">Indice Infamità: <strong>${avg1}%</strong></div>` : ""}
      </div>
    `;

    el("sum-verdict").textContent = `Soggetto più pericoloso: ${biggestSinner}. Fai uno screenshot di questa scheda e buttala nel gruppo WhatsApp!`;

    const charId = tie ? "musta" : "sciura";
    const exprId = tie ? "laughing" : "celebrating";
    window.CharacterStage.renderPortrait(el("sum-portrait"), charId, exprId, "bounce");
    el("sum-char-quote").textContent = tie
      ? "Wallahi pari! Siete stessa pasta marcia tutti e due, yalla fate rivincita!"
      : `Brav ${winnerLabel}, ma ricòrdet ben: TE SE SEMPER ON GARGHIR!`;

    window.GarghirStorage.recordMatch({
      caseId,
      date: new Date().toLocaleDateString("it-IT"),
      mode: session.mode,
      players: session.players.slice(),
      scores: session.scores.slice(),
      winnerLabel
    });
    if (window.GarghirArchive) {
      window.GarghirArchive.recordMatchResult({
        caseId,
        mode: session.mode,
        online: false,
        players: session.players.slice(),
        scores: session.scores.slice(),
        shame: session.shame.slice(),
        infamiaAvg: [avg0, avg1],
        winnerIdx: tie ? -1 : winnerIdx,
        winnerLabel
      });
    }

    deps.showView("summary");
    window.GarghirAudio.play("win");
    window.CharacterStage.launchConfetti(32);
  }

  // ===================== CUSTOM PROMPT MODAL =====================
  function openCustomModal() {
    el("custom-mode").value = session.mode;
    syncCustomFields();
    el("custom-prompt-text").value = "";
    el("custom-feedback").textContent = "";
    el("custom-modal").classList.remove("hidden");
  }

  function closeCustomModal() {
    el("custom-modal").classList.add("hidden");
  }

  function syncCustomFields() {
    const isInfame = el("custom-mode").value === "infame";
    el("custom-infame-fields").classList.toggle("hidden", !isInfame);
  }

  function saveCustomPrompt() {
    const mode = el("custom-mode").value;
    const deck = el("custom-deck").value;
    const spice = Number(el("custom-spice").value);
    const text = el("custom-prompt-text").value.trim();

    if (text.length < 10) {
      el("custom-feedback").textContent = "Scrivi una domanda un po' più succosa (almeno 10 caratteri).";
      window.GarghirAudio.play("buzzer");
      return;
    }

    const id = `custom_${mode}_${Date.now()}`;
    if (mode === "infame") {
      const scaleType = el("custom-scale").value;
      const presets = {
        percent: { unit: "%", min: 0, max: 100, step: 5, defaultVal: 50, lowLabel: "0% · Zero", highLabel: "100% · Totale", invertInfamia: false },
        euro: { unit: "€", min: 0, max: 2000, step: 50, defaultVal: 500, lowLabel: "0€ · Gratis", highLabel: "2000€ · Caro", invertInfamia: true },
        giorni: { unit: " giorni", min: 0, max: 365, step: 5, defaultVal: 60, lowLabel: "0 giorni · Subito", highLabel: "365+ · Mai", invertInfamia: true }
      };
      const cfg = presets[scaleType] || presets.percent;
      window.GarghirStorage.addCustomPrompt("infame", {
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
          low: { character: "sciura", expression: "shocked", sfx: "gasp", text: "Ahi ahi, domanda vostra cattivissima! Questa brucia." },
          mid: { character: "musta", expression: "mischievous", sfx: "stamp", text: "Risposta equilibrata… ma qui nessuno si fida." },
          high: { character: "musta", expression: "laughing", sfx: "win", text: "Smascherati al 100%! Ottimo materiale da gruppo WhatsApp." }
        }
      });
    } else {
      window.GarghirStorage.addCustomPrompt("garghir", {
        id,
        deck,
        spice,
        prompt: text,
        defenses: [
          "Giuro sulla pizza di Musta che è stato un malinteso assurdo!",
          "Non ricordo i dettagli, avevo spento il cervello quella sera.",
          "Chiedo il VAR e la presenza del mio avvocato di fiducia!"
        ],
        reactions: {
          agree: { character: "sciura", expression: "angry", sfx: "stamp", text: "Verdetto del popolo: {target} è colpevole senza scampo!" },
          split: { character: "musta", expression: "mischievous", sfx: "sting", text: "Bell'inside joke! Difendetevi davanti al tribunale!" }
        }
      });
    }

    window.GarghirAudio.play("chime");
    session.activeDecks.add(deck);
    el("custom-prompt-text").value = "";
    el("custom-feedback").textContent = "✅ Aggiunta! È già entrata nel mazzo di questo telefono.";
    renderLobby();
  }

  function wireLobbyEvents() {
    document.querySelectorAll("[data-lobby-mode]").forEach((btn) => {
      btn.addEventListener("click", () => {
        session.mode = btn.getAttribute("data-lobby-mode");
        window.GarghirAudio.play("pop");
        renderLobby();
      });
    });

    document.querySelectorAll("[data-lobby-rounds]").forEach((btn) => {
      btn.addEventListener("click", () => {
        session.roundsTotal = Number(btn.getAttribute("data-lobby-rounds"));
        window.GarghirAudio.play("pop");
        renderLobby();
      });
    });

    el("btn-lobby-back").addEventListener("click", () => {
      clearTimer();
      window.GarghirAudio.play("pop");
      deps.showView("home");
    });

    el("btn-start-match").addEventListener("click", startMatch);

    el("btn-lobby-reset-seen").addEventListener("click", () => {
      window.GarghirStorage.resetSeen(session.mode);
      window.GarghirAudio.play("chime");
      renderLobby();
      window.CharacterStage.fireStamp("RIMESCOLATO!");
    });

    el("btn-open-custom").addEventListener("click", () => {
      window.GarghirAudio.play("pop");
      openCustomModal();
    });

    el("custom-mode").addEventListener("change", syncCustomFields);
    el("btn-custom-close").addEventListener("click", closeCustomModal);
    el("btn-custom-save").addEventListener("click", saveCustomPrompt);

    el("btn-custom-export").addEventListener("click", async () => {
      const jsonStr = window.GarghirStorage.exportCustomJson();
      try {
        await navigator.clipboard.writeText(jsonStr);
        el("custom-feedback").textContent = "📋 JSON custom copiato negli appunti! Incollalo nei file data/ quando vuoi.";
      } catch (_) {
        el("custom-feedback").textContent = jsonStr;
      }
      window.GarghirAudio.play("pop");
    });
  }

  function wireGameEvents() {
    el("btn-sum-rematch").addEventListener("click", () => {
      window.GarghirAudio.play("pop");
      startMatch();
    });
    el("btn-sum-switch").addEventListener("click", () => {
      window.GarghirAudio.play("pop");
      session.mode = session.mode === "infame" ? "garghir" : "infame";
      openLobby({ mode: session.mode });
    });
    el("btn-sum-home").addEventListener("click", () => {
      window.GarghirAudio.play("pop");
      deps.showView("home");
    });
    el("btn-inf-quit").addEventListener("click", () => {
      clearTimer();
      window.GarghirAudio.play("pop");
      deps.showView("lobby");
      renderLobby();
    });
    el("btn-gar-quit").addEventListener("click", () => {
      clearTimer();
      window.GarghirAudio.play("pop");
      deps.showView("lobby");
      renderLobby();
    });
  }

  return {
    init,
    openLobby,
    stopTimers: clearTimer
  };
})();
