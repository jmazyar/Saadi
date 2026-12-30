// views.js — makes the HTML of each page. Nothing here changes the page by itself: main.js does.
import { WORDS, LANGUAGES } from "./words.js";
import { esc, num } from "./html.js";

const REPO = "https://github.com/jmazyar/Saadi";
/** The books by the names of their pages; the first letter begins the names of their chapters. */
export const BOOKS = ["gulistan", "bustan", "divan", "other"];
const band = '<div class="band" aria-hidden="true"></div>';

export function header({ lang, page }) {
  const t = WORDS[lang];
  const link = (name) => `<a href="#/${name}"${page === name ? ' aria-current="page"' : ""}>${name === "pictures" ? t.gallery : t[name]}</a>`;
  return `<a class="brand" href="#/"><img src="icons/mark-96.png" alt="" width="44" height="44"><strong>${t.name}</strong></a>
<nav aria-label="${t.name}">${["stories", "advice", ...BOOKS, "pictures", "search"].map(link).join("")}</nav>
<select id="language" aria-label="${t.language}">${Object.entries(LANGUAGES).map(([id, name]) => `<option value="${id}" lang="${id}"${id === lang ? " selected" : ""}>${name}</option>`).join("")}</select>`;
}

/** A credit whose details show when it is clicked. */
const credit = (name, details) => `<details class="credit"><summary>${name}</summary><p>${details}</p></details>`;

export function footer({ lang }) {
  const t = WORDS[lang];
  return `<span>${t.by}</span>${credit(t.persianText, t.persianBy)}${credit(t.englishText, t.englishBy)}${credit(t.dictionary, t.dictionaryBy)}${credit(t.simpleText, t.simpleBy)}${credit(t.pictures, t.picturesBy)}<a href="${REPO}">GitHub</a><a href="https://github.com/sponsors/jmazyar">${t.sponsor}</a>`;
}

/** The small picture of a story. */
const small = (story, width, height) => `<img src="img/${story.id}-small.avif" alt="" width="${width}" height="${height}" loading="lazy">`;

/** A story with its picture. */
const storyCard = (story, index, lang) => `<a class="card" href="#/story/${story.id}">${small(story, 440, 616)}
<small>${WORDS[lang].themes[story.theme]}</small><strong>${esc(story.title)}</strong><span>${esc(story.blurb)}</span></a>`;

/** The Persian words of Saadi: couplets, or a sentence of his prose. */
const saadi = (verse) => `<div class="persian" dir="rtl" lang="fa">${verse.map((v) => (Array.isArray(v) ? couplet(v) : `<p class="saying">${esc(v)}</p>`)).join("")}</div>`;
const couplet = ([a, b], attributes = "") => `<p class="couplet"${attributes}><span>${esc(a)}</span> <span>${esc(b)}</span></p>`;

const divisor = (a, b) => (b ? divisor(b, a % b) : a);
/** A step of at least `from` that has no common divisor with `length`, so that going on by it every item has its turn. */
export const stride = (from, length) => (divisor(from, length) === 1 ? from : stride(from + 1, length));
/** The advice of a day: the same for everyone, and another one each day. */
export const storyOfDay = (stories, date = new Date()) => stories[(Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 864e5) * stride(7, stories.length)) % stories.length];

export function dailyAdvice(story, lang) {
  const t = WORDS[lang];
  return `<h2>${t.daily}</h2>${saadi(story.verse.slice(0, 2))}<p class="advice-text">${esc(story.advice)}</p>
<p class="today"><b>${t.today}</b> ${esc(story.today)}</p>
<p class="buttons"><a class="button gold" href="#/story/${story.id}">${t.readStory}</a><button type="button" class="button line-button" data-another="${story.id}">${t.another}</button></p>`;
}

