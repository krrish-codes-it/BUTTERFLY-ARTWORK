(() => {
  "use strict";

  const POINTS_PER_RING = 45;
  const TARGET_SCALES = [0.45, 1.4, 3.4, 8.2, 19.5];
  const TRACE_RATE_PER_FRAME = 1.2;
  const GROWTH_RATE_PER_FRAME = 1.018;
  const MAX_RING_SCALE = 150.0;
  const RESET_RING_SCALE = 0.05;
  const PARTICLE_COUNT = 85;
  const BG_COLOR = "rgb(8, 0, 4)";

  const canvas = document.getElementById("tunnelCanvas");
  const ctx = canvas.getContext("2d", { alpha: false });
  const replayBtn = document.getElementById("replayBtn");
  const bgAudio = document.getElementById("bgMusic");

  // Single persistent audio controller (standards-compliant autoplay + interaction fallback)
  let audioStarted = false;
  let audioAttemptInFlight = false;
  const unlockEvents = ["pointerdown", "touchstart", "touchend", "click", "keydown"];

  function removeAudioUnlockListeners() {
    for (let i = 0; i < unlockEvents.length; i++) {
      window.removeEventListener(unlockEvents[i], handleUserUnlock, true);
    }
  }

  function tryStartBackgroundAudio() {
    if (!bgAudio || audioStarted || audioAttemptInFlight) return;
    if (!bgAudio.paused && !bgAudio.ended && bgAudio.currentTime > 0) {
      audioStarted = true;
      removeAudioUnlockListeners();
      return;
    }

    bgAudio.loop = true;
    bgAudio.muted = false;
    bgAudio.volume = 1.0;

    try {
      audioAttemptInFlight = true;
      const playPromise = bgAudio.play();
      if (playPromise && typeof playPromise.then === "function") {
        playPromise
          .then(() => {
            audioStarted = true;
            audioAttemptInFlight = false;
            removeAudioUnlockListeners();
          })
          .catch(() => {
            audioAttemptInFlight = false;
          });
      } else {
        audioStarted = true;
        audioAttemptInFlight = false;
        removeAudioUnlockListeners();
      }
    } catch (_err) {
      audioAttemptInFlight = false;
    }
  }

  function handleUserUnlock() {
    tryStartBackgroundAudio();
  }

  for (let i = 0; i < unlockEvents.length; i++) {
    window.addEventListener(unlockEvents[i], handleUserUnlock, { capture: true, passive: true });
  }

  let viewW = 0;
  let viewH = 0;
  let dpr = 1;
  let centerX = 0;
  let centerY = 0;
  let unitScale = 1;

  // Parametric base heart & butterfly-morph curves (45 points, clockwise from top-center dip)
  const baseHeart = [];
  const baseButterfly = [];

  for (let i = 0; i < POINTS_PER_RING; i++) {
    const t = (i / POINTS_PER_RING) * Math.PI * 2;
    const sinT = Math.sin(t);
    const cosT = Math.cos(t);

    const hx = 16 * Math.pow(sinT, 3);
    const hy = -(13 * cosT - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
    baseHeart.push({ x: hx, y: hy });

    // Smooth butterfly silhouette aligned to t = 0 top-center dip & clockwise tracing
    const rB = 15.0 + 1.0 * cosT - 1.8 * Math.cos(2 * t) - 4.6 * Math.cos(4 * t);
    const bx = rB * sinT * 1.12;
    const by = -rB * cosT * 0.96;
    baseButterfly.push({ x: bx, y: by });
  }

  // Per-butterfly phase & speed for organic independent wing flapping
  const flapMeta = Array.from({ length: POINTS_PER_RING }, (_, i) => ({
    phase: (i * 1.37) % (Math.PI * 2),
    speed: 6.2 + (i % 5) * 0.65
  }));

  // Pre-render glowing neon-pink butterfly sprite onto an offscreen canvas for 60+ FPS
  function createButterflySprite() {
    const size = 256;
    const half = size / 2;
    const off = document.createElement("canvas");
    off.width = size;
    off.height = size;
    const g = off.getContext("2d");

    // Soft outer pink aura
    const aura = g.createRadialGradient(half, half, 4, half, half, half * 0.86);
    aura.addColorStop(0, "rgba(255, 110, 190, 0.42)");
    aura.addColorStop(0.45, "rgba(255, 32, 128, 0.20)");
    aura.addColorStop(1, "rgba(255, 16, 100, 0)");
    g.fillStyle = aura;
    g.fillRect(0, 0, size, size);

    g.save();
    g.translate(half, half);
    g.shadowColor = "#ff1f82";
    g.shadowBlur = 22;

    const wingGrad = g.createRadialGradient(0, -6, 6, 0, 0, 96);
    wingGrad.addColorStop(0, "#ffe8f6");
    wingGrad.addColorStop(0.28, "#ff8ac7");
    wingGrad.addColorStop(0.68, "#ff2a85");
    wingGrad.addColorStop(1, "#d90b66");

    function drawWingPair(side) {
      g.save();
      g.scale(side, 1);

      // Upper forewing
      g.beginPath();
      g.moveTo(2, -6);
      g.bezierCurveTo(22, -66, 78, -94, 92, -50);
      g.bezierCurveTo(100, -24, 72, 4, 10, 6);
      g.closePath();
      g.fillStyle = wingGrad;
      g.fill();

      // Lower hindwing
      g.beginPath();
      g.moveTo(4, 4);
      g.bezierCurveTo(64, 10, 82, 46, 54, 76);
      g.bezierCurveTo(32, 92, 10, 58, 2, 18);
      g.closePath();
      g.fillStyle = wingGrad;
      g.fill();

      // Inner bright wing highlight
      g.beginPath();
      g.moveTo(6, -4);
      g.bezierCurveTo(24, -44, 58, -56, 66, -32);
      g.bezierCurveTo(68, -14, 42, 0, 8, 2);
      g.closePath();
      g.fillStyle = "rgba(255, 224, 244, 0.45)";
      g.fill();

      g.restore();
    }

    drawWingPair(1);
    drawWingPair(-1);

    // Glowing butterfly body & subtle antennae
    g.shadowBlur = 14;
    g.shadowColor = "#ffb3d9";
    g.fillStyle = "#ffeef8";
    g.beginPath();
    g.ellipse(0, 2, 4.2, 24, 0, 0, Math.PI * 2);
    g.fill();

    g.strokeStyle = "rgba(255, 179, 217, 0.7)";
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

  const butterflySprite = createButterflySprite();

  // Ambient twinkling stardust particles
  const particles = Array.from({ length: PARTICLE_COUNT }, () => ({
    x: Math.random(),
    y: Math.random(),
    vx: (Math.random() - 0.5) * 0.012,
    vy: (Math.random() - 0.5) * 0.012 - 0.004,
    radius: 0.7 + Math.random() * 1.7,
    phase: Math.random() * Math.PI * 2,
    twinkleSpeed: 1.5 + Math.random() * 2.5,
    hueMix: Math.random()
  }));

  // State machine variables (exact match to butterfly_tunnel_pembe_morph.py)
  let mode = "BUILD";
  let activeRings = [];
  let buildIdx = 0;
  let traceCount = 0;
  let elapsedSeconds = 0;
  let lastTimestamp = 0;

  function resetAnimation() {
    mode = "BUILD";
    activeRings = [];
    buildIdx = 0;
    traceCount = 0;
    elapsedSeconds = 0;
  }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    viewW = window.innerWidth;
    viewH = window.innerHeight;
    canvas.width = Math.floor(viewW * dpr);
    canvas.height = Math.floor(viewH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    centerX = viewW * 0.5;
    centerY = viewH * 0.49;
    unitScale = Math.min(viewW, viewH) * 0.00138;
  }

  function smoothstep(edge0, edge1, x) {
    const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
    return t * t * (3 - 2 * t);
  }

  function drawRing(ringScale, countToDraw, ticks) {
    const morph = smoothstep(7.0, 22.0, ringScale);

    // Depth alpha fade-in at tiny scales and fade-out near 150.0
    const fadeIn = smoothstep(0.05, 0.25, ringScale);
    const fadeOut = 1.0 - smoothstep(105.0, MAX_RING_SCALE, ringScale);
    const alpha = Math.max(0, Math.min(1, fadeIn * fadeOut));
    if (alpha <= 0.01) return;

    const pixelScale = ringScale * unitScale;
    const baseButterflySize = Math.max(
      7,
      Math.min(175, Math.pow(ringScale, 0.70) * Math.min(viewW, viewH) * 0.0102)
    );

    ctx.globalAlpha = alpha * 0.92;

    const limit = Math.min(POINTS_PER_RING, Math.floor(countToDraw));
    for (let i = 0; i < limit; i++) {
      const hPt = baseHeart[i];
      const bPt = baseButterfly[i];

      const px = centerX + (hPt.x + (bPt.x - hPt.x) * morph) * pixelScale;
      const py = centerY + (hPt.y + (bPt.y - hPt.y) * morph) * pixelScale;

      // Skip offscreen butterflies for extra speed
      if (
        px < -baseButterflySize ||
        px > viewW + baseButterflySize ||
        py < -baseButterflySize ||
        py > viewH + baseButterflySize
      ) {
        continue;
      }

      const meta = flapMeta[i];
      const flap = Math.abs(Math.cos(ticks * meta.speed + meta.phase));
      const drawW = baseButterflySize * (0.09 + 0.91 * flap);
      const drawH = baseButterflySize;

      ctx.drawImage(
        butterflySprite,
        px - drawW * 0.5,
        py - drawH * 0.5,
        drawW,
        drawH
      );
    }
  }

  function updateAndDrawParticles(dt, ticks) {
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      p.x = (p.x + p.vx * dt + 1) % 1;
      p.y = (p.y + p.vy * dt + 1) % 1;

      const twinkle = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(ticks * p.twinkleSpeed + p.phase));
      const px = p.x * viewW;
      const py = p.y * viewH;

      ctx.globalAlpha = 0.45 * twinkle;
      ctx.fillStyle = p.hueMix > 0.45 ? "#ff5ca8" : "#ffb3d9";
      ctx.beginPath();
      ctx.arc(px, py, p.radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function step(timestamp) {
    if (!lastTimestamp) lastTimestamp = timestamp;
    const rawDt = (timestamp - lastTimestamp) / 1000;
    lastTimestamp = timestamp;

    // Clamp dt so tab switching never causes giant scale jumps
    const dt = Math.min(rawDt, 0.05);
    const frameFactor = dt * 60;
    elapsedSeconds += dt;

    // Crisp deep void clear (#080004)
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
    ctx.fillStyle = BG_COLOR;
    ctx.fillRect(0, 0, viewW, viewH);

    // Switch to additive blending (equivalent to pygame.BLEND_RGBA_ADD)
    ctx.globalCompositeOperation = "lighter";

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

    updateAndDrawParticles(dt, elapsedSeconds);

    requestAnimationFrame(step);
  }

  window.addEventListener("resize", resize);
  window.addEventListener("keydown", (ev) => {
    if (ev.key === "r" || ev.key === "R") {
      resetAnimation();
    }
  });
  replayBtn.addEventListener("click", resetAnimation);

  document.addEventListener("DOMContentLoaded", () => {
    resize();
    resetAnimation();
    tryStartBackgroundAudio();
    requestAnimationFrame(step);
  });

  window.addEventListener("pageshow", () => {
    if (!audioStarted) {
      tryStartBackgroundAudio();
    }
  });
})();
