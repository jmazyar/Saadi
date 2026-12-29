// Tests for web/sw.js — the files kept for offline use. Run with:  cd assets && npm test
// A file the app needs but sw.js does not list is silently missing offline.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import vm from "node:vm";

const web = new URL("../../web/", import.meta.url);
const source = readFileSync(new URL("sw.js", web), "utf8");

/** The FILES list, as sw.js itself makes it. */
const files = new Set(vm.runInNewContext(`${source}\nFILES`, { self: { addEventListener() {} } }));
const filesIn = (dir, ext) => readdirSync(new URL(dir, web)).filter((f) => ext.test(f)).map((f) => `${dir}${f}`);

test("every file sw.js lists exists", () => {
  for (const file of files) if (file !== "./") assert.ok(existsSync(new URL(file, web)), `sw.js lists ${file}, which is not in web/`);
});

test("every file the app loads is kept for offline use", () => {
  const needed = [
    "index.html", "manifest.webmanifest",
    ...filesIn("js/", /\.js$/), ...filesIn("js/words/", /\.js$/), ...filesIn("data/", /\.json$/), ...filesIn("data/stories/", /\.json$/), ...filesIn("css/", /\.css$/), ...filesIn("fonts/", /\.woff2$/),
    ...filesIn("icons/", /\.(svg|png)$/), ...filesIn("img/", /\.(svg|avif)$/), ...filesIn("data/book/", /\.json$/),
  ];
  const small = (f) => f.startsWith("img/") && files.has(f.replace(".avif", "-small.avif")); // a large painting that is saved when it is opened
  assert.deepEqual(needed.filter((f) => !files.has(f) && !small(f)), [], "add these to FILES in web/sw.js");
});

test("the page asks early for the files that every page needs, and only for files that exist", () => {
  const early = [...readFileSync(new URL("index.html", web), "utf8").matchAll(/rel="(?:modulepreload|preload)"[^>]* href="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(early.filter((f) => !files.has(f)), []);
  assert.deepEqual([...files].filter((f) => f.endsWith(".js") && f !== "js/main.js" && !early.includes(f)), [], "add these to index.html");
});

test("the published app answers from its saved files, without the network", async () => {
  const listeners = {}, asked = [];
  const saved = { match: async (request) => (request.url.endsWith("/js/main.js") ? "saved" : undefined), put: async () => {} };
  vm.runInNewContext(source.replace('VERSION = "dev"', 'VERSION = "1.0.0"'), {
    self: { addEventListener: (name, f) => { listeners[name] = f; } }, location: { origin: "https://x" }, URL, Response, setTimeout: (f, ms) => setTimeout(f, ms).unref(),
    caches: { open: async () => saved }, fetch: async (request) => { asked.push(request.url); return new Response("new"); },
  });
  const ask = (path) => new Promise((resolve) => listeners.fetch({ request: { method: "GET", url: `https://x/${path}` }, waitUntil() {}, respondWith: resolve }));
  assert.equal(await ask("js/main.js"), "saved");
  assert.deepEqual(asked, []);
  assert.equal(await (await ask("js/other.js")).text(), "new");
  assert.deepEqual(asked, ["https://x/js/other.js"]);
});

test("the Publish workflow can write the version", () => {
  assert.match(source, /^const VERSION = "dev";/m);
  const version = readFileSync(new URL("js/version.js", web), "utf8");
  assert.match(version, /^export const VERSION = "dev";/m);
});
