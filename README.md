<div align="center">

# 🦋 Aisha — Butterfly Artwork by Krrish (`BUTTERFLY-ARTWORK`)

**An interactive full-screen neon pink butterfly heart-tunnel web application & Python creative-coding suite.**

[![Live on Vercel](https://img.shields.io/badge/Live%20Website-Vercel-ff2a85?style=for-the-badge&logo=vercel&logoColor=white)](https://aisha-butterfly-artwork-by-krrish.vercel.app)
[![Python Flask](https://img.shields.io/badge/Backend-Python%20Flask-ff5ca8?style=for-the-badge&logo=flask&logoColor=white)](app.py)
[![HTML5 Canvas](https://img.shields.io/badge/Renderer-HTML5%20Canvas-ff85c0?style=for-the-badge&logo=html5&logoColor=white)](static/js/animation.js)
[![GitHub Repo](https://img.shields.io/badge/GitHub-BUTTERFLY--ARTWORK-181717?style=for-the-badge&logo=github)](https://github.com/krrish-codes-it/BUTTERFLY-ARTWORK)

---

### 🔗 Live Deployment & Links
- **Live Website:** [https://aisha-butterfly-artwork-by-krrish.vercel.app](https://aisha-butterfly-artwork-by-krrish.vercel.app)
- **Vercel Project:** [https://vercel.com/krrish21/aisha-butterfly-artwork-by-krrish](https://vercel.com/krrish21/aisha-butterfly-artwork-by-krrish)
- **GitHub Repository:** [https://github.com/krrish-codes-it/BUTTERFLY-ARTWORK](https://github.com/krrish-codes-it/BUTTERFLY-ARTWORK)

</div>

---

## ✨ Overview

**Aisha — Butterfly Artwork by Krrish (`Love.exe`)** recreates the glowing neon-pink butterfly heart-tunnel animation (`butterfly_tunnel_pembe_morph.py`) as an instant, distraction-free full-screen website powered by **Python (Flask)** and an **HTML5 Canvas** rendering engine, accompanied by seamless looping background music (`dil-kashi-tumse-hai.mp3`) and the standalone **Python + Pygame** desktop art scripts (`butterfly_tunnel.py` and `lilyum.py`).

As soon as anyone opens the website, it automatically begins from **Frame 0** in the **`BUILD`** phase—tracing concentric rings of 45 flapping neon-pink butterflies clockwise from the top-center dip of a parametric heart—and seamlessly transitions into the infinite **`TUNNEL`** phase where each ring expands exponentially and morphs organically from a heart silhouette into a glowing butterfly outline.

---

## 🎨 Visual, Audio & Mathematical Highlights

| Feature | Implementation Detail |
| :--- | :--- |
| **Parametric Heart Curve** | `45` evenly spaced points (`t ∈ [0, 2π]`): $x(t) = 16\sin^3(t)$, $y(t) = -(13\cos t - 5\cos 2t - 2\cos 3t - \cos 4t)$ |
| **Heart → Butterfly Morph** | Smoothstep interpolation between the heart curve and a dual-lobe butterfly silhouette as ring scale grows (`7.0 → 22.0`) |
| **Phase 1: `BUILD`** | Concentric target scales `[0.45, 1.4, 3.4, 8.2, 19.5]` traced at `1.2` butterflies / 60 FPS frame (`deltaTime`-normalized) |
| **Phase 2: `TUNNEL`** | Exponential outward growth (`1.018` / 60 FPS frame) looping seamlessly from `150.0` back to `0.05` |
| **Additive Glow Blending** | `globalCompositeOperation = 'lighter'` (web) / `pygame.BLEND_RGBA_ADD` (desktop) over `#080004` deep void |
| **Wing-Flapping Kinematics** | Pre-rendered `256×256` neon-pink sprite with per-butterfly horizontal fold `|cos(t * speed + phase)|` |
| **Ambient Particles** | `85` drifting, twinkling pink/magenta stardust particles |
| **Background Soundtrack** | Single persistent `<audio>` stream (`dil-kashi-tumse-hai.mp3`) with standards-compliant autoplay + first-interaction unlock & zero UI clutter |

---

## 🗂️ Repository Structure

```text
BUTTERFLY-ARTWORK/
├── app.py                          # Production Flask server ('/' & '/health')
├── requirements.txt                # Minimal web dependencies (Flask)
├── templates/
│   └── index.html                  # Full-viewport semantic HTML5 shell + persistent audio + Replay button
├── static/
│   ├── audio/
│   │   └── dil-kashi-tumse-hai.mp3 # Background soundtrack
│   ├── css/
│   │   └── style.css               # 100vw × 100vh lock, #080004 void canvas & responsive styles
│   └── js/
│       └── animation.js            # 60/120/144Hz deltaTime-normalized Canvas engine + audio controller
└── python/
    ├── butterfly_tunnel.py         # Standalone Pygame desktop edition of Love.exe
    ├── lilyum.py                   # Pointillism Lily generative Pygame + NumPy animation
    └── requirements-desktop.txt    # Desktop dependencies (pygame, numpy)
```

---

## 🗺️ Project Roadmap

```mermaid
flowchart LR
    P1["Phase 1: Core Math & State Machine\n(Heart Curve + BUILD/TUNNEL)"] --> P2["Phase 2: Neon Butterfly Renderer\n(Sprite Glow + Wing Flap + Morph)"]
    P2 --> P3["Phase 3: Full-Screen Flask Web App\n(Responsive DPI + Persistent Audio)"]
    P3 --> P4["Phase 4: Cloud Publishing\n(GitHub Repo + Vercel Production URL)"]
    P4 --> P5["Phase 5: Interactive Extensions\n(Theme Presets + Loop Capture)"]
```

### Milestone Checklist

- [x] **Phase 1 — Parametric Curves & State Machine**
  - [x] 45-point clockwise parametric heart curve starting at the top-center dip
  - [x] `BUILD` ring-tracing loop (`[0.45, 1.4, 3.4, 8.2, 19.5]`) with `deltaTime` normalization
  - [x] Infinite `TUNNEL` exponential expansion & seamless `150.0 → 0.05` recycling
- [x] **Phase 2 — Visual Engine & Python Art Suite**
  - [x] Pre-rendered offscreen neon-pink butterfly sprite with radial magenta aura
  - [x] Heart-to-butterfly silhouette morphing on outer expanding rings
  - [x] Additive blending (`lighter` / `BLEND_RGBA_ADD`) & twinkling stardust particles
  - [x] Standalone Python Pygame scripts ([`butterfly_tunnel.py`](python/butterfly_tunnel.py) & [`lilyum.py`](python/lilyum.py))
- [x] **Phase 3 — Production Flask Web App & Audio**
  - [x] Clean Flask routing (`/` and `/health`) in [`app.py`](app.py)
  - [x] High-DPI (`devicePixelRatio`) responsive canvas & `R` / corner-icon Replay support
  - [x] Integrated looping background MP3 (`static/audio/dil-kashi-tumse-hai.mp3`) with zero visible controls
- [x] **Phase 4 — GitHub & Vercel Deployment**
  - [x] Published repository on GitHub (`krrish-codes-it/BUTTERFLY-ARTWORK`)
  - [x] Renamed Vercel project & deployed live production website at [aisha-butterfly-artwork-by-krrish.vercel.app](https://aisha-butterfly-artwork-by-krrish.vercel.app)
- [ ] **Phase 5 — Future Enhancements**
  - [ ] URL query presets for custom neon color palettes (`?theme=violet|cyan|gold`)
  - [ ] Exportable WebM/GIF loop capture mode directly from the browser

---

## 🚀 Quick Start

### 1. Run the Web App Locally (Flask)

```bash
git clone https://github.com/krrish-codes-it/BUTTERFLY-ARTWORK.git
cd BUTTERFLY-ARTWORK

python3 -m venv .venv
source .venv/bin/activate        # On Windows: .venv\Scripts\activate
pip install -r requirements.txt

python app.py
```

Open `http://127.0.0.1:5050` in your browser. Press **`R`** (or click the subtle bottom-right replay icon) anytime to restart the animation from **Frame 0**.

### 2. Run the Desktop Python Animations (Pygame)

```bash
pip install -r python/requirements-desktop.txt

# Love.exe Butterfly Heart Tunnel (Pygame)
python python/butterfly_tunnel.py

# Pointillism Lily Animation (Pygame + NumPy)
python python/lilyum.py
```

---

<div align="center">
  Made with Python, Flask & HTML5 Canvas • Live at <a href="https://aisha-butterfly-artwork-by-krrish.vercel.app">aisha-butterfly-artwork-by-krrish.vercel.app</a>
</div>
