"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { Spinner } from "@/components/GenerateProgress";
import { signOut, useAccount } from "@/lib/account";
import { api } from "@/lib/api";
import { setCurrentName, studentKey } from "@/lib/student";

function JoinForm() {
  const account = useAccount();
  const router = useRouter();
  const params = useSearchParams();
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const c = params.get("code");
    if (c) setCode(c.toUpperCase().slice(0, 6));
    setName(localStorage.getItem("mindstage-name") || "");
  }, [params]);

  async function join(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    const c = code.trim().toUpperCase();
    try {
      await api(`/api/classrooms/${c}`);
      if (!account) {
        const n = name.trim() || "Student";
        setCurrentName(n);
        studentKey(n); // make their private key now, so the class page and My progress agree on it
      }
      router.push(`/class/${c}`);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={join} className={`scene-in mx-auto mt-10 max-w-md space-y-4 rounded-2xl border border-line bg-panel p-8 ${error ? "shake" : ""}`}>
      <h1 className="font-display text-3xl">Join a class</h1>
      <p className="text-sm text-mist">Enter the 6-character code on your teacher&apos;s screen.</p>
      <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))}
        placeholder="CODE" maxLength={6} required autoFocus aria-label="Class code" autoComplete="off"
        className="w-full rounded-lg border border-line bg-ink px-4 py-3 text-center font-mono text-3xl uppercase tracking-[0.4em] outline-none transition-colors focus:border-spot" />
      {account ? (
        <p className="flex min-h-12 flex-wrap items-center justify-between gap-x-3 text-mist">
          <span>Joining as <b className="text-paper">{account.name}</b></span>
          <button type="button" onClick={() => signOut().catch((e: Error) => setError(e.message))} className="py-3 text-sm underline underline-offset-4 hover:text-paper">Not you? Sign out</button>
        </p>
      ) : <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" maxLength={40} required aria-label="Your name"
        className="w-full rounded-lg border border-line bg-ink px-4 py-3 outline-none transition-colors focus:border-spot" />}
      <button disabled={busy || code.length < 6}
        className="press flex w-full items-center justify-center gap-2 rounded-full bg-spot py-3 font-semibold text-ink hover:bg-paper disabled:opacity-50">
        {busy ? <><Spinner className="border-ink border-t-transparent" /> Joining…</> : "Join"}
      </button>
      {error && <p className="text-sm text-red-400" role="alert">{error}</p>}
      <p className="text-xs text-mist">{account ? "Your answers are saved to your account." : <>No account needed. Use the same name on this device and your progress follows you, or <Link href="/signin" className="text-spot underline underline-offset-4">sign in</Link> to have it everywhere.</>}{" "}
        Your teacher sees your name and answers.</p>
    </form>
  );
}

export default function Join() {
  return <Suspense><JoinForm /></Suspense>;
}
