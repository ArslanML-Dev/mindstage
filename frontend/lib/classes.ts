import { useCallback, useEffect, useState } from "react";
import { currentAccount, useAccount } from "./account";
import { api, tokenKey } from "./api";

/** A class made here without an account (its key lives only in this browser), or one the account owns. */
export type SavedClass = { code: string; title: string; createdAt: number; owned?: boolean };
const LIST_KEY = "mindstage-my-classes";

export function savedClasses(): SavedClass[] {
  try {
    const list: SavedClass[] = JSON.parse(localStorage.getItem(LIST_KEY) || "[]");
    // Classes made before this list existed only left a token behind: keep them visible too.
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i) || "";
      const code = key.startsWith(tokenKey("")) ? key.slice(tokenKey("").length) : "";
      if (code && !list.some((c) => c.code === code)) list.push({ code, title: `Class ${code}`, createdAt: 0 });
    }
    return list.filter((c) => localStorage.getItem(tokenKey(c.code))).sort((a, b) => b.createdAt - a.createdAt);
  } catch {
    return [];
  }
}

/** Keeps the key of a class made without an account. A class made while signed in has no key: the account opens it. */
export function rememberClass(code: string, title: string, token: string) {
  if (!token) return;
  localStorage.setItem(tokenKey(code), token);
  const rest = savedClasses().filter((c) => c.code !== code);
  localStorage.setItem(LIST_KEY, JSON.stringify([{ code, title, createdAt: Date.now() }, ...rest].slice(0, 50)));
}

export function forgetClass(code: string) {
  localStorage.removeItem(tokenKey(code));
  localStorage.setItem(LIST_KEY, JSON.stringify(savedClasses().filter((c) => c.code !== code)));
}

/** What opens this class here: its key, "" when the account may own it, or null for someone with neither. */
export const classKey = (code: string): string | null => localStorage.getItem(tokenKey(code)) ?? (currentAccount() ? "" : null);

type MyClass = { code: string; title: string; created_at: string; lessons: number };
const PAGE = 100;
/** Every class of the account, asked for a page at a time. */
export async function accountClasses(): Promise<MyClass[]> {
  const all: MyClass[] = [];
  for (;;) {
    const page = await api<MyClass[]>(`/api/account/classes?limit=${PAGE}${all.length ? `&before=${all[all.length - 1].code}` : ""}`);
    all.push(...page);
    if (page.length < PAGE) return all;
  }
}

/** Classes from the account and from this browser, newest first. */
export function useMyClasses() {
  const account = useAccount();
  const [mine, setMine] = useState<SavedClass[]>([]);
  const [error, setError] = useState("");
  const refresh = useCallback(async () => {
    const here = savedClasses();
    setMine(here);
    setError("");
    if (!account) return;
    try {
      const owned = (await accountClasses()).map((c) => ({ code: c.code, title: c.title, createdAt: Date.parse(c.created_at), owned: true }));
      setMine([...owned, ...here.filter((c) => !owned.some((o) => o.code === c.code))].sort((a, b) => b.createdAt - a.createdAt));
    } catch (e) {
      setError((e as Error).message);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one person, not one object
  }, [account?.email]);
  useEffect(() => { void refresh(); }, [refresh]);
  return { account, mine, error, refresh };
}
