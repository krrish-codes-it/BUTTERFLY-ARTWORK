/**
 * Main Application Orchestrator
 * ------------------------------
 * Manages artwork engines (Pointillism Lily & Butterfly Tunnel),
 * persistent audio lifecycle, artwork switcher UI, high-DPI canvas,
 * and user interactions.
 */
(() => {
  "use strict";

  const canvas = document.getElementById("tunnelCanvas");
  const ctx = canvas.getContext("2d", { alpha: false, desynchronized: true });
  const replayBtn = document.getElementById("replayBtn");
  const bgMusic = document.getElementById("bgMusic");
  const dedicationEl = document.querySelector(".dedication");
  const artBtns = document.querySelectorAll(".art-btn");
  const artNav = document.querySelector(".art-switcher");

  const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  const coarsePointerQuery = window.matchMedia("(pointer: coarse)");

  // -------------------------------------------------------------
  // Persistent Audio Controller (Autoplay + Gesture Unlock)
  // -------------------------------------------------------------
  let audioState = "idle";
  const unlockEvents = ["touchstart", "touchend", "pointerdown", "mousedown", "click", "keydown"];

  function removeAudioUnlockListeners() {
    for (let i = 0; i < unlockEvents.length; i++) {
      window.removeEventListener(unlockEvents[i], handleInteractionUnlock, true);
    }
  }

  function triggerPlayback(fromUserGesture) {
    if (!bgMusic || audioState === "playing") return;
    if (!fromUserGesture && audioState === "attempting") return;
    if (!bgMusic.paused && !bgMusic.ended && !bgMusic.muted) {
      audioState = "playing";
      removeAudioUnlockListeners();
      return;
    }

    audioState = "attempting";
    bgMusic.preload = "auto";
    bgMusic.loop = true;
    bgMusic.muted = false;
    bgMusic.volume = 0.85;

    try {
      const p = bgMusic.play();
      if (p && typeof p.then === "function") {
        p.then(() => {
          audioState = "playing";
          removeAudioUnlockListeners();
        }).catch(() => {
          if (audioState !== "playing") {
            audioState = "blocked";
          }
        });
      } else {
        audioState = "playing";
        removeAudioUnlockListeners();
      }
    } catch (_err) {
      audioState = "blocked";
    }
  }

  function attemptAutoplay() {
    triggerPlayback(false);
  }

  function handleInteractionUnlock() {
    triggerPlayback(true);
  }

  for (let i = 0; i < unlockEvents.length; i++) {
    window.addEventListener(unlockEvents[i], handleInteractionUnlock, { capture: true, passive: true });
  }

  // -------------------------------------------------------------
  // Artwork Engines Initialization
  // -------------------------------------------------------------
  const lilyEngine = window.createLilyEngine ? window.createLilyEngine(canvas, dedicationEl) : null;
  const butterflyEngine = window.createButterflyEngine ? window.createButterflyEngine(canvas, dedicationEl) : null;

  // Determine initial artwork preference (URL param > stage attr > localStorage > default 'lily')
  function getPreferredArtwork() {
    const urlParams = new URLSearchParams(window.location.search);
    const paramArt = urlParams.get("art");
    if (paramArt === "butterfly" || paramArt === "lily") return paramArt;

    const stageEl = document.querySelector(".stage");
    const defaultAttr = stageEl ? stageEl.getAttribute("data-default-art") : null;
    if (defaultAttr === "butterfly" || defaultAttr === "lily") return defaultAttr;

    try {
      const saved = localStorage.getItem("preferred_art");
      if (saved === "butterfly" || saved === "lily") return saved;
    } catch (_e) {}

    return "lily"; // Default to Lilyum
  }

  let currentArtName = getPreferredArtwork();
  let currentEngine = currentArtName === "butterfly" ? (butterflyEngine || lilyEngine) : (lilyEngine || butterflyEngine);

  function switchArtwork(artName) {
    if (artName !== "lily" && artName !== "butterfly") return;
    currentArtName = artName;
    try {
      localStorage.setItem("preferred_art", artName);
    } catch (_e) {}

    // Update URL query state cleanly without reloading
    const url = new URL(window.location.href);
    url.searchParams.set("art", artName);
    window.history.replaceState({}, "", url.toString());

    // Update active button state
    artBtns.forEach((btn) => {
      const isCurrent = btn.getAttribute("data-art") === artName;
      btn.classList.toggle("active", isCurrent);
      btn.setAttribute("aria-pressed", isCurrent ? "true" : "false");
    });

    // Update body / stage attributes for context-specific CSS styling
    document.body.setAttribute("data-active-art", artName);

    // Clean context state before switching
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1.0;
    ctx.fillStyle = artName === "butterfly" ? "rgb(8, 0, 4)" : "rgb(4, 2, 10)";
    ctx.fillRect(0, 0, viewW, viewH);

    // Switch active engine and reset
    currentEngine = artName === "butterfly" ? butterflyEngine : lilyEngine;
    if (currentEngine) {
      currentEngine.resize(viewW, viewH);
      currentEngine.reset();
    }
  }

  artBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const art = btn.getAttribute("data-art");
      if (art && art !== currentArtName) {
        switchArtwork(art);
      }
    });
  });

  // -------------------------------------------------------------
  // Display Canvas Sizing & High-DPI Transform
  // -------------------------------------------------------------
  let viewW = window.innerWidth;
  let viewH = window.innerHeight;
  let dpr = 1;

  function resize() {
    viewW = window.innerWidth;
    viewH = window.innerHeight;
    const isCompact = viewW <= 768 || coarsePointerQuery.matches;
    const rawDpr = window.devicePixelRatio || 1;
    dpr = isCompact ? Math.min(rawDpr, 1.5) : Math.min(rawDpr, 2);

    canvas.width = Math.floor(viewW * dpr);
    canvas.height = Math.floor(viewH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    if (lilyEngine) lilyEngine.resize(viewW, viewH);
    if (butterflyEngine) butterflyEngine.resize(viewW, viewH);
  }

  // -------------------------------------------------------------
  // Animation Loop
  // -------------------------------------------------------------
  let rafId = 0;
  let lastTimestamp = 0;

  function step(timestamp) {
    if (!lastTimestamp) lastTimestamp = timestamp;
    const rawDt = (timestamp - lastTimestamp) / 1000;
    lastTimestamp = timestamp;
    const dt = Math.min(0.08, Math.max(0.001, rawDt));

    if (currentEngine) {
      currentEngine.render(dt);
    }

    rafId = requestAnimationFrame(step);
  }

  function startLoop() {
    if (!rafId && !document.hidden) {
      lastTimestamp = 0;
      rafId = requestAnimationFrame(step);
    }
  }

  function stopLoop() {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  }

  // -------------------------------------------------------------
  // User Interaction & Controls
  // -------------------------------------------------------------
  function resetActiveArtwork() {
    if (currentEngine) {
      currentEngine.reset();
    }
    startLoop();
  }

  function togglePauseActiveArtwork() {
    if (currentEngine) {
      currentEngine.togglePause();
    }
  }

  window.addEventListener("resize", resize, { passive: true });

  window.addEventListener("keydown", (ev) => {
    if (ev.key === "r" || ev.key === "R") {
      resetActiveArtwork();
    } else if (ev.key === " " || ev.code === "Space") {
      ev.preventDefault();
      togglePauseActiveArtwork();
    }
  });

  if (replayBtn) {
    replayBtn.addEventListener("click", () => {
      resetActiveArtwork();
    });
  }

  // Mouse & Touch Parallax for 3D Lily
  function handlePointerMove(e) {
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    if (currentEngine && currentEngine.setMouseTarget) {
      currentEngine.setMouseTarget(clientX / viewW, clientY / viewH);
    }
    revealNavBriefly();
  }

  window.addEventListener("mousemove", handlePointerMove, { passive: true });
  window.addEventListener("touchmove", handlePointerMove, { passive: true });

  // Idle dimming for artwork switcher
  let navIdleTimer = null;
  function revealNavBriefly() {
    if (!artNav) return;
    artNav.classList.remove("idle-dim");
    clearTimeout(navIdleTimer);
    navIdleTimer = setTimeout(() => {
      artNav.classList.add("idle-dim");
    }, 3500);
  }

  if (artNav) {
    artNav.addEventListener("mouseenter", () => {
      clearTimeout(navIdleTimer);
      artNav.classList.remove("idle-dim");
    });
    artNav.addEventListener("mouseleave", () => {
      revealNavBriefly();
    });
  }

  // -------------------------------------------------------------
  // Visibility & Audio Synchronization
  // -------------------------------------------------------------
  if (bgMusic) {
    bgMusic.addEventListener("canplay", () => {
      if (audioState === "idle") {
        attemptAutoplay();
      }
    }, { once: true });
  }

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      stopLoop();
    } else {
      startLoop();
      if (bgMusic && bgMusic.paused) {
        if (audioState === "playing") {
          bgMusic.play().catch(() => {});
        } else if (audioState === "idle") {
          attemptAutoplay();
        }
      }
    }
  });

  if (typeof reducedMotionQuery.addEventListener === "function") {
    reducedMotionQuery.addEventListener("change", () => {
      stopLoop();
      startLoop();
    });
  }

  // Initial Boot
  resize();
  switchArtwork(currentArtName);
  attemptAutoplay();
  startLoop();
  revealNavBriefly();

  window.addEventListener("load", () => {
    if (audioState === "idle") attemptAutoplay();
  });
  window.addEventListener("pageshow", () => {
    if (audioState === "idle") attemptAutoplay();
  });

  // Expose global debug / test interface
  window.__artApp = {
    switchArtwork,
    getCurrentEngine: () => currentEngine,
    lilyEngine,
    butterflyEngine,
    reset: resetActiveArtwork,
    togglePause: togglePauseActiveArtwork
  };
})();
