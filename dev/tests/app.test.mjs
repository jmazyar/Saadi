// Browser tests of the app. Run with:  cd dev && npm test
import { test, before, after, afterEach } from "node:test";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { startServer } from "../serve.mjs";

let server, browser, url, page, errors;
before(async () => {
  server = await startServer(0); // any free port
  url = `http://127.0.0.1:${server.address().port}/`;
  browser = await chromium.launch();
});
after(async () => { await browser?.close(); server?.close(); });
async function open(hash = "", { lang, ...options } = {}) {
  page = await browser.newPage({ viewport: { width: 1280, height: 900 }, ...options });
  page.setDefaultTimeout(10000);
  errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  if (lang) await page.addInitScript((l) => { if (!localStorage.getItem("saadi.lang")) localStorage.setItem("saadi.lang", JSON.stringify(l)); }, lang);
  await page.goto(url + hash);
  await page.waitForSelector("main h1");
}
afterEach(async () => { if (page) { await page.context().close(); page = null; assert.deepEqual(errors, []); } });

const read = (name) => JSON.parse(readFileSync(new URL(`../../web/data/${name}.json`, import.meta.url), "utf8"));
const { stories } = read("index"), credits = read("pictures");
const PER_PAGE = 24, pagesOf = (n) => Math.ceil(n / PER_PAGE); // as in views.js

test("starts in Persian, right to left; English can be chosen and is remembered", async () => {
  await open("", { locale: "en-US" });
  assert.equal(await page.getAttribute("html", "lang"), "fa");
  assert.equal(await page.getAttribute("html", "dir"), "rtl");
  assert.equal(await page.locator(".hero h1").innerText(), "سعدی");
  assert.deepEqual(await page.locator("#language option").allInnerTexts(), ["فارسی", "English"]);
  await page.selectOption("#language", "en");
  await page.waitForSelector('html[dir="ltr"]');
  assert.equal(await page.locator(".hero h1").innerText(), "Saadi");
  await page.reload();
  await page.waitForSelector(".hero h1");
  assert.equal(await page.getAttribute("html", "lang"), "en");
});

test("a plain story page opens the app in its own language", async () => {
  await open("?lang=en#/story/boat");
  assert.equal(await page.getAttribute("html", "lang"), "en");
  assert.equal(await page.evaluate(() => location.search + location.hash), "#/story/boat");
});

test("the first page gives advice, and another one on a click", async () => {
  await open();
  const text = () => page.locator("#daily .advice-text").innerText();
  const seen = new Set([await text()]);
  for (let i = 1; i < stories.length; i++) { await page.click("[data-another]"); seen.add(await text()); }
  assert.equal(seen.size, stories.length, "each story has its turn");
  await page.click("#daily .gold");
  await page.waitForSelector(".tale p");
  assert.ok(seen.has(await page.locator(".wisdom .advice-text").innerText()));
});

test("a story ends with its advice, which leads to the place in the book", async () => {
  await open("#/story/children-of-adam");
  assert.match(await page.locator(".wisdom").innerText(), /برای امروز/);
  assert.match(await page.locator(".wisdom .persian").innerText(), /آدم/);
  await page.click(".wisdom .said a");
  await page.waitForSelector(".row .target");
  assert.match(await page.locator(".target").innerText(), /آدم/);
  assert.equal(await page.locator('.belongs[href="#/story/children-of-adam"]').count(), 1);
});

test("Persian readers see Saadi’s text alone at first; both languages can stand beside each other", async () => {
  await open("#/story/boat/original");
  assert.equal(await page.locator(".row .english").count(), 0);
  await page.click('[data-view="both"]');
  await page.waitForSelector(".row .english");
  const place = async (c) => page.locator(`.row ${c}`).boundingBox();
  const [fa, en] = [await place(".persian"), await place(".english")];
  assert.ok(Math.abs(fa.y - en.y) < 5 && fa.x > en.x + 200, "Persian on the right");
  await page.click('[data-view="en"]');
  await page.waitForFunction(() => !document.querySelector(".row .persian"));
  await page.reload();
  await page.waitForSelector(".row .english");
  assert.equal(await page.locator(".row .persian").count(), 0, "the view is remembered");
});

test("in English a story opens with both texts", async () => {
  await open("#/story/boat/original", { lang: "en" });
  assert.equal(await page.locator(".row .persian").count(), 1);
  assert.match(await page.locator(".row .english").innerText(), /boat/);
});

