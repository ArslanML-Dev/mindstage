"use client";
import { useState } from "react";

export default function CopyButton({ text, label, className = "" }: { text: string; label: string; className?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button type="button"
      onClick={async () => {
        try { await navigator.clipboard.writeText(text); setDone(true); setTimeout(() => setDone(false), 1600); } catch { /* clipboard blocked */ }
      }}
      className={`press rounded-full border border-line px-3 py-1.5 text-xs font-semibold text-mist hover:border-spot hover:text-paper ${className}`}>
      {done ? "✓ Copied" : label}
    </button>
  );
}