const SHOWN = ["snow-water", "wolf-cub", "branch-cutter", "dawn-chorus", "ghazali-asks", "dancing-camel"]; // pictures of the gallery on the first page
const FAMOUS = ["children-of-adam", "boat", "raindrop", "fox", "clay", "abraham", "candle", "merchant"];

export function home({ index, lang, today }) {
  const t = WORDS[lang];
  const bookCard = (id, page) => `<div><h3>${t.books[id][0]}</h3><p>${t.books[id][1]}</p><p><a class="button red" href="#/${page}">${t.openBook}</a></p></div>`;
  return `<section class="hero"><picture><source media="(max-width: 700px)" srcset="img/hero-small.avif" width="1200" height="800"><img src="img/hero.avif" alt="${esc(t.heroAlt)}" width="2200" height="949" fetchpriority="high"></picture>
<div class="hero-text"><h1>${t.title}</h1><p>${t.sub}</p><div class="buttons">
<a class="button gold" href="#/stories">${t.start}</a><button type="button" class="button line-button" data-install>${t.install}</button></div></div></section>${band}
<section class="daily" id="daily" aria-live="polite">${dailyAdvice(today, lang)}</section>
<section class="paper"><h2>${t.famous}</h2><div class="cards">${FAMOUS.map((id) => storyCard(index.stories.find((s) => s.id === id), index, lang)).join("")}</div>
<p class="after"><a class="button red" href="#/stories">${t.allStories} (${num(index.stories.length, lang)})</a></p></section>
<section class="green"><h2>${t.themesTitle}</h2><ul class="themes">${index.themes.map((id) => `<li><a href="#/advice/${id}"><strong>${t.themes[id]}</strong><span>${t.themeText[id]}</span></a></li>`).join("")}</ul></section>
<section class="gallery-page"><h2>${t.gallery}</h2><p class="intro">${t.galleryText}</p>${frames(pictured(index).filter((s) => SHOWN.includes(s.id)), "")}
<p class="after"><a class="button gold" href="#/pictures">${t.allPictures} (${num(pictured(index).length, lang)})</a></p></section>
<section class="paper"><h2>${t.booksTitle}</h2><div class="two-books">${BOOKS.map((page) => bookCard(page[0], page)).join("")}</div></section>${band}
<section class="offline"><div><h2>${t.offTitle}</h2><p>${t.offText}</p></div><div class="buttons"><button type="button" class="button gold" data-install>${t.install}</button></div></section>`;
}

const filter = (page, now, items) => `<p class="filter">${items.map(([id, text]) => `<a href="#/${page}${id ? `/${id}` : ""}"${id === now ? ' aria-current="true"' : ""}>${text}</a>`).join("")}</p>`;

const PER_PAGE = 24; // stories or pictures on one page: full rows of 2, 3, 4 or 6
/** How many pages a list has. */
const pagesOf = (list) => Math.max(1, Math.ceil(list.length / PER_PAGE));
/** The address of one page of a list; the first one has no number. */
const pageAddress = (base, at) => `#/${base}${at > 1 ? `/${at}` : ""}`;
/** A row of numbers, one for each of `links` = [[address, name, another sign than its number], …]. More than MANY stand in one row that moves sideways, as all do on a phone. */
const MANY = 60;
const numbers = (links, now, lang) => `<span class="numbers${links.length > MANY ? " many" : ""}">${links.map(([href, name, sign], i) => `<a href="${href}" title="${esc(name)}" aria-label="${esc(name)}"${i === now ? ' aria-current="page"' : ""}>${sign ?? num(i + 1, lang)}</a>`).join("")}</span>`;
/** The links to all pages of a long list. Swiping follows them too (see swipe.js). */
function pager(list, at, base, lang) {
  const t = WORDS[lang], last = pagesOf(list);
  if (last === 1) return "";
  const all = Array.from({ length: last }, (_, i) => [pageAddress(base, i + 1), `${t.page} ${num(i + 1, lang)}`]);
  const step = (n, name, way) => (n >= 1 && n <= last ? `<a class="step" data-turn="${way}" href="${pageAddress(base, n)}">${name}</a>` : "");
  return `<nav class="pager" aria-label="${t.pages}">${step(at - 1, t.prev, "prev")}${numbers(all, at - 1, lang)}${step(at + 1, t.next, "next")}</nav>`;
}
const onPage = (list, at) => list.slice((at - 1) * PER_PAGE, at * PER_PAGE);

