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
// the large ones when their story is opened, or all of them in the installed app (see "keep all" below). (dev/text/pictures.py writes the second list.)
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
  "crown-at-the-gate", "winter-sun", "prison-of-wind", "ten-dinars-hundred", "bread-in-prayer", "hermit-in-honey", "purse-returned",
  "endowment-bread", "kofta-for-the-weary", "lend-and-borrow", "blind-mans-lamp", "pass-by-nobly", "shallow-water", "banner-and-curtain",
  "strongman-insult", "kinsman-stranger", "blind-son-in-law", "patched-cloak-reply", "grass-among-roses", "bahram-gur-tomb", "aleppo-drapers",
  "egypt-two-heirs", "needle-and-patches", "idle-physician", "ardashir-hundred-dirhams", "neither-full-nor-faint", "wasit-grocer", "tatar-war-wound",
  "bigger-stipend", "gift-for-a-face", "alexandria-drought", "man-in-the-sand", "knee-deep-river", "boiled-turnip", "dehqan-cap",
  "grain-by-grain-hoard", "egypt-bound-miser", "net-stealing-fish", "thousand-feet", "brocade-on-an-ass", "grain-of-silver", "boxer-abroad",
  "cave-and-kings-table", "mole-and-sun", "nails-under-sandals", "unanswered-heretic", "galen-collar", "sahban-halva", "word-within-word",
  "hasan-of-meymand", "ten-dirham-house", "frozen-stones", "dreamt-of-your-voice", "harsh-reciter", "maymandi-answer", "mired-ascetic",
  "sleeve-and-lamp", "rarely-seen", "two-almonds", "scholar-reproached", "closed-doors", "verses-that-reconciled", "mother-in-law",
  "snow-water", "window-of-majnun", "whirlpool", "hundred-and-fifty", "wishing-tree", "laughing-youth", "far-flock",
  "unwed-elder", "dull-son", "strict-tutor", "maghrib-school", "spendthrift-heir", "canopus-leather", "bread-and-giver",
  "silkworm-kaaba", "scorpion-winter", "dervish-in-chains", "figure-on-wall", "ivory-pawn", "naphtha-reed-house", "farrier-eye",
  "tomb-green-grass", "bound-servant", "balkh-escort", "turquoise-tomb", "enemy-inside", "rich-poor-debate", "ghazali-asks",
  "ring-left-hand", "free-cypress", "leopard-rider", "plain-coat", "under-the-arch", "ring-without-stone", "rum-last-castle",
  "khodadoust-cave", "baghdad-smoke", "branch-cutter", "kerman-worms", "hajjaj-laugh-weep", "fist-of-the-stronger", "thread-in-foot",
  "lord-of-egypt", "alvand-fortress", "foot-in-stirrup", "ghur-donkeys", "prison-one-hour", "boxer-jawbone", "seal-in-wax",
  "orphan-thorn", "ten-dirhams", "open-handed-heir", "barley-for-wheat", "two-prayers-a-step", "cold-royal-kitchen", "sparrow-surety",
  "turned-wheel", "leash-of-kindness", "kiss-or-provisions", "sword-of-kindness", "daughter-of-tayy", "sack-of-sugar", "donkey-in-mire",
  "homa-in-net", "child-of-caravan", "ruby-among-stones", "buried-stone", "penny-for-life", "vine-at-doomsday", "wasp-nest",
  "harvest-on-fire", "die-in-water", "year-at-the-door", "no-other-refuge", "bedtime-prayer", "slave-at-market", "doctor-of-marv",
  "steel-glove", "hundred-sheep", "majnun-message", "mat-on-the-waves", "torn-robe-of-honour", "reed-on-fire", "moth-adviser",
  "swept-out-youth", "jesus-and-two-men", "judge-turban", "ganja-wine-jars", "honey-and-vinegar", "collar-and-drunkard", "hens-in-the-well",
  "maruf-sleepless", "seventy-years-of-faults", "salih-cold-mosque", "silk-armour", "barking-dervish", "hatim-buzzing-fly", "tabriz-thief-shoulder",
  "junayd-toothless-hound", "vakhsh-hermit-tears", "ali-better-answer", "umar-narrow-lane", "laughing-in-the-dream", "dhulnun-leaves-egypt", "isfahan-warrior-fate",
  "felt-coat-ardabil", "vine-leaf-supper", "donkey-skull-scarecrow", "dinar-in-the-dust", "father-stick-judge", "bakhtiyar-next-door", "rouge-of-kish",
  "silk-weaver-phoenix", "camel-foal", "noon-fast-secret", "ladder-to-hell", "ivory-comb-insult", "khwarazm-wrong-qibla", "fever-and-sugar",
  "basra-date-palm", "two-dinars-spent", "sugarcane-on-credit", "robe-from-khotan", "bread-onions-feast", "first-teeth-worry", "house-tall-as-himself",
  "crown-for-a-recluse", "mosque-wall-of-egypt", "bud-and-torn-shirt", "azud-last-nightingale", "tambourine-and-harp", "flying-sandals", "drunk-on-shoulders",
  "nizamiyya-envy", "hajjaj-account", "first-fast", "frankish-war", "sistan-grocer", "enemy-message", "vizier-loans",
  "preacher-teeth", "twisted-neck", "bound-thief", "rawhide-coat", "slap-and-shirt", "no-donkey", "jurist-and-drunkard",
  "somnath-rope", "hazelnut-mouth", "feet-in-clay", "fayd-camel-driver", "shroud-speech", "jamshid-silkworm", "enemy-gravestone",
  "veil-and-dust", "ring-for-date", "king-friend-lost", "cheat-curses-devil", "festival-crowd", "mordad-harvest", "sweat-of-shame",
  "abyssinia-chains", "damghan-beating", "sanaa-grave", "not-my-own-painter", "idol-and-fly", "muezzin-and-old-drunkard", "candle-at-dawn",
  "nightingale-ant", "never-alone-knee", "abyssinian-tears", "bayazid-leave-yourself", "noah-two-doors", "palace-is-an-inn", "roof-repair",
  "umar-three-counsels", "kaaba-circled-her", "bird-and-arrow", "oil-mill-ox", "junayd-two-prayers", "barsisa-hermit", "mahmud-night-cloak",
  "bahlul-choose", "orphans-gold", "shibli-chess", "nushirvan-dream", "dhulnun-governor", "broken-wine-jars", "honest-before-alexander",
  "fear-today", "one-dinar", "jewel-box-merchant", "chain-of-bells", "man-of-150", "stiff-neck-king", "five-questions",
  "abaqa-khan", "dates-by-force",
];
FILES.push(...STORIES.flatMap((n) => [`img/${n}.avif`, `img/${n}-small.avif`]), ...LATER.map((n) => `img/${n}-small.avif`));
FILES.push(...Array.from({ length: 9 }, (_, i) => `data/book/g${i}.json`), ...Array.from({ length: 11 }, (_, i) => `data/book/b${i}.json`), ...Array.from({ length: 14 }, (_, i) => `data/book/d${i + 1}.json`), ...Array.from({ length: 7 }, (_, i) => `data/book/o${i + 1}.json`));

