"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { CircleAlert, ShieldCheck } from "lucide-react";
import { GitHubIcon } from "@/components/site/Header";
import { toast } from "sonner";
import { MyriadMark } from "@/components/MyriadMark";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Breadcrumb, BreadcrumbItem, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { Skeleton } from "@/components/ui/skeleton";
import { AppSidebar } from "./AppSidebar";
import { ListingView } from "./ListingView";
import { type Listing, listings as fetchListings, type Session, session as fetchSession, SIGN_IN_ERRORS, signOut } from "./api";

/*
 * The developer dashboard: an invite-only addon's codes, players, visibility and activity, the same things
 * `./gradlew libraryInvite` does with the signing key, behind a GitHub sign-in (two-factor required).
 */
export function Dashboard({ api }: { api: string }) {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [listings, setListings] = useState<Listing[] | null>(null);
  const [chosen, setChosen] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  // Why a sign-in came back refused (?error=…), read from the address.
  const signInError = useSyncExternalStore(noSubscribe, () => new URLSearchParams(window.location.search).get("error"), () => null);
  const error = failure ?? (signInError ? SIGN_IN_ERRORS[signInError] ?? "That sign-in didn't work. Try again." : null);

  const load = useCallback(() => {
    return fetchSession(api)
      .then(async (s) => {
        setSession(s);
        if (!s) return;
        const ls = await fetchListings(api);
        setListings(ls);
        setChosen((c) => (c && ls.some((l) => l.id === c) ? c : ls[0]?.id ?? null));
      })
      .catch((e: Error) => {
        setFailure(e.message);
        setSession(null);
      });
  }, [api]);

  useEffect(() => {
    load();
  }, [load]);

  if (session === undefined) return <Loading />;
  if (session === null) return <SignIn api={api} error={error} />;

  const listing = listings?.find((l) => l.id === chosen) ?? null;
  return (
    <SidebarProvider>
      <AppSidebar
        session={session}
        listings={listings ?? []}
        loading={listings === null}
        chosen={chosen}
        onChoose={setChosen}
        onSignOut={async () => {
          await signOut(api, session.csrf);
          setSession(null);
          setListings(null);
          toast.success("Signed out");
        }}
      />
      <SidebarInset>
        <header className="flex h-14 shrink-0 items-center gap-2 border-b px-4">
          <SidebarTrigger className="-ml-1" />
          <Separator orientation="vertical" className="mr-2 data-[orientation=vertical]:h-4" />
          <Breadcrumb>
            <BreadcrumbList>
              <BreadcrumbItem className="hidden sm:block">Dashboard</BreadcrumbItem>
              {listing && <BreadcrumbSeparator className="hidden sm:block" />}
              {listing && (
                <BreadcrumbItem>
                  <BreadcrumbPage>{listing.name}</BreadcrumbPage>
                </BreadcrumbItem>
              )}
            </BreadcrumbList>
          </Breadcrumb>
        </header>
        <main className="flex flex-1 flex-col gap-6 p-4 md:p-6">
          {listings === null ? (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-24" />)}
            </div>
          ) : !listing ? (
            <Empty />
          ) : (
            <>
              <div>
                <h1 className="text-2xl font-semibold tracking-tight">{listing.name}</h1>
                <p className="text-sm text-muted-foreground">{listing.id}</p>
              </div>
              <ListingView key={listing.id} api={api} session={session} listing={listing} onChanged={load} />
            </>
          )}
        </main>
      </SidebarInset>
    </SidebarProvider>
  );
}

const noSubscribe = () => () => {};

function Loading() {
  return (
    <div className="flex min-h-svh items-center justify-center">
      <Skeleton className="h-64 w-full max-w-md" />
    </div>
  );
}

function SignIn({ api, error }: { api: string; error: string | null }) {
  return (
    <div className="flex min-h-svh flex-col items-center justify-center gap-6 p-6">
      <Link href="/" className="flex items-center gap-2 font-semibold">
        <MyriadMark size={22} />
        Myriad
      </Link>
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle className="text-xl">Developer dashboard</CardTitle>
          <CardDescription>
            Manage your invite-only addons: make and revoke codes, see who has access, choose whether your addon is listed. It does what{" "}
            <code className="font-mono text-xs">./gradlew libraryInvite</code> does with your signing key.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {error && (
            <Alert variant="destructive">
              <CircleAlert />
              <AlertTitle>Couldn&rsquo;t sign in</AlertTitle>
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          <Button asChild size="lg" className="w-full">
            <a href={`${api}/v1/dev/auth/github`}>
              <GitHubIcon />
              Sign in with GitHub
            </a>
          </Button>
        </CardContent>
        <CardFooter className="flex-col items-start gap-2 text-sm text-muted-foreground">
          <p className="flex gap-2"><ShieldCheck className="mt-0.5 size-4 shrink-0" />Use the GitHub account that owns your addon&rsquo;s repository, or an admin of its organisation, with two-factor authentication on.</p>
          <p className="pl-6">Myriad asks GitHub only who you are and which organisations you admin: no access to your repositories.</p>
        </CardFooter>
      </Card>
    </div>
  );
}

function Empty() {
  return (
    <Card className="max-w-2xl">
      <CardHeader>
        <CardTitle>No invite-only addons yet</CardTitle>
        <CardDescription>
          The dashboard shows the invite-only listings whose repository this GitHub account owns, or whose organisation it&rsquo;s an admin of. Public listings
          have nothing to manage here.
        </CardDescription>
      </CardHeader>
      <CardFooter>
        <Button asChild variant="outline">
          <Link href="/docs/develop/library/#invite-only-addons">How invite-only addons work</Link>
        </Button>
      </CardFooter>
    </Card>
  );
}