/** One page of the stories, or nothing if there is no such page. */
export function stories({ index, lang, only, at }) {
  const t = WORDS[lang];
  const list = index.stories.filter((s) => !only || s.theme === only || s.section.chapter.id === only || s.place[0] === only[0] && BOOKS.includes(only));
  if (!list.length || at < 1 || at > pagesOf(list)) return null;
  const here = onPage(list, at);
  const chapters = index.chapters.filter((c) => here.some((s) => s.section.chapter === c));
  return `<section class="paper full"><h1>${t.stories}</h1>${filter("stories", only, [["", t.all], ...BOOKS.filter((page) => index.stories.some((s) => s.place[0] === page[0])).map((page) => [page, t[page]]), ...index.themes.map((id) => [id, t.themes[id]])])}
${chapters.map((c) => `<h2 class="of-chapter"><small>${t.books[c.id[0]][0]}</small> ${chapterName(c, lang)}</h2><div class="cards small">${here.filter((s) => s.section.chapter === c).map((s) => storyCard(s, index, lang)).join("")}</div>`).join("")}${pager(list, at, only ? `stories/${only}` : "stories", lang)}</section>`;
}

const SOME = 6; // how many advices of each theme, and stories of each chapter, stand where all themes or chapters are together:
const some = (list) => list.slice(0, SOME);
export function advice({ index, lang, only }) {
  const t = WORDS[lang];
  const of = (id) => index.stories.filter((s) => s.theme === id);
  return `<section class="paper full"><h1>${t.adviceTitle}</h1><p class="intro">${t.adviceText}</p>
${filter("advice", only, [["", t.all], ...index.themes.map((id) => [id, t.themes[id]])])}
${index.themes.filter((id) => !only || id === only).map((id) => `<section class="theme"><h2>${t.themes[id]}</h2><p class="intro">${t.themeText[id]}</p>${(only ? of(id) : some(of(id))).map((s) => `<article class="counsel">
<a href="#/story/${s.id}" tabindex="-1" aria-hidden="true">${small(s, 110, 154)}</a>
<div><p class="advice-text">${esc(s.advice)}</p>${saadi(s.verse.slice(0, 1))}<p class="today"><b>${t.today}</b> ${esc(s.today)}</p><p><a href="#/story/${s.id}">${esc(s.title)}</a></p></div></article>`).join("")}${only || of(id).length <= SOME ? "" : `<p class="after"><a class="button red" href="#/advice/${id}">${t.allOf} ${t.themes[id]} (${num(of(id).length, lang)})</a></p>`}</section>`).join("")}</section>`;
}

/** The title of a section in lists: what it tells, or its first words where it has only a number. */
const listed = (s, lang) => (s.id[0] === "g" || lang === "fa" || s.chapter.alone ? `${esc(s.title)}<small dir="auto">${esc(s.start[lang] || s.start.fa)}</small>` : esc(s.title));
const chapterName = (c, lang) => (c.id.slice(1) === "0" ? "" : `${num(Number(c.id.slice(1)), lang)}. `) + esc(c.title);

