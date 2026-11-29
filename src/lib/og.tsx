import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { ReactNode } from "react";
import groups from "@/data/essentials-modules.json";
import { logoFirst, logoSecond, logoStroke } from "@/lib/logo";

// The share images' common parts (next/og, drawn with Satori): the landing page hero's look at 1200×630. The site's
// type, the logo, and the menu bleeding in from the right under a fade, drawn from real module names, never a screenshot.

export const OG_SIZE = { width: 1200, height: 630 };

export const C = {
  bg: "#0c0c0c",
  raised: "#131514",
  window: "#111312",
  row: "#181b19",
  line: "#222624",
  lineStrong: "#303633",
  ink: "#e9eeeb",
  dim: "#8c9690",
  mint: "#7fd8ae",
  deep: "#4fa884",
};

/** The site's own text faces (Noto Sans, as the client), subset like the web fonts (scripts/fonts.sh); read once. */
let fonts: ReturnType<typeof loadFonts> | undefined;
export function ogFonts() {
  return (fonts ??= loadFonts());
}

async function loadFonts() {
  const [regular, semibold] = await Promise.all([
    readFile(join(process.cwd(), "src/fonts/ui-regular.ttf")),
    readFile(join(process.cwd(), "src/fonts/ui-semibold.ttf")),
  ]);
  return [
    { name: "Noto Sans", data: regular, weight: 400 as const, style: "normal" as const },
    { name: "Noto Sans", data: semibold, weight: 600 as const, style: "normal" as const },
  ];
}

export function Logo({ size = 44 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 256 256" fill="none" stroke={C.mint} strokeWidth={logoStroke}>
      <path d={logoFirst} />
      <path d={logoSecond} />
    </svg>
  );
}

/** One of the menu's windows: its title bar ("Combat · Essentials") and module rows, the first one picked. */
export function MenuWindow({ title, from, rows, width, picked = 0, style }: { title: string; from: string; rows: string[]; width: number; picked?: number; style?: Record<string, string | number> }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", width, background: C.window, border: `2px solid ${C.line}`, borderRadius: 14, overflow: "hidden", ...style }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, height: 44, padding: "0 18px", borderBottom: `2px solid ${C.line}`, fontSize: 18 }}>
        <span style={{ color: C.ink, fontWeight: 600 }}>{title}</span>
        <span style={{ color: C.dim }}>{from}</span>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 8, padding: 12 }}>
        {rows.map((r, i) => (
          <div
            key={r}
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              height: 40,
              padding: "0 16px",
              borderRadius: 8,
              fontSize: 18,
              color: i === picked ? C.ink : C.dim,
              background: i === picked ? "rgba(127,216,174,0.16)" : C.row,
              border: i === picked ? "1px solid rgba(127,216,174,0.45)" : `1px solid ${C.row}`,
            }}
          >
            <span>{r}</span>
            <span style={{ color: C.lineStrong }}>›</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/** The menu as the landing page shows it: Essentials' first windows, real module names in menu order. */
export function EssentialsMenu() {
  const [a, b, c] = groups as { name: string; modules: { name: string }[] }[];
  const names = (g: typeof a, n: number) => g.modules.slice(0, n).map((m) => m.name);
  return (
    <>
      <MenuWindow title={a.name} from="Essentials" rows={names(a, 6)} width={360} style={{ position: "absolute", left: 0, top: 0 }} />
      <MenuWindow title={c.name} from="Essentials" rows={names(c, 4)} width={340} picked={-1} style={{ position: "absolute", left: 384, top: 40 }} />
      <MenuWindow title={b.name} from="Essentials" rows={names(b, 3)} width={340} picked={-1} style={{ position: "absolute", left: 384, top: 330 }} />
    </>
  );
}

/**
 * The frame every share image has: the near-black ground with the hero's mint glow, the menu art on the right fading
 * out under the text, and the logo line at the top left. `children` is the text column.
 */
export function Frame({ art, label, artLeft = 700, children }: { art: ReactNode; label?: string; artLeft?: number; children: ReactNode }) {
  return (
    <div style={{ width: "100%", height: "100%", display: "flex", position: "relative", background: C.bg, color: C.ink, fontFamily: "Noto Sans", overflow: "hidden" }}>
      <div style={{ position: "absolute", inset: 0, display: "flex", backgroundImage: "radial-gradient(55% 60% at 72% 45%, rgba(127,216,174,0.10), rgba(127,216,174,0))" }} />
      <div style={{ position: "absolute", left: artLeft, top: 112, width: 760, height: 560, display: "flex", opacity: 0.85 }}>{art}</div>
      <div style={{ position: "absolute", inset: 0, display: "flex", backgroundImage: `linear-gradient(90deg, ${C.bg} ${Math.round((artLeft / 1200) * 100) - 4}%, rgba(12,12,12,0.5) ${Math.round((artLeft / 1200) * 100) + 10}%, rgba(12,12,12,0) 100%)` }} />
      <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 120, display: "flex", backgroundImage: `linear-gradient(0deg, ${C.bg}, rgba(12,12,12,0))` }} />
      <div style={{ position: "relative", display: "flex", flexDirection: "column", width: "100%", height: "100%", padding: "52px 72px 56px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <Logo />
          <span style={{ fontSize: 32, fontWeight: 600, letterSpacing: -0.5 }}>Myriad</span>
          {label && <span style={{ fontSize: 32, color: C.dim, letterSpacing: -0.5 }}>{label}</span>}
        </div>
        {children}
      </div>
    </div>
  );
}

/** Text cut to at most `max` characters on a word, with an ellipsis when cut (Satori has no line clamp). */
export function clip(text: string, max: number) {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(" "), max * 0.6)).trimEnd()}…`;
}
