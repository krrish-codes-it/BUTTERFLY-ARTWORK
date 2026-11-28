(() => {
  "use strict";

  const POINTS_PER_RING = 45;
  const TARGET_SCALES = [0.45, 1.4, 3.4, 8.2, 19.5];
  const TRACE_RATE_PER_FRAME = 1.2;
  const GROWTH_RATE_PER_FRAME = 1.018;
  const TEXT_GROWTH_RATE_PER_FRAME = 1.012;
  const MAX_RING_SCALE = 150.0;
  const RESET_RING_SCALE = 0.05;
  const BG_COLOR = "rgb(8, 0, 4)";

  const canvas = document.getElementById("tunnelCanvas");
  const ctx = canvas.getContext("2d", { alpha: false, desynchronized: true });
  const replayBtn = document.getElementById("replayBtn");
  const bgMusic = document.getElementById("bgMusic");
  const dedicationEl = document.querySelector(".dedication");

  const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  const coarsePointerQuery = window.matchMedia("(pointer: coarse)");

  // Single persistent audio state machine ("idle" | "attempting" | "playing" | "blocked")
  let audioState = "idle";
  const unlockEvents = ["pointerdown", "touchend", "click", "keydown"];

  function removeAudioUnlockListeners() {
    for (let i = 0; i < unlockEvents.length; i++) {
      window.removeEventListener(unlockEvents[i], handleInteractionUnlock, true);
    }
  }

  function attemptAutoplay() {
    if (!bgMusic || audioState === "playing" || audioState === "attempting") return;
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
          audioState = "blocked";
        });
      } else {
        audioState = "playing";
        removeAudioUnlockListeners();
      }
    } catch (_err) {
      audioState = "blocked";
    }
  }

  function handleInteractionUnlock() {
    if (!bgMusic || audioState === "playing") return;
    if (audioState === "attempting") return;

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
          audioState = "blocked";
        });
      } else {
        audioState = "playing";
        removeAudioUnlockListeners();
      }
    } catch (_err) {
      audioState = "blocked";
    }
  }

  for (let i = 0; i < unlockEvents.length; i++) {
    window.addEventListener(unlockEvents[i], handleInteractionUnlock, { capture: true, passive: true });
  }

  let viewW = 0;
  let viewH = 0;
  let minDim = 0;
  let dpr = 1;
  let isCompactDevice = false;
  let centerX = 0;
  let centerY = 0;
  let unitScale = 1;
  let activeParticleCount = 85;
  let activeBokehCount = 20;

  // Parametric base heart & butterfly-morph curves (45 points, clockwise from top-center dip)
  const baseHeart = new Array(POINTS_PER_RING);
  const baseButterfly = new Array(POINTS_PER_RING);

  for (let i = 0; i < POINTS_PER_RING; i++) {
    const t = (i / POINTS_PER_RING) * Math.PI * 2;
    const sinT = Math.sin(t);
    const cosT = Math.cos(t);

    baseHeart[i] = {
      x: 16 * sinT * sinT * sinT,
      y: -(13 * cosT - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t))
    };

    const rB = 15.0 + 1.0 * cosT - 1.8 * Math.cos(2 * t) - 4.6 * Math.cos(4 * t);
    baseButterfly[i] = {
      x: rB * sinT * 1.12,
      y: -rB * cosT * 0.96
    };
  }

  const butterflyMeta = Array.from({ length: POINTS_PER_RING }, (_, i) => ({
    phase: (i * 1.37) % (Math.PI * 2),
    speed: 6.2 + (i % 5) * 0.65,
    variant: i % 3
  }));

  function createButterflySprite(palette, spriteSize) {
    const half = spriteSize / 2;
    const scale = spriteSize / 256;
    const off = document.createElement("canvas");
    off.width = spriteSize;
    off.height = spriteSize;
    const g = off.getContext("2d");

    g.scale(scale, scale);

    const aura = g.createRadialGradient(128, 128, 4, 128, 128, 112);
    aura.addColorStop(0, palette.auraInner);
    aura.addColorStop(0.45, palette.auraMid);
    aura.addColorStop(1, "rgba(255, 16, 100, 0)");
    g.fillStyle = aura;
    g.fillRect(0, 0, 256, 256);

    g.save();
    g.translate(128, 128);
    g.shadowColor = palette.shadow;
    g.shadowBlur = 22;

    const wingGrad = g.createRadialGradient(0, -6, 6, 0, 0, 98);
    wingGrad.addColorStop(0, palette.core);
    wingGrad.addColorStop(0.28, palette.inner);
    wingGrad.addColorStop(0.68, palette.mid);
    wingGrad.addColorStop(1, palette.edge);

    function drawWingPair(side) {
      g.save();
      g.scale(side, 1);

      g.beginPath();
      g.moveTo(2, -6);
      g.bezierCurveTo(22, -68, 80, -96, 94, -50);
      g.bezierCurveTo(102, -22, 72, 5, 10, 6);
      g.closePath();
      g.fillStyle = wingGrad;
      g.fill();

      g.beginPath();
      g.moveTo(4, 4);
      g.bezierCurveTo(66, 10, 84, 46, 54, 78);
      g.bezierCurveTo(32, 94, 10, 58, 2, 18);
      g.closePath();
      g.fillStyle = wingGrad;
      g.fill();

      g.beginPath();
      g.moveTo(6, -4);
      g.bezierCurveTo(24, -44, 58, -56, 66, -32);
      g.bezierCurveTo(68, -14, 42, 0, 8, 2);
      g.closePath();
      g.fillStyle = "rgba(255, 236, 248, 0.48)";
      g.fill();

      g.strokeStyle = "rgba(255, 235, 248, 0.36)";
      g.lineWidth = 1.6;
      g.beginPath();
      g.moveTo(8, -4);
      g.quadraticCurveTo(44, -42, 78, -46);
      g.moveTo(8, -1);
      g.quadraticCurveTo(48, -20, 74, -18);
      g.moveTo(6, 10);
      g.quadraticCurveTo(34, 34, 48, 60);
      g.stroke();

      g.restore();
    }

    drawWingPair(1);
    drawWingPair(-1);

    const star = g.createRadialGradient(0, 0, 1, 0, 0, 26);
    star.addColorStop(0, "rgba(255, 255, 255, 0.95)");
    star.addColorStop(0.35, palette.auraInner);
    star.addColorStop(1, "rgba(255, 255, 255, 0)");
    g.fillStyle = star;
    g.beginPath();
    g.arc(0, 0, 26, 0, Math.PI * 2);
    g.fill();

    g.shadowBlur = 12;
    g.shadowColor = "#ffd6ec";
    g.fillStyle = "#fff5fb";
    g.beginPath();
    g.ellipse(0, 2, 4.2, 24, 0, 0, Math.PI * 2);
    g.fill();

    g.strokeStyle = "rgba(255, 200, 232, 0.78)";
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(-1, -20);
    g.quadraticCurveTo(-8, -36, -15, -40);
    g.moveTo(1, -20);
    g.quadraticCurveTo(8, -36, 15, -40);
    g.stroke();

    g.restore();
    return off;
  }

  // Pre-rendered bokeh & sparkle sprites eliminate per-frame gradient allocations and arc tessellations
  function createGlowOrbSprite(rgbString, size) {
    const off = document.createElement("canvas");
    off.width = size;
    off.height = size;
    const g = off.getContext("2d");
    const half = size * 0.5;
    const grad = g.createRadialGradient(half, half, 0, half, half, half);
    grad.addColorStop(0, `rgba(${rgbString}, 1)`);
    grad.addColorStop(0.55, `rgba(${rgbString}, 0.35)`);
    grad.addColorStop(1, `rgba(${rgbString}, 0)`);
    g.fillStyle = grad;
    g.fillRect(0, 0, size, size);
    return off;
  }

  const initialCompact = window.innerWidth <= 768 || coarsePointerQuery.matches;
  const spriteResolution = initialCompact ? 160 : 256;

  const butterflySprites = [
    createButterflySprite({
      auraInner: "rgba(255, 110, 190, 0.45)",
      auraMid: "rgba(255, 32, 128, 0.22)",
      shadow: "#ff1f82",
      core: "#fff0f8",
      inner: "#ff8ac7",
      mid: "#ff2a85",
      edge: "#d90b66"
    }, spriteResolution),
    createButterflySprite({
      auraInner: "rgba(205, 130, 255, 0.45)",
      auraMid: "rgba(162, 56, 255, 0.22)",
      shadow: "#b44cff",
      core: "#f7ecff",
      inner: "#dca3ff",
      mid: "#b14eff",
      edge: "#7a14cf"
    }, spriteResolution),
    createButterflySprite({
      auraInner: "rgba(255, 148, 182, 0.45)",
      auraMid: "rgba(255, 78, 132, 0.22)",
      shadow: "#ff4f8b",
      core: "#fff2f5",
      inner: "#ffafc8",
      mid: "#ff4f88",
      edge: "#d92363"
    }, spriteResolution)
  ];

  const bokehSprites = [
    createGlowOrbSprite("255, 178, 145", 96),
    createGlowOrbSprite("255, 105, 180", 96),
    createGlowOrbSprite("199, 125, 255", 96)
  ];

  const sparkleSprites = [
    createGlowOrbSprite("255, 217, 179", 16),
    createGlowOrbSprite("255, 109, 184", 16),
    createGlowOrbSprite("255, 194, 230", 16)
  ];

  const bokehOrbs = Array.from({ length: 20 }, (_, i) => ({
    x: Math.random(),
    y: Math.random(),
    vx: (Math.random() - 0.5) * 0.008,
    vy: (Math.random() - 0.5) * 0.008 - 0.002,
    radius: 18 + Math.random() * 52,
    phase: Math.random() * Math.PI * 2,
    speed: 0.6 + Math.random() * 1.1,
    spriteIdx: i % 3
  }));

  const particles = Array.from({ length: 85 }, (_, i) => ({
    x: Math.random(),
    y: Math.random(),
    vx: (Math.random() - 0.5) * 0.014,
    vy: (Math.random() - 0.5) * 0.014 - 0.005,
    size: 3.5 + Math.random() * 5.5,
    phase: Math.random() * Math.PI * 2,
    twinkleSpeed: 1.6 + Math.random() * 2.6,
    spriteIdx: i % 3
  }));

  // State machine variables
  let mode = "BUILD";
  let activeRings = [];
  let buildIdx = 0;
  let traceCount = 0;
  let elapsedSeconds = 0;
  let textTunnelScale = 12.0;
  let lastTimestamp = 0;
  let rafId = 0;
  let lastDedOpacity = -1;
  let lastDedScale = -1;

  function applyDedicationTransform(opacity, scale) {
    if (!dedicationEl) return;
    const opRounded = Math.round(opacity * 1000) / 1000;
    const scRounded = Math.round(scale * 1000) / 1000;
    if (opRounded === lastDedOpacity && scRounded === lastDedScale) return;

    if (opRounded !== lastDedOpacity) {
      dedicationEl.style.opacity = opRounded;
      lastDedOpacity = opRounded;
    }
    if (scRounded !== lastDedScale) {
      dedicationEl.style.transform = `translate3d(-50%, -50%, 0) scale(${scRounded})`;
      lastDedScale = scRounded;
    }
  }

  function updateDedication(frameFactor) {
    if (!dedicationEl) return;

    if (mode === "BUILD") {
      const rawProgress = Math.min(1, (buildIdx + traceCount / POINTS_PER_RING) / TARGET_SCALES.length);
      if (rawProgress < 0.24) {
        applyDedicationTransform(0, 0.02);
        return;
      }
      const emerge = smoothstep(0.24, 1.0, rawProgress);
      const scale = 0.02 + 0.70 * Math.pow(emerge, 1.25);
      const opacity = smoothstep(0.26, 0.88, rawProgress);
      applyDedicationTransform(opacity, scale);
    } else {
      textTunnelScale *= Math.pow(TEXT_GROWTH_RATE_PER_FRAME, frameFactor);
      if (textTunnelScale > 115.0) {
        textTunnelScale = 1.8;
      }

      let scale;
      let opacity;
      if (textTunnelScale < 12.0) {
        const u = smoothstep(1.8, 12.0, textTunnelScale);
        scale = 0.05 + 0.67 * u;
        opacity = smoothstep(2.0, 7.5, textTunnelScale);
      } else if (textTunnelScale < 38.0) {
        const u = (textTunnelScale - 12.0) / 26.0;
        scale = 0.72 + 0.46 * u;
        opacity = 1.0;
      } else {
        const u = (textTunnelScale - 38.0) / 77.0;
        scale = 1.18 + 1.32 * Math.pow(u, 1.15);
        opacity = 1.0 - smoothstep(42.0, 108.0, textTunnelScale);
      }

      applyDedicationTransform(Math.max(0, Math.min(1, opacity)), scale);
    }
  }

  function resetAnimation() {
    mode = "BUILD";
    activeRings = [];
    buildIdx = 0;
    traceCount = 0;
    elapsedSeconds = 0;
    textTunnelScale = 12.0;
    lastDedOpacity = -1;
    lastDedScale = -1;
    updateDedication(0);
  }

  function resize() {
    viewW = window.innerWidth;
    viewH = window.innerHeight;
    minDim = Math.min(viewW, viewH);
    isCompactDevice = viewW <= 768 || coarsePointerQuery.matches;

    const rawDpr = window.devicePixelRatio || 1;
    dpr = isCompactDevice ? Math.min(rawDpr, 1.5) : Math.min(rawDpr, 2);

    canvas.width = Math.floor(viewW * dpr);
    canvas.height = Math.floor(viewH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    centerX = viewW * 0.5;
    centerY = viewH * 0.5;
    unitScale = minDim * 0.00138;
    activeParticleCount = isCompactDevice ? 50 : 85;
    activeBokehCount = isCompactDevice ? 12 : 20;
  }

  function smoothstep(edge0, edge1, x) {
    const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
    return t * t * (3 - 2 * t);
  }

  function drawRing(ringScale, countToDraw, ticks) {
    const morph = smoothstep(7.0, 22.0, ringScale);
    const fadeIn = smoothstep(0.05, 0.25, ringScale);
    const fadeOut = 1.0 - smoothstep(105.0, MAX_RING_SCALE, ringScale);
    const alpha = Math.max(0, Math.min(1, fadeIn * fadeOut));
    if (alpha <= 0.01) return;

    const pixelScale = ringScale * unitScale;
    const baseButterflySize = Math.max(
      7,
      Math.min(180, Math.pow(ringScale, 0.70) * minDim * 0.0104)
    );

    const limit = Math.min(POINTS_PER_RING, Math.floor(countToDraw));

    // Shimmering sparkle trail using fast sprite blits (every 2nd point on mobile, every point on desktop)
    if (ringScale > 1.2 && limit > 2) {
      ctx.globalAlpha = alpha * 0.42;
      const trailStep = isCompactDevice ? 2 : 1;
      const trailSize = Math.min(7.5, 2.5 + ringScale * 0.14);
      const halfTrail = trailSize * 0.5;

      for (let i = 0; i < limit; i += trailStep) {
        const hPt = baseHeart[i];
        const bPt = baseButterfly[i];
        const nextIdx = (i + 1) % POINTS_PER_RING;
        const hNext = baseHeart[nextIdx];
        const bNext = baseButterfly[nextIdx];

        const x1 = centerX + (hPt.x + (bPt.x - hPt.x) * morph) * pixelScale;
        const y1 = centerY + (hPt.y + (bPt.y - hPt.y) * morph) * pixelScale;
        const x2 = centerX + (hNext.x + (bNext.x - hNext.x) * morph) * pixelScale;
        const y2 = centerY + (hNext.y + (bNext.y - hNext.y) * morph) * pixelScale;

        const sx = (x1 + x2) * 0.5 + Math.sin(ticks * 2.1 + i) * 2.5;
        const sy = (y1 + y2) * 0.5 + Math.cos(ticks * 1.9 + i) * 2.5;
        if (sx >= -10 && sx <= viewW + 10 && sy >= -10 && sy <= viewH + 10) {
          ctx.drawImage(
            sparkleSprites[i & 1],
            sx - halfTrail,
            sy - halfTrail,
            trailSize,
            trailSize
          );
        }
      }
    }

    ctx.globalAlpha = alpha * 0.94;
    const halfH = baseButterflySize * 0.5;

    for (let i = 0; i < limit; i++) {
      const hPt = baseHeart[i];
      const bPt = baseButterfly[i];

      const px = centerX + (hPt.x + (bPt.x - hPt.x) * morph) * pixelScale;
      const py = centerY + (hPt.y + (bPt.y - hPt.y) * morph) * pixelScale;

      if (
        px < -baseButterflySize ||
        px > viewW + baseButterflySize ||
        py < -baseButterflySize ||
        py > viewH + baseButterflySize
      ) {
        continue;
      }

      const meta = butterflyMeta[i];
      const flap = Math.abs(Math.cos(ticks * meta.speed + meta.phase));
      const drawW = baseButterflySize * (0.09 + 0.91 * flap);

      ctx.drawImage(
        butterflySprites[meta.variant],
        px - drawW * 0.5,
        py - halfH,
        drawW,
        baseButterflySize
      );
    }
  }

  function updateAndDrawAtmosphere(dt, ticks) {
    for (let i = 0; i < activeBokehCount; i++) {
      const b = bokehOrbs[i];
      b.x = (b.x + b.vx * dt + 1) % 1;
      b.y = (b.y + b.vy * dt + 1) % 1;
      const pulse = 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(ticks * b.speed + b.phase));
      const bx = b.x * viewW;
      const by = b.y * viewH;
      const diameter = b.radius * 2;

      ctx.globalAlpha = 0.085 * pulse;
      ctx.drawImage(bokehSprites[b.spriteIdx], bx - b.radius, by - b.radius, diameter, diameter);
    }

    for (let i = 0; i < activeParticleCount; i++) {
      const p = particles[i];
      p.x = (p.x + p.vx * dt + 1) % 1;
      p.y = (p.y + p.vy * dt + 1) % 1;

      const twinkle = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(ticks * p.twinkleSpeed + p.phase));
      const px = p.x * viewW;
      const py = p.y * viewH;
      const half = p.size * 0.5;

      ctx.globalAlpha = 0.65 * twinkle;
      ctx.drawImage(sparkleSprites[p.spriteIdx], px - half, py - half, p.size, p.size);
    }
  }

  function renderReducedMotionFrame() {
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
    ctx.fillStyle = BG_COLOR;
    ctx.fillRect(0, 0, viewW, viewH);

    ctx.globalCompositeOperation = "lighter";
    updateAndDrawAtmosphere(0, 0);
    for (let i = 0; i < TARGET_SCALES.length; i++) {
      drawRing(TARGET_SCALES[i], POINTS_PER_RING, 0);
    }
    applyDedicationTransform(1, 1);
  }

  function step(timestamp) {
    if (document.hidden) {
      rafId = 0;
      return;
    }

    if (reducedMotionQuery.matches) {
      renderReducedMotionFrame();
      rafId = 0;
      return;
    }

    if (!lastTimestamp) lastTimestamp = timestamp;
    const rawDt = (timestamp - lastTimestamp) / 1000;
    lastTimestamp = timestamp;

    const dt = Math.min(rawDt, 0.05);
    const frameFactor = dt * 60;
    elapsedSeconds += dt;

    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
    ctx.fillStyle = BG_COLOR;
    ctx.fillRect(0, 0, viewW, viewH);

    ctx.globalCompositeOperation = "lighter";

    updateAndDrawAtmosphere(dt, elapsedSeconds);

    if (mode === "BUILD") {
      for (let i = 0; i < activeRings.length; i++) {
        drawRing(activeRings[i], POINTS_PER_RING, elapsedSeconds);
      }

      if (buildIdx < TARGET_SCALES.length) {
        const currentScale = TARGET_SCALES[buildIdx];
        traceCount += TRACE_RATE_PER_FRAME * frameFactor;
        drawRing(currentScale, Math.floor(traceCount), elapsedSeconds);

        if (traceCount >= POINTS_PER_RING) {
          activeRings.push(currentScale);
          buildIdx += 1;
          traceCount = 0;
        }
      } else {
        mode = "TUNNEL";
        textTunnelScale = 12.0;
      }
    } else if (mode === "TUNNEL") {
      const scaleStep = Math.pow(GROWTH_RATE_PER_FRAME, frameFactor);
      for (let i = 0; i < activeRings.length; i++) {
        activeRings[i] *= scaleStep;
        if (activeRings[i] > MAX_RING_SCALE) {
          activeRings[i] = RESET_RING_SCALE;
        }
        drawRing(activeRings[i], POINTS_PER_RING, elapsedSeconds);
      }
    }

    updateDedication(frameFactor);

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

  window.addEventListener("resize", resize, { passive: true });
  window.addEventListener("keydown", (ev) => {
    if (ev.key === "r" || ev.key === "R") {
      resetAnimation();
      startLoop();
    }
  });
  replayBtn.addEventListener("click", () => {
    resetAnimation();
    startLoop();
  });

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

  resize();
  resetAnimation();
  attemptAutoplay();
  startLoop();

  window.addEventListener("load", () => {
    if (audioState === "idle") {
      attemptAutoplay();
    }
  });

  window.addEventListener("pageshow", () => {
    if (audioState === "idle") {
      attemptAutoplay();
    }
  });
})();
