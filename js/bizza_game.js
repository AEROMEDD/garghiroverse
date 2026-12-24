/**
 * GARGHIROVERSE 2.1 — Mode 4: BIZZA DEL CAOS! (Catch & Dodge · Musta's Kitchen)
 * - Usa lo stesso Face Sticker di Fuga dalla Sciura (o caricane uno nuovo!)
 * - Acchiappa Rucola, Mozzarella, Pomodoro, Peperoncino ed Espresso
 * - Schiva Ananas, Conti da 300€, Ciabatte della Sciura e Croste Bruciate!
 * - Giocabile in SOLO (Record personale) o in SFIDA LIVE ONLINE 1v1 con sabotaggio Pioggia di Ananas!
 */
window.BizzaGame = (function () {
  let deps = null;
  let rafId = null;
  let punishRafId = null;
  let lastFrameTs = 0;

  const FACE_KEY = "garghiroverse_v2_escape_face";
  const BEST_KEY = "garghiroverse_v2_bizza_best";
  let myFaceDataUrl = null;
  let myFaceImg = null;

  // Online 1v1 Room State
  let roomUnsub = null;
  let roomCode = null;
  let mySlot = 0;
  let myName = "Tu";
  let lastSabotageTs = 0;
  let lastSyncTs = 0;
  let oppState = null;
  let lastFinalScore = 0;

  // Canvas Dimensions
  const W = 520;
  const H = 300;
  const TRAY_Y = 252;
  const TRAY_W = 88;
  const TRAY_H = 16;

  const GOOD_ITEMS = [
    { id: "rucola",   label: "🌿", pts: 15, r: 18, weight: 32, yell: "DOPPIA RUCOLA HABIBI!" },
    { id: "mozz",     label: "🧀", pts: 10, r: 17, weight: 28, yell: "MOZZARELLA FRESCA!" },
    { id: "pomodoro", label: "🍅", pts: 10, r: 17, weight: 26, yell: "SAN MARZANO TOP!" },
    { id: "chili",    label: "🌶️", pts: 25, r: 16, weight: 10, yell: "PICCANTE COME SCIURA!" },
    { id: "espresso", label: "☕", pts: 20, r: 16, weight: 4,  yell: "CAFFÈ VITA EXTRA!", heal: true }
  ];

  const BAD_ITEMS = [
    { id: "ananas",   label: "🍍", r: 19, weight: 42, yell: "NO ANANAS WALLAHI!!" },
    { id: "conto",    label: "🧾", r: 18, weight: 22, yell: "CONTO DA 300€!!" },
    { id: "ciabatta", label: "🩴", r: 19, weight: 20, yell: "CIABATTA VOLANTE!!" },
    { id: "burnt",    label: "🪨", r: 17, weight: 16, yell: "CROSTA BRUCIATA!!" }
  ];

  const sim = {
    running: false,
    online: false,
    score: 0,
    combo: 0,
    hearts: 3,
    elapsed: 0,
    trayX: W / 2,
    moveDir: 0, // -1 left, 0 idle, 1 right
    pointerActive: false,
    items: [],
    popups: [],
    particles: [],
    spawnTimer: 0.7,
    mustaX: W / 2,
    mustaShout: "YALLA! ACCHIAPPA LA RUCOLA!",
    shoutTimer: 2.2,
    invulnTimer: 0,
    sabotageCooldown: 4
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

  function genCode() {
    const letters = "ABCDEFGHJKLMNPQRSTUVWXYZ";
    let c = "";
    for (let i = 0; i < 4; i++) c += letters[Math.floor(Math.random() * letters.length)];
    return c;
  }

  function pickWeighted(list) {
    const total = list.reduce((acc, it) => acc + it.weight, 0);
    let r = Math.random() * total;
    for (let i = 0; i < list.length; i++) {
      r -= list[i].weight;
      if (r <= 0) return list[i];
    }
    return list[0];
  }

  function loadFace() {
    try {
      const saved = window.localStorage.getItem(FACE_KEY);
      if (saved) {
        myFaceDataUrl = saved;
        myFaceImg = new Image();
        myFaceImg.src = saved;
      }
    } catch (_) {}
  }

  function getBestScore() {
    try {
      return Number(window.localStorage.getItem(BEST_KEY) || 0);
    } catch (_) {
      return 0;
    }
  }

  function saveBestScore(sc) {
    const prev = getBestScore();
    if (sc > prev) {
      try { window.localStorage.setItem(BEST_KEY, String(sc)); } catch (_) {}
      return true;
    }
    return false;
  }

  function cropFaceSticker(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = reject;
      reader.onload = () => {
        const img = new Image();
        img.onerror = reject;
        img.onload = () => {
          const size = 160;
          const canvas = document.createElement("canvas");
          canvas.width = size;
          canvas.height = size;
          const ctx = canvas.getContext("2d");
          const side = Math.min(img.width, img.height);
          const sx = (img.width - side) / 2;
          const sy = (img.height - side) / 2;
          ctx.save();
          ctx.beginPath();
          ctx.arc(size / 2, size / 2, size / 2 - 4, 0, Math.PI * 2);
          ctx.closePath();
          ctx.clip();
          ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
          ctx.restore();
          ctx.beginPath();
          ctx.arc(size / 2, size / 2, size / 2 - 4, 0, Math.PI * 2);
          ctx.lineWidth = 7;
          ctx.strokeStyle = "#171219";
          ctx.stroke();
          resolve(canvas.toDataURL("image/webp", 0.8));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function refreshFacePreview() {
    loadFace();
    const box = el("biz-face-preview");
    if (!box) return;
    if (myFaceDataUrl) {
      box.innerHTML = `<img src="${myFaceDataUrl}" alt="Faccia Sticker" style="width:100%;height:100%;object-fit:cover;border-radius:50%;" />`;
      el("biz-face-status").textContent = "✅ Sticker faccia pronto sul vassoio di Musta!";
    } else {
      box.innerHTML = `<span style="font-size:2.4rem;">🍕</span>`;
      el("biz-face-status").textContent = "Carica una foto (condivisa con Fuga dalla Sciura!)";
    }
  }

  function stopLoops() {
    sim.running = false;
    sim.moveDir = 0;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    if (punishRafId) {
      cancelAnimationFrame(punishRafId);
      punishRafId = null;
    }
  }

  function leaveRoom() {
    stopLoops();
    if (roomUnsub) {
      roomUnsub();
      roomUnsub = null;
    }
    roomCode = null;
    oppState = null;
  }

  function init(dependencies) {
    deps = dependencies;
    loadFace();
    const saved = window.GarghirStorage.getPlayers();
    myName = saved.p1 || "Tu";
    wireEvents();
  }

  function open(prefillCode) {
    leaveRoom();
    refreshFacePreview();
    el("biz-nick").value = myName;
    el("biz-join-code").value = prefillCode ? prefillCode.toUpperCase().slice(0, 4) : "";
    el("biz-online-msg").textContent = "";

    const best = getBestScore();
    el("biz-best-pill").textContent = best > 0 ? `🏆 Tuo Record Solo: ${best} pt` : "🏆 Nessun record Solo ancora — fai il primo!";

    const isCloud = window.CloudTransport.getMode() === "firebase";
    el("biz-sync-badge").textContent = isCloud
      ? "🟢 FIREBASE LIVE — Sfida 1v1 pronta per 2 telefoni!"
      : "🟡 DEMO 2 SCHEDE — Prova anche con 2 finestre affiancate!";
    el("biz-sync-badge").className = "sync-banner " + (isCloud ? "is-live" : "is-local");

    el("biz-setup-panel").classList.remove("hidden");
    el("biz-race-lobby").classList.add("hidden");
    el("biz-play-panel").classList.add("hidden");
    el("biz-end-panel").classList.add("hidden");

    deps.showView("bizza");
  }

  // ===================== SOLO & ONLINE 1v1 =====================
  function startSolo() {
    leaveRoom();
    myName = (el("biz-nick").value || "Tu").trim().slice(0, 16);
    sim.online = false;
    launchRun();
  }

  async function createOnlineMatch() {
    leaveRoom();
    myName = (el("biz-nick").value || "Host").trim().slice(0, 16);
    const code = genCode();
    roomCode = code;
    mySlot = 0;
    lastSabotageTs = Date.now();

    await window.CloudTransport.set("bizza_rooms/" + code, {
      code,
      phase: "lobby",
      createdAt: Date.now(),
      players: {
        0: { name: myName, score: 0, alive: true, hearts: 3 },
        1: null
      },
      sabotage: null
    });
    window.GarghirAudio.play("chime");
    subscribeRoom(code);
  }

  async function joinOnlineMatch() {
    leaveRoom();
    myName = (el("biz-nick").value || "Ospite").trim().slice(0, 16);
    const code = (el("biz-join-code").value || "").trim().toUpperCase().slice(0, 4);
    if (code.length !== 4) {
      el("biz-online-msg").textContent = "Inserisci un codice stanza di 4 lettere!";
      window.GarghirAudio.play("buzzer");
      return;
    }
    const existing = await window.CloudTransport.get("bizza_rooms/" + code);
    if (!existing) {
      el("biz-online-msg").textContent = `Stanza ${code} non trovata!`;
      window.GarghirAudio.play("buzzer");
      return;
    }
    roomCode = code;
    mySlot = 1;
    lastSabotageTs = Date.now();

    const players = Object.assign({}, existing.players || {});
    players[1] = { name: myName, score: 0, alive: true, hearts: 3 };
    await window.CloudTransport.update("bizza_rooms/" + code, { players });
    window.GarghirAudio.play("chime");
    subscribeRoom(code);
  }

  function subscribeRoom(code) {
    if (roomUnsub) roomUnsub();
    roomUnsub = window.CloudTransport.subscribe("bizza_rooms/" + code, (room) => {
      if (!room) return;
      oppState = room.players ? room.players[1 - mySlot] : null;

      // Incoming Pineapple Rain sabotage!
      if (room.sabotage && room.sabotage.ts > lastSabotageTs) {
        lastSabotageTs = room.sabotage.ts;
        if (room.sabotage.from !== mySlot && sim.running) {
          spawnPineappleRain();
          sim.mustaShout = `PIOGGIA ANANAS DA ${room.sabotage.name.toUpperCase()}!!`;
          sim.shoutTimer = 2.2;
          window.CharacterStage.fireStamp("PIOGGIA ANANAS!");
          window.GarghirAudio.play("siren");
        }
      }

      if (room.phase === "lobby") {
        el("biz-setup-panel").classList.add("hidden");
        el("biz-play-panel").classList.add("hidden");
        el("biz-end-panel").classList.add("hidden");
        el("biz-race-lobby").classList.remove("hidden");

        el("biz-rl-code").textContent = room.code;
        const p0 = room.players && room.players[0];
        const p1 = room.players && room.players[1];
        el("biz-rl-p0").innerHTML = `<strong>${escapeHtml(p0 ? p0.name : "Host")}</strong><span>Host ✅</span>`;
        el("biz-rl-p1").innerHTML = p1
          ? `<strong>${escapeHtml(p1.name)}</strong><span>Pronto ✅</span>`
          : `<strong>In attesa…</strong><span>Codice: ${room.code}</span>`;

        const startBtn = el("btn-biz-rl-start");
        startBtn.classList.toggle("hidden", mySlot !== 0);
        startBtn.disabled = !p1;
        el("biz-rl-guest-wait").classList.toggle("hidden", mySlot === 0);
      } else if (room.phase === "playing") {
        if (!sim.running && el("biz-end-panel").classList.contains("hidden")) {
          sim.online = true;
          launchRun();
        }
        updateOnlineHud();
      }
    });
  }

  function updateOnlineHud() {
    const bar = el("biz-opp-bar");
    if (!sim.online || !oppState) {
      bar.classList.add("hidden");
      return;
    }
    bar.classList.remove("hidden");
    const statusTxt = oppState.alive
      ? `🍕 ${oppState.score || 0} pt (${"❤️".repeat(Math.max(0, oppState.hearts || 0))})`
      : `🍍 BIZZA ALL'ANANAS a ${oppState.score || 0} pt!`;
    el("biz-opp-status").textContent = `Avversario (${oppState.name}): ${statusTxt}`;

    const sabBtn = el("btn-biz-sabotage");
    sabBtn.classList.remove("hidden");
    sabBtn.disabled = sim.sabotageCooldown > 0 || !oppState.alive;
    sabBtn.textContent = sim.sabotageCooldown > 0
      ? `🍍 Pioggia Ananas (${Math.ceil(sim.sabotageCooldown)}s)`
      : `🍍 Lancia Pioggia di Ananas a ${oppState.name}!`;
  }

  async function sendPineappleSabotage() {
    if (!roomCode || sim.sabotageCooldown > 0) return;
    sim.sabotageCooldown = 6;
    window.GarghirAudio.play("sting");
    await window.CloudTransport.update("bizza_rooms/" + roomCode, {
      sabotage: { from: mySlot, name: myName, ts: Date.now() }
    });
  }

  function syncMyProgress(alive) {
    if (!sim.online || !roomCode) return;
    const now = Date.now();
    if (alive && now - lastSyncTs < 500) return;
    lastSyncTs = now;
    window.CloudTransport.update(`bizza_rooms/${roomCode}/players/${mySlot}`, {
      name: myName,
      score: sim.score,
      alive,
      hearts: sim.hearts
    });
  }

  // ===================== GAMEPLAY LOOP =====================
  function launchRun() {
    stopLoops();
    sim.running = true;
    sim.score = 0;
    sim.combo = 0;
    sim.hearts = 3;
    sim.elapsed = 0;
    sim.trayX = W / 2;
    sim.moveDir = 0;
    sim.items = [];
    sim.popups = [];
    sim.particles = [];
    sim.spawnTimer = 0.65;
    sim.mustaX = W / 2;
    sim.mustaShout = "YALLA! PRENDI RUCOLA, NO ANANAS!";
    sim.shoutTimer = 2.2;
    sim.invulnTimer = 0;
    sim.sabotageCooldown = 3;

    el("biz-setup-panel").classList.add("hidden");
    el("biz-race-lobby").classList.add("hidden");
    el("biz-end-panel").classList.add("hidden");
    el("biz-play-panel").classList.remove("hidden");
    el("biz-opp-bar").classList.toggle("hidden", !sim.online);
    el("btn-biz-sabotage").classList.toggle("hidden", !sim.online);

    window.GarghirAudio.play("sting");
    lastFrameTs = performance.now();
    rafId = requestAnimationFrame(gameLoop);
  }

  function spawnItem() {
    // Bad item probability scales from 28% up to 48% as time progresses
    const badChance = Math.min(0.48, 0.28 + sim.elapsed * 0.004);
    const isBad = Math.random() < badChance;
    const tpl = pickWeighted(isBad ? BAD_ITEMS : GOOD_ITEMS);
    const x = 36 + Math.random() * (W - 72);
    const baseSpeed = 145 + Math.min(210, sim.elapsed * 4.2);
    sim.mustaX = x;

    sim.items.push({
      x,
      y: 54,
      vy: baseSpeed + Math.random() * 55,
      vx: (Math.random() - 0.5) * 34,
      rot: 0,
      vrot: (Math.random() - 0.5) * 5,
      bad: isBad,
      label: tpl.label,
      pts: tpl.pts || 0,
      r: tpl.r,
      heal: Boolean(tpl.heal),
      yell: tpl.yell
    });

    if (Math.random() < 0.35) {
      sim.mustaShout = tpl.yell;
      sim.shoutTimer = 1.4;
    }
  }

  function spawnPineappleRain() {
    for (let i = 0; i < 3; i++) {
      sim.items.push({
        x: 70 + i * 190 + (Math.random() - 0.5) * 45,
        y: 44 - i * 28,
        vy: 235 + Math.random() * 45,
        vx: 0,
        rot: 0,
        vrot: 6,
        bad: true,
        sabotage: true,
        label: "🍍",
        pts: 0,
        r: 20,
        heal: false,
        yell: "PIOGGIA ANANAS!!"
      });
    }
  }

  function addPopup(x, y, text, color) {
    sim.popups.push({ x, y, text, color, life: 0.85 });
  }

  function burst(x, y, color) {
    for (let i = 0; i < 10; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 55 + Math.random() * 130;
      sim.particles.push({
        x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 35,
        life: 0.45,
        color
      });
    }
  }

  function gameLoop(now) {
    if (!sim.running) return;
    const dt = Math.min(0.05, (now - lastFrameTs) / 1000);
    lastFrameTs = now;
    updateSim(dt);
    drawSim();
    if (sim.running) {
      rafId = requestAnimationFrame(gameLoop);
    }
  }

  function updateSim(dt) {
    sim.elapsed += dt;
    if (sim.shoutTimer > 0) sim.shoutTimer -= dt;
    if (sim.invulnTimer > 0) sim.invulnTimer -= dt;
    if (sim.sabotageCooldown > 0) sim.sabotageCooldown = Math.max(0, sim.sabotageCooldown - dt);

    // Move tray via buttons / keyboard
    if (sim.moveDir !== 0) {
      sim.trayX += sim.moveDir * 390 * dt;
    }
    sim.trayX = Math.max(TRAY_W / 2 + 8, Math.min(W - TRAY_W / 2 - 8, sim.trayX));

    // Spawn falling ingredients
    sim.spawnTimer -= dt;
    if (sim.spawnTimer <= 0) {
      spawnItem();
      const gap = Math.max(0.32, 0.88 - sim.elapsed * 0.011);
      sim.spawnTimer = gap + Math.random() * 0.2;
    }

    // Update items & collisions
    const trayLeft = sim.trayX - TRAY_W / 2;
    const trayRight = sim.trayX + TRAY_W / 2;
    const trayTop = TRAY_Y - 12;
    const trayBot = TRAY_Y + TRAY_H + 10;

    for (let i = sim.items.length - 1; i >= 0; i--) {
      const it = sim.items[i];
      it.x += it.vx * dt;
      it.y += it.vy * dt;
      it.rot += it.vrot * dt;

      if (it.x < 24 || it.x > W - 24) it.vx *= -1;

      // Hit tray?
      if (
        it.y + it.r >= trayTop &&
        it.y - it.r <= trayBot &&
        it.x + it.r * 0.75 >= trayLeft &&
        it.x - it.r * 0.75 <= trayRight
      ) {
        sim.items.splice(i, 1);
        if (it.bad) {
          if (sim.invulnTimer <= 0) {
            sim.hearts -= 1;
            sim.combo = 0;
            sim.invulnTimer = 0.85;
            burst(it.x, TRAY_Y, "#FF2E63");
            addPopup(it.x, TRAY_Y - 22, "NOO! -1 ❤️", "#FF2E63");
            sim.mustaShout = it.yell;
            sim.shoutTimer = 1.8;
            if (sim.hearts <= 0) {
              finishRun();
              return;
            } else {
              window.GarghirAudio.play("buzzer");
            }
          }
        } else {
          sim.combo += 1;
          const mult = sim.combo >= 10 ? 3 : sim.combo >= 5 ? 2 : 1;
          const gain = it.pts * mult;
          sim.score += gain;
          if (it.heal && sim.hearts < 3) {
            sim.hearts += 1;
            addPopup(it.x, TRAY_Y - 24, `+1 ❤️ +${gain}`, "#00D26A");
          } else {
            addPopup(it.x, TRAY_Y - 22, `+${gain}${mult > 1 ? " x" + mult : ""}`, "#00D26A");
          }
          burst(it.x, TRAY_Y, "#FFD23F");
          window.GarghirAudio.play(it.heal ? "chime" : "pop");
        }
        continue;
      }

      if (it.y > H + 30) {
        sim.items.splice(i, 1);
      }
    }

    // Popups & particles
    for (let i = sim.popups.length - 1; i >= 0; i--) {
      const p = sim.popups[i];
      p.y -= 42 * dt;
      p.life -= dt;
      if (p.life <= 0) sim.popups.splice(i, 1);
    }
    for (let i = sim.particles.length - 1; i >= 0; i--) {
      const pt = sim.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += 300 * dt;
      pt.life -= dt;
      if (pt.life <= 0) sim.particles.splice(i, 1);
    }

    // Update HUD
    el("biz-hud-score").textContent = `${sim.score} pt`;
    el("biz-hud-combo").textContent = sim.combo >= 5 ? `🔥 x${sim.combo >= 10 ? 3 : 2}` : "";
    el("biz-hud-hearts").textContent = "❤️".repeat(Math.max(0, sim.hearts)) + "🖤".repeat(Math.max(0, 3 - sim.hearts));

    if (sim.online) {
      syncMyProgress(true);
      updateOnlineHud();
    }
  }

  function finishRun() {
    sim.running = false;
    lastFinalScore = sim.score;
    syncMyProgress(false);
    const isNewBest = !sim.online && saveBestScore(lastFinalScore);
    window.GarghirAudio.play("siren");
    window.CharacterStage.fireStamp("ANANAS!!");
    setTimeout(() => openEndScene(isNewBest), 450);
  }

  function drawFaceSticker(ctx, cx, cy, r) {
    ctx.save();
    if (myFaceImg && myFaceImg.complete && myFaceImg.naturalWidth > 0) {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.closePath();
      ctx.clip();
      ctx.drawImage(myFaceImg, cx - r, cy - r, r * 2, r * 2);
      ctx.restore();
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.lineWidth = 3;
      ctx.strokeStyle = "#171219";
      ctx.stroke();
    } else {
      ctx.fillStyle = "#FFE066";
      ctx.strokeStyle = "#171219";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.font = `${Math.round(r * 1.15)}px sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("🍕", cx, cy + 2);
      ctx.restore();
    }
  }

  function drawSim() {
    const canvas = el("biz-canvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");

    // Warm Milanese Pizzeria Wall
    const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
    bgGrad.addColorStop(0, "#FFF1D6");
    bgGrad.addColorStop(1, "#FFE3B3");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // Subtle checkered pizzeria banner at top
    const sq = 26;
    for (let x = 0; x < W; x += sq) {
      ctx.fillStyle = (Math.floor(x / sq) % 2 === 0) ? "#E62E2D" : "#FFFFFF";
      ctx.fillRect(x, 0, sq, 14);
    }
    ctx.fillStyle = "#171219";
    ctx.fillRect(0, 14, W, 3);

    // Musta Chef peeking at top
    const mx = Math.max(48, Math.min(W - 48, sim.mustaX));
    ctx.save();
    ctx.translate(mx, 36);
    ctx.fillStyle = "#F3CFA8";
    ctx.strokeStyle = "#171219";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 4, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Musta green cap
    ctx.fillStyle = "#00D26A";
    ctx.beginPath();
    ctx.arc(0, -2, 14, Math.PI, 0);
    ctx.fill();
    ctx.stroke();
    ctx.fillRect(-18, -4, 26, 5);
    ctx.restore();

    // Musta Shout Bubble
    if (sim.shoutTimer > 0 && sim.mustaShout) {
      ctx.save();
      ctx.font = "900 11px Nunito, sans-serif";
      const pad = 8;
      const w = Math.min(230, ctx.measureText(sim.mustaShout).width + pad * 2);
      const bx = Math.max(8, Math.min(W - w - 8, mx - w / 2));
      ctx.fillStyle = "#FFFFFF";
      ctx.strokeStyle = "#171219";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(bx, 56, w, 24, 9);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#171219";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(sim.mustaShout.slice(0, 32), bx + pad, 68);
      ctx.restore();
    }

    // Counter floor
    ctx.fillStyle = "#C97B4B";
    ctx.fillRect(0, TRAY_Y + 20, W, H - (TRAY_Y + 20));
    ctx.fillStyle = "#171219";
    ctx.fillRect(0, TRAY_Y + 20, W, 4);

    // Falling items
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    sim.items.forEach((it) => {
      ctx.save();
      ctx.translate(it.x, it.y);
      if (it.bad) {
        ctx.fillStyle = it.sabotage ? "rgba(255, 46, 99, 0.35)" : "rgba(255, 46, 99, 0.16)";
        ctx.beginPath();
        ctx.arc(0, 0, it.r + 3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.rotate(it.rot);
      ctx.font = "28px sans-serif";
      ctx.fillText(it.label, 0, 2);
      ctx.restore();
    });

    // Player Pizza Tray + Face Sticker!
    const flash = sim.invulnTimer > 0 && Math.floor(sim.elapsed * 16) % 2 === 0;
    if (!flash) {
      ctx.save();
      ctx.translate(sim.trayX, TRAY_Y);
      // Wooden pizza peel / tray
      ctx.fillStyle = "#FFD23F";
      ctx.strokeStyle = "#171219";
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.roundRect(-TRAY_W / 2, -6, TRAY_W, TRAY_H, 8);
      ctx.fill();
      ctx.stroke();
      // Pizza base crust sitting on tray
      ctx.fillStyle = "#E62E2D";
      ctx.fillRect(-TRAY_W / 2 + 8, -10, TRAY_W - 16, 6);
      // Player's Face Sticker mounted in the center of the tray!
      drawFaceSticker(ctx, 0, 12, 20);
      ctx.restore();
    }

    // Particles & floating score popups
    sim.particles.forEach((pt) => {
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x - 3, pt.y - 3, 7, 7);
    });
    sim.popups.forEach((p) => {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.font = "900 15px Bungee, Arial Black, sans-serif";
      ctx.fillStyle = p.color;
      ctx.strokeStyle = "#171219";
      ctx.lineWidth = 3;
      ctx.strokeText(p.text, p.x, p.y);
      ctx.fillText(p.text, p.x, p.y);
      ctx.restore();
    });
  }

  // ===================== END SCENE: BIZZA ALL'ANANAS PUNISHMENT =====================
  function openEndScene(isNewBest) {
    stopLoops();
    el("biz-play-panel").classList.add("hidden");
    el("biz-end-panel").classList.remove("hidden");

    el("biz-end-score").textContent = `Punteggio finale: ${lastFinalScore} pt` + (isNewBest ? " · 🔥 NUOVO RECORD!" : "");

    const resEl = el("biz-end-race-result");
    if (sim.online && oppState) {
      const oppSc = oppState.score || 0;
      resEl.textContent = oppState.alive
        ? `📡 ${oppState.name} è ancora in cucina (${oppSc} pt)!`
        : lastFinalScore >= oppSc
          ? `🏆 HAI VINTO LA SFIDA LIVE! (${lastFinalScore} pt vs ${oppSc} pt di ${oppState.name})!`
          : `💀 ${oppState.name} ti ha battuto (${oppSc} pt vs i tuoi ${lastFinalScore} pt)!`;
      resEl.classList.remove("hidden");
    } else {
      resEl.classList.add("hidden");
    }

    window.CharacterStage.renderPortrait(el("biz-end-portrait"), "musta", "panicking", "shake");
    el("biz-end-line").textContent =
      lastFinalScore >= 180
        ? `Wallahi ${myName}, ${lastFinalScore} punti! Quasi bravo come Musta... ma quell'ananas finale è reato penale!`
        : `MISH MUMKIN ${myName}! Hai distrutto mia bizzeria! Adesso sei ufficialmente una Bizza all'Ananas certificata!`;

    const pinBtn = el("btn-biz-archive");
    pinBtn.disabled = false;
    pinBtn.textContent = "📌 Salva Risultato nell'Archivio";
    pinBtn.onclick = async () => {
      pinBtn.disabled = true;
      await window.GarghirArchive.pinEntry({
        modeLabel: "🍕 Bizza del Caos!",
        prompt: "Punizione: Bizza all'Ananas Certificata",
        p1: myName,
        a1: `${lastFinalScore} punti`,
        p2: sim.online && oppState ? oppState.name : "Musta",
        a2: sim.online && oppState ? `${oppState.score || 0} punti` : "Forno a 250°C",
        roast: el("biz-end-line").textContent
      });
      pinBtn.textContent = "✅ Salvato nell'Archivio!";
    };

    startPineappleAnimation();
  }

  function startPineappleAnimation() {
    if (punishRafId) cancelAnimationFrame(punishRafId);
    const startTs = performance.now();

    function tick(now) {
      const t = (now - startTs) / 1000;
      const canvas = el("biz-end-canvas");
      if (!canvas || el("biz-end-panel").classList.contains("hidden")) return;
      const ctx = canvas.getContext("2d");
      const pw = canvas.width;
      const ph = canvas.height;

      // Starburst background
      ctx.fillStyle = "#FFF3D1";
      ctx.fillRect(0, 0, pw, ph);
      ctx.save();
      ctx.translate(pw / 2, ph / 2);
      for (let i = 0; i < 16; i++) {
        ctx.fillStyle = i % 2 === 0 ? "rgba(255, 46, 99, 0.14)" : "rgba(255, 210, 63, 0.25)";
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, 260, (i * Math.PI) / 8 + t * 0.35, ((i + 1) * Math.PI) / 8 + t * 0.35);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // Giant spinning pizza crust with player's face baked in the middle!
      const cx = pw / 2;
      const cy = ph / 2 + 12;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.fillStyle = "#E8A856";
      ctx.strokeStyle = "#171219";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, 78, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#E62E2D";
      ctx.beginPath();
      ctx.arc(0, 0, 65, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Player's face sticker in the center
      drawFaceSticker(ctx, cx, cy, 34);

      // Orbiting cursed pineapples!
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = "28px sans-serif";
      for (let i = 0; i < 6; i++) {
        const a = t * 2.2 + (i * Math.PI * 2) / 6;
        ctx.fillText("🍍", cx + Math.cos(a) * 58, cy + Math.sin(a) * 58);
      }

      ctx.font = "900 18px Bungee, Arial Black, sans-serif";
      ctx.fillStyle = "#FF2E63";
      ctx.fillText("BIZZA ALL'ANANAS CERTIFICATA!", cx, 26);

      punishRafId = requestAnimationFrame(tick);
    }

    punishRafId = requestAnimationFrame(tick);
  }

  function wireEvents() {
    el("btn-biz-back").addEventListener("click", () => {
      leaveRoom();
      window.GarghirAudio.play("pop");
      deps.showView("home");
    });

    el("biz-face-file").addEventListener("change", async (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      try {
        const dataUrl = await cropFaceSticker(file);
        myFaceDataUrl = dataUrl;
        myFaceImg = new Image();
        myFaceImg.src = dataUrl;
        try { window.localStorage.setItem(FACE_KEY, dataUrl); } catch (_) {}
        refreshFacePreview();
        window.GarghirAudio.play("chime");
      } catch (_) {
        el("biz-face-status").textContent = "❌ Errore lettura foto.";
      }
      e.target.value = "";
    });

    el("btn-biz-solo").addEventListener("click", startSolo);
    el("btn-biz-create").addEventListener("click", createOnlineMatch);
    el("btn-biz-join").addEventListener("click", joinOnlineMatch);

    el("btn-biz-rl-start").addEventListener("click", async () => {
      if (!roomCode || mySlot !== 0) return;
      await window.CloudTransport.update("bizza_rooms/" + roomCode, { phase: "playing" });
    });

    el("btn-biz-rl-leave").addEventListener("click", () => {
      leaveRoom();
      open("");
    });

    // Direct touch/mouse drag on canvas
    const canvas = el("biz-canvas");
    const updateTrayFromPointer = (clientX) => {
      if (!sim.running) return;
      const rect = canvas.getBoundingClientRect();
      const relX = ((clientX - rect.left) / rect.width) * W;
      sim.trayX = Math.max(TRAY_W / 2 + 8, Math.min(W - TRAY_W / 2 - 8, relX));
    };
    canvas.addEventListener("pointerdown", (e) => {
      sim.pointerActive = true;
      updateTrayFromPointer(e.clientX);
    });
    canvas.addEventListener("pointermove", (e) => {
      if (sim.pointerActive) updateTrayFromPointer(e.clientX);
    });
    window.addEventListener("pointerup", () => {
      sim.pointerActive = false;
    });

    // Arcade Left / Right buttons
    const bindHold = (btnId, dir) => {
      const b = el(btnId);
      b.addEventListener("pointerdown", (e) => { e.preventDefault(); sim.moveDir = dir; });
      b.addEventListener("pointerup", () => { if (sim.moveDir === dir) sim.moveDir = 0; });
      b.addEventListener("pointerleave", () => { if (sim.moveDir === dir) sim.moveDir = 0; });
      b.addEventListener("pointercancel", () => { if (sim.moveDir === dir) sim.moveDir = 0; });
    };
    bindHold("btn-biz-left", -1);
    bindHold("btn-biz-right", 1);

    // Keyboard controls
    window.addEventListener("keydown", (e) => {
      if (!sim.running) return;
      if (e.code === "ArrowLeft" || e.code === "KeyA") sim.moveDir = -1;
      else if (e.code === "ArrowRight" || e.code === "KeyD") sim.moveDir = 1;
    });
    window.addEventListener("keyup", (e) => {
      if ((e.code === "ArrowLeft" || e.code === "KeyA") && sim.moveDir === -1) sim.moveDir = 0;
      if ((e.code === "ArrowRight" || e.code === "KeyD") && sim.moveDir === 1) sim.moveDir = 0;
    });

    el("btn-biz-sabotage").addEventListener("click", sendPineappleSabotage);
    el("btn-biz-quit").addEventListener("click", () => {
      leaveRoom();
      open("");
    });

    el("btn-biz-retry").addEventListener("click", async () => {
      if (sim.online && roomCode && mySlot === 0) {
        await window.CloudTransport.update("bizza_rooms/" + roomCode, { phase: "lobby" });
      } else if (sim.online) {
        el("biz-end-race-result").textContent = "⏳ Attendi che l'Host riapra la stanza o premi Esci!";
      } else {
        launchRun();
      }
    });

    el("btn-biz-exit").addEventListener("click", () => {
      leaveRoom();
      open("");
    });
  }

  return { init, open, leaveRoom };
})();
