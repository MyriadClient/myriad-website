import "server-only";
import { site } from "@/lib/site";

export type Release = { version: string; url: string };

/**
 * The latest Myriad release, looked up from GitHub on the server and kept for ten minutes, so the site shows a new
 * release soon after it's published, with no deploy. Falls back to the version in site.ts when GitHub can't be
 * reached (or is rate-limiting: a GITHUB_TOKEN raises the limit).
 */
export async function latestRelease(): Promise<Release> {
  const fallback: Release = { version: site.version, url: site.releases };
  try {
    const headers: Record<string, string> = {
      Accept: "application/vnd.github+json",
      "User-Agent": "myriad-website",
    };
    if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
    const res = await fetch("https://api.github.com/repos/MyriadClient/myriad-core/releases/latest", {
      headers,
      next: { revalidate: 600 },
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as { tag_name?: string; html_url?: string };
    if (!data.tag_name || !/^v?[0-9A-Za-z.+-]{1,64}$/.test(data.tag_name)) throw new Error("no usable tag_name in response");
    const url = typeof data.html_url === "string" && data.html_url.startsWith("https://github.com/") ? data.html_url : site.releases;
    return { version: data.tag_name.replace(/^v/, ""), url };
  } catch (e) {
    console.warn(`latest release lookup failed, using ${fallback.version}: ${e instanceof Error ? e.message : e}`);
    return fallback;
  }
}
