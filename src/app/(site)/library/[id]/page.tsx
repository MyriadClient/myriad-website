import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AddonIcon, Badge, InviteBadge } from "@/components/LibraryList";
import { Badge as UiBadge } from "@/components/ui/badge";
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from "@/components/ui/breadcrumb";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { badgeText, day, latest, size } from "@/lib/library";
import { isAddonId, library } from "@/lib/library-source";
import { site } from "@/lib/site";

/** Rendered on the server and kept for two minutes; an addon listed after the build gets its page on first visit. */
export const revalidate = 120;

/** The addons listed when the site was built, rendered then; any listed later are rendered when first asked for. */
export async function generateStaticParams() {
  return (await library()).addons.map((a) => ({ id: a.id }));
}

async function find(id: string) {
  return isAddonId(id) ? (await library()).addons.find((a) => a.id === id) : undefined;
}

export async function generateMetadata({ params }: PageProps<"/library/[id]">): Promise<Metadata> {
  const a = await find((await params).id);
  if (!a) return { title: "Myriad Library", robots: { index: false } };
  const title = `${a.name} · Myriad Library`;
  const description = a.description || `${a.name}, an addon for Myriad in the Myriad Library.`;
  // Its own share card (src/app/og/library): its icon, name, badges and its modules drawn as a menu window.
  const image = { url: `/og/library/${a.id}.png`, width: 1200, height: 630, alt: `${a.name} in the Myriad Library` };
  return {
    title,
    description,
    alternates: { canonical: `/library/${a.id}/` },
    openGraph: { type: "website", siteName: site.name, url: `/library/${a.id}/`, title, description, locale: "en_US", images: [image] },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}

export default async function AddonPage({ params }: PageProps<"/library/[id]">) {
  const a = await find((await params).id);
  if (!a) notFound();
  const now = latest(a);
  return (
    <article>
      <Breadcrumb>
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink asChild>
              <Link href="/library/">Myriad Library</Link>
            </BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbPage>{a.name}</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      <div className="mt-6 flex gap-5">
        <AddonIcon addon={a} className="h-16 w-16 shrink-0 text-2xl" />
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h1 className="text-3xl sm:text-4xl">{a.name}</h1>
            <Badge kind={a.badge} />
            {a.invite && <InviteBadge />}
          </div>
          <p className="mt-1 text-dim">
            {a.author ? <>by {a.author} · </> : null}
            <span className="font-mono text-sm">{a.id}</span>
          </p>
        </div>
      </div>

      {a.description && <p className="mt-6 max-w-3xl text-lg leading-relaxed text-dim">{a.description}</p>}

      <dl className="mt-8 grid max-w-3xl gap-x-8 gap-y-4 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-dim">{badgeText[a.badge].label}</dt>
          <dd className="text-ink">{badgeText[a.badge].detail}</dd>
        </div>
        {now && (
          <div>
            <dt className="text-dim">Latest</dt>
            <dd className="text-ink">
              {now.version}
              {now.minecraft ? ` for Minecraft ${now.minecraft}` : ""}
              {now.added ? `, ${day(now.added)}` : ""}
            </dd>
          </div>
        )}
        {a.repo && (
          <div>
            <dt className="text-dim">{a.badge === "verified" ? "Source" : "Releases"}</dt>
            <dd>
              <a className="text-ink underline underline-offset-4 hover:text-mint" href={`https://github.com/${a.repo}`} rel="nofollow noopener">
                github.com/{a.repo}
              </a>
            </dd>
          </div>
        )}
      </dl>

      <Card className="mt-10 max-w-3xl">
        <CardHeader>
          <CardTitle className="text-lg">Install</CardTitle>
          <CardDescription className="text-base leading-relaxed">
            In game, open the <strong className="font-medium text-foreground">Addons</strong> window and search for {a.name}: its
            card has <strong className="font-medium text-foreground">Install</strong>.{" "}
            {a.invite && <>It&rsquo;s invite-only: on its card, sign in with Minecraft and enter the code its developer gave you. </>}
            <Link className="text-foreground underline underline-offset-4 hover:text-primary" href="/docs/use/addons/#the-myriad-library">How it&rsquo;s checked</Link>
          </CardDescription>
        </CardHeader>
      </Card>

      {a.changelog && (
        <section className="mt-10 max-w-3xl">
          <h2 className="font-display text-xl font-semibold">What&rsquo;s new in {a.changelog.version}</h2>
          <div className="mt-3 space-y-1.5 leading-relaxed text-muted-foreground">
            {a.changelog.text.split("\n").map((line, i) =>
              line.trim() === "" ? <div key={i} className="h-2" /> : <p key={i}>{line.replace(/\*\*|`/g, "").replace(/^[-*] /, "• ")}</p>,
            )}
          </div>
        </section>
      )}

      {a.modules && a.modules.length > 0 && (
        <section className="mt-10">
          <h2 className="font-display text-xl font-semibold">
            {a.modules.length} {a.modules.length === 1 ? "module" : "modules"}
          </h2>
          <ul className="mt-4 grid gap-x-8 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
            {a.modules.map((m) => (
              <li key={m.name} className="text-sm">
                <span className="font-semibold text-ink">{m.name}</span>
                {m.tag && <UiBadge variant="secondary" className="ml-2 align-middle">{m.tag}</UiBadge>}
                {m.description && <p className="mt-0.5 text-dim">{m.description}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}

      {a.versions.length > 0 && (
        <section className="mt-10">
          <h2 className="font-display text-xl font-semibold">Releases</h2>
          <div className="mt-4 rounded-md border">
            <Table className="min-w-[36rem]">
              <TableHeader>
                <TableRow>
                  <TableHead>Version</TableHead>
                  <TableHead>Minecraft</TableHead>
                  <TableHead>Added</TableHead>
                  <TableHead>Size</TableHead>
                  <TableHead>SHA-256</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {a.versions.map((v) => (
                  <TableRow key={`${v.version}/${v.sha256}`} className={v.yanked ? "text-muted-foreground" : undefined}>
                    <TableCell className="font-mono">
                      {v.url ? (
                        <a className={`hover:text-primary ${v.yanked ? "line-through" : ""}`} href={v.url} rel="nofollow noopener">{v.version}</a>
                      ) : (
                        <span className={v.yanked ? "line-through" : ""}>{v.version}</span>
                      )}
                      {v.yanked && <UiBadge variant="secondary" className="ml-2 font-sans">Withdrawn</UiBadge>}
                    </TableCell>
                    <TableCell>{v.minecraft ?? ""}</TableCell>
                    <TableCell>{day(v.added)}</TableCell>
                    <TableCell>{size(v.size)}</TableCell>
                    <TableCell className="font-mono text-xs" title={v.sha256}>{v.sha256.slice(0, 16)}…</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <p className="mt-3 text-sm text-muted-foreground">Withdrawn releases are never installed.</p>
        </section>
      )}
    </article>
  );
}
