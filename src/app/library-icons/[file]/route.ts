import { API, isAddonId } from "@/lib/library-source";

// An addon's icon, /library-icons/<id>.png, fetched from Myriad's API and passed on only when it really is a PNG of at
// most 64 KB (the API is trusted no more than it has to be). Kept for an hour, here and in browsers.

const MAX_ICON = 64 * 1024;
const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

export async function GET(_req: Request, { params }: RouteContext<"/library-icons/[file]">) {
  const file = (await params).file;
  const id = file.endsWith(".png") ? file.slice(0, -4) : "";
  if (!isAddonId(id)) return new Response("Not found", { status: 404 });
  try {
    const res = await fetch(`${API}/v1/library/addons/${id}/icon.png`, {
      headers: { "User-Agent": "myriad-website" },
      next: { revalidate: 3600, tags: ["library"] },
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) return new Response("Not found", { status: 404 });
    const png = new Uint8Array(await res.arrayBuffer());
    if (png.length <= PNG.length || png.length > MAX_ICON || PNG.some((b, i) => png[i] !== b)) return new Response("Not found", { status: 404 });
    return new Response(png, {
      headers: { "Content-Type": "image/png", "Cache-Control": "public, max-age=3600", "X-Content-Type-Options": "nosniff" },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
