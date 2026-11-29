/**
 * Pointillism Lily Generative Engine (Faithful JS port of lilyum.py)
 * ------------------------------------------------------------------
 * High-performance, zero-allocation per-frame pointillism renderer
 * featuring 3D blooming kinematics, sacred geometry halos, stem sway,
 * leaf unfolding, floating pollen, and bilinear additive bloom glow.
 */
(() => {
  "use strict";

  const W = 720;
  const H = 1280;
  const S = 1.0;
  const FPS = 60;
  const T_STEM = 4.0;
  const T_B0 = 5.0;
  const T_B1 = 15.0;
  const BG_COLOR = "rgb(4, 2, 10)";
  const BG_U32 = 0xff0a0204; // Little-Endian 0xAARRGGBB -> A:0xFF, B:0x0A, G:0x02, R:0x04

  const gx = W / 2;
  const gy = H * 0.82;
  const HS = 380 * S;

  function smooth(x) {
    const cx = x < 0 ? 0 : x > 1 ? 1 : x;
    return cx * cx * (3 - 2 * cx);
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function createRng(seed = 11) {
    let s = seed >>> 0;
    function next() {
      s = (s + 0x6d2b79f5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }
    function uniform(min, max) {
      return min + (max - min) * next();
    }
    function normal(mean = 0, std = 1) {
      const u1 = Math.max(1e-12, next());
      const u2 = next();
      return mean + std * Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
    }
    return { random: next, uniform, normal };
  }

  function midrib(L, a0, curl, K = 40) {
    const us = new Float32Array(K + 1);
    const r = new Float32Array(K + 1);
    const h = new Float32Array(K + 1);
    const ds = L / K;
    for (let i = 0; i <= K; i++) us[i] = i / K;
    let cr = 0, ch = 0;
    for (let i = 1; i <= K; i++) {
      const al = a0 + curl * Math.pow(us[i], 1.6);
      cr += Math.sin(al) * ds;
      ch += Math.cos(al) * ds;
      r[i] = cr;
      h[i] = ch;
    }
    return { us, r, h, K };
  }

  function interpRib(u, rib) {
    const idx = Math.max(0, Math.min(rib.K, u * rib.K));
    const i0 = Math.floor(idx);
    const i1 = Math.min(rib.K, i0 + 1);
    const f = idx - i0;
    return {
      r: rib.r[i0] + (rib.r[i1] - rib.r[i0]) * f,
      h: rib.h[i0] + (rib.h[i1] - rib.h[i0]) * f
    };
  }

  const rng = createRng(11);

  // 1. Petals (6 petals, alternating outer/inner)
  const NP = 2300;
  const petals = [];
  const stops = [0, 0.35, 0.7, 1];
  const rStops = [205, 255, 255, 255];
  const gStops = [40, 95, 150, 195];
  const bStops = [125, 165, 205, 228];

  function interpStops(val, xs, ys) {
    if (val <= xs[0]) return ys[0];
    if (val >= xs[xs.length - 1]) return ys[ys.length - 1];
    for (let i = 0; i < xs.length - 1; i++) {
      if (val >= xs[i] && val <= xs[i + 1]) {
        const f = (val - xs[i]) / (xs[i + 1] - xs[i]);
        return ys[i] + (ys[i + 1] - ys[i]) * f;
      }
    }
    return ys[0];
  }

  for (let k = 0; k < 6; k++) {
    const outer = k % 2 === 0;
    const pu = new Float32Array(NP);
    const pv = new Float32Array(NP);
    const prof = new Float32Array(NP);
    const baseR = new Float32Array(NP);
    const baseG = new Float32Array(NP);
    const baseB = new Float32Array(NP);
    const keep = new Uint8Array(NP);

    for (let i = 0; i < NP; i++) {
      const u = Math.pow(rng.random(), 0.85);
      const v = rng.uniform(-1, 1);
      pu[i] = u;
      pv[i] = v;
      prof[i] = Math.pow(Math.sin(Math.PI * Math.pow(u, 0.7)), 0.9);
      keep[i] = Math.abs(v) <= 1 ? 1 : 0;

      let r = interpStops(u, stops, rStops);
      let g = interpStops(u, stops, gStops);
      let b = interpStops(u, stops, bStops);

      const mid = Math.abs(v) < 0.07 && u < 0.55;
      if (mid) {
        r = 235; g = 225; b = 150;
      } else {
        const spot = rng.random() < 0.10 && u < 0.6 && Math.abs(v) < 0.75;
        if (spot) {
          r = 140; g = 15; b = 80;
        }
      }
      if (Math.abs(v) > 0.88) {
        r *= 1.08; g *= 1.08; b *= 1.08;
      }
      const noise = 0.82 + 0.35 * rng.random();
      baseR[i] = r * noise;
      baseG[i] = g * noise;
      baseB[i] = b * noise;
    }

    petals.push({
      phi: ((k * 60 + 8) * Math.PI) / 180,
      L: (outer ? 300 : 280) * S,
      Wm: (outer ? 64 : 72) * S,
      ac: outer ? 0.10 : 0.05,
      ao: outer ? 1.05 : 0.82,
      curl: outer ? 0.95 : 0.75,
      pu, pv, prof, baseR, baseG, baseB, keep
    });
  }

  // 2. Stem (3200 points)
  const NS = 3200;
  const st_s = new Float32Array(NS);
  const st_dx = new Float32Array(NS);
  const st_colR = new Float32Array(NS);
  const st_colG = new Float32Array(NS);
  const st_colB = new Float32Array(NS);
  for (let i = 0; i < NS; i++) {
    const s = rng.random();
    st_s[i] = s;
    st_dx[i] = rng.normal(0, 1) * (3.2 * S) * (1 - 0.5 * s);
    const factor = 0.8 + 0.4 * rng.random();
    st_colR[i] = lerp(40, 120, s) * factor;
    st_colG[i] = lerp(150, 215, s) * factor;
    st_colB[i] = lerp(95, 120, s) * factor;
  }

  // 3. Leaves (4 leaves at heights 0.10, 0.24, 0.40, 0.56)
  const leaves = [];
  const leafConfigs = [
    { s0: 0.10, L: 190, side: 1 },
    { s0: 0.24, L: 175, side: -1 },
    { s0: 0.40, L: 150, side: 1 },
    { s0: 0.56, L: 120, side: -1 }
  ];
  for (const cfg of leafConfigs) {
    const n = 900;
    const u = new Float32Array(n);
    const v = new Float32Array(n);
    const prof = new Float32Array(n);
    const colR = new Float32Array(n);
    const colG = new Float32Array(n);
    const colB = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const ui = Math.pow(rng.random(), 0.9);
      const vi = rng.uniform(-1, 1);
      u[i] = ui;
      v[i] = vi;
      prof[i] = Math.pow(Math.sin(Math.PI * Math.pow(ui, 0.8)), 0.8);
      const factor = 0.8 + 0.4 * rng.random();
      if (Math.abs(vi) < 0.08) {
        colR[i] = 190 * factor;
        colG[i] = 240 * factor;
        colB[i] = 170 * factor;
      } else {
        colR[i] = lerp(40, 140, ui) * factor;
        colG[i] = lerp(160, 235, ui) * factor;
        colB[i] = lerp(100, 140, ui) * factor;
      }
    }
    leaves.push({
      s0: cfg.s0,
      L: cfg.L * S,
      side: cfg.side,
      u, v, prof, colR, colG, colB, n
    });
  }

  // 4. Soil mound (5000 points)
  const NG = 5000;
  const so_dx = new Float32Array(NG);
  const so_y = new Float32Array(NG);
  const so_colR = new Float32Array(NG);
  const so_colG = new Float32Array(NG);
  const so_colB = new Float32Array(NG);
  for (let i = 0; i < NG; i++) {
    const dx = rng.uniform(-340, 340) * S;
    so_dx[i] = dx;
    const mound = (1 - Math.pow(dx / (340 * S), 2)) * 55 * S;
    so_y[i] = gy - mound * Math.pow(rng.random(), 0.5) + rng.normal(0, 1.5);
    so_colR[i] = lerp(70, 140, rng.random()) * 0.8;
    so_colG[i] = lerp(55, 100, rng.random()) * 0.8;
    so_colB[i] = lerp(80, 120, rng.random()) * 0.8;
  }

  // 5. Ambient twinkling dust (450 points)
  const ND = 450;
  const d_x = new Float32Array(ND);
  const d_y = new Float32Array(ND);
  const d_sp = new Float32Array(ND);
  const d_ph = new Float32Array(ND);
  const d_f = new Float32Array(ND);
  for (let i = 0; i < ND; i++) {
    d_x[i] = rng.random() * W;
    d_y[i] = rng.random() * H;
    d_sp[i] = rng.uniform(6, 22) * S;
    d_ph[i] = rng.random() * 6.28;
    d_f[i] = rng.uniform(1, 4);
  }

  // 6. Sacred geometry halo rings
  const ang_ring = new Float32Array(1100);
  for (let i = 0; i < 1100; i++) ang_ring[i] = rng.random() * 6.28;
  const ang_c = [];
  for (let k = 0; k < 6; k++) {
    const arr = new Float32Array(260);
    for (let i = 0; i < 260; i++) arr[i] = rng.random() * 6.28;
    ang_c.push(arr);
  }

  // 7. Cascading fairy pollen (140 points)
  const NF = 140;
  const f_off = new Float32Array(NF);
  const f_ph = new Float32Array(NF);
  const f_dr = new Float32Array(NF);
  const f_sp = new Float32Array(NF);
  for (let i = 0; i < NF; i++) {
    f_off[i] = rng.random();
    f_ph[i] = rng.random() * 6.28;
    f_dr[i] = rng.uniform(-80, 80) * S;
    f_sp[i] = rng.uniform(0.05, 0.12);
  }

  // 8. Stamens
  const stam = [];
  for (let k = 0; k < 6; k++) {
    const an = [];
    for (let i = 0; i < 35; i++) {
      an.push({ x: rng.normal(0, 1), y: rng.normal(0, 1) });
    }
    stam.push({
      phi: ((k * 60 + 38) * Math.PI) / 180,
      an
    });
  }

  function stem_x(s, t) {
    const sway = 10 * S * Math.sin(0.9 * t);
    return gx + 30 * S * Math.sin(2.2 * s) + sway * s * s;
  }

  function stem_y(s) {
    return gy - s * HS;
  }

  // Pre-allocated static buffers for ZERO garbage collection per frame
  const MAX_POINTS = 34000;
  const ptX = new Float32Array(MAX_POINTS);
  const ptY = new Float32Array(MAX_POINTS);
  const ptZ = new Float32Array(MAX_POINTS);
  const ptR = new Uint8Array(MAX_POINTS);
  const ptG = new Uint8Array(MAX_POINTS);
  const ptB = new Uint8Array(MAX_POINTS);
  const ptOrder = new Int32Array(MAX_POINTS);
  for (let i = 0; i < MAX_POINTS; i++) ptOrder[i] = i;
  let ptCount = 0;

  function addPoint(x, y, z, r, g, b) {
    if (ptCount >= MAX_POINTS) return;
    ptX[ptCount] = x;
    ptY[ptCount] = y;
    ptZ[ptCount] = z;
    ptR[ptCount] = r > 255 ? 255 : r < 0 ? 0 : r;
    ptG[ptCount] = g > 255 ? 255 : g < 0 ? 0 : g;
    ptB[ptCount] = b > 255 ? 255 : b < 0 ? 0 : b;
    ptCount++;
  }

  // Export engine factory
  window.createLilyEngine = function createLilyEngine(mainCanvas, dedicationEl) {
    const mainCtx = mainCanvas.getContext("2d", { alpha: false, desynchronized: true });

    // Internal 720x1280 offscreen render buffer
    const offCanvas = document.createElement("canvas");
    offCanvas.width = W;
    offCanvas.height = H;
    const offCtx = offCanvas.getContext("2d", { alpha: false, willReadFrequently: true });
    const imgData = offCtx.createImageData(W, H);
    const buf32 = new Uint32Array(imgData.data.buffer);

    // 10x downscale offscreen canvas for Pygame-style bilinear glow
    const glowW = Math.floor(W / 10);
    const glowH = Math.floor(H / 10);
    const glowCanvas = document.createElement("canvas");
    glowCanvas.width = glowW;
    glowCanvas.height = glowH;
    const glowCtx = glowCanvas.getContext("2d");

    let t = 0.0;
    let isPaused = false;
    let viewW = window.innerWidth;
    let viewH = window.innerHeight;
    let mouseParallaxX = 0;
    let mouseParallaxY = 0;
    let targetMouseX = 0;
    let targetMouseY = 0;

    function reset() {
      t = 0.0;
      isPaused = false;
      if (dedicationEl) {
        dedicationEl.style.opacity = "0";
        dedicationEl.style.transform = "translate3d(-50%, -50%, 0) scale(0.02)";
      }
    }

    function togglePause() {
      isPaused = !isPaused;
    }

    function resize(w, h) {
      viewW = w;
      viewH = h;
    }

    function setMouseTarget(normX, normY) {
      targetMouseX = (normX - 0.5) * 0.45;
      targetMouseY = (normY - 0.5) * 0.35;
    }

    function render(dt) {
      if (!isPaused) {
        t += dt;
      }

      // Smooth mouse parallax lerp
      mouseParallaxX += (targetMouseX - mouseParallaxX) * 0.05;
      mouseParallaxY += (targetMouseY - mouseParallaxY) * 0.05;

      const g = smooth(t / T_STEM);
      const e = smooth((t - T_B0) / (T_B1 - T_B0));
      const rev = smooth((t - T_STEM + 0.3) / 1.6);
      const hx = stem_x(1.0, t);
      const hy = stem_y(1.0);

      ptCount = 0;

      // 1. Ambient twinkling dust (z = -1000)
      for (let i = 0; i < ND; i++) {
        const tw = (0.35 + 0.65 * (Math.sin(t * d_f[i] + d_ph[i]) > 0.2 ? 1 : 0)) * 0.55;
        const yy = ((d_y[i] - t * d_sp[i]) % H + H) % H;
        addPoint(d_x[i], yy, -1000, 255 * tw, 200 * tw, 235 * tw);
      }

      // 2. Sacred geometry halo rings (z = -900)
      const ha = smooth((t - T_B0 + 1.5) / 4.0) * 0.9;
      if (ha > 0.01) {
        const cx0 = hx;
        const cy0 = hy - 90 * S;
        const R = 300 * S;
        const rot = t * 0.12;
        const hr = 255 * ha * 0.7;
        const hg = 190 * ha * 0.7;
        const hb = 225 * ha * 0.7;

        for (let i = 0; i < 1100; i++) {
          const a = ang_ring[i] + rot;
          addPoint(cx0 + R * Math.cos(a), cy0 + R * Math.sin(a), -900, hr, hg, hb);
        }

        const chr = 255 * ha * 0.45;
        const chg = 170 * ha * 0.45;
        const chb = 215 * ha * 0.45;
        for (let k = 0; k < 6; k++) {
          const ca = rot * 1.3 + (k * Math.PI) / 3;
          const ox = cx0 + R * Math.cos(ca);
          const oy = cy0 + R * Math.sin(ca);
          const ac = ang_c[k];
          for (let i = 0; i < 260; i++) {
            const a = ac[i] + rot;
            addPoint(ox + R * 0.5 * Math.cos(a), oy + R * 0.5 * Math.sin(a), -900, chr, chg, chb);
          }
        }
      }

      // 3. Soil mound (z = -500)
      for (let i = 0; i < NG; i++) {
        addPoint(so_dx[i] + gx, so_y[i], -500, so_colR[i], so_colG[i], so_colB[i]);
      }

      // 4. Stem (z = -100)
      for (let i = 0; i < NS; i++) {
        const s = st_s[i];
        if (s <= g) {
          addPoint(stem_x(s, t) + st_dx[i], stem_y(s), -100, st_colR[i], st_colG[i], st_colB[i]);
        }
      }

      // 5. Leaves (z = -90)
      for (let l = 0; l < leaves.length; l++) {
        const lf = leaves[l];
        const lg = Math.max(0, Math.min(1, (g - lf.s0) * 2.5));
        if (lg <= 0.01) continue;
        const L = lf.L * lg;
        const rib = midrib(L, 0.85, 1.1);
        const bx = stem_x(lf.s0, t);
        const by = stem_y(lf.s0);
        const sway = Math.sin(t * 1.2 + lf.s0 * 5) * 0.03;

        for (let i = 0; i < lf.n; i++) {
          const u = lf.u[i];
          const v = lf.v[i];
          const pt = interpRib(u, rib);
          const wid = 15 * S * lf.prof[i] * lg;
          const x = bx + lf.side * (pt.r + v * wid * 0.35) + sway * pt.h * lf.side;
          const y = by - pt.h + v * wid;
          addPoint(x, y, -90, lf.colR[i], lf.colG[i], lf.colB[i]);
        }
      }

      // 6. Petals in 3D (z in -150..+150)
      if (rev > 0.01) {
        const psi = 0.25 + t * 0.22 + mouseParallaxX;
        const tau = 0.5 + mouseParallaxY;
        const cp = Math.cos(psi), sp = Math.sin(psi);
        const ct = Math.cos(tau), st = Math.sin(tau);
        const sway_t = Math.sin(t * 0.8) * 0.02;

        for (let k = 0; k < petals.length; k++) {
          const p = petals[k];
          const Ls = p.L * (0.45 + 0.55 * e) * (0.35 + 0.65 * rev);
          const a0 = lerp(p.ac, p.ao, e);
          const curl = (0.12 + 0.88 * e) * p.curl;
          const rib = midrib(Ls, a0, curl);
          const widBase = p.Wm * (0.55 + 0.45 * e) * (0.35 + 0.65 * rev);
          const ph = p.phi;
          const cosPh = Math.cos(ph), sinPh = Math.sin(ph);

          for (let i = 0; i < NP; i++) {
            const u = p.pu[i];
            if (u > rev || !p.keep[i]) continue;
            const v = p.pv[i];
            const pr = p.prof[i];
            const pt = interpRib(u, rib);
            const wid = widBase * pr;
            const X = pt.r * cosPh - v * wid * sinPh;
            const Z = pt.r * sinPh + v * wid * cosPh;
            const Y = pt.h + v * v * wid * (0.30 * (1 - e) - 0.25 * e);

            const Xp = X * cp + Z * sp;
            const Zp = -X * sp + Z * cp;
            const sy = Y * ct - Zp * st;
            const shade = 0.55 + 0.45 * Math.max(0, Math.min(1, (Zp / p.L) * 0.8 + 0.5));

            const tint = (1 - e) * Math.max(0, Math.min(1, u * 1.3)) * 0.6;
            const r = (p.baseR[i] * (1 - tint) + 135 * tint) * shade;
            const g = (p.baseG[i] * (1 - tint) + 205 * tint) * shade;
            const b = (p.baseB[i] * (1 - tint) + 125 * tint) * shade;

            addPoint(hx + Xp + sway_t * sy, hy - sy, Zp, r, g, b);
          }
        }

        // 7. Stamens & glowing amber anthers
        if (e > 0.28) {
          const sr = smooth((e - 0.28) / 0.4);
          for (let k = 0; k < stam.length; k++) {
            const sdat = stam[k];
            const Ls = 215 * S * (0.4 + 0.6 * e) * sr;
            const rib = midrib(Ls, lerp(0.15, 0.62, e), 0.55 * e);
            const ph = sdat.phi;
            const cosPh = Math.cos(ph), sinPh = Math.sin(ph);

            for (let i = 0; i < 45; i++) {
              const u = (i + 0.5) / 45;
              const pt = interpRib(u, rib);
              const X = pt.r * cosPh, Z = pt.r * sinPh, Y = pt.h;
              const Xp = X * cp + Z * sp, Zp = -X * sp + Z * cp;
              const sy = Y * ct - Zp * st;
              addPoint(hx + Xp, hy - sy, Zp + 5, 245, 235, 200);
            }

            const tx = rib.r[rib.K] * cosPh, tz = rib.r[rib.K] * sinPh, ty = rib.h[rib.K];
            const txp = tx * cp + tz * sp, tzp = -tx * sp + tz * cp;
            const tsy = ty * ct - tzp * st;
            for (let i = 0; i < sdat.an.length; i++) {
              const an = sdat.an[i];
              const acFactor = 0.8 + 0.4 * ((Math.sin(t * 3 + i * 1.3) + 1) * 0.5);
              addPoint(
                hx + txp + an.x * 5 * S * 1.6,
                hy - tsy + an.y * 5 * S * 0.7,
                tzp + 6,
                255 * acFactor,
                150 * acFactor,
                40 * acFactor
              );
            }
          }
        }
      }

      // 8. Cascading fairy pollen (z = 300)
      if (e > 0.6) {
        const fa = smooth((e - 0.6) / 0.4);
        for (let i = 0; i < NF; i++) {
          const q = (t * f_sp[i] + f_off[i]) % 1.0;
          const fx = hx + f_dr[i] * q + Math.sin(q * 7 + f_ph[i]) * 25 * S;
          const fy = hy - 110 * S + q * (gy - hy + 90 * S);
          const fade = (1 - q) * fa;
          const isGold = f_ph[i] > 3.1;
          const pr = isGold ? 255 : 255;
          const pg = isGold ? 190 : 150;
          const pb = isGold ? 80 : 205;
          addPoint(fx, fy, 300, pr * fade, pg * fade, pb * fade);
        }
      }

      // Sort points by depth z (stable back-to-front rendering)
      const activeIndices = ptOrder.subarray(0, ptCount);
      activeIndices.sort((a, b) => ptZ[a] - ptZ[b]);

      // Fill buffer with deep night void
      buf32.fill(BG_U32);

      // Plot points into 720x1280 buffer
      for (let i = 0; i < ptCount; i++) {
        const idx = activeIndices[i];
        const ix = (ptX[idx] + 0.5) | 0;
        const iy = (ptY[idx] + 0.5) | 0;
        if (ix >= 0 && ix < W - 1 && iy >= 0 && iy < H - 1) {
          const col32 = 0xff000000 | (ptB[idx] << 16) | (ptG[idx] << 8) | ptR[idx];
          const bufIdx = iy * W + ix;
          buf32[bufIdx] = col32;
          buf32[bufIdx + 1] = col32;
          buf32[bufIdx + W] = col32;
        }
      }

      // Transfer to offscreen canvas
      offCtx.putImageData(imgData, 0, 0);

      // Bilinear glow post-processing (10x smoothscale + BLEND_RGB_ADD)
      glowCtx.drawImage(offCanvas, 0, 0, glowW, glowH);
      offCtx.globalCompositeOperation = "lighter";
      offCtx.drawImage(glowCanvas, 0, 0, W, H);
      offCtx.globalCompositeOperation = "source-over";

      // Draw onto the display canvas with perfect aspect-ratio centering
      const scale = Math.min(viewW / W, viewH / H);
      const destW = W * scale;
      const destH = H * scale;
      const destX = (viewW - destW) / 2;
      const destY = (viewH - destH) / 2;

      mainCtx.globalCompositeOperation = "source-over";
      mainCtx.globalAlpha = 1.0;
      mainCtx.fillStyle = BG_COLOR;
      mainCtx.fillRect(0, 0, viewW, viewH);
      mainCtx.drawImage(offCanvas, destX, destY, destW, destH);

      // Synchronize glowing dedication text with bloom
      if (dedicationEl) {
        if (t < 5.0) {
          dedicationEl.style.opacity = "0";
          dedicationEl.style.transform = "translate3d(-50%, -50%, 0) scale(0.02)";
        } else if (t < 12.0) {
          const progress = smooth((t - 5.0) / 7.0);
          const sc = 0.88 + 0.12 * progress;
          dedicationEl.style.opacity = progress.toFixed(3);
          dedicationEl.style.transform = `translate3d(-50%, -50%, 0) scale(${sc.toFixed(3)})`;
        } else {
          // Gentle breathing pulsation after fully blooming
          const pulse = 1.0 + 0.02 * Math.sin((t - 12.0) * 1.5);
          dedicationEl.style.opacity = "1";
          dedicationEl.style.transform = `translate3d(-50%, -50%, 0) scale(${pulse.toFixed(3)})`;
        }
      }
    }

    return {
      render,
      reset,
      togglePause,
      resize,
      setMouseTarget,
      setTime: (val) => { t = Math.max(0, val); },
      getTime: () => t,
      isPaused: () => isPaused
    };
  };
})();
