#!/usr/bin/env python3
"""
Builds the storefront's Kiswa backgrounds from a photo of the Kiswa jacquard
(the black cloth of the Kaaba with its woven calligraphy):

  kiswa-night(.webp, -m.webp)  the cloth as near-black, neutral (no blue cast)
  kiswa-day(.webp, -m.webp)    the same calligraphy as a faint ivory relief

1600 px wide for desktop, 900 px for phones, as AVIF with a WebP fallback. The calligraphy is never
mirrored or tiled: the cloth is shown once and moved by the page.

  python3 tools/build-kiswa.py path/to/kiswa.jpg

The files go to apps/storefront/public/kiswa. After regenerating them, bump
the ?v= number on their URLs in src/app/themes.css so browsers fetch the new ones.
"""
import os, sys
import numpy as np
from PIL import Image, ImageFilter

OUT = os.path.join(os.path.dirname(__file__), "..", "apps", "storefront", "public", "kiswa")
k = Image.open(sys.argv[1]).convert("RGB")
W, H = k.size
k = k.crop((int(W * 0.04), int(H * 0.025), int(W * 0.96), int(H * 0.975)))  # ragged cloth edges
L = np.asarray(k).astype(float).mean(2)
lo, hi = np.percentile(L, 1), np.percentile(L, 99.5)
n = np.clip((L - lo) / (hi - lo), 0, 1)
night = np.dstack([n * 46 + 8, n * 44 + 8, n * 42 + 9])
blur = np.asarray(Image.fromarray(L.astype(np.uint8)).filter(ImageFilter.GaussianBlur(40))).astype(float)
d = np.clip((L - blur) / np.percentile(np.abs(L - blur), 99.5), -1, 1)
day = np.array([248, 245, 238.0])[None, None, :] + d[..., None] * np.array([10, 12, 16.0])
os.makedirs(OUT, exist_ok=True)
for arr, name in [(night, "kiswa-night"), (day, "kiswa-day")]:
    im = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8))
    for w, suffix, q in [(1600, "", 76), (900, "-m", 78)]:
        r = im.resize((w, int(im.height * w / im.width)), Image.LANCZOS)
        r.save(os.path.join(OUT, f"{name}{suffix}.webp"), "WEBP", quality=q, method=6)
        # AVIF for browsers that support it: about a third smaller at the same look.
        r.save(os.path.join(OUT, f"{name}{suffix}.avif"), "AVIF", quality=50, speed=4)
        for ext in ("avif", "webp"):
            print(f"{name}{suffix}.{ext}", os.path.getsize(os.path.join(OUT, f"{name}{suffix}.{ext}")) // 1024, "KB")
