"""Makes a painting of the app from an old miniature page that is in the public domain.

    python3 pages.py ant boat      reads pages/ant.json …, writes out/ant.png …

A recipe (pages/ID.json):
  "page"    title of the file on Wikimedia Commons ("File:….jpg"); it is downloaded once to download/
            or, from the site of a museum, the name of the picture kept next to the recipe ("ID-page.webp")
  "crop"    [x0, y0, x1, y1] in pixels of that file: the part that fills the frame (the height follows from the width and the border)
  "panel"   the verse, only on a new picture ("painted"), never on an old page: "tl", "tr", "bl", "br", [x, y] as parts of the frame, or null for none
  "flip"    true to mirror the picture
  "fresh"   how much the colours are cleaned, 0 to 1 (0.5)
  "out"     [polygon, …] in pixels of the file: parts that go on over the frame into the border
  "cuts"    [{"page", "rect", "bg": [[x, y], …], "no": [polygon, …], "at": [x, y], "scale", "flip"}, …]: figures cut out of a page; "at" is
            where the middle of their feet stands on the finished 1000 x 1400 page, "bg" are points of the ground around them,
            "keep": polygon takes exactly that outline instead of looking for it
  "heal"    [[x0, y0, x1, y1], …] in pixels of the file: text or damage to fill in from around it
  "flakes"  [polygon, …]: even areas with lost paint; light spots in them are filled in
  "patch"   [[x0, y0, x1, y1, dx, dy], …]: covers this place with the piece of the same page that lies dx, dy away
  "restored" {"file", "crop", "areas": [polygon, …], "note"}: a restored copy of that crop, kept next to the recipe; only these areas are taken from it
             (all of it without "areas"); "keep": [polygon, …] are parts inside them that stay the old painting, "light": only what is
             lighter than this there (for people on a blackened ground)
  "painted"  true: "page" is no old page but a new picture that lies next to the recipe

  "border"  the painted border round the picture: the name of a file in pages/borders/ ("medallions", "green", "grey", "lapis", "rose" or "plain")
"""
import fcntl
import json
import re
import subprocess
import sys
import time
import urllib.parse
import urllib.request
from pathlib import Path

import cv2
import numpy as np

from panel import panel_svg

HERE = Path(__file__).parent
STORE = HERE / "download"
UA = {"User-Agent": "miniature-search/1.0 (python-urllib)"}
WIDTHS = (960, 1280, 1920, 3840)  # Wikimedia serves pictures in these widths; others are refused (mediawiki.org/wiki/Common_thumbnail_sizes)
WINDOWS = {  # the empty middle of each border, in pixels of its file
    "medallions": (122, 144, 902, 1391),
    "green": (74, 72, 901, 1465),
    "grey": (75, 88, 949, 1449),
    "lapis": (67, 68, 957, 1468),
    "rose": (65, 89, 959, 1446),
    "plain": (83, 83, 938, 1452),
}
X0, Y, W, S = 97, 112, 806, 2  # where the picture stands while it is made, its width, and how many pixels a point has


def fetch(title):
    """The page as a file; one download at a time, with a pause, as Wikimedia asks."""
    STORE.mkdir(exist_ok=True)
    path = STORE / (re.sub(r"[^A-Za-z0-9]+", "-", title.removeprefix("File:"))[:90] + ".img")
    if path.exists() and path.stat().st_size:
        return path
    with open(STORE / ".lock", "w") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        if path.exists() and path.stat().st_size:
            return path
        ask, info = WIDTHS[-1], None
        for tries, pause in enumerate((10, 30, 60, 0)):
            try:
                q = urllib.parse.urlencode({"action": "query", "format": "json", "titles": title, "prop": "imageinfo", "iiprop": "url|size", "iiurlwidth": ask})
                info = next(iter(json.load(urllib.request.urlopen(urllib.request.Request("https://commons.wikimedia.org/w/api.php?" + q, headers=UA), timeout=40))["query"]["pages"].values()))["imageinfo"][0]
                time.sleep(1)
                # "thumburl" is the file itself when that is not wider than what is asked for
                data = urllib.request.urlopen(urllib.request.Request(info["thumburl"], headers=UA), timeout=180).read()
                part = path.with_suffix(".part")
                part.write_bytes(data)
                im = cv2.imread(str(part))
                if im is None:
                    raise OSError("the answer is no picture")
                width = min(info["width"], WIDTHS[-1])  # the recipes count in pixels of this size
                if im.shape[1] != width:
                    print(f"  only {im.shape[1]} px wide instead of {width}, enlarged: {title}", file=sys.stderr)
                    im = cv2.resize(im, (width, round(info["height"] * width / info["width"])), interpolation=cv2.INTER_CUBIC)
                    part.write_bytes(cv2.imencode(".jpg", im, [cv2.IMWRITE_JPEG_QUALITY, 95])[1].tobytes())
                part.rename(path)
                time.sleep(5)
                return path
            except OSError as e:
                if not pause:
                    break
                after = getattr(e, "headers", None) and e.headers.get("Retry-After") or ""
                pause = max(pause, int(after) if after.isdigit() else 0)
                print(f"  waiting {pause} s:", e, file=sys.stderr)
                time.sleep(pause)
                if tries == 2 and getattr(e, "code", 0) == 429 and info:  # the file itself stays refused: the widest smaller size that is always served
                    ask = max((w for w in WIDTHS if w < info["width"]), default=ask)
    raise SystemExit(f"could not download {title}")


