// =========================================================
// Checker's Delight // app.js
// =========================================================

const STORAGE_KEY = "fn_tracker_state_v1";
const UI_KEY = "solver_tracker_ui_v1";
const MEDIA_DB_NAME = "solver_tracker_media_v1";
const MEDIA_STORE = "assets";
const DEFAULT_MUSIC_SRC = "./tema.mp3";
const DEFAULT_MUSIC_NAME = "tonytonychopper999 — GIVE ME A SIGN (NCS)"; // tema.mp3
const SHOP_CACHE_KEY = "cd_shop_cache_v3";
const SHOP_CACHE_TTL_MS = 5 * 60 * 1000;

const byId = (id) => document.getElementById(id);
const on = (id, ev, fn) => {
  const el = byId(id);
  if (el) el.addEventListener(ev, fn);
};
const setText = (id, text) => {
  const el = byId(id);
  if (el) el.textContent = text;
};
const setVal = (id, val) => {
  const el = byId(id);
  if (el) el.value = String(val);
};
const setChk = (id, val) => {
  const el = byId(id);
  if (el) el.checked = Boolean(val);
};

const DEFAULT_STATE = {
  version: 1,
  updatedAt: new Date().toISOString(),
  wallet: {
    vbucks: 0,
    passPendingVbucks: 0,
    passLevel: 1,
    crewNextDate: "",
    crewActive: false,
  },
  wishlist: [],
  history: [],
};

const DEFAULT_UI = {
  budgetScope: "p1",
  bgDim: 0.58,
  bgBlur: 2,
  fx: true,          // pulso reativo à música
  spectrum: true,    // VU meter segmentado no rodapé
  stars: true,       // estrelas e cruzes (+, x, 4 pontas)
  dropGlitch: true,  // cortes e tremor no drop
  particles: true,   // lascas amarelas/vermelhas angulares
  fxPower: 0.7,      // intensidade (0.2..1.4)
  scanlines: false,
  glitch: true,
  sfx: true,
  sfxVolume: 0.65,
  sfxHover: true,
  customSfxNames: {},
  musicName: "",
};

const BUDGET_SCOPES = {
  p1: {
    label: "Custo P1",
    missingTarget: "da P1",
    filter: (i) => Number(i.priority) === 1,
    empty: "Nenhum item marcado como P1.",
    full: "Cobre toda a P1.",
  },
  p2: {
    label: "Custo P2",
    missingTarget: "da P2",
    filter: (i) => Number(i.priority) === 2,
    empty: "Nenhum item marcado como P2.",
    full: "Cobre toda a P2.",
  },
  p3: {
    label: "Custo P3",
    missingTarget: "da P3",
    filter: (i) => Number(i.priority) === 3,
    empty: "Nenhum item marcado como P3.",
    full: "Cobre toda a P3.",
  },
  all: {
    label: "Custo Total",
    missingTarget: "da wishlist",
    filter: () => true,
    empty: "Nenhum item na wishlist.",
    full: "Cobre toda a wishlist.",
  },
};

const STATUS_LABELS = {
  aguardando: { label: "Aguardando", cls: "" },
  nos_arquivos: { label: "Nos arquivos", cls: "purple" },
  existente: { label: "Na loja / arquivo", cls: "ok" },
  baixa_chance: { label: "Raro / difícil", cls: "danger" },
};

const TYPE_LABELS = {
  skin: "Skin",
  emote: "Emote",
  bundle: "Bundle",
  picareta: "Picareta",
  musica: "Música",
  outro: "Outro",
};

const TYPE_ICONS = {
  skin: `<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="8" r="4"/><path d="M5 20c0-4 3-6 7-6s7 2 7 6"/></svg>`,
  emote: `<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9"/><circle cx="9" cy="10" r="1" fill="currentColor"/><circle cx="15" cy="10" r="1" fill="currentColor"/><path d="M8.5 14.5c1 2 6 2 7 0"/></svg>`,
  bundle: `<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3z"/><path d="M4 7.5L12 12l8-4.5M12 12v9"/></svg>`,
  picareta: `<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M14 4l6 6M4 20l11-11M11 4c3 0 9 2 9 9"/></svg>`,
  musica: `<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M9 18V6l10-2v12"/><circle cx="6" cy="18" r="3"/><circle cx="16" cy="16" r="3"/></svg>`,
  outro: `<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.8"><polygon points="12,3 20,7.5 20,16.5 12,21 4,16.5 4,7.5"/></svg>`,
};

const SFX_SLOTS = [
  { key: "hover", label: "Hover" },
  { key: "click", label: "Click" },
  { key: "add", label: "Salvar" },
  { key: "claim", label: "Resgate / Nível" },
  { key: "buy", label: "Compra" },
  { key: "undo", label: "Desfazer" },
  { key: "delete", label: "Excluir" },
  { key: "error", label: "Erro" },
  { key: "alert", label: "Alerta da loja" },
];

// Referências do player de música e sinal reativo
const bgMusic = byId("bg-music");
const btnMusic = byId("btn-music");
const musicDock = byId("music-dock") || document.querySelector(".music-dock");
const musicVolume = byId("music-volume");
const musicSeek = byId("music-seek");
const musicCoverBtn = document.querySelector(".music-cover");

let state = loadState();
let uiPrefs = loadUiPrefs();
let currentFilter = "all";
let editingId = null;
let pendingImageFile = null;
let pendingRemoveImage = false;
let previewObjectUrl = null;
const mediaUrlCache = new Map();

let musicEnabled = localStorage.getItem("fn_tracker_music_on") !== "false";
let musicUnlocked = false;
let hasLoadedTrack = false;
let isCustomMusic = false;
let isSeeking = false;
let musicVol = Math.min(1, Math.max(0, Number(localStorage.getItem("fn_tracker_volume") ?? 0.3)));
let lastMusicVol = musicVol > 0 ? musicVol : 0.3;

let audioCtx = null;
let noiseBufCache = null;
const distCurveCache = new Map();

let fxAnalyser = null;
let fxSource = null;
let fxFreq = null;
let musicGain = null;
let fxDropTimer = 0;

let shopState = {
  loading: false,
  error: "",
  date: "",
  items: [],
  filter: "all",
  query: "",
  visibleLimit: 24,
  lastResetReloadDate: "",
};

// =========================================================
// Persistência (localStorage)
// =========================================================
function normalizeWallet(rawWallet) {
  const w = { ...DEFAULT_STATE.wallet, ...(rawWallet || {}) };
  w.vbucks = Math.max(0, Number(w.vbucks) || 0);
  w.passPendingVbucks = Math.max(0, Number(w.passPendingVbucks) || 0);
  const lvl = Number(w.passLevel);
  w.passLevel = Number.isFinite(lvl) && lvl >= 1 ? Math.floor(lvl) : 1;
  w.crewNextDate = typeof w.crewNextDate === "string" ? w.crewNextDate : "";
  w.crewActive = Boolean(w.crewActive);
  return w;
}

function normalizePriority(value) {
  const p = Number(value);
  return [1, 2, 3].includes(p) ? p : 2;
}

function normalizeWishlistItem(item) {
  return {
    ...item,
    priority: normalizePriority(item?.priority),
    estimatedPrice: Math.max(0, Number(item?.estimatedPrice) || 0),
  };
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_STATE);
    const parsed = JSON.parse(raw);
    return {
      version: 1,
      updatedAt: parsed.updatedAt || new Date().toISOString(),
      wallet: normalizeWallet(parsed.wallet),
      wishlist: Array.isArray(parsed.wishlist) ? parsed.wishlist.map(normalizeWishlistItem) : [],
      history: Array.isArray(parsed.history) ? parsed.history : [],
    };
  } catch {
    return structuredClone(DEFAULT_STATE);
  }
}

function saveState() {
  state.updatedAt = new Date().toISOString();
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function loadUiPrefs() {
  try {
    const raw = localStorage.getItem(UI_KEY);
    if (!raw) return { ...DEFAULT_UI, customSfxNames: {} };
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_UI,
      ...parsed,
      customSfxNames: { ...(parsed.customSfxNames || {}) },
    };
  } catch {
    return { ...DEFAULT_UI, customSfxNames: {} };
  }
}

function saveUiPrefs() {
  localStorage.setItem(UI_KEY, JSON.stringify(uiPrefs));
}

// =========================================================
// IndexedDB (fundo, música, capa, fotos e SFX)
// =========================================================
let mediaDbPromise = null;

