"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import Icon from "./Icon";
import Menu from "./Menu";
import { signOut, useAccount } from "@/lib/account";
import { toast } from "@/lib/toast";

const PLACES = [{ href: "/board", label: "Teach", also: ["/teach", "/plan", "/reading"] }, { href: "/join", label: "Join", also: ["/class"] }];
const isOn = (path: string, href: string) => path === href || path.startsWith(`${href}/`);
const placeOn = (path: string, p: (typeof PLACES)[number]) => [p.href, ...p.also].some((h) => isOn(path, h));
const accountOn = (path: string) => isOn(path, "/account") || isOn(path, "/signin");

/** The two things people come to do. Everything else is a search away. */
export function TopLinks() {
  const path = usePathname();
  const account = useAccount();
  const tone = (on: boolean) => `rounded-xl px-3.5 py-2.5 font-medium transition-colors hover:text-ink ${on ? "text-ink underline decoration-(--oxide) decoration-[3px] underline-offset-8" : "text-ink/80"}`;
  return (
    <>
      {PLACES.map((p) => (
        <Link key={p.href} href={p.href} aria-current={isOn(path, p.href) ? "page" : undefined} className={`max-sm:hidden ${tone(placeOn(path, p))}`}>{p.label}</Link>
      ))}
      {account ? <Menu end label={<span className="max-w-24 truncate sm:max-w-36">{account.name}</span>} className="press flex min-h-11 items-center gap-1.5 rounded-xl border-[1.5px] border-line px-3.5 font-medium hover:border-ink lg:ml-2" items={[
        account.role === "teacher" ? { name: "My classes", icon: "board", href: "/teach" } : { name: "My progress", icon: "bars", href: "/me" },
        { name: "Saved models", icon: "heart", href: "/explore?saved" }, { name: "Account", icon: "person", href: "/account" },
        { name: "Sign out", icon: "join", run: () => { signOut().then(() => toast("Signed out")).catch((e: Error) => toast(e.message, { bad: true })); } }]} />
      : <Link href="/signin" aria-current={accountOn(path) ? "page" : undefined}
        className="press flex min-h-11 max-w-40 items-center whitespace-nowrap rounded-xl border-[1.5px] border-line px-4 font-medium hover:border-ink max-sm:px-2.5 lg:ml-2">
        Sign in
      </Link>}
    </>
  );
}

/** Light or dark. Until someone chooses, the page follows the device. */
export function ThemeButton() {
  const [dark, setDark] = useState(false);
  useEffect(() => {
    const device = matchMedia("(prefers-color-scheme: dark)"), look = () => setDark(getComputedStyle(document.documentElement).colorScheme === "dark");
    look();
    device.addEventListener("change", look);
    return () => device.removeEventListener("change", look);
  }, []);
  function flip() {
    document.documentElement.dataset.theme = dark ? "light" : "dark";
    setDark(!dark);
    try { localStorage.setItem("mindstage-theme", dark ? "light" : "dark"); } catch { /* storage is off: the choice lasts for this page */ }
  }
  return <button type="button" role="switch" aria-checked={dark} onClick={flip} className="switch" aria-label="Dark mode" title="Light or dark"><i><Icon name={dark ? "moon" : "sun"} /></i></button>;
}
