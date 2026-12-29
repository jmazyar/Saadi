"""Makes the wide picture of the first page, out/hero.png (2200 x 949), from the paintings of the app.

    python3 pages/hero.py

Right: Saadi at night with his book, the candle and the moth (the story "candle"). The wall behind him goes on to the left as the wall of a
terrace, before the garden of the story "cradle" and a wide night sky, where the title of the app stands.
"""
from pathlib import Path

import cv2
import numpy as np

HERE = Path(__file__).resolve().parent
W, H, LEFT, TOP = 2200, 949, 1176, 400  # LEFT, TOP: where the candle picture lies on the wide one, and its first row there
WALL, FLOOR, TILES = 915, 1132, 1167  # rows of the candle picture: upper edge of the wall, the stone floor, the tiles in front


def painting(name):
    return cv2.imread(str(HERE / f"{name}-painted.webp")).astype(np.float32)


def shape(size, polygon, soft=1.2):
    mask = np.zeros(size[:2], np.uint8)
    cv2.fillPoly(mask, [np.round(np.array(polygon) * 16).astype(np.int32)], 255, cv2.LINE_AA, 4)
    return cv2.GaussianBlur(mask.astype(np.float32) / 255, (0, 0), soft)


def beside_sky(im):
    """How much of each point is not the plain blue of the sky."""
    far = np.abs(cv2.GaussianBlur(im, (3, 3), 0) - (150, 36, 4)).max(2)
    return np.clip((far - 26) / 34, 0, 1)


def lay(page, im, mask, x, y, scale=1.0):
    if scale != 1:
        how = cv2.INTER_AREA if scale < 1 else cv2.INTER_CUBIC
        im, mask = (cv2.resize(v, None, fx=scale, fy=scale, interpolation=how) for v in (im, mask))
    x, y = round(x), round(y)
    h, w = im.shape[:2]
    a, b, c, d = max(0, x), max(0, y), min(W, x + w), min(H, y + h)
    part = np.clip(mask[b - y:d - y, a - x:c - x, None], 0, 1)
    page[b:d, a:c] = page[b:d, a:c] * (1 - part) + im[b - y:d - y, a - x:c - x] * part


def sky():
    """Plain sky with the grain of the painted one, a little darker to the left."""
    piece = painting("raindrop")[190:440, 20:260]
    piece = np.clip(piece - cv2.GaussianBlur(piece, (0, 0), 30), -14, 14)
    row = np.hstack([piece, piece[:, ::-1]] * 5)[:, :W]
    grain = np.vstack([row, row[::-1]] * 2)[:H]
    return np.array((148, 37, 5), np.float32) * (.8 + .2 * np.clip(np.arange(W) / 1000, 0, 1))[None, :, None] + grain


def garden(cradle):
    """The palace garden without the people, mirrored."""
    im, mask = cradle[:826, :640].copy(), np.ones((826, 640), np.float32)
    bed = cv2.resize(im[676:826, 402:640], (270, 150), interpolation=cv2.INTER_CUBIC)  # flowers where the mother sits
    lost = shape(im.shape, [(100, 830), (118, 775), (150, 715), (190, 684), (250, 680), (300, 735), (322, 800), (322, 830)], 2)[676:, 60:330, None]
    im[676:, 60:330] = im[676:, 60:330] * (1 - lost) + bed * lost
    mask[:, :] = np.maximum(beside_sky(im), np.arange(826)[:, None] > 480)
    for y, x0, x1 in ((404, 388, 640), (426, 455, 525), (413, 565, 604)):  # the blossoms over the young man
        mask[:y, x0:x1] = 0
    return im[:, ::-1], mask[:, ::-1]