function openMediaDb() {
  if (mediaDbPromise) return mediaDbPromise;
  mediaDbPromise = new Promise((resolve, reject) => {
    if (!("indexedDB" in window)) return reject(new Error("Sem IndexedDB"));
    const req = indexedDB.open(MEDIA_DB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(MEDIA_STORE)) {
        req.result.createObjectStore(MEDIA_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return mediaDbPromise;
}

async function setMediaBlob(key, blob) {
  const db = await openMediaDb();
  await new Promise((resolve, reject) => {
    const tx = db.transaction(MEDIA_STORE, "readwrite");
    tx.objectStore(MEDIA_STORE).put(blob, key);
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error);
  });
  const oldUrl = mediaUrlCache.get(key);
  if (oldUrl) URL.revokeObjectURL(oldUrl);
  const newUrl = URL.createObjectURL(blob);
  mediaUrlCache.set(key, newUrl);
  return newUrl;
}

async function getMediaBlob(key) {
  try {
    const db = await openMediaDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(MEDIA_STORE, "readonly");
      const req = tx.objectStore(MEDIA_STORE).get(key);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

async function getMediaUrl(key) {
  if (mediaUrlCache.has(key)) return mediaUrlCache.get(key);
  try {
    const blob = await getMediaBlob(key);
    if (!blob) return null;
    const url = URL.createObjectURL(blob);
    mediaUrlCache.set(key, url);
    return url;
  } catch {
    return null;
  }
}

async function deleteMediaBlob(key) {
  try {
    const db = await openMediaDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(MEDIA_STORE, "readwrite");
      tx.objectStore(MEDIA_STORE).delete(key);
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignora
  }
  const oldUrl = mediaUrlCache.get(key);
  if (oldUrl) {
    URL.revokeObjectURL(oldUrl);
    mediaUrlCache.delete(key);
  }
}

// =========================================================
// Utilitários & Avisos
// =========================================================
function escapeHtml(text) {
  return String(text ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function safeImageUrl(url) {
  const clean = String(url || "").trim();
  if (!clean) return "";
  if (clean.startsWith("https://") || clean.startsWith("http://") || clean.startsWith("./")) {
    return clean;
  }
  return "";
}

function fmt(n) {
  return Number(n || 0).toLocaleString("pt-BR");
}

function showToast(msg, kind = "info") {
  const box = byId("toast-container");
  if (!box) return;
  const el = document.createElement("div");
  el.className = `toast ${kind}`;
  el.textContent = msg;
  box.appendChild(el);
  setTimeout(() => {
    el.style.opacity = "0";
    el.style.transition = "opacity 0.25s ease";
    setTimeout(() => el.remove(), 260);
  }, 3000);
}

// =========================================================
// AudioContext compartilhado (SFX + Analyser reativo)
// =========================================================
function getAudioCtx() {
  if (!audioCtx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    audioCtx = new AC();
  }
  if (audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function getNoiseBuffer(ctx) {
  if (noiseBufCache && noiseBufCache.sampleRate === ctx.sampleRate) return noiseBufCache;
  const len = ctx.sampleRate;
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const ch = buf.getChannelData(0);
  for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;
  noiseBufCache = buf;
  return buf;
}

// =========================================================
// Sinal reativo ao áudio
// =========================================================
function ensureFxPrefs() {
  if (typeof uiPrefs.fx !== "boolean") uiPrefs.fx = true;
  if (typeof uiPrefs.spectrum !== "boolean") uiPrefs.spectrum = true;
  if (typeof uiPrefs.stars !== "boolean") uiPrefs.stars = true;
  if (typeof uiPrefs.dropGlitch !== "boolean") uiPrefs.dropGlitch = true;
  if (typeof uiPrefs.particles !== "boolean") uiPrefs.particles = true;
  if (!Number.isFinite(Number(uiPrefs.fxPower))) uiPrefs.fxPower = 0.7;
}

function syncFxUI() {
  ensureFxPrefs();
  const power = Math.max(0.2, Math.min(1.4, Number(uiPrefs.fxPower)));
  setText("btn-fx", uiPrefs.fx ? "Pulso: ON" : "Pulso: OFF");

  setChk("chk-fx", uiPrefs.fx);
  setChk("chk-spectrum", uiPrefs.spectrum);
  setChk("chk-stars", uiPrefs.stars);
  setChk("chk-drop-glitch", uiPrefs.dropGlitch);
  setChk("chk-particles", uiPrefs.particles);

  setVal("range-fx-power", power);
  setText("fx-power-label", `${Math.round(power * 100)}%`);

  const hasCanvas =
    uiPrefs.particles ||
    (uiPrefs.fx && (uiPrefs.spectrum || uiPrefs.stars || uiPrefs.dropGlitch));
  document.body.classList.toggle("no-canvas", !hasCanvas);

  if (!uiPrefs.fx || !uiPrefs.dropGlitch) {
    clearTimeout(fxDropTimer);
    document.body.classList.remove("fx-drop");
  }
  if (!uiPrefs.fx) {
    document.documentElement.style.setProperty("--beat", "0");
  }
}

function ensureFxAudio() {
  if (!bgMusic || location.protocol === "file:") return false;
  try {
    const ctx = getAudioCtx();
    if (!ctx) return false;
    if (!fxAnalyser) {
      fxAnalyser = ctx.createAnalyser();
      fxAnalyser.fftSize = 512;
      fxAnalyser.smoothingTimeConstant = 0.72;
      fxFreq = new Uint8Array(fxAnalyser.frequencyBinCount);
    }
    if (!fxSource) {
      musicGain = ctx.createGain();
      musicGain.gain.value = musicVol;
      fxSource = ctx.createMediaElementSource(bgMusic);
      fxSource.connect(fxAnalyser);
      fxAnalyser.connect(musicGain);
      musicGain.connect(ctx.destination);
      bgMusic.volume = 1;
    }
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
    return true;
  } catch {
    return false;
  }
}

function bindFxControls() {
  ensureFxPrefs();
  on("btn-fx", "click", () => {
    uiPrefs.fx = !uiPrefs.fx;
    saveUiPrefs();
    syncFxUI();
    if (uiPrefs.fx && bgMusic && !bgMusic.paused) ensureFxAudio();
    playSfx("click");
    showToast(uiPrefs.fx ? "Pulso reativo ligado." : "Pulso reativo desligado.");
  });

  const bindChk = (id, key) => {
    on(id, "change", (e) => {
      uiPrefs[key] = e.target.checked;
      saveUiPrefs();
      syncFxUI();
      if (uiPrefs.fx && bgMusic && !bgMusic.paused) ensureFxAudio();
    });
  };
  bindChk("chk-fx", "fx");
  bindChk("chk-spectrum", "spectrum");
  bindChk("chk-stars", "stars");
  bindChk("chk-drop-glitch", "dropGlitch");
  bindChk("chk-particles", "particles");

  on("range-fx-power", "input", (e) => {
    uiPrefs.fxPower = Math.max(0.2, Math.min(1.4, Number(e.target.value)));
    setText("fx-power-label", `${Math.round(uiPrefs.fxPower * 100)}%`);
    saveUiPrefs();
  });

  syncFxUI();
}

function bindAudioUnlock() {
  const unlock = (e) => {
    if (audioCtx && audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }
    if (uiPrefs.fx && bgMusic && !bgMusic.paused) {
      ensureFxAudio();
    }
    if (!musicUnlocked && !e.target.closest?.(".music-dock")) {
      if (musicEnabled && hasLoadedTrack && bgMusic && bgMusic.paused) {
        startMusic().then((st) => {
          if (st === "playing") musicUnlocked = true;
        });
      }
    }
  };
  document.addEventListener("pointerdown", unlock, { passive: true });
  document.addEventListener("keydown", unlock, { passive: true });
}

// =========================================================
// Efeitos Sonoros (Synth + Slots Personalizados)
// =========================================================
let sfxMaster = null;
let sfxComp = null;
let lastHoverAt = 0;
const customSfxRaw = new Map();
const customSfxBuffers = new Map();

function playCustomBuffer(ctx, out, buf) {
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const g = ctx.createGain();
  g.gain.value = 0.9;
  src.connect(g);
  g.connect(out);
  src.start(ctx.currentTime);
}

function ensureSfxBus() {
  const ctx = getAudioCtx();
  if (!ctx) return null;
  if (!sfxMaster) {
    sfxComp = ctx.createDynamicsCompressor();
    sfxComp.threshold.value = -10;
    sfxComp.knee.value = 18;
    sfxComp.ratio.value = 6;
    sfxComp.attack.value = 0.003;
    sfxComp.release.value = 0.14;

    sfxMaster = ctx.createGain();
    sfxMaster.gain.value = Math.min(1, Math.max(0, Number(uiPrefs.sfxVolume ?? 0.65)));

    sfxMaster.connect(sfxComp);
    sfxComp.connect(ctx.destination);
  }
  const vol = Math.min(1, Math.max(0, Number(uiPrefs.sfxVolume ?? 0.65)));
  sfxMaster.gain.setTargetAtTime(vol, ctx.currentTime, 0.01);
  return { ctx, out: sfxMaster };
}

function getDistCurve(amount) {
  if (distCurveCache.has(amount)) return distCurveCache.get(amount);
  const n = 256;
  const curve = new Float32Array(n);
  const deg = Math.PI / 180;
  for (let i = 0; i < n; i++) {
    const x = (i * 2) / n - 1;
    curve[i] = ((3 + amount) * x * 20 * deg) / (Math.PI + amount * Math.abs(x));
  }
  distCurveCache.set(amount, curve);
  return curve;
}

function sfxOsc(ctx, out, {
  type = "square",
  f0 = 440,
  f1 = null,
  dur = 0.08,
  delay = 0,
  gain = 0.16,
  attack = 0.004,
  filterType = null,
  filterFreq = 2000,
  filterQ = 1.2,
  dist = 0,
}) {
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(Math.max(20, f0), t0);
  if (f1 !== null && f1 !== f0) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
  }

  let tail = osc;
  if (dist > 0) {
    const shaper = ctx.createWaveShaper();
    shaper.curve = getDistCurve(dist);
    tail.connect(shaper);
    tail = shaper;
  }
  if (filterType) {
    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(Math.max(40, filterFreq), t0);
    filter.Q.value = filterQ;
    tail.connect(filter);
    tail = filter;
  }

  const atk = Math.max(0.002, Math.min(dur * 0.45, attack));
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.linearRampToValueAtTime(Math.max(0.0001, gain), t0 + atk);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

  tail.connect(g);
  g.connect(out);
  osc.start(t0);
  osc.stop(t0 + dur + 0.03);
}

function sfxNoise(ctx, out, {
  dur = 0.05,
  delay = 0,
  gain = 0.18,
  filterType = "bandpass",
  f0 = 1800,
  f1 = null,
  q = 1.4,
}) {
  const t0 = ctx.currentTime + delay;
  const src = ctx.createBufferSource();
  src.buffer = getNoiseBuffer(ctx);
  const filter = ctx.createBiquadFilter();
  filter.type = filterType;
  filter.frequency.setValueAtTime(Math.max(40, f0), t0);
  if (f1 !== null && f1 !== f0) {
    filter.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t0 + dur);
  }
  filter.Q.value = q;

  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.linearRampToValueAtTime(Math.max(0.0001, gain), t0 + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

  src.connect(filter);
  filter.connect(g);
  g.connect(out);

  src.start(t0, Math.random() * 0.4, dur + 0.03);
  src.stop(t0 + dur + 0.03);
}

function sfxFm(ctx, out, { carrier, modFreq, modDepth, dur, delay = 0, gain = 0.16, cEnd = null }) {
  const t0 = ctx.currentTime + delay;
  const cOsc = ctx.createOscillator();
  const mOsc = ctx.createOscillator();
  const mGain = ctx.createGain();
  const g = ctx.createGain();

  cOsc.type = "sine";
  cOsc.frequency.setValueAtTime(Math.max(20, carrier), t0);
  if (cEnd !== null) cOsc.frequency.exponentialRampToValueAtTime(Math.max(20, cEnd), t0 + dur);

  mOsc.type = "sine";
  mOsc.frequency.setValueAtTime(Math.max(10, modFreq), t0);
  mGain.gain.setValueAtTime(Math.max(1, modDepth), t0);
  mGain.gain.exponentialRampToValueAtTime(1, t0 + dur);

  g.gain.setValueAtTime(0.0001, t0);
  g.gain.linearRampToValueAtTime(Math.max(0.0001, gain), t0 + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

  mOsc.connect(mGain);
  mGain.connect(cOsc.frequency);
  cOsc.connect(g);
  g.connect(out);

  mOsc.start(t0);
  cOsc.start(t0);
  mOsc.stop(t0 + dur + 0.03);
  cOsc.stop(t0 + dur + 0.03);
}

function playSfx(kind, { ignoreMute = false, forceSynth = false } = {}) {
  if (!ignoreMute && !uiPrefs.sfx) return;
  if (Number(uiPrefs.sfxVolume ?? 0.65) <= 0) return;

  if (kind === "hover") {
    const now = performance.now();
    if (now - lastHoverAt < 55) return;
    lastHoverAt = now;
  }

  try {
    const bus = ensureSfxBus();
    if (!bus) return;
    const { ctx, out } = bus;

    if (!forceSynth) {
      const buf = customSfxBuffers.get(kind);
      if (buf) {
        playCustomBuffer(ctx, out, buf);
        return;
      }
      const raw = customSfxRaw.get(kind);
      if (raw) {
        ctx.decodeAudioData(raw.slice(0))
          .then((decoded) => {
            customSfxBuffers.set(kind, decoded);
            playCustomBuffer(ctx, out, decoded);
          })
          .catch(() => playSfx(kind, { ignoreMute, forceSynth: true }));
        return;
      }
    }

    switch (kind) {
      case "hover":
        sfxNoise(ctx, out, { dur: 0.018, f0: 3400, f1: 1800, filterType: "highpass", gain: 0.08 });
        sfxOsc(ctx, out, { type: "square", f0: 1950, f1: 1120, dur: 0.022, gain: 0.035, filterType: "lowpass", filterFreq: 3200 });
        break;
      case "click":
        sfxNoise(ctx, out, { dur: 0.032, f0: 2400, f1: 850, q: 1.6, gain: 0.22 });
        sfxOsc(ctx, out, { type: "triangle", f0: 240, f1: 92, dur: 0.055, gain: 0.2 });
        sfxOsc(ctx, out, { type: "square", f0: 1420, f1: 960, dur: 0.03, delay: 0.008, gain: 0.11, filterType: "lowpass", filterFreq: 2800 });
        break;
      case "add":
        sfxOsc(ctx, out, { type: "sine", f0: 150, f1: 68, dur: 0.11, gain: 0.18 });
        sfxFm(ctx, out, { carrier: 523.25, modFreq: 261.6, modDepth: 150, dur: 0.09, gain: 0.16 });
        sfxOsc(ctx, out, { type: "triangle", f0: 784, f1: 1046.5, dur: 0.12, delay: 0.06, gain: 0.18 });
        sfxNoise(ctx, out, { dur: 0.045, delay: 0.065, f0: 4200, filterType: "highpass", gain: 0.09 });
        break;
      case "claim":
        sfxOsc(ctx, out, { type: "triangle", f0: 146.8, f1: 73.4, dur: 0.16, gain: 0.2 });
        sfxNoise(ctx, out, { dur: 0.18, f0: 900, f1: 3900, q: 1.8, gain: 0.15 });
        sfxOsc(ctx, out, { type: "triangle", f0: 587.33, dur: 0.08, delay: 0, gain: 0.17 });
        sfxOsc(ctx, out, { type: "triangle", f0: 880, dur: 0.09, delay: 0.055, gain: 0.17 });
        sfxFm(ctx, out, { carrier: 1174.66, modFreq: 2349, modDepth: 200, dur: 0.3, delay: 0.11, gain: 0.17 });
        break;
      case "buy":
        sfxOsc(ctx, out, { type: "sine", f0: 138, f1: 38, dur: 0.28, gain: 0.34 });
        sfxNoise(ctx, out, { dur: 0.075, f0: 1900, f1: 420, q: 1.2, gain: 0.26 });
        sfxOsc(ctx, out, { type: "sawtooth", f0: 130, f1: 62, dur: 0.14, gain: 0.15, dist: 25, filterType: "lowpass", filterFreq: 720 });
        sfxOsc(ctx, out, { type: "square", f0: 660, dur: 0.025, delay: 0.02, gain: 0.08 });
        sfxOsc(ctx, out, { type: "square", f0: 880, dur: 0.025, delay: 0.045, gain: 0.08 });
        sfxOsc(ctx, out, { type: "square", f0: 1320, dur: 0.025, delay: 0.07, gain: 0.08 });
        sfxFm(ctx, out, { carrier: 523.25, modFreq: 1046.5, modDepth: 160, dur: 0.42, delay: 0.11, gain: 0.15 });
        sfxFm(ctx, out, { carrier: 783.99, modFreq: 1567.9, modDepth: 140, dur: 0.38, delay: 0.15, gain: 0.14 });
        sfxFm(ctx, out, { carrier: 1046.5, modFreq: 2093, modDepth: 180, dur: 0.44, delay: 0.19, gain: 0.13 });
        break;
      case "undo":
        sfxNoise(ctx, out, { dur: 0.16, f0: 420, f1: 3100, q: 1.7, gain: 0.17 });
        sfxOsc(ctx, out, { type: "sawtooth", f0: 980, f1: 420, dur: 0.09, gain: 0.11, filterType: "lowpass", filterFreq: 1800 });
        sfxOsc(ctx, out, { type: "sawtooth", f0: 520, f1: 280, dur: 0.09, delay: 0.085, gain: 0.11, filterType: "lowpass", filterFreq: 1500 });
        sfxOsc(ctx, out, { type: "triangle", f0: 440, f1: 587.33, dur: 0.11, delay: 0.165, gain: 0.15 });
        break;
      case "delete":
        sfxNoise(ctx, out, { dur: 0.17, f0: 3400, f1: 320, q: 1.5, gain: 0.25 });
        sfxOsc(ctx, out, { type: "sawtooth", f0: 290, f1: 95, dur: 0.11, gain: 0.18, dist: 55, filterType: "bandpass", filterFreq: 1200 });
        sfxOsc(ctx, out, { type: "sawtooth", f0: 210, f1: 56, dur: 0.15, delay: 0.08, gain: 0.2, dist: 65, filterType: "bandpass", filterFreq: 880 });
        sfxOsc(ctx, out, { type: "sine", f0: 112, f1: 32, dur: 0.24, delay: 0.04, gain: 0.25 });
        break;
      case "error":
        sfxOsc(ctx, out, { type: "sawtooth", f0: 195, dur: 0.11, gain: 0.15, dist: 50, filterType: "lowpass", filterFreq: 1050 });
        sfxOsc(ctx, out, { type: "sawtooth", f0: 207, dur: 0.11, gain: 0.14, dist: 50, filterType: "lowpass", filterFreq: 1050 });
        sfxNoise(ctx, out, { dur: 0.05, delay: 0.1, f0: 1900, filterType: "highpass", gain: 0.18 });
        sfxOsc(ctx, out, { type: "sawtooth", f0: 155, dur: 0.17, delay: 0.13, gain: 0.17, dist: 55, filterType: "lowpass", filterFreq: 950 });
        sfxOsc(ctx, out, { type: "sawtooth", f0: 165, dur: 0.17, delay: 0.13, gain: 0.16, dist: 55, filterType: "lowpass", filterFreq: 950 });
        break;
      case "alert":
        sfxOsc(ctx, out, { type: "square", f0: 1760, f1: 1320, dur: 0.07, gain: 0.12, filterType: "lowpass", filterFreq: 3600 });
        sfxOsc(ctx, out, { type: "square", f0: 2217, f1: 1760, dur: 0.08, delay: 0.085, gain: 0.13, filterType: "lowpass", filterFreq: 4000 });
        sfxFm(ctx, out, { carrier: 880, modFreq: 440, modDepth: 320, dur: 0.36, delay: 0.16, gain: 0.2 });
        sfxOsc(ctx, out, { type: "sine", f0: 150, f1: 42, dur: 0.35, delay: 0.16, gain: 0.3 });
        sfxNoise(ctx, out, { dur: 0.22, delay: 0.16, f0: 2800, f1: 1400, q: 1.5, gain: 0.13 });
        break;
    }
  } catch {
    // navegador bloqueou áudio antes de interação
  }
}

// =========================================================
// Aparência, Fundo & Canvas Reativo
// =========================================================
function applyUiPrefs() {
  document.documentElement.style.setProperty("--bg-dim", String(uiPrefs.bgDim));
  document.documentElement.style.setProperty("--bg-blur", `${uiPrefs.bgBlur}px`);
  document.body.classList.toggle("no-scanlines", !uiPrefs.scanlines);
  document.body.classList.toggle("enable-glitch", Boolean(uiPrefs.glitch));

  setVal("range-bg-dim", uiPrefs.bgDim);
  setVal("range-bg-blur", uiPrefs.bgBlur);
  setChk("chk-scanlines", uiPrefs.scanlines);
  setChk("chk-glitch", uiPrefs.glitch);
  setChk("chk-sfx-hover", uiPrefs.sfxHover);

  const sfxVol = Math.min(1, Math.max(0, Number(uiPrefs.sfxVolume ?? 0.65)));
  setVal("range-sfx-vol", sfxVol);
  setText("sfx-vol-label", `${Math.round(sfxVol * 100)}%`);
  setText("btn-sfx", uiPrefs.sfx ? "SFX: ON" : "SFX: OFF");

  syncFxUI();
}

function setBgLayerUrl(url) {
  const layer = byId("bg-image-layer");
  if (layer) layer.style.backgroundImage = url ? `url("${url}")` : "";
}

function applyMusicCover(url) {
  const img = byId("music-cover-img");
  const fb = byId("music-cover-fallback");
  if (!img || !fb) return;
  if (url) {
    img.src = url;
    img.hidden = false;
    fb.hidden = true;
  } else {
    img.removeAttribute("src");
    img.hidden = true;
    fb.hidden = false;
  }
}

async function hydrateSavedMedia() {
  const bgUrl = await getMediaUrl("bg_image");
  if (bgUrl) setBgLayerUrl(bgUrl);

  const coverUrl = await getMediaUrl("music_cover");
  applyMusicCover(coverUrl);

  await loadSavedMusic();
  await hydrateCustomSfx();
}

function initAtmosphere() {
  const canvas = byId("bg-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
  let w = 0;
  let h = 0;
  let stars = [];
  let shards = [];
  let glitchStrips = [];
  let peaks = [];
  let barVals = [];

  let bassAvg = 0;
  let beatEnv = 0;
  let lastBeatCSS = -1;
  let lastBeatAt = 0;
  let lastDropAt = 0;
  let lastTs = performance.now();

  function randomMarginX() {
    if (Math.random() < 0.72) {
      return Math.random() < 0.5 ? Math.random() * 0.2 : 0.8 + Math.random() * 0.2;
    }
    return Math.random();
  }

  function makeStar() {
    const palette = ["#efe9e4", "#f2c94c", "#d92638"];
    return {
      x: randomMarginX() * w,
      y: Math.random() * h,
      size: 3 + Math.random() * 5.5,
      kind: Math.floor(Math.random() * 3),
      phase: Math.random() * Math.PI * 2,
      speed: 0.4 + Math.random() * 0.9,
      driftY: -(0.08 + Math.random() * 0.22),
      color: palette[Math.floor(Math.random() * palette.length)],
      baseAlpha: 0.16 + Math.random() * 0.28,
      pop: 0,
    };
  }

  function makeShard(fromBottom = false) {
    return {
      x: Math.random() * w,
      y: fromBottom ? h + 14 : Math.random() * h,
      w: 3 + Math.random() * 5,
      h: 2 + Math.random() * 3.5,
      vx: 0.15 + Math.random() * 0.55,
      vy: -(0.35 + Math.random() * 0.85),
      rot: Math.random() * Math.PI,
      vrot: (Math.random() - 0.5) * 0.04,
      color: Math.random() < 0.22 ? "#d92638" : "#f2c94c",
      alpha: 0.22 + Math.random() * 0.42,
    };
  }

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const starCount = w < 640 ? 22 : 38;
    const shardCount = w < 640 ? 14 : 26;
    const barCount = w < 640 ? 26 : 48;

    stars = Array.from({ length: starCount }, makeStar);
    shards = Array.from({ length: shardCount }, () => makeShard(false));
    peaks = new Array(barCount).fill(0);
    barVals = new Array(barCount).fill(0);
  }

  function triggerDropGlitch(intensity) {
    const count = 2 + Math.floor(Math.random() * 3);
    for (let i = 0; i < count; i++) {
      const palette = [
        `rgba(217, 38, 56, ${Math.min(0.42, 0.26 * intensity)})`,
        `rgba(242, 201, 76, ${Math.min(0.32, 0.2 * intensity)})`,
        `rgba(239, 233, 228, ${Math.min(0.24, 0.14 * intensity)})`,
      ];
      glitchStrips.push({
        y: Math.random() * h,
        h: 1 + Math.floor(Math.random() * 3),
        x: Math.random() < 0.35 ? Math.random() * w * 0.3 : 0,
        w: w * (0.45 + Math.random() * 0.55),
        color: palette[Math.floor(Math.random() * palette.length)],
        life: 0.055 + Math.random() * 0.055,
      });
    }

    if (uiPrefs.glitch !== false && !reduceMotion) {
      document.body.classList.add("fx-drop");
      clearTimeout(fxDropTimer);
      fxDropTimer = setTimeout(() => {
        document.body.classList.remove("fx-drop");
      }, 145);
    }
  }

  function drawStar(s, scale, alpha) {
    const r = s.size * scale;
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.strokeStyle = s.color;
    ctx.fillStyle = s.color;
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    ctx.lineWidth = 1.25;

    if (s.kind === 0) {
      ctx.beginPath();
      ctx.moveTo(-r, 0);
      ctx.lineTo(r, 0);
      ctx.moveTo(0, -r);
      ctx.lineTo(0, r);
      ctx.stroke();
    } else if (s.kind === 1) {
      ctx.rotate(Math.PI / 4);
      ctx.beginPath();
      ctx.moveTo(-r * 0.85, 0);
      ctx.lineTo(r * 0.85, 0);
      ctx.moveTo(0, -r * 0.85);
      ctx.lineTo(0, r * 0.85);
      ctx.stroke();
    } else {
      const inner = r * 0.24;
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.lineTo(inner, -inner);
      ctx.lineTo(r, 0);
      ctx.lineTo(inner, inner);
      ctx.lineTo(0, r);
      ctx.lineTo(-inner, inner);
      ctx.lineTo(-r, 0);
      ctx.lineTo(-inner, -inner);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
    lastTs = now;
    const f = dt * 60;

    if (document.hidden) return;
    ctx.clearRect(0, 0, w, h);

    const intensity = Math.max(0.2, Math.min(1.4, Number(uiPrefs.fxPower ?? 0.7)));
    const playing = Boolean(bgMusic && !bgMusic.paused && musicVol > 0);
    let bass = 0;
    let high = 0;

    if (uiPrefs.fx && playing) {
      if (fxAnalyser && fxFreq) {
        fxAnalyser.getByteFrequencyData(fxFreq);
        bass = (fxFreq[1] + fxFreq[2] + fxFreq[3] + fxFreq[4]) / (4 * 255);
        let hSum = 0;
        for (let i = 32; i < 112; i++) hSum += fxFreq[i];
        high = hSum / (80 * 255);
      } else {
        const t = now * 0.008;
        bass = Math.max(0, Math.sin(t) * 0.35 + 0.2);
        high = Math.max(0, Math.cos(t * 2.1) * 0.25 + 0.15);
      }

      const avgKeep = Math.pow(0.92, f);
      bassAvg = bassAvg * avgKeep + bass * (1 - avgKeep);
      const isBeat = bass > 0.42 && bass > bassAvg * 1.24 && now - lastBeatAt > 190;
      const isDrop = bass > 0.6 && bass > bassAvg * 1.36 && now - lastDropAt > 420;

      if (isBeat) {
        lastBeatAt = now;
        beatEnv = Math.max(beatEnv, Math.min(1, bass * intensity * 1.15));
        for (let i = 0; i < stars.length; i++) {
          if (Math.random() < 0.32) stars[i].pop = 1;
        }
      }
      if (isDrop && uiPrefs.dropGlitch) {
        lastDropAt = now;
        triggerDropGlitch(intensity);
      }
    } else {
      bassAvg *= Math.pow(0.92, f);
    }

    beatEnv = uiPrefs.fx && !reduceMotion ? beatEnv * Math.pow(0.85, f) : 0;
    const beatCSS = Math.round(beatEnv * 100) / 100;
    if (Math.abs(beatCSS - lastBeatCSS) >= 0.01) {
      lastBeatCSS = beatCSS;
      document.documentElement.style.setProperty("--beat", String(beatCSS));
    }

    if (uiPrefs.fx && uiPrefs.stars) {
      const t = now * 0.001;
      const popDecay = Math.pow(0.88, f);
      for (const s of stars) {
        s.y += s.driftY * f * (1 + bass * 2.2 * intensity);
        s.pop *= popDecay;
        if (s.y < -16) {
          s.y = h + 16;
          s.x = randomMarginX() * w;
        }
        const twinkle = 0.5 + 0.5 * Math.sin(t * s.speed * 2 + s.phase);
        const scale = 0.82 + twinkle * 0.25 + (s.pop * 0.8 + high * 0.6) * intensity;
        const alpha = s.baseAlpha * (0.65 + twinkle * 0.35) + (s.pop * 0.35 + high * 0.25);
        drawStar(s, scale, alpha);
      }
    }

    if (uiPrefs.particles) {
      const boost = uiPrefs.fx ? bass * 2.4 * intensity : 0;
      for (const p of shards) {
        p.x += p.vx * f * (1 + boost * 0.5);
        p.y += p.vy * f * (1 + boost);
        p.rot += p.vrot * f * (1 + boost * 0.8);
        if (p.y < -16 || p.x > w + 16) {
          Object.assign(p, makeShard(true));
        }
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.globalAlpha = Math.min(0.85, p.alpha + boost * 0.08);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      }
    }

    if (uiPrefs.fx && uiPrefs.spectrum) {
      const count = barVals.length;
      const sidePad = w < 640 ? 8 : 18;
      const gap = w < 640 ? 3 : 4;
      const totalW = w - sidePad * 2;
      const barW = Math.max(3, (totalW - gap * (count - 1)) / count);
      const maxBarH = Math.min(w < 640 ? 90 : 145, h * 0.22) * intensity;
      const segH = 4;
      const segGap = 2;
      const step = segH + segGap;
      const barLerp = 1 - Math.pow(0.65, f);
      const peakDrop = 0.72 * dt;

      for (let i = 0; i < count; i++) {
        let target = 0;
        if (playing && fxAnalyser && fxFreq) {
          const idx = Math.min(180, 1 + Math.floor(Math.pow(i / count, 1.38) * 179));
          target = fxFreq[idx] / 255;
        } else if (playing) {
          target = 0.08 + 0.14 * Math.abs(Math.sin(now * 0.004 + i * 0.45));
        }

        barVals[i] += (target - barVals[i]) * barLerp;
        if (barVals[i] > peaks[i]) peaks[i] = barVals[i];
        else peaks[i] = Math.max(0, peaks[i] - peakDrop);

        const activeSegs = Math.max(1, Math.round((barVals[i] * maxBarH) / step));
        const x = sidePad + i * (barW + gap);

        for (let s = 0; s < activeSegs; s++) {
          const y = h - 6 - (s + 1) * step;
          if (!playing && s === 0) {
            ctx.fillStyle = "rgba(217, 38, 56, 0.14)";
          } else {
            ctx.fillStyle =
              s > activeSegs * 0.72
                ? "rgba(239, 51, 70, 0.48)"
                : "rgba(217, 38, 56, 0.22)";
          }
          ctx.fillRect(x, y, barW, segH);
        }

        if (peaks[i] > 0.08) {
          const py = h - 6 - (Math.ceil((peaks[i] * maxBarH) / step) + 1) * step;
          ctx.fillStyle = "rgba(242, 201, 76, 0.68)";
          ctx.fillRect(x, py, barW, segH);
        }
      }
    }

    if (glitchStrips.length > 0) {
      for (let i = glitchStrips.length - 1; i >= 0; i--) {
        const g = glitchStrips[i];
        ctx.fillStyle = g.color;
        ctx.fillRect(g.x, g.y, g.w, g.h);
        g.life -= dt;
        if (g.life <= 0) glitchStrips.splice(i, 1);
      }
    }
  }

  resize();
  window.addEventListener("resize", resize);
  requestAnimationFrame(frame);
}

// =========================================================
// Reset diário da loja (00:00 UTC / 21h BRT)
// =========================================================
function updateShopCountdown() {
  const timerEl = byId("shop-countdown");
  const pill = byId("shop-pill");
  const sub = byId("shop-countdown-sub");
  if (!timerEl || !pill || !sub) return;

  const now = new Date();
  const utcDay = now.toISOString().slice(0, 10);
  const nextReset = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1, 0, 0, 0, 0)
  );
  const totalSec = Math.max(0, Math.floor((nextReset.getTime() - now.getTime()) / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  const pad = (v) => String(v).padStart(2, "0");

  timerEl.textContent = `${pad(h)}:${pad(m)}:${pad(s)}`;
  pill.classList.remove("urgent", "fresh");

  if (totalSec > 23 * 3600 + 55 * 60) {
    pill.classList.add("fresh");
    sub.textContent = "Acabou de virar";
    if (totalSec < 23 * 3600 + 59 * 60 + 50 && shopState.lastResetReloadDate !== utcDay) {
      shopState.lastResetReloadDate = utcDay;
      loadDailyShop(true);
    }
  } else if (totalSec <= 3600) {
    pill.classList.add("urgent");
    sub.textContent = "Vira em breve";
  } else {
    sub.textContent = "Loja vira em";
  }
}

// =========================================================
// Loja Diária + Cache local de 5 min
// =========================================================
function parseDateTs(val) {
  const ts = Date.parse(String(val || ""));
  return Number.isFinite(ts) ? ts : 0;
}

function readShopCache() {
  try {
    const raw = localStorage.getItem(SHOP_CACHE_KEY);
    if (!raw) return null;
    const cached = JSON.parse(raw);
    const utcDay = new Date().toISOString().slice(0, 10);
    if (!cached || cached.utcDay !== utcDay || !Array.isArray(cached.items)) return null;
    if (Date.now() - Number(cached.savedAt || 0) > SHOP_CACHE_TTL_MS) return null;
    return cached;
  } catch {
    return null;
  }
}

function writeShopCache(date, items) {
  try {
    localStorage.setItem(
      SHOP_CACHE_KEY,
      JSON.stringify({
        savedAt: Date.now(),
        utcDay: new Date().toISOString().slice(0, 10),
        date,
        items,
      })
    );
  } catch {
    // sem espaço no localStorage
  }
}

function normalizeRawShopFallback(raw) {
  const data = raw?.data || {};
  const entries = Array.isArray(data.entries) ? data.entries : [];
  const itemsByKey = new Map();

  const mapCat = (t) => {
    const low = String(t || "").toLowerCase();
    if (low.includes("outfit") || low.includes("traje")) return "outfit";
    if (low.includes("emote") || low.includes("gesto")) return "emote";
    if (low.includes("pickaxe") || low.includes("picareta")) return "pickaxe";
    if (low.includes("track") || low.includes("música") || low.includes("musica")) return "track";
    if (low.includes("bundle") || low.includes("pacote") || low.includes("pacotão") || low.includes("conjunto")) return "bundle";
    return "other";
  };

  const push = (obj) => {
    if (!obj.name) return;
    const k = `${obj.id}|${obj.name}|${obj.category}`;
    const existing = itemsByKey.get(k);
    if (!existing) {
      itemsByKey.set(k, obj);
      return;
    }

    const bestInDate = parseDateTs(obj.inDate) >= parseDateTs(existing.inDate) ? obj.inDate : existing.inDate;
    const bestAddedDate = parseDateTs(obj.addedDate) >= parseDateTs(existing.addedDate) ? obj.addedDate : existing.addedDate;
    const bestBundleInDate =
      parseDateTs(obj.bundleInDate) >= parseDateTs(existing.bundleInDate) ? obj.bundleInDate : existing.bundleInDate;

    if (existing.inBundle && !obj.inBundle) {
      itemsByKey.set(k, {
        ...obj,
        inDate: bestInDate,
        addedDate: bestAddedDate,
        bundleInDate: bestBundleInDate || obj.bundleInDate,
      });
    } else if (
      existing.inBundle === obj.inBundle &&
      obj.price > 0 &&
      (existing.price === 0 || obj.price < existing.price)
    ) {
      itemsByKey.set(k, {
        ...obj,
        inDate: bestInDate,
        addedDate: bestAddedDate,
        bundleInDate: bestBundleInDate || obj.bundleInDate,
      });
    } else {
      existing.inDate = bestInDate;
      existing.addedDate = bestAddedDate;
      if (bestBundleInDate) existing.bundleInDate = bestBundleInDate;
    }
  };

  for (const entry of entries) {
    const price = Number(entry?.finalPrice ?? entry?.regularPrice ?? 0) || 0;
    const isBundleEntry = Boolean(entry?.bundle?.name);
    const bundleName = isBundleEntry ? String(entry.bundle.name) : "";
    const entryInDate = String(entry?.inDate || "");

    const entryAddedTsList = [
      ...(entry?.brItems || []).map((i) => parseDateTs(i?.added?.date)),
      ...(entry?.tracks || []).map((t) => parseDateTs(t?.added?.date)),
    ];
    const maxEntryAddedTs = entryAddedTsList.length ? Math.max(...entryAddedTsList) : 0;
    const maxEntryAddedDate = maxEntryAddedTs > 0 ? new Date(maxEntryAddedTs).toISOString() : "";

    if (isBundleEntry) {
      push({
        id: String(entry.offerId || ""),
        name: bundleName,
        category: "bundle",
        type: "Bundle",
        price,
        image: String(entry.bundle.image || ""),
        inBundle: false,
        bundleName,
        bundleInDate: entryInDate,
        inDate: entryInDate,
        addedDate: maxEntryAddedDate,
      });
    }
    for (const item of entry?.brItems || []) {
      const dispVal = String(item?.type?.displayValue || "Item");
      push({
        id: String(item.id || ""),
        name: String(item.name || ""),
        category: mapCat(item?.type?.value || dispVal),
        type: isBundleEntry ? `${dispVal} (bundle)` : dispVal,
        price,
        image: String(item?.images?.icon || item?.images?.smallIcon || ""),
        inBundle: isBundleEntry,
        bundleName,
        bundleInDate: isBundleEntry ? entryInDate : "",
        inDate: entryInDate,
        addedDate: String(item?.added?.date || ""),
      });
    }
    for (const track of entry?.tracks || []) {
      const title = String(track.title || "");
      const artist = String(track.artist || "");
      push({
        id: String(track.id || ""),
        name: artist ? `${title} — ${artist}` : title,
        rawName: title,
        category: "track",
        type: isBundleEntry ? "Música (bundle)" : "Música",
        price,
        image: String(track.albumArt || ""),
        inBundle: isBundleEntry,
        bundleName,
        bundleInDate: isBundleEntry ? entryInDate : "",
        inDate: entryInDate,
        addedDate: String(track?.added?.date || ""),
      });
    }
  }

  return { ok: true, date: String(data.date || ""), items: Array.from(itemsByKey.values()) };
}

async function loadDailyShop(force = false) {
  if (shopState.loading) return;
  const btn = byId("btn-refresh-shop");
  const statusEl = byId("shop-meta-status");
  if (!btn || !statusEl) return;

  if (!force) {
    const cached = readShopCache();
    if (cached) {
      shopState.date = String(cached.date || "").slice(0, 10);
      shopState.items = cached.items;
      shopState.visibleLimit = 24;
      const dateBr = shopState.date ? shopState.date.split("-").reverse().join("/") : "Hoje";
      statusEl.textContent = `Rotação: ${dateBr} • ${shopState.items.length} itens`;
      renderDailyShop();
      renderWishlist();
      return;
    }
  }

  shopState.loading = true;
  shopState.error = "";
  btn.disabled = true;
  btn.textContent = "Buscando...";
  statusEl.textContent = "Carregando loja...";

  const isLocal = ["localhost", "127.0.0.1"].includes(window.location.hostname);

  try {
    let payload = null;
    if (isLocal) {
      try {
        const res = await fetch(`/api/shop${force ? "?refresh=1" : ""}`);
        if (!res.ok) throw new Error("API local indisponível");
        payload = await res.json();
        if (!payload.ok) throw new Error(payload.error || "Erro ao ler /api/shop");
      } catch {
        payload = null;
      }
    }

    if (!payload) {
      const direct = await fetch("https://fortnite-api.com/v2/shop?language=pt-BR");
      if (!direct.ok) throw new Error(`HTTP ${direct.status}`);
      payload = normalizeRawShopFallback(await direct.json());
    }

    const prevHitCount = findShopWishlistMatches().length;
    shopState.date = String(payload.date || "").slice(0, 10);
    shopState.items = Array.isArray(payload.items) ? payload.items : [];
    shopState.visibleLimit = 24;
    writeShopCache(shopState.date, shopState.items);

    const newHits = findShopWishlistMatches();
    const dateBr = shopState.date ? shopState.date.split("-").reverse().join("/") : "Hoje";
    statusEl.textContent = `Rotação: ${dateBr} • ${shopState.items.length} itens`;

    if (newHits.length > 0 && newHits.length > prevHitCount) {
      playSfx("alert");
      showToast(`${newHits.length} item(ns) da sua lista na loja de hoje!`, "ok");
    } else if (force) {
      playSfx("claim");
      showToast("Loja atualizada.", "ok");
    }
  } catch (err) {
    shopState.error = err?.message || "Erro ao carregar a loja.";
    statusEl.textContent = `Sem conexão: ${shopState.error}`;
    if (force) {
      playSfx("error");
      showToast("Não deu para atualizar a loja.", "danger");
    }
  } finally {
    shopState.loading = false;
    btn.disabled = false;
    btn.textContent = "Atualizar";
    renderDailyShop();
    renderWishlist();
  }
}

function findShopWishlistMatches() {
  const hits = [];
  const seen = new Set();
  for (const want of state.wishlist) {
    const wantId = String(want.itemId || "").trim().toLowerCase();
    const wantName = String(want.name || "").trim().toLowerCase();
    for (const shopItem of shopState.items) {
      const shopId = String(shopItem.id || "").trim().toLowerCase();
      const shopName = String(shopItem.name || "").trim().toLowerCase();
      const shopRawName = String(shopItem.rawName || "").trim().toLowerCase();
      let matchBy = "";
      if (wantId && wantId === shopId) matchBy = "ID";
      else if (wantName && (wantName === shopName || (shopRawName && wantName === shopRawName))) {
        matchBy = "nome";
      }
      if (matchBy) {
        const key = `${want.id}|${shopId || shopName}`;
        if (!seen.has(key)) {
          seen.add(key);
          hits.push({ want, shopItem, matchBy });
        }
      }
    }
  }
  return hits;
}

function isShopItemInWishlist(shopItem) {
  const shopId = String(shopItem.id || "").trim().toLowerCase();
  const shopName = String(shopItem.name || "").trim().toLowerCase();
  return state.wishlist.some((w) => {
    const wId = String(w.itemId || "").trim().toLowerCase();
    const wName = String(w.name || "").trim().toLowerCase();
    return (wId && shopId && wId === shopId) || (wName && shopName && wName === shopName);
  });
}

function mapShopCategoryToWishlistType(cat) {
  if (cat === "outfit") return "skin";
  if (cat === "emote") return "emote";
  if (cat === "bundle") return "bundle";
  if (cat === "pickaxe") return "picareta";
  if (cat === "track") return "musica";
  return "outro";
}

const SHOP_GROUP_ORDER = [
  "Bundles / Pacotes",
  "Trajes",
  "Acessórios para as Costas",
  "Picaretas",
  "Asas-delta",
  "Gestos",
  "Envelopamentos",
  "Músicas / Jam Tracks",
  "Outros",
];

function getShopItemGroup(item, filterMode = "all") {
  const rawType = String(item?.type || "").toLowerCase();
  const rawName = String(item?.name || "").toLowerCase();
  const cat = String(item?.category || "").toLowerCase();

  if (
    filterMode === "all" &&
    (cat === "bundle" ||
      item?.inBundle ||
      rawType.includes("bundle") ||
      rawType.includes("pacote") ||
      rawName.includes("pacote") ||
      rawName.includes("bundle"))
  ) {
    return "Bundles / Pacotes";
  }

  if (cat === "bundle" || rawType.includes("bundle") || rawType.includes("pacote")) {
    return "Bundles / Pacotes";
  }
  if (cat === "outfit" || rawType.includes("traje") || rawType.includes("outfit")) {
    return "Trajes";
  }
  if (rawType.includes("costas") || rawType.includes("back bling") || rawType.includes("backpack")) {
    return "Acessórios para as Costas";
  }
  if (cat === "pickaxe" || rawType.includes("picareta") || rawType.includes("pickaxe")) {
    return "Picaretas";
  }
  if (rawType.includes("asa-delta") || rawType.includes("glider")) {
    return "Asas-delta";
  }
  if (cat === "emote" || rawType.includes("gesto") || rawType.includes("emote")) {
    return "Gestos";
  }
  if (rawType.includes("envelopamento") || rawType.includes("wrap")) {
    return "Envelopamentos";
  }
  if (cat === "track" || rawType.includes("música") || rawType.includes("musica") || rawType.includes("track")) {
    return "Músicas / Jam Tracks";
  }

  return "Outros";
}

function groupAndSortShopItems(items, filterMode = "all") {
  const groups = new Map();
  for (const label of SHOP_GROUP_ORDER) groups.set(label, []);

  for (const item of items) {
    const g = getShopItemGroup(item, filterMode);
    if (!groups.has(g)) groups.set(g, []);
    groups.get(g).push(item);
  }

  const result = [];
  for (const [label, list] of groups.entries()) {
    if (!list.length) continue;

    if (label === "Bundles / Pacotes") {
      const bundleMeta = new Map();
      for (const item of list) {
        const bName = String(item?.bundleName || "");
        if (!bName) continue;
        const cur = bundleMeta.get(bName) || { inTs: 0, addTs: 0 };
        const inTs = parseDateTs(item?.bundleInDate || item?.inDate);
        const addTs = parseDateTs(item?.addedDate);
        bundleMeta.set(bName, {
          inTs: Math.max(cur.inTs, inTs),
          addTs: Math.max(cur.addTs, addTs),
        });
      }

      list.sort((a, b) => {
        const aB = String(a?.bundleName || "");
        const bB = String(b?.bundleName || "");
        const aMeta = aB ? bundleMeta.get(aB) : null;
        const bMeta = bB ? bundleMeta.get(bB) : null;

        const aInTs = aMeta ? aMeta.inTs : parseDateTs(a?.inDate);
        const bInTs = bMeta ? bMeta.inTs : parseDateTs(b?.inDate);
        if (bInTs !== aInTs) return bInTs - aInTs;

        const aAddTs = aMeta ? aMeta.addTs : parseDateTs(a?.addedDate);
        const bAddTs = bMeta ? bMeta.addTs : parseDateTs(b?.addedDate);
        if (bAddTs !== aAddTs) return bAddTs - aAddTs;

        const aHasB = aB ? 0 : 1;
        const bHasB = bB ? 0 : 1;
        if (aHasB !== bHasB) return aHasB - bHasB;

        const bCmp = aB.localeCompare(bB, "pt-BR");
        if (bCmp !== 0) return bCmp;

        const aIsMain = a?.category === "bundle" ? 0 : 1;
        const bIsMain = b?.category === "bundle" ? 0 : 1;
        if (aIsMain !== bIsMain) return aIsMain - bIsMain;

        const addDiff = parseDateTs(b?.addedDate) - parseDateTs(a?.addedDate);
        if (addDiff !== 0) return addDiff;

        return String(a?.name || "").localeCompare(String(b?.name || ""), "pt-BR");
      });
    } else {
      list.sort((a, b) => {
        const inDiff = parseDateTs(b?.inDate) - parseDateTs(a?.inDate);
        if (inDiff !== 0) return inDiff;

        const addDiff = parseDateTs(b?.addedDate) - parseDateTs(a?.addedDate);
        if (addDiff !== 0) return addDiff;

        return String(a?.name || "").localeCompare(String(b?.name || ""), "pt-BR");
      });
    }

    result.push({ label, items: list });
  }
  return result;
}

function renderDailyShop() {
  const matchesBox = byId("shop-matches-box");
  const gridEl = byId("shop-grid");
  const moreBtn = byId("btn-shop-more");
  if (!matchesBox || !gridEl || !moreBtn) return;

  if (shopState.loading && shopState.items.length === 0) {
    matchesBox.className = "shop-matches-box";
    matchesBox.innerHTML = `<span class="empty">Buscando itens da loja...</span>`;
    gridEl.innerHTML = "";
    gridEl._renderedSlice = [];
    moreBtn.hidden = true;
    return;
  }

  if (shopState.error && shopState.items.length === 0) {
    matchesBox.className = "shop-matches-box";
    matchesBox.innerHTML = `<span class="empty">Não carregou (${escapeHtml(shopState.error)}). Tente atualizar.</span>`;
    gridEl.innerHTML = "";
    gridEl._renderedSlice = [];
    moreBtn.hidden = true;
    return;
  }

  const hits = findShopWishlistMatches();
  if (hits.length > 0) {
    matchesBox.className = "shop-matches-box has-hits";
    matchesBox.innerHTML = `
      <div class="matches-head">
        <span>${hits.length} item(ns) da sua lista na loja hoje</span>
      </div>
      <div class="matches-list">
        ${hits.map(({ want, shopItem, matchBy }) => {
          const prio = normalizePriority(want.priority);
          const diff = state.wallet.vbucks - shopItem.price;
          const covers = diff >= 0;
          const imgHtml = safeImageUrl(shopItem.image)
            ? `<img src="${escapeHtml(shopItem.image)}" alt="${escapeHtml(shopItem.name)}" />`
            : "";
          const needLink = !want.itemId && shopItem.id;
          return `
            <div class="match-row">
              ${imgHtml}
              <div class="match-info">
                <div class="match-title">
                  <span>${escapeHtml(shopItem.name)}</span>
                  <span class="badge p${prio}">P${prio}</span>
                  <span class="badge ${covers ? "ok" : "danger"}">
                    ${covers ? `Sobra ${fmt(diff)}` : `Faltam ${fmt(Math.abs(diff))}`}
                  </span>
                </div>
                <div class="match-sub">${fmt(shopItem.price)} V-Bucks • achado por ${escapeHtml(matchBy)}</div>
              </div>
              <div class="match-actions">
                ${needLink ? `<button class="btn btn-secondary btn-sm" data-shop-action="link-id" data-want-id="${escapeHtml(want.id)}" data-api-id="${escapeHtml(shopItem.id)}" data-price="${shopItem.price}" data-img="${escapeHtml(shopItem.image)}" type="button">Vincular</button>` : ""}
                <button class="btn btn-primary btn-sm" data-shop-action="buy-match" data-want-id="${escapeHtml(want.id)}" data-price="${shopItem.price}" type="button">Comprei (${fmt(shopItem.price)})</button>
              </div>
            </div>
          `;
        }).join("")}
      </div>
    `;
  } else {
    matchesBox.className = "shop-matches-box";
    matchesBox.innerHTML = `<span class="empty">Nada da sua lista na loja hoje.</span>`;
  }

  const q = shopState.query.trim().toLowerCase();
  const filtered = shopState.items.filter((item) => {
    if (shopState.filter !== "all" && item.category !== shopState.filter) return false;
    if (
      q &&
      !String(item.name || "").toLowerCase().includes(q) &&
      !String(item.type || "").toLowerCase().includes(q)
    ) {
      return false;
    }
    return true;
  });

  if (filtered.length === 0) {
    gridEl.innerHTML = `<div class="empty">Nenhum item com esse filtro.</div>`;
    gridEl._renderedSlice = [];
    moreBtn.hidden = true;
    return;
  }

  const grouped = groupAndSortShopItems(filtered, shopState.filter);
  const renderedSlice = [];
  let remaining = shopState.visibleLimit;

  const sectionsHtml = grouped.map(({ label, items }) => {
    if (remaining <= 0) return "";
    const chunk = items.slice(0, remaining);
    remaining -= chunk.length;

    const cardsHtml = chunk.map((item) => {
      const idx = renderedSlice.push(item) - 1;
      const inWl = isShopItemInWishlist(item);
      const safeImg = safeImageUrl(item.image);
      const wlType = mapShopCategoryToWishlistType(item.category);
      const fallbackIcon = TYPE_ICONS[wlType] || TYPE_ICONS.outro;
      return `
        <article class="shop-tile ${inWl ? "is-wishlisted" : ""}">
          <div class="shop-tile-media">
            ${safeImg ? `<img src="${escapeHtml(safeImg)}" alt="${escapeHtml(item.name)}" loading="lazy" />` : fallbackIcon}
            <span class="shop-tile-price">${fmt(item.price)} VB</span>
          </div>
          <div class="shop-tile-name" title="${escapeHtml(item.name)}">${escapeHtml(item.name)}</div>
          <div class="shop-tile-sub">${escapeHtml(item.type)}</div>
          <button class="btn ${inWl ? "btn-secondary" : "btn-primary"} btn-sm full-btn" data-shop-action="add-wl" data-shop-idx="${idx}" type="button" ${inWl ? "disabled" : ""}>
            ${inWl ? "Na lista" : "+ Lista"}
          </button>
        </article>
      `;
    }).join("");

    return `
      <section class="shop-group" style="grid-column: 1 / -1; margin-bottom: 18px;">
        <h3 class="shop-group-title" style="margin:0 0 10px;font-size:0.95rem;font-weight:700;color:#fde047;">
          ${escapeHtml(label)} <span style="font-size:0.82rem;color:#a1a1aa;font-weight:500;">(${items.length})</span>
        </h3>
        <div class="shop-grid">
          ${cardsHtml}
        </div>
      </section>
    `;
  }).join("");

  gridEl.innerHTML = sectionsHtml;
  gridEl._renderedSlice = renderedSlice;

  if (filtered.length > renderedSlice.length) {
    moreBtn.hidden = false;
    moreBtn.textContent = `Ver mais (${filtered.length - renderedSlice.length})`;
  } else {
    moreBtn.hidden = true;
  }
}

on("btn-refresh-shop", "click", () => loadDailyShop(true));
on("shop-search", "input", (e) => {
  shopState.query = e.target.value;
  shopState.visibleLimit = 24;
  renderDailyShop();
});
document.querySelectorAll(".chip[data-shop-filter]").forEach((chip) => {
  chip.addEventListener("click", () => {
    document.querySelectorAll(".chip[data-shop-filter]").forEach((c) => c.classList.remove("active"));
    chip.classList.add("active");
    shopState.filter = chip.dataset.shopFilter;
    shopState.visibleLimit = 24;
    playSfx("click");
    renderDailyShop();
  });
});
on("btn-shop-more", "click", () => {
  shopState.visibleLimit += 24;
  playSfx("click");
  renderDailyShop();
});
on("shop-grid", "click", (e) => {
  const btn = e.target.closest('button[data-shop-action="add-wl"]');
  if (!btn) return;
  const slice = byId("shop-grid")?._renderedSlice || [];
  const item = slice[Number(btn.dataset.shopIdx)];
  if (!item || isShopItemInWishlist(item)) return;

  state.wishlist.push({
    id: `wl-${Date.now()}`,
    name: item.name,
    type: mapShopCategoryToWishlistType(item.category),
    status: "existente",
    estimatedPrice: Number(item.price || 0),
    priority: 2,
    itemId: item.id || null,
    imageUrl: safeImageUrl(item.image),
    notes: "",
  });
  saveState();
  playSfx("add");
  showToast(`Salvo na lista: ${item.name}`, "ok");
  renderAll();
  renderDailyShop();
});
on("shop-matches-box", "click", (e) => {
  const btn = e.target.closest("button[data-shop-action]");
  if (!btn) return;
  const action = btn.dataset.shopAction;
  const wantId = btn.dataset.wantId;
  if (action === "link-id") {
    const apiId = btn.dataset.apiId || null;
    const price = Number(btn.dataset.price || 0);
    const img = safeImageUrl(btn.dataset.img);
    state.wishlist = state.wishlist.map((w) =>
      w.id === wantId
        ? { ...w, itemId: apiId, status: "existente", estimatedPrice: price > 0 ? price : w.estimatedPrice, imageUrl: w.imageUrl || img }
        : w
    );
    saveState();
    playSfx("claim");
    showToast("ID, preço e capa vinculados.", "ok");
    renderAll();
    renderDailyShop();
  } else if (action === "buy-match") {
    const realPrice = Number(btn.dataset.price || 0);
    handleBuy(wantId, realPrice > 0 ? realPrice : null);
  }
});

// =========================================================
// Orçamento & Renderização
// =========================================================
function getBudgetScope() {
  return BUDGET_SCOPES[uiPrefs.budgetScope] ? uiPrefs.budgetScope : "p1";
}

function analyzeBudget() {
  const scopeKey = getBudgetScope();
  const scope = BUDGET_SCOPES[scopeKey];
  const totalAvail = state.wallet.vbucks + state.wallet.passPendingVbucks;
  const targetItems = state.wishlist.filter(scope.filter);
  const p1Cost = targetItems.reduce((sum, item) => sum + Number(item.estimatedPrice || 0), 0);
  const diff = totalAvail - p1Cost;
  const pct = p1Cost === 0 ? 100 : Math.min(100, Math.round((totalAvail / p1Cost) * 100));
  return { scopeKey, scope, totalAvail, targetCount: targetItems.length, p1Cost, diff, pct };
}

function formatCrewCountdown(dateStr) {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return "";
  const [y, m, d] = dateStr.split("-").map(Number);
  const target = new Date(y, m - 1, d);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diffDays = Math.round((target.getTime() - today.getTime()) / 86400000);
  const brDate = `${String(d).padStart(2, "0")}/${String(m).padStart(2, "0")}`;
  if (diffDays === 0) return `Renova hoje (${brDate})`;
  if (diffDays > 0) return `Clube: ${brDate} (${diffDays}d)`;
  return `Venceu em ${brDate}`;
}

function renderWalletAndBudget() {
  setText("val-vbucks", fmt(state.wallet.vbucks));
  setText("val-pass-vbucks", fmt(state.wallet.passPendingVbucks));
  setText("val-pass-level", fmt(state.wallet.passLevel));

  const crewBadge = byId("crew-badge");
  if (crewBadge) {
    crewBadge.textContent = state.wallet.crewActive ? "Clube: ativo" : "Clube: inativo";
    crewBadge.className = `badge ${state.wallet.crewActive ? "ok" : ""}`;
  }

  const crewDateEl = byId("crew-date-label");
  if (crewDateEl) {
    const crewText = formatCrewCountdown(state.wallet.crewNextDate);
    crewDateEl.textContent = crewText;
    crewDateEl.hidden = !crewText;
  }

  setVal("edit-vbucks", state.wallet.vbucks);
  setVal("edit-pass-vbucks", state.wallet.passPendingVbucks);
  setVal("edit-pass-level", state.wallet.passLevel);
  setVal("edit-crew-date", state.wallet.crewNextDate || "");
  setChk("edit-crew", state.wallet.crewActive);

  const { scopeKey, scope, totalAvail, targetCount, p1Cost, diff, pct } = analyzeBudget();
  setText("lbl-p1-cost", scope.label);
  setText("val-total-avail", fmt(totalAvail));
  setText("val-p1-cost", fmt(p1Cost));

  document.querySelectorAll(".chip[data-budget-scope]").forEach((chip) => {
    chip.classList.toggle("active", chip.dataset.budgetScope === scopeKey);
  });

  const diffEl = byId("val-p1-diff");
  const statusLbl = byId("lbl-balance-status");
  const progressEl = byId("p1-progress");
  const noteEl = byId("budget-note");
  if (progressEl) progressEl.style.width = `${pct}%`;

  if (targetCount === 0) {
    if (statusLbl) statusLbl.textContent = "Saldo";
    if (diffEl) { diffEl.textContent = fmt(totalAvail); diffEl.className = "big-num ok"; }
    if (progressEl) progressEl.className = "progress-bar";
    if (noteEl) noteEl.textContent = scope.empty;
  } else if (p1Cost === 0) {
    if (statusLbl) statusLbl.textContent = "Saldo";
    if (diffEl) { diffEl.textContent = fmt(totalAvail); diffEl.className = "big-num ok"; }
    if (progressEl) progressEl.className = "progress-bar";
    if (noteEl) noteEl.textContent = `${targetCount} item(ns) sem preço definido.`;
  } else if (diff >= 0) {
    if (statusLbl) statusLbl.textContent = "Sobra";
    if (diffEl) { diffEl.textContent = `+${fmt(diff)}`; diffEl.className = "big-num ok"; }
    if (progressEl) progressEl.className = "progress-bar";
    if (noteEl) noteEl.textContent = state.wallet.passPendingVbucks > 0
      ? `${scope.full} (inclui ${fmt(state.wallet.passPendingVbucks)} do Passe).`
      : scope.full;
  } else {
    if (statusLbl) statusLbl.textContent = "Faltam";
    if (diffEl) { diffEl.textContent = fmt(Math.abs(diff)); diffEl.className = "big-num danger"; }
    if (progressEl) progressEl.className = "progress-bar short";
    if (noteEl) noteEl.textContent = `Cobre ${pct}% ${scope.missingTarget} — faltam ${fmt(Math.abs(diff))} V-Bucks.`;
  }

  const totalSpent = state.history.reduce((sum, h) => sum + Number(h.price || 0), 0);
  setText("val-total-spent", fmt(totalSpent));
  setText("val-total-bought", fmt(state.history.length));
}

function getFilteredWishlist() {
  const sorted = [...state.wishlist].sort(
    (a, b) => Number(a.priority) - Number(b.priority) || a.name.localeCompare(b.name)
  );
  if (currentFilter === "p1") return sorted.filter((i) => Number(i.priority) === 1);
  if (currentFilter === "p2") return sorted.filter((i) => Number(i.priority) === 2);
  if (currentFilter === "p3") return sorted.filter((i) => Number(i.priority) === 3);
  if (currentFilter === "tracked") return sorted.filter((i) => Boolean(i.itemId));
  if (currentFilter === "future") return sorted.filter((i) => !i.itemId);
  return sorted;
}

function renderWishlist() {
  const listEl = byId("wishlist-list");
  if (!listEl) return;
  const items = getFilteredWishlist();
  setText("wl-count", String(state.wishlist.length));

  const hitWantIds = new Set(findShopWishlistMatches().map((h) => h.want.id));
  if (items.length === 0) {
    listEl.innerHTML = `<li class="empty">Nenhum item neste filtro.</li>`;
    return;
  }

  listEl.innerHTML = items.map((item) => {
    const prio = normalizePriority(item.priority);
    const st = STATUS_LABELS[item.status] || STATUS_LABELS.aguardando;
    const inShopNow = hitWantIds.has(item.id);
    const shopBadge = inShopNow ? `<span class="badge shop-hit">Na loja</span>` : "";
    const trackBadge = item.itemId ? `<span class="badge ok">ID vinculado</span>` : `<span class="badge">Sem ID</span>`;
    const idLine = item.itemId ? ` • ID: ${escapeHtml(item.itemId)}` : "";
    const notesLine = item.notes ? ` • ${escapeHtml(item.notes)}` : "";
    const safeUrl = safeImageUrl(item.imageUrl);
    const fallbackSvg = TYPE_ICONS[item.type] || TYPE_ICONS.outro;

    return `
      <li class="wl-item is-p${prio} ${inShopNow ? "is-in-shop" : ""}" data-id="${escapeHtml(item.id)}">
        <div class="wl-thumb" data-item-id="${escapeHtml(item.id)}" data-fallback-type="${escapeHtml(item.type)}">
          ${safeUrl ? `<img src="${escapeHtml(safeUrl)}" alt="${escapeHtml(item.name)}" data-external="1" />` : fallbackSvg}
        </div>
        <div class="wl-main">
          <div class="wl-title">
            <span>${escapeHtml(item.name)}</span>
            ${shopBadge}
            <button class="badge badge-btn p${prio}" data-action="cycle-prio" type="button" title="Clique para alternar P1 / P2 / P3">P${prio}</button>
            <span class="badge ${st.cls}">${st.label}</span>
            ${trackBadge}
          </div>
          <div class="wl-meta">
            ${escapeHtml(TYPE_LABELS[item.type] || item.type)} • ${fmt(item.estimatedPrice)} V-Bucks${idLine}${notesLine}
          </div>
        </div>
        <div class="wl-actions">
          <button class="btn btn-primary btn-sm" data-action="buy" type="button">Comprei</button>
          <button class="btn btn-sm" data-action="edit" type="button">Editar</button>
          <button class="btn btn-danger btn-sm" data-action="delete" type="button">Excluir</button>
        </div>
      </li>
    `;
  }).join("");

  hydrateItemImages();
}

async function hydrateItemImages() {
  const thumbs = document.querySelectorAll(".wl-thumb");
  for (const thumb of thumbs) {
    const itemId = thumb.dataset.itemId;
    const type = thumb.dataset.fallbackType;
    const extImg = thumb.querySelector('img[data-external="1"]');
    if (extImg) {
      extImg.addEventListener("error", () => {
        thumb.innerHTML = TYPE_ICONS[type] || TYPE_ICONS.outro;
      }, { once: true });
    }
    const localUrl = await getMediaUrl(`item:${itemId}`);
    if (localUrl && thumb.isConnected) {
      thumb.innerHTML = `<img src="${localUrl}" alt="" />`;
    }
  }
}

function renderHistory() {
  const el = byId("history-list");
  if (!el) return;
  if (state.history.length === 0) {
    el.innerHTML = `<li class="empty">Nenhuma compra registrada.</li>`;
    return;
  }
  el.innerHTML = state.history
    .map((h, idx) => ({ h, idx }))
    .reverse()
    .map(({ h, idx }) => {
      const dateStr = new Date(h.date).toLocaleDateString("pt-BR");
      return `
        <li>
          <span>${escapeHtml(h.name)} (${dateStr})</span>
          <div class="history-right">
            <strong class="history-price">-${fmt(h.price)} V-Bucks</strong>
            <button class="btn btn-sm" data-action="undo" data-index="${idx}" type="button">Desfazer</button>
          </div>
        </li>
      `;
    })
    .join("");
}

function renderAll() {
  renderWalletAndBudget();
  renderWishlist();
  renderHistory();
}

// =========================================================
// Formulário & Preview
// =========================================================
function clearFormPreview() {
  if (previewObjectUrl) {
    URL.revokeObjectURL(previewObjectUrl);
    previewObjectUrl = null;
  }
  const box = byId("f-image-preview");
  if (box) { box.hidden = true; box.innerHTML = ""; }
  const clr = byId("f-clear-image");
  if (clr) clr.hidden = true;
}

function showFormPreview(url, text) {
  const box = byId("f-image-preview");
  if (box) {
    box.innerHTML = `<img src="${url}" alt="Prévia" /><span>${escapeHtml(text)}</span>`;
    box.hidden = false;
  }
  const clr = byId("f-clear-image");
  if (clr) clr.hidden = false;
}

function resetForm() {
  editingId = null;
  pendingImageFile = null;
  pendingRemoveImage = false;
  byId("item-form")?.reset();
  setText("form-title", "Novo item");
  setText("btn-submit-item", "Adicionar");
  const cancel = byId("btn-cancel-edit");
  if (cancel) cancel.hidden = true;
  clearFormPreview();
}

// =========================================================
// Compras / Desfazer
// =========================================================
function handleBuy(id, overridePrice = null) {
  const item = state.wishlist.find((i) => i.id === id);
  if (!item) return;
  const price = overridePrice !== null ? Number(overridePrice) : Number(item.estimatedPrice || 0);
  if (state.wallet.vbucks < price) {
    playSfx("error");
    showToast(`Faltam ${fmt(price - state.wallet.vbucks)} V-Bucks na mão.`, "danger");
    return;
  }
  const remainingAvail = state.wallet.vbucks - price + state.wallet.passPendingVbucks;
  const scope = BUDGET_SCOPES[getBudgetScope()];
  const otherTargetCost = state.wishlist
    .filter((i) => scope.filter(i) && i.id !== item.id)
    .reduce((sum, i) => sum + Number(i.estimatedPrice || 0), 0);

  let msg = `Marcar "${item.name}" como comprado por ${fmt(price)} V-Bucks?`;
  if (remainingAvail < otherTargetCost) {
    msg += `\n\nDepois disso vão faltar ${fmt(otherTargetCost - remainingAvail)} V-Bucks pros outros itens ${scope.missingTarget}.`;
  }
  if (!confirm(msg)) return;

  state.wallet.vbucks -= price;
  state.history.push({
    name: item.name,
    price,
    date: new Date().toISOString(),
    originalItem: { ...item },
  });
  state.wishlist = state.wishlist.filter((i) => i.id !== id);
  saveState();
  playSfx("buy");
  showToast(`Comprado: ${item.name} (-${fmt(price)})`, "ok");
  renderAll();
  renderDailyShop();
}

on("history-list", "click", (e) => {
  const btn = e.target.closest('button[data-action="undo"]');
  if (!btn) return;
  const idx = Number(btn.dataset.index);
  const entry = state.history[idx];
  if (!entry) return;
  if (!confirm(`Desfazer "${entry.name}" e devolver ${fmt(entry.price)} V-Bucks?`)) return;

  state.wallet.vbucks += Number(entry.price || 0);
  if (entry.originalItem) {
    const exists = state.wishlist.some((i) => i.id === entry.originalItem.id);
    const restored = normalizeWishlistItem(entry.originalItem);
    state.wishlist.push(exists ? { ...restored, id: `wl-${Date.now()}` } : restored);
  } else {
    state.wishlist.push({
      id: `wl-${Date.now()}`,
      name: entry.name,
      type: "outro",
      status: "aguardando",
      estimatedPrice: Number(entry.price || 0),
      priority: 2,
      itemId: null,
      imageUrl: "",
      notes: "",
    });
  }
  state.history.splice(idx, 1);
  saveState();
  playSfx("undo");
  showToast(`Devolvidos +${fmt(entry.price)} V-Bucks.`, "warn");
  renderAll();
  renderDailyShop();
});

// =========================================================
// Carteira & Lista
// =========================================================
const CREW_TIER_KEY = "cd_crew_tier_v1";
const CREW_TIERS = {
  core:   { label: "Núcleo", range: "1–2m",  vbucks: 1000 },
  bronze: { label: "Bronze", range: "3–5m",  vbucks: 1200 },
  silver: { label: "Prata",  range: "6–11m", vbucks: 1400 },
  gold:   { label: "Ouro",   range: "12+m",  vbucks: 1600 },
};

function getCrewTier() {
  try {
    const saved = localStorage.getItem(CREW_TIER_KEY);
    return CREW_TIERS[saved] ? saved : "core";
  } catch {
    return "core";
  }
}

function setupCrewTier() {
  const btn = document.getElementById("btn-add-crew");
  if (!btn || document.getElementById("crew-tier-select")) return;

  const sel = document.createElement("select");
  sel.id = "crew-tier-select";
  sel.setAttribute("aria-label", "Categoria do Clube Fortnite");
  sel.style.cssText =
    "background:#14141c;color:#fde047;border:1px solid rgba(250,204,21,0.45);" +
    "border-radius:8px;padding:6px 8px;font-size:0.82rem;font-weight:600;" +
    "max-width:100%;box-sizing:border-box;cursor:pointer;";

  sel.innerHTML = Object.entries(CREW_TIERS)
    .map(([k, t]) => `<option value="${k}">Clube: ${t.label} (${t.range} · ${t.vbucks.toLocaleString("pt-BR")})</option>`)
    .join("");

  const syncBtn = () => {
    const t = CREW_TIERS[sel.value] || CREW_TIERS.core;
    btn.textContent = `+${t.vbucks.toLocaleString("pt-BR")} Clube`;
    btn.title = `Categoria ${t.label} (${t.range})`;
  };

  sel.value = getCrewTier();
  sel.addEventListener("change", () => {
    try { localStorage.setItem(CREW_TIER_KEY, sel.value); } catch {}
    syncBtn();
  });

  btn.insertAdjacentElement("beforebegin", sel);
  syncBtn();
}

setupCrewTier();

on("btn-add-crew", "click", () => {
  const tier = CREW_TIERS[getCrewTier()];
  state.wallet.vbucks = (Number(state.wallet.vbucks) || 0) + tier.vbucks;
  saveState();
  renderAll();
  renderDailyShop();
  playSfx("claim");
  showToast(`+${tier.vbucks.toLocaleString("pt-BR")} V-Bucks (${tier.label}) adicionados!`, "ok");
});

on("btn-save-wallet", "click", () => {
  state.wallet.vbucks = Math.max(0, Number(byId("edit-vbucks")?.value) || 0);
  state.wallet.passPendingVbucks = Math.max(0, Number(byId("edit-pass-vbucks")?.value) || 0);
  state.wallet.passLevel = Math.max(1, Number(byId("edit-pass-level")?.value) || 1);
  state.wallet.crewNextDate = byId("edit-crew-date")?.value || "";
  state.wallet.crewActive = Boolean(byId("edit-crew")?.checked);
  saveState();
  playSfx("add");
  showToast("Carteira salva.", "ok");
  renderAll();
  renderDailyShop();
});

on("f-imagefile", "change", (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  pendingImageFile = file;
  pendingRemoveImage = false;
  if (previewObjectUrl) URL.revokeObjectURL(previewObjectUrl);
  previewObjectUrl = URL.createObjectURL(file);
  showFormPreview(previewObjectUrl, file.name);
  playSfx("click");
});
on("f-clear-image", "click", () => {
  pendingImageFile = null;
  pendingRemoveImage = true;
  if (byId("f-imageurl")) byId("f-imageurl").value = "";
  if (byId("f-imagefile")) byId("f-imagefile").value = "";
  clearFormPreview();
  playSfx("click");
});
on("item-form", "submit", async (e) => {
  e.preventDefault();
  const payload = {
    name: byId("f-name")?.value.trim() || "",
    type: byId("f-type")?.value || "skin",
    status: byId("f-status")?.value || "aguardando",
    estimatedPrice: Math.max(0, Number(byId("f-price")?.value) || 0),
    priority: normalizePriority(byId("f-priority")?.value),
    itemId: byId("f-itemid")?.value.trim() || null,
    imageUrl: safeImageUrl(byId("f-imageurl")?.value),
    notes: byId("f-notes")?.value.trim() || "",
  };
  if (!payload.name) return;

  let targetId = editingId;
  if (editingId) {
    state.wishlist = state.wishlist.map((i) => (i.id === editingId ? { ...i, ...payload } : i));
  } else {
    targetId = `wl-${Date.now()}`;
    state.wishlist.push({ id: targetId, ...payload });
  }

  if (pendingImageFile) {
    try { await setMediaBlob(`item:${targetId}`, pendingImageFile); }
    catch { showToast("Item salvo, mas não coube a imagem local.", "warn"); }
  } else if (pendingRemoveImage) {
    await deleteMediaBlob(`item:${targetId}`);
  }

  saveState();
  playSfx("add");
  showToast(editingId ? `Atualizado: ${payload.name}` : `Adicionado: ${payload.name}`, "ok");
  resetForm();
  renderAll();
  renderDailyShop();
});
on("btn-cancel-edit", "click", () => {
  playSfx("click");
  resetForm();
});
on("wishlist-list", "click", async (e) => {
  const btn = e.target.closest("button[data-action]");
  if (!btn) return;
  const id = btn.closest(".wl-item")?.dataset.id;
  if (!id) return;

  const action = btn.dataset.action;
  if (action === "buy") {
    handleBuy(id);
  } else if (action === "cycle-prio") {
    const item = state.wishlist.find((i) => i.id === id);
    if (!item) return;
    const cur = normalizePriority(item.priority);
    const nextPrio = cur >= 3 ? 1 : cur + 1;
    state.wishlist = state.wishlist.map((i) =>
      i.id === id ? { ...i, priority: nextPrio } : i
    );
    saveState();
    playSfx("click");
    showToast(`${item.name}: prioridade P${nextPrio}.`, "ok");
    renderAll();
    renderDailyShop();
  } else if (action === "delete") {
    const item = state.wishlist.find((i) => i.id === id);
    if (item && confirm(`Remover "${item.name}" da lista?`)) {
      state.wishlist = state.wishlist.filter((i) => i.id !== id);
      await deleteMediaBlob(`item:${id}`);
      saveState();
      playSfx("delete");
      showToast(`Removido: ${item.name}`, "warn");
      renderAll();
      renderDailyShop();
    }
  } else if (action === "edit") {
    const item = state.wishlist.find((i) => i.id === id);
    if (!item) return;
    playSfx("click");
    editingId = id;
    pendingImageFile = null;
    pendingRemoveImage = false;
    setVal("f-name", item.name);
    setVal("f-type", item.type);
    setVal("f-status", item.status);
    setVal("f-price", item.estimatedPrice);
    setVal("f-priority", normalizePriority(item.priority));
    setVal("f-itemid", item.itemId || "");
    setVal("f-imageurl", item.imageUrl || "");
    setVal("f-notes", item.notes || "");
    setText("form-title", `Editando: ${item.name}`);
    setText("btn-submit-item", "Salvar");
    const cancel = byId("btn-cancel-edit");
    if (cancel) cancel.hidden = false;

    clearFormPreview();
    const localUrl = await getMediaUrl(`item:${id}`);
    if (localUrl) showFormPreview(localUrl, "Imagem local");
    else if (safeImageUrl(item.imageUrl)) showFormPreview(safeImageUrl(item.imageUrl), "Capa por link");

    byId("f-name")?.focus();
    byId("item-form")?.scrollIntoView({ behavior: "smooth", block: "center" });
  }
});

document.querySelectorAll(".chip[data-filter]").forEach((chip) => {
  chip.addEventListener("click", () => {
    document.querySelectorAll(".chip[data-filter]").forEach((c) => c.classList.remove("active"));
    chip.classList.add("active");
    currentFilter = chip.dataset.filter;
    playSfx("click");
    renderWishlist();
  });
});

document.querySelectorAll(".chip[data-budget-scope]").forEach((chip) => {
  chip.addEventListener("click", () => {
    const nextScope = chip.dataset.budgetScope;
    if (!BUDGET_SCOPES[nextScope]) return;
    uiPrefs.budgetScope = nextScope;
    saveUiPrefs();
    playSfx("click");
    renderWalletAndBudget();
  });
});

on("btn-export", "click", () => {
  playSfx("click");
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "checkers-delight-backup.json";
  a.click();
  URL.revokeObjectURL(url);
  showToast("Backup exportado.", "ok");
});
on("input-import", "change", (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const imported = JSON.parse(String(reader.result));
      if (!imported.wallet || !Array.isArray(imported.wishlist)) throw new Error("Formato inválido");
      state = {
        version: 1,
        updatedAt: new Date().toISOString(),
        wallet: normalizeWallet(imported.wallet),
        wishlist: imported.wishlist.map(normalizeWishlistItem),
        history: Array.isArray(imported.history) ? imported.history : [],
      };
      saveState();
      playSfx("add");
      showToast("Backup importado.", "ok");
      renderAll();
      renderDailyShop();
    } catch {
      playSfx("error");
      showToast("Arquivo JSON inválido.", "danger");
    }
    e.target.value = "";
  };
  reader.readAsText(file);
});

// =========================================================
// Painel Visual, Efeitos & SFX
// =========================================================
on("btn-theme", "click", () => {
  const panel = byId("theme-panel");
  if (panel) panel.hidden = !panel.hidden;
  playSfx("click");
});
on("btn-close-theme", "click", () => {
  const panel = byId("theme-panel");
  if (panel) panel.hidden = true;
  playSfx("click");
});
on("btn-sfx", "click", () => {
  uiPrefs.sfx = !uiPrefs.sfx;
  saveUiPrefs();
  applyUiPrefs();
  if (uiPrefs.sfx) playSfx("claim");
  showToast(uiPrefs.sfx ? "SFX ligado." : "SFX desligado.");
});
on("input-bg-file", "change", async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  try {
    const url = await setMediaBlob("bg_image", file);
    setBgLayerUrl(url);
    playSfx("add");
    showToast(`Fundo aplicado: ${file.name}`, "ok");
  } catch {
    playSfx("error");
    showToast("Não deu para salvar esse arquivo.", "danger");
  }
  e.target.value = "";
});
on("btn-reset-bg", "click", async () => {
  await deleteMediaBlob("bg_image");
  setBgLayerUrl("");
  playSfx("delete");
  showToast("Fundo padrão restaurado.");
});
on("btn-reset-music-cover", "click", async () => {
  await deleteMediaBlob("music_cover");
  applyMusicCover(null);
  playSfx("click");
  showToast("Capa removida.");
});
on("range-bg-dim", "input", (e) => {
  uiPrefs.bgDim = Number(e.target.value);
  saveUiPrefs();
  document.documentElement.style.setProperty("--bg-dim", String(uiPrefs.bgDim));
});
on("range-bg-blur", "input", (e) => {
  uiPrefs.bgBlur = Number(e.target.value);
  saveUiPrefs();
  document.documentElement.style.setProperty("--bg-blur", `${uiPrefs.bgBlur}px`);
});
on("chk-scanlines", "change", (e) => {
  uiPrefs.scanlines = e.target.checked;
  saveUiPrefs();
  applyUiPrefs();
});
on("chk-glitch", "change", (e) => {
  uiPrefs.glitch = e.target.checked;
  saveUiPrefs();
  applyUiPrefs();
});
on("range-sfx-vol", "input", (e) => {
  uiPrefs.sfxVolume = Number(e.target.value);
  saveUiPrefs();
  setText("sfx-vol-label", `${Math.round(uiPrefs.sfxVolume * 100)}%`);
  if (sfxMaster && audioCtx) {
    sfxMaster.gain.setTargetAtTime(uiPrefs.sfxVolume, audioCtx.currentTime, 0.01);
  }
});
on("range-sfx-vol", "change", () => playSfx("click", { ignoreMute: true }));
on("chk-sfx-hover", "change", (e) => {
  uiPrefs.sfxHover = e.target.checked;
  saveUiPrefs();
  if (uiPrefs.sfxHover) playSfx("hover", { ignoreMute: true });
});
on("sfx-test-grid", "click", (e) => {
  const btn = e.target.closest("button[data-test-sfx]");
  if (!btn) return;
  playSfx(btn.dataset.testSfx, { ignoreMute: true });
});

let lastHoverEl = null;
document.addEventListener("pointerover", (e) => {
  if (!uiPrefs.sfxHover || !uiPrefs.sfx) return;
  const target = e.target.closest?.("button:not(:disabled):not([data-test-sfx]), .chip, .file-btn");
  if (!target || target === lastHoverEl) return;
  lastHoverEl = target;
  playSfx("hover");
});
document.addEventListener("pointerout", (e) => {
  if (lastHoverEl && (!e.relatedTarget || !lastHoverEl.contains(e.relatedTarget))) {
    lastHoverEl = null;
  }
});

// =========================================================
// Slots de SFX Personalizados (IndexedDB)
// =========================================================
function renderCustomSfxSlots() {
  const box = byId("sfx-custom-list");
  if (!box) return;
  const names = uiPrefs.customSfxNames || {};
  box.innerHTML = SFX_SLOTS.map(({ key, label }) => {
    const fileName = names[key] || "";
    const isCustom = Boolean(fileName);
    return `
      <div class="sfx-slot-row" data-sfx-key="${key}">
        <div class="sfx-slot-info">
          <span class="sfx-slot-name">${escapeHtml(label)}</span>
          <span class="sfx-slot-file ${isCustom ? "is-custom" : ""}">
            ${isCustom ? escapeHtml(fileName) : "Sintetizado (padrão)"}
          </span>
        </div>
        <div class="sfx-slot-actions">
          <button class="btn btn-sm btn-secondary" data-sfx-slot-action="test" type="button">Ouvir</button>
          <label class="btn btn-sm btn-primary file-btn">
            Subir
            <input type="file" accept="audio/*" data-sfx-upload="${key}" hidden />
          </label>
          ${isCustom ? `<button class="btn btn-sm btn-danger" data-sfx-slot-action="reset" type="button">Padrão</button>` : ""}
        </div>
      </div>
    `;
  }).join("");
}

async function hydrateCustomSfx() {
  for (const { key } of SFX_SLOTS) {
    const blob = await getMediaBlob(`sfx:${key}`);
    if (blob) customSfxRaw.set(key, await blob.arrayBuffer());
  }
  renderCustomSfxSlots();
}

on("sfx-custom-list", "change", async (e) => {
  const input = e.target.closest("input[data-sfx-upload]");
  if (!input) return;
  const key = input.dataset.sfxUpload;
  const file = input.files?.[0];
  if (!file) return;
  try {
    const raw = await file.arrayBuffer();
    const bus = ensureSfxBus();
    if (!bus) throw new Error("Sem Web Audio");
    const decoded = await bus.ctx.decodeAudioData(raw.slice(0));
    await setMediaBlob(`sfx:${key}`, file);
    customSfxRaw.set(key, raw);
    customSfxBuffers.set(key, decoded);
    uiPrefs.customSfxNames = { ...(uiPrefs.customSfxNames || {}), [key]: file.name };
    saveUiPrefs();
    renderCustomSfxSlots();
    playSfx(key, { ignoreMute: true });
    showToast(`Som atualizado: ${file.name}`, "ok");
  } catch {
    playSfx("error", { ignoreMute: true, forceSynth: true });
    showToast("Use um arquivo MP3, WAV ou OGG válido.", "danger");
  }
  input.value = "";
});

on("sfx-custom-list", "click", async (e) => {
  const btn = e.target.closest("button[data-sfx-slot-action]");
  if (!btn) return;
  const key = btn.closest(".sfx-slot-row")?.dataset.sfxKey;
  if (!key) return;
  if (btn.dataset.sfxSlotAction === "test") {
    playSfx(key, { ignoreMute: true });
  } else if (btn.dataset.sfxSlotAction === "reset") {
    await deleteMediaBlob(`sfx:${key}`);
    customSfxRaw.delete(key);
    customSfxBuffers.delete(key);
    const next = { ...(uiPrefs.customSfxNames || {}) };
    delete next[key];
    uiPrefs.customSfxNames = next;
    saveUiPrefs();
    renderCustomSfxSlots();
    playSfx("click", { ignoreMute: true });
    showToast("Som voltou pro padrão.");
  }
});

on("btn-clear-custom-sfx", "click", async () => {
  if (!confirm("Remover todos os áudios personalizados?")) return;
  for (const { key } of SFX_SLOTS) {
    await deleteMediaBlob(`sfx:${key}`);
    customSfxRaw.delete(key);
    customSfxBuffers.delete(key);
  }
  uiPrefs.customSfxNames = {};
  saveUiPrefs();
  renderCustomSfxSlots();
  playSfx("undo", { ignoreMute: true });
  showToast("Todos os sons voltaram pro padrão.", "warn");
});

// =========================================================
// Player de Música
// =========================================================
function fmtTime(sec) {
  if (!Number.isFinite(sec) || sec < 0) return "0:00";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

function applyMusicVolume(nextVol) {
  musicVol = Math.min(1, Math.max(0, Number(nextVol) || 0));
  if (musicVol > 0) lastMusicVol = musicVol;
  localStorage.setItem("fn_tracker_volume", String(musicVol));
  if (musicVolume) musicVolume.value = String(musicVol);
  if (musicGain && audioCtx) {
    musicGain.gain.setTargetAtTime(musicVol, audioCtx.currentTime, 0.01);
    if (bgMusic) bgMusic.volume = 1;
  } else if (bgMusic) {
    bgMusic.volume = musicVol;
  }
  setText("btn-mute", musicVol <= 0 ? "MUTE" : "VOL");
}

function syncMusicDuration() {
  if (bgMusic && Number.isFinite(bgMusic.duration) && bgMusic.duration > 0) {
    setText("music-time-dur", fmtTime(bgMusic.duration));
  }
}

function setPlayingUI(isPlaying) {
  if (btnMusic) btnMusic.textContent = isPlaying ? "❚❚" : "▶";
  if (musicDock) musicDock.classList.toggle("is-playing", isPlaying);
}

function updateMusicEmptyUI() {
  hasLoadedTrack = false;
  isCustomMusic = false;
  setPlayingUI(false);
  setText("music-track-name", "Sem faixa");
  setText("music-status", "Envie um áudio");
  setText("music-time-cur", "0:00");
  setText("music-time-dur", "0:00");
  if (musicSeek) musicSeek.value = "0";
  const resetBtn = byId("btn-reset-music");
  if (resetBtn) resetBtn.hidden = true;
}

async function loadSavedMusic() {
  if (!bgMusic) return;
  const savedUrl = await getMediaUrl("bg_music");
  const resetBtn = byId("btn-reset-music");

  if (savedUrl) {
    isCustomMusic = true;
    hasLoadedTrack = true;
    bgMusic.src = savedUrl;
    setText("music-track-name", uiPrefs.musicName || "Áudio local");
    setText("music-status", "Pronta");
    if (resetBtn) resetBtn.hidden = false;
  } else {
    isCustomMusic = false;
    hasLoadedTrack = true;
    bgMusic.src = DEFAULT_MUSIC_SRC;
    setText("music-track-name", DEFAULT_MUSIC_NAME);
    setText("music-status", musicEnabled ? "Toque p/ ouvir" : "Pausada");
    if (resetBtn) resetBtn.hidden = true;
  }

  if (musicEnabled) {
    const st = await startMusic();
    if (st === "playing") musicUnlocked = true;
  }
}

async function startMusic() {
  if (!bgMusic || !hasLoadedTrack) return "empty";
  if (uiPrefs.fx) ensureFxAudio();
  else if (audioCtx && audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => {});
  }
  try {
    await bgMusic.play();
    setPlayingUI(true);
    syncMusicDuration();
    setText("music-status", "Tocando");
    return "playing";
  } catch (err) {
    setPlayingUI(false);
    if (err.name === "NotAllowedError") {
      setText("music-status", "Toque p/ ouvir");
      return "blocked";
    }
    if (!isCustomMusic) {
      updateMusicEmptyUI();
    } else {
      setText("music-status", "Arquivo inválido");
    }
    return "error";
  }
}

if (bgMusic) {
  bgMusic.volume = musicGain ? 1 : musicVol;
  ["loadedmetadata", "canplay", "durationchange"].forEach((ev) =>
    bgMusic.addEventListener(ev, syncMusicDuration)
  );
  bgMusic.addEventListener("play", () => {
    setPlayingUI(true);
    setText("music-status", "Tocando");
    if (uiPrefs.fx) ensureFxAudio();
  });
  bgMusic.addEventListener("pause", () => {
    if (hasLoadedTrack) {
      setPlayingUI(false);
      setText("music-status", "Pausada");
    }
  });
  bgMusic.addEventListener("error", () => {
    if (!isCustomMusic && hasLoadedTrack) updateMusicEmptyUI();
  });
  bgMusic.addEventListener("timeupdate", () => {
    syncMusicDuration();
    if (isSeeking || !Number.isFinite(bgMusic.duration) || bgMusic.duration <= 0) return;
    if (musicSeek) musicSeek.value = String((bgMusic.currentTime / bgMusic.duration) * 100);
    setText("music-time-cur", fmtTime(bgMusic.currentTime));
  });
}

if (musicVolume) {
  applyMusicVolume(musicVol);
  musicVolume.addEventListener("input", (e) => {
    applyMusicVolume(e.target.value);
  });
}

on("btn-mute", "click", () => {
  playSfx("click");
  if (musicVol > 0) applyMusicVolume(0);
  else applyMusicVolume(lastMusicVol || 0.3);
});

if (musicSeek && bgMusic) {
  const startSeek = () => { isSeeking = true; };
  const endSeek = () => {
    if (!isSeeking) return;
    if (Number.isFinite(bgMusic.duration) && bgMusic.duration > 0) {
      bgMusic.currentTime = (Number(musicSeek.value) / 100) * bgMusic.duration;
    }
    isSeeking = false;
  };
  musicSeek.addEventListener("pointerdown", startSeek);
  musicSeek.addEventListener("mousedown", startSeek);
  musicSeek.addEventListener("touchstart", startSeek, { passive: true });
  musicSeek.addEventListener("input", () => {
    isSeeking = true;
    if (Number.isFinite(bgMusic.duration) && bgMusic.duration > 0) {
      setText("music-time-cur", fmtTime((Number(musicSeek.value) / 100) * bgMusic.duration));
    }
  });
  musicSeek.addEventListener("change", endSeek);
  musicSeek.addEventListener("pointerup", endSeek);
  musicSeek.addEventListener("mouseup", endSeek);
  musicSeek.addEventListener("touchend", endSeek, { passive: true });
}

if (musicCoverBtn && musicCoverBtn.tagName === "BUTTON") {
  musicCoverBtn.addEventListener("click", () => {
    playSfx("click");
    byId("input-music-cover")?.click();
  });
}

on("input-music-cover", "change", async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  try {
    const url = await setMediaBlob("music_cover", file);
    applyMusicCover(url);
    playSfx("add");
    showToast(`Capa aplicada: ${file.name}`, "ok");
  } catch {
    playSfx("error");
    showToast("Não deu para salvar a capa.", "danger");
  }
  e.target.value = "";
});

on("btn-music", "click", () => {
  if (!bgMusic) return;
  if (!hasLoadedTrack) {
    byId("input-music-file")?.click();
    return;
  }
  if (bgMusic.paused) {
    musicEnabled = true;
    musicUnlocked = true;
    localStorage.setItem("fn_tracker_music_on", "true");
    startMusic();
  } else {
    musicEnabled = false;
    localStorage.setItem("fn_tracker_music_on", "false");
    bgMusic.pause();
  }
});

on("btn-music-upload", "click", () => {
  playSfx("click");
  byId("input-music-file")?.click();
});

on("input-music-file", "change", async (e) => {
  const file = e.target.files?.[0];
  if (!file || !bgMusic) return;
  try {
    const url = await setMediaBlob("bg_music", file);
    uiPrefs.musicName = file.name;
    saveUiPrefs();
    isCustomMusic = true;
    hasLoadedTrack = true;
    bgMusic.src = url;
    setText("music-track-name", file.name);
    const resetBtn = byId("btn-reset-music");
    if (resetBtn) resetBtn.hidden = false;
    musicEnabled = true;
    musicUnlocked = true;
    localStorage.setItem("fn_tracker_music_on", "true");
    await startMusic();
    playSfx("add");
    showToast(`Tocando: ${file.name}`, "ok");
  } catch {
    playSfx("error");
    showToast("Não deu para salvar esse áudio.", "danger");
  }
  e.target.value = "";
});

on("btn-reset-music", "click", async () => {
  if (!bgMusic) return;
  await deleteMediaBlob("bg_music");
  uiPrefs.musicName = "";
  saveUiPrefs();
  musicEnabled = true;
  localStorage.setItem("fn_tracker_music_on", "true");
  await loadSavedMusic();
  playSfx("click");
  showToast("Voltou pra faixa padrão.");
});

// =========================================================
// Inicialização
// =========================================================
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("./sw.js").catch(() => {});
}

applyUiPrefs();
bindFxControls();
bindAudioUnlock();
hydrateSavedMedia();
renderAll();
updateShopCountdown();
setInterval(updateShopCountdown, 1000);
initAtmosphere();
loadDailyShop(false);
