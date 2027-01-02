"""Evens out photographs used as repeating ground, so that no tile fades from light to dark and shows as bands.
Usage: python tools/flatten_tex.py redsq soil ...   (names in public/assets/tex; needs numpy, scipy, Pillow)"""
import sys

import numpy as np
from PIL import Image
from scipy import ndimage as ndi


def flat(a, sigma):
    """Divides out what changes slowly across the tile. Reflected at the borders, so the two edges are judged on their own."""
    low = np.stack([ndi.gaussian_filter(a[..., c], sigma, mode='reflect') for c in range(3)], -1)
    return a * a.mean((0, 1)) / np.maximum(low, 1e-4)


def drift(a):
    m = a.mean(2); q = m.shape[0] // 8; r = [m[i * q:(i + 1) * q].mean() for i in range(8)]; c = [m[:, i * q:(i + 1) * q].mean() for i in range(8)]
    return round((max(r) - min(r)) / m.mean(), 3), round((max(c) - min(c)) / m.mean(), 3)


for n in sys.argv[1:]:
    f = f'public/assets/tex/{n}.webp'; a = np.asarray(Image.open(f).convert('RGB')).astype(np.float64) / 255
    lin = a ** 2.2; b = flat(lin, a.shape[0] / 14)
    print(n, 'drift down, across before', drift(lin), 'after', drift(b))
    if '--dry' not in sys.argv: Image.fromarray((np.clip(b, 0, 1) ** (1 / 2.2) * 255 + .5).astype(np.uint8)).save(f, quality=88, method=6)