test("the stories and the advice can be cut down to a book or a theme", async () => {
  await open("#/stories");
  assert.equal(await page.locator(".card").count(), PER_PAGE);
  await page.click('.filter a[href="#/stories/bustan"]');
  await page.waitForSelector(`.pager a[href="#/stories/bustan/${pagesOf(stories.filter((s) => s.place[0] === "b").length)}"]`);
  await page.goto(`${url}#/advice`);
  await page.waitForSelector(".counsel");
  assert.equal(await page.locator(".theme").count(), 8);
  await page.click('.filter a[href="#/advice/kindness"]');
  await page.waitForFunction((n) => document.querySelectorAll(".theme").length === 1 && document.querySelectorAll(".counsel").length === n, stories.filter((s) => s.theme === "kindness").length);
  await page.goto(`${url}#/gulistan`);
  await page.click('.chapter-stories a[href="#/stories/g1"]');
  await page.waitForSelector(`.pager a[href="#/stories/g1/${pagesOf(stories.filter((s) => s.place.startsWith("g1-")).length)}"]`);
});

test("the stories and the pictures stand on pages, and every one of them is there", async () => {
  await open("#/stories");
  for (const [list, item, all] of [["stories", ".card", stories.length], ["pictures", ".gallery a", Object.keys(credits).length - 1]]) { // the picture of the first page has only its credit
    await page.goto(`${url}#/${list}`);
    const seen = new Set();
    await page.waitForFunction((n) => document.querySelectorAll(".pager span a").length === n, pagesOf(all)); // the number of every page
    for (let at = 1; at <= pagesOf(all); at++) {
      if (at > 1) await page.click('.pager [data-turn="next"]');
      await page.waitForFunction((n) => document.querySelector(".pager [aria-current]")?.getAttribute("href").endsWith(n), at > 1 ? `/${at}` : list);
      for (const href of await page.locator(item).evaluateAll((links) => links.map((a) => a.hash))) seen.add(href);
    }
    assert.equal(seen.size, all);
    assert.equal(await page.locator('.pager [data-turn="next"]').count(), 0);
    await page.goto(`${url}#/${list}/${pagesOf(all) + 1}`);
    await page.waitForFunction(() => !document.querySelector(".pager")); // there is no such page
  }
});

test("under a story, a part of a book and a picture stand the numbers of all others", async () => {
  await open("#/story/children-of-adam");
  const { place } = stories.find((s) => s.id === "children-of-adam"), chapter = place.split("-")[0];
  assert.equal(await page.locator(".turn .numbers a").count(), stories.filter((s) => s.place.startsWith(`${chapter}-`)).length);
  assert.match(await page.locator(".turn .numbers [aria-current]").getAttribute("href"), /children-of-adam$/);
  await page.goto(`${url}#/read/g1-7`);
  await page.waitForSelector('.turn .numbers a[href="#/read/g1-7"][aria-current]');
  await page.click('.turn .numbers a[href="#/read/g1-12"]');
  await page.waitForSelector('.turn .numbers a[href="#/read/g1-12"][aria-current]');
  await page.goto(`${url}#/pictures/raindrop`);
  await page.waitForSelector(".viewer .numbers");
  assert.equal(await page.locator(".viewer .numbers a").count(), stories.length);
});

test("both books list their chapters, and lead from part to part", async () => {
  await open("#/gulistan");
  assert.equal(await page.locator(".chapter").count(), 9);
  await page.click("#chapter-g1 summary");
  await page.click('#chapter-g1 a[href="#/read/g1-7"]');
  await page.waitForSelector(".belongs");
  await page.click('[data-turn="next"]');
  await page.waitForFunction(() => location.hash === "#/read/g1-8");
  await page.goto(`${url}#/bustan`);
  await page.waitForFunction(() => document.querySelectorAll(".chapter").length === 11);
});

test("the poems stand only in Persian, are searched, and their words are explained", async () => {
  await open("#/divan", { lang: "en" });
  assert.equal(await page.locator(".chapter").count(), 14);
  await page.goto(`${url}#/read/d1-2`);
  await page.waitForSelector(".persian .couplet");
  assert.equal(await page.locator("[data-view], .english").count(), 0, "nothing to choose");
  assert.match(await page.locator("article > .source").innerText(), /only in Persian/);
  assert.equal(await page.locator(".turn .numbers a").count(), 637);
  await page.goto(`${url}#/search/${encodeURIComponent("بنشینم و صبر پیش گیرم")}`);
  await page.waitForSelector('.found a[href^="#/read/d2-1/"]');
});

test("the app says where a translation or the Persian is missing", async () => {
  await open("#/read/g3-17", { lang: "en" });
  assert.match(await page.locator(".english .note").innerText(), /leaves this part out/);
  await page.goto(`${url}#/read/g2-e29`);
  await page.waitForFunction(() => /Only in the English/.test(document.querySelector(".persian .note")?.textContent));
});

