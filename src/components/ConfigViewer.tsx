"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import Link from "next/link";
import { useEffect, useMemo, useState, useSyncExternalStore, type CSSProperties } from "react";
import { codeFromLocation, safeColor, safeLook, type Look, type Share, type ShareModule, type SettingRow } from "@/lib/share";

type State =
  | { kind: "loading" }
  | { kind: "missing" }
  | { kind: "error"; message: string }
  | { kind: "ready"; code: string; share: Share };

/** The default look: Myriad's own theme, for shares that don't carry one. */
const MYRIAD: Required<Look> = {
  accent: "#7FD8AEFF",
  secondary: "#4FA884FF",
  window: "#131514F0",
  title: "#0C0C0CB0",
  surface: "#252A2760",
  text: "#E9EEEBFF",
  textDim: "#8C9690FF",
  border: "#30363380",
  rounding: 4,
};

/**
 * A shared config drawn close to how it looks in Myriad: one window per addon and category, packed into columns that
 * end level, its modules as rows (on ones tinted), each module's settings as they were set, in the sharer's colours. Private settings say only that
 * they're there.
 */
export function ConfigViewer({ api }: { api: string }) {
  const [state, setState] = useState<State>({ kind: "loading" });

  useEffect(() => {
    // Every state change comes from the promise, after the effect: none while it runs.
    const code = codeFromLocation(window.location);
    const load = code ? fetchShare(api, code) : Promise.resolve(null);
    load
      .then((share) => {
        if (!code || !share) return setState({ kind: "missing" });
        setState({ kind: "ready", code, share });
        document.title = `${share.title} · Shared config · Myriad`;
      })
      .catch((e: Error) => setState({ kind: "error", message: e.message || "Couldn't reach Myriad's API." }));
  }, [api]);

  if (state.kind === "loading") return <Notice title="Loading the share…" />;
  if (state.kind === "missing") {
    return (
      <Notice title="No share code here">
        Shared configs have addresses like <code className="font-mono text-mint">/config/myriad_JS3k4d</code>. Make one
        in Myriad&apos;s <strong>Share</strong> window. <Link className="text-mint hover:underline" href="/docs/use/sharing">How sharing works</Link>
      </Notice>
    );
  }
  if (state.kind === "error") return <Notice title="Couldn't show this share">{state.message}</Notice>;
  return <ShareView code={state.code} share={state.share} />;
}

async function fetchShare(api: string, code: string): Promise<Share> {
  const r = await fetch(`${api}/v1/configs/${code}`);
  if (r.status === 404) throw new Error("There's no share with that code. It may have been deleted.");
  if (!r.ok) throw new Error(`Myriad's API answered ${r.status}.`);
  return (await r.json()) as Share;
}

function Notice({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-xl py-24 text-center">
      <h1 className="font-display text-2xl font-semibold">{title}</h1>
      {children && <p className="mt-3 text-dim">{children}</p>}
    </div>
  );
}