export function book({ index, lang, id }) {
  const t = WORDS[lang];
  return `<section class="paper full"><h1>${t.books[id][0]}</h1><p class="intro">${t.books[id][1]}</p>
${index.books[id].map((c) => {
    const mine = index.stories.filter((s) => s.section.chapter === c);
    return `<div class="chapter" id="chapter-${c.id}"><div><h2><a href="#/read/${c.sections[0].id}">${chapterName(c, lang)}</a></h2>
<details><summary>${num(c.sections.length, lang)} ${t.parts(c.sections.length)}${lang === "en" && c.alone ? ` <i>${t.onlyPersian}</i>` : ""}</summary><ol class="parts">${c.sections.map((s) => `<li><a href="#/read/${s.id}">${listed(s, lang)}</a>${lang === "en" && !s.start.en && !c.alone ? ` <i>${t.onlyPersian}</i>` : ""}</li>`).join("")}</ol></details></div>
<div class="chapter-stories">${some(mine).map((s) => `<a class="mini" href="#/story/${s.id}">${small(s, 60, 84)}<span><strong>${esc(s.title)}</strong><span>${esc(s.blurb)}</span></span></a>`).join("")}${mine.length > SOME ? `<a class="button red-line" href="#/stories/${c.id}">${t.chapterStories} (${num(mine.length, lang)})</a>` : ""}</div></div>`;
  }).join("")}<p class="source">${t.translation[id]} ${t.oldText}</p></section>`;
}

/** The text of one section, Persian and English side by side. Every block can be reached: p0, p1, … and pe0, pe1, … */
export function text(section, { lang, view }) {
  const t = WORDS[lang];
  const note = (words) => `<p class="note" lang="${lang}" dir="auto">${words}</p>`;
  const persian = section.persian.length ? section.persian.map((b, i) => (Array.isArray(b) ? couplet(b, ` id="p${i}"`) : `<p class="prose" id="p${i}">${esc(b)}</p>`)).join("") : note(t.noPersian);
  const mark = (p) => esc(p).replace(/\s?\[(\d+)\]/g, "<sup>$1</sup>").replaceAll("\n", "<br>");
  const english = section.english.length ? section.english.map((p, i) => `<p id="pe${i}"${p.includes("\n") ? ' class="poem"' : ""}>${mark(p)}</p>`).join("") : note(section.id[0] === "o" ? t.notTranslated : t.noEnglish);
  const notes = view !== "fa" && section.notes ? `<details class="notes" lang="en" dir="ltr"><summary lang="${lang}" dir="auto">${t.notes}</summary>${Object.entries(section.notes).map(([n, x]) => `<p><sup>${n}</sup> ${esc(x)}</p>`).join("")}</details>` : "";
  return `<div class="row">${view === "en" ? "" : `<div class="persian" dir="rtl" lang="fa">${persian}</div>`}${view === "fa" ? "" : `<div class="english" dir="ltr" lang="en">${english}</div>`}</div>${notes}`;
}

/** Says that the words of the text can be opened (see dictionary.js). */
const wordHint = (lang, view) => (view === "en" ? "" : `<p class="word-hint">${WORDS[lang].wordHint}</p>`);

function viewSwitch(lang, view) {
  const t = WORDS[lang];
  const b = (id, text, l = "") => `<button type="button" data-view="${id}"${l} aria-pressed="${view === id}">${text}</button>`;
  return `<div class="seg" role="group" aria-label="${t.show}">${b("both", t.both)}${b("fa", t.persian, ' lang="fa"')}${b("en", t.english, ' lang="en"')}</div>`;
}

const heading = (item, view, lang) => {
  const en = `<span class="t-en" lang="en" dir="ltr">${esc(item.en)}</span>`;
  const fa = `<span class="t-fa" lang="fa" dir="rtl">${esc(item.fa)}</span>`;
  return `<h1>${view === "both" ? (lang === "fa" ? fa + en : en + fa) : view === "en" ? en : fa}</h1>`;
};

