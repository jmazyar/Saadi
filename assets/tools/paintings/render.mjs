// render.mjs — turns out/NAME.svg into out/NAME.png with a browser. Used by paint.py.
import { chromium } from "playwright";
import { readFile } from "node:fs/promises";

const names = process.argv.slice(2);
const out = new URL("out/", import.meta.url);
const font = (await readFile(new URL("../../../web/fonts/notonastaliqurdu-400-arabic.woff2", import.meta.url))).toString("base64");  // for the verses in the paintings
const browser = await chromium.launch();
async function work() {
  for (let name; (name = names.shift()); ) {
    const svg = await readFile(new URL(`${name}.svg`, out), "utf8");
    const [, width, height] = svg.match(/width="(\d+)" height="(\d+)"/).map(Number);
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 2 });
    await page.setContent(`<style>@font-face{font-family:Panel;src:url(data:font/woff2;base64,${font})}</style><body style="margin:0">${svg}`);
    await page.evaluate(() => document.fonts.load("20px Panel", "سعدی"));
    const smaller = await page.evaluate(() => { // a long verse is written smaller, so that it stays inside its panel
      const lines = [...document.querySelectorAll("text")];
      if (!lines.length) return;
      const k = (document.querySelector("rect").width.baseVal.value - 30) / Math.max(...lines.map((line) => line.getComputedTextLength()));
      if (k < 1) for (const line of lines) { line.setAttribute("font-size", line.getAttribute("font-size") * k); line.setAttribute("word-spacing", 5 * k); }
      return k < 1;
    });
    if (smaller) console.log(`${name}: a long verse, written smaller`);
    await page.screenshot({ path: new URL(`${name}.png`, out).pathname, omitBackground: name.endsWith("-panel") });  // the verse panel is laid on an old page
    await page.close();
  }
}
await Promise.all([work(), work(), work()]);
await browser.close();
