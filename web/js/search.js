// search.js — finds words in both books, in Persian or English.

/** Text in the form it is compared in: no accents or vowel marks, one form of each Persian letter, no half-spaces. */
export function plain(text) {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f\u064b-\u065f\u0670\u0640]/g, "")
    .replace(/[آأإٱ]/g, "ا")
    .replace(/[يىئ]/g, "ی")
    .replace(/ك/g, "ک")
    .replace(/[ؤ]/g, "و")
    .replace(/[ۀة\u06d5]/g, "ه")
    .replace(/[\u200b-\u200f]/g, "")
    .replace(/[’‘'ʼ]/g, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

/** Newer spellings of names, and how the old translations write them. */
const OLD_NAMES = {
  hatem: "hatim", loghman: "luqman", luqman: "loqman", loqman: "luqman", anushirvan: "nushirvan", dara: "darius", tughril: "tughral", dervish: "darwesh", dervishes: "darweshes",
  vizier: "vezier", viziers: "veziers", saadi: "sadi", fereydun: "faridun", ferdowsi: "firdausi", king: "padshah", judge: "qazi",
};

/** A test for one query: whether every word of it begins a word of a text (or its older spelling does, or its parts at a half-space, written apart). */
export function matcher(query) {
  const wanted = query.split(/\s+/).flatMap((typed) => plain(typed).split(" ").filter(Boolean)
    .map((w) => [w, OLD_NAMES[w], typed.includes("\u200c") && plain(typed.replaceAll("\u200c", " "))].filter(Boolean).map((form) => ` ${form}`)));
  return (...texts) => {
    if (!wanted.length) return false;
    const padded = texts.map((text) => ` ${plain(text)}`).join("");
    return wanted.every((forms) => forms.some((form) => padded.includes(form)));
  };
}

/** Places in one chapter that hold every word: { section, block, lang, text }. `block`: which paragraph or couplet of the section, as in addresses. */
export function searchChapter(chapter, query) {
  const test = matcher(query);
  const persian = /[\u0600-\u06ff]/.test(query); // each language is only looked for in its own text
  const found = [];
  for (const section of chapter.sections) {
    (persian ? section.persian : section.english).forEach((block, i) => {
      if (test(...[block].flat())) found.push({ section, block: persian ? `${i}` : `e${i}`, lang: persian ? "fa" : "en", text: block });
    });
  }
  return found;
}

/** A piece of a long paragraph around the first word of the query. */
export function excerpt(text, query, most = 180) {
  if (text.length <= most) return text;
  const test = matcher(query.trim().split(/\s+/)[0]);
  const words = text.split(/\s+/);
  const at = Math.max(0, words.findIndex((_, i) => test(words.slice(i, i + 2).join(" "))));
  let [from, to] = [at, at + 1];
  while (words.slice(from, to).join(" ").length < most && (from > 0 || to < words.length)) { if (from > 0) from--; if (to < words.length) to++; }
  return `${from ? "… " : ""}${words.slice(from, to).join(" ")}${to < words.length ? " …" : ""}`;
}