def terrace(candle):
    """One panel of the wall with a strip of flowers, again and again, and the stones before it."""
    unit = np.hstack([candle[WALL:FLOOR, 146:221], candle[WALL:FLOOR, 178:221][:, ::-1]])
    stones = candle[FLOOR:TILES + 1, 2:248]
    row = lambda part: np.hstack([part] * (LEFT // part.shape[1] + 2))[:, -LEFT:]
    return np.vstack([row(unit), row(stones)])


def main():
    candle, cradle, page = painting("candle"), painting("cradle"), sky()
    ground = WALL - TOP

    moon = candle[208:302, 762:842]
    lay(page, moon, beside_sky(moon), 800, 44, 1.1)

    # the garden behind the wall
    k = .67  # small enough to leave the sky before it for the title
    bushes = painting("thief")[424:592, 232:424]
    mask = beside_sky(bushes)
    mask[:70, :142] = 0  # leaves of the plane tree
    lay(page, bushes, mask, LEFT - 640 * k - 122, ground - 99, .62)
    shrub = candle[676:916, 304:480]
    mask = beside_sky(shrub)
    mask[:208, :27] = 0  # the candle
    lay(page, shrub, mask, LEFT - 640 * k - 68, ground - 240 * .66, .66)
    im, mask = garden(cradle)
    lay(page, im, mask, LEFT - 640 * k + 4, ground - 825 * k, k)
    tree = cradle[222:826, 296:410]  # a cypress before the end of the garden
    outline = [(60, 6), (72, 60), (92, 150), (104, 300), (106, 420), (96, 500), (74, 545), (70, 600), (52, 600), (50, 545), (22, 505), (9, 420), (14, 300), (28, 150), (48, 50)]
    green = np.clip((tree[..., 1] - tree[..., 0] - 4) / 12, 0, 1)  # not the hills beside it
    lay(page, tree, shape(tree.shape, outline) * cv2.GaussianBlur(green, (0, 0), .8), LEFT - 640 * k - 38, ground - 602 * .59, .59)

    # the wall, the stones and the tiles with the doves
    wall = terrace(candle)
    page[ground:ground + len(wall), :LEFT] = wall
    y, k, first = TILES - TOP, 1.25, 1390
    floor = cv2.resize(cradle[first:], None, fx=k, fy=k, interpolation=cv2.INTER_CUBIC)[:H - y]
    page[y:, :floor.shape[1]] = floor
    for part in ([(174, 1396), (178, 1372), (185, 1359), (195, 1356), (203, 1361), (210, 1367), (203, 1371), (202, 1396)],
                 [(6, 1396), (12, 1376), (24, 1362), (38, 1361), (52, 1370), (56, 1396)]):
        lay(page, cradle, shape(cradle.shape, part, .7), 0, y - first * k, k)

    # Saadi in his pavilion
    edge = np.vstack([candle[:905, 122:146][:, ::-1], np.hstack([candle[905:, 138:146][:, ::-1], candle[905:, 0:16][:, ::-1]])])
    saadi, mask = np.hstack([edge, candle]), np.ones((1536, 1048), np.float32)
    mask[FLOOR:, :24] = 0
    mask[TILES + 1:] *= 1 - shape((1536, 1048), [(0, TILES), (24 + 91, TILES), (24 + 88, 1172), (24, 1280), (24, 1536), (0, 1536)], .8)[TILES + 1:]
    lay(page, saadi, mask, LEFT - 24, -TOP)
    for x in range(LEFT - 60, LEFT):  # the edge of the carpet goes on in its own direction
        for row in range(1275, TOP + H):
            u, v = x - LEFT + 62, row - 74
            if u + (v - 1172) * .845 > 90 and u >= 0:
                page[row - TOP, x] = candle[v, u]
    dove = [(901, 1347), (908, 1340), (917, 1336), (929, 1341), (937, 1358), (948, 1396), (912, 1396), (910, 1354)]
    lay(page, cradle, shape(cradle.shape, dove, .7), 0, y - first * 1.25, 1.25)
    cv2.imwrite(str(HERE.parent / "out/hero.png"), np.clip(page, 0, 255).astype(np.uint8))


if __name__ == "__main__":
    main()
