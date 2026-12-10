"""Texture de vapeur de la marmite : un panache de bruit aux bords diffus, sur fond transparent.

Usage : python3 scripts/steam.py public/3d/steam.webp   (numpy et Pillow)
"""

import sys

import numpy as np
from PIL import Image, ImageFilter

W, H = 400, 600
rng = np.random.default_rng(7)


def noise(cells):
    grid = Image.fromarray((rng.random((cells * 3 // 2, cells)) * 255).astype(np.uint8))
    return np.asarray(grid.resize((W, H), Image.BICUBIC), dtype=float) / 255


def fbm(cells, octaves):
    total = sum(noise(cells * 2**i) / 2**i for i in range(octaves))
    return total / sum(1 / 2**i for i in range(octaves))


def smoothstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


y, x = np.mgrid[0:H, 0:W].astype(float)
# Le bruit déforme les coordonnées : les filets de vapeur ondulent au lieu de monter droit.
x = x + (fbm(3, 3) - 0.5) * 170
y = y + (fbm(3, 3) - 0.5) * 110
u, up = x / W, 1 - y / H  # up : 0 à la sortie de la marmite, 1 tout en haut

center = 0.56 - 0.14 * up + 0.05 * np.sin(up * 7)
width = 0.06 + 0.19 * up
body = np.exp(-(((u - center) / width) ** 2))
fade = smoothstep(0.02, 0.2, up) * (1 - smoothstep(0.45, 0.95, up))
alpha = body * fade * smoothstep(0.34, 0.72, fbm(5, 4))

# Rien ne doit toucher les bords de l'image.
yy, xx = np.mgrid[0:H, 0:W]
alpha *= smoothstep(0, 40, np.minimum(xx, W - 1 - xx)) * smoothstep(0, 40, np.minimum(yy, H - 1 - yy))
alpha = np.clip(alpha / alpha.max(), 0, 1)

mask = Image.fromarray((alpha * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(5))
image = Image.new("RGBA", (W, H), (240, 232, 222, 0))
image.putalpha(mask)
image.save(sys.argv[1], quality=80, method=6)
