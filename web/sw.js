// sw.js — the service worker: lets the app open without internet (offline mode).
//
// While developing ("dev"): network first, so you always get the newest files; offline,
// the last saved copy. The published app: its saved copy first, so it opens at once.
// The Publish workflow replaces "dev" with the date and the number of its run, so that installed apps notice an update.
const VERSION = "dev";
const CACHE = `saadi-${VERSION}`;
/** Whether a cache is an older version of this app. Other apps on the same address (such as jmazyar.github.io) keep theirs in the same place. */
const isOlder = (name) => name.startsWith("saadi-") && name !== CACHE;

const FILES = [
  "./",
  "index.html",
  "manifest.webmanifest",
  "css/style.css",
  "css/fonts.css",
  "js/main.js",
  "js/views.js",
  "js/words.js",
  "js/words/en.js",
  "js/words/fa.js",
  "js/html.js",
  "js/data.js",
  "js/swipe.js",
  "js/search.js",
  "js/dictionary.js",
  "icons/mark-96.png",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/maskable-512.png",
  "img/hero.avif",
  "img/hero-small.avif",
  "img/band.svg",
  "fonts/alegreya-400-latin.woff2",
  "fonts/alegreya-400i-latin.woff2",
  "fonts/alegreyasans-400-latin.woff2",
  "fonts/alegreyasans-700-latin.woff2",
  "fonts/notonastaliqurdu-400-arabic.woff2",
  "fonts/vazirmatn-400-arabic.woff2",
  "data/index.json",
  "data/dictionary.json",
  "data/moein.json",
  "data/pictures.json",
  "data/stories/en.json",
  "data/stories/fa.json",
];
// The paintings of the stories, in two sizes. Those of the later stories are many: the small ones are saved at once,
// the large ones when their story is opened. (assets/tools/text/pictures.py writes the second list.)
const STORIES = [
  "clay", "white-lie", "boat", "children-of-adam", "salt", "wrestler", "two-brothers", "thief", "prayer", "thorn-cutter", "pearls",
  "barefoot", "merchant", "loss", "muezzin", "old-traveller", "mother", "craft", "wolf-cub", "sleeping-tyrant", "manners", "two-dervishes",
  "astrologer", "parrot", "herdsman", "famine", "well", "abraham", "dog", "fox", "hatim", "candle", "raindrop", "ashes", "dog-bite",
  "full-vessel", "luqman", "cat", "secret", "cradle", "watchman", "gold-brick", "service", "ant", "ayaz", "glow-worm", "lute", "vulture",
];
const LATER = [
  "mahmud-eyes", "short-prince", "oghlumush-gate", "zahhak-reading", "hormuz-viziers", "fortress-news", "hajjaj-prayer",
  "purse-window", "pawned-saddle", "caracal-lion", "fox-camel-tax", "doorkeeper-pension", "aloes-tray", "treasury-vizier",
  "kept-stone", "boy-smiled-sky", "amr-runaway", "zuzan-letter", "double-wages", "firewood-tyrant", "shepherds-duty",
  "dhul-nun-tears", "one-breath-pain", "moon-at-noon", "yoghurt-pilgrim", "sold-garden", "harun-son", "whirlpool-brothers",
  "enemy-dead", "silent-physician", "sow-wool", "alexander-secret", "hermit-gossip", "kaaba-threshold", "gilani-pebbles",
  "thief-in-patches", "repeat-the-prayer", "peacock-feet", "damascus-tank", "jacob-lightning", "baalbek-sermon", "acacia-sleep",
  "leopard-wound", "friends-kilim", "when-i-forget", "tatar-cap", "barefoot-pilgrim", "onion-hermit", "robbers-of-greece",
  "dreadful-singer", "ten-man-supper", "better-than-they-think", "tuned-lute", "scattered-and-gathered", "dawn-chorus", "dancing-camel",
  "crown-at-the-gate", "winter-sun", "prison-of-wind", "ten-dinars-hundred", "bread-in-prayer", "boxer-abroad", "cave-and-kings-table",
  "frozen-stones", "verses-that-reconciled", "snow-water", "window-of-majnun", "strict-tutor", "maghrib-school", "canopus-leather",
  "bread-and-giver", "silkworm-kaaba", "tomb-green-grass", "balkh-escort", "ghazali-asks", "free-cypress", "branch-cutter",
  "alvand-fortress", "ghur-donkeys", "boxer-jawbone", "sword-of-kindness", "penny-for-life", "harvest-on-fire", "majnun-message",
  "mat-on-the-waves", "judge-turban", "salih-cold-mosque", "silk-armour", "khwarazm-wrong-qibla", "bread-onions-feast", "nizamiyya-envy",
  "sistan-grocer", "shroud-speech", "king-friend-lost", "festival-crowd", "orphans-gold", "fear-today",
];
FILES.push(...STORIES.flatMap((n) => [`img/${n}.avif`, `img/${n}-small.avif`]), ...LATER.map((n) => `img/${n}-small.avif`), ...["medallions", "green", "grey", "lapis", "rose", "plain"].map((n) => `img/leaf-${n}.avif`));
FILES.push(...Array.from({ length: 9 }, (_, i) => `data/book/g${i}.json`), ...Array.from({ length: 11 }, (_, i) => `data/book/b${i}.json`), ...[1, 2, 3, 4].map((i) => `data/book/o${i}.json`));

