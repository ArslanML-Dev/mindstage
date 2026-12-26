"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import FieldError from "@/components/FieldError";
import SceneHead from "@/components/SceneHead";
import { Spinner } from "@/components/GenerateProgress";
import { signOut, useAccount } from "@/lib/account";
import { api } from "@/lib/api";
import { modelById } from "@/lib/models";
import { setCurrentName, studentKey } from "@/lib/student";

function JoinForm() {
  const account = useAccount();
  const router = useRouter();
  const params = useSearchParams();
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(""), [wrong, setWrong] = useState<{ code?: string; name?: string }>({});

  useEffect(() => {
    const c = params.get("code");
    if (c) setCode(c.toUpperCase().slice(0, 6));
    setName(localStorage.getItem("mindstage-name") || "");
  }, [params]);

  async function join(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const c = code.trim().toUpperCase();
    const bad = { code: c.length < 6 ? (c ? `A class code has 6 letters and numbers. This one has ${c.length}.` : "Type the code your teacher shows you.") : undefined, name: !account && !name.trim() ? "Type your name, so your teacher knows who answered." : undefined };
    setWrong(bad);
    if (bad.code || bad.name) { (e.currentTarget as HTMLFormElement).querySelector<HTMLInputElement>(bad.code ? "#class-code" : "#your-name")?.focus(); return; }
    setBusy(true);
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
    <SceneHead model={modelById("atom")!} clarity={0.2 + code.length * 0.133}>
    <form onSubmit={join} noValidate className="max-w-md space-y-4">
      <h1>Join your class</h1>
      <p className="lead">Type the code your teacher shows you.</p>
      <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))}
        id="class-code" aria-invalid={!!wrong.code} aria-describedby="code-error" placeholder="Class code" maxLength={6} required autoFocus aria-label="Class code" autoComplete="off" autoCapitalize="characters" spellCheck={false}
        className={`field text-center ${code ? "!text-[2.1rem] font-semibold tracking-[.2em]" : "!text-[1.3rem]"} !min-h-[76px]`} />
      <FieldError id="code-error">{wrong.code}</FieldError>
      {account ? (
        <p className="flex min-h-12 flex-wrap items-center justify-between gap-x-3 text-soft">
          <span>Joining as <b className="text-ink">{account.name}</b></span>
          <button type="button" onClick={() => signOut().catch((e: Error) => setError(e.message))} className="link min-h-11">Not you? Sign out</button>
        </p>
      ) : <div><input id="your-name" aria-invalid={!!wrong.name} aria-describedby="name-error" value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" maxLength={40} required aria-label="Your name" className="field" /><FieldError id="name-error">{wrong.name}</FieldError></div>}
      <button disabled={busy} className="btn w-full">{busy ? <><Spinner /> Joining</> : "Join"}</button>
      <FieldError id="join-error">{error}</FieldError>
      <p className="text-[15px] text-soft">{account ? "Your answers are saved to your account." : <>No account needed. Use the same name on this device and your progress follows you, or <Link href="/signin" className="link">sign in</Link> to have it everywhere.</>}{" "}
        Your teacher sees your name and answers.</p>
    </form>
    </SceneHead>
  );
}

export default function Join() {
  return <Suspense><JoinForm /></Suspense>;
}
