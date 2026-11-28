"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

/*
 * The developer dashboard: an invite-only addon's codes, players, visibility and activity, the same things
 * `./gradlew libraryInvite` does with the signing key. Signed in with GitHub (two-factor required) as the owner of the
 * addon's repository or an admin of its organisation. Codes are made here, in the browser: only their hash is sent.
 */

type Session = { login: string; csrf: string; recent: boolean; expires: string };
type Listing = { id: string; name: string; listed: boolean; show: string[]; dashboard: boolean; paused: boolean; latest: string | null; invites: number; grants: number };
type Invite = { id: number; label: string; maxUses: number; usesLeft: number; expires: string; created: string; revoked: boolean };
type Grant = { uuid: string; name: string; invite: number | null; created: string; revoked: boolean };
type Action = { actor: string; action: string; detail: string; at: string };

const ERRORS: Record<string, string> = {
  "2fa": "Your GitHub account needs two-factor authentication turned on to use the dashboard. Turn it on in GitHub's settings, then sign in again.",
  expired: "That sign-in took too long or was already used. Try again.",
  github: "GitHub didn't let that sign-in through. Try again.",
  unavailable: "The dashboard isn't available right now.",
  busy: "Too many sign-ins from here just now. Try again in a few minutes.",
};
const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

async function sha256(text: string): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)));
}
const hex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");

/** A new code, made as the developer's tool makes it: 26 random base32 letters and a checksum letter. */
async function newCode(): Promise<{ canonical: string; shown: string; hash: string }> {
  const random = crypto.getRandomValues(new Uint8Array(26));
  const body = Array.from(random, (b) => ALPHABET[b & 31]).join("");
  const canonical = body + ALPHABET[(await sha256(body))[0] >>> 3];
  const shown = "myr-" + canonical.match(/.{1,5}/g)!.join("-");
  return { canonical, shown, hash: hex(await sha256(canonical)) };
}

const date = (iso: string) => new Date(iso).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
const when = (iso: string) => new Date(iso).toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });

export function Dashboard({ api }: { api: string }) {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [listings, setListings] = useState<Listing[]>([]);
  const [chosen, setChosen] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const e = new URLSearchParams(window.location.search).get("error");
    if (e) setError(ERRORS[e] ?? "That sign-in didn't work. Try again.");
  }, []);

  const load = useCallback(async () => {
    try {
      const s = await fetch(`${api}/v1/dev/session`, { credentials: "include" });
      if (s.status === 401) return setSession(null);
      if (!s.ok) throw new Error();
      setSession(await s.json());
      const l = await fetch(`${api}/v1/dev/listings`, { credentials: "include" });
      const ls: Listing[] = l.ok ? await l.json() : [];
      setListings(ls);
      setChosen((c) => c ?? ls[0]?.id ?? null);
    } catch {
      setError("Myriad's API can't be reached right now.");
      setSession(null);
    }
  }, [api]);

  useEffect(() => {
    void load();
  }, [load]);

  const signOut = async () => {
    if (!session) return;
    await fetch(`${api}/v1/dev/signout`, { method: "POST", credentials: "include", headers: { "X-Myriad-CSRF": session.csrf } });
    setSession(null);
    setListings([]);
  };

  if (session === undefined) return <p className="text-dim">Loading…</p>;

  if (session === null) {
    return (
      <div className="max-w-2xl">
        <h1 className="text-4xl">Developer dashboard</h1>
        <p className="mt-4 text-lg text-dim">
          Manage your invite-only addons: make and revoke codes, see who has access, choose whether your addon is listed.
          It does what <code>./gradlew libraryInvite</code> does with your signing key.
        </p>
        {error && <p className="mt-6 rounded-lg border border-line-strong bg-raised p-4 text-ink">{error}</p>}
        <a href={`${api}/v1/dev/auth/github`} className="mt-8 inline-block rounded-md bg-mint px-5 py-2.5 font-semibold text-bg hover:opacity-90">
          Sign in with GitHub
        </a>
        <ul className="mt-8 space-y-2 text-sm text-dim">
          <li>Use the GitHub account that owns your addon&rsquo;s repository, or an admin of its organisation.</li>
          <li>Two-factor authentication must be on for that account.</li>
          <li>Myriad asks GitHub only who you are and which organisations you admin: no access to your repositories.</li>
        </ul>
      </div>
    );
  }

  const listing = listings.find((l) => l.id === chosen) ?? null;
  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-4xl">Developer dashboard</h1>
          <p className="mt-2 text-dim">Signed in with GitHub as {session.login}.</p>
        </div>
        <button onClick={signOut} className="text-sm text-dim hover:text-ink">Sign out</button>
      </div>
      {error && <p className="mt-6 rounded-lg border border-line-strong bg-raised p-4 text-ink">{error}</p>}
      {listings.length === 0 ? (
        <p className="mt-10 max-w-2xl rounded-lg border border-line bg-raised p-6 text-dim">
          No invite-only addons of yours yet. The dashboard shows the invite-only listings whose repository this GitHub account
          owns, or whose organisation it&rsquo;s an admin of. Public listings have nothing to manage here.
        </p>
      ) : (
        <div className="mt-8 grid gap-8 lg:grid-cols-[14rem_1fr]">
          <nav aria-label="Your addons">
            <ul className="space-y-1">
              {listings.map((l) => (
                <li key={l.id}>
                  <button
                    onClick={() => setChosen(l.id)}
                    className={`w-full rounded-md border px-3 py-2 text-left ${l.id === chosen ? "border-mint bg-raised text-ink" : "border-transparent text-dim hover:text-ink"}`}
                  >
                    <span className="block font-medium">{l.name}</span>
                    <span className="block text-xs">{l.id}</span>
                  </button>
                </li>
              ))}
            </ul>
          </nav>
          {listing && <ListingPanel key={listing.id} api={api} session={session} listing={listing} onChanged={load} />}
        </div>
      )}
    </div>
  );
}

