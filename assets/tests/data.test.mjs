// Tests of the books, the stories and the dictionary. Run with:  cd assets && npm test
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
  assert.deepEqual(index.chapters.map((c) => c.id), [...Array(9).keys()].map((n) => `g${n}`).concat([...Array(11).keys()].map((n) => `b${n}`), ["o1", "o2", "o3", "o4"]));
  for (const c of index.chapters) assert.deepEqual(c.sections.map((s) => s[0]), books.get(c.id).sections.map((s) => s.id));
  assert.equal(sections.size, 541);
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

test("every picture says where it is from: a named old page with a licence and a link, or painted for the app", () => {
  const ids = new Set(["hero", ...index.stories.map((s) => s.id)]);
  assert.deepEqual(Object.keys(credits).filter((id) => !ids.has(id)), []);
  for (const [id, { painted, cuts, ...credit }] of Object.entries(credits)) {
    if (painted) continue;
    for (const c of [credit, ...cuts]) {
      assert.ok(c.title && c.licence, id);
      assert.match(c.url, /^https?:\/\//, id);
    }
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
