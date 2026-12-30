# How the app is built

| Folder | What is in it |
| --- | --- |
| [`web/`](../web/) | The app, as it is published: plain HTML, CSS and JavaScript modules, without a framework or a build step |
| [`web/data/`](../web/data/) | The two books, the stories, the dictionary and the sources of the pictures |
| [`web/js/words/`](../web/js/words/) | The words of the app, one file for each language |
| [`dev/tests/`](tests/) | Tests, and the script that takes the screenshots |
| [`dev/text/`](text/) | The stories, and the code that prepares the texts and the dictionary |
| [`dev/paintings/`](paintings/) | The code and the recipes that make the pictures |
| [`dev/z-image/`](z-image/) | A container that paints pictures on this computer ([how to use it](z-image/README.md)) |

The app needs nothing from `dev/`: the results are in `web/`.

## Try it

```sh
node dev/serve.mjs        # from the top folder, or: cd web && python3 -m http.server
```

To run the tests: `cd dev && npm ci && npx playwright install chromium && npm test`.

More checks, for when they are useful: `npm run accessibility` looks for hindrances for people who use a screen reader or a keyboard, `npm run live` checks the published site, also offline, and `npm run screenshots` takes the pictures of the main README.

## Publish it

Run the **Publish** workflow from the Actions tab. It runs the tests first. If a test fails, the site stays as it is. Before the first run, set **Settings → Pages → Source** to **GitHub Actions**.

The workflow also runs `node dev/story-pages.mjs web`: a plain page for every story in both languages, one for every part of the books (Persian with the old English translation), lists of them and `sitemap.xml`, for search engines. These pages are not kept in the repository.

## Texts

Python 3, nothing else to install.

```sh
cd dev/text
python3 fetch.py             # downloads the sources to download/ (not kept in the repository)
python3 export.py            # web/data/index.json, book/ and stories/
python3 dictionary.py        # web/data/dictionary.json and moein.json; with --missing it lists the words without a meaning
python3 pictures.py          # web/data/pictures.json: the sources of the pictures, from ../paintings/pages/
```

- `src/stories/` has the simple stories with their advice, in Persian and English. After a change, run `export.py`.
- `src/other.txt` says which passages of the other works are taken, and `src/stories/other.txt` retells them.
- `src/chapters.txt` and `src/bustan.txt` have the English titles, and say which part of the translation belongs to which poem.
- `src/glossary.txt`, `src/entries.txt` and `src/names.txt` have the words and names that the Moein dictionary lacks. After a change, run `dictionary.py`.

## Pictures

Python 3 with Pillow 11.3 or newer and `opencv-python`, and the browser of the tests (see above).

```sh
cd dev/paintings
python3 paint.py             # all pictures and icons (several minutes; downloads the old pages the first time)
python3 paint.py boat fox    # only these
python3 ../text/pictures.py  # web/data/pictures.json, the credits, and the list of the paintings in web/sw.js
```

- `pages/ID.json` is the recipe of a picture: which page of Wikimedia Commons, which part of it, the border and the credit. The head of `pages.py` explains every field. Only pages that are in the public domain or CC0. They are cropped and their colours cleaned; nothing is added to them.
- `pages/ID-page.webp` is an old page from the site of a museum.
- `pages/ID-painted.webp` is a new picture, painted with AI (OpenAI Codex). Its recipe says `"painted": true`, and it gets the verse of the story, which `panel.py` writes.
- `python3 codex-all.py` has Codex paint the stories that have no picture yet, from the line `scene:` of each story, until its allowance is used up; run it again to go on. `./codex.sh NAME "what to paint" [picture.png …]` paints one picture. Both use your own account; `codex-manner.txt` describes the manner of the series.
- `pages/borders/` has the six borders, also painted with AI. Round the old pages `pages.py` draws them narrower. Most old pages are shown whole inside them, with paper round them where they do not fill the border (`"whole": true`), so that nothing is cut; where several stories share one page, each shows its own part. Until a story has its picture, the app shows its verse in one of them (`python3 paint.py leaves`).
- `hero.py` makes the wide picture of the first page. `pages/icon-painted.webp` is the icon, Saadi in thought; `python3 paint.py icon maskable mark` makes its sizes.
