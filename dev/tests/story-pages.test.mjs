// Tests of the plain pages of the stories and the books and the sitemap that the Publish workflow makes. Run with:  cd dev && npm test
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const out = mkdtempSync(join(tmpdir(), "saadi-pages-"));
after(() => rmSync(out, { recursive: true, force: true }));
execFileSync(process.execPath, [fileURLToPath(new URL("../story-pages.mjs", import.meta.url)), out]);
const web = fileURLToPath(new URL("../../web/", import.meta.url));
const { stories, chapters } = JSON.parse(readFileSync(join(web, "data/index.json"), "utf8"));
const site = "https://jmazyar.github.io/Saadi/";

test("the sitemap lists the app, the lists, every story in both languages and every part of the books, and all of them exist", () => {
  const at = [...readFileSync(join(out, "sitemap.xml"), "utf8").matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  assert.equal(at.length, 1 + 2 * (stories.length + 1) + 4 + chapters.flatMap((c) => c.sections).length);
  assert.equal(new Set(at).size, at.length);
  const titles = at.slice(1).map((url) => readFileSync(join(out, url.slice(site.length), url.endsWith("/") ? "index.html" : ""), "utf8").match(/<title>(.+)<\/title>/)[1]);
  assert.equal(new Set(titles).size, titles.length, "every page has a title of its own");
  for (const url of at.slice(1)) assert.ok(url.startsWith(site) && existsSync(join(out, url.slice(site.length), url.endsWith("/") ? "index.html" : "")), url);
});

test("a story page has its text, and every link and picture of it leads somewhere", () => {
  for (const [folder, lang, words] of [["stories", "fa", "غلام"], ["en/stories", "en", "sea"]]) {
    for (const id of ["boat", stories[0].id, stories.at(-1).id]) {
      const html = readFileSync(join(out, folder, `${id}.html`), "utf8");
      assert.match(html, new RegExp(`<html lang="${lang}"`));
      assert.doesNotMatch(html, /undefined|\[object/);
      if (id === "boat") assert.ok(html.includes(words));
      for (const [, to] of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
        if (/^https:/.test(to)) continue;
        const path = join(folder, to.split(/[?#]/)[0] || `${id}.html`);
        assert.ok(existsSync(join(out, path)) || existsSync(join(web, path)), `${id}: ${to}`);
      }
    }
  }
});

test("a page of the books has both texts, and every link of it leads somewhere", () => {
  for (const id of ["gulistan", "bustan", "divan", "other", ...chapters.flatMap((c) => [c.sections[0][0], c.sections.at(-1)[0]])]) {
    const html = readFileSync(join(out, "read", `${id}.html`), "utf8");
    assert.doesNotMatch(html, /undefined|\[object/, id);
    if (id === "g1-1") assert.ok(html.includes("مصلحت") && html.includes("padshah"));
    for (const [, to] of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
      if (/^https:/.test(to)) continue;
      const path = join("read", to.split(/[?#]/)[0]);
      assert.ok(existsSync(join(out, path)) || existsSync(join(web, path)), `${id}: ${to}`);
    }
  }
});
