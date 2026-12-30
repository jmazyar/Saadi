"""Writes web/data from the sources: both books with their translations, and the stories.

    python3 export.py          (after fetch.py; then run dictionary.py)

src/chapters.txt   the titles of the chapters
src/bustan.txt     the English title of every poem of the Bustan, and which parts of the translation belong to it
src/works.txt      the titles of the poems and of the other prose, which stand only in Persian
src/other.txt      the tales from Saadi's other works, and where they stand
src/stories/*.txt  the stories in simple words, with their advice, in English and Persian
"""
import json
import re
import unicodedata
from pathlib import Path

HERE = Path(__file__).parent
DATA = HERE / "../../web/data"
SRC, FROM = HERE / "src", HERE / "download"
DIGITS = str.maketrans("0123456789", "۰۱۲۳۴۵۶۷۸۹")


def bare(text):
    """Persian without vowel marks, for comparing."""
    return re.sub("[\u064b-\u0652\u0654\u0670]", "", text)


# ---- Persian ----
def letters(text):
    """Letters in their ordinary form: a few lines of the source have the shapes of printed letters."""
    return re.sub("[\ufb50-\ufdff\ufe70-\ufefc]+", lambda m: unicodedata.normalize("NFKC", m[0]), text)


def persian(poem):
    """A poem or story as blocks: a paragraph of prose is a string, a couplet is [half, half]."""
    out, half = [], None
    for v in poem["verses"]:
        text = re.sub(r"\s+", " ", letters(v["text"]).replace("\u00a0", " ").replace("ك", "ک").replace("ي", "ی").replace("\u06d5", "ه").replace(",", "،").replace("_", "").replace("\u200d", "")).strip()
        if v["versePosition"] == -1:
            if text:
                out.append(text)
        elif text == "*":  # a line between two parts
            continue
        elif v["versePosition"] in (0, 2):  # 2 and 3: the two halves of a couplet that stand under each other
            half = text
        else:
            out.append([half, text])
            half = None
    assert half is None, poem["title"]
    return out


# ---- English: the Gulistan ----
# Where the two books count differently: Persian number(s) -> parts of the translation. All other chapters agree.
GULISTAN = {
    2: {**{n: [n] for n in range(1, 29)}, **{n: [n + 1] for n in range(29, 49)}},
    3: {**{n: [n] for n in range(1, 5)}, 5: [6], 6: [7], 7: [8, 9], **{n: [n + 2] for n in range(8, 17)}, **{n: [n + 1] for n in range(18, 29)}},
}
ALONE = {2: [(29, 28)], 3: [(5, 4)]}  # stories without a Persian original: (its number, the Persian number that it follows)
# Chapter 8 is cut into sayings in another way: Persian sayings = maxims (M), admonitions (A) and stories (S) of the translation.
SAYINGS = """1 2=M1|3=M2|4=M3|5=M4|6=M5|7=M6|8=M7|9=A1|10=A2 A3|11=M8 A4|12=A5|13=A6|14=A7 A8|15=A9|16=M9|17=M10|18=A10|19=M11|20=A11|21=M12|22=A12|23=M13
24 25 26=A13|27=M14|28=A14 M15|29=M16|30=M17|31=M18|32=A15|61=M19|62=M20|33=M21|34=M22|35=M23|36=A16|37=M24|38=A17 M25|39 40=M26|41=M27|42 43=M28|44 45=M29
46=M30|47=M31 M32|48=M33|49 50=A18|51=M34|52=M35|53=M36|54=M37|55=M38|56=M39 M40|57 58=M41 M42|59=M43|60=M44|63=M45|64=A19|65=M46|66=A20|67 68=M47|69 70=M48
71=M49|72 73 74=M50|75=M51|76=M52|77=M53|78=M54|79=A21|80=M55|81=M56|82=M57|83=M58|84=M59|85=M60|86=M61|87=M62|88=M63|89=M64|90=M65|91=M66|92=M67|93=M68
94=M70|95=M69|96=M71|97=M72|98=M73|99=M74 M75|100=S1|101=M76|102=S2|103=M77|104=M78|105=M79|106=M80|107=M81|108 109=M82"""
# Slips of the digital text, not of the translator.
SLIPS = [("tormented story by", "tormented by"), ("thus advised Quran:", "thus advised Qarun:"), (" and 0 thou", " and O thou"), ("seitaicaied", "resuscitated"), ("resuscitaied", "resuscitated"), ("rich -people", "rich people")]


