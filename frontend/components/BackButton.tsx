"use client";
import { usePathname, useRouter } from "next/navigation";
import Icon from "./Icon";

/** Where each page belongs, for someone who came straight to it. */
function above(path: string) {
  const [first, second, third] = path.split("/").filter(Boolean);
  if (!second) return "/";
  if (first === "class") return third ? `/class/${second}` : "/join";
  if (first === "teach" && third) return `/teach/${second}`;
  return `/${first}`;
}

/** Back to the page before this one here, or to the page this one belongs to. Never out of the site. */
export default function BackButton({ className = "" }: { className?: string }) {
  const path = usePathname(), router = useRouter();
  if (path === "/") return null;
  function back() {
    const nav = (window as { navigation?: { canGoBack: boolean } }).navigation;
    if (nav ? nav.canGoBack : history.length > 1 && document.referrer.startsWith(location.origin)) router.back();
    else router.push(above(path));
  }
  return <button type="button" onClick={back} aria-label="Go back" className={`press flex min-h-11 shrink-0 items-center gap-1 rounded-md px-2 font-medium hover:underline hover:underline-offset-4 ${className}`}><Icon name="back" /><span className="max-sm:hidden">Back</span></button>;
}
