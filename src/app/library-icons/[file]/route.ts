import { addonIcon, library } from "@/lib/library-source";

// An addon's icon, /library-icons/<id>.png, from Myriad's API: passed on only when it really is a PNG of at most 64 KB
// (the API is trusted no more than it has to be), and only asked for when the addon is listed with an icon, so made-up
// names never reach the API. Kept per address for an hour, here and in browsers.

export const revalidate = 3600;

export async function generateStaticParams() {
  return (await library()).addons.filter((a) => a.icon).map((a) => ({ file: `${a.id}.png` }));
}

export async function GET(_req: Request, { params }: { params: Promise<{ file: string }> }) {
  const file = (await params).file;
  const id = file.endsWith(".png") ? file.slice(0, -4) : "";
  const listed = (await library()).addons.some((a) => a.id === id && a.icon);
  const png = listed ? await addonIcon(id) : null;
  if (!png) return new Response("Not found", { status: 404, headers: { "Cache-Control": "public, max-age=300" } });
  return new Response(png, {
    headers: { "Content-Type": "image/png", "Cache-Control": "public, max-age=3600", "X-Content-Type-Options": "nosniff" },
  });
}
