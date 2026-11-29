import Link from "next/link";
import { Button } from "@/components/ui/button";
import type { Metadata } from "next";
import { LibraryList } from "@/components/LibraryList";
import { library } from "@/lib/library-source";

export const metadata: Metadata = {
  title: "Myriad Library",
  description: "Addons for Myriad, built from their source and checked. Install them in game from the Addons window.",
  alternates: { canonical: "/library/" },
};

/** Rendered on the server and kept for two minutes: a newly listed addon shows without a deploy. */
export const revalidate = 120;

export default async function LibraryPage() {
  const { open, addons } = await library();
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-4xl sm:text-5xl">Myriad Library</h1>
          <p className="mt-3 text-lg text-dim">Addons built from their source and checked. Install them in game from the Addons window.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline" size="sm">
            <Link href="/dashboard/">Developer dashboard</Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link href="/docs/develop/library/">List your addon</Link>
          </Button>
        </div>
      </div>
      <div className="mt-10">
        {!open ? (
          <p className="rounded-lg border border-line bg-raised p-6 text-dim">
            The Library isn&rsquo;t open yet. Developers can read{" "}
            <Link className="text-ink underline underline-offset-4 hover:text-mint" href="/docs/develop/library">
              how listing works
            </Link>{" "}
            in the meantime.
          </p>
        ) : addons.length === 0 ? (
          <p className="rounded-xl border bg-card p-6 text-muted-foreground">No addons are listed yet.</p>
        ) : (
          <LibraryList addons={addons} />
        )}
      </div>
    </>
  );
}