// On a very slow connection, the saved copy is used after this long instead of waiting on.
const NETWORK_WAIT_MS = 3000;

self.addEventListener("install", (event) => {
  // Straight from the server, not from the browser's own (possibly older) copies.
  event.waitUntil(saveAll());
  self.skipWaiting();
});

const LARGE = LATER.map((n) => `img/${n}.avif`);

/** Saves all files of this version. What is there already, from an attempt that failed or unchanged from an older version, is not loaded again. */
async function saveAll() {
  const cache = await caches.open(CACHE);
  const older = await Promise.all((await caches.keys()).filter(isOlder).map((k) => caches.open(k)));
  // The SHA-1 sum of every file, written by the Publish workflow. Without it everything is loaded.
  const sums = await fetch("files.json", { cache: "reload" }).then((r) => (r.ok ? r.json() : {})).catch(() => ({}));
  const done = await Promise.allSettled([...FILES, ...LARGE].map(async (file) => {
    if (await cache.match(file)) return;
    if (sums[file]) {
      for (const old of older) {
        const copy = await old.match(file);
        if (copy && (await sha1(copy.clone())) === sums[file]) return cache.put(file, copy);
      }
    }
    if (!LARGE.includes(file)) await cache.add(new Request(file, { cache: "reload" })); // of the large ones only the copies that are here
  }));
  const failed = done.find((x) => x.status === "rejected");
  if (failed) throw failed.reason; // the browser tries again later, and goes on from here
}

/** "keep all": the installed app asks for the large pictures too, each time it opens, so that nothing is missing offline. Four at a time; what fails comes next time. */
let keeping;
self.addEventListener("message", (event) => { if (event.data === "keep all") event.waitUntil(keeping ??= keepAll().finally(() => { keeping = undefined; })); });
async function keepAll() {
  const cache = await caches.open(CACHE), left = [...LARGE];
  await Promise.all([1, 2, 3, 4].map(async () => {
    for (let file; (file = left.shift());) if (!(await cache.match(file))) await cache.add(new Request(file, { cache: "reload" })).catch(() => {});
  }));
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
