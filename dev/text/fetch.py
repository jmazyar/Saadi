"""Downloads the sources of the books and the dictionary into download/. Run once, before export.py and dictionary.py.

    python3 fetch.py          (a few minutes)

Persian: Ganjoor. English: the Gulistan from the Internet Classics Archive (Edward Rehatsek, 1888), the Bustan from
Project Gutenberg (A. Hart Edwards, 1911). Dictionary: the Moein data set on Hugging Face (CC0).
"""
import json
import re
import time
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

OUT = Path(__file__).parent / "download"
# The other works: chapter of the app -> category at Ganjoor, and which of its own poems ("own": those that stand in no part of it).
WORKS = {"d1": 120, "d2": (119, "own"), "d3": 122, "d4": 144, "d5": 145, "d6": 137, "d7": 138, "d8": 136, "d9": 139, "d10": 140, "d11": 141, "d12": 375, "d13": 143,
         "d14": (135, "own"), "o5": 2113, "o6": 2112, "o7": (118, "own")}
API = "https://api.ganjoor.net/api/ganjoor/"
FILES = {
    "mit.txt": "https://classics.mit.edu/Sadi/gulistan.mb.txt",
    "pg60471.txt": "https://www.gutenberg.org/cache/epub/60471/pg60471.txt",
    "MoeinDictionaryProcessed.jsonl": "https://huggingface.co/datasets/Maani/MoeinPersi-Fa/resolve/main/MoeinDictionaryProcessed.jsonl",
}


def load(url, tries=4):
    for i in range(tries):
        try:
            return urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"}), timeout=60).read()
        except OSError:
            if i == tries - 1:
                raise
            time.sleep(1 + i)


def poem(number):
    data = json.loads(load(f"{API}poem/{number}?catInfo=false&rhymes=false&recitations=false&images=false&songs=false&comments=false&verseDetails=true&navigation=false"))
    return {"title": data["title"], "verses": [{"text": v["text"], "versePosition": v["versePosition"]} for v in data["verses"]]}


def book(number):
    category = lambda n: json.loads(load(f"{API}cat/{n}?poems=true"))["cat"]
    top = category(number)
    parts = ([top] if top["poems"] else []) + [category(c["id"]) for c in top["children"]]
    with ThreadPoolExecutor(4) as pool:
        return [{"title": c["title"], "poems": list(pool.map(poem, [p["id"] for p in c["poems"]]))} for c in parts]


def works():
    """All poems of WORKS, by chapter."""
    def numbers(where):
        number = where[0] if isinstance(where, tuple) else where
        return [p["id"] for p in json.loads(load(f"{API}cat/{number}?poems=true"))["cat"]["poems"]]
    lists = {cid: numbers(where) for cid, where in WORKS.items()}
    with ThreadPoolExecutor(6) as pool:
        found = dict(zip(every := [n for l in lists.values() for n in l], pool.map(poem, every)))
    return {cid: [found[n] for n in l] for cid, l in lists.items()}


if __name__ == "__main__":
    OUT.mkdir(exist_ok=True)
    for name, url in FILES.items():
        (OUT / name).write_bytes(load(url))
    other = dict.fromkeys(re.findall(r"^(\d+) \|", (OUT.parent / "src/other.txt").read_text(), re.M))
    (OUT / "ganjoor.json").write_text(json.dumps({"gulistan": book(1665), "bustan": book(123), "other": {n: poem(n) for n in other}, "works": works()}, ensure_ascii=False))
    print("Saved in", OUT)
