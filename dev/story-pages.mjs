// story-pages.mjs — makes a plain page for every story in each language, one for every part of the books, lists of them, and sitemap.xml, for search engines:
// they do not see the pages of the app, which stand after a "#". The Publish workflow runs it; the pages are not kept in the repository.
//
//   node dev/story-pages.mjs FOLDER      (the folder of the app that is published, such as web)
//
// Persian: stories/ID.html, English: en/stories/ID.html; the lists are index.html beside them.
// Books: read/ID.html with the Persian text and the old English translation, and read/gulistan.html, bustan.html, divan.html and other.html as contents.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { esc } from "../web/js/html.js";
import { BOOKS, text } from "../web/js/views.js";
import { WORDS } from "../web/js/words.js";

const SITE = "https://jmazyar.github.io/Saadi/";
const LANGS = { fa: { folder: "stories/", up: "../", dir: "rtl", other: "en" }, en: { folder: "en/stories/", up: "../../", dir: "ltr", other: "fa" } };
const OWN = {
  fa: { list: "حکایت‌های سعدی به زبان ساده", about: "حکایت‌های گلستان، بوستان و آثار دیگر سعدی به زبان ساده، هر کدام با پند و بیتی از سعدی.", open: "باز کردن در برنامه",
    title: "حکایت‌های سعدی به زبان ساده | گلستان و بوستان", from: { g: "حکایت گلستان سعدی به زبان ساده", b: "حکایت بوستان سعدی به زبان ساده", o: "حکایت سعدی به زبان ساده" } },
  en: { list: "Saadi’s stories in simple words", about: "Stories from Saadi’s Gulistan, Bustan and other works in simple words, each with its advice and a verse.", open: "Open in the app",
    title: "Saadi’s stories in simple English | Gulistan and Bustan", from: { g: "A story from Saadi’s Gulistan", b: "A story from Saadi’s Bustan", o: "A story of Saadi" } },
};
const STYLE = `:root{color-scheme:light}body{margin:0;background:#f5ecd8;color:#2a1a12;font:19px/1.6 "Alegreya Sans",Vazirmatn,sans-serif}:lang(fa){line-height:2}
header,footer{background:#101f52;color:#fff7e2;padding:12px 20px;display:flex;flex-wrap:wrap;gap:6px 24px}header a,footer a{color:inherit}
main{max-width:42rem;margin:0 auto;padding:24px 20px 48px}h1,h2{line-height:1.3;color:#7c1f2c}h1{font:700 34px/1.3 Alegreya,serif}:lang(fa) h1,:lang(fa) h2{font-family:"Noto Nastaliq Urdu",serif;line-height:2.1}h2{font-size:23px}
img{display:block;width:min(100%,320px);height:auto;margin:0 auto 20px}blockquote{margin:16px 0;text-align:center;font:20px/2.2 "Noto Nastaliq Urdu",serif}blockquote p{margin:0}
.open{display:inline-block;padding:10px 22px;background:#7c1f2c;color:#fff7e2;text-decoration:none;border-radius:4px;font-weight:700}.turn{display:flex;justify-content:space-between;gap:16px;margin-top:28px}a{color:#7c1f2c}li{margin:6px 0}.note{font-size:16px}
.english{line-height:1.6;margin-top:28px;padding-top:20px;border-top:1px solid #c9a86a}.persian{line-height:2.1}.couplet{margin:14px 0;text-align:center}.couplet span{display:block}h1 small{display:block;font:22px/1.4 Alegreya,serif}li small{display:block;color:#5d4a3a}`;

const root = process.argv[2];
if (!root) { console.error("Say in which folder: node dev/story-pages.mjs web"); process.exit(1); }
const read = (name) => JSON.parse(readFileSync(new URL(`../web/data/${name}.json`, import.meta.url), "utf8"));
const { stories, chapters } = read("index"), pictures = read("pictures"), texts = { fa: read("stories/fa"), en: read("stories/en") };

/** What stands in the list of a search engine: without the vowel marks, as people type it. */
const plain = (words) => words.replace(/[\u064b-\u0652\u0670]/g, "").replace(/\s+/g, " ").trim();
/** At most so many letters, up to the end of a word. */
const short = (words, most) => (words.length > most ? `${words.slice(0, most).replace(/[\s،؛:.,;]+\S*$/, "")}…` : words);
const ORDER = ["", "اول", "دوم", "سوم", "چهارم", "پنجم", "ششم", "هفتم", "هشتم", "نهم", "دهم"];

const address = (lang, file) => `${SITE}${LANGS[lang].folder}${file}`;

