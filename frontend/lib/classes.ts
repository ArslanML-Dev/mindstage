import { tokenKey } from "./api";

/** A class this browser created. The token lives only here, so "My classes" needs no account or password. */
export type SavedClass = { code: string; title: string; createdAt: number };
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

export function rememberClass(code: string, title: string, token: string) {
  localStorage.setItem(tokenKey(code), token);
  const rest = savedClasses().filter((c) => c.code !== code);
  localStorage.setItem(LIST_KEY, JSON.stringify([{ code, title, createdAt: Date.now() }, ...rest].slice(0, 50)));
}

export function forgetClass(code: string) {
  localStorage.removeItem(tokenKey(code));
  localStorage.setItem(LIST_KEY, JSON.stringify(savedClasses().filter((c) => c.code !== code)));
}