/** The number of a part in its chapter, as in its title. A story that only the English translation has (g2-e29) has none. */
const partSign = (s, lang) => { const n = Number(s.id.split("-")[1]); return n ? num(n, lang) : "+"; };
/** The links to all of `list`, with what they are, and to the previous and the next page. Swiping follows them too (see swipe.js). */
const turn = ({ before, after, prev, next, href, list, now, name = "", lang }) => `<nav class="turn">${list.length > 1 ? `${name && `<p>${name}</p>`}${numbers(list.map((x, i) => [href(x), x.place ? `${num(i + 1, lang)}. ${x.title}` : x.title, x.place ? undefined : partSign(x, lang)]), list.indexOf(now), lang)}` : ""}${before ? `<a class="button red-line" data-turn="prev" href="${href(before)}"><small>${prev}</small>${esc(before.title)}</a>` : "<span></span>"}${after ? `<a class="button red" data-turn="next" href="${href(after)}"><small>${next}</small>${esc(after.title)}</a>` : ""}</nav>`;

/** What a story teaches: Saadi's own words, the advice, and something to do. */
function lesson(s, lang) {
  const t = WORDS[lang];
  return `<section class="wisdom" aria-labelledby="lesson"><h2 id="lesson">${t.lesson}</h2><p class="advice-text">${esc(s.advice)}</p>
<h3>${t.verse}</h3>${saadi(s.verse)}${s.meaning ? `<p class="meaning-of">${esc(s.meaning)}</p>` : ""}<p class="said"><a href="#/read/${s.place}/${s.at}">${t.versePlace}</a></p>
<p class="today"><b>${t.today}</b> ${esc(s.today)}</p></section>`;
}

/** Which old page a picture is from. The names stay in English. */
const oldPage = (c) => `<span lang="en" dir="ltr"><a href="${esc(c.url)}" rel="noopener">${esc(c.title)}</a>, ${[c.artist, c.date, c.place, c.licence, c.restored].filter(Boolean).map(esc).join(", ")}</span>`;
function pictureSource(c, lang) {
  const t = WORDS[lang];
  if (c.painted) return t.picturePainted;
  return `${t.pictureFrom} ${oldPage(c)}`;
}

/** The stories in the order of the gallery: "old" pages, "new" ones, or all of them, the old ones first. */
export const pictured = (index, kind) => {
  const isNew = (s) => Boolean(index.pictures[s.id].painted);
  const all = index.stories;
  return [...(kind === "new" ? [] : all.filter((s) => !isNew(s))), ...(kind === "old" ? [] : all.filter(isNew))];
};
const frames = (list, kind) => `<div class="gallery">${list.map((s) => `<a href="#/pictures/${s.id}${kind ? `/${kind}` : ""}"><img src="img/${s.id}-small.avif" alt="" width="440" height="616" loading="lazy"><span>${esc(s.title)}</span></a>`).join("")}</div>`;
export const KINDS = ["old", "new"];

/** One page of the gallery, or nothing if there is no such page. */
export function pictures({ index, lang, kind, at }) {
  const t = WORDS[lang];
  const list = pictured(index, kind);
  if (at < 1 || at > pagesOf(list)) return null;
  return `<section class="gallery-page"><h1>${t.gallery}</h1><p class="intro">${t.galleryText}</p>
${filter("pictures", kind, [["", t.all], ["old", t.oldPictures], ["new", t.newPictures]])}
${frames(onPage(list, at), kind)}${pager(list, at, kind ? `pictures/${kind}` : "pictures", lang)}
<p class="source">${t.picturesText}</p><p class="source">${t.firstPage}: ${pictureSource(index.pictures.hero, lang)}</p></section>`;
}

/** One picture, as large as the screen allows. */
export function picture({ index, story: s, lang, kind }) {
  const t = WORDS[lang];
  const list = pictured(index, kind), at = list.indexOf(s), end = kind ? `/${kind}` : "";
  return `<section class="viewer"><p class="where"><a href="${pageAddress(`pictures${end}`, Math.floor(at / PER_PAGE) + 1)}">${t.gallery}</a> <span>${num(at + 1, lang)} ${t.of} ${num(list.length, lang)}</span></p>
<figure><img class="painting" src="img/${s.id}.avif" alt="${esc(s.alt)}" width="1000" height="1400"><figcaption><h1>${esc(s.title)}</h1><p>${pictureSource(index.pictures[s.id], lang)}</p><p class="buttons"><a class="button gold" href="#/story/${s.id}">${t.readStory}</a></p></figcaption></figure>
${turn({ before: list[at - 1], after: list[at + 1], prev: t.prev, next: t.next, href: (x) => `#/pictures/${x.id}${end}`, list, now: s, lang })}</section>`;
}

