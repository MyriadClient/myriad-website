// Builds the site's search index (Pagefind, which the docs' search box loads from /_pagefind/) after `next build`, from
// the pages Next prerendered (.next/server/app/**/*.html), into public/_pagefind, which `next start` serves.
//
// Pagefind would name each page after its file (docs/develop/publishing.html); the site's addresses end in a slash
// (/docs/develop/publishing/), so every page is added with its real address. Next's own pages (_not-found, …) and
// the ones that are only an app shell (the dashboard, the shared-config viewer) are left out.
import * as pagefind from "pagefind";
import { readdirSync, readFileSync, rmSync } from "node:fs";
import { join, relative, sep } from "node:path";

const APP = ".next/server/app";
const OUT = "public/_pagefind";
const BASE = process.env.NEXT_PUBLIC_BASE_PATH || "";
const SKIP = new Set(["dashboard", "config"]);

function htmlFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = join(dir, e.name);
    return e.isDirectory() ? htmlFiles(p) : e.name.endsWith(".html") ? [p] : [];
  });
}

/** docs/develop/publishing.html → /docs/develop/publishing/; index.html → /. */
function address(file) {
  const route = relative(APP, file).split(sep).join("/").slice(0, -".html".length);
  return route === "index" ? `${BASE}/` : `${BASE}/${route}/`;
}

rmSync(OUT, { recursive: true, force: true });
const { index, errors } = await pagefind.createIndex({});
if (!index) throw new Error(`search: couldn't start Pagefind: ${errors.join("; ")}`);
let pages = 0;
for (const file of htmlFiles(APP)) {
  const route = relative(APP, file).split(sep).join("/");
  if (route.split("/").some((part) => part.startsWith("_")) || SKIP.has(route.slice(0, -".html".length))) continue;
  const added = await index.addHTMLFile({ url: address(file), content: readFileSync(file, "utf8") });
  if (added.errors.length) throw new Error(`search: ${route}: ${added.errors.join("; ")}`);
  pages++;
}
const written = await index.writeFiles({ outputPath: OUT });
if (written.errors.length) throw new Error(`search: ${written.errors.join("; ")}`);
await pagefind.close();
console.log(`search: ${pages} pages indexed into ${OUT}`);
