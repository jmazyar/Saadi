// main.js — starts the app: reads the address, shows the page for it, and answers clicks.
//
// Addresses:  #/  #/stories  #/stories/2 (its page 2)  #/stories/kindness  #/stories/kindness/2  #/story/boat  #/story/boat/original  #/advice  #/advice/justice  #/pictures  #/install  #/install/en (its window in English)
//             #/gulistan  #/bustan  #/divan  #/other  #/read/g1-7  #/read/g1-7/2 (its block 2)  #/read/g1-7/e1 (its English paragraph 1)  #/search/words
import { WORDS } from "./words.js";
import { loadIndex, loadDictionary, loadMoein, loadChapter, loadSection } from "./data.js";
import { matcher, searchChapter, excerpt } from "./search.js";
import { num } from "./html.js";
import * as views from "./views.js";
import { turnPagesIn } from "./swipe.js";
import { explainWordsIn, lookUp, lookUpComplete, meanings } from "./dictionary.js";

const $ = (selector) => document.querySelector(selector);
const main = $("#main");

/** Settings kept in this browser. Reading works without them, for example in a private window. */
const saved = {
  get(key) { try { return JSON.parse(localStorage.getItem(`saadi.${key}`)); } catch { return null; } },
  set(key, value) { try { localStorage.setItem(`saadi.${key}`, JSON.stringify(value)); } catch { /* not kept */ } },
};
const state = {
  lang: [new URLSearchParams(location.search).get("lang"), saved.get("lang")].find((l) => Object.hasOwn(WORDS, l)) ?? "fa", // Persian is the main language of the app
  view: ["both", "en", "fa"].includes(saved.get("view")) ? saved.get("view") : "",
};
if (location.search) { // ?lang=en comes from the plain pages of the stories (dev/story-pages.mjs)
  saved.set("lang", state.lang);
  history.replaceState(history.state, "", location.pathname + location.hash);
}
let turn = 0; // counts page changes, so a slow page never replaces a newer one
let shown; // the page on the screen
let daily, dailyOn; // the story whose advice is on the first page, and the day it was chosen
let installPrompt;
const closeMeaning = explainWordsIn(main, $("#meaning"), () => state.lang);

