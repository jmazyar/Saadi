# Tools

These make the data and the pictures of the app. The app itself does not need them: their results are in `web/`.

## Texts (`text/`)

Python 3, nothing else to install.

```sh
cd assets/tools/text
python3 fetch.py             # downloads the sources to download/ (not kept in the repository)
python3 export.py            # web/data/index.json, book/ and stories/
python3 dictionary.py        # web/data/dictionary.json and moein.json; with --missing it lists the words without a meaning
python3 pictures.py          # web/data/pictures.json: the sources of the pictures, from ../paintings/pages/
```

- `src/stories/` has the simple stories with their advice, in Persian and English. After a change, run `export.py`.
- `src/chapters.txt` and `src/bustan.txt` have the English titles, and say which part of the translation belongs to which poem.
- `src/glossary.txt`, `src/entries.txt` and `src/names.txt` have the words and names that the Moein dictionary lacks. After a change, run `dictionary.py`.

## Paintings (`paintings/`)

Python 3 with Pillow 11.3 or newer and `opencv-python`, and the browser of the tests (`cd assets && npm ci && npx playwright install chromium`).

```sh
cd assets/tools/paintings
python3 paint.py             # all pictures and icons (several minutes; downloads the old pages the first time)
python3 paint.py boat fox    # only these
python3 ../text/pictures.py  # web/data/pictures.json, the credits
```

- `pages/ID.json` is the recipe of a picture made from old miniatures: which page of Wikimedia Commons, which part of it, what to repair, and the credit. The head of `pages.py` explains every field. Only pages that are in the public domain or CC0.
- `pages/ID-painted.webp` is a picture painted with AI (OpenAI Codex); its recipe says `"painted": true`, and it is treated like an old page otherwise.
- `pages/ID-restored.webp` is an old page with damaged parts repainted by the same tool. The recipe says which areas are taken from it; the rest stays the original.
- `pages/borders/` has the six painted borders, also painted with AI; the recipe says which one a picture gets. `parts.py` writes the panel with the verse and draws the band under the head line, with the lines of `lib.py`.
- `pages/icon-painted.webp` is the icon, Saadi with a rose; `python3 paint.py icon maskable mark` makes its sizes.
