// Tests for web/js/search.js. Run with:  cd assets && npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { plain, matcher, searchChapter, excerpt } from "../../web/js/search.js";

const matches = (text, query) => matcher(query)(text);

test("Persian letters, vowel signs and half-spaces are compared in one form", () => {
  assert.equal(plain("كيخسرو"), plain("کیخسرو"));
  assert.equal(plain("می‌رود"), plain("میرود"));
  assert.ok(matches("پادشاهی با غلامی عَجَمی در کشتی نشست", "عجمی"));
});

test("a word typed with a half-space is also found where its parts are written apart", () => {
  assert.ok(matches("بنی آدم اعضای یکدیگرند", "بنی‌آدم"));
  assert.ok(matches("بنی‌آدم اعضای یکدیگرند", "بنی‌آدم"));
  assert.ok(!matches("آدم و بنی", "بنی‌آدم"));
});

test("a long paragraph is shown around the word that was found, also in its older spelling", () => {
  const long = `${"word ".repeat(100)}Hatim Tai${" word".repeat(100)}`;
  assert.match(excerpt(long, "Hatem"), /Hatim/);
  assert.ok(excerpt(long, "Hatem").length < 220);
});

test("English ignores case, and finds the older spelling of a name", () => {
  assert.ok(matches("The Learned Man", "learned"));
  assert.ok(matches("They asked Hatim Tai", "Hatem"));
  assert.ok(matches("They asked Loqman", "Luqman"));
  assert.ok(!matches("They asked Loqman", "Hatem"));
  assert.ok(!matches("anything", "  "));
});

test("a chapter is searched in prose, verse and English, and each place is found", () => {
  const chapter = { sections: [{ id: "g1-1", fa: "", en: "", persian: ["پادشاهی را شنیدم", ["بنی آدم اعضای یکدیگرند", "که در آفرینش ز یک گوهرند"]], english: ["I heard a padshah", "The sons of Adam\nare limbs of each other"] }] };
  assert.deepEqual(searchChapter(chapter, "پادشاهی").map((r) => [r.block, r.lang]), [["0", "fa"]]);
  assert.deepEqual(searchChapter(chapter, "گوهرند").map((r) => r.block), ["1"]);
  assert.deepEqual(searchChapter(chapter, "Adam limbs").map((r) => [r.block, r.lang]), [["e1", "en"]]);
});