// On a very slow connection, the saved copy is used after this long instead of waiting on.
const NETWORK_WAIT_MS = 3000;

self.addEventListener("install", (event) => {
  // Straight from the server, not from the browser's own (possibly older) copies.
  event.waitUntil(saveAll());
  self.skipWaiting();
});

/** Saves all files of this version. What is there already, from an attempt that failed or unchanged from an older version, is not loaded again. */
async function saveAll() {
  const cache = await caches.open(CACHE);
  const older = await Promise.all((await caches.keys()).filter(isOlder).map((k) => caches.open(k)));
  // The SHA-1 sum of every file, written by the Publish workflow. Without it everything is loaded.
  const sums = await fetch("files.json", { cache: "reload" }).then((r) => (r.ok ? r.json() : {})).catch(() => ({}));
  const done = await Promise.allSettled(FILES.map(async (file) => {
    if (await cache.match(file)) return;
    if (sums[file]) {
      for (const old of older) {
        const copy = await old.match(file);
        if (copy && (await sha1(copy.clone())) === sums[file]) return cache.put(file, copy);
      }
    }
    await cache.add(new Request(file, { cache: "reload" }));
  }));
  const failed = done.find((x) => x.status === "rejected");
  if (failed) throw failed.reason; // the browser tries again later, and goes on from here
}
const sha1 = async (response) => [...new Uint8Array(await crypto.subtle.digest("SHA-1", await response.arrayBuffer()))].map((b) => b.toString(16).padStart(2, "0")).join("");

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter(isOlder).map((k) => caches.delete(k))))
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const { origin } = new URL(event.request.url);
  if (event.request.method !== "GET" || origin !== location.origin) return;
  event.respondWith(VERSION === "dev" ? networkFirst(event) : savedFirst(event));
});

/** The copy saved by this version. */
const saved = async (request) => (await caches.open(CACHE)).match(request, { ignoreSearch: true });

/** The saved copy of this version; the network for anything not saved. */
async function savedFirst(event) {
  return (await saved(event.request)) ?? networkFirst(event);
}

/** Loads a file and keeps a copy; no room for the copy is no error. */
async function load(event) {
  const response = await fetch(event.request);
  if (response.ok) {
    const copy = response.clone();
    event.waitUntil(caches.open(CACHE).then((cache) => cache.put(event.request, copy)).catch(() => {}));
  }
  return response;
}

/** The newest file from the network; the saved copy when offline, or when the network is very slow. */
async function networkFirst(event) {
  const { request } = event;
  const network = load(event);
  event.waitUntil(network.catch(() => {})); // also when the saved copy is used meanwhile
  network.catch(() => {}); // a failure after the saved copy was used is no error
  try {
    const slow = new Promise((resolve) => setTimeout(resolve, NETWORK_WAIT_MS));
    const first = await Promise.race([network, slow]); // undefined when the network is slow
    if (first) return first;
    return (await saved(request)) ?? (await network); // nothing saved: keep waiting for the network
  } catch {
    return (await saved(request)) ?? Response.error(); // offline
  }
}
