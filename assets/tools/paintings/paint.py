"""Makes the pictures and icons of the app and saves them in web/img and web/icons.

    python3 paint.py                 all pictures (several minutes)
    python3 paint.py boat candle     only these stories (also: hero, leaves, icon, maskable, mark)

pages.py makes the pictures from the recipes in pages/, pages/hero.py the one of the first page; the icons come from pages/icon-painted.webp.

Needs Python 3 with Pillow 11.3 or newer and opencv-python, and `npm ci && npx playwright install chromium` in assets/.
"""
import os
import subprocess
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

HERE = Path(__file__).resolve().parent
WEB = HERE.parents[2] / "web"
OUT = HERE / "out"
OUT.mkdir(exist_ok=True)

BORDERS = ("medallions", "green", "grey", "lapis", "rose", "plain")  # "leaves": the borders alone, for the stories that have no painting yet
ICONS = {"icon": (512, 192), "maskable": (512,), "mark": (96,)}  # the sizes they are saved in


def icon(name):
    """Saadi with a rose. "maskable" has more room around him, for phones that cut the icon into a circle; "mark" is round, for the top of the page."""
    from PIL import Image, ImageDraw
    head = Image.open(HERE / "pages" / "icon-painted.webp").convert("RGB")
    n = head.width
    if name == "maskable":
        small = round(n * .9)
        page = Image.new("RGB", (n, n), head.crop((0, 0, n // 3, n // 20)).resize((1, 1), Image.BOX).getpixel((0, 0)))
        soft = Image.new("L", (small, small), 255)  # the painted ground fades into the plain one
        for i in range(n // 20):
            ImageDraw.Draw(soft).rectangle((i, i, small, small), fill=round(255 * i / (n // 20)))
        page.paste(head.resize((small, small), Image.LANCZOS), (n - small, n - small), soft)
        return page
    if name == "mark":
        page = Image.new("RGB", (n, n), "#101f52")
        part = head.crop([round(v * n) for v in (.07, .03, .93, .89)]).resize((n, n), Image.LANCZOS)
        ring, hole = (Image.new("L", (n, n)) for _ in range(2))
        ImageDraw.Draw(ring).ellipse((n * .01, n * .01, n * .99, n * .99), fill=255)
        ImageDraw.Draw(hole).ellipse((n * .045, n * .045, n * .955, n * .955), fill=255)
        page.paste("#d9a93a", mask=ring)
        page.paste(part, mask=hole)
        return page
    return head


def save(name):
    from PIL import Image
    if name in ICONS:
        picture = icon(name)
        for size in ICONS[name]:
            picture.resize((size, size), Image.LANCZOS).save(WEB / "icons" / f"{name}-{size}.png", optimize=True)
        return
    if name == "leaves":
        for border in BORDERS:
            Image.open(HERE / "pages/borders" / f"{border}.webp").convert("RGB").resize((720, 1008), Image.LANCZOS).save(WEB / "img" / f"leaf-{border}.avif", quality=55, speed=4)
        return
    picture = Image.open(OUT / f"{name}.png").convert("RGB")
    whole = (0, 0, *picture.size)
    sizes = [("", 1000, 1400, 56, whole), ("-small", 440, 616, 52, whole)]
    if name == "hero":  # phones show only the part with the people
        sizes = [("", 2200, 949, 58, whole), ("-small", 1200, 800, 54, (picture.width - picture.height * 3 // 2, 0, *picture.size))]
    for end, width, height, quality, part in sizes:
        part_file = OUT / f"{name}{end}.avif"  # moved when it is complete, so that a save that is cut off leaves the old picture
        picture.resize((width, height), Image.LANCZOS, box=part).save(part_file, quality=quality, speed=5, subsampling="4:4:4", advanced={"tune-content": "screen"})  # fine patterns
        part_file.replace(WEB / "img" / f"{name}{end}.avif")


if __name__ == "__main__":
    recipes = [p.stem for p in (HERE / "pages").glob("*.json") if p.stem != "hero-credit"]
    every = list(dict.fromkeys(["hero", *recipes, "leaves", *ICONS]))
    names = sys.argv[1:] or every
    if unknown := set(names) - set(every):
        sys.exit(f"No such picture: {', '.join(sorted(unknown))}")
    workers = min(4, os.cpu_count() or 1)
    for n in names:
        if n not in ICONS and n != "leaves":
            subprocess.run([sys.executable, *(["pages/hero.py"] if n == "hero" else ["pages.py", n])], cwd=HERE, check=True)
    with ProcessPoolExecutor(workers) as pool:
        list(pool.map(save, names))
    print(f"{len(names)} saved in {WEB / 'img'}")
