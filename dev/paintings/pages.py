"""Makes a painting of the app: a picture, cropped and cleaned, in its painted border.

    python3 pages.py ant boat      reads pages/ant.json …, writes out/ant.png …

A recipe (pages/ID.json):
  "page"     title of the file on Wikimedia Commons ("File:….jpg"); it is downloaded once to download/
             or a file next to the recipe: from the site of a museum ("ID-page.webp"), or a new picture ("ID-painted.webp")
  "crop"     [x0, y0, x1, y1] in pixels of that file: the part that fills the frame (the height follows from the width and the border)
  "fresh"    how much the colours are cleaned, 0 to 1 (0.5)
  "border"   the painted border round the picture: the name of a file in pages/borders/ ("medallions", "green", "grey", "lapis", "rose" or "plain")
  "whole"    true for an old page of which nothing may be cut: the whole crop is shown, and plain paper fills what is left of the window
  "wide"     true for an old page that loses nothing in the wide border of the new pictures; the other old pages have a narrower one
  "credit"   of an old page: title, artist, date, place, licence, url
  "painted"  true for a new picture
  "panel"    the verse, only on a new picture: "tl", "tr", "bl", "br", [x, y] as parts of the frame, or null for none

An old page stays as it was painted: nothing is added to it, moved or repaired.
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
NARROW = .56  # round an old page the borders are drawn this much smaller than they were painted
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


def verse(sid, place, H):
    """The panel with the verse, with transparent surroundings."""
    (HERE / f"out/{sid}-panel.svg").write_text(panel_svg(sid, place, (X0, Y, W, H)))
    subprocess.run(["node", "render.mjs", f"{sid}-panel"], cwd=HERE, check=True)
    panel = cv2.imread(str(HERE / f"out/{sid}-panel.png"), -1)
    for ext in ("svg", "png"):
        (HERE / f"out/{sid}-panel.{ext}").unlink()
    return panel


def frame(name):
    """The border as it was painted, and its window on the finished page."""
    border = cv2.imread(str(HERE / f"pages/borders/{name}.webp"))
    kx, ky = 1000 * S / border.shape[1], 1400 * S / border.shape[0]
    return cv2.resize(border, (1000 * S, 1400 * S), interpolation=cv2.INTER_CUBIC), [round(v * k) for v, k in zip(WINDOWS[name], (kx, ky, kx, ky))]


def narrow(name):
    """The border for an old page: the pattern is made smaller and mirrored in the middle of each side, so that more of the page is seen."""
    border = cv2.imread(str(HERE / f"pages/borders/{name}.webp"))
    h, w = border.shape[:2]
    kx, ky = 1000 * S / w * NARROW, 1400 * S / h * NARROW
    quarter = cv2.resize(border, None, fx=kx, fy=ky, interpolation=cv2.INTER_AREA if kx < 1 else cv2.INTER_CUBIC)[:700 * S, :500 * S]
    half = np.hstack([quarter, quarter[:, ::-1]])
    x0, y0, x1, y1 = WINDOWS[name]
    left, top = round((x0 + w - x1) / 2 * kx), round((y0 + h - y1) / 2 * ky)
    return np.vstack([half, half[::-1]]), (left, top, 1000 * S - left, 1400 * S - top)


def paper(name):
    """The colour of the paper round a whole page: that of its border, or a light one with the dark borders."""
    border = cv2.imread(str(HERE / f"pages/borders/{'rose' if name in ('green', 'lapis') else name}.webp"))
    return np.median(border[:, 4:40].reshape(-1, 3), 0)


def make(sid):
    r = json.loads((HERE / f"pages/{sid}.json").read_text())
    x0, y0, x1, y1 = r["crop"]
    out, (left, top, right, bottom) = (frame if r.get("painted") or r.get("wide") else narrow)(r["border"])
    if r.get("whole"):
        out[top:bottom, left:right] = paper(r["border"])
        cv2.rectangle(out, (left, top), (right, bottom), (32, 40, 60), 2)
        z = min((right - left) / (x1 - x0), (bottom - top) / (y1 - y0))
        w, h = round((x1 - x0) * z), round((y1 - y0) * z)
        left, top = (left + right - w) // 2, (top + bottom - h) // 2
        right, bottom = left + w, top + h
    H = round(W * (bottom - top) / (right - left))  # as high as the window asks
    src = fresh(read(r["page"]), r.get("fresh", .5))
    k = W * S / (x1 - x0)
    need = round(H * S / k)
    if y0 + need > src.shape[0] + 4 or x1 > src.shape[1] or min(x0, y0) < 0:
        raise SystemExit(f"{sid}: the crop needs {need} pixels of height from {y0}, the file is {src.shape[1]} x {src.shape[0]}")
    art = cv2.resize(src[y0:y0 + need, x0:x1], (W * S, H * S), interpolation=cv2.INTER_CUBIC if k > 1 else cv2.INTER_AREA)
    if r.get("painted") and r.get("panel"):  # nothing of ours is written on an old page
        panel = verse(sid, r["panel"], H)
        paste(art, panel[..., :3], panel[..., 3], -X0 * S, -Y * S)
    out[top:bottom, left:right] = cv2.resize(art, (right - left, bottom - top), interpolation=cv2.INTER_AREA)
    cv2.rectangle(out, (left, top), (right, bottom), (32, 40, 60), 2)
    cv2.imwrite(str(HERE / f"out/{sid}.png"), out)
    print(sid, f"scale {k:.2f}")


if __name__ == "__main__":
    for name in sys.argv[1:]:
        make(name)