/** A page of the stories stands in both languages; a page of the books (`folder`) only once, as it has both texts. */
function page({ lang, file, title, description, body, picture, folder }) {
  const { up, dir, other } = LANGS[lang], t = WORDS[lang], twice = !folder;
  folder ??= LANGS[lang].folder;
  const here = `${SITE}${folder}${file}`;
  const there = `${up}${LANGS[other].folder}${twice ? file : ""}`;
  writeFileSync(join(root, folder, file || "index.html"), `<!doctype html>
<html lang="${lang}" dir="${dir}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(plain(title))}</title>
<meta name="description" content="${esc(plain(description))}">
<link rel="canonical" href="${here}">
${twice ? `<link rel="alternate" hreflang="fa" href="${address("fa", file)}">
<link rel="alternate" hreflang="en" href="${address("en", file)}">
` : ""}<meta property="og:type" content="${file ? "article" : "website"}">
<meta property="og:title" content="${esc(plain(title))}">
<meta property="og:description" content="${esc(plain(description))}">
<meta property="og:url" content="${here}">
<meta property="og:image" content="${SITE}${picture || "icons/icon-512.png"}">
<link rel="icon" href="${up}icons/mark-96.png" type="image/png">
<link rel="stylesheet" href="${up}css/fonts.css">
<style>${STYLE}</style>
</head>
<body>
<header><a href="${up}?lang=${lang}">${t.name}</a><a href="${up}${LANGS[lang].folder}">${OWN[lang].list}</a>${BOOKS.map((b) => `<a href="${up}read/${b}.html">${t.books[b[0]][0]}</a>`).join("")}<a href="${there}" lang="${other}" hreflang="${other}">${other === "fa" ? "فارسی" : "English"}</a></header>
<main>
${body}
</main>
<footer><span>${t.by}</span>${twice ? `<span>${t.simpleNote}</span>` : ""}</footer>
</body>
</html>
`);
}

const files = [""];
for (const lang of Object.keys(LANGS)) {
  const { folder, up } = LANGS[lang], t = WORDS[lang], own = OWN[lang];
  mkdirSync(join(root, folder), { recursive: true });
  stories.forEach((s, i) => {
    const story = texts[lang][s.id], file = `${s.id}.html`;
    const [before, after] = [stories[i - 1], stories[i + 1]];
    const link = (x, words) => (x ? `<a href="${x.id}.html">${words}: ${esc(texts[lang][x.id].title)}</a>` : "<span></span>");
    const verse = s.verse.map((v) => `<p>${[v].flat().map(esc).join(" / ")}</p>`).join("");
    page({ lang, file, title: `${story.title} | ${own.from[s.place[0]]}`, description: `${own.from[s.place[0]]}: ${story.blurb} ${story.advice}`, body: `<article>
<h1>${esc(story.title)}</h1>
${pictures[s.id] ? `<img src="${up}img/${s.id}-small.avif" alt="${esc(story.alt)}" width="440" height="616">\n` : ""}${story.text.map((p) => `<p>${esc(p)}</p>`).join("\n")}
<h2>${t.lesson}</h2>
<p><strong>${esc(story.advice)}</strong></p>
<h2>${t.verse}</h2>
<blockquote lang="fa" dir="rtl">${verse}</blockquote>
${story.verse ? `<p><em>${esc(story.verse)}</em></p>\n` : ""}<p><strong>${t.today}:</strong> ${esc(story.today)}</p>
</article>
<p><a class="open" href="${up}?lang=${lang}#/story/${s.id}">${own.open}</a></p>
<p><a href="${up}read/${s.place}.html">${t.original}</a></p>
<nav class="turn">${link(before, t.prevStory)}${link(after, t.nextStory)}</nav>` });
    if (lang === "fa") files.push(file);
  });
  const lists = chapters.map((c) => [c, stories.filter((s) => c.sections.some(([id]) => id === s.place))]).filter(([, mine]) => mine.length);
  page({ lang, file: "", title: own.title, description: own.about, body: `<h1>${own.list}</h1>
<p>${own.about}</p>
<p><a class="open" href="${up}?lang=${lang}">${own.open}</a></p>
${lists.map(([c, mine]) => `<h2>${esc(`${t.books[c.id[0]][0]}${t.comma} ${c[lang]}`)}</h2>\n<ul>${mine.map((s) => `<li><a href="${s.id}.html">${esc(texts[lang][s.id].title)}</a></li>`).join("\n")}</ul>`).join("\n")}` });
}