def read(title):
    im = cv2.imread(str(fetch(title) if title.startswith("File:") else HERE / "pages" / title))
    assert im is not None, title
    return im


def heal(im, boxes):
    for x0, y0, x1, y1 in boxes:
        m = np.zeros(im.shape[:2], np.uint8)
        m[y0:y1, x0:x1] = 255
        a, b, c, d = max(0, x0 - 60), max(0, y0 - 60), x1 + 60, y1 + 60
        im[b:d, a:c] = cv2.inpaint(im[b:d, a:c], m[b:d, a:c], 7, cv2.INPAINT_TELEA)
    return im


def flakes(im, areas):
    """Lost paint in an even area: light flakes get the colour around them, with the grain of the old paint."""
    for poly in areas:
        p = np.array(poly)
        (a, b), (c, d) = np.maximum(p.min(0) - 40, 0), p.max(0) + 40
        part = im[b:d, a:c]
        inside = np.zeros(part.shape[:2], np.uint8)
        cv2.fillPoly(inside, [p - [a, b]], 255)
        calm = cv2.merge([cv2.medianBlur(x, 71) for x in cv2.split(part)])
        light = part.max(2).astype(int) - calm.max(2)
        m = cv2.dilate(((light > 20) & (inside > 0)).astype(np.uint8) * 255, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7)))
        m = cv2.GaussianBlur(m, (5, 5), 0)[..., None] / 255
        grain = np.random.default_rng(1).normal(0, 1, part.shape[:2]).astype(np.float32)
        new = calm + cv2.GaussianBlur(grain, (3, 3), 0)[..., None] * 9
        im[b:d, a:c] = np.clip(part * (1 - m) + new * m, 0, 255).astype(np.uint8)
    return im


