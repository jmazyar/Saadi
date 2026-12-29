"""Writes web/data/pictures.json: which old page each picture is from.

    python3 pictures.py [--alts DIR]

It reads the recipes of the pictures (../paintings/pages/ID.json; hero-credit.json is the picture of the first page).
It also writes the list of the later paintings into web/sw.js, for offline use.
"painted" pictures are new ones, made with AI. A story without a recipe is left out: the app shows its verse in a painted border.
--alts DIR also takes the descriptions of the pictures, DIR/ID.json = {"en", "fa"}, into src/stories; run export.py after it.
"""
import json
import re
import sys
from pathlib import Path

HERE = Path(__file__).parent
PAGES, STORIES = HERE / "../paintings/pages", HERE / "src/stories"
FIELDS = ("title", "artist", "date", "place", "licence", "restored", "url")


def credit(c, name):
    """The fields of a credit in one order; what is not known is left out."""
    c = {k: " ".join(str(c[k]).split()) for k in FIELDS if c.get(k)}
    assert {"title", "licence", "url"} <= c.keys() and re.match("https?://", c["url"]), (name, c)
    return c


def pictures(ids):
    out = {}
    for sid in ["hero", *ids]:
        path = PAGES / ("hero-credit.json" if sid == "hero" else f"{sid}.json")
        recipe = json.loads(path.read_text()) if path.exists() else {}
        if sid == "hero" and "credit" not in recipe and "title" in recipe:  # the credit alone
            recipe = {"credit": recipe, "credit_cuts": recipe.get("credit_cuts")}
        if recipe.get("painted"):
            out[sid] = {"painted": True}
        elif recipe.get("credit"):
            out[sid] = credit(recipe["credit"], sid) | {"cuts": [credit(c, sid) for c in recipe.get("credit_cuts") or ()]}
    return out


def take_alts(folder):
    """Puts the new descriptions into the files of the stories."""
    done = 0
    for path in STORIES.glob("*.txt"):
        parts = re.split(r"^(?=## )", path.read_text(), flags=re.M)
        for i, part in enumerate(parts):
            file = folder / f"{part[3:].split(chr(10))[0].strip()}.json"
            if part.startswith("## ") and file.exists():
                for lang, text in json.loads(file.read_text()).items():
                    line = f"{lang}.alt: {' '.join(text.split())}"
                    parts[i], n = re.subn(rf"^{lang}\.alt: .+$", lambda _: line, parts[i], flags=re.M)
                    assert n == 1, (file.name, lang)
                done += 1
        path.write_text("".join(parts))
    print(done, "descriptions taken; now run export.py")


if __name__ == "__main__":
    if "--alts" in sys.argv:
        take_alts(Path(sys.argv[sys.argv.index("--alts") + 1]))
    ids = [i for path in ("gulistan.txt", "bustan.txt", "other.txt") for i in re.findall(r"^## (\S+)", (STORIES / path).read_text(), re.M)]
    found = pictures(ids)
    (HERE / "../../../web/data/pictures.json").write_text(json.dumps(found, ensure_ascii=False, separators=(",", ":")))
    sw = HERE / "../../../web/sw.js"
    code = sw.read_text()
    whole = set(re.findall(r'"([^"]+)"', re.search(r"const STORIES = \[(.*?)\];", code, re.S)[1]))
    later = [i for i in ids if i in found and i not in whole]
    rows = [", ".join(f'"{i}"' for i in later[n:n + 7]) for n in range(0, len(later), 7)]
    sw.write_text(re.sub(r"const LATER = \[.*?\];", lambda _: "const LATER = [\n" + "".join(f"  {r},\n" for r in rows) + "];", code, flags=re.S))
    print(len(found), "credits; without one:", " ".join(i for i in ["hero", *ids] if i not in found) or "none")
