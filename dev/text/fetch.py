"""Downloads the sources of the two books and the dictionary into download/. Run once, before export.py and dictionary.py.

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


if __name__ == "__main__":
    OUT.mkdir(exist_ok=True)
    for name, url in FILES.items():
        (OUT / name).write_bytes(load(url))
    other = dict.fromkeys(re.findall(r"^(\d+) \|", (OUT.parent / "src/other.txt").read_text(), re.M))
    (OUT / "ganjoor.json").write_text(json.dumps({"gulistan": book(1665), "bustan": book(123), "other": {n: poem(n) for n in other}}, ensure_ascii=False))
    print("Saved in", OUT)