def paragraphs(lines):
    """Paragraphs; the lines of a verse stay apart, with a line break between them."""
    out = []
    for part in "\n".join(l.rstrip() for l in lines).strip().split("\n\n"):
        rows = [r.strip() for r in part.split("\n") if r.strip()]
        if not rows:
            continue
        verse = len(rows) > 1 and all(re.match(r"['\"(‘“]*[A-Z]", r) for r in rows) and all(len(r) < 66 for r in rows[:-1])
        out.append(("\n" if verse else " ").join(rows))
    whole = out[:1]
    for part in out[1:]:  # the source breaks some sentences in two
        if re.search(r"[a-z,]$", whole[-1]) and re.match(r"[a-z]", part):
            whole[-1] += " " + part
        else:
            whole.append(part)
    return whole


def english_gulistan():
    text = (FROM / "mit.txt").read_text()
    for old, new in SLIPS:
        text = text.replace(old, new)
    lines = text.split("THE END")[0].split("\n")
    out, chapter, now = {}, 0, None
    names = {"INTRODUCTORY": 0, **{f"CHAPTER {r}": n for n, r in enumerate("I II III IV V VI VII VIII".split(), 1)}}
    for line in lines:
        name = line.strip()
        if name in names:
            chapter = names[name]
            now = out.setdefault((chapter, "S1" if chapter == 0 else ""), [])
        elif chapter and (m := re.fullmatch(r"(Story|Maxim|Admonition) (\d+)", name)):
            now = out.setdefault((chapter, m[1][0] + m[2]), [])
        elif now is not None and not name.startswith("-----"):
            now.append(line)
    return {k: paragraphs(v) for k, v in out.items() if k[1]}


# ---- English: the Bustan ----
def english_bustan():
    """The sections in their order (the prologue as P0, P1, P2), and the notes."""
    text = re.sub(r"\r", "", (FROM / "pg60471.txt").read_text()).replace("_", "")
    body, rest = text[text.index("\nPROLOGUE\n") + 1:].split("\nNOTES\n", 1)
    notes = {int(n): " ".join(t.split()) for n, t in re.findall(r"\[(\d+)\] (.+?)(?=\n\n|\Z)", rest.split("*** END")[0], re.S)}
    sections, prologue, now = {}, True, None
    count = {True: 0, False: 0}
    waiting = False  # the title of a chapter stands before its first section
    lines = body.split("\n")
    i = 0
    while i < len(lines):
        line = lines[i]
        if line == "PROLOGUE" or line.startswith("CHAPTER "):
            prologue, waiting = line == "PROLOGUE", True
            now = sections.setdefault(f"P{count[True]}" if prologue else str(count[False]), [])
            count[prologue] += 1
        elif line.strip() and lines[i - 1] == "" and re.fullmatch(r"[^a-z]{6,}", line):
            while lines[i + 1].strip() and re.fullmatch(r"[^a-z]+", lines[i + 1]):
                i += 1
            if not waiting or "".join(now).strip():
                now = sections.setdefault(f"P{count[True]}" if prologue else str(count[False]), [])
                count[prologue] += 1
            waiting = False
        else:
            now.append(line)
        i += 1
    return {k: [" ".join(p.split()) for p in "\n".join(v).split("\n\n") if p.strip()] for k, v in sections.items()}, notes


def short(blocks, most=64):
    """The first words, for lists."""
    if not blocks:
        return ""
    text = blocks[0] if isinstance(blocks[0], str) else " / ".join(blocks[0])
    text = re.sub(r"\[\d+\]", "", text).replace("\n", " ")
    return text if len(text) <= most else text[:most].rsplit(" ", 1)[0].rstrip(" ,.;:،؛؟?!«»‘'“") + "…"


