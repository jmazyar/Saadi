# How the app is built

The app is plain HTML, CSS and JavaScript modules, without a framework or a build step. To try it on your computer:

```sh
node assets/serve.mjs        # from the top folder, or: cd web && python3 -m http.server
```

| Folder | What is in it |
| --- | --- |
| [`web/`](../web/) | The app, as it is published |
| [`web/data/`](../web/data/) | The two books, the stories, the dictionary and the sources of the pictures |
| [`web/js/words/`](../web/js/words/) | The words of the app, one file for each language |
| [`assets/tests/`](tests/) | Tests, and the script that takes the screenshots |
| [`assets/tools/`](tools/) | The code that prepares the texts and draws the paintings ([how to use it](tools/README.md)) |

To run the tests: `cd assets && npm ci && npx playwright install chromium && npm test`.

More checks, for when they are useful: `npm run accessibility` looks for hindrances for people who use a screen reader or a keyboard, `npm run live` checks the published site, also offline, and `npm run screenshots` takes the pictures of the main README.

Every push to `main` starts the **Publish** workflow: it runs the tests and then puts the app online. If a test fails, the site stays as it is. Before the first run, set **Settings → Pages → Source** to **GitHub Actions**.
