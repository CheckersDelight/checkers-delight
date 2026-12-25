(() => {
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
  let konamiIndex = 0;
  let logoClicks = 0;
  let logoClickTimer = null;
  let badgeClicks = 0;
  let badgeClickTimer = null;

  const KONAMI = [
    "ArrowUp", "ArrowUp", "ArrowDown", "ArrowDown",
    "ArrowLeft", "ArrowRight", "ArrowLeft", "ArrowRight",
    "b", "a"
  ];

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
    const draftRaw = localStorage.getItem(LEAKS_DRAFT_KEY);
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
    }

    try {
      const res = await fetch(`./leaks.json?t=${Date.now()}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      leaksData = Array.isArray(data) ? data : [];
      usingDraft = false;
      if (status) status.textContent = "Carregado de ./leaks.json (público para todos os visitantes).";
    } catch {
      leaksData = [];
      if (status) status.textContent = "Arquivo ./leaks.json ainda não encontrado — use o editor abaixo para gerar.";
    }
    renderLeaks();
  };

  const renderLeaks = () => {
    const grid = document.getElementById("cdx-leaks-grid");
    if (!grid) return;
    if (!leaksData.length) {
      grid.innerHTML = `<div class="cdx-status">Nenhuma notícia ou leak cadastrado ainda.</div>`;
      return;
    }

    const sorted = [...leaksData].sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));
    grid.innerHTML = sorted.map((item) => {
      const img = safeHref(item.imageUrl);
      const src = safeHref(item.sourceUrl);
      return `
        <article class="cdx-card">
          ${img ? `<img src="${esc(img)}" alt="${esc(item.title)}" loading="lazy" />` : ""}
          <div class="cdx-card-meta">
            <span class="cdx-tag" data-tag="${esc(item.tag || "Leak")}">${esc(item.tag || "Leak")}</span>
            <span>${esc(item.status || "")}</span>
            <span>${esc(item.date || "")}</span>
          </div>
          <h4 style="margin:0;font-size:1rem;">${esc(item.title)}</h4>
          <p style="margin:0;font-size:0.88rem;color:#d4d4d8;">${esc(item.summary)}</p>
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:auto;">
            ${src ? `<a class="cdx-btn" style="text-decoration:none;padding:5px 10px;font-size:0.8rem;" href="${esc(src)}" target="_blank" rel="noopener noreferrer">Ver fonte</a>` : ""}
            <button class="cdx-btn" style="padding:5px 10px;font-size:0.8rem;" data-del-leak="${esc(item.id)}">Remover (rascunho)</button>
          </div>
        </article>`;
    }).join("");

    grid.querySelectorAll("[data-del-leak]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.dataset.delLeak;
        leaksData = leaksData.filter((x) => String(x.id) !== String(id));
        localStorage.setItem(LEAKS_DRAFT_KEY, JSON.stringify(leaksData, null, 2));
        usingDraft = true;
        const st = document.getElementById("cdx-leaks-status");
        if (st) st.textContent = "Rascunho local atualizado — copie ou baixe o leaks.json para publicar.";
        renderLeaks();
      });
    });
  };

  // --- CHAT AO VIVO (Firebase RTDB REST + EventSource) ---
  const renderChatMessages = () => {
    const box = document.getElementById("cdx-chat-box");
    if (!box) return;
    const msgs = [...chatMap.entries()]
      .sort((a, b) => (a[1]?.ts || 0) - (b[1]?.ts || 0))
      .slice(-50);

    if (!msgs.length) {
      box.innerHTML = `<div class="cdx-status">Nenhuma mensagem ainda. Mande a primeira!</div>`;
      return;
    }

    box.innerHTML = msgs.map(([, m]) => {
      const time = m?.ts
        ? new Date(m.ts).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })
        : "";
      return `
        <div class="cdx-msg">
          <div class="cdx-msg-head">
            <span>${esc(m?.name || "Anônimo")}</span>
            <span class="cdx-msg-time">${esc(time)}</span>
          </div>
          <div>${esc(m?.text || "")}</div>
        </div>`;
    }).join("");
    box.scrollTop = box.scrollHeight;
  };

  const startLiveChat = () => {
    const status = document.getElementById("cdx-chat-status");
    const sendBtn = document.getElementById("cdx-chat-send");
    const base = FIREBASE_DB_URL.replace(/\/+$/, "");

    if (!base) {
      if (status) status.textContent = "Chat offline: configure FIREBASE_DB_URL no topo do arquivo extras.js.";
      if (sendBtn) sendBtn.disabled = true;
      return;
    }
    if (chatStream) return;

    const queryUrl = `${base}/chat/messages.json?orderBy=${encodeURIComponent('"$key"')}&limitToLast=50`;
    try {
      chatStream = new EventSource(queryUrl);
      if (status) status.textContent = "Conectado ao Chat ao Vivo.";

      const applyPut = (payload) => {
        if (!payload) return;
        if (payload.path === "/") {
          chatMap.clear();
          const obj = payload.data;
          if (obj && typeof obj === "object") {
            for (const [k, v] of Object.entries(obj)) if (v) chatMap.set(k, v);
          }
        } else {
          const key = payload.path.replace(/^\//, "");
          if (payload.data === null) chatMap.delete(key);
          else chatMap.set(key, payload.data);
        }
        renderChatMessages();
      };

      const applyPatch = (payload) => {
        if (!payload || !payload.data || typeof payload.data !== "object") return;
        for (const [k, v] of Object.entries(payload.data)) {
          if (v === null) chatMap.delete(k);
          else chatMap.set(k, v);
        }
        renderChatMessages();
      };

      chatStream.addEventListener("put", (e) => {
        try { applyPut(JSON.parse(e.data)); } catch {}
      });
      chatStream.addEventListener("patch", (e) => {
        try { applyPatch(JSON.parse(e.data)); } catch {}
      });
      chatStream.onerror = () => {
        if (status) status.textContent = "Reconectando ao chat...";
      };
    } catch {
      if (status) status.textContent = "Falha ao conectar ao Firebase Realtime Database.";
    }
  };

  // --- INTERFACE PRINCIPAL ---
  const mountUI = () => {
    if (document.getElementById("cdx-root")) return;

    const root = document.createElement("section");
    root.id = "cdx-root";
    root.className = "cdx-wrap";
    const foundCount = getSecrets().size;

    root.innerHTML = `
      <div class="cdx-bar">
        <div class="cdx-tabs">
          <button class="cdx-tab is-active" data-cdx-tab="leaks">Leaks & Notícias</button>
          <button class="cdx-tab" data-cdx-tab="chat">Chat ao Vivo</button>
        </div>
        <div class="cdx-actions">
          <button class="cdx-btn cdx-btn-gold" id="cdx-btn-share">Copiar resumo pro X</button>
          <button class="cdx-btn" id="cdx-btn-demo">Testar com exemplo</button>
          <span class="cdx-secret-badge" id="cdx-secret-badge" title="Existem segredos escondidos no site!">Segredos: ${foundCount}/${TOTAL_SECRETS}</span>
        </div>
      </div>

      <div class="cdx-panel is-active" id="cdx-panel-leaks">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
          <div class="cdx-status" id="cdx-leaks-status" style="margin:0;">Carregando notícias...</div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button class="cdx-btn" id="cdx-toggle-editor">Editar / Gerar JSON</button>
            <button class="cdx-btn" id="cdx-discard-draft">Recarregar público</button>
          </div>
        </div>

        <div class="cdx-editor" id="cdx-editor">
          <form class="cdx-form" id="cdx-leak-form">
            <input class="cdx-input" id="cdx-l-title" placeholder="Título do leak ou notícia" required />
            <select class="cdx-select" id="cdx-l-tag">
              <option value="Leak">Leak</option>
              <option value="Oficial">Oficial</option>
              <option value="Rumor">Rumor</option>
              <option value="Loja">Loja</option>
            </select>
            <input class="cdx-input" id="cdx-l-status" placeholder="Status (ex: Confirmado, Em espera)" />
            <input class="cdx-input" id="cdx-l-date" type="date" />
            <input class="cdx-input cdx-full" id="cdx-l-source" placeholder="Link da fonte (https://... opcional)" />
            <input class="cdx-input cdx-full" id="cdx-l-img" placeholder="URL da imagem (https://... opcional)" />
            <textarea class="cdx-textarea cdx-full" id="cdx-l-summary" placeholder="Resumo curto..." required></textarea>
            <div class="cdx-full" style="display:flex;gap:8px;flex-wrap:wrap;">
              <button class="cdx-btn cdx-btn-gold" type="submit">Adicionar ao rascunho</button>
              <button class="cdx-btn" type="button" id="cdx-copy-json">Copiar JSON</button>
              <button class="cdx-btn cdx-btn-accent" type="button" id="cdx-download-json">Baixar leaks.json</button>
            </div>
          </form>
        </div>

        <div class="cdx-grid" id="cdx-leaks-grid"></div>
      </div>

      <div class="cdx-panel" id="cdx-panel-chat">
        <div class="cdx-status" id="cdx-chat-status">Abrindo chat...</div>
        <div class="cdx-chat-box" id="cdx-chat-box"></div>
        <form class="cdx-chat-form" id="cdx-chat-form">
          <input class="cdx-input cdx-chat-name" id="cdx-chat-nick" maxlength="20" placeholder="Seu nick" />
          <input class="cdx-input cdx-chat-text" id="cdx-chat-msg" maxlength="200" placeholder="Escreva sua mensagem (máx. 200 caracteres)..." required />
          <button class="cdx-btn cdx-btn-gold" id="cdx-chat-send" type="submit">Enviar</button>
        </form>
      </div>
    `;

    const mainTarget = document.querySelector("main") || document.body;
    mainTarget.appendChild(root);

    // Data padrão de hoje no editor
    const dateInput = document.getElementById("cdx-l-date");
    if (dateInput) dateInput.value = new Date().toISOString().slice(0, 10);

    // Tabs
    root.querySelectorAll("[data-cdx-tab]").forEach((tab) => {
      tab.addEventListener("click", () => {
        sfx("click");
        const target = tab.dataset.cdxTab;
        root.querySelectorAll(".cdx-tab").forEach((t) => t.classList.toggle("is-active", t === tab));
        root.querySelectorAll(".cdx-panel").forEach((p) => p.classList.toggle("is-active", p.id === `cdx-panel-${target}`));
        if (target === "chat") startLiveChat();
      });
    });

    // Botões de engajamento
    document.getElementById("cdx-btn-share").addEventListener("click", openShareModal);
    document.getElementById("cdx-btn-demo").addEventListener("click", openDemoModal);

    // Segredo por cliques no badge
    document.getElementById("cdx-secret-badge").addEventListener("click", () => {
      badgeClicks++;
      clearTimeout(badgeClickTimer);
      badgeClickTimer = setTimeout(() => { badgeClicks = 0; }, 1600);
      if (badgeClicks >= 7) {
        badgeClicks = 0;
        triggerMangoRain();
      }
    });

    // Editor de Leaks
    document.getElementById("cdx-toggle-editor").addEventListener("click", () => {
      document.getElementById("cdx-editor").classList.toggle("is-open");
    });

    document.getElementById("cdx-discard-draft").addEventListener("click", () => {
      localStorage.removeItem(LEAKS_DRAFT_KEY);
      loadLeaks();
      notify("Rascunho limpo — recarregado o leaks.json público.");
    });

    document.getElementById("cdx-leak-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const item = {
        id: `leak-${Date.now()}`,
        title: document.getElementById("cdx-l-title").value.trim(),
        tag: document.getElementById("cdx-l-tag").value,
        status: document.getElementById("cdx-l-status").value.trim() || "Em espera",
        date: document.getElementById("cdx-l-date").value || new Date().toISOString().slice(0, 10),
        sourceUrl: safeHref(document.getElementById("cdx-l-source").value),
        imageUrl: safeHref(document.getElementById("cdx-l-img").value),
        summary: document.getElementById("cdx-l-summary").value.trim()
      };
      leaksData.unshift(item);
      localStorage.setItem(LEAKS_DRAFT_KEY, JSON.stringify(leaksData, null, 2));
      usingDraft = true;
      e.target.reset();
      document.getElementById("cdx-l-date").value = new Date().toISOString().slice(0, 10);
      document.getElementById("cdx-leaks-status").textContent =
        "Item adicionado ao rascunho local! Clique em 'Copiar JSON' ou 'Baixar leaks.json' para publicar.";
      renderLeaks();
      sfx("success");
    });

    document.getElementById("cdx-copy-json").addEventListener("click", async () => {
      const json = JSON.stringify(leaksData, null, 2);
      try {
        await navigator.clipboard.writeText(json);
        notify("leaks.json copiado! Cole no arquivo do GitHub e faça commit.", "success");
      } catch {
        notify("Não foi possível copiar — use o botão Baixar leaks.json.");
      }
    });

    document.getElementById("cdx-download-json").addEventListener("click", () => {
      const blob = new Blob([JSON.stringify(leaksData, null, 2)], { type: "application/json;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "leaks.json";
      a.click();
      URL.revokeObjectURL(url);
      notify("Download de leaks.json iniciado.", "success");
    });

    // Chat submit
    const nickEl = document.getElementById("cdx-chat-nick");
    nickEl.value = localStorage.getItem(CHAT_NAME_KEY) || "";
    document.getElementById("cdx-chat-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const base = FIREBASE_DB_URL.replace(/\/+$/, "");
      if (!base) {
        notify("Configure FIREBASE_DB_URL no extras.js primeiro.");
        return;
      }
      const now = Date.now();
      if (now - lastSendAt < 3000) {
        notify("Aguarde 3 segundos entre mensagens.");
        return;
      }
      const name = nickEl.value.trim().slice(0, 20) || "Anônimo";
      const textEl = document.getElementById("cdx-chat-msg");
      const text = textEl.value.trim().slice(0, 200);
      if (!text) return;

      localStorage.setItem(CHAT_NAME_KEY, name);
      lastSendAt = now;

      try {
        const res = await fetch(`${base}/chat/messages.json`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name, text, ts: { ".sv": "timestamp" } })
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        textEl.value = "";
        sfx("click");
      } catch {
        notify("Erro ao enviar mensagem. Confira a URL e as Rules do Firebase.");
      }
    });

    loadLeaks();
    initSecrets();
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mountUI);
  } else {
    mountUI();
  }
})();
