import type { MetadataRoute } from "next";
import { CHAPTERS } from "@/components/tutorial/chapters";
// Every docs page's address, written by scripts/llms.mjs before each build and dev server.
import docsRoutes from "@/data/docs-routes.json";
import { library } from "@/lib/library-source";
import { site } from "@/lib/site";

/** Kept for an hour: new addons join it without a deploy. */
export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { addons } = await library();
  return [
    { url: site.url, lastModified: new Date(), changeFrequency: "monthly", priority: 1 },
    { url: `${site.url}/library/`, changeFrequency: "daily", priority: 0.8 },
    { url: `${site.url}/tutorial/`, changeFrequency: "monthly", priority: 0.9 },
    ...CHAPTERS.map((c) => ({ url: `${site.url}/tutorial/${c.slug}/`, changeFrequency: "monthly" as const, priority: 0.7 })),
    { url: `${site.url}/tutorial/cheat-sheet/`, changeFrequency: "monthly", priority: 0.7 },
    ...addons.map((a) => ({ url: `${site.url}/library/${a.id}/`, changeFrequency: "weekly" as const, priority: 0.6 })),
    ...docsRoutes.map((r) => ({ url: `${site.url}${r}/`, changeFrequency: "weekly" as const, priority: r.split("/").length <= 3 ? 0.8 : 0.6 })),
  ];
}