def books():
    ganjoor = json.loads((FROM / "ganjoor.json").read_text())
    titles = [[x.strip() for x in l.split("|")] for l in (SRC / "chapters.txt").read_text().splitlines() if l and l[0] != "#"]
    english = english_gulistan()
    bustan, notes = english_bustan()
    names, used = {}, set()
    for line in (SRC / "bustan.txt").read_text().splitlines():
        if line.startswith("## "):
            names[line[3:]] = now = []
        elif line and line[0] != "#":
            title, _, parts = line.partition(" = ")
            now.append((title, parts.split()))
    index = []
    others = {}
    for line in (SRC / "other.txt").read_text().splitlines():
        if line.startswith("## "):
            others[line[3:]] = now = []
        elif line and line[0] != "#":
            now.append([x.strip() for x in line.split("|")])
    works = {}
    for line in (SRC / "works.txt").read_text().splitlines():
        parts = [x.strip() for x in line.lstrip("# ").split("|")]
        if line.startswith("## "):
            works[parts[0]] = now = {"name": parts[1:]}
        elif line and line[0] != "#":
            now[int(parts[0])] = parts[1:]
    for cid, en, fa in titles:
        n = int(cid[1:])
        poems = [] if cid[0] in "od" else ganjoor["gulistan" if cid[0] == "g" else "bustan"][n]["poems"]
        sections = []
        def add(sid, fa_title, en_title, fa_blocks, en_blocks):
            s = {"id": sid, "fa": fa_title, "en": en_title, "persian": fa_blocks, "english": en_blocks}
            found = sorted({int(x) for p in en_blocks for x in re.findall(r"\[(\d+)\]", p)})
            if found:
                s["notes"] = {str(x): notes[x] for x in found}
            sections.append(s)
        if cid in works:
            alone = works[cid]
            for i, poem in enumerate(ganjoor["works"][cid], 1):
                name = [f"{alone['name'][0]} {str(i).translate(DIGITS)}", f"{alone['name'][1]} {i}"]
                own = [f"{a}: {b[2:]}" if b.startswith("+ ") else b for a, b in zip(name, alone.get(i, name))]
                add(f"{cid}-{i}", *own, persian(poem), [])
            assert max((k for k in alone if k != "name"), default=0) <= len(sections), cid
        elif cid[0] == "o":
            for i, (number, which, fa_title, en_title) in enumerate(others[cid], 1):
                verses = ganjoor["other"][number]["verses"]
                chosen = [v for part in which.split() for a, _, b in [part.partition("-")] for v in verses[int(a):int(b or a) + 1]]
                blocks = persian({"title": en_title, "verses": chosen})
                add(f"{cid}-{i}", fa_title, en_title, [re.sub(r"^[۰-۹]+\. ", "", b) if isinstance(b, str) else b for b in blocks], [])
        elif cid[0] == "b":
            assert len(names[cid]) == len(poems), (cid, len(names[cid]), len(poems))
            for i, (poem, (title, parts)) in enumerate(zip(poems, names[cid]), 1):
                assert not used & set(parts), parts
                used.update(parts)
                fa_title = re.sub(r"^بخش\s+\S+\s*-\s*", "", poem["title"]).strip()
                add(f"{cid}-{i}", fa_title, title, persian(poem), [p for k in parts for p in bustan[k]])
        elif n == 8:
            for i, group in enumerate(re.split(r"[|\n]", SAYINGS), 1):
                left, right = (x.split() for x in group.split("="))
                parts = [(8, k) for k in right]
                used.update(parts)
                add(f"g8-{i}", "پند " + str(i).translate(DIGITS), f"Maxim {i}", [b for k in left for b in persian(poems[int(k) - 1])], [p for k in parts for p in english[k]])
            assert sorted(int(k) for g in re.split(r"[|\n]", SAYINGS) for k in g.split("=")[0].split()) == list(range(1, len(poems) + 1))
        else:
            for i, poem in enumerate(poems, 1):
                parts = [(n, f"S{k}") for k in GULISTAN.get(n, {}).get(i, [] if n in GULISTAN else [i])]
                used.update(parts)
                title = ("دیباچه", "Preface") if n == 0 else ("حکایت " + str(i).translate(DIGITS), f"Story {i}")
                add(f"{cid}-{i}", *title, persian(poem), [p for k in parts for p in english[k]])
                for part, after in ALONE.get(n, ()):
                    if after == i:
                        used.add((n, f"S{part}"))
                        add(f"{cid}-e{part}", "حکایت دیگر", "Another story", [], english[(n, f"S{part}")])
        (DATA / "book" / f"{cid}.json").write_text(json.dumps({"id": cid, "sections": sections}, ensure_ascii=False, separators=(",", ":")))
        index.append({"id": cid, "en": en, "fa": fa, "sections": [[s["id"], s["fa"], s["en"], short(s["persian"]), short(s["english"])] for s in sections]} | ({"alone": True} if cid in works else {"taken": True} if cid[0] == "o" else {}))
    missing = [k for k in [*english, *bustan] if k not in used]
    assert not missing, f"parts of the translations without a place: {missing}"
    return index


