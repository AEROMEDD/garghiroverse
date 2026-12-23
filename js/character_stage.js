/**
 * GARGHIROVERSE 2.0 — Expression Director (Musta & La Sciura)
 * - Seleziona sempre l'espressione esplicita passata dal dialogo (zero indovinelli sul testo)
 * - Se useImages: true e l'immagine manca, ripiega sul badge SVG di QUELL'esatta espressione
 * - Supporta Reaction Card singola e conversazioni multi-battuta
 */
window.CharacterStage = (function () {
  let manifest = null;
  let forceUseImages = null;
  let cloudImageOverrides = { musta: {}, sciura: {} };

  function setCloudImageOverrides(overrides) {
    cloudImageOverrides = {
      musta: (overrides && overrides.musta) || {},
      sciura: (overrides && overrides.sciura) || {}
    };
  }

  function launchConfetti(count = 28) {
    const colors = ["#FF2E63", "#FFD23F", "#2B3BFF", "#00D26A", "#FF7A00", "#A259FF"];
    const layer = document.createElement("div");
    layer.className = "confetti-layer";
    for (let i = 0; i < count; i++) {
      const piece = document.createElement("span");
      piece.className = "confetti-piece";
      piece.style.left = Math.random() * 100 + "vw";
      piece.style.background = colors[i % colors.length];
      piece.style.animationDelay = (Math.random() * 0.25).toFixed(2) + "s";
      piece.style.animationDuration = (0.9 + Math.random() * 0.9).toFixed(2) + "s";
      piece.style.transform = `rotate(${Math.floor(Math.random() * 360)}deg)`;
      layer.appendChild(piece);
    }
    document.body.appendChild(layer);
    setTimeout(() => layer.remove(), 2100);
  }


  // Configurazione facciale espressiva per tutti i 15 mood (SVG placeholder)
  const FACE_SPECS = {
    neutral:      { browL: "M38 66 L54 66", browR: "M66 66 L82 66", eye: "dot",    mouth: "M48 92 L72 92", badge: "" },
    welcoming:    { browL: "M38 62 Q46 56 54 62", browR: "M66 62 Q74 56 82 62", eye: "dot", mouth: "M46 88 Q60 103 74 88", badge: "👋" },
    thinking:     { browL: "M38 63 L54 65", browR: "M66 59 L82 55", eye: "dot",    mouth: "M50 93 Q58 89 68 92", badge: "🤔" },
    suspicious:   { browL: "M38 64 L54 68", browR: "M66 63 L82 60", eye: "squint", mouth: "M48 94 L70 90", badge: "🧐" },
    shocked:      { browL: "M38 56 Q46 50 54 56", browR: "M66 56 Q74 50 82 56", eye: "wide", mouth: "M60 93 m-8 0 a8 10 0 1 0 16 0 a8 10 0 1 0 -16 0", badge: "⚡" },
    laughing:     { browL: "M38 61 Q46 56 54 62", browR: "M66 62 Q74 56 82 61", eye: "happy", mouth: "M44 86 Q60 108 76 86 Z", badge: "😂" },
    angry:        { browL: "M38 58 L55 68", browR: "M82 58 L65 68", eye: "dot",    mouth: "M46 97 Q60 85 74 97", badge: "💢" },
    confident:    { browL: "M38 63 L54 63", browR: "M66 61 L82 57", eye: "dot",    mouth: "M47 91 Q62 99 75 86", badge: "😎" },
    panicking:    { browL: "M38 62 L54 56", browR: "M66 56 L82 62", eye: "wide",   mouth: "M46 94 Q53 86 60 94 T74 94", badge: "🚨" },
    celebrating:  { browL: "M38 59 Q46 53 54 59", browR: "M66 59 Q74 53 82 59", eye: "happy", mouth: "M44 85 Q60 109 76 85 Z", badge: "🎉" },
    disappointed: { browL: "M38 66 L54 62", browR: "M66 62 L82 66", eye: "half",   mouth: "M48 97 Q60 89 72 97", badge: "😒" },
    mischievous:  { browL: "M38 60 L54 66", browR: "M66 66 L82 60", eye: "squint", mouth: "M46 90 Q60 102 76 87", badge: "😈" },
    exhausted:    { browL: "M38 67 L54 64", browR: "M66 64 L82 67", eye: "closed", mouth: "M49 95 Q60 90 71 95", badge: "😮‍💨" },
    questioning:  { browL: "M38 65 L54 65", browR: "M66 58 Q74 52 82 58", eye: "dot", mouth: "M50 93 Q56 97 65 92", badge: "❓" },
    facepalm:     { browL: "M38 66 L54 64", browR: "M66 64 L82 66", eye: "closed", mouth: "M50 94 L70 94", badge: "🤦" }
  };

  function setManifest(data) {
    manifest = data;
  }

  function setForceUseImages(val) {
    forceUseImages = val;
  }

  function getUseImages(charData) {
    if (forceUseImages !== null) return forceUseImages;
    return Boolean(charData && charData.useImages);
  }

  function getCharacter(id) {
    if (!manifest || !manifest.characters) return null;
    return manifest.characters[id] || manifest.characters.musta || null;
  }

  function getExpressionMeta(exprId) {
    if (!manifest || !manifest.expressionCatalog) return { id: exprId || "neutral", label: exprId || "Neutro", defaultAnim: "entrance" };
    return (
      manifest.expressionCatalog.find((e) => e.id === exprId) ||
      manifest.expressionCatalog[0]
    );
  }

  function buildSvgDataUri(charId, exprId) {
    const face = FACE_SPECS[exprId] || FACE_SPECS.neutral;
    const isSciura = charId === "sciura";
    const bg = isSciura ? "#FFE066" : "#42F58D";
    const accent = isSciura ? "#FF2E63" : "#2B3BFF";
    const skin = "#F3CFA8";

    let eyesMarkup = "";
    if (face.eye === "dot") {
      eyesMarkup = `<circle cx="46" cy="74" r="4.2" fill="#121417"/><circle cx="74" cy="74" r="4.2" fill="#121417"/>`;
    } else if (face.eye === "wide") {
      eyesMarkup = `<circle cx="46" cy="74" r="6.8" fill="#FFFFFF" stroke="#121417" stroke-width="2.5"/><circle cx="46" cy="74" r="2.6" fill="#121417"/><circle cx="74" cy="74" r="6.8" fill="#FFFFFF" stroke="#121417" stroke-width="2.5"/><circle cx="74" cy="74" r="2.6" fill="#121417"/>`;
    } else if (face.eye === "squint") {
      eyesMarkup = `<rect x="39" y="72" width="14" height="5" rx="2.5" fill="#121417"/><rect x="67" y="72" width="14" height="5" rx="2.5" fill="#121417"/>`;
    } else if (face.eye === "happy") {
      eyesMarkup = `<path d="M40 76 Q46 68 52 76" fill="none" stroke="#121417" stroke-width="4" stroke-linecap="round"/><path d="M68 76 Q74 68 80 76" fill="none" stroke="#121417" stroke-width="4" stroke-linecap="round"/>`;
    } else if (face.eye === "half") {
      eyesMarkup = `<path d="M40 73 L52 73" stroke="#121417" stroke-width="3.5" stroke-linecap="round"/><circle cx="46" cy="76" r="3.2" fill="#121417"/><path d="M68 73 L80 73" stroke="#121417" stroke-width="3.5" stroke-linecap="round"/><circle cx="74" cy="76" r="3.2" fill="#121417"/>`;
    } else {
      eyesMarkup = `<path d="M40 75 Q46 80 52 75" fill="none" stroke="#121417" stroke-width="3.5" stroke-linecap="round"/><path d="M68 75 Q74 80 80 75" fill="none" stroke="#121417" stroke-width="3.5" stroke-linecap="round"/>`;
    }

    const mouthFill = exprId === "laughing" || exprId === "celebrating" ? "#FFFFFF" : "none";
    const headDecor = isSciura
      ? `
        <!-- Blonde bob -->
        <path d="M22 68 Q22 24 60 22 Q98 24 98 68 L98 92 Q90 96 86 88 L86 58 Q60 40 34 58 L34 88 Q30 96 22 92 Z" fill="#F2C85B" stroke="#050607" stroke-width="3.5"/>
        <!-- Burgundy jacket -->
        <path d="M18 122 Q60 100 102 122 L106 140 L14 140 Z" fill="#7A1F33" stroke="#050607" stroke-width="3.5"/>
        <path d="M46 108 L60 132 L74 108 Z" fill="#F4F1EA" stroke="#050607" stroke-width="2.5"/>
        <!-- Gold earrings -->
        <circle cx="28" cy="88" r="5" fill="#FFC845" stroke="#050607" stroke-width="2"/>
        <circle cx="92" cy="88" r="5" fill="#FFC845" stroke="#050607" stroke-width="2"/>
      `
      : `
        <!-- Burgundy apron + cream shirt -->
        <path d="M18 122 Q60 100 102 122 L106 140 L14 140 Z" fill="#F4F1EA" stroke="#050607" stroke-width="3.5"/>
        <path d="M36 109 L84 109 L88 140 L32 140 Z" fill="#7A1F33" stroke="#050607" stroke-width="3.5"/>
        <!-- Green rucola badge -->
        <path d="M60 116 Q70 118 65 128 Q60 132 55 128 Q50 118 60 116 Z" fill="#00F076" stroke="#050607" stroke-width="2"/>
      `;

    const faceFront = isSciura
      ? `
        <!-- Glasses low on nose -->
        <rect x="33" y="75" width="23" height="12" rx="4" fill="rgba(255,255,255,0.22)" stroke="#050607" stroke-width="3"/>
        <rect x="64" y="75" width="23" height="12" rx="4" fill="rgba(255,255,255,0.22)" stroke="#050607" stroke-width="3"/>
        <line x1="56" y1="80" x2="64" y2="80" stroke="#050607" stroke-width="3"/>
      `
      : `
        <!-- Musta green cap -->
        <path d="M26 56 Q28 24 60 24 Q92 24 94 56 Z" fill="#00B85C" stroke="#050607" stroke-width="3.5"/>
        <path d="M20 55 L100 55 Q102 62 94 63 L26 63 Q18 62 20 55 Z" fill="#00F076" stroke="#050607" stroke-width="3.5"/>
        <circle cx="60" cy="40" r="6" fill="#FFC845" stroke="#050607" stroke-width="2"/>
      `;

    const facepalmHand = exprId === "facepalm"
      ? `<path d="M40 70 Q58 55 76 72 L78 96 Q60 100 44 92 Z" fill="${skin}" stroke="#050607" stroke-width="3"/>`
      : "";

    const badgeMarkup = face.badge
      ? `<circle cx="96" cy="24" r="16" fill="#121417" stroke="${accent}" stroke-width="3"/><text x="96" y="30" font-size="16" text-anchor="middle">${face.badge}</text>`
      : "";

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 140">
      <rect width="120" height="140" fill="${bg}"/>
      <rect x="4" y="4" width="112" height="132" rx="14" fill="none" stroke="${accent}" stroke-width="3" stroke-dasharray="8 6" opacity="0.5"/>
      ${headDecor}
      <ellipse cx="60" cy="76" rx="31" ry="33" fill="${skin}" stroke="#050607" stroke-width="3.5"/>
      <path d="${face.browL}" fill="none" stroke="#050607" stroke-width="4" stroke-linecap="round"/>
      <path d="${face.browR}" fill="none" stroke="#050607" stroke-width="4" stroke-linecap="round"/>
      ${eyesMarkup}
      <path d="${face.mouth}" fill="${mouthFill}" stroke="#050607" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>
      ${faceFront}
      ${facepalmHand}
      ${badgeMarkup}
      <rect x="8" y="114" width="104" height="20" rx="6" fill="#050607" opacity="0.88"/>
      <text x="60" y="128" font-family="Arial Black, sans-serif" font-size="10" fill="${accent}" text-anchor="middle">${exprId.toUpperCase()}</text>
    </svg>`;

    return "data:image/svg+xml;charset=UTF-8," + encodeURIComponent(svg);
  }

  function renderPortrait(containerEl, charId, exprId, animationName) {
    if (!containerEl) return;
    const charData = getCharacter(charId);
    const resolvedExpr = exprId || "neutral";
    const imgPath = charData && charData.images ? charData.images[resolvedExpr] : null;
    const svgFallback = buildSvgDataUri(charId, resolvedExpr);

    containerEl.innerHTML = "";
    const img = document.createElement("img");
    img.alt = `${charData ? charData.name : charId} - ${resolvedExpr}`;

    const cloudOverride =
      cloudImageOverrides[charId] && cloudImageOverrides[charId][resolvedExpr]
        ? cloudImageOverrides[charId][resolvedExpr]
        : null;

    if (cloudOverride) {
      img.src = cloudOverride;
      img.onerror = function () {
        img.onerror = null;
        img.src = svgFallback;
        containerEl.dataset.source = "svg-fallback";
      };
      containerEl.dataset.source = "cloud-custom";
    } else if (getUseImages(charData) && imgPath) {
      img.src = imgPath;
      img.onerror = function () {
        img.onerror = null;
        img.src = svgFallback;
        containerEl.dataset.source = "svg-fallback";
      };
      containerEl.dataset.source = "webp";
    } else {
      img.src = svgFallback;
      containerEl.dataset.source = "svg";
    }

    containerEl.appendChild(img);

    // Trigger CSS animation reliably
    const animClass = "anim-" + (animationName || getExpressionMeta(resolvedExpr).defaultAnim || "entrance");
    containerEl.classList.remove("anim-entrance", "anim-bounce", "anim-zoom", "anim-shake", "anim-tilt", "anim-panic");
    void containerEl.offsetWidth;
    containerEl.classList.add(animClass);
  }

  function showReactionQueue(lines, onComplete) {
    if (!Array.isArray(lines) || lines.length === 0) return;
    const overlay = document.getElementById("reaction-overlay");
    const nameEl = document.getElementById("reaction-name");
    const exprEl = document.getElementById("reaction-expr");
    const portraitEl = document.getElementById("reaction-portrait");
    const textEl = document.getElementById("reaction-text");
    const progressEl = document.getElementById("reaction-progress");
    const nextBtn = document.getElementById("reaction-next-btn");
    const closeBtn = document.getElementById("reaction-close-btn");

    let index = 0;

    function finish() {
      overlay.classList.add("hidden");
      nextBtn.onclick = null;
      closeBtn.onclick = null;
      if (typeof onComplete === "function") onComplete();
    }

    function showCurrent() {
      const item = lines[index];
      const charData = getCharacter(item.character);
      const exprMeta = getExpressionMeta(item.expression);
      nameEl.textContent = charData ? charData.name : item.character;
      nameEl.style.color = charData ? charData.accent : "#00F076";
      exprEl.textContent = exprMeta.label.toUpperCase();
      textEl.textContent = item.text || "";

      renderPortrait(portraitEl, item.character, item.expression, item.animation || exprMeta.defaultAnim);
      if (item.sfx && window.GarghirAudio) {
        window.GarghirAudio.play(item.sfx);
      }

      if (lines.length > 1) {
        progressEl.textContent = `Battuta ${index + 1} di ${lines.length}`;
        nextBtn.textContent = index < lines.length - 1 ? "Avanti →" : "Chiudi";
      } else {
        progressEl.textContent = charData ? charData.role : "";
        nextBtn.textContent = "Ricevuto";
      }

      overlay.classList.remove("hidden");
    }

    nextBtn.onclick = function () {
      if (index < lines.length - 1) {
        index += 1;
        showCurrent();
      } else {
        finish();
      }
    };

    closeBtn.onclick = finish;
    showCurrent();
  }

  function fireStamp(text) {
    const container = document.getElementById("stamp-overlay");
    if (!container) return;
    container.innerHTML = "";
    const box = document.createElement("div");
    box.className = "stamp-box";
    box.textContent = text;
    container.appendChild(box);
    container.classList.remove("hidden");

    const shell = document.getElementById("app-shell");
    if (shell) {
      shell.classList.remove("screen-shake");
      void shell.offsetWidth;
      shell.classList.add("screen-shake");
    }
    if (window.GarghirAudio) {
      window.GarghirAudio.play("stamp");
    }
    setTimeout(() => {
      container.classList.add("hidden");
      container.innerHTML = "";
    }, 950);
  }

  return {
    setManifest,
    setForceUseImages,
    getCharacter,
    getExpressionMeta,
    renderPortrait,
    showReactionQueue,
    fireStamp,
    setCloudImageOverrides,
    launchConfetti
  };
})();