/** A story: in simple words, or (with `section`) as Saadi wrote it. */
export function story({ index, story: s, section, lang, view }) {
  const t = WORDS[lang];
  const at = index.stories.indexOf(s), c = s.section.chapter;
  const end = section ? "/original" : "";
  const choice = (to, text, on) => `<a href="#/story/${s.id}${to}"${on ? ' aria-current="true"' : ""}>${text}</a>`;
  const simple = () => `<h1><span>${esc(s.title)}</span>${lang === "fa" ? "" : `<span class="t-fa" lang="fa" dir="rtl">${esc(s.fa)}</span>`}</h1>
<div class="tale">${s.text.map((p) => `<p>${esc(p)}</p>`).join("")}</div>${lesson(s, lang)}
<p class="buttons"><a class="button red" href="#/story/${s.id}/original">${t.readOriginal}</a></p><p class="source">${t.simpleNote}</p>`;
  const original = () => `${heading(s, view, lang)}<p class="blurb">${esc(s.blurb)}</p>${wordHint(lang, view)}${text(section, { lang, view })}${view === "fa" ? "" : `<p class="source">${t.translation[s.place[0]]}</p>`}`;
  return `<div class="reader" style="--ground:${s.colour}">
<figure><img class="painting" src="img/${s.id}.avif" alt="${esc(s.alt)}" width="1000" height="1400"><figcaption>${pictureSource(index.pictures[s.id], lang)}</figcaption></figure>
<article><div class="tools"><nav class="seg" aria-label="${t.how}">${choice("", t.simple, !section)}${choice("/original", t.original, section)}</nav>${section ? viewSwitch(lang, view) : `<a class="tag" href="#/stories/${s.theme}">${t.themes[s.theme]}</a>`}<a href="#/read/${s.place}">${t.inBook}</a></div>
${section ? original() : simple()}
${turn({ before: index.stories[at - 1], after: index.stories[at + 1], prev: t.prevStory, next: t.nextStory, href: (x) => `#/story/${x.id}${end}`, list: index.stories.filter((x) => x.section.chapter === c), now: s, name: `${t.books[c.id[0]][0]}${t.comma} ${chapterName(c, lang)}`, lang })}<p class="swipe-hint">${t.swipe}</p>
</article></div>`;
}

export function section({ index, at, section: s, lang, view }) {
  const t = WORDS[lang];
  const info = index.sections[at];
  const c = info.chapter, id = c.id[0], page = BOOKS.find((b) => b[0] === id);
  const same = (x) => (x?.id[0] === id ? x : undefined);
  const mine = index.stories.filter((x) => x.section === info);
  if (c.alone) view = "fa"; // there is no translation to choose
  return `<div class="reader in-book" style="--ground:${{ g: "#6a2233", b: "#14504f", d: "#472450", o: "#1c2f5a" }[id]}">
<aside><h2><a href="#/${page}">${t.books[id][0]}</a></h2><h3>${chapterName(c, lang)}</h3><ol>${c.sections.map((x) => `<li><a href="#/read/${x.id}"${x === info ? ' aria-current="page"' : ""}>${listed(x, lang)}</a></li>`).join("")}</ol></aside>
<article><div class="tools">${c.alone ? "" : viewSwitch(lang, view)}<a class="only-small" href="#/${page}">${t.chapters}</a></div>
<p class="where">${t.books[id][0]}${t.comma} ${chapterName(c, lang)}</p>${heading(s, c.alone && lang === "en" ? "both" : view, lang)}
${mine.map((x) => `<a class="belongs" href="#/story/${x.id}">${small(x, 60, 84)}<span>${t.partOf}<strong>${esc(x.title)}</strong></span></a>`).join("")}
${wordHint(lang, view)}${text(s, { lang, view })}
${c.alone ? (lang === "en" ? `<p class="source">${t.alone}</p>` : "") : view === "fa" ? "" : `<p class="source">${t.translation[id]}</p>`}
${turn({ before: same(index.sections[at - 1]), after: same(index.sections[at + 1]), prev: t.prev, next: t.next, href: (x) => `#/read/${x.id}`, list: c.sections, now: info, name: `${t.books[id][0]}${t.comma} ${chapterName(c, lang)}`, lang })}<p class="swipe-hint">${t.swipe}</p>
</article></div>`;
}

const EXAMPLES = ["درویش", "مروت", "قناعت", "خلعت", "کیمیا"]; // words of Saadi for the dictionary
export function search({ lang, query }) {
  const t = WORDS[lang];
  return `<section class="paper full"><h1>${t.searchTitle}</h1><form id="search" role="search"><label for="q">${t.searchLabel}</label><div class="search-row"><input id="q" type="search" dir="auto" autocomplete="off" value="${esc(query)}"><button class="button red">${t.searchGo}</button></div></form><div id="explained"></div><p id="status" role="status"></p><div id="results"></div>
<details class="moein"${query ? "" : " open"}><summary><h2>${t.moeinTitle}</h2></summary>${t.moeinText.map((p) => `<p>${p}</p>`).join("")}
<p>${t.moeinTry} ${EXAMPLES.map((w) => `<a lang="fa" href="#/search/${encodeURIComponent(w)}">${w}</a>`).join(" ")}</p></details></section>`;
}

export const titleResults = (items, lang) => `<h2>${WORDS[lang].titles}</h2><ul class="found">${items.map((i) => `<li><a href="${i.href}">${esc(i.title)}</a></li>`).join("")}</ul>`;

export function textResults(items, lang) {
  return `<h2>${WORDS[lang].texts}</h2><ul class="found">${items.map((r) => `<li><a href="#/read/${r.section.id}/${r.block}"><small>${esc(r.book ?? WORDS[lang].books[r.section.id[0]][0])}${WORDS[lang].comma} ${esc(r.title)}</small><span class="hit-${r.lang}" lang="${r.lang}" dir="${r.lang === "fa" ? "rtl" : "ltr"}">${esc(r.text)}</span></a></li>`).join("")}</ul>`;
}

/** The meaning of the word that is searched, with other words that begin like it. */
export function meaningCard(html, more, lang) {
  const t = WORDS[lang];
  const links = more.slice(0, 60).map((w) => `<a lang="fa" href="#/search/${encodeURIComponent(w)}">${esc(w)}</a>`).join(" ");
  return `<section class="meaning"><h2>${t.meaning}</h2>${html}${more.length ? `<details class="more-words"><summary>${t.moreWords(num(more.length, lang))}</summary><p dir="rtl">${links}</p></details>` : ""}</section>`;
}

export const message = (text, retry) => `<section class="paper full"><p>${text}</p>${retry ? `<p><button type="button" class="button red" data-retry>${retry}</button></p>` : ""}</section>`;

/** The window for installing: a button where the browser can do it (`ready`), otherwise how it is done by hand. */
export function installHelp(lang, ready) {
  const t = WORDS[lang];
  return `<h2>${t.helpTitle}</h2>${ready ? `<p>${t.offText}</p><p><button type="button" class="button gold" data-install>${t.install}</button></p>` : `<ul>${t.help.map((x) => `<li>${x}</li>`).join("")}</ul>`}<form method="dialog"><button class="button red">${t.close}</button></form>`;
}
