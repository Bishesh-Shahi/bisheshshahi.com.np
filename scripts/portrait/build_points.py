"""
Photo -> portrait point cloud for the hero.

Reads private/portrait-source.jpg (git-ignored, never published) and writes:
  public/hero/portrait.bin   the only thing that ships: N points (x, y, z, luma) as int16
  private/portrait-preview.png  a quick render to check the likeness (not committed)

No ML model needed: the background is a plain grey wall, so a hand-traced head outline
(cropped at the neck, no shoulders) combined with colour rules separates face and hair cleanly.

Usage:  python scripts/portrait/build_points.py [--count 5200] [--seed 7]
"""
import argparse
import struct
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / 'private' / 'portrait-source.jpg'
OUT = ROOT / 'public' / 'hero' / 'portrait.bin'
PREVIEW = ROOT / 'private' / 'portrait-preview.png'

# Head outline traced on a 500px-wide preview of the source photo (scaled to full size below).
# Cropped just under the chin so no shoulders/chest are included.
OUTLINE_500 = [
    (250, 32), (300, 40), (335, 60), (360, 90), (372, 120), (368, 150), (355, 180), (338, 195),
    (337, 230), (328, 262), (310, 300), (302, 318), (298, 350), (294, 376), (204, 376), (199, 350), (193, 320), (180, 300),
    (165, 265), (155, 232), (152, 200), (140, 180), (128, 150), (127, 115), (140, 85), (170, 58), (205, 40),
]
CROP_500 = (118, 22, 382, 378)  # x0, y0, x1, y1


def build_mask(img: Image.Image) -> np.ndarray:
    w, h = img.size
    k = w / 500
    poly = Image.new('L', (w, h), 0)
    ImageDraw.Draw(poly).polygon([(x * k, y * k) for x, y in OUTLINE_500], fill=255)
    poly = np.asarray(poly) > 0

    rgb = np.asarray(img).astype(np.float32) / 255
    mx, mn = rgb.max(axis=2), rgb.min(axis=2)
    sat = np.where(mx > 0, (mx - mn) / np.maximum(mx, 1e-6), 0)
    lum = 0.2126 * rgb[..., 0] + 0.7152 * rgb[..., 1] + 0.0722 * rgb[..., 2]
    # grey wall: low saturation and fairly bright. Face/hair: saturated skin or dark hair.
    subject = (sat > 0.10) | (lum < 0.42)
    mask = poly & subject
    mask = ndimage.binary_closing(mask, iterations=int(6 * k))
    mask = ndimage.binary_fill_holes(mask)
    mask = ndimage.binary_opening(mask, iterations=int(2 * k))
    # keep the largest blob
    lab, n = ndimage.label(mask)
    if n > 1:
        sizes = ndimage.sum(mask, lab, range(1, n + 1))
        mask = lab == (1 + int(np.argmax(sizes)))
    return mask


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument('--count', type=int, default=9400)
    ap.add_argument('--seed', type=int, default=7)
    args = ap.parse_args()
    rng = np.random.default_rng(args.seed)

    img = Image.open(SRC).convert('RGB')
    w, h = img.size
    k = w / 500
    mask = build_mask(img)

    # Tone: smooth skin (fine noise removed) but keep features (brows, eyes, nose, lips),
    # which live at a medium scale. detail = medium blur - large blur, added back to a smooth base.
    lum0 = np.asarray(img.convert('L')).astype(np.float32) / 255
    large = ndimage.gaussian_filter(lum0, sigma=16 * k)
    # skin: smooth base + medium-scale features
    skin_base = ndimage.gaussian_filter(lum0, sigma=3.2 * k)
    skin = skin_base + 1.6 * (skin_base - large)
    # hair: keep the curl texture (light blur only, stronger local contrast)
    hair_base = ndimage.gaussian_filter(lum0, sigma=1.2 * k)
    hair = hair_base + 2.0 * (hair_base - ndimage.gaussian_filter(lum0, sigma=6 * k))
    # soft hair/skin matte from darkness (hair is much darker than skin in this photo)
    hair_w = np.clip((0.33 - ndimage.gaussian_filter(lum0, sigma=5 * k)) / 0.12, 0, 1)
    lum = hair_w * hair + (1 - hair_w) * skin
    lo, hi = np.percentile(lum[mask], [3, 98])
    lum = np.clip((lum - lo) / (hi - lo), 0, 1) ** 1.05

    x0, y0, x1, y1 = (int(v * k) for v in CROP_500)
    area = mask[y0:y1, x0:x1].sum()
    step = np.sqrt(area / args.count)

    pts = []
    ys = np.arange(y0, y1, step)
    xs = np.arange(x0, x1, step)
    for gy in ys:
        for gx in xs:
            px = gx + (rng.random() - 0.5) * step * 0.45
            py = gy + (rng.random() - 0.5) * step * 0.45
            ix, iy = int(px), int(py)
            if 0 <= ix < w and 0 <= iy < h and mask[iy, ix]:
                # sculpted-bust falloff: thin out the neck below the jaw line
                fade_start, fade_end = 342 * k, 376 * k
                if py > fade_start and rng.random() < (py - fade_start) / (fade_end - fade_start):
                    continue
                pts.append((px, py, lum[iy, ix]))
    pts = np.array(pts, dtype=np.float32)

    # normalise to a box centred on 0: height spans [-0.5, 0.5]
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    scale = (y1 - y0)
    nx = (pts[:, 0] - cx) / scale
    ny = -(pts[:, 1] - cy) / scale
    # relief: ellipsoid head shape + a little luminance (highlights come forward)
    rx = (x1 - x0) / scale * 0.5
    shape = np.sqrt(np.clip(1 - (nx / rx) ** 2, 0, 1))
    nz = shape * 0.18 + (pts[:, 2] - 0.5) * 0.05
    luma = pts[:, 2]

    data = np.stack([nx, ny, nz, luma], axis=1)
    q = np.clip(np.round(data * 32767), -32768, 32767).astype('<i2')
    OUT.parent.mkdir(parents=True, exist_ok=True)
    with open(OUT, 'wb') as f:
        f.write(b'BSP1')
        f.write(struct.pack('<I', len(q)))
        f.write(q.tobytes())

    # caption counts: duplicates are 20% extra (must match buildStages' dupRatio in src/scripts/hero/points.ts)
    import json, math
    gold = len(q)
    counts = {'bronze': gold + math.floor(gold * 0.2 + 0.5), 'silver': gold, 'gold': gold}
    (ROOT / 'src' / 'data' / 'hero-counts.json').write_text(json.dumps(counts) + chr(10), encoding='utf8')

    # preview render (gold-ish blocks on paper), sized like the hero box
    pw, ph = 800, 880
    prev = Image.new('RGB', (pw, ph), (250, 248, 244))
    d = ImageDraw.Draw(prev)
    s = ph * 0.92
    for x, y, _, l in data:
        r = 1.4 + 2.4 * (1 - l)
        c = (int(70 + 170 * l), int(45 + 140 * l), int(10 + 60 * l))
        X, Y = pw / 2 + x * s, ph / 2 - y * s
        d.rectangle([X - r, Y - r, X + r, Y + r], fill=c)
    prev.save(PREVIEW)
    print(f'{len(q)} points -> {OUT.relative_to(ROOT)} ({OUT.stat().st_size / 1024:.1f} KB); preview -> {PREVIEW.relative_to(ROOT)}')


if __name__ == '__main__':
    main()
