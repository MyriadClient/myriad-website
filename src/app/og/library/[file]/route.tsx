import { ImageResponse } from "next/og";
import { latest } from "@/lib/library";
import { addonIcon, isAddonId, library } from "@/lib/library-source";
import { C, EssentialsMenu, Frame, MenuWindow, OG_SIZE, clip, ogFonts } from "@/lib/og";

// An addon's share image, /og/library/<id>.png (its page's og:image).

/** Drawn from the Library as it is now, again every two minutes at most: a new release or description shows up. */
export const revalidate = 120;

function Pill({ children, accent = false }: { children: string; accent?: boolean }) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        height: 38,
        padding: "0 16px",
        borderRadius: 999,
        fontSize: 20,
        color: accent ? C.mint : C.dim,
        border: `2px solid ${accent ? "rgba(127,216,174,0.45)" : C.lineStrong}`,
      }}
    >
      {children}
    </div>
  );
}

/**
 * One addon's card: its icon, name, badges, description and latest release, with its own modules drawn as a window of
 * the menu on the right (Essentials' windows for an addon that lists none).
 */
/**
 * The listed addons' images, drawn at build and then kept per address (revalidate): a request is served from the
 * cache, whatever its query string, instead of drawing the image again. An addon listed later is drawn once when
 * first asked for.
 */
export async function generateStaticParams() {
  return (await library()).addons.map((a) => ({ file: `${a.id}.png` }));
}

export async function GET(_req: Request, { params }: { params: Promise<{ file: string }> }) {
  const file = (await params).file;
  const id = file.endsWith(".png") ? file.slice(0, -4) : "";
  const a = isAddonId(id) ? (await library()).addons.find((x) => x.id === id) : undefined;
  if (!a) return new Response("Not found", { status: 404 });
  const fonts = await ogFonts();

  const png = a.icon ? await addonIcon(a.id) : null;
  const release = latest(a);
  const modules = (a.modules ?? []).map((m) => m.name);
  const art =
    modules.length > 0 ? (
      <>
        <MenuWindow title={clip(a.name, 22)} from={a.author ? clip(a.author, 16) : "Addon"} rows={modules.slice(0, 7)} width={400} style={{ position: "absolute", left: 0, top: 0 }} />
        {modules.length > 7 && <MenuWindow title="More" from={`${modules.length - 7} modules`} rows={modules.slice(7, 11)} width={340} picked={-1} style={{ position: "absolute", left: 424, top: 60 }} />}
      </>
    ) : (
      <EssentialsMenu />
    );
  const facts = [a.author && `by ${a.author}`, release && `v${release.version}`, release?.minecraft && `Minecraft ${release.minecraft}`].filter(Boolean).join("  ·  ");

  return new ImageResponse(
    (
      <Frame art={art} label="Library" artLeft={790}>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", flex: 1 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 28 }}>
            {png ? (
              // Drawn by Satori into the PNG, not a page element: next/image doesn't apply.
              // eslint-disable-next-line @next/next/no-img-element
              <img src={`data:image/png;base64,${Buffer.from(png).toString("base64")}`} width={112} height={112} style={{ borderRadius: 18 }} alt="" />
            ) : (
              <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: 112, height: 112, borderRadius: 18, border: `2px solid ${C.lineStrong}`, fontSize: 56, color: C.dim }}>
                {a.name.slice(0, 1).toUpperCase()}
              </div>
            )}
            <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              <div style={{ display: "flex", fontSize: a.name.length <= 12 ? 84 : a.name.length <= 20 ? 64 : 52, fontWeight: 600, lineHeight: 1, letterSpacing: -3, maxWidth: 560 }}>{clip(a.name, 34)}</div>
              <div style={{ display: "flex", gap: 10 }}>
                <Pill accent={a.badge === "verified"}>{a.badge === "verified" ? "Verified" : "Reviewed"}</Pill>
                {a.invite && <Pill>Invite only</Pill>}
              </div>
            </div>
          </div>
          {a.description && <div style={{ display: "flex", marginTop: 36, width: 640, fontSize: 30, lineHeight: 1.35, color: C.dim }}>{clip(a.description, 150)}</div>}
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 22, color: C.dim }}>
          <span>{facts}</span>
        </div>
      </Frame>
    ),
    { ...OG_SIZE, fonts, headers: { "Cache-Control": "public, max-age=120" } },
  );
}
