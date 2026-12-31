// Tests of the books, the stories and the dictionary. Run with:  cd dev && npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync, statSync } from "node:fs";
import { WORDS } from "../../web/js/words.js";
import { plain } from "../../web/js/search.js";
import { lookUp, lookUpComplete } from "../../web/js/dictionary.js";

const web = new URL("../../web/", import.meta.url);
const json = (path) => JSON.parse(readFileSync(new URL(path, web), "utf8"));
const index = json("data/index.json");
const credits = json("data/pictures.json");
const books = new Map(index.chapters.map((c) => [c.id, json(`data/book/${c.id}.json`)]));
const sections = new Map([...books.values()].flatMap((c) => c.sections).map((s) => [s.id, s]));

test("the books are there, and the list matches the chapters", () => {
  assert.deepEqual(index.chapters.map((c) => c.id), [...Array(9).keys()].map((n) => `g${n}`).concat([...Array(11).keys()].map((n) => `b${n}`), [...Array(14).keys()].map((n) => `d${n + 1}`), [...Array(7).keys()].map((n) => `o${n + 1}`)));
  for (const c of index.chapters) assert.deepEqual(c.sections.map((s) => s[0]), books.get(c.id).sections.map((s) => s.id));
  assert.equal(sections.size, 1966);
});

test("every part has a title in both languages and a text", () => {
  for (const c of index.chapters) for (const [id, fa, en] of c.sections) {
    const s = sections.get(id);
    assert.ok(fa && en, id);
    assert.ok(s.persian.length || s.english.length, `${id} is empty`);
    for (const b of s.persian) assert.ok(typeof b === "string" ? b.trim() : b.length === 2 && b.every((h) => h.trim()), `${id}: ${b}`);
    for (const n of s.english.join(" ").matchAll(/\[(\d+)\]/g)) assert.ok(s.notes?.[n[1]], `${id}: note ${n[1]} is missing`);
  }
});

test("the poems are whole, and only the works without a translation are marked so", () => {
  assert.equal(books.get("d1").sections.length, 637);
  assert.match(sections.get("d1-1").persian[0][0], /دفتر/);
  for (const c of index.chapters) for (const [id] of c.sections) if (c.alone) assert.ok(sections.get(id).persian.length && !sections.get(id).english.length, id);
  // the tales of the other works are left out of the search, because their text stands in full in another chapter
  const full = plain(index.chapters.filter((c) => c.alone).flatMap((c) => books.get(c.id).sections.flatMap((s) => s.persian.flat())).join(" "));
  for (const c of index.chapters.filter((x) => x.taken)) for (const s of books.get(c.id).sections) for (const line of s.persian.flat()) assert.ok(full.includes(plain(line)), `${s.id}: ${line}`);
});

test("known tales stand beside their translation", () => {
  const has = (id, fa, en) => { const s = sections.get(id); assert.match(s.persian.flat().join(" "), fa); assert.match(s.english.join(" "), en); };
  has("g1-7", /کشتی/, /boat/);
  has("g1-10", /بنی.?آدم/, /sons of Adam/);
  has("b9-12", /بچهٔ گرگ/, /wolf-cub/);
  has("b10-1", /مناجات شوریده/, /prayer of one distracted/);
  assert.equal(index.stories.find((s) => s.id === "fox").place[0], "b");
});

test("every story is whole in both languages: text, advice, something to do, and Saadi’s own words", () => {
  assert.equal(new Set(index.stories.map((s) => s.id)).size, index.stories.length);
  assert.equal(new Set(index.stories.map((s) => s.place)).size, index.stories.length, "a tale is told twice");
  for (const lang of ["fa", "en"]) {
    const texts = json(`data/stories/${lang}.json`);
    assert.deepEqual(Object.keys(texts).sort(), index.stories.map((s) => s.id).sort());
    for (const [id, s] of Object.entries(texts)) {
      for (const key of ["title", "blurb", "advice", "today", "alt"]) assert.ok(s[key]?.trim(), `${lang} ${id}: ${key}`);
      assert.ok(s.text.length >= 2, `${lang} ${id} is short`);
      if (lang === "en") assert.ok(s.verse?.trim(), `${id}: the meaning of the verse`);
    }
  }
});

