import type { Progress } from "./api";

/**
 * Who a student is until they sign in: a random key made in this browser. The server stores only its hash, so
 * it can join up one student's lessons without knowing who they are. One key per name, because brothers and
 * sisters (and school labs) share devices.
 */
const NAME_KEY = "mindstage-name";
const KEYS = "mindstage-student-keys";
const COPY = "mindstage-progress-";
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // 32 letters, so 20 of them are 100 random bits

const norm = (name: string) => name.trim().replace(/\s+/g, " ").toLowerCase();

function keys(): Record<string, string> {
  try { return JSON.parse(localStorage.getItem(KEYS) || "{}"); } catch { return {}; }
}

export function currentName(): string {
  try { return sessionStorage.getItem(NAME_KEY) || localStorage.getItem(NAME_KEY) || ""; } catch { return ""; }
}

export function setCurrentName(name: string) {
  try {
    sessionStorage.setItem(NAME_KEY, name);
    localStorage.setItem(NAME_KEY, name);
  } catch { /* storage blocked: the name lasts until the page closes */ }
}

/** This student's key, made the first time they join. Empty if the browser blocks storage. */
export function studentKey(name: string): string {
  if (!norm(name)) return "";
  const all = keys();
  if (all[norm(name)]) return all[norm(name)];
  const key = Array.from(crypto.getRandomValues(new Uint8Array(20)), (b) => ALPHABET[b % 32]).join("");
  try { localStorage.setItem(KEYS, JSON.stringify({ ...all, [norm(name)]: key })); } catch { return ""; }
  return key;
}

/** The key only if this student already has one (so opening a page never creates an identity). */
export const existingKey = (name: string): string => keys()[norm(name)] ?? "";

export const cleanCode = (typed: string) => typed.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 20);
export const showCode = (key: string) => key.match(/.{1,5}/g)?.join("-") ?? "";

/** Carry on as a student from another device. */
export function adoptKey(name: string, key: string) {
  localStorage.setItem(KEYS, JSON.stringify({ ...keys(), [norm(name)]: key }));
  setCurrentName(name);
}

export function dropKey(name: string) {
  const all = keys();
  localStorage.removeItem(COPY + all[norm(name)]);
  delete all[norm(name)];
  localStorage.setItem(KEYS, JSON.stringify(all));
}

/** Everyone who has progress in this browser without an account. */
export const studentsHere = (): { name: string; key: string }[] => Object.entries(keys()).map(([name, key]) => ({ name, key }));

/** The last progress this browser saw, to show while the server answers. */
export function keptProgress(key: string): Progress | null {
  try { return JSON.parse(localStorage.getItem(COPY + key) || "null"); } catch { return null; }
}

export function keepProgress(key: string, progress: Progress) {
  try { localStorage.setItem(COPY + key, JSON.stringify(progress)); } catch { /* storage full: just no copy */ }
}
