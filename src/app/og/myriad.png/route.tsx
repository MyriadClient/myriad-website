import { ImageResponse } from "next/og";
import { C, EssentialsMenu, Frame, OG_SIZE, ogFonts } from "@/lib/og";
import { latestRelease } from "@/lib/release";
import { site } from "@/lib/site";

// The site's share image, /og/myriad.png (the root layout's og:image). An address ending in .png: the site's
// trailing-slash redirect leaves it alone, so link previews get the image straight away.

/** The release line follows GitHub's latest release, so the image is drawn again every ten minutes at most. */
export const revalidate = 600;

/** The hero's small square separator (drawn: the subset font has no ■). */
function Dot() {
  return <div style={{ display: "flex", width: 9, height: 9, margin: "0 6px", background: C.lineStrong }} />;
}

/** The landing page's hero as a card: the release line, "Minecraft, arranged.", and the menu behind it on the right. */
export async function GET() {
  const [release, fonts] = await Promise.all([latestRelease(), ogFonts()]);
  return new ImageResponse(
    (
      <Frame art={<EssentialsMenu />}>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", flex: 1 }}>
          <div style={{ display: "flex", fontSize: 24, color: C.dim }}>
            <span style={{ color: C.mint }}>{`Myriad ${release.version}`}</span>
            <span style={{ margin: "0 10px" }}>·</span>
            <span>{`Minecraft utility client for Fabric ${site.minecraft}`}</span>
          </div>
          <div style={{ display: "flex", flexDirection: "column", marginTop: 14, fontSize: 118, fontWeight: 600, lineHeight: 0.92, letterSpacing: -5 }}>
            <span>Minecraft,</span>
            <span>arranged.</span>
          </div>
          <div style={{ display: "flex", marginTop: 26, width: 620, fontSize: 26, lineHeight: 1.35, color: C.dim }}>
            A free, open-source Minecraft client with a menu you drive from the keyboard. Every feature is an addon.
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 14, fontSize: 20, color: C.dim }}>
          <span>Open source</span>
          <Dot />
          <span>Addon-first</span>
          <Dot />
          <span>Passes Grim on 2b2t</span>
        </div>
      </Frame>
    ),
    { ...OG_SIZE, fonts, headers: { "Cache-Control": "public, max-age=600" } },
  );
}
