"use client";
import { useState } from "react";

export default function CopyButton({ text, label, className = "" }: { text: string; label: string; className?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button type="button"
      onClick={async () => {
        try { await navigator.clipboard.writeText(text); setDone(true); setTimeout(() => setDone(false), 1600); } catch { /* clipboard blocked */ }
      }}
      className={`btn-2 btn-small ${className}`}>
      {done ? "Copied" : label}
    </button>
  );
}