function ListingPanel({ api, session, listing, onChanged }: { api: string; session: Session; listing: Listing; onChanged: () => void }) {
  const [invites, setInvites] = useState<Invite[]>([]);
  const [grants, setGrants] = useState<Grant[]>([]);
  const [log, setLog] = useState<Action[]>([]);
  const [problem, setProblem] = useState<string | null>(null);
  const [reauth, setReauth] = useState(false);
  const [code, setCode] = useState<string | null>(null);

  const act = useCallback(
    async (body: Record<string, unknown>) => {
      const res = await fetch(`${api}/v1/dev/listings/${listing.id}/actions`, {
        method: "POST", credentials: "include",
        headers: { "Content-Type": "application/json", "X-Myriad-CSRF": session.csrf },
        body: JSON.stringify(body),
      });
      const answer = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (answer?.reauth) setReauth(true);
        throw new Error(answer?.error ?? `The API answered ${res.status}`);
      }
      return answer;
    },
    [api, listing.id, session.csrf],
  );

  const refresh = useCallback(async () => {
    try {
      const [i, g, l] = await Promise.all([act({ action: "list" }), act({ action: "grants" }), act({ action: "log" })]);
      setInvites(i);
      setGrants(g);
      setLog(l);
    } catch (e) {
      setProblem((e as Error).message);
    }
  }, [act]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const run = async (body: Record<string, unknown>, confirmText?: string) => {
    if (confirmText && !window.confirm(confirmText)) return;
    setProblem(null);
    try {
      await act(body);
      await refresh();
      onChanged();
    } catch (e) {
      setProblem((e as Error).message);
    }
  };

  if (!listing.dashboard) {
    return (
      <p className="rounded-lg border border-line bg-raised p-6 text-dim">
        You turned the dashboard off for {listing.name}, so its codes and players are managed with your signing key alone.
        <code className="mt-3 block">./gradlew libraryInvite -Paction=dashboard -Pdashboard=on</code> turns it back on.
      </p>
    );
  }

  return (
    <div className="space-y-10">
      <header>
        <h2 className="font-display text-2xl font-semibold">{listing.name}</h2>
        <p className="mt-1 text-sm text-dim">
          {listing.id}
          {listing.latest && <> · {listing.latest}</>} · {listing.listed ? "listed" : "unlisted"} · {listing.grants} player{listing.grants === 1 ? "" : "s"}
          {listing.paused && " · paused"}
        </p>
      </header>
      {problem && <p className="rounded-lg border border-line-strong bg-raised p-4 text-ink">{problem}</p>}
      {reauth && (
        <p className="rounded-lg border border-line-strong bg-raised p-4 text-ink">
          Making codes needs a sign-in in the last hour.{" "}
          <a className="underline underline-offset-4 hover:text-mint" href={`${api}/v1/dev/auth/github`}>Sign in again</a>
        </p>
      )}

      <Section title="Invite codes">
        <NewCode
          onMake={async (uses, days, label) => {
            setProblem(null);
            setCode(null);
            try {
              const c = await newCode();
              await act({ action: "create", codeSha256: c.hash, uses, notAfter: Math.floor(Date.now() / 1000) + days * 86400, label });
              setCode(c.shown);
              await refresh();
              onChanged();
            } catch (e) {
              setProblem((e as Error).message);
            }
          }}
        />
        {code && <ShownCode code={code} onDone={() => setCode(null)} />}
        <Table
          empty="No codes yet."
          head={["#", "Label", "Uses left", "Expires", ""]}
          rows={invites.map((i) => [
            String(i.id), i.label || "—", `${i.usesLeft} of ${i.maxUses}`, i.revoked ? "revoked" : date(i.expires),
            i.revoked ? "" : (
              <span className="flex flex-wrap justify-end gap-3">
                <Small onClick={() => run({ action: "revoke", invite: i.id }, `Revoke code #${i.id}? Players it already let in keep access.`)}>Revoke</Small>
                <Small onClick={() => run({ action: "revoke-all", invite: i.id }, `Revoke code #${i.id} and remove every player it let in?`)} danger>
                  Revoke and remove its players
                </Small>
              </span>
            ),
          ])}
        />
      </Section>

      <Section title="Players">
        <Table
          empty="Nobody has redeemed a code yet."
          head={["Player", "Code", "Since", ""]}
          rows={grants.map((g) => [
            <span key="n" title={g.uuid}>{g.name}</span>, g.invite === null ? "—" : `#${g.invite}`, g.revoked ? "removed" : date(g.created),
            g.revoked ? (
              <Small onClick={() => run({ action: "restore-grant", uuid: g.uuid })}>Give access back</Small>
            ) : (
              <Small onClick={() => run({ action: "revoke-grant", uuid: g.uuid }, `Remove ${g.name}'s access? Their game stops loading it at its next start online.`)} danger>
                Remove access
              </Small>
            ),
          ])}
        />
      </Section>

      <Section title="Visibility">
        <Toggle
          checked={listing.listed}
          onChange={(v) => run({ action: "listed", listed: v })}
          label="Listed in the Library"
          help={
            listing.listed
              ? "Everyone sees its name, description, icon and modules in the Addons window and on the website; only players with a code can install it."
              : "Unlisted: it's in no public list, page or index. A player finds it only by entering a code you give them."
          }
        />
        {listing.listed && (
          <>
            <Toggle checked={listing.show.includes("changelog")} onChange={(v) => run({ action: "show", show: showList(listing.show, "changelog", v) })} label="Show the changelog to everyone" help="Players with a code always see it." />
            <Toggle checked={listing.show.includes("repo")} onChange={(v) => run({ action: "show", show: showList(listing.show, "repo", v) })} label="Show the repository to everyone" help="Players with a code always see it." />
          </>
        )}
      </Section>

      <Section title="Activity">
        <Table
          empty="Nothing done yet."
          head={["When", "Who", "What"]}
          rows={log.map((a) => [when(a.at), a.actor.startsWith("github:") ? a.actor.slice(7) : "signing key", `${a.action}${a.detail ? `: ${a.detail}` : ""}`])}
        />
      </Section>
    </div>
  );
}