function route() {
  const [page = "", id = "", more = ""] = location.hash.replace(/^#\/?/, "").split("/");
  let text = id;
  try { text = decodeURIComponent(id); } catch { /* a broken address: used as it is */ }
  // The long lists have pages: #/stories/2, #/pictures/old/2
  const list = page === "stories" || page === "pictures", number = /^[1-9]\d*$/;
  if (list && number.test(id) && !more) return { page, id: "", more: "", at: Number(id) };
  if (list && number.test(more)) return { page, id: text, more: "", at: Number(more) };
  return { page, id: text, more, at: 1 };
}

/** Where the reader is on a page: how far down, and which chapters of a book are unfolded. */
const place = () => ({ y: scrollY, open: [...main.querySelectorAll(".chapter details")].map((d) => d.open) });

/** Shows the page of the current address. With keepPlace, the page stays scrolled where it is (language or view changed). */
async function show({ keepPlace = false } = {}) {
  const mine = ++turn;
  closeMeaning();
  const { page, id, more, at: listPage } = route();
  const back = keepPlace ? place() : history.state?.place; // reached again with Back or Forward, or loaded again
  const { lang } = state;
  let view = state.view || (lang === "fa" ? "fa" : "both"); // until the reader chooses: Persian alone, or both next to each other
  if (page === "read" && more && !keepPlace && view === (more[0] === "e" ? "fa" : "en")) view = "both"; // the place is in the other language
  const t = WORDS[lang];
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === "fa" ? "rtl" : "ltr";
  $("#skip").textContent = t.skip;
  const typed = keepPlace && $("#q")?.value;
  const waiting = setTimeout(() => { if (mine === turn && !keepPlace) main.innerHTML = views.message(t.loading); }, 250);
  let html, title = t.name, after, tab = page;
  try {
    const index = await loadIndex(lang);
    if (mine !== turn) return;
    if (page === "" || page === "install") { const day = new Date().toDateString(); daily = daily && dailyOn === day ? index.stories.find((s) => s.id === daily.id) : views.storyOfDay(index.stories); dailyOn = day; html = views.home({ index, lang, today: daily }); if (page) { tab = ""; after = () => offerInstall(id); } }
    else if (page === "stories" && (!id || views.BOOKS.includes(id) || index.themes.includes(id) || index.stories.some((s) => s.section.chapter.id === id))) { html = views.stories({ index, lang, only: id, at: listPage }); title = t.stories; }
    else if (page === "advice" && (!id || index.themes.includes(id))) { html = views.advice({ index, lang, only: id }); title = t.adviceTitle; }
    else if (page === "pictures" && (!id || views.KINDS.includes(id))) { html = views.pictures({ index, lang, kind: id, at: listPage }); title = t.gallery; }
    else if (page === "pictures") {
      const story = views.pictured(index).find((s) => s.id === id);
      if (story) { html = views.picture({ index, story, lang, kind: views.KINDS.includes(more) ? more : "" }); title = story.title; }
    }
    else if (views.BOOKS.includes(page)) { html = views.book({ index, lang, id: page[0] }); title = t[page]; }
    else if (page === "search") { html = views.search({ lang, query: id }); title = t.searchTitle; after = () => runSearch(index, id, mine).then(() => { if (back && mine === turn && scrollY < back.y) scrollTo(0, back.y); }); }
    else if (page === "story") {
      const story = index.stories.find((s) => s.id === id);
      tab = "stories";
      if (story) {
        html = views.story({ index, story, section: more === "original" ? await loadSection(story.section) : null, lang, view });
        title = story.title;
      }
    } else if (page === "read") {
      const at = index.sectionAt.get(id);
      tab = views.BOOKS.find((b) => b[0] === id[0]);
      if (at !== undefined) {
        html = views.section({ index, at, section: await loadSection(index.sections[at]), lang, view });
        title = index.sections[at].title;
        after = () => { const now = $("aside [aria-current]"); if (now) now.closest("aside").scrollTop = now.offsetTop - 160; };
      }
    }
    html ??= views.message(t.missing);
  } catch (error) {
    console.error(error);
    html = views.message(t.failed, t.retry);
  }
  clearTimeout(waiting);
  if (mine !== turn) return;
  $("#top").innerHTML = views.header({ lang, page: tab });
  $("#foot").innerHTML = views.footer({ lang });
  $("#top [aria-current]")?.scrollIntoView({ block: "nearest", inline: "center" });
  main.innerHTML = html;
  document.title = title === t.name ? t.siteTitle : `${title} · ${t.name}`;
  if (shown !== undefined && !keepPlace) main.focus({ preventScroll: true });
  shown = page;
  after?.();
  if (typed) $("#q").value = typed;
  const target = page === "read" && more && !keepPlace ? document.getElementById(`p${more}`) : null;
  target?.classList.add("target");
  for (const now of main.querySelectorAll(":is(.filter, .numbers) [aria-current]")) now.scrollIntoView({ block: "nearest", inline: "center" }); // on a phone these rows are wider than the screen
  if (back) { main.querySelectorAll(".chapter details").forEach((d, i) => { d.open = Boolean(back.open?.[i]); }); scrollTo(0, back.y); }
  else if (target) target.scrollIntoView({ block: "center" });
  else scrollTo(0, 0);
}

// The place is kept with the page in the browser's history, for coming back to it.
const rememberPlace = () => { try { history.replaceState({ place: place() }, ""); } catch { /* too often: the one before stays */ } };
let scrolled;
addEventListener("scroll", () => { clearTimeout(scrolled); const mine = turn; scrolled = setTimeout(() => { if (mine === turn) rememberPlace(); }, 200); }, { passive: true });

const MOST = 200; // results shown
async function runSearch(index, query, mine) {
  const t = WORDS[state.lang];
  if (!query.trim()) { $("#q").focus(); return; }
  const status = $("#status");
  status.textContent = t.searching;
  const test = matcher(query);
  const named = [
    ...index.stories.filter((s) => test(`${s.en} ${s.fa}`)).map((s) => ({ href: `#/story/${s.id}`, title: s.title })),
    ...index.sections.filter((s) => !/[۰-۹]$/.test(s.fa) && test(`${s.en} ${s.fa}`)).map((s) => ({ href: `#/read/${s.id}`, title: s.title })),
  ];
  const explained = explain(query, mine); // beside the search: the complete dictionary is large, the books do not wait for it
  try {
    const all = await Promise.all(index.chapters.filter((c) => !c.taken).map((c) => loadChapter(c.id)));
    if (mine !== turn) return;
    const found = all.flatMap((chapter) => searchChapter(chapter, query));
    const list = found.slice(0, MOST).map((r) => [r, index.sections[index.sectionAt.get(r.section.id)]]).map(([r, { title, chapter }]) => ({ ...r, title, book: chapter.alone ? chapter.title : undefined, text: Array.isArray(r.text) ? r.text.join("   ") : excerpt(r.text.replaceAll("\n", " "), query) }));
    status.textContent = t.found(num(named.length + list.length, state.lang), found.length > MOST);
    $("#results").innerHTML = (named.length ? views.titleResults(named, state.lang) : "") + (list.length ? views.textResults(list, state.lang) : "");
  } catch (error) {
    console.error(error);
    if (mine === turn) status.textContent = t.failed;
  }
  await explained;
}

/** Shows the meaning of the word that is searched, above the places in the books. */
async function explain(query, mine) {
  const words = query.trim();
  if (!/^[\u0600-\u06ff\u200c\s]+$/.test(words)) return;
  try {
    const [ofBooks, moein] = await Promise.all([loadDictionary(), loadMoein()]);
    if (mine !== turn) return;
    const found = lookUpComplete(moein, words, lookUp(ofBooks, words));
    if (!found.name && !found.words.length && !found.more.length && /\s/.test(words)) return; // several words are no word to explain
    $("#explained").innerHTML = views.meaningCard(meanings(found, state.lang), found.more, state.lang);
  } catch (error) {
    console.error(error);
    if (mine === turn) $("#explained").innerHTML = `<p>${WORDS[state.lang].failed}</p>`;
  }
}

// Offline, a large painting that was never opened is not there; the small one is.
main.addEventListener("error", ({ target }) => { if (target.matches?.("img.painting") && !target.src.endsWith("-small.avif")) target.src = target.src.replace(".avif", "-small.avif"); }, true);

document.addEventListener("click", async (event) => {
  if (event.target.closest("a[href^='#']")) rememberPlace();
  const button = event.target.closest("button, #skip");
  for (const open of document.querySelectorAll(".credit[open]")) if (!open.contains(event.target)) open.open = false;
  if (!button) return;
  if (button.id === "skip") { event.preventDefault(); main.focus(); main.scrollIntoView(); return; }
  const { view, another } = button.dataset;
  if (view) {
    state.view = view;
    saved.set("view", view);
    await show({ keepPlace: true });
    $(`[data-view="${view}"]`)?.focus({ preventScroll: true });
  } else if (another) {
    const { stories } = await loadIndex(state.lang);
    daily = stories[(stories.findIndex((s) => s.id === another) + views.stride(11, stories.length)) % stories.length];
    $("#daily").innerHTML = views.dailyAdvice(daily, state.lang);
    $("[data-another]").focus({ preventScroll: true });
  } else if ("retry" in button.dataset) show();
  else if ("install" in button.dataset) install();
});
document.addEventListener("change", async ({ target }) => {
  if (target.id !== "language") return;
  state.lang = target.value;
  saved.set("lang", state.lang);
  await show({ keepPlace: true });
  $("#language").focus({ preventScroll: true });
});
document.addEventListener("submit", (event) => {
  if (event.target.id !== "search") return;
  event.preventDefault();
  const to = `#/search/${encodeURIComponent($("#q").value.trim())}`;
  if (location.hash === to) show();
  else location.hash = to;
});

async function install() {
  if (installPrompt) {
    const prompt = installPrompt;
    installPrompt = null; // the browser lets it be used once
    $("#install-help").close();
    prompt.prompt();
    return;
  }
  installWindow();
}
function installWindow(lang = state.lang) {
  const dialog = $("#install-help");
  dialog.lang = lang;
  dialog.setAttribute("aria-label", WORDS[lang].helpTitle);
  dialog.dir = lang === "fa" ? "rtl" : "ltr";
  dialog.innerHTML = views.installHelp(lang, Boolean(installPrompt));
  if (!dialog.open) dialog.showModal();
}
/** The address #/install, for links from elsewhere: the first page with the window for installing, in the language of the app or the one named. (No page may install itself without a click.) */
function offerInstall(lang) {
  history.replaceState(history.state, "", "#/"); // not again when the page is loaded again
  if (!document.documentElement.classList.contains("installed")) installWindow(Object.hasOwn(WORDS, lang) ? lang : undefined);
}
addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  installPrompt = event;
  if ($("#install-help").open) installWindow($("#install-help").lang); // now with the button
});
// The installed app, and the page from which it was just installed, do not offer to install it (style.css hides it).
const installed = () => { document.documentElement.classList.add("installed"); keepAll(); };
/** The installed app keeps every picture for offline use; in a browser the large ones are kept when they are opened. */
function keepAll() {
  navigator.storage?.persist?.().catch(() => {}); // asks the browser not to clear them when space is short
  navigator.serviceWorker?.ready.then(({ active }) => active.postMessage("keep all")).catch(() => {});
}
if (matchMedia("(display-mode: standalone)").matches || navigator.standalone) installed(); // navigator.standalone: iPhone and iPad
addEventListener("appinstalled", installed);
let renewed = false; // a newer version has been saved: it is used from the next page on
addEventListener("hashchange", () => { if (renewed) return location.reload(); if (/^#(\/|$)/.test(location.hash) || !location.hash) show(); });

turnPagesIn(main);
history.scrollRestoration = "manual";
show();
// Offline use: the files are kept by a service worker (sw.js).
if ("serviceWorker" in navigator) {
  const worker = navigator.serviceWorker;
  let had = Boolean(worker.controller); // the first one is no newer version
  worker.register("sw.js").then((registration) => {
    // An installed app can stay open for days: it looks for a newer version whenever it is taken up again.
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") registration.update().catch(() => { /* offline */ }); });
  }).catch(() => { /* works without, but only online */ });
  worker.addEventListener("controllerchange", () => {
    renewed = had;
    had = true;
    if (document.documentElement.classList.contains("installed")) keepAll(); // what the newer version has in addition
  });
}