test("search finds words in both languages and opens the place", async () => {
  await open("#/search");
  await page.fill("#q", "بنی آدم");
  await page.press("#q", "Enter");
  await page.waitForSelector("#results .hit-fa");
  await page.fill("#q", "Hatem");
  await page.press("#q", "Enter");
  await page.waitForSelector("#results .hit-en");
  await page.locator("#results a:has(.hit-en)").first().click();
  await page.waitForFunction(() => location.hash.startsWith("#/read/"));
  await page.waitForSelector(".in-book");
  assert.equal(await page.locator(".row .target").count(), 1, "the English place is shown also to a reader of the Persian text");
});

/** Clicks a word of the Persian text, wherever it stands. */
async function clickWord(word) {
  const at = await page.evaluate((w) => {
    const walk = document.createTreeWalker(document.querySelector(".row .persian"), NodeFilter.SHOW_TEXT);
    for (let n; (n = walk.nextNode()); ) {
      const i = ` ${n.textContent} `.indexOf(` ${w} `);
      if (i < 0) continue;
      const range = document.createRange();
      range.setStart(n, i);
      range.setEnd(n, i + w.length);
      n.parentElement.scrollIntoView({ block: "center" });
      const b = range.getBoundingClientRect();
      return [b.x + b.width / 2, b.y + b.height / 2];
    }
  }, word);
  assert.ok(at, `${word} is on the page`);
  await page.mouse.click(...at);
}

test("clicking a word of prose or verse shows its meaning, and Escape closes it", async () => {
  await open("#/read/g1-7");
  await clickWord("محنت");
  await page.waitForSelector("#meaning[open]");
  assert.match(await page.locator("#meaning").innerText(), /محنت/);
  assert.match(await page.locator("#meaning .word-text").innerText(), /رنج|اندوه|سختی/);
  await page.keyboard.press("Escape");
  assert.equal(await page.locator("#meaning[open]").count(), 0);
  await clickWord("خوش");
  await page.waitForSelector("#meaning[open]");
  await page.click("#meaning a");
  await page.waitForSelector(".meaning .entry");
});

