/**
 * GARGHIROVERSE 2.0 — Mode 3: FUGA DALLA SCIURA! (Arcade Escape + Face Sticker + Punishments)
 * - Carica la foto/faccia del giocatore (ritaglio circolare automatico -> sticker sul personaggio!)
 * - Corri e schiva gli ostacoli lanciati da Musta (Salta / Abbassati) mentre La Sciura ti insegue!
 * - Giocabile in SOLO o in GARA LIVE ONLINE 1v1 (Firebase o 2 schede locali!) con sabotaggi live!
 * - Quando vieni catturato: animazione comica della punizione con la TUA faccia!
 */
window.EscapeGame = (function () {
  let deps = null;
  let rafId = null;
  let punishRafId = null;
  let lastFrameTs = 0;

  // Player face sticker data URL & Image object
  const FACE_KEY = "garghiroverse_v2_escape_face";
  let myFaceDataUrl = null;
  let myFaceImg = null;
  let oppFaceImg = null;

  // Online Race Room state
  let raceUnsub = null;
  let raceRoomCode = null;
  let raceSlot = 0;
  let raceName = "Tu";
  let lastSabotageTs = 0;
  let lastSyncTs = 0;
  let raceOppState = null;
  let activePunishment = null;
  let lastRunMeters = 0;

  // Game canvas & simulation state
  const W = 520;
  const H = 270;
  const GROUND_Y = 222;
  const PLAYER_X = 188;

  const OBSTACLE_TYPES = [
    { id: "pizza", label: "🍕", name: "Bizza Rovente", lane: "low", w: 38, h: 34, yell: "Prendi bizza volante habibi!" },
    { id: "conto", label: "🧾", name: "Conto 300€", lane: "low", w: 34, h: 38, yell: "Paga conto ya barbon!" },
    { id: "rucola", label: "🌿", name: "Rucola Bio", lane: "low", w: 40, h: 32, yell: "Rucola fresca fresca!" },
    { id: "ciabatta", label: "🩴", name: "Ciabatta Volante", lane: "high", w: 40, h: 28, yell: "Ciabatta missile!" },
    { id: "redflag", label: "🚩", name: "Red Flag", lane: "high", w: 38, h: 32, yell: "Attento a red flag!" },
    { id: "espresso", label: "☕", name: "Caffè Bollente", lane: "high", w: 34, h: 30, yell: "Caffè bollente in faccia!" }
  ];

  const sim = {
    running: false,
    online: false,
    meters: 0,
    speed: 255,
    playerY: 0,      // height above ground (0 = on ground)
    velY: 0,
    ducking: false,
    duckTimer: 0,
    stumbles: 0,     // 0, 1, 2 -> at 3 caught!
    invulnTimer: 0,
    sciuraX: 52,     // creeps closer with each stumble
    sciuraShout: "TE CIAPPI BALOSS!",
    mustaShout: "YALLA CORRI!",
    shoutTimer: 2.2,
    obstacles: [],
    bonuses: [],
    particles: [],
    spawnTimer: 1.1,
    bonusTimer: 4.5,
    scrollX: 0,
    animTime: 0,
    sabotageCooldown: 0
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

  function loadSavedFace() {
    try {
      const saved = window.localStorage.getItem(FACE_KEY);
      if (saved) {
        myFaceDataUrl = saved;
        myFaceImg = new Image();
        myFaceImg.src = saved;
      }
    } catch (_) {}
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

          // Center-square crop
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

          // Thick comic sticker ring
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
    const box = el("esc-face-preview");
    if (!box) return;
    if (myFaceDataUrl) {
      box.innerHTML = `<img src="${myFaceDataUrl}" alt="Faccia Sticker" style="width:100%;height:100%;object-fit:cover;border-radius:50%;" />`;
      el("esc-face-status").textContent = "✅ Sticker faccia pronto sul personaggio!";
    } else {
      box.innerHTML = `<span style="font-size:2.4rem;">😱</span>`;
      el("esc-face-status").textContent = "Carica una foto/selfie (anche buffa!) per montarla sul personaggio!";
    }
  }

  function stopLoops() {
    sim.running = false;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    if (punishRafId) {
      cancelAnimationFrame(punishRafId);
      punishRafId = null;
    }
  }

  function leaveRace() {
    stopLoops();
    if (raceUnsub) {
      raceUnsub();
      raceUnsub = null;
    }
    raceRoomCode = null;
    raceOppState = null;
    oppFaceImg = null;
  }

  function init(dependencies) {
    deps = dependencies;
    loadSavedFace();
    const saved = window.GarghirStorage.getPlayers();
    raceName = saved.p1 || "Tu";
    wireEvents();
  }

  function open(prefillRoom) {
    leaveRace();
    refreshFacePreview();
    el("esc-nick").value = raceName;
    el("esc-join-code").value = prefillRoom ? prefillRoom.toUpperCase().slice(0, 4) : "";
    el("esc-online-msg").textContent = "";

    const isCloud = window.CloudTransport.getMode() === "firebase";
    el("esc-sync-badge").textContent = isCloud
      ? "🟢 FIREBASE LIVE — Gara Online pronta per 2 telefoni!"
      : "🟡 DEMO 2 SCHEDE — Prova anche con 2 finestre affiancate!";
    el("esc-sync-badge").className = "sync-banner " + (isCloud ? "is-live" : "is-local");

    el("esc-setup-panel").classList.remove("hidden");
    el("esc-race-lobby").classList.add("hidden");
    el("esc-play-panel").classList.add("hidden");
    el("esc-punish-panel").classList.add("hidden");

    deps.showView("escape");
  }

  // ===================== SOLO & ONLINE START =====================
  function startSolo() {
    leaveRace();
    raceName = (el("esc-nick").value || "Tu").trim().slice(0, 16);
    sim.online = false;
    launchRun();
  }

  async function createOnlineRace() {
    leaveRace();
    raceName = (el("esc-nick").value || "Host").trim().slice(0, 16);
    const code = genCode();
    raceRoomCode = code;
    raceSlot = 0;
    lastSabotageTs = Date.now();

    await window.CloudTransport.set("escape_rooms/" + code, {
      code,
      phase: "lobby",
      createdAt: Date.now(),
      players: {
        0: { name: raceName, face: myFaceDataUrl || "", meters: 0, alive: true, stumbles: 0 },
        1: null
      },
      sabotage: null
    });
    window.GarghirAudio.play("chime");
    subscribeRace(code);
  }

  async function joinOnlineRace() {
    leaveRace();
    raceName = (el("esc-nick").value || "Ospite").trim().slice(0, 16);
    const code = (el("esc-join-code").value || "").trim().toUpperCase().slice(0, 4);
    if (code.length !== 4) {
      el("esc-online-msg").textContent = "Inserisci un codice gara di 4 lettere!";
      window.GarghirAudio.play("buzzer");
      return;
    }
    const existing = await window.CloudTransport.get("escape_rooms/" + code);
    if (!existing) {
      el("esc-online-msg").textContent = `Gara ${code} non trovata!`;
      window.GarghirAudio.play("buzzer");
      return;
    }
    raceRoomCode = code;
    raceSlot = 1;
    lastSabotageTs = Date.now();

    const players = Object.assign({}, existing.players || {});
    players[1] = { name: raceName, face: myFaceDataUrl || "", meters: 0, alive: true, stumbles: 0 };
    await window.CloudTransport.update("escape_rooms/" + code, { players });
    window.GarghirAudio.play("chime");
    subscribeRace(code);
  }

  function subscribeRace(code) {
    if (raceUnsub) raceUnsub();
    raceUnsub = window.CloudTransport.subscribe("escape_rooms/" + code, (room) => {
      if (!room) return;
      const opp = room.players ? room.players[1 - raceSlot] : null;
      raceOppState = opp;
      if (opp && opp.face && (!oppFaceImg || oppFaceImg.src !== opp.face)) {
        oppFaceImg = new Image();
        oppFaceImg.src = opp.face;
      }

      // Incoming Musta sabotage obstacle from opponent!
      if (room.sabotage && room.sabotage.ts > lastSabotageTs) {
        lastSabotageTs = room.sabotage.ts;
        if (room.sabotage.from !== raceSlot && sim.running) {
          spawnObstacle(true);
          sim.mustaShout = `SABOTAGGIO DA ${room.sabotage.name.toUpperCase()}!`;
          sim.shoutTimer = 2.0;
          window.CharacterStage.fireStamp("PIZZA EXTRA!");
          window.GarghirAudio.play("siren");
        }
      }

      if (room.phase === "lobby") {
        el("esc-setup-panel").classList.add("hidden");
        el("esc-play-panel").classList.add("hidden");
        el("esc-punish-panel").classList.add("hidden");
        el("esc-race-lobby").classList.remove("hidden");

        el("esc-rl-code").textContent = room.code;
        const p0 = room.players && room.players[0];
        const p1 = room.players && room.players[1];
        el("esc-rl-p0").innerHTML = `<strong>${escapeHtml(p0 ? p0.name : "Host")}</strong><span>${p0 && p0.face ? "📸 Faccia OK" : "😱 Default"} ✅</span>`;
        el("esc-rl-p1").innerHTML = p1
          ? `<strong>${escapeHtml(p1.name)}</strong><span>${p1.face ? "📸 Faccia OK" : "😱 Default"} ✅</span>`
          : `<strong>In attesa…</strong><span>Codice: ${room.code}</span>`;

        const startBtn = el("btn-esc-rl-start");
        startBtn.classList.toggle("hidden", raceSlot !== 0);
        startBtn.disabled = !p1;
        el("esc-rl-guest-wait").classList.toggle("hidden", raceSlot === 0);
      } else if (room.phase === "racing") {
        if (!sim.running && el("esc-punish-panel").classList.contains("hidden")) {
          sim.online = true;
          launchRun();
        }
        updateOnlineRaceHud();
      }
    });
  }

  function updateOnlineRaceHud() {
    const bar = el("esc-opp-bar");
    if (!sim.online || !raceOppState) {
      bar.classList.add("hidden");
      return;
    }
    bar.classList.remove("hidden");
    const oppMeters = Math.floor(raceOppState.meters || 0);
    const statusTxt = raceOppState.alive ? `🏃 ${oppMeters}m` : `🩴 CATTURATO a ${oppMeters}m!`;
    el("esc-opp-status").textContent = `Avversario (${raceOppState.name}): ${statusTxt}`;

    const sabBtn = el("btn-esc-sabotage");
    sabBtn.classList.remove("hidden");
    sabBtn.disabled = sim.sabotageCooldown > 0 || !raceOppState.alive;
    sabBtn.textContent = sim.sabotageCooldown > 0
      ? `🍕 Sabotaggio (${Math.ceil(sim.sabotageCooldown)}s)`
      : "🍕 Lancia Ostacolo a " + raceOppState.name + "!";
  }

  async function sendOnlineSabotage() {
    if (!raceRoomCode || sim.sabotageCooldown > 0) return;
    sim.sabotageCooldown = 6;
    window.GarghirAudio.play("sting");
    await window.CloudTransport.update("escape_rooms/" + raceRoomCode, {
      sabotage: { from: raceSlot, name: raceName, ts: Date.now() }
    });
  }

  function syncMyProgressToCloud(alive) {
    if (!sim.online || !raceRoomCode) return;
    const now = Date.now();
    if (alive && now - lastSyncTs < 550) return;
    lastSyncTs = now;
    window.CloudTransport.update(`escape_rooms/${raceRoomCode}/players/${raceSlot}`, {
      name: raceName,
      face: myFaceDataUrl || "",
      meters: Math.floor(sim.meters),
      alive,
      stumbles: sim.stumbles
    });
  }

  // ===================== ARCADE RUNNER LOOP =====================
  function launchRun() {
    stopLoops();
    sim.running = true;
    sim.meters = 0;
    sim.speed = 260;
    sim.playerY = 0;
    sim.velY = 0;
    sim.ducking = false;
    sim.duckTimer = 0;
    sim.stumbles = 0;
    sim.invulnTimer = 0;
    sim.sciuraX = 48;
    sim.sciuraShout = "TE CIAPPI BALOSS!";
    sim.mustaShout = "YALLA CORRI HABIBI!";
    sim.shoutTimer = 2.0;
    sim.obstacles = [];
    sim.bonuses = [];
    sim.particles = [];
    sim.spawnTimer = 1.1;
    sim.bonusTimer = 5.0;
    sim.scrollX = 0;
    sim.animTime = 0;
    sim.sabotageCooldown = 3;

    el("esc-setup-panel").classList.add("hidden");
    el("esc-race-lobby").classList.add("hidden");
    el("esc-punish-panel").classList.add("hidden");
    el("esc-play-panel").classList.remove("hidden");
    el("esc-opp-bar").classList.toggle("hidden", !sim.online);
    el("btn-esc-sabotage").classList.toggle("hidden", !sim.online);

    window.GarghirAudio.play("sting");
    lastFrameTs = performance.now();
    rafId = requestAnimationFrame(gameLoop);
  }

  function doJump() {
    if (!sim.running) return;
    if (sim.playerY <= 2) {
      sim.velY = 560;
      sim.ducking = false;
      sim.duckTimer = 0;
      window.GarghirAudio.play("pop");
    }
  }

  function doDuck(active) {
    if (!sim.running) return;
    if (active) {
      sim.ducking = true;
      sim.duckTimer = 0.52;
      if (sim.playerY > 0) sim.velY = Math.min(sim.velY, -460); // fast drop!
    }
  }

  function spawnObstacle(isSabotage = false) {
    const tpl = OBSTACLE_TYPES[Math.floor(Math.random() * OBSTACLE_TYPES.length)];
    const y = tpl.lane === "low" ? GROUND_Y - tpl.h : GROUND_Y - 72;
    sim.obstacles.push({
      x: W + 24,
      y,
      w: tpl.w,
      h: tpl.h,
      label: tpl.label,
      lane: tpl.lane,
      rot: 0,
      sabotage: isSabotage
    });
    sim.mustaShout = isSabotage ? "BROBLEMA EXTRA!!" : tpl.yell;
    sim.shoutTimer = 1.5;
  }

  function spawnBonus() {
    sim.bonuses.push({
      x: W + 30,
      y: GROUND_Y - (Math.random() < 0.5 ? 36 : 92),
      r: 17,
      label: "⚡"
    });
  }

  function burstParticles(x, y, color) {
    for (let i = 0; i < 12; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 60 + Math.random() * 140;
      sim.particles.push({
        x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 40,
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
    sim.animTime += dt;
    sim.speed = Math.min(460, sim.speed + dt * 6.5);
    sim.meters += (sim.speed * dt) / 14;
    sim.scrollX = (sim.scrollX + sim.speed * dt) % 64;

    if (sim.shoutTimer > 0) sim.shoutTimer -= dt;
    if (sim.invulnTimer > 0) sim.invulnTimer -= dt;
    if (sim.sabotageCooldown > 0) sim.sabotageCooldown = Math.max(0, sim.sabotageCooldown - dt);

    // Jump physics
    if (sim.playerY > 0 || sim.velY > 0) {
      sim.playerY += sim.velY * dt;
      sim.velY -= 1580 * dt;
      if (sim.playerY <= 0) {
        sim.playerY = 0;
        sim.velY = 0;
      }
    }

    if (sim.duckTimer > 0) {
      sim.duckTimer -= dt;
      if (sim.duckTimer <= 0) sim.ducking = false;
    }

    // Smooth Sciura chase X based on stumbles
    const targetSciuraX = 46 + sim.stumbles * 52;
    sim.sciuraX += (targetSciuraX - sim.sciuraX) * Math.min(1, dt * 5);

    // Spawn obstacles
    sim.spawnTimer -= dt;
    if (sim.spawnTimer <= 0) {
      spawnObstacle(false);
      const baseGap = Math.max(0.75, 1.48 - sim.meters / 280);
      sim.spawnTimer = baseGap + Math.random() * 0.42;
    }

    // Spawn turbo coffee bonuses
    sim.bonusTimer -= dt;
    if (sim.bonusTimer <= 0) {
      spawnBonus();
      sim.bonusTimer = 5.5 + Math.random() * 3.5;
    }

    // Player hitbox
    const pH = sim.ducking ? 34 : 62;
    const pW = 30;
    const pLeft = PLAYER_X - pW / 2;
    const pTop = GROUND_Y - sim.playerY - pH;

    // Move & collide obstacles
    for (let i = sim.obstacles.length - 1; i >= 0; i--) {
      const ob = sim.obstacles[i];
      ob.x -= (sim.speed + (ob.sabotage ? 60 : 0)) * dt;
      ob.rot -= dt * 5;
      if (ob.x + ob.w < -20) {
        sim.obstacles.splice(i, 1);
        continue;
      }
      if (
        sim.invulnTimer <= 0 &&
        pLeft < ob.x + ob.w - 6 &&
        pLeft + pW > ob.x + 6 &&
        pTop < ob.y + ob.h - 6 &&
        pTop + pH > ob.y + 6
      ) {
        sim.obstacles.splice(i, 1);
        handleStumble();
        if (!sim.running) return;
      }
    }

    // Move & collect bonuses
    for (let i = sim.bonuses.length - 1; i >= 0; i--) {
      const b = sim.bonuses[i];
      b.x -= sim.speed * dt;
      if (b.x < -20) {
        sim.bonuses.splice(i, 1);
        continue;
      }
      if (
        pLeft < b.x + b.r &&
        pLeft + pW > b.x - b.r &&
        pTop < b.y + b.r &&
        pTop + pH > b.y - b.r
      ) {
        sim.bonuses.splice(i, 1);
        if (sim.stumbles > 0) sim.stumbles -= 1;
        sim.meters += 15;
        burstParticles(b.x, b.y, "#00D26A");
        window.GarghirAudio.play("chime");
        sim.sciuraShout = "FERMET PIRLA!!";
        sim.shoutTimer = 1.4;
      }
    }

    // Particles
    for (let i = sim.particles.length - 1; i >= 0; i--) {
      const pt = sim.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += 320 * dt;
      pt.life -= dt;
      if (pt.life <= 0) sim.particles.splice(i, 1);
    }

    // Update HUD text
    el("esc-hud-meters").textContent = `${Math.floor(sim.meters)} m`;
    const hearts = 3 - sim.stumbles;
    el("esc-hud-hearts").textContent = "❤️".repeat(Math.max(0, hearts)) + "🖤".repeat(Math.min(3, sim.stumbles));

    if (sim.online) {
      syncMyProgressToCloud(true);
      updateOnlineRaceHud();
    }
  }

  function handleStumble() {
    sim.stumbles += 1;
    sim.invulnTimer = 1.05;
    burstParticles(PLAYER_X, GROUND_Y - sim.playerY - 30, "#FF2E63");
    if (sim.stumbles >= 3) {
      sim.running = false;
      lastRunMeters = Math.floor(sim.meters);
      syncMyProgressToCloud(false);
      window.GarghirAudio.play("siren");
      window.CharacterStage.fireStamp("CATTURATO!");
      setTimeout(openPunishmentScene, 480);
    } else {
      window.GarghirAudio.play("buzzer");
      sim.sciuraShout = sim.stumbles === 2 ? "SONO DIETRO EL CÙU!!" : "ADESS TE CIAPPI!!";
      sim.shoutTimer = 1.8;
    }
  }

  function drawSim() {
    const canvas = el("esc-canvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");

    // Bright Pop Milan Sky
    const skyGrad = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
    skyGrad.addColorStop(0, "#59D5FF");
    skyGrad.addColorStop(1, "#FFF3D1");
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, W, H);

    // Fun stylized Duomo / Milan buildings silhouettes scrolling in background
    ctx.fillStyle = "rgba(40, 54, 255, 0.14)";
    const bgOffset = (sim.scrollX * 0.45) % 160;
    for (let x = -bgOffset; x < W + 160; x += 160) {
      ctx.fillRect(x + 10, 128, 38, GROUND_Y - 128);
      ctx.fillRect(x + 62, 102, 46, GROUND_Y - 102);
      // Duomo spire hint
      ctx.beginPath();
      ctx.moveTo(x + 85, 74);
      ctx.lineTo(x + 96, 102);
      ctx.lineTo(x + 74, 102);
      ctx.closePath();
      ctx.fill();
      ctx.fillRect(x + 120, 144, 30, GROUND_Y - 144);
    }

    // Street / Sidewalk
    ctx.fillStyle = "#FFD23F";
    ctx.fillRect(0, GROUND_Y, W, H - GROUND_Y);
    ctx.fillStyle = "#171219";
    ctx.fillRect(0, GROUND_Y, W, 5);
    // Dashed road stripes
    ctx.fillStyle = "#FF7A00";
    for (let x = -sim.scrollX; x < W + 64; x += 64) {
      ctx.fillRect(x, GROUND_Y + 20, 34, 7);
    }

    // Draw Musta on the right tossing obstacles!
    const mustaY = 74 + Math.sin(sim.animTime * 6) * 8;
    ctx.save();
    ctx.translate(W - 44, mustaY);
    // Flying carpet / pizza box platform
    ctx.fillStyle = "#FF2E63";
    ctx.strokeStyle = "#171219";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(-28, 22, 56, 12, 6);
    ctx.fill();
    ctx.stroke();
    // Musta head + green cap
    ctx.fillStyle = "#F3CFA8";
    ctx.beginPath();
    ctx.arc(0, 4, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#00D26A";
    ctx.beginPath();
    ctx.arc(0, -4, 17, Math.PI, 0);
    ctx.fill();
    ctx.stroke();
    ctx.fillRect(-22, -6, 32, 6);
    // Musta mischievous grin
    ctx.fillStyle = "#171219";
    ctx.fillRect(-7, 2, 4, 4);
    ctx.fillRect(3, 2, 4, 4);
    ctx.beginPath();
    ctx.arc(0, 9, 6, 0, Math.PI);
    ctx.stroke();
    ctx.restore();

    // Musta speech bubble
    if (sim.shoutTimer > 0 && sim.mustaShout) {
      drawSpeechBubble(ctx, W - 124, mustaY - 34, sim.mustaShout, "#00D26A");
    }

    // Draw La Sciura chasing furiously on the left!
    const scX = sim.sciuraX;
    const scBob = Math.abs(Math.sin(sim.animTime * 15)) * 7;
    ctx.save();
    ctx.translate(scX, GROUND_Y - 36 - scBob);
    // Running legs
    const legSwing = Math.sin(sim.animTime * 16) * 14;
    ctx.strokeStyle = "#171219";
    ctx.lineWidth = 5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-4, 14); ctx.lineTo(-4 + legSwing, 34);
    ctx.moveTo(4, 14); ctx.lineTo(4 - legSwing, 34);
    ctx.stroke();
    // Burgundy jacket body
    ctx.fillStyle = "#B5174B";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(-14, -12, 28, 30, 8);
    ctx.fill();
    ctx.stroke();
    // Raised arm waving giant slipper!
    const armWave = Math.sin(sim.animTime * 20) * 0.55;
    ctx.save();
    ctx.translate(10, -4);
    ctx.rotate(-0.8 + armWave);
    ctx.strokeStyle = "#171219";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.lineTo(22, -10);
    ctx.stroke();
    ctx.font = "22px sans-serif";
    ctx.fillText("🩴", 14, -6);
    ctx.restore();
    // Blonde bob + angry face
    ctx.fillStyle = "#FFD23F";
    ctx.beginPath();
    ctx.arc(0, -24, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#F3CFA8";
    ctx.beginPath();
    ctx.arc(2, -23, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Glasses + angry brows
    ctx.strokeStyle = "#171219";
    ctx.lineWidth = 2.5;
    ctx.strokeRect(-4, -24, 7, 5);
    ctx.strokeRect(5, -24, 7, 5);
    ctx.beginPath();
    ctx.moveTo(-4, -29); ctx.lineTo(3, -26);
    ctx.moveTo(12, -29); ctx.lineTo(5, -26);
    ctx.stroke();
    ctx.restore();

    if (sim.shoutTimer > 0 && sim.sciuraShout) {
      drawSpeechBubble(ctx, Math.max(8, scX - 24), GROUND_Y - 118, sim.sciuraShout, "#FFD23F");
    }

    // Draw ESCAPING PLAYER (with uploaded FACE STICKER!)
    const flash = sim.invulnTimer > 0 && Math.floor(sim.animTime * 16) % 2 === 0;
    if (!flash) {
      drawRunnerPlayer(ctx, PLAYER_X, GROUND_Y - sim.playerY, sim.ducking, sim.animTime);
    }

    // Draw Obstacles
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    sim.obstacles.forEach((ob) => {
      ctx.save();
      ctx.translate(ob.x + ob.w / 2, ob.y + ob.h / 2);
      if (ob.sabotage) {
        ctx.fillStyle = "#FF2E63";
        ctx.beginPath();
        ctx.arc(0, 0, 22, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.rotate(ob.rot);
      ctx.font = "30px sans-serif";
      ctx.fillText(ob.label, 0, 2);
      ctx.restore();
    });

    // Draw Bonuses
    sim.bonuses.forEach((b) => {
      ctx.save();
      ctx.translate(b.x, b.y + Math.sin(sim.animTime * 8) * 4);
      ctx.fillStyle = "#00D26A";
      ctx.strokeStyle = "#171219";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, b.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.font = "18px sans-serif";
      ctx.fillText(b.label, 0, 2);
      ctx.restore();
    });

    // Particles
    sim.particles.forEach((pt) => {
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x - 3, pt.y - 3, 7, 7);
    });
  }

  function drawRunnerPlayer(ctx, x, footY, ducking, t) {
    ctx.save();
    ctx.translate(x, footY);
    const runCycle = Math.sin(t * 18);

    // Legs
    ctx.strokeStyle = "#171219";
    ctx.lineWidth = 5;
    ctx.lineCap = "round";
    if (ducking) {
      // Sliding pose!
      ctx.beginPath();
      ctx.moveTo(-4, -10); ctx.lineTo(18, -4);
      ctx.moveTo(-12, -10); ctx.lineTo(8, -2);
      ctx.stroke();
      ctx.fillStyle = "#2836FF";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(-20, -24, 30, 16, 7);
      ctx.fill();
      ctx.stroke();
      drawFaceSticker(ctx, -12, -30, 18);
    } else {
      ctx.beginPath();
      ctx.moveTo(-3, -20); ctx.lineTo(-3 + runCycle * 15, -2);
      ctx.moveTo(3, -20); ctx.lineTo(3 - runCycle * 15, -2);
      ctx.stroke();
      // Arms flailing in panic!
      ctx.beginPath();
      ctx.moveTo(-8, -36); ctx.lineTo(-22, -46 + runCycle * 8);
      ctx.moveTo(8, -36); ctx.lineTo(22, -46 - runCycle * 8);
      ctx.stroke();
      // Shirt body
      ctx.fillStyle = "#2836FF";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(-12, -42, 24, 24, 7);
      ctx.fill();
      ctx.stroke();
      // Giant mounted Face Sticker!
      drawFaceSticker(ctx, 0, -58, 22);
    }

    // Panic sweat drop when Sciura is close!
    if (sim.stumbles >= 1) {
      ctx.fillStyle = "#00C2FF";
      ctx.beginPath();
      ctx.arc(24, ducking ? -38 : -68, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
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
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = "#171219";
      ctx.stroke();
    } else {
      // Funny panicked default sticker face
      ctx.fillStyle = "#FFE066";
      ctx.strokeStyle = "#171219";
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#171219";
      ctx.font = `${Math.round(r * 1.15)}px sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("😱", cx, cy + 2);
      ctx.restore();
    }
  }

  function drawSpeechBubble(ctx, x, y, text, bg) {
    ctx.save();
    ctx.font = "900 11px Nunito, sans-serif";
    const pad = 8;
    const w = Math.min(200, ctx.measureText(text).width + pad * 2);
    const clampedX = Math.max(6, Math.min(W - w - 6, x));
    ctx.fillStyle = bg || "#FFFFFF";
    ctx.strokeStyle = "#171219";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(clampedX, y, w, 24, 9);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#171219";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(text.slice(0, 28), clampedX + pad, y + 12);
    ctx.restore();
  }

  // ===================== ANIMATED CARTOON PUNISHMENT FINALE =====================
  function openPunishmentScene(forcedIndex) {
    stopLoops();
    const list = deps.punishments || [];
    if (list.length === 0) return;

    const idx =
      typeof forcedIndex === "number"
        ? forcedIndex % list.length
        : Math.floor(Math.random() * list.length);
    activePunishment = Object.assign({ _idx: idx }, list[idx]);

    el("esc-play-panel").classList.add("hidden");
    el("esc-punish-panel").classList.remove("hidden");

    el("pun-badge").textContent = activePunishment.badge || "CATTURATO!";
    el("pun-title").textContent = activePunishment.title;
    el("pun-score").textContent = `Hai resistito ${lastRunMeters} metri prima di farti beccare!`;

    window.CharacterStage.renderPortrait(
      el("pun-judge-portrait"),
      activePunishment.character || "sciura",
      activePunishment.expression || "angry",
      "shake"
    );
    const charObj = window.CharacterStage.getCharacter(activePunishment.character || "sciura");
    el("pun-judge-name").textContent = charObj ? charObj.name : "La Sciura";
    el("pun-judge-line").textContent = activePunishment.line;

    // Online winner check text
    const raceRes = el("pun-race-result");
    if (sim.online && raceOppState) {
      const oppM = Math.floor(raceOppState.meters || 0);
      raceRes.textContent = raceOppState.alive
        ? `📡 ${raceOppState.name} sta ancora scappando (${oppM}m)!`
        : lastRunMeters >= oppM
          ? `🏆 HAI VINTO LA GARA LIVE! (${lastRunMeters}m vs ${oppM}m di ${raceOppState.name})!`
          : `💀 ${raceOppState.name} ti ha battuto (${oppM}m vs i tuoi ${lastRunMeters}m)!`;
      raceRes.classList.remove("hidden");
    } else {
      raceRes.classList.add("hidden");
    }

    // Bind Archive pin
    const pinBtn = el("btn-pun-archive");
    pinBtn.disabled = false;
    pinBtn.textContent = "📌 Salva Punizione nell'Archivio";
    pinBtn.onclick = async () => {
      pinBtn.disabled = true;
      await window.GarghirArchive.pinEntry({
        modeLabel: "🏃 Fuga dalla Sciura!",
        prompt: `Punizione: ${activePunishment.title}`,
        p1: raceName,
        a1: `Catturato a ${lastRunMeters} metri!`,
        p2: sim.online && raceOppState ? raceOppState.name : "La Sciura",
        a2: sim.online && raceOppState ? `${Math.floor(raceOppState.meters || 0)} metri` : "Vittoria schiacciante!",
        roast: activePunishment.line
      });
      pinBtn.textContent = "✅ Inchiodato nell'Archivio!";
    };

    window.GarghirAudio.play(activePunishment.sfx || "stamp");
    startPunishmentAnimation(activePunishment.id);
  }

  function startPunishmentAnimation(punId) {
    if (punishRafId) cancelAnimationFrame(punishRafId);
    const startTs = performance.now();
    let lastSmackBeat = -1;

    function tick(now) {
      const t = (now - startTs) / 1000;
      const canvas = el("pun-canvas");
      if (!canvas || el("esc-punish-panel").classList.contains("hidden")) return;
      const ctx = canvas.getContext("2d");
      const pw = canvas.width;
      const ph = canvas.height;

      // Comic starburst backdrop
      ctx.fillStyle = "#FFF3D1";
      ctx.fillRect(0, 0, pw, ph);
      ctx.save();
      ctx.translate(pw / 2, ph / 2);
      for (let i = 0; i < 16; i++) {
        ctx.fillStyle = i % 2 === 0 ? "rgba(255, 46, 99, 0.14)" : "rgba(255, 210, 63, 0.22)";
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, 260, (i * Math.PI) / 8 + t * 0.25, ((i + 1) * Math.PI) / 8 + t * 0.25);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // Floor
      ctx.fillStyle = "#FFD23F";
      ctx.fillRect(0, ph - 36, pw, 36);
      ctx.fillStyle = "#171219";
      ctx.fillRect(0, ph - 36, pw, 4);

      if (punId === "ciabatta") {
        // SLAPSTICK CARTOON ASS-BEATING WITH LA SCIURA'S SLIPPER!
        const beat = Math.floor(t * 2.4);
        const phase = (t * 2.4) % 1;
        const impact = phase > 0.42 && phase < 0.62;
        if (impact && beat !== lastSmackBeat && beat < 6) {
          lastSmackBeat = beat;
          window.GarghirAudio.play("stamp");
        }
        const bounceY = impact ? -12 : 0;

        // Victim bent over a stool/bench!
        ctx.fillStyle = "#8C583A";
        ctx.strokeStyle = "#171219";
        ctx.lineWidth = 3;
        ctx.fillRect(215, ph - 66, 95, 16);
        ctx.strokeRect(215, ph - 66, 95, 16);
        ctx.fillRect(225, ph - 50, 10, 14);
        ctx.fillRect(290, ph - 50, 10, 14);

        // Victim body bent horizontally
        ctx.save();
        ctx.translate(260, ph - 82 + bounceY);
        ctx.fillStyle = "#2836FF";
        ctx.beginPath();
        ctx.roundRect(-42, -12, 74, 28, 12);
        ctx.fill();
        ctx.stroke();
        // Cartoon butt target (blushes red on impact!)
        ctx.fillStyle = impact ? "#FF2E63" : "#FFB3C6";
        ctx.beginPath();
        ctx.arc(-36, -4, 15, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Victim's face sticker at front panicking!
        drawFaceSticker(ctx, 44, -6, 26);
        // Dizzy stars
        ctx.font = "18px sans-serif";
        ctx.fillText(impact ? "💫" : "😭", 72, -26);
        ctx.restore();

        // La Sciura standing left swinging giant slipper!
        ctx.save();
        ctx.translate(135, ph - 86);
        ctx.fillStyle = "#B5174B";
        ctx.beginPath();
        ctx.roundRect(-18, -14, 36, 50, 10);
        ctx.fill();
        ctx.stroke();
        // Sciura head
        ctx.fillStyle = "#FFD23F";
        ctx.beginPath();
        ctx.arc(0, -32, 22, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#F3CFA8";
        ctx.beginPath();
        ctx.arc(4, -30, 15, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Swinging arm + giant slipper
        const swingAngle = phase < 0.45 ? -1.4 + phase * 1.1 : phase < 0.65 ? 0.55 : 0.55 - (phase - 0.65) * 4.5;
        ctx.save();
        ctx.translate(10, -8);
        ctx.rotate(swingAngle);
        ctx.strokeStyle = "#171219";
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(0, 0); ctx.lineTo(54, 0);
        ctx.stroke();
        ctx.font = "34px sans-serif";
        ctx.fillText("🩴", 48, 8);
        ctx.restore();
        ctx.restore();

        // Comic SMACK! burst!
        if (impact) {
          ctx.save();
          ctx.translate(222, ph - 115);
          ctx.rotate(-0.14);
          ctx.fillStyle = "#FF2E63";
          ctx.strokeStyle = "#171219";
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.roundRect(-52, -20, 104, 38, 12);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = "#FFD23F";
          ctx.font = "900 20px Bungee, Arial Black, sans-serif";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText("SMACK!!", 0, 0);
          ctx.restore();
        }
      } else if (punId === "rucola") {
        // Shower of Rucola & Mozzarella on victim's face sticker!
        drawFaceSticker(ctx, pw / 2, ph - 82, 40);
        for (let i = 0; i < 14; i++) {
          const fy = ((t * 140 + i * 38) % (ph - 20));
          const fx = pw / 2 - 90 + ((i * 47) % 180);
          ctx.font = "26px sans-serif";
          ctx.fillText(i % 2 === 0 ? "🌿" : "🧀", fx, fy);
        }
        ctx.font = "900 18px Bungee, Arial Black, sans-serif";
        ctx.fillStyle = "#008A46";
        ctx.textAlign = "center";
        ctx.fillText("BIZZA UMANA PRONTA!", pw / 2, 30);
      } else if (punId === "forno") {
        // Brick Pizza Oven with victim face peeking out!
        ctx.fillStyle = "#C94A2A";
        ctx.strokeStyle = "#171219";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(pw / 2, ph - 36, 92, Math.PI, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Oven fire arch
        ctx.fillStyle = "#2E120B";
        ctx.beginPath();
        ctx.arc(pw / 2, ph - 36, 56, Math.PI, 0);
        ctx.closePath();
        ctx.fill();
        // Victim sticker shaking inside!
        drawFaceSticker(ctx, pw / 2 + Math.sin(t * 24) * 3, ph - 66, 28);
        ctx.font = "28px sans-serif";
        ctx.fillText("🔥", pw / 2 - 42, ph - 46 + Math.sin(t * 10) * 4);
        ctx.fillText("🔥", pw / 2 + 24, ph - 46 + Math.cos(t * 10) * 4);
        ctx.font = "900 18px Bungee, Arial Black, sans-serif";
        ctx.fillStyle = "#FF2E63";
        ctx.textAlign = "center";
        ctx.fillText("250°C · 10 MINUTI HABIBI!", pw / 2, 28);
      } else if (punId === "conto") {
        // Crushed under a giant glowing 300€ receipt!
        drawFaceSticker(ctx, pw / 2 - 68, ph - 78, 34);
        const dropY = Math.min(ph - 122, -40 + t * 240);
        ctx.save();
        ctx.translate(pw / 2 + 34, dropY);
        ctx.fillStyle = "#FFFFFF";
        ctx.strokeStyle = "#171219";
        ctx.lineWidth = 4;
        ctx.fillRect(-55, -34, 110, 92);
        ctx.strokeRect(-55, -34, 110, 92);
        ctx.fillStyle = "#FF2E63";
        ctx.font = "900 22px Bungee, Arial Black, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("300€", 0, 12);
        ctx.fillStyle = "#171219";
        ctx.font = "800 11px Nunito, sans-serif";
        ctx.fillText("TOTALE CONTO", 0, -14);
        ctx.fillText("+ MANCIA SCIURA", 0, 36);
        ctx.restore();
      } else {
        // SPLAT! Giant Pie in the face!
        drawFaceSticker(ctx, pw / 2, ph - 92, 42);
        const splat = Math.min(1, t * 2.2);
        ctx.save();
        ctx.translate(pw / 2, ph - 92);
        ctx.scale(splat, splat);
        ctx.fillStyle = "#FFFFFF";
        ctx.strokeStyle = "#171219";
        ctx.lineWidth = 3;
        for (let i = 0; i < 7; i++) {
          const a = (i * Math.PI * 2) / 7;
          ctx.beginPath();
          ctx.arc(Math.cos(a) * 20, Math.sin(a) * 16, 17, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        ctx.font = "30px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("🍒", 0, 6);
        ctx.restore();
        ctx.font = "900 20px Bungee, Arial Black, sans-serif";
        ctx.fillStyle = "#FF2E63";
        ctx.textAlign = "center";
        ctx.fillText("SPLAT IN PIAZZA DUOMO!", pw / 2, 30);
      }

      punishRafId = requestAnimationFrame(tick);
    }

    punishRafId = requestAnimationFrame(tick);
  }

  function wireEvents() {
    el("btn-esc-back").addEventListener("click", () => {
      leaveRace();
      window.GarghirAudio.play("pop");
      deps.showView("home");
    });

    el("esc-face-file").addEventListener("change", async (e) => {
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
        el("esc-face-status").textContent = "❌ Impossibile leggere la foto.";
      }
      e.target.value = "";
    });

    el("btn-esc-face-clear").addEventListener("click", () => {
      myFaceDataUrl = null;
      myFaceImg = null;
      try { window.localStorage.removeItem(FACE_KEY); } catch (_) {}
      refreshFacePreview();
      window.GarghirAudio.play("pop");
    });

    el("btn-esc-solo").addEventListener("click", startSolo);
    el("btn-esc-create").addEventListener("click", createOnlineRace);
    el("btn-esc-join").addEventListener("click", joinOnlineRace);

    el("btn-esc-rl-start").addEventListener("click", async () => {
      if (!raceRoomCode || raceSlot !== 0) return;
      await window.CloudTransport.update("escape_rooms/" + raceRoomCode, { phase: "racing" });
    });

    el("btn-esc-rl-leave").addEventListener("click", () => {
      leaveRace();
      open("");
    });

    // Mobile & mouse arcade controls
    el("btn-esc-jump").addEventListener("pointerdown", (e) => {
      e.preventDefault();
      doJump();
    });
    el("btn-esc-duck").addEventListener("pointerdown", (e) => {
      e.preventDefault();
      doDuck(true);
    });
    el("btn-esc-sabotage").addEventListener("click", sendOnlineSabotage);
    el("btn-esc-quit").addEventListener("click", () => {
      leaveRace();
      open("");
    });

    // Keyboard controls (Space / Up / Down)
    window.addEventListener("keydown", (e) => {
      if (!sim.running) return;
      if (e.code === "Space" || e.code === "ArrowUp" || e.code === "KeyW") {
        e.preventDefault();
        doJump();
      } else if (e.code === "ArrowDown" || e.code === "KeyS") {
        e.preventDefault();
        doDuck(true);
      }
    });

    // Punishment buttons
    el("btn-pun-cycle").addEventListener("click", () => {
      if (!activePunishment) return;
      openPunishmentScene((activePunishment._idx || 0) + 1);
    });

    el("btn-pun-retry").addEventListener("click", async () => {
      if (sim.online && raceRoomCode && raceSlot === 0) {
        await window.CloudTransport.update("escape_rooms/" + raceRoomCode, { phase: "lobby" });
      } else if (sim.online) {
        el("pun-race-result").textContent = "⏳ Attendi che l'Host riapra la stanza o premi Esci!";
      } else {
        launchRun();
      }
    });

    el("btn-pun-exit").addEventListener("click", () => {
      leaveRace();
      open("");
    });
  }

  return { init, open, leaveRace };
})();
