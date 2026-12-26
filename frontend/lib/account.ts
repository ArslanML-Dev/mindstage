"use client";
import { useSyncExternalStore } from "react";

/**
 * The signed-in person. Two tokens (see backend/app/accounts.py): a 30-day cookie that scripts can't read, which
 * only travels to /api/auth/* on this site, and a 15-minute access token kept in memory for everything else.
 * localStorage holds only the name to show, so pages know at once whether to ask for a token.
 */
export type Account = { name: string; email: string; role: "teacher" | "student"; two_step?: boolean };
type SignedIn = { account: Account; access_token: string; expires_in: number; recovery_code: string | null };

const SHOWN = "mindstage-account";
const COPY = "mindstage-progress-account";
let access: { token: string; until: number } | null = null;
let asking: Promise<string | null> | null = null;
const listeners = new Set<() => void>();

const raw = () => { try { return localStorage.getItem(SHOWN); } catch { return null; } };
function show(account: Account | null) {
  try {
    if (account) localStorage.setItem(SHOWN, JSON.stringify(account));
    else { localStorage.removeItem(SHOWN); localStorage.removeItem(COPY); }
  } catch { /* storage blocked: signed in until the page closes */ }
  listeners.forEach((l) => l());
}

if (typeof window !== "undefined") {
  // Signing in or out in one tab changes every tab.
  window.addEventListener("storage", (e) => { if (e.key === SHOWN) { access = null; listeners.forEach((l) => l()); } });
}

function parse(text: string | null | undefined): Account | null {
  try { return JSON.parse(text || "null"); } catch { return null; }
}
export const currentAccount = (): Account | null => parse(raw());

/** The account, null for a guest, or undefined until the browser has been read. */
export function useAccount(): Account | null | undefined {
  const text = useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, raw, () => undefined);
  return text === undefined ? undefined : parse(text);
}

export class AuthError extends Error {
  constructor(message: string, readonly status: number) { super(message); }
}

/** A call to /api/auth/* through this site, so the cookie is first-party. */
async function auth<T>(path: string, body?: object, tries = 1): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(`/api/auth/${path}`, {
      method: "POST", ...(body && { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
    }).catch(() => null);
    if (res && res.status < 500) {
      const out = await res.json().catch(() => ({}));
      if (res.ok) return out as T;
      throw new AuthError(typeof out.detail === "string" ? out.detail : "Check what you typed and try again.", res.status);
    }
    if (attempt >= tries) throw new AuthError("Can't reach the server. It may be waking up; try again in a few seconds.", 0);
    await new Promise((r) => setTimeout(r, 1500 * 2 ** attempt));
  }
}

function keep(out: SignedIn): SignedIn {
  access = { token: out.access_token, until: Date.now() + (out.expires_in - 60) * 1000 };
  show(out.account);
  return out;
}

/** A working access token, or null for a guest. Tabs and calls that ask together share one request. */
export function accessToken(): Promise<string | null> {
  if (!raw()) return Promise.resolve(null);
  if (access && Date.now() < access.until) return Promise.resolve(access.token);
  asking ??= auth<SignedIn>("refresh", undefined, 4).then((out) => keep(out).access_token)
    .catch((e: AuthError) => {
      if (e.status !== 401) throw e;
      access = null;
      show(null); // the session ended: carry on as a guest, and the header says "Sign in"
      return null;
    }).finally(() => { asking = null; });
  return asking;
}
export const dropAccess = () => { access = null; };

export const signUp = (b: { name: string; email: string; password: string; role: Account["role"]; website: string }) =>
  auth<SignedIn>("signup", b).then(keep);
/** The status when the password was right but the account also wants a code from the authenticator app. */
export const NEEDS_CODE = 428;
export const signIn = (email: string, password: string, code = "") => auth<SignedIn>("login", { email, password, code }).then(keep);
export const resetPassword = (email: string, recovery_code: string, new_password: string, code = "") =>
  auth<SignedIn>("reset", { email, recovery_code, new_password, code }).then(keep);
export const changePassword = (password: string, new_password: string) => auth("password", { password, new_password });
export const newRecoveryCode = (password: string) => auth<{ recovery_code: string }>("recovery-code", { password });
export const startTwoStep = (password: string) => auth<{ secret: string; uri: string }>("two-step/start", { password });
export const confirmTwoStep = (code: string) => auth<{ account: Account; backup_codes: string[] }>("two-step/confirm", { code })
  .then((out) => { show(out.account); return out.backup_codes; });
export const stopTwoStep = (password: string, code: string) => auth<Account>("two-step/off", { password, code }).then(show);
export type Device = { id: number; device: string; signed_in: string; last_seen: string; here: boolean };
export type Activity = { at: string; event: string; detail: string };
export const myDevices = () => auth<Device[]>("devices", undefined, 3);
export const myActivity = () => auth<Activity[]>("activity", undefined, 3);
export const signOutDevice = (id: number) => auth(`devices/${id}/sign-out`);
export const signOutOthers = () => auth<{ signed_out: number }>("logout-others");
export const showAccount = show;

export async function signOut() {
  await auth("logout");
  access = null;
  show(null);
}
export async function deleteAccount(password: string) {
  await auth("delete", { password });
  access = null;
  show(null);
}

/** Only paths on this site, so a link can't send someone elsewhere after signing in. */
export const safeNext = (next: string | null) => (next && /^\/(?![/\\])/.test(next) ? next : null);
export const homeFor = (a: Account) => (a.role === "teacher" ? "/teach" : "/me");
