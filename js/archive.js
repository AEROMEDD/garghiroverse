/**
 * GARGHIROVERSE 2.0 — Archivio della Vergogna & Rivalry Ledger
 * Salva in CloudTransport (Firebase live se configurato, oppure localStorage):
 *  - Bacheca della Vergogna: confessioni/round salvati col tasto "📌 Salva nell'Archivio"
 *  - Classifica Rivalità: storico partite, vittorie per nome, timbri vergogna, media Infamità %
 */
window.GarghirArchive = (function () {
  const ARCHIVE_PATH = "garghir_archive_v2";
  const LEDGER_PATH = "garghir_ledger_v2";
  let deps = null;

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

  function init(dependencies) {
    deps = dependencies;
    el("btn-archive-back").addEventListener("click", () => {
      window.GarghirAudio.play("pop");
      deps.showView("home");
    });
    el("btn-archive-clear").addEventListener("click", async () => {
      if (!window.confirm("Vuoi davvero svuotare tutto l'Archivio della Vergogna e la classifica?")) return;
      await window.CloudTransport.set(ARCHIVE_PATH, []);
      await window.CloudTransport.set(LEDGER_PATH, { matches: 0, players: {}, recent: [] });
      window.GarghirAudio.play("buzzer");
      render();
    });
  }

  async function getEntries() {
    const raw = await window.CloudTransport.get(ARCHIVE_PATH);
    if (!raw) return [];
    return Array.isArray(raw) ? raw : Object.values(raw);
  }

  async function pinEntry(entry) {
    const list = await getEntries();
    const item = Object.assign(
      {
        id: "shame_" + Date.now() + "_" + Math.floor(Math.random() * 1000),
        date: new Date().toLocaleDateString("it-IT"),
        time: new Date().toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" })
      },
      entry
    );
    list.unshift(item);
    const trimmed = list.slice(0, 60);
    await window.CloudTransport.set(ARCHIVE_PATH, trimmed);
    window.GarghirAudio.play("chime");
    return item;
  }

  async function deleteEntry(id) {
    const list = await getEntries();
    const filtered = list.filter((x) => x && x.id !== id);
    await window.CloudTransport.set(ARCHIVE_PATH, filtered);
    window.GarghirAudio.play("pop");
    render();
  }

  async function getLedger() {
    const raw = await window.CloudTransport.get(LEDGER_PATH);
    if (!raw || typeof raw !== "object") {
      return { matches: 0, players: {}, recent: [] };
    }
    return {
      matches: raw.matches || 0,
      players: raw.players || {},
      recent: Array.isArray(raw.recent) ? raw.recent : []
    };
  }

  async function recordMatchResult(summary) {
    const ledger = await getLedger();
    ledger.matches += 1;
    const names = summary.players || ["P1", "P2"];
    const scores = summary.scores || [0, 0];
    const shame = summary.shame || [0, 0];
    const infAvg = summary.infamiaAvg || [null, null];

    names.forEach((rawName, idx) => {
      const key = (rawName || `P${idx + 1}`).trim();
      if (!ledger.players[key]) {
        ledger.players[key] = { name: key, wins: 0, played: 0, shame: 0, infSum: 0, infCount: 0 };
      }
      const p = ledger.players[key];
      p.played += 1;
      p.shame += shame[idx] || 0;
      if (summary.winnerIdx === idx) p.wins += 1;
      if (infAvg[idx] !== null && infAvg[idx] !== undefined) {
        p.infSum += infAvg[idx];
        p.infCount += 1;
      }
    });

    ledger.recent.unshift({
      caseId: summary.caseId || "GM-000",
      date: new Date().toLocaleDateString("it-IT"),
      mode: summary.mode || "infame",
      online: Boolean(summary.online),
      p1: names[0],
      p2: names[1],
      s1: scores[0],
      s2: scores[1],
      winner: summary.winnerLabel || "Parità"
    });
    ledger.recent = ledger.recent.slice(0, 15);
    await window.CloudTransport.set(LEDGER_PATH, ledger);
  }

  async function open() {
    deps.showView("archive");
    await render();
  }

  async function render() {
    const isCloud = window.CloudTransport.getMode() === "firebase";
    el("archive-sync-pill").textContent = isCloud ? "🟢 CLOUD FIREBASE LIVE" : "🟡 SALVATAGGIO LOCALE";

    const [ledger, entries] = await Promise.all([getLedger(), getEntries()]);

    // Render Rivalry Ledger
    const ledgerEl = el("archive-ledger");
    const playerList = Object.values(ledger.players || {}).sort((a, b) => b.wins - a.wins || b.played - a.played);

    if (playerList.length === 0) {
      ledgerEl.innerHTML = `<p class="empty-msg">Nessuna partita finita ancora. Giocate almeno 1 sfida e qui spunta la classifica eterna!</p>`;
    } else {
      const rows = playerList
        .map((p) => {
          const avgTxt = p.infCount > 0 ? `${Math.round(p.infSum / p.infCount)}% infamità` : "—";
          return `
            <div class="ledger-row">
              <div>
                <strong>${escapeHtml(p.name)}</strong>
                <small>${p.played} partite · ${p.shame} timbri vergogna · ${avgTxt}</small>
              </div>
              <span class="ledger-wins">🏆 ${p.wins}</span>
            </div>
          `;
        })
        .join("");
      ledgerEl.innerHTML = `
        <div class="ledger-meta">Partite totali registrate: <strong>${ledger.matches}</strong></div>
        ${rows}
      `;
    }

    // Render Pinned Hall of Shame
    const listEl = el("archive-list");
    if (entries.length === 0) {
      listEl.innerHTML = `<p class="empty-msg">Bacheca vuota! Durante una partita premi <strong>📌 Salva nell'Archivio</strong> su qualsiasi rivelazione clamorosa per inchiodarla qui per sempre.</p>`;
    } else {
      listEl.innerHTML = "";
      entries.forEach((item) => {
        const card = document.createElement("div");
        card.className = "shame-card";
        card.innerHTML = `
          <div class="shame-head">
            <span>${escapeHtml(item.modeLabel || "GARGHIROVERSE")} · ${escapeHtml(item.date)} ${escapeHtml(item.time || "")}</span>
            <button type="button" class="btn-tiny-del" data-del="${escapeHtml(item.id)}">✕</button>
          </div>
          <div class="shame-prompt">“${escapeHtml(item.prompt)}”</div>
          <div class="shame-answers">
            <div><strong>${escapeHtml(item.p1)}:</strong> ${escapeHtml(item.a1)}</div>
            <div><strong>${escapeHtml(item.p2)}:</strong> ${escapeHtml(item.a2)}</div>
          </div>
          ${item.roast ? `<div class="shame-roast">💬 ${escapeHtml(item.roast)}</div>` : ""}
        `;
        card.querySelector("[data-del]").addEventListener("click", () => deleteEntry(item.id));
        listEl.appendChild(card);
      });
    }
  }

  return { init, open, render, pinEntry, recordMatchResult };
})();
