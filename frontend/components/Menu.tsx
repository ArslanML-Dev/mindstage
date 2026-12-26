"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import Icon, { type IconName } from "./Icon";

export type MenuItem = { name: string; icon: IconName; run?: () => void; href?: string };

/** A menu that grows out of the button that opened it, and goes back into it. */
export default function Menu({ label, icon, items, className = "btn-2", end = false }: { label: React.ReactNode; icon?: IconName; items: MenuItem[]; className?: string; end?: boolean }) {
  const [open, setOpen] = useState(false), box = useRef<HTMLDivElement>(null), button = useRef<HTMLButtonElement>(null);
  const each = () => [...(box.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])];
  const close = (back = true) => { setOpen(false); if (back) button.current?.focus({ preventScroll: true }); };
  useEffect(() => {
    if (!open) return;
    const out = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("pointerdown", out);
    return () => document.removeEventListener("pointerdown", out);
  }, [open]);
  function keys(e: React.KeyboardEvent) {
    if (e.key === "Escape" && open) { e.stopPropagation(); return close(); }
    const by = { ArrowDown: 1, ArrowUp: -1 }[e.key], all = each();
    if (!by) return;
    e.preventDefault();
    if (!open) { setOpen(true); return void setTimeout(() => each()[0]?.focus()); }
    all[(all.indexOf(document.activeElement as HTMLElement) + by + all.length) % all.length]?.focus();
  }
  return (
    <div ref={box} className="relative inline-block" onKeyDown={keys} onBlur={(e) => { if (open && e.relatedTarget && !box.current?.contains(e.relatedTarget)) setOpen(false); }}>
      <button ref={button} type="button" onClick={() => setOpen(!open)} aria-haspopup="menu" aria-expanded={open} className={className}>{icon && <Icon name={icon} />}{label}<Icon name="down" className={`menu-tick ${open ? "is-open" : ""}`} /></button>
      <div role="menu" className={`menu ${end ? "menu-end" : ""}`} data-open={open || undefined} inert={!open}>
        {items.map((it) => it.href ? <Link key={it.name} role="menuitem" href={it.href} onClick={() => close(false)}><Icon name={it.icon} />{it.name}</Link>
          : <button key={it.name} type="button" role="menuitem" onClick={() => { close(); it.run?.(); }}><Icon name={it.icon} />{it.name}</button>)}
      </div>
    </div>
  );
}