/** The `show` list with `what` on or off, in the order requests spell it. */
function showList(current: string[], what: string, on: boolean): string[] {
  const set = new Set(current);
  if (on) set.add(what);
  else set.delete(what);
  return ["changelog", "repo"].filter((x) => set.has(x));
}

function NewCode({ onMake }: { onMake: (uses: number, days: number, label: string) => Promise<void> }) {
  const [uses, setUses] = useState(1);
  const [days, setDays] = useState(7);
  const [label, setLabel] = useState("");
  const [busy, setBusy] = useState(false);
  const labelOk = useMemo(() => /^[ -<>-~]{0,40}$/.test(label), [label]);
  return (
    <form
      className="flex flex-wrap items-end gap-3"
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy || !labelOk) return;
        setBusy(true);
        await onMake(uses, days, label.trim());
        setBusy(false);
      }}
    >
      <Field label="Uses" className="w-24">
        <input type="number" min={1} max={10000} value={uses} onChange={(e) => setUses(Math.max(1, Math.min(10000, Number(e.target.value) || 1)))} className={input} />
      </Field>
      <Field label="Good for (days)" className="w-32">
        <input type="number" min={1} max={365} value={days} onChange={(e) => setDays(Math.max(1, Math.min(365, Number(e.target.value) || 1)))} className={input} />
      </Field>
      <Field label="Label (optional)" className="min-w-40 flex-1">
        <input value={label} maxLength={40} onChange={(e) => setLabel(e.target.value)} placeholder="who it's for" className={input} />
      </Field>
      <button disabled={busy || !labelOk} className="rounded-md bg-mint px-4 py-2 font-semibold text-bg hover:opacity-90 disabled:opacity-50">
        {busy ? "Making…" : "Make a code"}
      </button>
    </form>
  );
}

