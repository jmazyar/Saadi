"""Has Codex paint the stories that have no picture yet, six at a time, until none is left or its allowance is used up.

    python3 codex-all.py [--most N] [ID ...]      all, at most N, or only these stories

What to paint is the line "scene:" of the story in ../text/src/stories. Each picture is kept as pages/ID-painted.webp with a recipe and goes
into the app at once. Run it again to go on. Look at the new pictures: to have one painted again, delete its two files in pages/ and run it again.
"""
import json
import re
import subprocess
import sys
import threading
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

HERE = Path(__file__).resolve().parent
PAGES, STORIES = HERE / "pages", HERE / "../text/src/stories"
ONE = threading.Lock()  # the lists of the app are written by one at a time
spent = threading.Event()  # the allowance is used up
BORDERS = ("lapis", "medallions", "rose", "green", "plain", "grey")


def scenes():
    out = {}
    for path in ("gulistan.txt", "bustan.txt", "other.txt"):
        for part in re.split(r"^## ", (STORIES / path).read_text(), flags=re.M)[1:]:
            if scene := re.search(r"^scene: (.+)$", part, re.M):
                out[part.split("\n")[0].strip()] = scene[1]
    return out


def paint(story, scene, number):
    from PIL import Image
    if spent.is_set():
        return False
    corner = ("left", "right")[number % 2]
    done = subprocess.run(["./codex.sh", story, f"Scene: {scene} The calm upper corner is the {corner} one."], cwd=HERE, capture_output=True, text=True)
    if done.returncode:
        why = done.stdout.strip() or done.stderr.strip()
        if "usage limit" in why:
            spent.set()
        print(f"{story}: {why}", flush=True)
        return False
    picture = Image.open(HERE / "out/codex" / f"{story}.png").convert("RGB")
    if not 1.4 < picture.height / picture.width < 1.6:
        print(f"{story}: not the right shape, {picture.size}", flush=True)
        return False
    picture.save(PAGES / f"{story}-painted.webp", quality=92, method=6)
    recipe = {"page": f"{story}-painted.webp", "painted": True, "crop": [0, 0, *picture.size], "panel": f"t{corner[0]}", "fresh": 0, "border": BORDERS[number % len(BORDERS)]}
    path = PAGES / f"{story}.json"
    path.write_text(json.dumps(recipe, indent=1))
    if subprocess.run([sys.executable, "paint.py", story], cwd=HERE).returncode:
        path.unlink()
        return False
    with ONE:
        subprocess.run([sys.executable, "../text/pictures.py"], cwd=HERE, check=True, stdout=subprocess.DEVNULL)
    return True


if __name__ == "__main__":
    names, most, every = sys.argv[1:], None, scenes()
    if "--most" in names:
        at = names.index("--most")
        most = int(names[at + 1])
        del names[at:at + 2]
    if unknown := set(names) - set(every):
        sys.exit(f"No scene for: {', '.join(sorted(unknown))}")
    left = [(n, s) for n, s in enumerate(every) if (not names or s in names) and not (PAGES / f"{s}.json").exists()]
    print(len(left), "stories without a picture")
    with ThreadPoolExecutor(6) as pool:
        done = sum(pool.map(lambda x: paint(x[1], every[x[1]], x[0]), left[:most]))
    print(done, "painted;", len(left) - done, "left." + (" The allowance is used up: run it again later to go on." if spent.is_set() else ""))
