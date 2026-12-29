// data.js — the two books and the stories.
//
// data/index.json       { chapters: [{ id, en, fa, sections: [[id, fa, en, first words in Persian, in English], …] }],
//                         stories: [{ id, place, theme, colour, verse, at }] }
// data/book/ID.json     one chapter: { id, sections: [{ id, fa, en, persian, english, notes }] }
// data/stories/xx.json  the stories in simple words in one language: { id: { title, blurb, advice, today, alt, text, verse } }
// data/pictures.json    the old pages that the pictures are from: { id: { title, artist, date, place, licence, url, cuts: [the same, …] } };
//                         "hero" is the first page; { painted: true } is a picture painted with AI
// data/dictionary.json  the meaning of the words of the two books, in Persian (see dictionary.js)
// data/moein.json       the complete Moein dictionary, for the search page
//
// Chapters are g0–g8 (Gulistan) and b0–b10 (Bustan); 0 is the preface. A section is "g1-7".
// `persian` is a list of blocks: a string is a paragraph of prose, [half, half] a couplet.
// `english` is a list of paragraphs; the lines of a verse are divided by "\n".

const files = new Map();
/** A file, loaded once. */
function json(path, options) {
  if (!files.has(path)) {
    const loading = fetch(path, options).then((response) => {
      if (!response.ok) throw new Error(`${path}: ${response.status}`);
      return response.json();
    });
    loading.catch(() => files.delete(path)); // so that trying again really tries again
    files.set(path, loading);
  }
  return files.get(path);
}

let index;
function connect(data) {
  data.sections = data.chapters.flatMap((c) => c.sections = c.sections.map(([id, fa, en, faStart, enStart]) => ({ id, fa, en, start: { fa: faStart, en: enStart }, chapter: c })));
  data.sectionAt = new Map(data.sections.map((s, i) => [s.id, i]));
  data.books = { g: data.chapters.filter((c) => c.id[0] === "g"), b: data.chapters.filter((c) => c.id[0] === "b") };
  data.themes = [...new Set(data.stories.map((s) => s.theme))];
  for (const s of data.stories) s.section = data.sections[data.sectionAt.get(s.place)];
  return data;
}

/** The index in one language: every chapter and section has a `title`; stories also what data/stories has. */
export async function loadIndex(lang) {
  const [data, texts, english, persian, pictures] = await Promise.all([json("data/index.json"), json(`data/stories/${lang}.json`), json("data/stories/en.json"), json("data/stories/fa.json"), json("data/pictures.json")]);
  index ??= connect(data);
  index.pictures = pictures;
  for (const item of [...index.chapters, ...index.sections]) item.title = item[lang];
  for (const s of index.stories) Object.assign(s, texts[s.id], { en: english[s.id].title, fa: persian[s.id].title, meaning: texts[s.id].verse, verse: s.lines ??= s.verse });
  return index;
}

/** The meaning of the words of the two books (see dictionary.js). */
export const loadDictionary = () => json("data/dictionary.json");
/** The complete dictionary: [[headword, vowels, kind, [meaning, …]], …]. */
export const loadMoein = () => json("data/moein.json", { priority: "low" }); // 4 MB: after everything else

export const loadChapter = (id) => json(`data/book/${id}.json`);

/** The text of one section of the index. */
export async function loadSection(info) {
  return (await loadChapter(info.chapter.id)).sections.find((s) => s.id === info.id);
}