# ---- the stories ----
FIELDS = {"place", "theme", "colour", "verse", "quote", "en.title", "en.blurb", "en.verse", "en.advice", "en.today", "en.alt", "fa.title", "fa.blurb", "fa.advice", "fa.today", "fa.alt"}


def stories(index):
    places = {s[0]: c["id"] for c in index for s in c["sections"]}
    order, texts = [], {"en": {}, "fa": {}}
    for path in ("gulistan.txt", "bustan.txt", "other.txt"):
        for part in re.split(r"^## ", (SRC / "stories" / path).read_text(), flags=re.M)[1:]:
            sid, *lines = part.strip().split("\n")
            s = {"en": [], "fa": []}
            for line in filter(None, map(str.strip, lines)):
                if m := re.match(r"((?:en\.|fa\.)?[a-z]+): (.+)", line):
                    assert m[1] in FIELDS and m[1] not in s, (sid, m[1])
                    s[m[1]] = m[2]
                else:
                    s["fa" if re.search("[\u0600-\u06ff]", line) else "en"].append(line)
            lost = FIELDS - s.keys() - {"verse", "quote"}
            assert not lost and len(s["en"]) == len(s["fa"]) > 1 and ("verse" in s) != ("quote" in s), (sid, lost, len(s["en"]), len(s["fa"]))
            blocks = next(x for x in json.loads((DATA / "book" / f"{places[s['place']]}.json").read_text())["sections"] if x["id"] == s["place"])["persian"]
            if "verse" in s:  # couplets, counted from 0; they are taken from the book itself
                couplets = [(i, b) for i, b in enumerate(blocks) if isinstance(b, list)]
                chosen = [couplets[int(k)] for k in s["verse"].split()]
                at, verse = chosen[0][0], [b for _, b in chosen]
            else:  # a sentence of the prose: it must stand there as written
                at = next(i for i, b in enumerate(blocks) if isinstance(b, str) and s["quote"] in bare(b))
                verse = [s["quote"]]
            order.append({"id": sid, "en": s["en.title"], "fa": s["fa.title"], "place": s["place"], "theme": s["theme"], "colour": s["colour"], "verse": verse, "at": at})
            for lang in texts:
                texts[lang][sid] = {k: s[f"{lang}.{k}"] for k in ("title", "blurb", "advice", "today", "alt")} | {"text": s[lang]} | ({"verse": s["en.verse"]} if lang == "en" else {})
    for lang, t in texts.items():
        (DATA / "stories" / f"{lang}.json").write_text(json.dumps(t, ensure_ascii=False, separators=(",", ":")))
    return order


if __name__ == "__main__":
    (DATA / "book").mkdir(parents=True, exist_ok=True)
    (DATA / "stories").mkdir(exist_ok=True)
    index = books()
    print(sum(len(c["sections"]) for c in index), "sections;", sum(not s[4] for c in index for s in c["sections"]), "without a translation")
    tales = stories(index) if (SRC / "stories").exists() else []
    (DATA / "index.json").write_text(json.dumps({"chapters": index, "stories": tales}, ensure_ascii=False, separators=(",", ":")))
    print(len(tales), "stories")
