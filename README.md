<div align="center">

# 🌸 Aisha — Generative Artwork Suite by Krrish (`BUTTERFLY-ARTWORK`)

**An interactive full-screen creative-coding web application & Python generative art suite featuring 3D Pointillism Lily (`lilyum.py`) & Neon Butterfly Heart Tunnel (`butterfly_tunnel.py`).**

[![Live on Vercel](https://img.shields.io/badge/Live%20Website-Vercel-ff2a85?style=for-the-badge&logo=vercel&logoColor=white)](https://aisha-butterfly-artwork-by-krrish.vercel.app)
[![Python Flask](https://img.shields.io/badge/Backend-Python%20Flask-ff5ca8?style=for-the-badge&logo=flask&logoColor=white)](app.py)
[![HTML5 Canvas](https://img.shields.io/badge/Renderer-HTML5%20Canvas-ff85c0?style=for-the-badge&logo=html5&logoColor=white)](static/js/animation.js)
[![GitHub Repo](https://img.shields.io/badge/GitHub-BUTTERFLY--ARTWORK-181717?style=for-the-badge&logo=github)](https://github.com/krrish-codes-it/BUTTERFLY-ARTWORK)

---

### 🔗 Live Deployment & Links
- **Live Website:** [https://aisha-butterfly-artwork-by-krrish.vercel.app](https://aisha-butterfly-artwork-by-krrish.vercel.app)
- **Direct Lilyum Route:** [https://aisha-butterfly-artwork-by-krrish.vercel.app/lily](https://aisha-butterfly-artwork-by-krrish.vercel.app/lily)
- **Direct Butterfly Route:** [https://aisha-butterfly-artwork-by-krrish.vercel.app/butterfly](https://aisha-butterfly-artwork-by-krrish.vercel.app/butterfly)
- **Vercel Project:** [https://vercel.com/krrish21/aisha-butterfly-artwork-by-krrish](https://vercel.com/krrish21/aisha-butterfly-artwork-by-krrish)
- **GitHub Repository:** [https://github.com/krrish-codes-it/BUTTERFLY-ARTWORK](https://github.com/krrish-codes-it/BUTTERFLY-ARTWORK)

</div>

---

## ✨ Overview

**Aisha — Generative Artwork Suite by Krrish** unites two mesmerizing creative-coding animations into an instant, high-performance full-screen web experience powered by **Python (Flask)**, a **zero-allocation HTML5 Canvas rendering engine**, and seamless looping soundtrack (`dil-kashi-tumse-hai.mp3`):

1. **🌸 Pointillism Lily (`lilyum.py` / `lily.js`)**:
   A faithful procedural 3D blooming lily flower rendered with 26,000 pointillist stipple particles, stem sway, leaf unfolding, 3D rotating petal surfaces with yellow midribs & magenta speckles, rotating sacred geometry halo circles, cascading fairy dust, and bilinear downsample-upscale additive glow blending.
2. **🦋 Butterfly Heart Tunnel (`butterfly_tunnel.py` / `butterfly.js`)**:
   Concentric expanding rings of 45 flapping neon-pink butterflies tracing parametric hearts that morph into glowing butterfly silhouettes in an infinite hypnotic tunnel.

Visitors can effortlessly switch between both artworks in real time using the floating frosted-glass switcher pill (`🌸 Lilyum` & `🦋 Butterflies`), or use keyboard shortcuts (`R` to replay from frame 0, `Space` to pause/resume).

---

## 🎨 Visual, Audio & Mathematical Highlights

| Feature | Implementation Detail |
| :--- | :--- |
| **Pointillism Lily (3D)** | `26,000+` typed particles with 3D projection: $\psi(t) = 0.25 + 0.22t$, tilt $\tau = 0.5$, depth shading, midrib spline curling with power 1.6 |
| **Sacred Geometry Halos** | Celestial rotating concentric halo rings behind the blooming lily with additive aura glow |
| **Additive Bloom Glow** | 10x smoothscale downsample + additive blit (`lighter` / `pygame.BLEND_RGB_ADD`) replicating cinematic bloom |
| **Parametric Heart Curve** | `45` evenly spaced points ($t \in [0, 2\pi]$): $x(t) = 16\sin^3(t)$, $y(t) = -(13\cos t - 5\cos 2t - 2\cos 3t - \cos 4t)$ |
| **Heart → Butterfly Morph** | Smoothstep interpolation between heart curve and butterfly silhouette as ring scale expands |
| **Wing-Flapping Kinematics** | Pre-rendered `256×256` neon-pink sprites with per-butterfly horizontal fold $|\cos(t \cdot \text{speed} + \text{phase})|$ |
| **Interactive 3D Parallax** | Responsive mouse & touch movement subtly shifts camera perspective on the 3D lily in real time |
| **Background Soundtrack** | Persistent `<audio>` stream (`dil-kashi-tumse-hai.mp3`) with autoplay & first-interaction unlock |

---

## 🗂️ Repository Structure

```text
BUTTERFLY-ARTWORK/
├── app.py                          # Flask server with routing ('/', '/lily', '/butterfly', '/health')
├── requirements.txt                # Web dependencies (Flask)
├── templates/
│   └── index.html                  # Full-viewport semantic shell, artwork switcher & audio player
├── static/
│   ├── audio/
│   │   └── dil-kashi-tumse-hai.mp3 # High-bitrate background soundtrack
│   ├── css/
│   │   └── style.css               # Void canvas lock, responsive typography & frosted glass switcher
│   └── js/
│       ├── lily.js                 # 3D Pointillism Lily generative engine (lilyum.py port)
│       ├── butterfly.js            # Neon butterfly heart-tunnel engine (butterfly_tunnel.py port)
│       └── animation.js            # Orchestrator, audio manager, switcher & interaction controller
└── python/
    ├── butterfly_tunnel.py         # Standalone Pygame desktop edition of Butterfly Tunnel
    ├── lilyum.py                   # Standalone Pygame + NumPy edition of Pointillism Lily
    └── requirements-desktop.txt    # Desktop Python dependencies (pygame, numpy)
```

---

## 🚀 Quick Start

### 1. Run the Web Application Locally (Flask)

```bash
git clone https://github.com/krrish-codes-it/BUTTERFLY-ARTWORK.git
cd BUTTERFLY-ARTWORK

python3 -m venv .venv
source .venv/bin/activate        # On Windows: .venv\Scripts\activate
pip install -r requirements.txt

python app.py
```

Open `http://127.0.0.1:5050` in your browser.
- Press **`R`** to replay the blooming animation from Frame 0.
- Press **`Space`** to pause/resume.
- Click **`🌸 Lilyum`** or **`🦋 Butterflies`** in the top navigation pill to switch artworks instantly.

### 2. Run the Desktop Python Animations (Pygame)

```bash
pip install -r python/requirements-desktop.txt

# Run Pointillism Lily (Pygame + NumPy)
python python/lilyum.py

# Run Butterfly Heart Tunnel (Pygame)
python python/butterfly_tunnel.py
```

---

<div align="center">
  Made with Python, Flask & HTML5 Canvas • Live at <a href="https://aisha-butterfly-artwork-by-krrish.vercel.app">aisha-butterfly-artwork-by-krrish.vercel.app</a>
</div>
