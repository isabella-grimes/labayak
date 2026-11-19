#!/usr/bin/env python3
"""
Builds Labayak's "sky from above" backgrounds: a sea of clouds seen from an
aircraft, in daylight (light theme) and moonlight (dark theme).

Each theme has two seamless tiles:
  clouds-<theme>.webp  the cloud deck (opaque), drifts slowly
  wisps-<theme>.webp   thin high cloud (transparent), drifts faster on top

The tiles are periodic (built in the frequency domain), so they repeat and
scroll without seams. Colours are kept low-contrast so text stays readable
over them (theme text reaches 4.5:1 on the brightest and darkest pixels).

  python3 tools/build-sky.py            # writes the tiles into every app
"""
import os

import numpy as np
from PIL import Image

N = 1024
ROOT = os.path.join(os.path.dirname(__file__), "..")
OUT_DIRS = [
    "apps/storefront/src/app/sky",
    "apps/admin/src/assets/sky",
    "apps/vendor/src/assets/sky",
]


def noise(seed, beta, low=1.0, high=None):
    """Periodic fractal noise in 0..1: amplitude ~ 1/f^beta between low and high cycles per tile."""
    rng = np.random.default_rng(seed)
    f = np.fft.fftfreq(N) * N
    fx, fy = np.meshgrid(f, f)
    r = np.hypot(fx, fy)
    amp = np.where(r >= low, 1.0 / np.maximum(r, 1e-6) ** beta, 0.0)
    if high:
        amp *= np.exp(-((r / high) ** 2))
    phase = np.exp(2j * np.pi * rng.random((N, N)))
    field = np.real(np.fft.ifft2(amp * phase))
    field -= field.min()
    return field / field.max()


def smooth(a, lo, hi):
    t = np.clip((a - lo) / (hi - lo), 0, 1)
    return t * t * (3 - 2 * t)


def shift(a, dx, dy):
    return np.roll(np.roll(a, dy, axis=0), dx, axis=1)


def blur(a, radius):
    """Gaussian blur that wraps around the tile edges (done in the frequency domain)."""
    f = np.fft.fftfreq(N)
    fx, fy = np.meshgrid(f, f)
    kernel = np.exp(-2 * (np.pi * radius) ** 2 * (fx**2 + fy**2))
    return np.real(np.fft.ifft2(np.fft.fft2(a) * kernel))


def lerp(a, b, t):
    return a + (b - a) * t[..., None]


def deck(seed, cover_lo, cover_hi):
    """Cloud cover, sunlit term, cast shadow and soft fill for a cumulus deck."""
    masses = noise(seed, 3.0, low=1.5, high=8)           # where the cloud banks are
    puffs = noise(seed + 1, 2.6, low=6, high=40)          # cumulus clumps
    small = noise(seed + 2, 2.0, low=30, high=120)        # breaks up the edges
    h = 0.5 * masses + 0.38 * puffs + 0.12 * small
    h = (h - h.min()) / (h.max() - h.min())
    cover = smooth(h, cover_lo, cover_hi)
    # Rounded tops: thick in the middle of a bank, each clump a dome.
    top = 0.7 * blur(cover, 10) + 0.6 * blur(puffs * cover, 3)
    gy, gx = np.gradient(np.pad(top, 2, mode="wrap"))
    gx, gy = gx[2:-2, 2:-2], gy[2:-2, 2:-2]
    k = 60.0
    n = np.dstack([-gx * k, -gy * k, np.ones_like(top)])
    n /= np.linalg.norm(n, axis=2, keepdims=True)
    light = np.array([-0.55, -0.5, 0.67])
    light /= np.linalg.norm(light)
    lit = smooth(np.clip(n @ light, 0, 1), 0.3, 1.0)
    fill = blur(cover, 18)                                # deep cloud glows, crevices darken
    # Clouds cast soft shadows down-light onto the gaps below.
    shadow = blur(shift(cover, 26, 24), 12)
    return cover, lit * (0.8 + 0.2 * fill), shadow, small


