"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

/** Two kinds of plan: a chapter for one class, or one period for several classes in the same room. */
export default function PlanTabs() {
  const path = usePathname();
  return <div className="mb-5 flex flex-wrap gap-2">{[["/plan", "One class"], ["/plan/room", "Several classes in one room"]].map(([href, name]) => <Link key={href} href={href} className={`chip inline-flex items-center ${path === href ? "!bg-ink !text-page" : ""}`} aria-current={path === href ? "page" : undefined}>{name}</Link>)}</div>;
}
