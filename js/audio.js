/**
 * GARGHIROVERSE 2.0 — Procedural Web Audio SFX Engine
 * Funziona subito senza file MP3 esterni!
 */
window.GarghirAudio = (function () {
  let ctx = null;
  let muted = false;
  let volume = 0.35;

  function ensureContext() {
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
    }
    if (ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function tone(freq, startOffset, duration, type = "square", gainScale = 1, endFreq = null) {
    const audio = ensureContext();
    if (!audio || muted) return;
    const now = audio.currentTime + startOffset;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume * gainScale, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(audio.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function noiseBurst(startOffset, duration, gainScale = 0.6) {
    const audio = ensureContext();
    if (!audio || muted) return;
    const sampleCount = Math.floor(audio.sampleRate * duration);
    const buffer = audio.createBuffer(1, sampleCount, audio.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / sampleCount);
    }
    const source = audio.createBufferSource();
    source.buffer = buffer;
    const gain = audio.createGain();
    const now = audio.currentTime + startOffset;
    gain.gain.setValueAtTime(volume * gainScale, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    source.connect(gain);
    gain.connect(audio.destination);
    source.start(now);
  }

  const effects = {
    pop() {
      tone(520, 0, 0.08, "sine", 0.65, 780);
    },
    tick() {
      tone(880, 0, 0.04, "square", 0.22, 620);
    },
    stamp() {
      // Heavy rubber stamp THUD
      tone(150, 0, 0.16, "triangle", 1.1, 42);
      noiseBurst(0, 0.09, 0.7);
    },
    buzzer() {
      tone(160, 0, 0.22, "sawtooth", 0.55, 118);
      tone(156, 0.24, 0.28, "sawtooth", 0.55, 100);
    },
    siren() {
      tone(620, 0, 0.24, "sawtooth", 0.32, 980);
      tone(980, 0.24, 0.24, "sawtooth", 0.32, 580);
      tone(620, 0.48, 0.24, "sawtooth", 0.32, 980);
    },
    sting() {
      // Dramatic court chord
      tone(220, 0, 0.42, "sawtooth", 0.25);
      tone(261.6, 0.03, 0.42, "triangle", 0.32);
      tone(329.6, 0.06, 0.46, "triangle", 0.28);
    },
    gasp() {
      tone(320, 0, 0.14, "sine", 0.55, 680);
      tone(680, 0.14, 0.18, "triangle", 0.4, 520);
    },
    chime() {
      tone(523.25, 0, 0.12, "triangle", 0.45);
      tone(659.25, 0.09, 0.14, "triangle", 0.45);
      tone(783.99, 0.18, 0.24, "triangle", 0.5);
    },
    win() {
      tone(523.25, 0, 0.12, "square", 0.25);
      tone(659.25, 0.11, 0.12, "square", 0.25);
      tone(783.99, 0.22, 0.14, "square", 0.28);
      tone(1046.5, 0.34, 0.38, "triangle", 0.4);
    }
  };

  return {
    play(name) {
      if (muted) return;
      const fn = effects[name];
      if (fn) fn();
    },
    setMuted(val) {
      muted = Boolean(val);
      return muted;
    },
    toggleMute() {
      muted = !muted;
      if (!muted) effects.pop();
      return muted;
    },
    isMuted() {
      return muted;
    },
    setVolume(v) {
      if (typeof v === "number" && v >= 0 && v <= 1) {
        volume = v;
      }
    }
  };
})();
