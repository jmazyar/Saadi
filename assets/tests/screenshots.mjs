// screenshots.mjs — takes the pictures used in the README.
//   cd assets && npm run screenshots          (saves them in assets/screenshots)
import { chromium } from "playwright";
import { mkdir, writeFile } from "node:fs/promises";
import { startServer } from "../serve.mjs";

const out = process.argv[2] ?? "screenshots";
await mkdir(out, { recursive: true });
const server = await startServer(0);
const url = `http://127.0.0.1:${server.address().port}/`;
const browser = await chromium.launch();

async function shoot(name, hash, { width = 1360, height = 860, scale = 1, lang = "fa", top, ready, word, view } = {}) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale });
  await page.addInitScript((l) => localStorage.setItem("saadi.lang", JSON.stringify(l)), lang);
  if (view) await page.addInitScript((v) => localStorage.setItem("saadi.view", JSON.stringify(v)), view);
  await page.goto(url + hash);
  await page.waitForSelector("main h1");
  if (ready) await page.waitForSelector(ready);
  if (top) await page.evaluate((s) => document.querySelector(s).scrollIntoView(), top);
  await page.evaluate(() => document.fonts.ready);
  if (word) { // opens the meaning of this word, which ends a half verse
    const verse = page.locator(".couplet span", { hasText: new RegExp(`${word}$`) }).first();
    await verse.evaluate((e) => e.scrollIntoView({ block: "center" }));
    const at = await verse.evaluate((e) => { const r = document.createRange(); r.setStart(e.firstChild, e.textContent.length - 2); r.setEnd(e.firstChild, e.textContent.length - 1); const b = r.getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; });
    await page.mouse.click(...at);
    await page.waitForSelector("#meaning[open]");
  }
  await page.waitForFunction(() => [...document.images].every((i) => i.complete || i.getBoundingClientRect().top > innerHeight));
  await page.waitForTimeout(300);
  const picture = (await page.screenshot()).toString("base64");
  await page.goto("about:blank");
  // WebP: about a quarter of the size of a PNG
  const webp = await page.evaluate(async (data) => {
    const image = new Image();
    image.src = `data:image/png;base64,${data}`;
    await image.decode();
    const canvas = Object.assign(document.createElement("canvas"), { width: image.width, height: image.height });
    canvas.getContext("2d").drawImage(image, 0, 0);
    return canvas.toDataURL("image/webp", 0.88).split(",")[1];
  }, picture);
  await writeFile(`${out}/${name}.webp`, webp, "base64");
  await page.context().close();
  console.log(`${out}/${name}.webp`);
}
const phone = { width: 390, height: 844, scale: 2 };
await Promise.all([
  shoot("home", "#/"),
  shoot("stories", "#/stories"),
  shoot("story", "#/story/herdsman"),
  shoot("advice", "#/advice"),
  shoot("original", "#/story/children-of-adam/original", { view: "both" }),
  shoot("book", "#/gulistan", { top: "#chapter-g1" }),
  shoot("search", `#/search/${encodeURIComponent("مروت")}`, { ready: "#results li" }),
  shoot("home-english", "#/", { lang: "en" }),
  shoot("story-english", "#/story/raindrop", { lang: "en" }),
  shoot("phone", "#/story/raindrop", phone),
  shoot("phone-advice", "#/story/fox", { ...phone, top: ".wisdom" }),
  shoot("phone-word", "#/story/raindrop/original", { ...phone, word: "چکید" }),
]);
await browser.close();
server.close();