def save(arr, name, alpha=None, quality=74):
    rgb = np.clip(arr, 0, 255).astype(np.uint8)
    if alpha is not None:
        a = (np.clip(alpha, 0, 1) * 255).astype(np.uint8)
        img = Image.fromarray(np.dstack([rgb, a]), "RGBA")
    else:
        img = Image.fromarray(rgb, "RGB")
    for d in OUT_DIRS:
        path = os.path.join(ROOT, d)
        os.makedirs(path, exist_ok=True)
        img.save(os.path.join(path, name), "WEBP", quality=quality, method=6)
    print(f"{name}: {os.path.getsize(os.path.join(ROOT, OUT_DIRS[0], name)) // 1024} KB")


def build_day():
    cover, lit, shadow, detail = deck(seed=7, cover_lo=0.36, cover_hi=0.52)
    gap = np.array([206.0, 222.0, 239.0])          # haze far below
    gap_shade = np.array([186.0, 204.0, 226.0])    # under a cloud's shadow
    base = np.array([218.0, 228.0, 240.0])         # cloud sides in shade
    top = np.array([253.0, 254.0, 255.0])          # sunlit tops
    under = lerp(np.broadcast_to(gap, (N, N, 3)), np.broadcast_to(gap_shade, (N, N, 3)), shadow * (1 - cover))
    cloud = lerp(np.broadcast_to(base, (N, N, 3)), np.broadcast_to(top, (N, N, 3)), lit)
    img = lerp(under, cloud, cover)
    img += (detail[..., None] - 0.5) * 1.5  # a little grain against banding
    save(img, "clouds-day.webp")

    w = noise(31, 2.4, low=2, high=60)
    streak = noise(32, 1.8, low=6, high=200)
    a = smooth(0.7 * w + 0.3 * streak, 0.58, 0.9) * 0.55
    save(np.broadcast_to(np.array([255.0, 255.0, 255.0]), (N, N, 3)), "wisps-day.webp", alpha=a, quality=70)


def build_night():
    cover, lit, shadow, detail = deck(seed=11, cover_lo=0.4, cover_hi=0.56)
    gap = np.array([7.0, 8.0, 10.0])               # the dark ground far below
    base = np.array([20.0, 21.0, 24.0])            # cloud in shadow
    top = np.array([52.0, 55.0, 61.0])             # moonlit tops, cool silver
    under = np.broadcast_to(gap, (N, N, 3)) * (1 - 0.4 * shadow[..., None])
    # Faint town lights through the gaps, warm and blurred.
    rng = np.random.default_rng(5)
    towns = np.zeros((N, N))
    for _ in range(26):
        cx, cy = rng.integers(0, N, 2)
        for _ in range(rng.integers(6, 40)):
            x = int(cx + rng.normal(0, 18)) % N
            y = int(cy + rng.normal(0, 18)) % N
            towns[y, x] += rng.uniform(0.4, 1.0)
    towns = np.clip(blur(towns, 1.4) * 6.0, 0, 1)
    glow = np.clip(blur(towns, 9) * 6.0, 0, 1)
    gaps = 1 - smooth(cover, 0.05, 0.5)
    under = under + (towns * 34 + glow * 10)[..., None] * np.array([1.0, 0.72, 0.4]) * gaps[..., None]
    cloud = lerp(np.broadcast_to(base, (N, N, 3)), np.broadcast_to(top, (N, N, 3)), lit)
    img = lerp(under, cloud, cover)
    img += (detail[..., None] - 0.5) * 1.0
    save(img, "clouds-night.webp")

    w = noise(41, 2.4, low=2, high=60)
    streak = noise(42, 1.8, low=6, high=200)
    a = smooth(0.7 * w + 0.3 * streak, 0.6, 0.92) * 0.22
    save(np.broadcast_to(np.array([150.0, 156.0, 168.0]), (N, N, 3)), "wisps-night.webp", alpha=a, quality=70)


if __name__ == "__main__":
    build_day()
    build_night()
