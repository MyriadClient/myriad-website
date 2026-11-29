import { addonIcon } from "@/lib/library-source";

// An addon's icon, /library-icons/<id>.png, from Myriad's API: passed on only when it really is a PNG of at most 64 KB
// (the API is trusted no more than it has to be). Kept for an hour, here and in browsers.
export async function GET(_req: Request, { params }: RouteContext<"/library-icons/[file]">) {
  const file = (await params).file;
  const png = file.endsWith(".png") ? await addonIcon(file.slice(0, -4)) : null;
  if (!png) return new Response("Not found", { status: 404 });
  return new Response(png, {
    headers: { "Content-Type": "image/png", "Cache-Control": "public, max-age=3600", "X-Content-Type-Options": "nosniff" },
  });
}
