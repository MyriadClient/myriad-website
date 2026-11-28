"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, Copy, Eye, EyeOff, KeyRound, Loader2, Plus, ShieldAlert, Tag, Users } from "lucide-react";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { type Action, act, ApiError, type Grant, type Invite, type Listing, newCode, type Session } from "./api";

const date = (iso: string) => new Date(iso).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
const when = (iso: string) => new Date(iso).toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });

/** A change that needs a yes first, asked in a dialog. */
type Confirm = { title: string; description: string; action: string; danger?: boolean; run: () => Promise<void> };

/** One addon's page: what it's at, its codes, its players, who sees it, and everything done to it. */
export function ListingView({ api, session, listing, onChanged }: { api: string; session: Session; listing: Listing; onChanged: () => void }) {
  const [invites, setInvites] = useState<Invite[] | null>(null);
  const [grants, setGrants] = useState<Grant[] | null>(null);
  const [log, setLog] = useState<Action[] | null>(null);
  const [reauth, setReauth] = useState(false);
  const [code, setCode] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<Confirm | null>(null);

  const call = useCallback(<T,>(body: Record<string, unknown>) => act<T>(api, session.csrf, listing.id, body), [api, session.csrf, listing.id]);

  const refresh = useCallback(() => {
    return Promise.all([call<Invite[]>({ action: "list" }), call<Grant[]>({ action: "grants" }), call<Action[]>({ action: "log" })])
      .then(([i, g, l]) => {
        setInvites(i);
        setGrants(g);
        setLog(l);
      })
      .catch((e: Error) => {
        toast.error(e.message);
      });
  }, [call]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  /** Runs a change, then shows what it did: a toast, and everything read again. */
  const change = async (body: Record<string, unknown>, done: string) => {
    try {
      await call(body);
      toast.success(done);
      await refresh();
      onChanged();
    } catch (e) {
      if (e instanceof ApiError && e.reauth) setReauth(true);
      toast.error((e as Error).message);
    }
  };

  if (!listing.dashboard) {
    return (
      <Alert>
        <ShieldAlert />
        <AlertTitle>The dashboard is off for {listing.name}</AlertTitle>
        <AlertDescription>
          You chose to manage its codes and players with your signing key alone.
          <code className="mt-2 block rounded bg-muted px-2 py-1 font-mono text-xs">./gradlew libraryInvite -Paction=dashboard -Pdashboard=on</code>
          turns it back on.
        </AlertDescription>
      </Alert>
    );
  }

  const activeCodes = invites?.filter((i) => !i.revoked && new Date(i.expires) > new Date() && i.usesLeft > 0).length;
  const players = grants?.filter((g) => !g.revoked).length;

  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat icon={<Users />} label="Players with access" value={players} />
        <Stat icon={<KeyRound />} label="Codes that still work" value={activeCodes} />
        <Stat icon={listing.listed ? <Eye /> : <EyeOff />} label="In the Library" value={listing.listed ? "Listed" : "Unlisted"} />
        <Stat icon={<Tag />} label="Latest release" value={listing.latest ?? "None yet"} />
      </div>

      {listing.paused && (
        <Alert>
          <ShieldAlert />
          <AlertTitle>The listing is paused</AlertTitle>
          <AlertDescription>Players keep what they have for now; nothing new is handed out until it&rsquo;s back.</AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Invite codes</CardTitle>
          <CardDescription>A player enters a code in Myriad&rsquo;s Addons window, under Manually Add. Codes are made here in your browser; Myriad keeps only their hash.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-6">
          {reauth && (
            <Alert>
              <ShieldAlert />
              <AlertTitle>Sign in again to make codes</AlertTitle>
              <AlertDescription>
                Making a code needs a GitHub sign-in in the last hour.
                <Button asChild size="sm" variant="outline" className="mt-2 w-fit">
                  <a href={`${api}/v1/dev/auth/github`}>Sign in with GitHub</a>
                </Button>
              </AlertDescription>
            </Alert>
          )}
          <NewCodeForm
            onMake={async (uses, days, label) => {
              try {
                const c = await newCode();
                await call({ action: "create", codeSha256: c.hash, uses, notAfter: Math.floor(Date.now() / 1000) + days * 86400, label });
                setCode(c.shown);
                await refresh();
                onChanged();
              } catch (e) {
                if (e instanceof ApiError && e.reauth) setReauth(true);
                toast.error((e as Error).message);
              }
            }}
          />
          <DataTable
            loading={invites === null}
            empty="No codes yet."
            head={["#", "Label", "Uses left", "Expires", ""]}
            rows={(invites ?? []).map((i) => ({
              key: String(i.id),
              cells: [
                <span key="id" className="text-muted-foreground">{i.id}</span>,
                i.label || <span key="l" className="text-muted-foreground">No label</span>,
                `${i.usesLeft} of ${i.maxUses}`,
                i.revoked ? <Badge key="r" variant="secondary">Revoked</Badge> : new Date(i.expires) <= new Date() ? <Badge key="e" variant="secondary">Expired</Badge> : date(i.expires),
                i.revoked ? null : (
                  <div key="a" className="flex justify-end gap-2">
                    <Button size="sm" variant="ghost" onClick={() => setConfirm({
                      title: `Revoke code #${i.id}?`,
                      description: "It stops working at once. Players it already let in keep their access.",
                      action: "Revoke code",
                      run: () => change({ action: "revoke", invite: i.id }, `Code #${i.id} revoked`),
                    })}>Revoke</Button>
                    <Button size="sm" variant="ghost" className="text-destructive hover:text-destructive" onClick={() => setConfirm({
                      title: `Revoke code #${i.id} and remove its players?`,
                      description: "The code stops working, and every player it let in loses access: their game stops loading the addon at its next start online.",
                      action: "Revoke and remove",
                      danger: true,
                      run: () => change({ action: "revoke-all", invite: i.id }, `Code #${i.id} and its players revoked`),
                    })}>Revoke and remove players</Button>
                  </div>
                ),
              ],
            }))}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Players</CardTitle>
          <CardDescription>Everyone a code let in. Removing a player stops the addon at their next start online, and within a week offline.</CardDescription>
        </CardHeader>
        <CardContent>
          <DataTable
            loading={grants === null}
            empty="Nobody has redeemed a code yet."
            head={["Player", "Code", "Since", ""]}
            rows={(grants ?? []).map((g) => ({
              key: g.uuid,
              cells: [
                <span key="n" title={g.uuid} className="font-medium">{g.name}</span>,
                g.invite === null ? <span key="c" className="text-muted-foreground">None</span> : `#${g.invite}`,
                g.revoked ? <Badge key="r" variant="secondary">Removed</Badge> : date(g.created),
                <div key="a" className="flex justify-end">
                  {g.revoked ? (
                    <Button size="sm" variant="ghost" onClick={() => change({ action: "restore-grant", uuid: g.uuid }, `${g.name} has access again`)}>Give access back</Button>
                  ) : (
                    <Button size="sm" variant="ghost" className="text-destructive hover:text-destructive" onClick={() => setConfirm({
                      title: `Remove ${g.name}'s access?`,
                      description: "Their game stops loading the addon at its next start online, and within a week if they stay offline. You can give it back later.",
                      action: "Remove access",
                      danger: true,
                      run: () => change({ action: "revoke-grant", uuid: g.uuid }, `${g.name}'s access removed`),
                    })}>Remove access</Button>
                  )}
                </div>,
              ],
            }))}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Visibility</CardTitle>
          <CardDescription>Who sees {listing.name} in the Library. Only players with a code can install it either way.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-5">
          <SwitchRow
            id="listed"
            checked={listing.listed}
            label="Listed in the Library"
            help={listing.listed
              ? "Everyone sees its name, description, icon and modules, in the Addons window and on the website."
              : "Unlisted: it's in no public list, page or index. A player finds it only by entering a code."}
            onChange={(v) => change({ action: "listed", listed: v }, v ? "Listed in the Library" : "Unlisted")}
          />
          {listing.listed && (
            <>
              <SwitchRow id="changelog" checked={listing.show.includes("changelog")} label="Show the changelog to everyone" help="Players with a code always see it."
                onChange={(v) => change({ action: "show", show: showList(listing.show, "changelog", v) }, v ? "Changelog shown to everyone" : "Changelog for players only")} />
              <SwitchRow id="repo" checked={listing.show.includes("repo")} label="Show the repository to everyone" help="Players with a code always see it."
                onChange={(v) => change({ action: "show", show: showList(listing.show, "repo", v) }, v ? "Repository shown to everyone" : "Repository for players only")} />
            </>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Activity</CardTitle>
          <CardDescription>Everything done to {listing.name}, from here or with your signing key.</CardDescription>
        </CardHeader>
        <CardContent>
          <DataTable
            loading={log === null}
            empty="Nothing done yet."
            head={["When", "Who", "What"]}
            rows={(log ?? []).map((a, i) => ({
              key: `${a.at}-${i}`,
              cells: [
                <span key="w" className="whitespace-nowrap text-muted-foreground">{when(a.at)}</span>,
                a.actor.startsWith("github:") ? a.actor.slice(7) : <Badge key="k" variant="outline">Signing key</Badge>,
                <span key="d"><span className="font-medium">{a.action}</span>{a.detail && <span className="text-muted-foreground">: {a.detail}</span>}</span>,
              ],
            }))}
          />
        </CardContent>
      </Card>

      <NewCodeDialog code={code} onClose={() => setCode(null)} />
      <ConfirmDialog confirm={confirm} onClose={() => setConfirm(null)} />
    </div>
  );
}

function Stat({ icon, label, value }: { icon: React.ReactNode; label: string; value: string | number | undefined }) {
  return (
    <Card className="gap-2 py-4">
      <CardHeader className="px-4">
        <CardDescription>{label}</CardDescription>
        <CardAction className="text-muted-foreground [&_svg]:size-4">{icon}</CardAction>
      </CardHeader>
      <CardContent className="px-4">
        {value === undefined ? <Skeleton className="h-7 w-16" /> : <p className="text-2xl font-semibold tabular-nums">{value}</p>}
      </CardContent>
    </Card>
  );
}

function NewCodeForm({ onMake }: { onMake: (uses: number, days: number, label: string) => Promise<void> }) {
  const [uses, setUses] = useState("1");
  const [days, setDays] = useState("7");
  const [label, setLabel] = useState("");
  const [busy, setBusy] = useState(false);
  const usesN = Number(uses), daysN = Number(days);
  const valid = Number.isInteger(usesN) && usesN >= 1 && usesN <= 10000 && Number.isInteger(daysN) && daysN >= 1 && daysN <= 365 && /^[ -<>-~]{0,40}$/.test(label);
  return (
    <form
      className="grid gap-4 sm:grid-cols-[7rem_9rem_1fr_auto] sm:items-end"
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy || !valid) return;
        setBusy(true);
        await onMake(usesN, daysN, label.trim());
        setBusy(false);
      }}
    >
      <div className="grid gap-2">
        <Label htmlFor="uses">Uses</Label>
        <Input id="uses" type="number" min={1} max={10000} value={uses} onChange={(e) => setUses(e.target.value)} />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="days">Good for (days)</Label>
        <Input id="days" type="number" min={1} max={365} value={days} onChange={(e) => setDays(e.target.value)} />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="label">Label</Label>
        <Input id="label" maxLength={40} placeholder="Who it's for (optional)" value={label} onChange={(e) => setLabel(e.target.value)} />
      </div>
      <Button type="submit" disabled={busy || !valid}>
        {busy ? <Loader2 className="animate-spin" /> : <Plus />}
        Make a code
      </Button>
    </form>
  );
}

function NewCodeDialog({ code, onClose }: { code: string | null; onClose: () => void }) {
  const [copied, setCopied] = useState(false);
  return (
    <Dialog open={code !== null} onOpenChange={(open) => { if (!open) { setCopied(false); onClose(); } }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Your new code</DialogTitle>
          <DialogDescription>It&rsquo;s shown only now: Myriad keeps only its hash. Give it to the player; they enter it in Myriad&rsquo;s Addons window, under Manually Add.</DialogDescription>
        </DialogHeader>
        <div className="flex items-center gap-2">
          <Input readOnly value={code ?? ""} className="font-mono" onFocus={(e) => e.currentTarget.select()} />
          <Button
            variant="outline"
            size="icon"
            aria-label="Copy the code"
            onClick={async () => {
              if (!code) return;
              await navigator.clipboard.writeText(code);
              setCopied(true);
              toast.success("Code copied");
            }}
          >
            {copied ? <Check /> : <Copy />}
          </Button>
        </div>
        <DialogFooter>
          <Button onClick={() => { setCopied(false); onClose(); }}>Done</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ConfirmDialog({ confirm, onClose }: { confirm: Confirm | null; onClose: () => void }) {
  const [busy, setBusy] = useState(false);
  return (
    <AlertDialog open={confirm !== null} onOpenChange={(open) => { if (!open && !busy) onClose(); }}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{confirm?.title}</AlertDialogTitle>
          <AlertDialogDescription>{confirm?.description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            disabled={busy}
            className={confirm?.danger ? "bg-destructive text-white hover:bg-destructive/90" : undefined}
            onClick={async (e) => {
              e.preventDefault();
              if (!confirm) return;
              setBusy(true);
              await confirm.run();
              setBusy(false);
              onClose();
            }}
          >
            {busy && <Loader2 className="animate-spin" />}
            {confirm?.action}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function SwitchRow({ id, checked, label, help, onChange }: { id: string; checked: boolean; label: string; help: string; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="grid gap-1">
        <Label htmlFor={id}>{label}</Label>
        <p className="text-sm text-muted-foreground">{help}</p>
      </div>
      <Switch id={id} checked={checked} onCheckedChange={onChange} />
    </div>
  );
}

function DataTable({ head, rows, empty, loading }: { head: string[]; rows: { key: string; cells: React.ReactNode[] }[]; empty: string; loading: boolean }) {
  if (loading) {
    return (
      <div className="flex flex-col gap-2">
        <Skeleton className="h-9 w-full" />
        <Skeleton className="h-9 w-full" />
      </div>
    );
  }
  if (rows.length === 0) return <p className="rounded-md border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">{empty}</p>;
  return (
    <div className="rounded-md border">
      <Table>
        <TableHeader>
          <TableRow>{head.map((h, i) => <TableHead key={i} className={i === head.length - 1 && h === "" ? "text-right" : undefined}>{h}</TableHead>)}</TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((r) => (
            <TableRow key={r.key}>{r.cells.map((c, i) => <TableCell key={i}>{c}</TableCell>)}</TableRow>
          ))}
        </TableBody>
      </Table>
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
