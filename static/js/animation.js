(() => {
  "use strict";

  const POINTS_PER_RING = 45;
  const TARGET_SCALES = [0.45, 1.4, 3.4, 8.2, 19.5];
  const TRACE_RATE_PER_FRAME = 1.2;
  const GROWTH_RATE_PER_FRAME = 1.018;
  const TEXT_GROWTH_RATE_PER_FRAME = 1.012;
  const MAX_RING_SCALE = 150.0;
  const RESET_RING_SCALE = 0.05;
  const PARTICLE_COUNT = 95;
  const BOKEH_COUNT = 22;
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
  // 1) Immediately attempt unmuted autoplay on DOMContentLoaded / load / canplay
  // 2) Fallback to muted start from 0:00 if browser blocks unmuted cold autoplay,
  //    then synchronously unmute on any interaction without race conditions
  let audioUnlocked = false;
  let audioInitInFlight = false;
  let userExplicitlyMuted = false;
  let volumeRampRaf = 0;

  const unlockEvents = [
    "pointerdown",
    "mousedown",
    "touchstart",
    "touchend",
    "click",
    "keydown",
    "wheel"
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

  function rampVolumeToOne(durationMs = 400) {
    if (!bgAudio) return;
    if (volumeRampRaf) cancelAnimationFrame(volumeRampRaf);
    const startVal = Math.max(0.08, bgAudio.volume || 0.08);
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

  async function initAutoplay() {
    if (!bgAudio || audioInitInFlight || audioUnlocked || userExplicitlyMuted) return;
    if (!bgAudio.paused && !bgAudio.muted) {
      audioUnlocked = true;
      removeAudioUnlockListeners();
      updateMuteUI();
      return;
    }

    audioInitInFlight = true;
    bgAudio.loop = true;
    bgAudio.playsInline = true;

    // Step 1: Attempt direct unmuted autoplay immediately
    bgAudio.muted = false;
    bgAudio.volume = 1.0;
    try {
      await bgAudio.play();
      if (!userExplicitlyMuted && !bgAudio.paused && !bgAudio.muted) {
        audioUnlocked = true;
        removeAudioUnlockListeners();
        updateMuteUI();
        audioInitInFlight = false;
        return;
      }
    } catch (_err) {
      // Browser blocked unmuted autoplay prior to engagement/gesture
    }

    // Abort fallback if a real user gesture already unlocked audio while awaiting play()
    if (audioUnlocked || userExplicitlyMuted) {
      audioInitInFlight = false;
      updateMuteUI();
      return;
    }

    // Step 2: Start muted playback so song timeline stays synced from 0:00
    bgAudio.muted = true;
    bgAudio.volume = 0;
    try {
      await bgAudio.play();
    } catch (_err2) {
      // Muted play also deferred until first ready/gesture
    } finally {
      audioInitInFlight = false;
      updateMuteUI();
    }
  }

  function handleAutoUnmute(ev) {
    if (userExplicitlyMuted || !bgAudio) return;
    if (ev && ev.type === "keydown" && (ev.key === "m" || ev.key === "M")) return;
    if (muteBtn && ev && ev.target && muteBtn.contains(ev.target)) return;

    if (!bgAudio.paused && !bgAudio.muted) {
      audioUnlocked = true;
      removeAudioUnlockListeners();
      updateMuteUI();
      return;
    }

    bgAudio.muted = false;
    bgAudio.volume = 0.1;
    const playPromise = bgAudio.play();
    if (playPromise && typeof playPromise.then === "function") {
      playPromise
        .then(() => {
          if (!userExplicitlyMuted && !bgAudio.paused && !bgAudio.muted) {
            audioUnlocked = true;
            rampVolumeToOne();
            removeAudioUnlockListeners();
            updateMuteUI();
          }
        })
        .catch(() => {
          if (!audioUnlocked) {
            bgAudio.muted = true;
            updateMuteUI();
          }
        });
    } else {
      audioUnlocked = true;
      rampVolumeToOne();
      removeAudioUnlockListeners();
      updateMuteUI();
    }
  }

  function toggleMute() {
    if (!bgAudio) return;
    const currentlyMuted = userExplicitlyMuted || bgAudio.muted;
    if (currentlyMuted) {
      userExplicitlyMuted = false;
      bgAudio.muted = false;
      bgAudio.volume = 1.0;
      bgAudio.play()
        .then(() => {
          audioUnlocked = true;
          removeAudioUnlockListeners();
          updateMuteUI();
        })
        .catch(() => {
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

  // Per-butterfly phase, speed & hue variant for organic independent wing flapping
  const butterflyMeta = Array.from({ length: POINTS_PER_RING }, (_, i) => ({
    phase: (i * 1.37) % (Math.PI * 2),
    speed: 6.2 + (i % 5) * 0.65,
    variant: i % 3
  }));

  // Pre-render multi-hue detailed glowing butterfly sprites (Hot Pink, Lavender-Violet, Rose-Coral)
  function createButterflySprite(palette) {
    const size = 256;
    const half = size / 2;
    const off = document.createElement("canvas");
    off.width = size;
    off.height = size;
    const g = off.getContext("2d");

    // Soft outer glowing aura
    const aura = g.createRadialGradient(half, half, 4, half, half, half * 0.88);
    aura.addColorStop(0, palette.auraInner);
    aura.addColorStop(0.45, palette.auraMid);
    aura.addColorStop(1, "rgba(255, 16, 100, 0)");
    g.fillStyle = aura;
    g.fillRect(0, 0, size, size);

    g.save();
    g.translate(half, half);
    g.shadowColor = palette.shadow;
    g.shadowBlur = 24;

    const wingGrad = g.createRadialGradient(0, -6, 6, 0, 0, 98);
    wingGrad.addColorStop(0, palette.core);
    wingGrad.addColorStop(0.28, palette.inner);
    wingGrad.addColorStop(0.68, palette.mid);
    wingGrad.addColorStop(1, palette.edge);

    function drawWingPair(side) {
      g.save();
      g.scale(side, 1);

      // Upper forewing
      g.beginPath();
      g.moveTo(2, -6);
      g.bezierCurveTo(22, -68, 80, -96, 94, -50);
      g.bezierCurveTo(102, -22, 72, 5, 10, 6);
      g.closePath();
      g.fillStyle = wingGrad;
      g.fill();

      // Lower hindwing
      g.beginPath();
      g.moveTo(4, 4);
      g.bezierCurveTo(66, 10, 84, 46, 54, 78);
      g.bezierCurveTo(32, 94, 10, 58, 2, 18);
      g.closePath();
      g.fillStyle = wingGrad;
      g.fill();

      // Inner luminous highlight & delicate wing veins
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

    // Bright star-flare thorax core
    const star = g.createRadialGradient(0, 0, 1, 0, 0, 26);
    star.addColorStop(0, "rgba(255, 255, 255, 0.95)");
    star.addColorStop(0.35, palette.auraInner);
    star.addColorStop(1, "rgba(255, 255, 255, 0)");
    g.fillStyle = star;
    g.beginPath();
    g.arc(0, 0, 26, 0, Math.PI * 2);
    g.fill();

    // Glowing butterfly body & antennae
    g.shadowBlur = 14;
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

  const butterflySprites = [
    createButterflySprite({
      auraInner: "rgba(255, 110, 190, 0.45)",
      auraMid: "rgba(255, 32, 128, 0.22)",
      shadow: "#ff1f82",
      core: "#fff0f8",
      inner: "#ff8ac7",
      mid: "#ff2a85",
      edge: "#d90b66"
    }),
    createButterflySprite({
      auraInner: "rgba(205, 130, 255, 0.45)",
      auraMid: "rgba(162, 56, 255, 0.22)",
      shadow: "#b44cff",
      core: "#f7ecff",
      inner: "#dca3ff",
      mid: "#b14eff",
      edge: "#7a14cf"
    }),
    createButterflySprite({
      auraInner: "rgba(255, 148, 182, 0.45)",
      auraMid: "rgba(255, 78, 132, 0.22)",
      shadow: "#ff4f8b",
      core: "#fff2f5",
      inner: "#ffafc8",
      mid: "#ff4f88",
      edge: "#d92363"
    })
  ];

  // Soft dreamy bokeh orbs for depth atmosphere
  const bokehOrbs = Array.from({ length: BOKEH_COUNT }, (_, i) => ({
    x: Math.random(),
    y: Math.random(),
    vx: (Math.random() - 0.5) * 0.008,
    vy: (Math.random() - 0.5) * 0.008 - 0.002,
    radius: 18 + Math.random() * 54,
    phase: Math.random() * Math.PI * 2,
    speed: 0.6 + Math.random() * 1.1,
    color: i % 3 === 0 ? "255, 178, 145" : (i % 3 === 1 ? "255, 105, 180" : "199, 125, 255")
  }));

  // Ambient twinkling stardust particles
  const particles = Array.from({ length: PARTICLE_COUNT }, (_, i) => ({
    x: Math.random(),
    y: Math.random(),
    vx: (Math.random() - 0.5) * 0.014,
    vy: (Math.random() - 0.5) * 0.014 - 0.005,
    radius: 0.7 + Math.random() * 1.8,
    phase: Math.random() * Math.PI * 2,
    twinkleSpeed: 1.6 + Math.random() * 2.6,
    color: i % 4 === 0 ? "#ffd9b3" : (i % 2 === 0 ? "#ff6db8" : "#ffc2e6")
  }));

  // State machine variables (exact match to butterfly_tunnel_pembe_morph.py)
  let mode = "BUILD";
  let activeRings = [];
  let buildIdx = 0;
  let traceCount = 0;
  let elapsedSeconds = 0;
  let textTunnelScale = 12.0;
  let lastTimestamp = 0;

  function applyDedicationGlow(intensity) {
    if (!dedicationLine1 || !dedicationLine2) return;
    const b1 = (8 * intensity).toFixed(1);
    const b2 = (22 * intensity).toFixed(1);
    const b3 = (44 * intensity).toFixed(1);
    const a1 = Math.min(1, 0.78 * intensity).toFixed(2);
    const a2 = Math.min(1, 0.88 * intensity).toFixed(2);
    const a3 = Math.min(0.85, 0.55 * intensity).toFixed(2);

    dedicationLine1.style.textShadow =
      `0 2px 14px rgba(8, 0, 4, 0.9), ` +
      `0 0 ${b1}px rgba(255, 205, 236, ${a1}), ` +
      `0 0 ${b2}px rgba(255, 42, 133, ${a2}), ` +
      `0 0 ${b3}px rgba(199, 125, 255, ${a3})`;

    dedicationLine2.style.textShadow =
      `0 2px 12px rgba(8, 0, 4, 0.9), ` +
      `0 0 ${(6 * intensity).toFixed(1)}px rgba(255, 175, 220, ${a1}), ` +
      `0 0 ${(18 * intensity).toFixed(1)}px rgba(255, 42, 133, ${a2}), ` +
      `0 0 ${(36 * intensity).toFixed(1)}px rgba(199, 125, 255, ${a3})`;
  }

  function updateDedication(frameFactor) {
    if (!dedicationEl || !dedicationLine1 || !dedicationLine2) return;

    if (mode === "BUILD") {
      // Do NOT appear right at Frame 0; emerge from center as the hearts open outward
      const rawProgress = Math.min(1, (buildIdx + traceCount / POINTS_PER_RING) / TARGET_SCALES.length);
      const emerge = smoothstep(0.24, 1.0, rawProgress);
      const scale = 0.02 + 0.70 * Math.pow(emerge, 1.25);
      const opacity = smoothstep(0.26, 0.88, rawProgress);
      const ls1 = 0.015 + 0.065 * emerge;
      const ls2 = 0.02 + 0.07 * emerge;
      const glow = 0.25 + 0.75 * emerge;

      dedicationEl.style.opacity = opacity.toFixed(4);
      dedicationEl.style.transform = `translate(-50%, -50%) scale(${scale.toFixed(4)})`;
      dedicationLine1.style.letterSpacing = `${ls1.toFixed(4)}em`;
      dedicationLine2.style.letterSpacing = `${ls2.toFixed(4)}em`;
      applyDedicationGlow(glow);
    } else {
      // Continuously zoom small -> big -> pass toward screen in lockstep with tunnel waves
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

      const lsDelta = 0.015 * smoothstep(8.0, 70.0, textTunnelScale);
      const glow = 0.85 + 0.35 * smoothstep(10.0, 48.0, textTunnelScale);

      dedicationEl.style.opacity = Math.max(0, Math.min(1, opacity)).toFixed(4);
      dedicationEl.style.transform = `translate(-50%, -50%) scale(${scale.toFixed(4)})`;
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
    textTunnelScale = 12.0;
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
      Math.min(180, Math.pow(ringScale, 0.70) * Math.min(viewW, viewH) * 0.0104)
    );

    const limit = Math.min(POINTS_PER_RING, Math.floor(countToDraw));

    // Subtle golden-rose stardust trail connecting points on visible rings
    if (ringScale > 1.2 && limit > 2) {
      ctx.globalAlpha = alpha * 0.36;
      for (let i = 0; i < limit; i++) {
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
          ctx.fillStyle = i % 2 === 0 ? "#ffd4b8" : "#ffa8d8";
          ctx.beginPath();
          ctx.arc(sx, sy, Math.min(2.4, 0.7 + ringScale * 0.04), 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    ctx.globalAlpha = alpha * 0.94;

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
      const drawH = baseButterflySize;

      ctx.drawImage(
        butterflySprites[meta.variant],
        px - drawW * 0.5,
        py - drawH * 0.5,
        drawW,
        drawH
      );
    }
  }

  function updateAndDrawAtmosphere(dt, ticks) {
    // Soft bokeh circles
    for (let i = 0; i < bokehOrbs.length; i++) {
      const b = bokehOrbs[i];
      b.x = (b.x + b.vx * dt + 1) % 1;
      b.y = (b.y + b.vy * dt + 1) % 1;
      const pulse = 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(ticks * b.speed + b.phase));
      const bx = b.x * viewW;
      const by = b.y * viewH;
      const grad = ctx.createRadialGradient(bx, by, 0, bx, by, b.radius);
      grad.addColorStop(0, `rgba(${b.color}, ${(0.085 * pulse).toFixed(3)})`);
      grad.addColorStop(0.65, `rgba(${b.color}, ${(0.035 * pulse).toFixed(3)})`);
      grad.addColorStop(1, `rgba(${b.color}, 0)`);
      ctx.globalAlpha = 1;
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(bx, by, b.radius, 0, Math.PI * 2);
      ctx.fill();
    }

    // Twinkling stardust particles
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      p.x = (p.x + p.vx * dt + 1) % 1;
      p.y = (p.y + p.vy * dt + 1) % 1;

      const twinkle = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(ticks * p.twinkleSpeed + p.phase));
      const px = p.x * viewW;
      const py = p.y * viewH;

      ctx.globalAlpha = 0.52 * twinkle;
      ctx.fillStyle = p.color;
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

  if (bgAudio) {
    bgAudio.addEventListener("canplay", () => {
      if (!audioUnlocked && !userExplicitlyMuted) {
        initAutoplay();
      }
    }, { once: true });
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
