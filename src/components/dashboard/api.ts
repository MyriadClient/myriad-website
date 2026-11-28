/*
 * The dashboard's side of Myriad's API: the developer's GitHub sign-in session (a cookie the API set, sent with
 * `credentials: "include"`), and one action at a time on a listing, with the session's CSRF token.
 */

export type Session = { login: string; csrf: string; recent: boolean; expires: string };
export type Listing = { id: string; name: string; listed: boolean; show: string[]; dashboard: boolean; paused: boolean; latest: string | null; invites: number; grants: number };
export type Invite = { id: number; label: string; maxUses: number; usesLeft: number; expires: string; created: string; revoked: boolean };
export type Grant = { uuid: string; name: string; invite: number | null; created: string; revoked: boolean };
export type Action = { actor: string; action: string; detail: string; at: string };

/** A refusal from the API; `reauth` when it wants a fresh GitHub sign-in first. */
export class ApiError extends Error {
  constructor(message: string, readonly reauth = false) {
    super(message);
  }
}

export async function session(api: string): Promise<Session | null> {
  const res = await fetch(`${api}/v1/dev/session`, { credentials: "include" });
  if (res.status === 401) return null;
  if (!res.ok) throw new ApiError("Myriad's API can't be reached right now.");
  return res.json();
}

export async function listings(api: string): Promise<Listing[]> {
  const res = await fetch(`${api}/v1/dev/listings`, { credentials: "include" });
  return res.ok ? res.json() : [];
}

export async function signOut(api: string, csrf: string): Promise<void> {
  await fetch(`${api}/v1/dev/signout`, { method: "POST", credentials: "include", headers: { "X-Myriad-CSRF": csrf } });
}

/** One action on a listing, as `libraryInvite` would do it with the developer's key. */
export async function act<T = unknown>(api: string, csrf: string, listing: string, body: Record<string, unknown>): Promise<T> {
  const res = await fetch(`${api}/v1/dev/listings/${encodeURIComponent(listing)}/actions`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json", "X-Myriad-CSRF": csrf },
    body: JSON.stringify(body),
  });
  const answer = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(answer?.error ?? `Myriad's API answered ${res.status}.`, answer?.reauth === true);
  return answer as T;
}

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

async function sha256(text: string): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)));
}

/**
 * A new invite code, made here as the developer's tool makes it: 26 random base32 letters and a checksum letter.
 * Only its hash is sent; the code itself is shown once and never leaves the browser otherwise.
 */
export async function newCode(): Promise<{ shown: string; hash: string }> {
  const body = Array.from(crypto.getRandomValues(new Uint8Array(26)), (b) => ALPHABET[b & 31]).join("");
  const canonical = body + ALPHABET[(await sha256(body))[0] >>> 3];
  const hash = Array.from(await sha256(canonical), (x) => x.toString(16).padStart(2, "0")).join("");
  return { shown: "myr-" + canonical.match(/.{1,5}/g)!.join("-"), hash };
}

export const SIGN_IN_ERRORS: Record<string, string> = {
  "2fa": "Your GitHub account needs two-factor authentication turned on. Turn it on in GitHub's settings, then sign in again.",
  expired: "That sign-in took too long or was already used. Try again.",
  github: "GitHub didn't let that sign-in through. Try again.",
  unavailable: "The dashboard isn't available right now.",
  busy: "Too many sign-ins from here just now. Try again in a few minutes.",
};
