"""Has Codex paint the stories that have no picture yet, one after the other, until none is left or its allowance is used up.

    python3 codex-all.py [--most N] [ID ...]      all, at most N, or only these stories

What to paint is the line "scene:" of the story in ../text/src/stories. Each picture is kept as pages/ID-painted.webp with a recipe and goes
into the app at once. Run it again to go on. Look at the new pictures: to have one painted again, delete its two files in pages/ and run it again.
"""
import json
import re
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
PAGES, STORIES = HERE / "pages", HERE / "../text/src/stories"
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
    corner = ("left", "right")[number % 2]
    done = subprocess.run(["./codex.sh", story, f"Scene: {scene} The calm upper corner is the {corner} one."], cwd=HERE, capture_output=True, text=True)
    if done.returncode:
        print(done.stdout.strip() or done.stderr.strip())
        return False
    picture = Image.open(HERE / "out/codex" / f"{story}.png").convert("RGB")
    picture.save(PAGES / f"{story}-painted.webp", quality=92, method=6)
    recipe = {"page": f"{story}-painted.webp", "painted": True, "crop": [0, 0, *picture.size], "panel": f"t{corner[0]}", "fresh": 0, "border": BORDERS[number % len(BORDERS)]}
    path = PAGES / f"{story}.json"
    path.write_text(json.dumps(recipe, indent=1))
    if subprocess.run([sys.executable, "paint.py", story], cwd=HERE).returncode:
        path.unlink()
        return False
    subprocess.run([sys.executable, "../text/pictures.py"], cwd=HERE, check=True)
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
    for n, story in left[:most]:
        if not paint(story, every[story], n):
            sys.exit("Stopped. Run it again later to go on.")
