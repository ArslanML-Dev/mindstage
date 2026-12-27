"use client";
import Link from "next/link";
import Glide from "./Glide";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

const TABS = [["/board", "On the board"], ["/teach", "Live class"], ["/plan", "Plan"], ["/reading", "Reading"], ["/teach/overview", "Class report"]];

/** The teacher's five pages, side by side. */
export default function TeachNav() {
  const path = usePathname(), nav = useRef<HTMLElement>(null);
  // on a phone the row is wider than the screen, so bring the open page's name into it
  useEffect(() => { const on = nav.current?.querySelector<HTMLElement>("[aria-current]"); if (on && nav.current) nav.current.scrollLeft = on.offsetLeft - (nav.current.clientWidth - on.offsetWidth) / 2; }, [path]);
  return (
    <nav ref={nav} aria-label="Teaching" className="teach-nav print:hidden"><Glide name="teach" className="flex gap-1">
      {TABS.map(([href, name]) => <Link key={href} href={href} aria-current={path === href || (href === "/plan" && path.startsWith("/plan/")) ? "page" : undefined}>{name}</Link>)}
    </Glide></nav>
  );
}
