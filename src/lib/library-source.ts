import "server-only";
import { cache } from "react";
import type { Library, LibraryAddon, LibraryRelease } from "@/lib/library";

// The Myriad Library, read from Myriad's API when a page is rendered (the server keeps each answer for REVALIDATE
// seconds, so a newly listed addon or release shows within a couple of minutes, with no deploy).
//
// The API is trusted no more than it has to be: everything shown is checked here again (ids, addresses, hashes, text
// lengths and characters), and anything that doesn't fit is dropped. The pages only describe addons; what a game
// installs is checked by the game itself against Myriad's keys, never against this site.
//
// When the API can't be reached or answers with an error, the render fails: Next keeps serving the last good page
// (and a build fails, rather than shipping an empty Library). An API without the Library yet (404) means the Library
// isn't open, and the pages say so.

export const API = (process.env.NEXT_PUBLIC_API_URL || "https://api.myriadclient.dev").replace(/\/$/, "");
/** How long an answer from the API is kept before it's asked again, in seconds. */
export const REVALIDATE = 120;
const MAX_JSON = 4 * 1024 * 1024;

const ID = /^[a-z][a-z0-9_-]{1,63}$/;
const VERSION = /^[A-Za-z0-9.+_-]{1,64}$/;
const SHA = /^[0-9a-f]{64}$/;
const COMMIT = /^[0-9a-f]{40}$/;
const REPO = /^[A-Za-z0-9._-]{1,100}\/[A-Za-z0-9._-]{1,100}$/;
const DOWNLOAD = /^https:\/\/github\.com\/[A-Za-z0-9._-]{1,100}\/[A-Za-z0-9._-]{1,100}\/releases\/download\/[A-Za-z0-9._+-]{1,128}\/[A-Za-z0-9._+-]{1,128}\.jar$/;

export const isAddonId = (v: string) => ID.test(v);

class NotOpen extends Error {}

/** A GET from the API: 200 only, at most `max` bytes. A 404 is NotOpen. */
async function get(path: string, max = MAX_JSON): Promise<Uint8Array> {
  const res = await fetch(API + path, {
    headers: { Accept: "*/*", "User-Agent": "myriad-website" },
    next: { revalidate: REVALIDATE, tags: ["library"] },
    signal: AbortSignal.timeout(15_000),
  });
  if (res.status === 404) throw new NotOpen(`HTTP 404 from ${path}`);
  if (!res.ok) throw new Error(`HTTP ${res.status} from ${path}`);
  const length = Number(res.headers.get("content-length"));
  if (Number.isFinite(length) && length > max) throw new Error(`${path} is too big`);
  const body = new Uint8Array(await res.arrayBuffer());
  if (body.length > max) throw new Error(`${path} is too big`);
  return body;
}

async function getJson(path: string): Promise<unknown> {
  return JSON.parse(new TextDecoder().decode(await get(path)));
}

/** Developer text as shown: a string, control and invisible characters and § codes removed, at most `max` characters. */
function text(v: unknown, max: number): string {
  if (typeof v !== "string") return "";
  return [...v]
    .filter((ch) => {
      const c = ch.codePointAt(0)!;
      return !(c < 0x20 || (c >= 0x7f && c < 0xa0) || c === 0xa7 || (c >= 0x200b && c <= 0x200f) || (c >= 0x202a && c <= 0x202e) || (c >= 0x2060 && c <= 0x206f) || c === 0x2028 || c === 0x2029 || c === 0xfeff);
    })
    .slice(0, max)
    .join("")
    .trim();
}

/** Developer text kept line by line: each line cleaned, blank runs squeezed, at most `maxLines` lines and `max` characters. */
function lines(v: unknown, max: number, maxLines: number): string {
  if (typeof v !== "string") return "";
  const out: string[] = [];
  let blank = false;
  for (const line of v.split(/\r\n|\r|\n/)) {
    const c = text(line, max);
    if (!c) {
      if (!blank && out.length) out.push("");
      blank = true;
      continue;
    }
    blank = false;
    out.push(c);
    if (out.length >= maxLines) break;
  }
  while (out.length && out[out.length - 1] === "") out.pop();
  return [...out.join("\n")].slice(0, max).join("").trim();
}