// The books: every part once, in Persian with the old English translation under it.
const t = WORDS.fa, folder = "read/", parts = [];
mkdirSync(join(root, folder), { recursive: true });
/** "باب اول گلستان سعدی"; for the other works the name of the work. */
const chapterOf = (c) => {
  const n = Number(c.id.slice(1)), book = t.books[c.id[0]][0];
  return "od".includes(c.id[0]) ? `${c.fa} سعدی` : n ? `باب ${ORDER[n]} ${book} سعدی` : `${book} سعدی`;
};
const chapterIn = (c) => `Saadi, ${WORDS.en.books[c.id[0]][0]}, ${Number(c.id.slice(1)) && !"od".includes(c.id[0]) ? `chapter ${c.id.slice(1)}: ` : ""}${c.en}`;
for (const book of BOOKS) {
  const mine = chapters.filter((c) => c.id[0] === book[0]);
  const all = mine.flatMap((c) => read(`book/${c.id}`).sections.map((s) => [c, s]));
  const [bookName, about] = t.books[book[0]];
  all.forEach(([c, s], i) => {
    const link = (x, words) => (x ? `<a href="${x[1].id}.html">${words}: ${esc(x[1].fa)}</a>` : "<span></span>");
    const words = s.persian.flat().join(" ") || s.english.join(" ");
    const start = [s.persian.find((x) => !/^بِسْمِ/.test(x)) ?? s.en].flat()[0];
    const told = stories.filter((x) => x.place === s.id);
    page({ lang: "fa", folder, file: `${s.id}.html`, title: `${s.fa}${Number(c.id.slice(1)) ? t.comma : ""} ${chapterOf(c)}: ${short(plain(start), 45).replace(/[،؛:]$/, "")}`, description: `${short(plain(words), 110)} | ${chapterIn(c)}${s.en === c.en ? "" : `, ${s.en}`}${s.english.length ? ". Persian text with English translation" : ""}`, body: `<article>
<p class="note"><a href="${book}.html">${bookName}</a>${t.comma} ${esc(c.fa)}</p>
<h1>${esc(s.fa)}<small lang="en" dir="ltr">${esc(s.en)}</small></h1>
${text(s, { lang: "fa", view: c.alone ? "fa" : "both" })}
${c.alone ? "" : `<p class="note">${t.translation[book[0]]}</p>
`}</article>
${told.map((x) => `<p>${t.simple}: <a href="../stories/${x.id}.html">${esc(texts.fa[x.id].title)}</a> · <a href="../en/stories/${x.id}.html" lang="en" dir="ltr">${esc(texts.en[x.id].title)}</a></p>`).join("\n")}
<p><a class="open" href="../?lang=fa#/read/${s.id}">${OWN.fa.open}</a></p>
<nav class="turn">${link(all[i - 1], t.prev)}${link(all[i + 1], t.next)}</nav>` });
    parts.push(`${s.id}.html`);
  });
  page({ lang: "fa", folder, file: `${book}.html`, title: { divan: "دیوان سعدی: متن کامل غزلیات، قصاید، رباعیات و قطعات | Poems of Saadi", other: "مجالس پنجگانه و رسائل نثر سعدی، متن کامل، با حکایت‌ها" }[book] ?? `متن کامل ${bookName} سعدی با ترجمهٔ انگلیسی | ${WORDS.en.books[book[0]][0]} of Saadi`, description: about, body: `<h1>${bookName}<small lang="en" dir="ltr">${WORDS.en.books[book[0]][0]}</small></h1>
<p>${about}</p>
${mine.map((c) => `<h2>${esc(c.fa)}</h2>\n<ul>${c.sections.map(([id, fa, , start]) => `<li><a href="${id}.html">${esc(fa)}</a><small dir="auto">${esc(start)}</small></li>`).join("\n")}</ul>`).join("\n")}` });
  parts.push(`${book}.html`);
}

const today = new Date().toISOString().slice(0, 10);
const entry = (at, more = "") => `<url><loc>${at}</loc><lastmod>${today}</lastmod>${more}</url>`;
const both = (file) => Object.keys(LANGS).map((l) => `<xhtml:link rel="alternate" hreflang="${l}" href="${address(l, file)}"/>`).join("");
const urls = [entry(SITE), ...Object.keys(LANGS).flatMap((lang) => files.map((file) => entry(address(lang, file), both(file)))), ...parts.map((file) => entry(`${SITE}${folder}${file}`))];
writeFileSync(join(root, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${urls.join("\n")}
</urlset>
`);
console.log(`${stories.length} stories in ${Object.keys(LANGS).length} languages, ${parts.length} pages of the books; ${urls.length} addresses in sitemap.xml`);
