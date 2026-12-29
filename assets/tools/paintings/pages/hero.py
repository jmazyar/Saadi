"""Makes the wide picture of the first page, out/hero.png (2200 x 949), from two old pages in the public domain.

    python3 pages/hero.py

Right: Saadi talks with a young friend in a garden by night (Herat, 1427), with the lost paint of the carpet and the robes filled in.
Left: the blue flower border of an album page, quiet at the top, where the title of the app stands.
"""
import sys
from pathlib import Path

import cv2
import numpy as np

sys.path.insert(0, str(Path(__file__).parent.parent))
from pages import HERE, fresh, read

GARDEN = "File:The poet Sa'di converses by night with a young friend in a garden. Miniature from Gulistan Sa'di. Herat, 1427. Chester Beatty Library, Dublin. f.3r.jpg"
BORDER = "File:Quatrain in nastaliq signed by Ali (Museum of Islamic Art, Ident. No. I 4598, fol. 07 verso).jpg"
W, H, SPLIT, STRIP = 2200, 949, 846, 66


def area(im, poly):
    m = np.zeros(im.shape[:2], np.uint8)
    cv2.fillPoly(m, [np.array(poly)], 255)
    return m > 0


def grow(m, n):
    return cv2.dilate(m.astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (n, n))) > 0


def blend(im, new, m):
    a = cv2.GaussianBlur(m.astype(np.float32), (5, 5), 0)[..., None]
    return np.clip(im * (1 - a) + new * a, 0, 255).astype(np.uint8)


def pale(im):
    """Bare paper: light and hardly coloured, unlike the gold lines."""
    return (im[..., 0] > 92) & (im[..., 1] > 105) & (im[..., 2] > 130)


def weave(im, poly, step, times):
    """Bare places in a pattern that repeats get the same place of another repeat."""
    lost = grow(pale(im), 7)
    todo, new = lost & area(im, poly), im.copy()
    done = np.zeros_like(todo)
    for n in times:
        t = np.float32([[1, 0, -round(step[0] * n)], [0, 1, -round(step[1] * n)]])
        size = im.shape[1], im.shape[0]
        there = cv2.warpAffine(im, t, size)
        bad = cv2.warpAffine((lost | ~area(im, poly)).astype(np.uint8), t, size, borderValue=1) > 0
        use = todo & ~done & ~bad
        new[use] = there[use]
        done |= use
    return blend(im, plain(new, todo & ~done), todo)


def plain(im, m, wide=41):
    """Fills even paint from around it, with the grain of the old paint."""
    keep = (~m).astype(np.float32)
    s = cv2.GaussianBlur(keep, (0, 0), wide / 4) + 1e-4
    calm = cv2.GaussianBlur(im * keep[..., None], (0, 0), wide / 4) / s[..., None]
    grain = cv2.GaussianBlur(np.random.default_rng(1).normal(0, 1, m.shape).astype(np.float32), (3, 3), 0)[..., None] * 9
    out = im.copy()
    out[m] = np.clip(calm + grain, 0, 255).astype(np.uint8)[m]
    return out


def cloth(im, poly, test, wide=61, hands=(), like=None):
    inside = area(im, poly)
    for h in hands:
        inside &= ~area(im, h)
    m = grow(test(im) & inside, 7) & inside
    # colours of the neighbours outside the cloth must not run in
    part = plain(im, m | ~inside | (~like(im) if like else False), wide)
    return blend(im, part, m)


