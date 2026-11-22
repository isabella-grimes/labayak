#!/usr/bin/env python3
"""
Builds the storefront's Kiswa background tile from a photo of the Kiswa
jacquard (docs/brand/kiswa-weave-source.webp):

  apps/storefront/public/images/kiswa-tile.avif   (AVIF, about 100 KB)
  apps/storefront/public/images/kiswa-tile.webp   (WebP fallback)
  kiswa-tile-m.avif / kiswa-tile-m.webp            (768 px copies for phones)

The weave repeats every 1600 x 2524 px in that photo (measured by
correlation, after straightening it by 0.215 degrees and a 24 px shear).
One repeat is cut out; at each wrap-around join the edge band is rebuilt
from the cloth that actually continues past the opposite edge, switching
source along the path of least difference, which runs through bare fabric
between the letters. Nothing is blended, mirrored or invented, so the
calligraphy is never cut or reversed where tiles meet. The tile is then
scaled DOWN to 1024 px wide: twice its 512 px display size, for sharp
retina screens.

  python3 tools/build-kiswa-tile.py
"""
import os
import numpy as np
from PIL import Image, ImageFilter

ROOT = os.path.join(os.path.dirname(__file__), "..")
SRC = os.path.join(ROOT, "docs", "brand", "kiswa-weave-source.webp")
OUT = os.path.join(ROOT, "apps", "storefront", "public", "images")
ANGLE, PX, PY, SHEAR, OX, OY, BAND = 0.21513, 1600, 2524, 24, 200, 200, 240

def min_path(E):
    """Top-to-bottom path through E (rows x cols), one column per row, moving <=1 per step."""
    h, w = E.shape
    C = E.copy(); back = np.zeros((h, w), int)
    for y in range(1, h):
        prev = C[y - 1]
        cand = np.stack([np.r_[np.inf, prev[:-1]], prev, np.r_[prev[1:], np.inf]])
        k = cand.argmin(0); back[y] = k - 1; C[y] += cand.min(0)
    path = np.zeros(h, int); path[-1] = C[-1].argmin()
    for y in range(h - 1, 0, -1): path[y - 1] = path[y] + back[y, path[y]]
    return path

src = Image.open(SRC).convert("RGB")
img = src.rotate(ANGLE, resample=Image.BICUBIC).transform(src.size, Image.AFFINE, (1, SHEAR / PY, 0, 0, 1, 0), resample=Image.BICUBIC)
A = np.asarray(img).astype(np.float32)
G = np.asarray(img.convert("L").filter(ImageFilter.GaussianBlur(2))).astype(np.float32)

T = A[OY:OY + PY + BAND, OX:OX + PX + BAND].copy()   # one repeat plus the cloth beyond it
g = G[OY:OY + PY + BAND, OX:OX + PX + BAND]
# Left band: columns 0..BAND take over from the cloth that continues past the right edge.
E = np.abs(g[:, :BAND] - g[:, PX:PX + BAND])
p = min_path(E)                      # per row, the column where the source switches
for y in range(T.shape[0]):
    T[y, :p[y]] = A[OY + y, OX + PX:OX + PX + p[y]]
# Top band: rows 0..BAND take over from the cloth that continues past the bottom edge.
gT = np.asarray(Image.fromarray(T.clip(0, 255).astype(np.uint8)).convert("L").filter(ImageFilter.GaussianBlur(2))).astype(np.float32)
E = np.abs(gT[:BAND, :] - gT[PY:PY + BAND, :]).T
p = min_path(E)
for x in range(PX + BAND):
    T[:p[x], x] = T[PY:PY + p[x], x]
tile = Image.fromarray(T[:PY, :PX].clip(0, 255).astype(np.uint8))
tile = tile.resize((1024, round(PY * 1024 / PX)), Image.LANCZOS)
os.makedirs(OUT, exist_ok=True)
tile.save(os.path.join(OUT, "kiswa-tile.avif"), "AVIF", quality=40, speed=2)
tile.save(os.path.join(OUT, "kiswa-tile.webp"), "WEBP", quality=62, method=6)
# Phones show the tile at 384 px wide: a 768 px copy keeps them sharp and light.
small = tile.resize((768, round(tile.height * 768 / tile.width)), Image.LANCZOS)
small.save(os.path.join(OUT, "kiswa-tile-m.avif"), "AVIF", quality=40, speed=2)
small.save(os.path.join(OUT, "kiswa-tile-m.webp"), "WEBP", quality=62, method=6)
for name in ("kiswa-tile.avif", "kiswa-tile.webp", "kiswa-tile-m.avif", "kiswa-tile-m.webp"):
    p = os.path.join(OUT, name)
    print(p, Image.open(p).size, os.path.getsize(p) // 1024, "KB")