const match = (re: RegExp, v: unknown) => (typeof v === "string" && re.test(v) ? v : null);
const date = (v: unknown) => (typeof v === "string" && !Number.isNaN(Date.parse(v)) ? new Date(v).toISOString() : null);
type Raw = Record<string, unknown> | null | undefined;

/** One release; an invite-only listing's have no address (their jars go only to invited accounts, in game). */
function release(v: Raw, invite: boolean): LibraryRelease | null {
  const version = match(VERSION, v?.version), sha256 = match(SHA, v?.sha256), url = invite ? null : match(DOWNLOAD, v?.url);
  const size = Number(v?.size);
  if (!v || !version || !sha256 || (!invite && !url) || !Number.isSafeInteger(size) || size <= 0 || size > 64 * 1024 * 1024) return null;
  return {
    version, sha256, url, size,
    minecraft: text(v.minecraft, 100) || null,
    commit: match(COMMIT, v.commit),
    added: date(v.added),
    yanked: v.yanked === true,
  };
}

function modules(v: unknown) {
  return (Array.isArray(v) ? v : [])
    .slice(0, 300)
    .map((m: Raw) => ({ name: text(m?.name, 64), description: text(m?.description, 200), tag: text(m?.tag, 32) }))
    .filter((m) => m.name);
}

function changelog(v: Raw) {
  const version = match(VERSION, v?.version), body = lines(v?.text, 4000, 80);
  return version && body ? { version, text: body } : null;
}

function addon(a: Raw, detail: Raw): LibraryAddon | null {
  const id = match(ID, a?.id);
  if (!a || !id || (a.badge !== "verified" && a.badge !== "reviewed")) return null;
  const invite = a.access === "invite";
  const versions = (Array.isArray(detail?.versions) ? detail.versions : []).slice(0, 50).map((v: Raw) => release(v, invite)).filter((v): v is LibraryRelease => v !== null);
  return {
    id,
    name: text(a.name, 64) || id,
    description: text(a.description, 300),
    author: text(a.author, 64),
    repo: match(REPO, a.repo),
    badge: a.badge,
    updated: date(a.updated),
    // The API names the icon's address when it has one; /library-icons checks it really is a PNG.
    icon: (typeof a.icon === "string" && a.icon.length > 0) || a.icon === true,
    versions,
    invite,
    modules: modules(detail?.modules),
    changelog: changelog(detail?.changelog as Raw),
  };
}

/** Every listed addon with a release, by name; once per render however many parts of the page ask. */
export const library = cache(async (): Promise<Library> => {
  try {
    const list = await getJson("/v1/library/addons");
    if (!Array.isArray(list)) throw new Error("the addon list isn't a list");
    const ids = list.slice(0, 2000).map((a: Raw) => match(ID, a?.id));
    const details = await Promise.all(ids.map((id) => (id ? getJson(`/v1/library/addons/${id}`) : null)));
    const addons: LibraryAddon[] = [];
    list.slice(0, 2000).forEach((a: Raw, i: number) => {
      const detail = details[i] as Raw;
      const entry = addon(a, detail);
      // Listed, but nothing released yet (or the detail is for another addon): not shown.
      if (entry && detail?.id === entry.id && entry.versions.length > 0) addons.push(entry);
    });
    addons.sort((x, y) => x.name.localeCompare(y.name, "en", { sensitivity: "base" }) || x.id.localeCompare(y.id));
    return { open: true, addons };
  } catch (e) {
    if (e instanceof NotOpen) return { open: false, addons: [] };
    throw e;
  }
});

const MAX_ICON = 64 * 1024;
const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

/** An addon's icon from the API, only when it really is a PNG of at most 64 KB; null otherwise. Kept for an hour. */
export async function addonIcon(id: string): Promise<Uint8Array<ArrayBuffer> | null> {
  if (!isAddonId(id)) return null;
  try {
    const res = await fetch(`${API}/v1/library/addons/${id}/icon.png`, {
      headers: { "User-Agent": "myriad-website" },
      next: { revalidate: 3600, tags: ["library"] },
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) return null;
    const png = new Uint8Array(await res.arrayBuffer());
    return png.length > PNG.length && png.length <= MAX_ICON && PNG.every((b, i) => png[i] === b) ? png : null;
  } catch {
    return null;
  }
}