def garden():
    im = read(GARDEN)
    # the brown border of the carpet: below, left, above; then its lower gold line
    im = weave(im, [(454, 1674), (575, 1620), (1296, 1703), (1326, 1690), (1341, 1640), (1341, 1794)], (68, 9.4), (-1, -2, -3, -4, -5, -6, -7, -8, 1, 2, 3))
    im = weave(im, [(642, 1254), (712, 1262), (708, 1345), (640, 1500), (575, 1625), (456, 1672), (536, 1460), (588, 1387)], (-32, 60), (1, 2, 3, 4, 5, -1, -2, -3))
    im = weave(im, [(852, 1278), (1078, 1308), (1040, 1386), (855, 1364)], (68, 8), (1, 2, -1, -2, 3, -3))
    im = weave(im, [(454, 1674), (1341, 1793), (1341, 1814), (430, 1692)], (68, 9.4), (-1, -2, -3, -4, -5))
    tan = lambda p: (p[..., 2] > 105) & (p[..., 0] > 62)
    green = [(712, 1262), (764, 1236), (770, 1290), (803, 1328), (826, 1300), (832, 1256), (849, 1262), (852, 1370), (880, 1440), (935, 1510), (925, 1545), (850, 1568), (710, 1562), (706, 1400)]
    im = cloth(im, green, tan, like=lambda p: p[..., 1] > p[..., 2], hands=[[(792, 1476), (815, 1474), (850, 1520), (850, 1545), (826, 1545), (790, 1520)], [(886, 1474), (912, 1476), (944, 1512), (944, 1530), (915, 1525), (888, 1495)]])
    red = [(1095, 1238), (1134, 1284), (1163, 1268), (1168, 1342), (1186, 1470), (1178, 1512), (1140, 1540), (1045, 1528), (1022, 1490), (1022, 1475), (1046, 1400), (1048, 1340), (1076, 1300)]
    im = cloth(im, red, lambda p: (p[..., 2] > 118) | (p[..., 1] > 62))
    im = cloth(im, [(1180, 1228), (1219, 1268), (1238, 1362), (1274, 1488), (1212, 1493), (1178, 1342)], lambda p: p[..., 2] > 62)
    # a rubbed place in the middle of the carpet
    t = np.float32([[1, 0, -13], [0, 1, -153]])
    return blend(im, cv2.warpAffine(im, t, (im.shape[1], im.shape[0])), area(im, [(915, 1402), (1000, 1404), (1028, 1410), (1012, 1462), (1010, 1484), (962, 1488), (925, 1470), (898, 1440)]))


def panel():
    im = read(BORDER)
    k = im.shape[1] / 768
    cut = lambda x0, y0, x1, y1: im[round(y0 * k):round(y1 * k), round(x0 * k):round(x1 * k)]
    w = SPLIT - STRIP
    s = w / (650 * k)
    f = cv2.resize(cut(64, 1043 - H / s / k, 714, 1043), (w, H), interpolation=cv2.INTER_AREA).astype(np.float32)
    # the ground without flowers and without the writing in the middle
    ground = (f.max(2) < 96) & (f[..., 0] > f[..., 2] + 14)
    z = 780 / 650
    x0, y0, x1, y1 = (round(v) for v in ((246 - 64) * z, H - (1043 - 334) * z, (527 - 64) * z, H - (1043 - 764) * z))
    ground[max(0, y0):y1, x0:x1] = False
    g = ground.astype(np.float32)
    blue = cv2.GaussianBlur(f * g[..., None], (0, 0), 70) / (cv2.GaussianBlur(g, (0, 0), 70)[..., None] + 1e-4)
    box = np.zeros((H, w), np.float32)
    box[max(0, y0):y1, x0:x1] = 1
    f += (blue - f) * np.maximum(box, cv2.GaussianBlur(box, (0, 0), 14) * ground)[..., None]
    y = np.linspace(0, 1, H)[:, None, None]
    f = blue + (f - blue) * (.2 + .8 * np.clip((y - .52) / .2, 0, 1)) + np.random.default_rng(2).normal(0, 2, (H, w, 1))
    band = cut(723, 60, 764, 1040)
    b = cv2.resize(band, (STRIP, round(band.shape[0] * STRIP / band.shape[1])), interpolation=cv2.INTER_AREA)[:H]
    b[:, :3] = b[:, -3:] = (40, 120, 170)
    return np.hstack([np.clip(f, 0, 255).astype(np.uint8), b])


def main():
    g = fresh(garden(), .5)
    x1, y0 = 1338, 882
    w = W - SPLIT
    g = cv2.resize(g[y0:y0 + round(H * x1 / w), :x1], (w, H), interpolation=cv2.INTER_CUBIC)
    cv2.imwrite(str(HERE / "out/hero.png"), np.hstack([panel(), g]))


if __name__ == "__main__":
    main()
