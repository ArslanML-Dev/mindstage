"use client";
import { useEffect, useId, useState } from "react";
import CopyButton from "./CopyButton";
import { Spinner } from "./GenerateProgress";
import { showCode } from "@/lib/student";

type FieldProps = Omit<React.InputHTMLAttributes<HTMLInputElement>, "onChange" | "id"> & { label: string; hint?: string; onChange: (v: string) => void };

export function Field({ label, hint, onChange, ...input }: FieldProps) {
  const id = useId();
  const [shown, setShown] = useState(false);
  const secret = input.type === "password";
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium">{label}</label>
      <div className="relative mt-1.5">
        <input {...input} id={id} type={secret && shown ? "text" : input.type} onChange={(e) => onChange(e.target.value)}
          aria-describedby={hint ? `${id}-hint` : undefined}
          className={`h-13 w-full rounded-xl border border-line bg-panel px-4 text-base outline-none transition-colors placeholder:text-mist/50 focus:border-spot ${secret ? "pr-18" : ""}`} />
        {secret && (
          <button type="button" onClick={() => setShown(!shown)} aria-label={shown ? "Hide password" : "Show password"}
            className="absolute inset-y-0 right-0 px-4 text-sm text-mist hover:text-paper">{shown ? "Hide" : "Show"}</button>
        )}
      </div>
      {hint && <p id={`${id}-hint`} className="mt-1.5 text-sm text-mist">{hint}</p>}
    </div>
  );
}

/** A button that says so when the free server is still waking up. */
export function Submit({ busy, children, disabled }: { busy: boolean; children: React.ReactNode; disabled?: boolean }) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    setSlow(false);
    if (!busy) return;
    const t = setTimeout(() => setSlow(true), 4000);
    return () => clearTimeout(t);
  }, [busy]);
  return (
    <div>
      <button disabled={busy || disabled} className="press flex h-13 w-full items-center justify-center gap-2 rounded-full bg-spot px-6 font-semibold text-ink hover:bg-paper disabled:opacity-50">
        {busy ? <><Spinner className="border-ink border-t-transparent" /> One moment</> : children}
      </button>
      {slow && <p className="mt-2 text-center text-sm text-mist" role="status">The server is waking up. The first visit can take a minute.</p>}
    </div>
  );
}

/** Shown once: the only way back in after a forgotten password. */
export function RecoveryCode({ code, onDone, done = "I've saved it" }: { code: string; onDone: () => void; done?: string }) {
  return (
    <div className="space-y-5">
      <p className="text-mist">
        If you forget your password, this code lets you set a new one. We can&apos;t show it again, so write it down or
        take a screenshot.
      </p>
      <p className="grid grid-cols-2 gap-x-4 gap-y-2 rounded-xl border border-line bg-panel px-5 py-5 text-center font-mono text-2xl tracking-widest" aria-label={`Recovery code ${showCode(code)}`}>
        {showCode(code).split("-").map((part, i) => <span key={i}>{part}</span>)}
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={onDone} className="press min-h-12 rounded-full bg-spot px-7 font-semibold text-ink hover:bg-paper">{done}</button>
        <CopyButton text={showCode(code)} label="Copy code" />
      </div>
    </div>
  );
}
