"use client";
import { useEffect, useId, useState } from "react";
import CopyButton from "./CopyButton";
import FieldError from "./FieldError";
import { Spinner } from "./GenerateProgress";
import { showCode } from "@/lib/student";

type FieldProps = Omit<React.InputHTMLAttributes<HTMLInputElement>, "onChange" | "id"> & { label: string; hint?: string; onChange: (v: string) => void };

/** Says what is missing in the words of the form, instead of the browser's own bubble. */
function wrong(el: HTMLInputElement, label: string): string {
  const v = el.validity, name = label.toLowerCase();
  if (v.valueMissing) return `Type your ${name.replace(/^your /, "")}.`;
  if (v.typeMismatch) return el.value.includes("@") ? "Something is missing after the @. An email looks like name@school.com." : "An email needs an @, like name@school.com.";
  if (v.tooShort) return `Use at least ${el.minLength} characters. This has ${el.value.length}.`;
  return el.validationMessage;
}

export function Field({ label, hint, onChange, ...input }: FieldProps) {
  const id = useId();
  const [shown, setShown] = useState(false);
  const [problem, setProblem] = useState("");
  const secret = input.type === "password";
  return (
    <div>
      <label htmlFor={id} className="block font-semibold">{label}</label>
      <div className="relative mt-1.5">
        <input {...input} id={id} type={secret && shown ? "text" : input.type} onChange={(e) => { if (problem) setProblem(e.target.validity.valid ? "" : wrong(e.target, label)); onChange(e.target.value); }}
          onInvalid={(e) => { e.preventDefault(); const el = e.currentTarget; setProblem(wrong(el, label)); if (el.form?.querySelector("input:invalid") === el) el.focus(); }}
          aria-invalid={!!problem}
          aria-describedby={`${id}-error${hint ? ` ${id}-hint` : ""}`}
          className={`field ${secret ? "!pr-18" : ""}`} />
        {secret && (
          <button type="button" onClick={() => setShown(!shown)} aria-label={shown ? "Hide password" : "Show password"}
            className="absolute inset-y-0 right-0 px-4 text-soft hover:text-ink">{shown ? "Hide" : "Show"}</button>
        )}
      </div>
      <FieldError id={`${id}-error`}>{problem}</FieldError>
      {hint && <p id={`${id}-hint`} className="mt-1.5 text-[15px] text-soft">{hint}</p>}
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
      <button disabled={busy || disabled} className="btn w-full">
        {busy ? <><Spinner /> One moment</> : children}
      </button>
      {slow && <p className="mt-2 text-center text-sm text-soft" role="status">The server is waking up. The first visit can take a minute.</p>}
    </div>
  );
}

/** Shown once: the only way back in after a forgotten password. */
export function RecoveryCode({ code, onDone, done = "I've saved it" }: { code: string; onDone: () => void; done?: string }) {
  return (
    <div className="space-y-5">
      <p className="text-soft">
        If you forget your password, this code lets you set a new one. We can&apos;t show it again, so write it down or
        take a screenshot.
      </p>
      <p className="grid grid-cols-2 gap-x-4 gap-y-2 rounded-[20px] bg-raise px-5 py-6 text-center tabular-nums text-2xl tracking-widest" aria-label={`Recovery code ${showCode(code)}`}>
        {showCode(code).split("-").map((part, i) => <span key={i}>{part}</span>)}
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={onDone} className="btn">{done}</button>
        <CopyButton text={showCode(code)} label="Copy code" />
      </div>
    </div>
  );
}
