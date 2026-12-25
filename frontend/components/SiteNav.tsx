"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import Icon from "./Icon";
import { useAccount } from "@/lib/account";

const PLACES = [
  { href: "/board", label: "Present", icon: "M3 5h18v11H3zM12 16v4M8 20h8" },
  { href: "/teach", label: "Classes", icon: "M4 5h6v6H4zM14 5h6v6h-6zM4 15h6v4H4zM14 15h6v4h-6z" },
  { href: "/join", label: "Join", icon: "M14 4h5v16h-5M4 12h10M10 8l4 4-4 4" },
  { href: "/me", label: "Progress", icon: "M4 19h16M6 16v-4M11 16V8M16 16V5" },
];
const PERSON = "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20a7.5 7.5 0 0 1 15 0";

const isOn = (path: string, href: string) => path === href || path.startsWith(`${href}/`);
const accountOn = (path: string) => isOn(path, "/account") || isOn(path, "/signin");

/** Desktop links. Phones and tablets have the bar at the bottom instead. */
export function TopLinks() {
  const path = usePathname();
  const account = useAccount();
  const tone = (on: boolean) => `rounded-xl px-3.5 py-2.5 font-medium transition-colors hover:text-ink ${on ? "bg-raise text-ink" : "text-soft"}`;
  return (
    <>
      {PLACES.map((p) => (
        <Link key={p.href} href={p.href} aria-current={isOn(path, p.href) ? "page" : undefined} className={`hidden lg:inline ${tone(isOn(path, p.href))}`}>{p.label}</Link>
      ))}
      <Link href={account ? "/account" : "/signin"} aria-current={accountOn(path) ? "page" : undefined}
        className="press flex min-h-11 max-w-40 items-center rounded-xl border-[1.5px] border-line px-4 font-medium hover:border-ink lg:ml-2">
        <span className="truncate">{account ? account.name : "Sign in"}</span>
      </Link>
    </>
  );
}

/** Light or dark. Until someone chooses, the page follows the device. */
export function ThemeButton() {
  function flip() {
    const root = document.documentElement, dark = getComputedStyle(root).colorScheme === "dark";
    root.dataset.theme = dark ? "light" : "dark";
    try { localStorage.setItem("mindstage-theme", root.dataset.theme); } catch { /* storage is off: the choice lasts for this page */ }
  }
  return <button type="button" onClick={flip} className="icon-btn text-soft hover:text-ink" aria-label="Switch between light and dark" title="Light or dark"><Icon name="sun" /></button>;
}

/** The same places within thumb's reach. Hidden while a lesson is on screen, where it would only be in the way. */
export function BottomNav() {
  const path = usePathname();
  const account = useAccount();
  if (/^\/(board|teach|class)\/(?!overview)/.test(path)) return null;
  const items = [...PLACES.map((p) => ({ ...p, on: isOn(path, p.href) })),
    { href: account ? "/account" : "/signin", label: account ? "Account" : "Sign in", icon: PERSON, on: accountOn(path) }];
  return (
    <>
      <div className="h-[calc(4rem+env(safe-area-inset-bottom))] lg:hidden" aria-hidden />
      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-page pb-[env(safe-area-inset-bottom)] lg:hidden print:hidden">
        <ul className="mx-auto grid max-w-xl grid-cols-5">
          {items.map((p) => (
            <li key={p.label}>
              <Link href={p.href} aria-current={p.on ? "page" : undefined}
                className={`flex h-16 flex-col items-center justify-center gap-1 text-[13px] ${p.on ? "font-semibold text-main" : "text-soft"}`}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-6 w-6" aria-hidden><path d={p.icon} /></svg>
                {p.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </>
  );
}