test("the words quoted under a story stand at the place it leads to", () => {
  for (const s of index.stories) {
    const text = plain(sections.get(s.place).persian.flat().join(" "));
    for (const line of s.verse.flat()) assert.ok(text.includes(plain(line)), `${s.id}: ${line}`);
    assert.ok(sections.get(s.place).persian[s.at], `${s.id}: block ${s.at}`);
  }
});

test("every story has its painting in two sizes or none, a colour and a theme with a name", () => {
  for (const s of index.stories) {
    for (const end of ["", "-small"]) assert.equal(existsSync(new URL(`img/${s.id}${end}.avif`, web)), s.id in credits, `${s.id}${end}.avif`);
    if (s.id in credits) for (const end of ["", "-small"]) assert.ok(statSync(new URL(`img/${s.id}${end}.avif`, web)).size > 5000, `${s.id}${end}.avif is empty`);
    assert.match(s.colour, /^#[0-9a-f]{6}$/);
    for (const t of Object.values(WORDS)) assert.ok(t.themes[s.theme] && t.themeText[s.theme], s.theme);
  }
});

test("every story has a picture, which says where it is from: a named old page with a licence and a link, or painted for the app", () => {
  const ids = new Set(["hero", ...index.stories.map((s) => s.id)]);
  assert.deepEqual(Object.keys(credits).sort(), [...ids].sort());
  for (const [id, { painted, title, licence, url }] of Object.entries(credits)) {
    if (painted) continue;
    assert.ok(title && licence, id);
    assert.match(url, /^https?:\/\//, id);
  }
});

test("both languages have every word of the interface", () => {
  const keys = (o, at = "") => Object.entries(o).flatMap(([k, v]) => (v && typeof v === "object" && !Array.isArray(v) ? keys(v, `${at}${k}.`) : [at + k])).sort();
  assert.deepEqual(keys(WORDS.fa), keys(WORDS.en));
});

const dictionary = json("data/dictionary.json");
const known = (word) => { const f = lookUp(dictionary, word); return Boolean(f && (f.name || f.words.length)); };
test("the dictionary explains nearly every word of the books", () => {
  const words = [...sections.values()].flatMap((s) => s.persian.flat()).join(" ").split(/[^\u0621-\u065f\u0670-\u06d3\u200c]+/).filter((w) => w.length > 1);
  const some = words.filter((_, i) => i % 11 === 0);
  const unknown = some.filter((w) => !known(w));
  assert.ok(unknown.length / some.length < 0.02, `${unknown.length} of ${some.length}: ${unknown.slice(0, 20).join(" ")}`);
});

test("the complete Moein dictionary is there", () => {
  const moein = json("data/moein.json");
  assert.ok(moein.length > 35000);
  const found = lookUpComplete(moein, "درویش", lookUp(dictionary, "درویش"));
  assert.ok(found.words.length);
});

test("the stories of the app are the newest ones (after a change: python3 dev/text/export.py)", () => {
  const told = { en: json("data/stories/en.json"), fa: json("data/stories/fa.json") };
  for (const file of ["gulistan", "bustan", "other"]) for (const block of readFileSync(new URL(`../text/src/stories/${file}.txt`, import.meta.url), "utf8").split(/^## /m).slice(1)) {
    const [id, ...lines] = block.trim().split("\n");
    for (const line of lines) {
      const [, lang, field, words] = line.match(/^(en|fa)\.(\w+): (.*)$/) ?? [];
      if (lang) assert.equal(told[lang][id][field], words.trim(), `${id}, ${lang}.${field}`);
      else if (line.trim() && !/^\w+: /.test(line)) assert.ok([...told.en[id].text, ...told.fa[id].text].includes(line.trim()), `${id}: ${line.slice(0, 60)}`);
    }
  }
});
