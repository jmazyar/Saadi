"""Makes the wide picture of the first page, out/hero.png (2200 x 949), from an old page of the Bustan.

    python3 pages/hero.py

The dervish on his prayer rug beside the ship (the story "mat-on-the-waves"). The painted sea goes on to one side, where the title of the app
stands. A note that somebody wrote on the ship later is taken out. The picture is made for English, with the title on the left;
the app mirrors it for Persian, which shows it the way it was painted.
"""
import json
import sys
from pathlib import Path

import cv2
import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
import pages  # noqa: E402

W, H = 2200, 949
LEFT, TOP, RIGHT, BOTTOM = 60, 2345, 3322, 4815  # the part of the page
SEA = (2760, 2480, 3240, 3180)  # nothing but sea
RUG = (4390, 4730)  # rows where the rug reaches up to the edge
NOTE = (1720, 4130, 2050, 4365)
SOFT = 110  # width of the passage from the old sea to the new one


def without_note(im):
    """Takes the black ink out of the ship."""
    x0, y0, x1, y1 = NOTE
    part = im[y0 - 40:y1 + 40, x0 - 40:x1 + 40]
    ink = np.zeros(part.shape[:2], np.uint8)
    ink[40:-40, 40:-40] = (part[40:-40, 40:-40].max(2) < 135) * 255
    ink = cv2.dilate(ink, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (11, 11)))
    im[y0 - 40:y1 + 40, x0 - 40:x1 + 40] = cv2.inpaint(part, ink, 9, cv2.INPAINT_TELEA)
    return im


def sea(im, k):
    """More of the sea, from small pieces of the old one at random places, so that no pattern shows."""
    x0, y0, x1, y1 = SEA
    old = cv2.resize(im[y0:y1, x0:x1], None, fx=k, fy=k, interpolation=cv2.INTER_AREA).astype(np.float32)
    waves = old - cv2.GaussianBlur(old, (0, 0), 12)
    n, chance = 80, np.random.default_rng(2)
    window = np.outer(np.hanning(n), np.hanning(n)).astype(np.float32)[..., None] + 1e-3
    total, weight = np.zeros((H + n, W + n, 3), np.float32), np.zeros((H + n, W + n, 1), np.float32)
    for y in range(0, H, 26):
        for x in range(0, W, 26):
            u, v = chance.integers(0, waves.shape[0] - n), chance.integers(0, waves.shape[1] - n)
            total[y:y + n, x:x + n] += waves[u:u + n, v:v + n] * window
            weight[y:y + n, x:x + n] += window ** 2
    return np.median(old.reshape(-1, 3), 0) + (total / np.sqrt(weight + 1e-6))[:H, :W] * .8


def main():
    im = without_note(pages.fresh(pages.read(json.loads((HERE / "mat-on-the-waves.json").read_text())["page"]), .4))
    k = H / (BOTTOM - TOP)
    scene = cv2.resize(im[TOP:BOTTOM, LEFT:RIGHT], (round((RIGHT - LEFT) * k), H), interpolation=cv2.INTER_AREA).astype(np.float32)
    page = sea(im, k)
    mask = np.ones(scene.shape[:2], np.float32)
    mask[:, -SOFT:] = np.linspace(1, 0, SOFT)
    a, b = (round((v - TOP) * k) for v in RUG)
    mask[a:b, -SOFT:] = np.arange(SOFT) < SOFT - 14
    mask = cv2.GaussianBlur(mask, (0, 0), 1.2)[..., None]
    w = scene.shape[1]
    page[:, :w] = page[:, :w] * (1 - mask) + scene * mask
    cv2.imwrite(str(HERE.parent / "out/hero.png"), np.clip(page, 0, 255).astype(np.uint8)[:, ::-1])


if __name__ == "__main__":
    main()