def patch(im, places):
    for x0, y0, x1, y1, dx, dy in places:
        piece = im[y0 + dy:y1 + dy, x0 + dx:x1 + dx].copy()
        m = np.zeros(piece.shape[:2], np.uint8)
        cv2.ellipse(m, ((x1 - x0) // 2, (y1 - y0) // 2), ((x1 - x0) // 2 - 3, (y1 - y0) // 2 - 3), 0, 0, 360, 255, -1)
        im = cv2.seamlessClone(piece, im, m, ((x0 + x1) // 2, (y0 + y1) // 2), cv2.NORMAL_CLONE)
    return im


def restored(im, crop, r):
    """Puts the lost parts of a page back from a restored copy; everything else stays the old painting."""
    x0, y0, x1, _ = r.get("crop", crop)
    copy = cv2.imread(str(HERE / "pages" / r["file"]))
    k = (x1 - x0) / copy.shape[1]
    copy = scaled(copy, k)[:im.shape[0] - y0, :x1 - x0]
    m = np.zeros(copy.shape[:2], np.uint8)
    if "areas" in r:
        cv2.fillPoly(m, [np.array(p) - [x0, y0] for p in r["areas"]], 255)
        m = cv2.GaussianBlur(m, (31, 31), 0)
    else:
        m[:] = 255
    if "keep" in r:
        old = np.zeros_like(m)
        cv2.fillPoly(old, [np.array(p) - [x0, y0] for p in r["keep"]], 255)
        if "light" in r:
            old[im[y0:y0 + m.shape[0], x0:x1].max(2) < r["light"]] = 0
        m = np.minimum(m, 255 - cv2.GaussianBlur(old, (5, 5), 0))
    paste(im, copy, m, x0, y0)
    return im


def fresh(im, k):
    """Takes away some of the yellow and grey of age: whiter whites, darker ink, clearer colours."""
    if not k:
        return im
    lab = cv2.cvtColor(im, cv2.COLOR_BGR2LAB).astype(np.float32)
    lo, hi = np.percentile(lab[..., 0], (1, 99))
    l = np.clip((lab[..., 0] - lo) / max(1, hi - lo), 0, 1) * 238 + 8
    lab[..., 0] += (l - lab[..., 0]) * k
    lab[..., 2] -= 6 * k * (lab[..., 0] / 255)
    for c in (1, 2):
        lab[..., c] = 128 + (lab[..., c] - 128) * (1 + .3 * k)
    return cv2.cvtColor(np.clip(lab, 0, 255).astype(np.uint8), cv2.COLOR_LAB2BGR)


def paste(dst, im, a, x, y):
    h, w = im.shape[:2]
    x0, y0, x1, y1 = max(0, x), max(0, y), min(dst.shape[1], x + w), min(dst.shape[0], y + h)
    if x1 <= x0 or y1 <= y0:
        return
    q = a[y0 - y:y1 - y, x0 - x:x1 - x, None] / 255
    dst[y0:y1, x0:x1] = (im[y0 - y:y1 - y, x0 - x:x1 - x] * q + dst[y0:y1, x0:x1] * (1 - q)).astype(np.uint8)


def add(page, beyond, im, a, x, y):
    """Lays a part on the picture, and keeps it (colours, then how much it covers) for the border as well."""
    paste(page, im, a, x, y)
    paste(beyond[0], im, (a > 8).astype(np.uint8) * 255, x, y)
    cover = np.zeros_like(beyond[1])[..., None]
    paste(cover, np.full((*a.shape, 1), 255, np.uint8), a, x, y)
    np.maximum(beyond[1], cover[..., 0], out=beyond[1])


def scaled(im, k):
    return cv2.resize(im, None, fx=k, fy=k, interpolation=cv2.INTER_CUBIC if k > 1 else cv2.INTER_AREA)


def cut(page, rect, bg=(), no=(), keep=None):
    """A figure without its ground: the picture and how much of each point belongs to it."""
    x0, y0, x1, y1 = rect
    im = page[y0:y1, x0:x1].copy()
    if keep:
        m = np.zeros(im.shape[:2], np.uint8)
        cv2.fillPoly(m, [np.array(keep) - [x0, y0]], 255, cv2.LINE_AA)
        return im, cv2.GaussianBlur(m, (3, 3), 0)
    m = np.full(im.shape[:2], cv2.GC_PR_FGD, np.uint8)
    lab = cv2.cvtColor(cv2.GaussianBlur(page, (5, 5), 0), cv2.COLOR_BGR2LAB).astype(int)
    for x, y in bg:
        ref = np.median(lab[y - 4:y + 5, x - 4:x + 5].reshape(-1, 3), 0)
        d = abs(lab[y0:y1, x0:x1] - ref)
        m[(d[..., 0] < 24) & (d[..., 1] < 9) & (d[..., 2] < 10)] = cv2.GC_PR_BGD
    m[:3] = m[-3:] = m[:, :3] = m[:, -3:] = cv2.GC_BGD
    for p in no:
        cv2.fillPoly(m, [np.array(p) - [x0, y0]], cv2.GC_BGD)
    cv2.grabCut(im, m, None, np.zeros((1, 65)), np.zeros((1, 65)), 5, cv2.GC_INIT_WITH_MASK)
    k = ((m == 1) | (m == 3)).astype(np.uint8)
    n, l, s, _ = cv2.connectedComponentsWithStats(k)
    k = (l == 1 + np.argmax(s[1:, 4])).astype(np.uint8)
    n, l, s, _ = cv2.connectedComponentsWithStats(1 - k)
    for i in range(1, n):
        if s[i, 4] < 260:
            k[l == i] = 1
    return im, cv2.GaussianBlur(k * 255, (3, 3), 0)


def verse(sid, place, H):
    """The panel with the verse, with transparent surroundings."""
    (HERE / f"out/{sid}-panel.svg").write_text(panel_svg(sid, place, (X0, Y, W, H)))
    subprocess.run(["node", "render.mjs", f"{sid}-panel"], cwd=HERE, check=True)
    panel = cv2.imread(str(HERE / f"out/{sid}-panel.png"), -1)
    for ext in ("svg", "png"):
        (HERE / f"out/{sid}-panel.{ext}").unlink()
    return panel


def frame(name):
    """The border, and its window on the finished page."""
    border = cv2.imread(str(HERE / f"pages/borders/{name}.webp"))
    kx, ky = 1000 * S / border.shape[1], 1400 * S / border.shape[0]
    return cv2.resize(border, (1000 * S, 1400 * S), interpolation=cv2.INTER_CUBIC), [round(v * k) for v, k in zip(WINDOWS[name], (kx, ky, kx, ky))]


def illuminated(page, outside, over, border, H):
    """Puts the picture into its border; what lies outside of the frame in "outside" goes on over the border."""
    out, (x0, y0, x1, y1) = border
    out[y0:y1, x0:x1] = cv2.resize(page[Y * S:(Y + H) * S, X0 * S:(X0 + W) * S], (x1 - x0, y1 - y0), interpolation=cv2.INTER_AREA)
    cv2.rectangle(out, (x0, y0), (x1, y1), (32, 40, 60), 2)
    over[Y * S + 3:(Y + H) * S - 3, X0 * S + 3:(X0 + W) * S - 3] = 0
    if over.any():
        a, b = (x1 - x0) / (W * S), (y1 - y0) / (H * S)
        place = np.array([[a, 0, x0 - X0 * S * a], [0, b, y0 - Y * S * b]])
        size = (1000 * S, 1400 * S)
        paste(out, cv2.warpAffine(outside, place, size, flags=cv2.INTER_LINEAR), cv2.warpAffine(over, place, size), 0, 0)
    return out


def make(sid):
    r = json.loads((HERE / f"pages/{sid}.json").read_text())
    page = np.zeros((1400 * S, 1000 * S, 3), np.uint8)
    beyond = page.copy(), page[..., 0].copy()
    border = frame(r["border"])
    x0, y0, x1, y1 = border[1]
    H = round(W * (y1 - y0) / (x1 - x0))  # as high as the window asks
    src = flakes(patch(heal(read(r["page"]), r.get("heal", ())), r.get("patch", ())), r.get("flakes", ()))
    src = fresh(src, r.get("fresh", .5))
    if "restored" in r:
        src = restored(src, r["crop"], r["restored"])
    x0, y0, x1, _ = r["crop"]
    k = W * S / (x1 - x0)
    X, w, h = X0 * S, W * S, H * S
    need = round(h / k)
    if y0 + need > src.shape[0] or x1 > src.shape[1] or min(x0, y0) < 0:
        raise SystemExit(f"{sid}: the crop needs {need} pixels of height from {y0}, the file is {src.shape[1]} x {src.shape[0]}")
    art = cv2.resize(src[y0:y0 + need, x0:x1], (w, h), interpolation=cv2.INTER_CUBIC if k > 1 else cv2.INTER_AREA)
    page[Y * S:Y * S + h, X:X + w] = art[:, ::-1] if r.get("flip") else art
    for poly in r.get("out", ()):
        p = np.array(poly)
        a, b = np.maximum(p.min(0) - 3, 0)
        c, d = p.max(0) + 3
        m = np.zeros((min(d, src.shape[0]) - b, min(c, src.shape[1]) - a), np.uint8)
        cv2.fillPoly(m, [p - [a, b]], 255, cv2.LINE_AA)
        im, m = scaled(src[b:d, a:c], k), scaled(cv2.GaussianBlur(m, (3, 3), 0), k)
        left = X + round((a - x0) * k)
        if r.get("flip"):
            im, m, left = im[:, ::-1], m[:, ::-1], 2 * X + w - left - im.shape[1]
        add(page, beyond, im, m, left, Y * S + round((b - y0) * k))
    for c in r.get("cuts", ()):
        im, m = cut(fresh(read(c["page"]), r.get("fresh", .5)), c["rect"], c.get("bg", ()), c.get("no", ()), c.get("keep"))
        if c.get("flip"):
            im, m = im[:, ::-1], m[:, ::-1]
        im, m = scaled(im, c.get("scale", 1)), scaled(m, c.get("scale", 1))
        ys, xs = np.where(m > 90)
        add(page, beyond, im, m, round(c["at"][0] * S - (xs.min() + xs.max()) / 2), round(c["at"][1] * S - ys.max()))
    if r.get("painted") and r.get("panel"):  # nothing of ours is written on an old page
        panel = verse(sid, r["panel"], H)
        paste(page, panel[..., :3], panel[..., 3], 0, 0)
    page = illuminated(page, *beyond, border, H)
    cv2.imwrite(str(HERE / f"out/{sid}.png"), page)
    cv2.imwrite(str(HERE / f"out/{sid}-small.jpg"), cv2.resize(page, (800, 1120), interpolation=cv2.INTER_AREA))
    print(sid, f"scale {k:.2f}")


if __name__ == "__main__":
    for name in sys.argv[1:]:
        make(name)
