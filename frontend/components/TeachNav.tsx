"use client";
import Link from "next/link";
import Glide from "./Glide";
import { usePathname } from "next/navigation";

const TABS = [["/board", "On the board"], ["/teach", "Live class"], ["/plan", "Plan a chapter"], ["/teach/overview", "Class report"]];

/** The teacher's four pages, side by side. */
export default function TeachNav() {
  const path = usePathname();
  return (
    <nav aria-label="Teaching" className="teach-nav print:hidden"><Glide name="teach" className="flex gap-1">
      {TABS.map(([href, name]) => <Link key={href} href={href} aria-current={path === href ? "page" : undefined}>{name}</Link>)}
    </Glide></nav>
  );
}
