// live.mjs — checks the published site: that it has the files of this folder, opens without errors, and works offline.
//   cd assets && npm run live
import { chromium } from "playwright";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";

const url = process.argv[2] ?? "https://jmazyar.github.io/Saadi/";
const web = new URL("../../web/", import.meta.url);
const sha1 = (data) => createHash("sha1").update(data).digest("hex");
let wrong = 0;
const say = (good, text) => { if (!good) wrong++; console.log(good ? "ok     " : "WRONG  ", text); };

const sums = await fetch(`${url}files.json`, { cache: "no-store" }).then((r) => r.json());
const other = [];
for (const [file, sum] of Object.entries(sums)) {
  if (file === "sw.js" || file === "js/version.js") continue; // the Publish workflow writes the version into these two
  const here = await readFile(new URL(file, web)).catch(() => null);
  if (!here || sha1(here) !== sum) other.push(file);
}
say(!other.length, `${Object.keys(sums).length} files, the same as in web/${other.length ? `, except ${other.join(", ")}` : ""}`);

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
const page = await context.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("response", (r) => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });
await page.goto(url);
await page.waitForSelector("main h1");
console.log("       ", (await page.locator("#foot > span").last().innerText()));
const ready = () => page.evaluate(async () => (await navigator.serviceWorker.getRegistration())?.active?.state === "activated");
const start = Date.now();
while (!(await ready()) && Date.now() - start < 60000) await page.waitForTimeout(500);
say(await ready(), `saved for offline use after ${Math.round((Date.now() - start) / 1000)} s`);

await context.setOffline(true);
for (const [hash, wanted] of [["#/", ".hero h1"], ["#/story/boat", ".tale p"], ["#/read/b8-7", ".couplet"], ["#/pictures", ".pictures li"], ["#/search/دل", "#results li"]]) {
  await page.goto(url + hash);
  await page.reload().catch(() => {});
  const there = await page.waitForSelector(wanted, { timeout: 15000 }).then(() => true, () => false);
  const broken = await page.evaluate(() => [...document.images].filter((i) => i.complete && !i.naturalWidth).length);
  say(there && !broken, `offline ${hash}`);
}
say(!errors.length, `no errors ${errors.join("; ")}`);
await browser.close();
process.exitCode = wrong ? 1 : 0;
