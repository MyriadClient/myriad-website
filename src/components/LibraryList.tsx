"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Lock, Search } from "lucide-react";
import { Badge as UiBadge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { LibraryAddon } from "@/lib/library";

/** The Library's addons with a search box; searching happens in the page, nothing is sent anywhere. */
export function LibraryList({ addons }: { addons: LibraryAddon[] }) {
  const [query, setQuery] = useState("");
  const shown = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    if (words.length === 0) return addons;
    return addons.filter((a) => {
      const hay = `${a.name} ${a.id} ${a.author} ${a.description}`.toLowerCase();
      return words.every((w) => hay.includes(w));
    });
  }, [addons, query]);

  return (
    <div>
      <label className="relative block">
        <span className="sr-only">Search the Library</span>
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={`Search ${addons.length} addon${addons.length === 1 ? "" : "s"}`}
          className="h-11 pl-9 text-base md:text-base"
        />
      </label>
      {shown.length === 0 ? (
        <p className="mt-8 text-muted-foreground">Nothing matches &ldquo;{query}&rdquo;.</p>
      ) : (
        <ul className="mt-6 grid gap-4 sm:grid-cols-2">
          {shown.map((a) => (
            <li key={a.id}>
              <LibraryCard addon={a} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function LibraryCard({ addon: a }: { addon: LibraryAddon }) {
  const latest = a.versions.find((v) => !v.yanked);
  return (
    <Link href={`/library/${a.id}/`} className="block h-full rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
      <Card className="h-full flex-row gap-4 p-4 transition-colors hover:border-input">
        <AddonIcon addon={a} className="h-12 w-12 shrink-0" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <h2 className="font-display text-lg font-semibold">{a.name}</h2>
            <Badge kind={a.badge} />
            {a.invite && <InviteBadge />}
          </div>
          {a.author && <p className="text-sm text-muted-foreground">by {a.author}</p>}
          {a.description && <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-muted-foreground">{a.description}</p>}
          {latest && (
            <p className="mt-2 font-mono text-xs text-muted-foreground">
              {latest.version}
              {latest.minecraft ? ` · Minecraft ${latest.minecraft}` : ""}
            </p>
          )}
        </div>
      </Card>
    </Link>
  );
}

/** Verified or Reviewed, as the game's Addons window shows them. */
export function Badge({ kind }: { kind: "verified" | "reviewed" }) {
  return kind === "verified" ? (
    <UiBadge variant="outline" title="Built from its public source and checked by Myriad" className="border-primary/40 text-primary">
      Verified
    </UiBadge>
  ) : (
    <UiBadge variant="outline" title="Closed source, reviewed by Myriad">
      Reviewed
    </UiBadge>
  );
}

export function InviteBadge() {
  return (
    <UiBadge variant="outline" title="Its developer invites who can install it" className="text-muted-foreground">
      <Lock />
      Invite only
    </UiBadge>
  );
}

export function AddonIcon({ addon: a, className }: { addon: LibraryAddon; className: string }) {
  if (a.icon) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={`${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/library-icons/${a.id}.png`} alt="" width={64} height={64} className={`${className} rounded-md`} />;
  }
  return (
    <div aria-hidden className={`${className} flex items-center justify-center rounded-md border border-line-strong font-display text-lg text-dim`}>
      {a.name.slice(0, 1).toUpperCase()}
    </div>
  );
}
