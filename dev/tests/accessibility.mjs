// accessibility.mjs — looks for hindrances on every kind of page, in both languages, on a phone and a computer (with axe-core).
//   cd dev && npm run accessibility
import { chromium } from "playwright";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { startServer } from "../serve.mjs";

const axe = await readFile(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");
const pages = ["#/", "#/stories", "#/advice", "#/story/boat", "#/story/boat/original", "#/gulistan", "#/read/g1-10", "#/divan", "#/read/d1-1", "#/pictures", "#/pictures/boat", "#/other", "#/install", "#/search", "#/search/درویش"];
const server = await startServer(0);
const url = `http://127.0.0.1:${server.address().port}/`;
const browser = await chromium.launch();
const found = new Map();

await Promise.all(["fa", "en"].flatMap((lang) => [390, 1280].map(async (width) => {
  const context = await browser.newContext({ viewport: { width, height: 850 }, serviceWorkers: "block" });
  await context.addInitScript((l) => localStorage.setItem("saadi.lang", JSON.stringify(l)), lang);
  for (const hash of pages) {
    const page = await context.newPage();
    await page.goto(url + hash);
    await page.waitForSelector("main h1");
    if (/search\/./.test(hash)) await page.waitForSelector("#results li");
    await page.evaluate(axe);
    const { violations } = await page.evaluate(() => globalThis.axe.run());
    for (const v of violations) {
      const places = found.get(v.id) ?? { help: v.help, example: v.nodes[0].html.slice(0, 160), at: [] };
      places.at.push(`${lang} ${width} ${hash}`);
      found.set(v.id, places);
    }
    await page.close();
  }
  await context.close();
})));
await browser.close();
server.close();

for (const [id, { help, example, at }] of found) console.log(`${id}: ${help}\n  ${example}\n  ${at.length} times, such as ${at[0]}`);
console.log(found.size ? `${found.size} kinds of hindrance` : `No hindrances on ${pages.length} pages in 2 languages and 2 sizes.`);
process.exitCode = found.size ? 1 : 0;
