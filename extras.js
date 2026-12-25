(() => {)
  "use strict";

  // 1) CONFIGURAÇÃO DO CHAT AO VIVO (Firebase Realtime Database - plano Spark grátis)
  // Exemplo: "https://seu-projeto-default-rtdb.firebaseio.com" (sem barra no final)
  const FIREBASE_DB_URL = "";
  const SITE_URL = window.location.origin + "/";
  const SECRETS_KEY = "cd_secrets_v1";
  const LEAKS_DRAFT_KEY = "cd_leaks_draft_v1";
  const CHAT_NAME_KEY = "cd_chat_nick_v1";
  const TOTAL_SECRETS = 5;

  let leaksData = [];
  let usingDraft = false;
  let chatStream = null;
  let chatMap = new Map();
  let lastSendAt = 0;
  let keyBuffer = "";
  let logoClicks = 0;
  let logoClickTimer = null;
  let badgeClicks = 0;
  let badgeClickTimer = null;

  const esc = (str) =>
    String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");

  const safeHref = (url) => {
    const raw = String(url || "").trim();
    if (!raw) return "";
    if (/^https?:\/\//i.test(raw) || raw.startsWith("./")) return raw;
    return "";
  };

  const notify = (msg, kind = "info") => {
    if (typeof showToast === "function") {
      try { showToast(msg, kind); return; } catch {}
    }
    let toast = document.getElementById("cdx-toast");
    if (!toast) {
      toast = document.createElement("div");
      toast.id = "cdx-toast";
      toast.style.cssText =
        "position:fixed;bottom:18px;right:18px;z-index:10002;background:#14141c;color:#fde047;" +
        "border:1px solid #facc15;padding:10px 14px;border-radius:10px;font-weight:600;max-width:320px;";
      document.body.appendChild(toast);
    }
    toast.textContent = msg;
    toast.style.display = "block";
    clearTimeout(toast._t);
    toast._t = setTimeout(() => { toast.style.display = "none"; }, 3400);
  };

  const sfx = (name = "click") => {
    if (typeof playSfx === "function") {
      try { playSfx(name); } catch {}
    }
  };

  const getSecrets = () => {
    try {
      const parsed = JSON.parse(localStorage.getItem(SECRETS_KEY) || "[]");
      return new Set(Array.isArray(parsed) ? parsed : []);
    } catch {
      return new Set();
    }
  };

  const unlockSecret = (id, label) => {
    const found = getSecrets();
    const isNew = !found.has(id);
    found.add(id);
    try { localStorage.setItem(SECRETS_KEY, JSON.stringify([...found])); } catch {}
    const badge = document.getElementById("cdx-secret-badge");
    if (badge) badge.textContent = `Segredos: ${found.size}/${TOTAL_SECRETS}`;
    sfx("claim");
    notify(isNew ? `Segredo novo (${found.size}/${TOTAL_SECRETS}): ${label}` : `Segredo reativado: ${label}`, "success");
  };

  const isTypingField = (el) => {
    if (!el) return false;
    if (el.isContentEditable) return true;
    const tag = el.tagName;
    if (tag === "TEXTAREA" || tag === "SELECT") return true;
    if (tag === "INPUT") {
      const t = (el.type || "text").toLowerCase();
      return ["text", "search", "number", "url", "email", "password", "tel", "date"].includes(t);
    }
    return false;
  };

  const triggerKonami = () => {
    document.body.classList.add("cdx-overdrive");
    const ov = document.createElement("div");
    ov.style.cssText =
      "position:fixed;inset:0;pointer-events:none;z-index:10000;" +
      "border:6px solid #facc15;box-shadow:inset 0 0 60px rgba(250,204,21,0.45);" +
      "display:flex;align-items:flex-start;justify-content:center;padding-top:24px;";
    ov.innerHTML =
      `<div style="background:#0b0b0e;color:#facc15;border:2px solid #facc15;` +
      `padding:8px 18px;border-radius:10px;font-family:monospace;font-weight:900;` +
      `font-size:1.15rem;letter-spacing:2px;">[OVERDRIVE // +30 VIDAS]</div>`;
    document.body.appendChild(ov);
    unlockSecret("konami", "Konami Code — Modo Overdrive!");
    setTimeout(() => {
      document.body.classList.remove("cdx-overdrive");
      ov.remove();
    }, 4500);
  };

  const triggerCyn = () => {
    const ov = document.createElement("div");
    ov.className = "cdx-solver-overlay";
    ov.innerHTML =
      `<div style="font-size:2rem;font-weight:900;letter-spacing:2px;">[ABSOLUTE_SOLVER // NULL]</div>` +
      `<div style="margin-top:8px;font-size:1rem;color:#fff;">Risadinha. Você não deveria estar mexendo aí.</div>`;
    document.body.appendChild(ov);
    unlockSecret("cyn", "Protocolo [NULL]");
    setTimeout(() => ov.remove(), 3200);
  };

  const triggerFlip = () => {
    document.body.classList.add("cdx-flip");
    unlockSecret("flip", "Protocolo Espelho");
    setTimeout(() => document.body.classList.remove("cdx-flip"), 3200);
  };

  const triggerMangoRain = () => {
    const emojis = ["🥭", "💛", "⚡", "✨"];
    for (let i = 0; i < 24; i++) {
      const span = document.createElement("span");
      span.className = "cdx-drop";
      span.textContent = emojis[i % emojis.length];
      span.style.left = `${Math.random() * 96}vw`;
      span.style.animationDuration = `${1.8 + Math.random() * 1.8}s`;
      span.style.animationDelay = `${Math.random() * 0.6}s`;
      document.body.appendChild(span);
      setTimeout(() => span.remove(), 4200);
    }
    unlockSecret("mango", "Chuva de Manga");
  };

  const initSecrets = () => {
    const konamiTarget = [
      "arrowup", "arrowup", "arrowdown", "arrowdown",
      "arrowleft", "arrowright", "arrowleft", "arrowright",
      "b", "a"
    ];
    let konamiHistory = [];

    window.addEventListener("keydown", (e) => {
      if (e.repeat || isTypingField(e.target)) return;

      const raw = String(e.key || "").toLowerCase();
      const k =
        raw === "up" ? "arrowup" :
        raw === "down" ? "arrowdown" :
        raw === "left" ? "arrowleft" :
        raw === "right" ? "arrowright" :
        raw;

      // Konami Code (tolerante a ↑ extra ou tentativas seguidas)
      konamiHistory.push(k);
      if (konamiHistory.length > konamiTarget.length) konamiHistory.shift();
      if (
        konamiHistory.length === konamiTarget.length &&
        konamiHistory.every((val, i) => val === konamiTarget[i])
      ) {
        konamiHistory = [];
        triggerKonami();
      }

      // Palavras secretas (cyn / mango)
      if (/^[a-z]$/.test(k)) {
        keyBuffer = (keyBuffer + k).slice(-12);
        if (keyBuffer.endsWith("cyn")) {
          keyBuffer = "";
          triggerCyn();
        } else if (keyBuffer.endsWith("mango")) {
          keyBuffer = "";
          triggerMangoRain();
        }
      }
    }, true);

    // 5 cliques no primeiro título / logo (mobile friendly)
    const logo = document.querySelector("header h1, .brand, h1");
    if (logo) {
      logo.style.cursor = "pointer";
      logo.addEventListener("click", () => {
        logoClicks++;
        clearTimeout(logoClickTimer);
        logoClickTimer = setTimeout(() => { logoClicks = 0; }, 1200);
        if (logoClicks >= 5) {
          logoClicks = 0;
          triggerFlip();
        }
      });
    }
  };

  // --- EASTER EGG AFK: VÍDEO ESPÉCIME 9 (60s parado) ---
  const AFK_MS = 60000;
  const AFK_VIDEO_SRC = "./specimen9.mp4";
  const AFK_FALLBACK_MAX_MS = 95000;

  let afkTimer = null;
  let afkActive = false;
  let afkFinishing = false;
  let afkOverlay = null;
  let afkVideoEl = null;
  let afkSafetyTimer = null;
  let afkPreloadEl = null;
  let afkUnlocked = false;
  let afkPausedBgMusic = false;
  let lastMousePos = { x: null, y: null };

  const AFK_BLOCKED_EVENTS = [
    "keydown", "keyup", "keypress",
    "click", "dblclick", "mousedown",
    "contextmenu", "wheel", "touchmove"
  ];

  const isAfkAudioAllowed = () => {
    const btn = document.getElementById("btn-sfx");
    if (!btn) return true;
    return !btn.textContent.toUpperCase().includes("OFF");
  };

  const pauseBgMusicForAfk = () => {
    const music = document.getElementById("bg-music");
    if (music && !music.paused) {
      afkPausedBgMusic = true;
      try { music.pause(); } catch {}
    } else {
      afkPausedBgMusic = false;
    }
  };

  const resumeBgMusicAfterAfk = () => {
    if (!afkPausedBgMusic) return;
    afkPausedBgMusic = false;
    const music = document.getElementById("bg-music");
    if (music) music.play().catch(() => {});
  };

  const ensureAfkVideo = () => {
    if (afkPreloadEl) return afkPreloadEl;
    const v = document.createElement("video");
    v.src = AFK_VIDEO_SRC;
    v.preload = "auto";
    v.playsInline = true;
    v.controls = false;
    v.className = "cdx-afk-video";
    v.setAttribute("playsinline", "");
    v.setAttribute("disablepictureinpicture", "");
    v.setAttribute("controlslist", "nodownload noplaybackrate nofullscreen noremoteplayback");
    afkPreloadEl = v;
    return v;
  };

  const unlockAfkVideoOnGesture = () => {
    if (afkUnlocked) return;
    afkUnlocked = true;
    const v = ensureAfkVideo();
    const prevMuted = v.muted;
    v.muted = true;
    const p = v.play();
    if (p && typeof p.then === "function") {
      p.then(() => {
        if (!afkActive) {
          v.pause();
          v.currentTime = 0;
          v.muted = prevMuted;
        }
      }).catch(() => {
        if (!afkActive) v.muted = prevMuted;
      });
    } else if (!afkActive) {
      v.muted = prevMuted;
    }
  };

  const blockAfkInteraction = (e) => {
    if (!afkActive) return;
    e.preventDefault();
    e.stopPropagation();
  };

  const setAfkLocks = (on) => {
    AFK_BLOCKED_EVENTS.forEach((ev) => {
      if (on) {
        window.addEventListener(ev, blockAfkInteraction, { capture: true, passive: false });
      } else {
        window.removeEventListener(ev, blockAfkInteraction, true);
      }
    });
  };

  const finishAfkVideo = (failed = false) => {
    if (afkFinishing) return;
    afkFinishing = true;
    afkActive = false;
    clearTimeout(afkSafetyTimer);
    afkSafetyTimer = null;

    setAfkLocks(false);

    if (afkVideoEl) {
      afkVideoEl.onended = null;
      afkVideoEl.onerror = null;
      afkVideoEl.onpause = null;
      afkVideoEl.onloadedmetadata = null;
      try { afkVideoEl.pause(); } catch {}
      try { afkVideoEl.currentTime = 0; } catch {}
      if (afkVideoEl.parentNode) afkVideoEl.parentNode.removeChild(afkVideoEl);
      afkVideoEl = null;
    }

    if (afkOverlay) {
      afkOverlay.remove();
      afkOverlay = null;
    }

    document.documentElement.classList.remove("cdx-afk-locked");
    document.body.classList.remove("cdx-afk-locked");

    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    } else if (document.webkitFullscreenElement && document.webkitExitFullscreen) {
      try { document.webkitExitFullscreen(); } catch {}
    }

    resumeBgMusicAfterAfk();

    if (!failed) {
      unlockSecret("afk9", "Espécime 9 — Não fique parado...");
    }

    afkFinishing = false;
    resetAfkTimer();
  };

  const triggerAfkVideo = () => {
    if (afkActive || document.hidden) return;
    clearTimeout(afkTimer);
    afkActive = true;
    afkFinishing = false;

    pauseBgMusicForAfk();

    afkOverlay = document.createElement("div");
    afkOverlay.className = "cdx-afk-video-overlay";
    afkOverlay.setAttribute("aria-hidden", "true");

    const v = ensureAfkVideo();
    afkVideoEl = v;
    if (v.error) v.load();
    v.currentTime = 0;
    v.loop = false;
    v.controls = false;
    v.muted = !isAfkAudioAllowed();

    const scheduleSafety = () => {
      clearTimeout(afkSafetyTimer);
      const ms = Number.isFinite(v.duration) && v.duration > 0
        ? Math.ceil((v.duration + 5) * 1000)
        : AFK_FALLBACK_MAX_MS;
      afkSafetyTimer = setTimeout(() => finishAfkVideo(true), ms);
    };

    v.onloadedmetadata = scheduleSafety;
    v.onended = () => finishAfkVideo(false);
    v.onerror = () => {
      console.warn("[Checker's Delight] Não foi possível carregar", AFK_VIDEO_SRC);
      finishAfkVideo(true);
    };
    v.onpause = () => {
      if (afkActive && !afkFinishing && !v.ended) {
        v.play().catch(() => {});
      }
    };

    afkOverlay.appendChild(v);
    document.body.appendChild(afkOverlay);

    document.documentElement.classList.add("cdx-afk-locked");
    document.body.classList.add("cdx-afk-locked");
    setAfkLocks(true);

    // Tenta fullscreen nativo (se o navegador bloquear, o overlay 100vw x 100vh continua travando a tela)
    try {
      const req = afkOverlay.requestFullscreen || afkOverlay.webkitRequestFullscreen;
      if (req) {
        const res = req.call(afkOverlay);
        if (res && typeof res.catch === "function") res.catch(() => {});
      }
    } catch {}

    scheduleSafety();

    const playPromise = v.play();
    if (playPromise && typeof playPromise.catch === "function") {
      playPromise.catch(() => {
        if (!afkActive || afkFinishing) return;
        v.muted = true;
        v.play().catch(() => finishAfkVideo(true));
      });
    }
  };

  const resetAfkTimer = () => {
    clearTimeout(afkTimer);
    if (afkActive || document.hidden) return;
    afkTimer = setTimeout(triggerAfkVideo, AFK_MS);
  };

  const initAfkHorror = () => {
    const onActivity = (e) => {
      if (afkActive) return;

      if (e.type === "mousemove") {
        if (lastMousePos.x !== null) {
          const moved = Math.abs(e.clientX - lastMousePos.x) + Math.abs(e.clientY - lastMousePos.y);
          if (moved < 6) return;
        }
        lastMousePos = { x: e.clientX, y: e.clientY };
      }

      if (e.type === "pointerdown" || e.type === "touchstart" || e.type === "keydown") {
        unlockAfkVideoOnGesture();
      }

      resetAfkTimer();
    };

    ["mousemove", "mousedown", "keydown", "scroll", "touchstart", "pointerdown"].forEach((ev) => {
      window.addEventListener(ev, onActivity, { passive: true });
    });

    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        clearTimeout(afkTimer);
      } else if (!afkActive) {
        resetAfkTimer();
      }
    });

    // Atalho pro Console (F12): cdTestAfk()
    window.cdTestAfk = () => triggerAfkVideo();

    resetAfkTimer();
  };

  // --- MODAL: COPIAR RESUMO PRO X ---
  const buildShareText = () => {
    const readText = (id) => {
      const el = document.getElementById(id);
      return el ? el.textContent.trim() : "";
    };
    const avail = readText("val-total-avail");
    const p1Cost = readText("val-p1-cost");
    const p1Diff = readText("val-p1-diff");
    const wlCount = (typeof state === "object" && Array.isArray(state?.wishlist)) ? state.wishlist.length : 0;

    const lines = ["Acompanhando a loja BR do Fortnite no Checker's Delight"];
    if (wlCount) lines.push(`• Itens na minha wishlist: ${wlCount}`);
    if (avail) lines.push(`• Disponível: ${avail}`);
    if (p1Cost) lines.push(`• Total P1: ${p1Cost}`);
    if (p1Diff) lines.push(`• Saldo/Falta: ${p1Diff}`);
    lines.push("", "Qual item você tá segurando V-Bucks agora?", SITE_URL);
    return lines.join("\n");
  };

  const openShareModal = () => {
    sfx("click");
    const wrap = document.createElement("div");
    wrap.className = "cdx-modal-backdrop";
    const text = buildShareText();
    wrap.innerHTML = `
      <div class="cdx-modal">
        <h3>Copiar resumo pro X</h3>
        <textarea class="cdx-textarea" id="cdx-share-ta" style="min-height:150px;">${esc(text)}</textarea>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px;">
          <button class="cdx-btn cdx-btn-gold" id="cdx-copy-share">Copiar texto</button>
          <a class="cdx-btn cdx-btn-accent" id="cdx-open-x" target="_blank" rel="noopener noreferrer" style="text-decoration:none;">Abrir no X</a>
          <button class="cdx-btn" id="cdx-close-modal">Fechar</button>
        </div>
      </div>`;
    document.body.appendChild(wrap);

    const ta = wrap.querySelector("#cdx-share-ta");
    const link = wrap.querySelector("#cdx-open-x");
    const syncUrl = () => {
      link.href = `https://twitter.com/intent/tweet?text=${encodeURIComponent(ta.value)}`;
    };
    syncUrl();
    ta.addEventListener("input", syncUrl);
    wrap.querySelector("#cdx-copy-share").addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(ta.value);
        notify("Resumo copiado! Só colar no X.", "success");
      } catch {
        ta.select();
        notify("Selecione o texto e pressione Ctrl+C.");
      }
    });
    wrap.querySelector("#cdx-close-modal").addEventListener("click", () => wrap.remove());
    wrap.addEventListener("click", (e) => { if (e.target === wrap) wrap.remove(); });
  };

  // --- MODAL: TESTAR COM EXEMPLO (NÃO ALTERA SEUS DADOS REAIS) ---
  const openDemoModal = () => {
    sfx("click");
    const sample = [
      { prio: "P1", name: "Traje Exemplo (Collab)", price: 1500 },
      { prio: "P2", name: "Gesto Exemplo (Música)", price: 500 },
      { prio: "P3", name: "Picareta Exemplo", price: 800 }
    ];
    let wallet = 1800;
    const active = new Set(["P1", "P2", "P3"]);

    const wrap = document.createElement("div");
    wrap.className = "cdx-modal-backdrop";
    wrap.innerHTML = `
      <div class="cdx-modal">
        <h3>Simulador rápido (não altera sua lista real)</h3>
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px;" id="cdx-demo-filters">
          <button class="cdx-btn cdx-btn-gold" data-p="P1">P1</button>
          <button class="cdx-btn cdx-btn-gold" data-p="P2">P2</button>
          <button class="cdx-btn cdx-btn-gold" data-p="P3">P3</button>
          <button class="cdx-btn" id="cdx-demo-add">+500 V-Bucks</button>
        </div>
        <div id="cdx-demo-list" style="display:flex;flex-direction:column;gap:6px;margin-bottom:10px;"></div>
        <div id="cdx-demo-sum" style="font-weight:700;color:#fde047;margin-bottom:12px;"></div>
        <button class="cdx-btn" id="cdx-close-demo">Fechar simulador</button>
      </div>`;
    document.body.appendChild(wrap);

    const draw = () => {
      const shown = sample.filter((i) => active.has(i.prio));
      const total = shown.reduce((a, b) => a + b.price, 0);
      const diff = wallet - total;
      wrap.querySelector("#cdx-demo-list").innerHTML = shown.map((i) =>
        `<div style="display:flex;justify-content:space-between;background:#1a1a23;padding:8px 10px;border-radius:8px;">
          <span><strong>[${esc(i.prio)}]</strong> ${esc(i.name)}</span>
          <span>${i.price.toLocaleString("pt-BR")} V-Bucks</span>
        </div>`
      ).join("") || `<div style="color:#a1a1aa;">Nenhum filtro selecionado.</div>`;
      wrap.querySelector("#cdx-demo-sum").textContent =
        `Carteira: ${wallet.toLocaleString("pt-BR")} | Total selecionado: ${total.toLocaleString("pt-BR")} | ` +
        (diff >= 0 ? `Sobra: +${diff.toLocaleString("pt-BR")}` : `Falta: ${diff.toLocaleString("pt-BR")}`);
    };

    wrap.querySelectorAll("[data-p]").forEach((btn) => {
      btn.addEventListener("click", () => {
        sfx("click");
        const p = btn.dataset.p;
        if (active.has(p)) { active.delete(p); btn.classList.remove("cdx-btn-gold"); }
        else { active.add(p); btn.classList.add("cdx-btn-gold"); }
        draw();
      });
    });
    wrap.querySelector("#cdx-demo-add").addEventListener("click", () => {
      sfx("click");
      wallet += 500;
      draw();
    });
    wrap.querySelector("#cdx-close-demo").addEventListener("click", () => wrap.remove());
    wrap.addEventListener("click", (e) => { if (e.target === wrap) wrap.remove(); });
    draw();
  };

  // --- LEAKS & NOTÍCIAS ---
  const loadLeaks = async () => {
    const status = document.getElementById("cdx-leaks-status");
    localStorage.removeItem(LEAKS_DRAFT_KEY);
const draftRaw = null;
    if (draftRaw) {
      try {
        const parsed = JSON.parse(draftRaw);
        if (Array.isArray(parsed)) {
          leaksData = parsed;
          usingDraft = true;
          if (status) status.textContent = "Mostrando seu rascunho local (use Copiar/Baixar leaks.json para publicar no GitHub).";
          renderLeaks();
          return;
        }
      } catch {}
  
})();
