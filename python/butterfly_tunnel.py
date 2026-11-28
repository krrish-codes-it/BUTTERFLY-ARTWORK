import math
import random
import pygame

WIDTH, HEIGHT = 900, 900
FPS = 60
POINTS_PER_RING = 45
TARGET_SCALES = [0.45, 1.4, 3.4, 8.2, 19.5]
TRACE_RATE = 1.2
GROWTH_RATE = 1.018
MAX_SCALE = 150.0
RESET_SCALE = 0.05
BG_COLOR = (8, 0, 4)


def smoothstep(edge0: float, edge1: float, x: float) -> float:
    t = max(0.0, min(1.0, (x - edge0) / (edge1 - edge0)))
    return t * t * (3.0 - 2.0 * t)


def build_curves():
    heart, butterfly = [], []
    for i in range(POINTS_PER_RING):
        t = (i / POINTS_PER_RING) * math.tau
        st, ct = math.sin(t), math.cos(t)
        hx = 16.0 * (st ** 3)
        hy = -(13.0 * ct - 5.0 * math.cos(2 * t) - 2.0 * math.cos(3 * t) - math.cos(4 * t))
        heart.append((hx, hy))

        rb = 15.0 + 1.0 * ct - 1.8 * math.cos(2 * t) - 4.6 * math.cos(4 * t)
        bx = rb * st * 1.12
        by = -rb * ct * 0.96
        butterfly.append((bx, by))
    return heart, butterfly


def create_butterfly_surface(size: int = 128) -> pygame.Surface:
    surf = pygame.Surface((size, size), pygame.SRCALPHA)
    half = size // 2

    # Soft pink glow aura
    for r in range(half, 6, -4):
        alpha = int(14 * (1 - r / half) ** 1.4)
        pygame.draw.circle(surf, (255, 42, 133, alpha), (half, half), r)

    # Wing lobes (upper + lower on left and right)
    for side in (-1, 1):
        pygame.draw.ellipse(
            surf,
            (255, 70, 155, 185),
            (half + (4 if side > 0 else -44), half - 36, 40, 34),
        )
        pygame.draw.ellipse(
            surf,
            (255, 135, 200, 175),
            (half + (6 if side > 0 else -32), half - 28, 26, 20),
        )
        pygame.draw.ellipse(
            surf,
            (255, 42, 133, 175),
            (half + (2 if side > 0 else -30), half + 2, 28, 30),
        )

    # Bright body
    pygame.draw.ellipse(surf, (255, 225, 242, 235), (half - 3, half - 14, 6, 28))
    return surf


def main():
    pygame.init()
    screen = pygame.display.set_mode((WIDTH, HEIGHT))
    pygame.display.set_caption("Love.exe — Butterfly Heart Tunnel")
    clock = pygame.time.Clock()

    base_heart, base_butterfly = build_curves()
    sprite = create_butterfly_surface(128)
    flap_meta = [((i * 1.37) % math.tau, 6.2 + (i % 5) * 0.65) for i in range(POINTS_PER_RING)]

    rng = random.Random(42)
    particles = [
        [rng.random() * WIDTH, rng.random() * HEIGHT, rng.uniform(-10, 10), rng.uniform(-14, -4), rng.uniform(0, math.tau)]
        for _ in range(85)
    ]

    mode = "BUILD"
    active_rings = []
    build_idx = 0
    trace_count = 0.0
    cx, cy = WIDTH * 0.5, HEIGHT * 0.49
    unit_scale = min(WIDTH, HEIGHT) * 0.00138

    def draw_ring(ring_scale: float, count: int, ticks_sec: float):
        morph = smoothstep(7.0, 22.0, ring_scale)
        alpha = smoothstep(0.05, 0.25, ring_scale) * (1.0 - smoothstep(105.0, MAX_SCALE, ring_scale))
        if alpha <= 0.01:
            return

        pix_scale = ring_scale * unit_scale
        bsize = max(8, min(175, int((ring_scale ** 0.70) * min(WIDTH, HEIGHT) * 0.0102)))

        for i in range(min(POINTS_PER_RING, count)):
            hx, hy = base_heart[i]
            bx, by = base_butterfly[i]
            px = cx + (hx + (bx - hx) * morph) * pix_scale
            py = cy + (hy + (by - hy) * morph) * pix_scale
            if px < -bsize or px > WIDTH + bsize or py < -bsize or py > HEIGHT + bsize:
                continue

            phase, speed = flap_meta[i]
            flap = abs(math.cos(ticks_sec * speed + phase))
            dw = max(2, int(bsize * (0.09 + 0.91 * flap)))
            scaled = pygame.transform.smoothscale(sprite, (dw, bsize))
            scaled.set_alpha(int(alpha * 235))
            screen.blit(scaled, (int(px - dw * 0.5), int(py - bsize * 0.5)), special_flags=pygame.BLEND_RGBA_ADD)

    def update_particles(dt: float, ticks_sec: float):
        for p in particles:
            p[0] = (p[0] + p[2] * dt) % WIDTH
            p[1] = (p[1] + p[3] * dt) % HEIGHT
            tw = 0.3 + 0.7 * (0.5 + 0.5 * math.sin(ticks_sec * 2.5 + p[4]))
            col = (int(255 * tw), int(120 * tw), int(195 * tw))
            pygame.draw.circle(screen, col, (int(p[0]), int(p[1])), 2)

    running = True
    while running:
        dt = min(clock.tick(FPS) / 1000.0, 0.05)
        ticks_sec = pygame.time.get_ticks() / 1000.0

        for event in pygame.event.get():
            if event.type == pygame.QUIT or (event.type == pygame.KEYDOWN and event.key == pygame.K_ESCAPE):
                running = False
            elif event.type == pygame.KEYDOWN and event.key == pygame.K_r:
                mode = "BUILD"
                active_rings.clear()
                build_idx = 0
                trace_count = 0.0

        screen.fill(BG_COLOR)

        if mode == "BUILD":
            for ring_scale in active_rings:
                draw_ring(ring_scale, POINTS_PER_RING, ticks_sec)
            if build_idx < len(TARGET_SCALES):
                cur = TARGET_SCALES[build_idx]
                trace_count += TRACE_RATE * (dt * 60.0)
                draw_ring(cur, int(trace_count), ticks_sec)
                if trace_count >= POINTS_PER_RING:
                    active_rings.append(cur)
                    build_idx += 1
                    trace_count = 0.0
            else:
                mode = "TUNNEL"
        else:
            step_scale = GROWTH_RATE ** (dt * 60.0)
            for i in range(len(active_rings)):
                active_rings[i] *= step_scale
                if active_rings[i] > MAX_SCALE:
                    active_rings[i] = RESET_SCALE
                draw_ring(active_rings[i], POINTS_PER_RING, ticks_sec)

        update_particles(dt, ticks_sec)
        pygame.display.flip()

    pygame.quit()


if __name__ == "__main__":
    main()