test("a tap outside closes the meaning of a word, a tap inside does not, and another word takes its place", async () => {
  await open("#/story/raindrop/original", { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const tap = (n) => page.locator(".couplet span").nth(n).evaluate((e) => {
    e.scrollIntoView({ block: "center" });
    const r = document.createRange(); r.setStart(e.firstChild, 0); r.setEnd(e.firstChild, 2);
    const b = r.getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2];
  }).then(([x, y]) => page.touchscreen.tap(x, y));
  const word = page.locator("#meaning h2");
  await tap(0);
  await page.waitForSelector("#meaning[open]");
  const first = await word.innerText();
  await page.locator("#meaning .word-text").tap();
  assert.ok(await page.locator("#meaning[open]").count(), "still open");
  await tap(2);
  await page.waitForFunction((w) => document.querySelector("#meaning h2").innerText !== w, first);
  await page.locator(".word-hint").evaluate((e) => e.scrollIntoView({ block: "center" }));
  await page.locator(".word-hint").tap();
  await page.waitForSelector("#meaning:not([open])", { state: "attached" });
});

test("the search page explains a word from the complete Moein dictionary", async () => {
  await open(`#/search/${encodeURIComponent("درویش")}`);
  await page.waitForSelector(".meaning .entry");
  assert.match(await page.locator(".meaning").innerText(), /معین/);
  assert.match(await page.locator(".meaning").innerText(), /تهیدست/);
});

test("the search page tells about the Moein dictionary, and steps back when something is searched", async () => {
  await open("#/search");
  assert.match(await page.locator(".moein[open]").innerText(), /محمد معین/);
  await page.click(".moein a >> nth=0");
  await page.waitForSelector(".meaning .entry");
  assert.equal(await page.locator(".moein[open]").count(), 0);
  assert.equal(await page.locator(".moein").count(), 1);
});

test("arrow keys turn the page, the other way round in Persian", async () => {
  await open("#/story/boat");
  await page.keyboard.press("ArrowLeft");
  const next = stories[stories.findIndex((s) => s.id === "boat") + 1].id;
  await page.waitForFunction((id) => location.hash === `#/story/${id}`, next);
  await page.selectOption("#language", "en");
  await page.waitForSelector('html[dir="ltr"]');
  await page.evaluate(() => document.activeElement.blur());
  await page.keyboard.press("ArrowLeft");
  await page.waitForFunction(() => location.hash === "#/story/boat");
});

test("Back returns to the same place", async () => {
  await open(`#/stories/${Math.floor(stories.findIndex((s) => s.id === "luqman") / PER_PAGE) + 1}`);
  await page.locator('.card[href="#/story/luqman"]').scrollIntoViewIfNeeded();
  await page.waitForTimeout(400);
  const y = await page.evaluate(() => scrollY);
  await page.click('.card[href="#/story/luqman"]');
  await page.waitForSelector(".tale");
  await page.goBack();
  await page.waitForSelector(".card");
  await page.waitForFunction((was) => Math.abs(scrollY - was) < 40, y);
});

test("Back returns to the place in a long text, and to a book with its chapter still unfolded", async () => {
  await open("#/read/g3-27");
  await page.evaluate(() => scrollTo(0, 4000));
  await page.waitForTimeout(400);
  const y = await page.evaluate(() => scrollY);
  assert.ok(y > 2500, `the text is long enough: ${y}`);
  await page.locator('[data-turn="next"]').evaluate((link) => link.click());
  await page.waitForFunction(() => !location.hash.includes("g3-27") && scrollY < 100);
  await page.goBack();
  await page.waitForFunction((was) => location.hash.includes("g3-27") && Math.abs(scrollY - was) < 40, y);

  await open("#/gulistan");
  await page.locator(".chapter summary").nth(1).click();
  await page.locator('.parts a[href="#/read/g1-20"]').click();
  await page.waitForSelector("article h1");
  await page.goBack();
  await page.waitForSelector(".chapter");
  assert.deepEqual(await page.locator(".chapter details").evaluateAll((all) => all.map((d) => d.open).slice(0, 3)), [false, true, false]);
});

test("the credits open on a click, one at a time, and the funding link is there", async () => {
  await open();
  assert.equal(await page.locator('#foot a[href="https://github.com/sponsors/jmazyar"]').count(), 1);
  await page.locator(".credit summary").nth(0).click();
  await page.locator(".credit summary").nth(2).click();
  assert.equal(await page.locator(".credit[open]").count(), 1);
  assert.match(await page.locator(".credit[open] p").innerText(), /معین/);
  await page.click(".offline h2");
  assert.equal(await page.locator(".credit[open]").count(), 0);
});

test("a credit and the chosen theme stay on a small screen", async () => {
  await open("#/advice/speech", { viewport: { width: 768, height: 900 } });
  const inside = (selector) => page.evaluate((s) => { const b = document.querySelector(s).getBoundingClientRect(); return b.left >= 0 && b.right <= innerWidth; }, selector);
  for (const summary of await page.locator(".credit summary").all()) { await summary.click(); assert.ok(await inside(".credit[open] p")); }
  await page.setViewportSize({ width: 360, height: 760 });
  await page.reload();
  await page.waitForSelector(".filter");
  assert.ok(await inside(".filter [aria-current]"));
});

test("the address #/install opens the window for installing, with a button as soon as the browser allows it", async () => {
  await open("#/install");
  await page.waitForSelector("#install-help[open] li");
  assert.equal(new URL(page.url()).hash, "#/");
  await page.evaluate(() => {
    const event = new Event("beforeinstallprompt", { cancelable: true });
    event.prompt = () => { window.asked = true; };
    dispatchEvent(event);
  });
  await page.click("#install-help [data-install]");
  assert.ok(await page.evaluate(() => window.asked && !document.querySelector("#install-help").open));
});

test("the link in the README opens the window for installing in English, and the app stays Persian", async () => {
  await open("#/install/en");
  await page.waitForSelector("#install-help[open][lang=en][dir=ltr]");
  await page.evaluate(() => dispatchEvent(new Event("beforeinstallprompt", { cancelable: true })));
  assert.equal(await page.locator("#install-help [data-install]").innerText(), "Install the app");
  assert.equal(await page.evaluate(() => document.documentElement.lang), "fa");
});

test("the installed app does not offer to install itself", async () => {
  await open("#/");
  await page.waitForSelector(".hero [data-install]");
  assert.ok(await page.locator(".offline").isVisible());
  await page.evaluate(() => dispatchEvent(new Event("appinstalled")));
  assert.equal(await page.locator("[data-install]:visible, .offline:visible").count(), 0);
});

test("a picture names the old page it is from, or says that it was painted with AI", async () => {
  await open("", { serviceWorkers: "block" });
  const old = { title: "A page <b>", artist: "Behzad", date: "1488", place: "Herat", licence: "Public domain", url: "https://example.org/?a=1&b=\"2" };
  await page.route("**/data/pictures.json", async (route) => {
    const ids = Object.keys(await (await route.fetch()).json());
    await route.fulfill({ json: { ...Object.fromEntries(ids.map((id) => [id, { painted: true }])), boat: old } });
  });
  await page.goto(`${url}#/story/boat`);
  await page.reload();
  const caption = page.locator("figcaption");
  assert.match(await caption.innerText(), /برگی کهن.*A page <b>, Behzad, 1488, Herat, Public domain/s);
  assert.equal(await caption.locator("a").first().getAttribute("href"), old.url);
  assert.equal(await caption.locator('[dir="ltr"] a[rel="noopener"]').count(), 1);
  await page.goto(`${url}#/story/clay`);
  await page.waitForFunction(() => /هوش مصنوعی/.test(document.querySelector("figcaption")?.textContent));
  await page.selectOption("#language", "en");
  await page.waitForFunction(() => /painted with AI/.test(document.querySelector("figcaption")?.textContent));
  await page.locator("#foot .credit summary").last().click();
  await page.click('#foot a[href="#/pictures"]');
  await page.waitForSelector(".gallery");
  assert.equal(await page.locator(".gallery a").count(), PER_PAGE);
  await page.click('.filter a[href="#/pictures/old"]');
  await page.waitForFunction(() => document.querySelectorAll(".gallery a").length === 1);
  await page.click(".gallery a");
  await page.waitForSelector(".viewer .painting");
  assert.equal(await page.locator('.viewer figcaption a[rel="noopener"]').count(), 1, "its source");
});

test("in the gallery the arrow keys turn to the next picture, and the way leads to its story", async () => {
  await open("#/pictures/new");
  const [first, second] = await page.locator(".gallery a").evaluateAll((links) => links.map((a) => a.hash));
  await page.click(".gallery a");
  await page.waitForSelector(".viewer");
  await page.keyboard.press("ArrowLeft"); // from right to left
  await page.waitForFunction((hash) => location.hash === hash, second);
  await page.waitForSelector(`.viewer a.gold[href="#/story/${second.split("/")[2]}"]`);
  await page.goBack();
  await page.waitForFunction((hash) => location.hash === hash, first);
});

for (const lang of ["fa", "en"]) {
  test(`nothing is wider than a phone's screen, and every picture loads (${lang})`, async () => {
    await open("", { lang, viewport: { width: 360, height: 760 } });
    for (const hash of ["#/", "#/stories", "#/stories/8", "#/advice", "#/pictures", "#/pictures/8", "#/pictures/boat", "#/gulistan", "#/bustan", "#/divan", "#/other", "#/read/d1-300", "#/read/d6-2", "#/read/o6-2", "#/story/boat", "#/story/raindrop/original", "#/read/g1-7", "#/read/b2-1", "#/read/g8-1", "#/search/hatim", "#/nothing"]) {
      await page.evaluate(() => { document.getElementById("main").innerHTML = ""; });
      await page.goto(url + hash);
      if (hash === "#/") await page.reload();
      await page.waitForSelector(hash === "#/nothing" ? "main p" : "main h1");
      const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      assert.ok(wide <= 0, `${hash}: ${wide}px too wide`);
      await page.waitForFunction(() => [...document.images].every((i) => i.complete || i.getBoundingClientRect().top > innerHeight));
      const broken = await page.evaluate(() => [...document.images].filter((i) => i.complete && !i.naturalWidth).map((i) => i.src));
      assert.deepEqual(broken, []);
    }
  });
}

test("the installed app keeps every picture for offline use", async () => {
  await open();
  await page.waitForFunction(() => navigator.serviceWorker.controller);
  const saved = () => page.evaluate(async (ids) => { const missing = []; for (const id of ids) if (!(await caches.match(`img/${id}.avif`))) missing.push(id); return missing.length; }, Object.keys(credits));
  assert.ok((await saved()) > 0, "a visit alone does not load the large pictures");
  await page.evaluate(() => dispatchEvent(new Event("appinstalled")));
  for (let i = 0; i < 60 && (await saved()); i++) await page.waitForTimeout(500);
  assert.equal(await saved(), 0);
});

test("after one visit everything opens without internet", async () => {
  await open();
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForFunction(() => navigator.serviceWorker.controller);
  await page.context().setOffline(true);
  server.closeAllConnections();
  await page.goto(`${url}#/story/candle/original`);
  await page.reload();
  await page.waitForSelector(".row");
  await page.waitForFunction(() => document.querySelector(".painting").naturalWidth > 0);
  await page.goto(`${url}#/search/${encodeURIComponent("مروت")}`);
  await page.waitForSelector(".meaning .entry");
});