function ShownCode({ code, onDone }: { code: string; onDone: () => void }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="mt-4 rounded-lg border border-mint bg-raised p-4">
      <p className="text-sm text-dim">Your new code. It&rsquo;s shown only now: Myriad keeps only its hash.</p>
      <p className="mt-2 select-all font-mono text-lg text-ink">{code}</p>
      <p className="mt-2 text-sm text-dim">The player enters it in Myriad&rsquo;s Addons window, under Add from link or code.</p>
      <div className="mt-3 flex gap-4 text-sm">
        <button
          onClick={async () => {
            await navigator.clipboard.writeText(code);
            setCopied(true);
          }}
          className="text-mint hover:underline"
        >
          {copied ? "Copied" : "Copy"}
        </button>
        <button onClick={onDone} className="text-dim hover:text-ink">Done</button>
      </div>
    </div>
  );
}

const input = "w-full rounded-md border border-line-strong bg-raised px-3 py-2 text-ink placeholder:text-dim focus:border-mint focus:outline-none";

function Field({ label, className, children }: { label: string; className?: string; children: React.ReactNode }) {
  return (
    <label className={`block text-sm ${className ?? ""}`}>
      <span className="mb-1 block text-dim">{label}</span>
      {children}
    </label>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h3 className="mb-4 font-display text-lg font-semibold">{title}</h3>
      <div className="space-y-4">{children}</div>
    </section>
  );
}

function Small({ onClick, danger, children }: { onClick: () => void; danger?: boolean; children: React.ReactNode }) {
  return (
    <button onClick={onClick} className={`text-sm hover:underline ${danger ? "text-[var(--red)]" : "text-mint"}`}>
      {children}
    </button>
  );
}

function Toggle({ checked, onChange, label, help }: { checked: boolean; onChange: (v: boolean) => void; label: string; help: string }) {
  return (
    <label className="flex cursor-pointer gap-3">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-1 h-4 w-4 accent-mint" />
      <span>
        <span className="block text-ink">{label}</span>
        <span className="block text-sm text-dim">{help}</span>
      </span>
    </label>
  );
}

function Table({ head, rows, empty }: { head: string[]; rows: React.ReactNode[][]; empty: string }) {
  if (rows.length === 0) return <p className="text-sm text-dim">{empty}</p>;
  return (
    <div className="overflow-x-auto rounded-lg border border-line">
      <table className="w-full text-left text-sm">
        <thead className="bg-raised text-dim">
          <tr>{head.map((h, i) => <th key={i} className="px-3 py-2 font-medium">{h}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-t border-line">
              {r.map((c, j) => <td key={j} className="px-3 py-2 align-top text-ink">{c}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