function ShareView({ code, share }: { code: string; share: Share }) {
  const look = { ...MYRIAD, ...safeLook(share.theme?.view ?? share.look) };
  const [onlyChanged, setOnlyChanged] = useState(true);
  const windows = useMemo(() => groupIntoWindows(share.modules), [share.modules]);
  const columns = useColumns();
  const layout = useMemo(() => pack(windows, columns, onlyChanged), [windows, columns, onlyChanged]);
  const vars = {
    "--s-accent": look.accent,
    "--s-window": look.window,
    "--s-title": look.title,
    "--s-surface": look.surface,
    "--s-text": look.text,
    "--s-dim": look.textDim,
    "--s-border": look.border,
    "--s-round": `${Math.min(look.rounding, 10) * 2}px`,
  } as CSSProperties;

  return (
    <div className="flex flex-col gap-10">
      <section className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm text-dim">Shared Myriad config</p>
          <h1 className="font-display text-3xl font-semibold sm:text-4xl">{share.title}</h1>
          {share.description && <p className="mt-2 max-w-2xl text-dim">{share.description}</p>}
          <p className="mt-3 flex flex-wrap gap-2 text-xs text-dim">
            {share.made?.core && <Chip>Myriad {share.made.core}</Chip>}
            {share.made?.minecraft && <Chip>Minecraft {share.made.minecraft}</Chip>}
            {(share.addons ?? []).map((a) => (
              <Chip key={a.id}>
                {a.name} {a.version}
              </Chip>
            ))}
          </p>
        </div>
        <TakeIn code={code} />
      </section>

      {windows.length > 0 && (
        <section className="flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-semibold">
              {share.modules.length} module{share.modules.length === 1 ? "" : "s"}
            </h2>
            <div className="flex items-center gap-2">
              <Checkbox id="only-changed" checked={onlyChanged} onCheckedChange={(v) => setOnlyChanged(v === true)} />
              <Label htmlFor="only-changed" className="cursor-pointer font-normal text-muted-foreground">Only settings that differ from the defaults</Label>
            </div>
          </div>
          <div
            className="share-menu grid gap-4"
            style={{ ...vars, gridTemplateColumns: `repeat(${layout.stacks.length}, minmax(0, 1fr))`, gridTemplateRows: layout.wide ? "auto 1fr" : undefined }}
          >
            {layout.wide && <ShareWindow window={layout.wide} onlyChanged={onlyChanged} wide />}
            {layout.stacks.map((stack, i) => (
              <div key={i} className="flex flex-col gap-4" style={layout.wide ? (i === 2 ? { gridColumn: 3, gridRow: "1 / 3" } : { gridColumn: i + 1, gridRow: 2 }) : undefined}>
                {stack.map((w, j) => (
                  <ShareWindow key={w.key} window={w} onlyChanged={onlyChanged} grow={j === stack.length - 1} />
                ))}
              </div>
            ))}
          </div>
        </section>
      )}

      {(share.controlPanels ?? []).length > 0 && (
        <section className="flex flex-col gap-4">
          <h2 className="font-display text-xl font-semibold">Control panels</h2>
          <div className="share-menu share-bento grid gap-4 md:grid-cols-2 xl:grid-cols-3" style={vars}>
            {share.controlPanels!.map((p) => (
              <div key={p.name} className="share-window p-4">
                <p className="font-semibold" style={{ color: "var(--s-text)" }}>{p.name}</p>
                {p.description && <p className="text-sm" style={{ color: "var(--s-dim)" }}>{p.description}</p>}
                <p className="mt-2 flex flex-wrap gap-1.5">
                  {(p.members ?? []).map((m) => (
                    <span key={m} className="share-pill">{moduleName(share, m)}</span>
                  ))}
                </p>
                {Object.keys(p.settings ?? {}).length > 0 && (
                  <p className="mt-2 text-xs" style={{ color: "var(--s-dim)" }}>
                    Saves settings for {Object.keys(p.settings!).map((m) => moduleName(share, m)).join(", ")}.
                  </p>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {(share.wheels ?? []).length > 0 && (
        <section className="flex flex-col gap-4">
          <h2 className="font-display text-xl font-semibold">Wheels</h2>
          <div className="share-menu share-bento grid gap-4 md:grid-cols-2 xl:grid-cols-3" style={vars}>
            {share.wheels!.map((w) => (
              <div key={w.name} className="share-window p-4">
                <p className="font-semibold" style={{ color: "var(--s-text)" }}>{w.name}</p>
                <p className="mt-2 flex flex-wrap gap-1.5">
                  {w.slots.map((s, i) => (
                    <span key={i} className={s.kind === "command" ? "share-pill font-mono" : "share-pill"} title={SLOT_KINDS[s.kind]}>
                      {s.kind === "command" ? s.target : s.name || s.label || s.target}
                    </span>
                  ))}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {share.theme && (
        <section className="flex flex-col gap-4">
          <h2 className="font-display text-xl font-semibold">Theme{share.theme.name ? `: ${share.theme.name}` : ""}</h2>
          <div className="flex flex-wrap gap-3">
            {(["accent", "secondary", "window", "surface", "text", "textDim", "border"] as const).map((k) => (
              <div key={k} className="flex items-center gap-2 text-sm text-dim">
                <span className="h-6 w-6 rounded-md border border-line-strong" style={{ background: look[k] }} />
                {k === "textDim" ? "dim text" : k}
              </div>
            ))}
          </div>
        </section>
      )}

      <p className="text-sm text-dim">
        Settings an addon marks private (webhooks, coordinates, passwords) are never shared: they show as{" "}
        <span className="text-ink">private</span>. <Link className="text-mint hover:underline" href="/docs/use/sharing">How sharing works</Link>
      </p>
    </div>
  );
}

/** What a wheel's slot runs, for its tooltip. */
const SLOT_KINDS: Record<string, string> = {
  module: "Toggles a module",
  control: "Switches a control panel",
  key_action: "Runs an action",
  panel: "Opens a window",
  command: "Runs a command",
};

function TakeIn({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  const copy = () => {
    void navigator.clipboard.writeText(code).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  };
  return (
    <Card className="gap-2 p-4 text-sm sm:max-w-sm">
      <div className="flex items-center justify-between gap-3">
        <code className="font-mono text-base text-primary">{code}</code>
        <Button onClick={copy} variant="outline" size="sm">
          {copied ? "Copied" : "Copy"}
        </Button>
      </div>
      <p className="text-dim">
        In game, open <strong className="text-ink">Share</strong> from the launcher and paste it, or type{" "}
        <code className="font-mono text-ink">.share try {code}</code> to try it as a control panel.
      </p>
    </Card>
  );
}

interface WindowGroup {
  key: string;
  title: string;
  addonName: string;
  color?: string;
  modules: ShareModule[];
}

/** Modules grouped like the menu's windows: one per addon and category. */
function groupIntoWindows(modules: ShareModule[]): WindowGroup[] {
  const groups = new Map<string, WindowGroup>();
  for (const m of modules) {
    const category = m.view?.category?.name ?? "Modules";
    const addonName = m.view?.addonName ?? m.id.split(":")[0]!;
    const key = `${category}·${addonName}`;
    if (!groups.has(key)) groups.set(key, { key, title: category, addonName, color: safeColor(m.view?.category?.color), modules: [] });
    groups.get(key)!.modules.push(m);
  }
  return [...groups.values()];
}

/**
 * The windows packed into balanced columns, like a masonry grid: heaviest first into the lightest column, then
 * moves and swaps between columns while they make the tallest one shorter; each column in the menu's order. With
 * three columns, a window heavier than a column's share goes across the first two as a wide tile, its modules
 * flowing through two columns (a long one carries on in the second). Weighed by what's shown with the filter, never
 * by which modules are folded, so folding one doesn't move the windows around.
 */
function pack(windows: WindowGroup[], columns: number, onlyChanged: boolean): { wide?: WindowGroup; stacks: WindowGroup[][] } {
  const count = Math.max(1, Math.min(columns, windows.length));
  if (count === 1) return { stacks: [windows] };
  const weights = new Map(windows.map((w) => [w, windowWeight(w, onlyChanged)]));
  const total = windows.reduce((sum, w) => sum + weights.get(w)!, 0);
  const heaviest = windows.reduce((a, b) => (weights.get(b)! > weights.get(a)! ? b : a));
  const wide = count === 3 && windows.length > 3 && weights.get(heaviest)! > total / 3 ? heaviest : undefined;
  const loads = new Array<number>(count).fill(0);
  if (wide) loads[0] = loads[1] = WINDOW_TITLE + (weights.get(wide)! - WINDOW_TITLE) / 2 + GAP;
  const stacks = loads.map((): WindowGroup[] => []);
  for (const w of windows.filter((w) => w !== wide).sort((a, b) => weights.get(b)! - weights.get(a)!)) {
    const i = loads.indexOf(Math.min(...loads));
    stacks[i]!.push(w);
    loads[i]! += weights.get(w)! + GAP;
  }
  balance(stacks, loads, (w) => weights.get(w)! + GAP);
  for (const stack of stacks) stack.sort((a, b) => windows.indexOf(a) - windows.indexOf(b));
  return { wide, stacks };
}

/** Moves a window to another column, or swaps two, while that lowers the tallest column (or evens them out at the same height). */
function balance(stacks: WindowGroup[][], loads: number[], weight: (w: WindowGroup) => number) {
  const score = () => Math.max(...loads) * 1e6 + loads.reduce((sum, l) => sum + l * l, 0) / 1e3;
  for (let improved = true, rounds = 0; improved && rounds < 100; rounds++) {
    improved = false;
    const before = score();
    for (let a = 0; a < stacks.length && !improved; a++) {
      for (let b = 0; b < stacks.length && !improved; b++) {
        if (a === b) continue;
        for (let i = 0; i < stacks[a]!.length && !improved; i++) {
          const w = stacks[a]![i]!;
          // Move w from a to b.
          loads[a]! -= weight(w);
          loads[b]! += weight(w);
          if (stacks[a]!.length > 1 && score() < before) {
            stacks[a]!.splice(i, 1);
            stacks[b]!.push(w);
            improved = true;
            break;
          }
          // Or swap it with one of b's.
          for (let j = 0; j < stacks[b]!.length && !improved; j++) {
            const v = stacks[b]![j]!;
            loads[a]! += weight(v);
            loads[b]! -= weight(v);
            if (score() < before) {
              stacks[a]![i] = v;
              stacks[b]![j] = w;
              improved = true;
            } else {
              loads[a]! -= weight(v);
              loads[b]! += weight(v);
            }
          }
          if (!improved) {
            loads[a]! += weight(w);
            loads[b]! -= weight(w);
          }
        }
      }
    }
  }
}

// Rough heights in pixels, only for balancing the columns.
const WINDOW_TITLE = 53, GAP = 16, MODULE = 38, DEFAULTS_LINE = 30, GROUP_LABEL = 24, SETTING = 24;

function windowWeight(w: WindowGroup, onlyChanged: boolean): number {
  return WINDOW_TITLE + w.modules.reduce((sum, m) => sum + moduleWeight(m, onlyChanged), 0);
}

function moduleWeight(m: ShareModule, onlyChanged: boolean): number {
  const groups = visibleGroups(m, onlyChanged);
  if (groups.length === 0) return MODULE + DEFAULTS_LINE;
  const labels = (m.view?.groups?.length ?? 0) > 1 ? groups.length : 0;
  return MODULE + 12 + labels * GROUP_LABEL + groups.reduce((n, g) => n + g.settings.length, 0) * SETTING;
}

/** A module's setting groups as its card shows them: with the filter, only the changed and the private ones. */
function visibleGroups(m: ShareModule, onlyChanged: boolean) {
  return (m.view?.groups ?? [])
    .map((g) => ({ ...g, settings: g.settings.filter((s) => !onlyChanged || s.default === false || s.protected) }))
    .filter((g) => g.settings.length > 0);
}

/** How many columns the windows get: the menu grid's 1, 2 (md) or 3 (xl). */
function useColumns(): number {
  return useSyncExternalStore(onColumns, columnsNow, () => 1);
}

const MEDIUM = "(min-width: 48rem)", LARGE = "(min-width: 80rem)";

function columnsNow(): number {
  return matchMedia(LARGE).matches ? 3 : matchMedia(MEDIUM).matches ? 2 : 1;
}

function onColumns(change: () => void): () => void {
  const queries = [matchMedia(MEDIUM), matchMedia(LARGE)];
  for (const q of queries) q.addEventListener("change", change);
  return () => queries.forEach((q) => q.removeEventListener("change", change));
}

function moduleName(share: Share, id: string): string {
  return share.modules.find((m) => m.id === id)?.view?.name ?? id.split(":")[1]?.replace(/_/g, " ") ?? id;
}

/** A window of the menu; a wide one goes across two columns with its modules in two, one that grows fills its column. */
function ShareWindow({ window: { title, addonName, color, modules }, onlyChanged, wide, grow }: {
  window: WindowGroup;
  onlyChanged: boolean;
  wide?: boolean;
  grow?: boolean;
}) {
  return (
    <div className={`share-window flex flex-col overflow-hidden${grow ? " flex-1" : ""}`} style={wide ? { gridColumn: "1 / 3", gridRow: 1 } : undefined}>
      <div className="share-title flex items-center gap-2 px-3 py-2 text-sm">
        <span className="h-2.5 w-2.5 rounded-full" style={{ background: color ?? "var(--s-accent)" }} />
        <span className="font-semibold" style={{ color: "var(--s-text)" }}>{title}</span>
        <span style={{ color: "var(--s-dim)" }}>{addonName}</span>
      </div>
      <div className={wide ? "columns-2 gap-1.5 p-2 pb-0.5 [&>*]:mb-1.5" : "flex flex-col gap-1.5 p-2"}>
        {modules.map((m) => (
          <ModuleCard key={m.id} module={m} color={color} onlyChanged={onlyChanged} />
        ))}
      </div>
    </div>
  );
}

function ModuleCard({ module: m, color, onlyChanged }: { module: ShareModule; color?: string; onlyChanged: boolean }) {
  const [open, setOpen] = useState(true);
  const groups = visibleGroups(m, onlyChanged);
  return (
    <div className="share-card box-decoration-clone">
      <button
        onClick={() => setOpen(!open)}
        className="flex w-full break-after-avoid items-center gap-2 px-2.5 py-1.5 text-left text-sm"
        title={m.view?.description}
        style={{ color: m.enabled ? "var(--s-text)" : "var(--s-dim)" }}
      >
        <span className="h-4 w-0.5 rounded-full" style={{ background: m.enabled ? color ?? "var(--s-accent)" : "transparent" }} />
        <span className="flex-1">{m.view?.name ?? m.id}</span>
        {!m.enabled && <span className="text-xs" style={{ color: "var(--s-dim)" }}>off</span>}
        <span className="text-xs" style={{ color: "var(--s-dim)" }}>{open ? "▾" : "▸"}</span>
      </button>
      {open && (
        <div className="flex flex-col gap-2 px-3 pb-2.5 pt-0.5">
          {groups.length === 0 && <p className="text-xs" style={{ color: "var(--s-dim)" }}>All settings at their defaults.</p>}
          {groups.map((g) => (
            <div key={g.name} className="flex flex-col gap-1">
              {(m.view?.groups?.length ?? 0) > 1 && <p className="break-after-avoid text-[11px] uppercase tracking-wide" style={{ color: "var(--s-dim)" }}>{g.name}</p>}
              {g.settings.map((s) => (
                <Setting key={s.name} row={s} />
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function Setting({ row }: { row: SettingRow }) {
  return (
    <div className="flex break-inside-avoid items-center justify-between gap-3 text-[13px]" title={row.description}>
      <span style={{ color: "var(--s-text)" }}>{row.name}</span>
      <Value row={row} />
    </div>
  );
}

function Value({ row }: { row: SettingRow }) {
  if (row.protected) return <span className="share-pill" title="Private: never shared">🔒 private</span>;
  switch (row.kind) {
    case "toggle": {
      const on = row.value === true;
      return (
        <span className="share-switch" data-on={on} aria-label={on ? "on" : "off"}>
          <span />
        </span>
      );
    }
    case "number": {
      const v = Number(row.value);
      const min = row.min ?? 0, max = row.max ?? 1;
      const t = max > min ? Math.min(1, Math.max(0, (v - min) / (max - min))) : 0;
      return (
        <span className="flex items-center gap-2">
          <span className="share-slider"><span style={{ width: `${t * 100}%` }} /></span>
          <span className="w-12 text-right font-mono" style={{ color: "var(--s-text)" }}>{row.shown}</span>
        </span>
      );
    }
    case "color":
      return (
        <span className="flex items-center gap-1.5 font-mono text-xs" style={{ color: "var(--s-dim)" }}>
          <span className="h-3.5 w-3.5 rounded" style={{ background: safeColor(row.color), border: "1px solid var(--s-border)" }} />
          {safeColor(row.color)?.slice(0, 7)}
        </span>
      );
    case "keybind":
      return <kbd>{row.shown || "none"}</kbd>;
    case "choice":
      return <span className="share-pill">{row.shown}</span>;
    default:
      return (
        <span className="max-w-[55%] truncate font-mono text-xs" style={{ color: "var(--s-dim)" }} title={row.shown}>
          {row.shown || "(empty)"}
        </span>
      );
  }
}

function Chip({ children }: { children: React.ReactNode }) {
  return <Badge variant="outline" className="rounded-full text-muted-foreground">{children}</Badge>;
}
