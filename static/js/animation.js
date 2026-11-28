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
  const muteBtn = document.getElementById("muteBtn");
  const bgAudio = document.getElementById("bgMusic");
  const dedicationEl = document.querySelector(".dedication");
  const dedicationLine1 = document.querySelector(".dedication-line1");
  const dedicationLine2 = document.querySelector(".dedication-line2");

  // Single persistent audio controller:
  // 1) Try immediate unmuted autoplay on load
  // 2) On NotAllowedError, immediately start muted autoplay from 0:00 + attempt instant unmute
  // 3) If browser policy holds muted on cold load, any cursor move / touch / scroll / key unmutes immediately
  let audioUnlocked = false;
  let audioInitInFlight = false;
  let userExplicitlyMuted = false;
  let volumeRampRaf = 0;

  const unlockEvents = [
    "mousemove",
    "pointermove",
    "touchstart",
    "touchend",
    "scroll",
    "keydown",
    "pointerdown",
    "click"
  ];

  function updateMuteUI() {
    if (!muteBtn || !bgAudio) return;
    const isMuted = userExplicitlyMuted || bgAudio.muted;
    muteBtn.classList.toggle("is-muted", isMuted);
    muteBtn.setAttribute("aria-pressed", String(isMuted));
  }

  function removeAudioUnlockListeners() {
    for (let i = 0; i < unlockEvents.length; i++) {
      window.removeEventListener(unlockEvents[i], handleAutoUnmute, true);
    }
  }

  function rampVolumeToOne(durationMs = 420) {
    if (!bgAudio) return;
    if (volumeRampRaf) cancelAnimationFrame(volumeRampRaf);
    const startVal = Math.max(0.05, bgAudio.volume || 0.05);
    const startTime = performance.now();

    function tick(now) {
      if (!bgAudio || userExplicitlyMuted || bgAudio.muted) return;
      const p = Math.min(1, (now - startTime) / durationMs);
      bgAudio.volume = startVal + (1.0 - startVal) * p;
      if (p < 1) {
        volumeRampRaf = requestAnimationFrame(tick);
      } else {
        bgAudio.volume = 1.0;
        volumeRampRaf = 0;
      }
    }
    volumeRampRaf = requestAnimationFrame(tick);
  }

  async function tryInstantUnmute() {
    if (!bgAudio || userExplicitlyMuted) return false;
    bgAudio.muted = false;
    bgAudio.volume = 0.05;

    try {
      if (bgAudio.paused) {
        await bgAudio.play();
      }
      // Verify browser didn't silently re-pause upon unmuting without a user gesture
      await new Promise((resolve) => setTimeout(resolve, 60));
      if (!bgAudio.paused && !bgAudio.muted) {
        audioUnlocked = true;
        rampVolumeToOne();
        removeAudioUnlockListeners();
        updateMuteUI();
        return true;
      }
    } catch (_err) {
      // Browser blocked unmute prior to user gesture
    }

    // Keep timeline moving silently in muted state until first subtle interaction
    bgAudio.muted = true;
    bgAudio.volume = 0;
    if (bgAudio.paused) {
      bgAudio.play().catch(() => {});
    }
    updateMuteUI();
    return false;
  }

  async function initAutoplay() {
    if (!bgAudio || audioInitInFlight || userExplicitlyMuted) return;
    if (!bgAudio.paused && !bgAudio.muted) {
      audioUnlocked = true;
      removeAudioUnlockListeners();
      updateMuteUI();
      return;
    }

    audioInitInFlight = true;
    bgAudio.loop = true;
    bgAudio.playsInline = true;

    // Step 1: Attempt direct unmuted autoplay immediately on page load
    bgAudio.muted = false;
    bgAudio.volume = 1.0;
    try {
      await bgAudio.play();
      audioUnlocked = true;
      audioInitInFlight = false;
      removeAudioUnlockListeners();
      updateMuteUI();
      return;
    } catch (_err) {
      // Step 2: Fallback to muted autoplay so timeline runs from 0:00 immediately
    }

    bgAudio.muted = true;
    bgAudio.volume = 0;
    try {
      await bgAudio.play();
      updateMuteUI();
      // Step 3: Attempt instant unmute & volume ramp
      await tryInstantUnmute();
    } catch (_err2) {
      updateMuteUI();
    } finally {
      audioInitInFlight = false;
    }
  }

  function handleAutoUnmute(ev) {
    if (userExplicitlyMuted) return;
    if (ev && ev.type === "keydown" && (ev.key === "m" || ev.key === "M")) return;
    if (muteBtn && ev && ev.target && muteBtn.contains(ev.target)) return;
    if (!bgAudio) return;

    if (!bgAudio.paused && !bgAudio.muted) {
      audioUnlocked = true;
      removeAudioUnlockListeners();
      updateMuteUI();
      return;
    }

    bgAudio.muted = false;
    bgAudio.volume = 0.08;
    const playPromise = bgAudio.paused ? bgAudio.play() : Promise.resolve();
    Promise.resolve(playPromise)
      .then(() => {
        if (!bgAudio.paused && !bgAudio.muted) {
          audioUnlocked = true;
          rampVolumeToOne();
          removeAudioUnlockListeners();
          updateMuteUI();
        }
      })
      .catch(() => {
        bgAudio.muted = true;
        updateMuteUI();
      });
  }

  function toggleMute() {
    if (!bgAudio) return;
    const currentlyMuted = userExplicitlyMuted || bgAudio.muted;
    if (currentlyMuted) {
      userExplicitlyMuted = false;
      bgAudio.muted = false;
      bgAudio.volume = 1.0;
      bgAudio.play().then(() => {
        audioUnlocked = true;
        removeAudioUnlockListeners();
        updateMuteUI();
      }).catch(() => {
        updateMuteUI();
      });
    } else {
      userExplicitlyMuted = true;
      if (volumeRampRaf) cancelAnimationFrame(volumeRampRaf);
      bgAudio.muted = true;
      updateMuteUI();
    }
  }

  for (let i = 0; i < unlockEvents.length; i++) {
    window.addEventListener(unlockEvents[i], handleAutoUnmute, { capture: true, passive: true });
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
  let tunnelTime = 0;
  let lastTimestamp = 0;

  function applyDedicationGlow(intensity) {
    if (!dedicationLine1 || !dedicationLine2) return;
    const b1 = (8 * intensity).toFixed(1);
    const b2 = (22 * intensity).toFixed(1);
    const b3 = (44 * intensity).toFixed(1);
    const a1 = Math.min(1, 0.72 * intensity).toFixed(2);
    const a2 = Math.min(1, 0.85 * intensity).toFixed(2);
    const a3 = Math.min(0.85, 0.52 * intensity).toFixed(2);

    dedicationLine1.style.textShadow =
      `0 2px 14px rgba(8, 0, 4, 0.88), ` +
      `0 0 ${b1}px rgba(255, 200, 232, ${a1}), ` +
      `0 0 ${b2}px rgba(255, 42, 133, ${a2}), ` +
      `0 0 ${b3}px rgba(255, 20, 120, ${a3})`;

    dedicationLine2.style.textShadow =
      `0 2px 12px rgba(8, 0, 4, 0.88), ` +
      `0 0 ${(6 * intensity).toFixed(1)}px rgba(255, 165, 214, ${a1}), ` +
      `0 0 ${(18 * intensity).toFixed(1)}px rgba(255, 42, 133, ${a2}), ` +
      `0 0 ${(36 * intensity).toFixed(1)}px rgba(255, 20, 120, ${a3})`;
  }

  function updateDedication(dt) {
    if (!dedicationEl || !dedicationLine1 || !dedicationLine2) return;

    if (mode === "BUILD") {
      const rawProgress = Math.min(1, (buildIdx + traceCount / POINTS_PER_RING) / TARGET_SCALES.length);
      const bloom = smoothstep(0.04, 0.96, rawProgress);
      const easedScale = 1 - Math.pow(1 - bloom, 2.5);
      const scale = 0.15 + 0.85 * easedScale;
      const opacity = smoothstep(0.05, 0.82, rawProgress);
      const ls1 = 0.015 + 0.065 * easedScale;
      const ls2 = 0.02 + 0.07 * easedScale;
      const glow = 0.25 + 0.75 * easedScale;

      dedicationEl.style.opacity = opacity.toFixed(4);
      dedicationEl.style.transform = `translate(-50%, -50%) scale(${scale.toFixed(4)})`;
      dedicationLine1.style.letterSpacing = `${ls1.toFixed(4)}em`;
      dedicationLine2.style.letterSpacing = `${ls2.toFixed(4)}em`;
      applyDedicationGlow(glow);
    } else {
      tunnelTime += dt;
      const pulse = Math.sin(tunnelTime * 2.2);
      const floatY = -6 * Math.sin(tunnelTime * 1.35);
      const scale = 1.0 + 0.045 * pulse;
      const lsDelta = 0.01 * (0.5 + 0.5 * pulse);
      const glow = 0.82 + 0.34 * (0.5 + 0.5 * pulse);

      dedicationEl.style.opacity = "1";
      dedicationEl.style.transform = `translate(-50%, calc(-50% + ${floatY.toFixed(2)}px)) scale(${scale.toFixed(4)})`;
      dedicationLine1.style.letterSpacing = `${(0.08 + lsDelta).toFixed(4)}em`;
      dedicationLine2.style.letterSpacing = `${(0.09 + lsDelta).toFixed(4)}em`;
      applyDedicationGlow(glow);
    }
  }

  function resetAnimation() {
    mode = "BUILD";
    activeRings = [];
    buildIdx = 0;
    traceCount = 0;
    elapsedSeconds = 0;
    tunnelTime = 0;
    updateDedication(0);
  }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    viewW = window.innerWidth;
    viewH = window.innerHeight;
    canvas.width = Math.floor(viewW * dpr);
    canvas.height = Math.floor(viewH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    centerX = viewW * 0.5;
    centerY = viewH * 0.5;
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
    updateDedication(dt);

    requestAnimationFrame(step);
  }

  window.addEventListener("resize", resize);
  window.addEventListener("keydown", (ev) => {
    if (ev.key === "r" || ev.key === "R") {
      resetAnimation();
    } else if (ev.key === "m" || ev.key === "M") {
      toggleMute();
    }
  });
  replayBtn.addEventListener("click", resetAnimation);
  if (muteBtn) {
    muteBtn.addEventListener("click", toggleMute);
  }

  document.addEventListener("DOMContentLoaded", () => {
    resize();
    resetAnimation();
    updateMuteUI();
    initAutoplay();
    requestAnimationFrame(step);
  });

  window.addEventListener("load", () => {
    if (!audioUnlocked && !userExplicitlyMuted) {
      initAutoplay();
    }
  });

  window.addEventListener("pageshow", () => {
    if (!audioUnlocked && !userExplicitlyMuted) {
      initAutoplay();
    }
  });
})();
