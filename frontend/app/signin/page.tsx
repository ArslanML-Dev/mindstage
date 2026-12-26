"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Field, RecoveryCode, Submit } from "@/components/AccountFields";
import Glide from "@/components/Glide";
import { AuthError, homeFor, NEEDS_CODE, resetPassword, safeNext, signIn, signUp, useAccount, type Account } from "@/lib/account";
import { savedClasses } from "@/lib/classes";
import { studentsHere } from "@/lib/student";

type Mode = "in" | "up" | "reset";
const TITLE: Record<Mode, string> = { in: "Welcome back", up: "Create your account", reset: "Set a new password" };
const ROLES: [Account["role"], string, string][] = [["teacher", "I teach", "Make lessons, run classes"], ["student", "I'm a student", "Join classes, revise"]];

export default function SignInPage() {
  const router = useRouter();
  const account = useAccount();
  const [mode, setMode] = useState<Mode>("in");
  const [next, setNext] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [second, setSecond] = useState<string | null>(null); // the authenticator code, once the server has asked for it
  const [role, setRole] = useState<Account["role"] | null>(null);
  const [website, setWebsite] = useState(""); // honeypot
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [recovery, setRecovery] = useState("");
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    if (q.has("new")) setMode("up");
    setNext(safeNext(q.get("next")));
  }, []);

  function go(a: Account) {
    // Work already on this device comes first: the account page offers to move it in.
    const waiting = savedClasses().length > 0 || studentsHere().length > 0;
    router.replace(waiting ? "/account" : next ?? homeFor(a));
  }

  function change(to: Mode) {
    setMode(to);
    setError("");
    setPassword("");
    setSecond(null);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (mode === "up" && !role) { setError("Choose whether you teach or study."); return; }
    setBusy(true);
    setSubmitted(true);
    setError("");
    try {
      const out = mode === "in" ? await signIn(email, password, second ?? "")
        : mode === "up" ? await signUp({ name: name.trim(), email, password, role: role!, website })
        : await resetPassword(email, code, password, second ?? "");
      if (out.recovery_code) setRecovery(out.recovery_code);
      else go(out.account);
    } catch (err) {
      if (err instanceof AuthError && err.status === NEEDS_CODE) setSecond("");
      else setError((err as Error).message);
      setSubmitted(false);
    } finally {
      setBusy(false);
    }
  }

  if (recovery && account) {
    return (
      <div className="rise mx-auto max-w-md py-6 sm:py-12">
        <h1 className="mb-4 text-4xl sm:text-5xl">Save your recovery code.</h1>
        <RecoveryCode code={recovery} onDone={() => go(account)} />
      </div>
    );
  }
  if (account && !submitted) {
    return (
      <div className="rise mx-auto max-w-md py-6 sm:py-12">
        <h1 className="text-4xl sm:text-5xl">You&apos;re signed in.</h1>
        <p className="mt-3 text-soft">{account.name}, {account.email}</p>
        <div className="mt-7 flex flex-wrap gap-3">
          <Link href={next ?? homeFor(account)} className="press rounded-xl bg-main px-7 py-3.5 font-semibold text-on-main hover:bg-main-deep">Continue</Link>
          <Link href="/account" className="press rounded-xl border border-line px-6 py-3.5 font-semibold hover:border-ink">Your account</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto grid max-w-md gap-10 py-4 sm:py-10 lg:max-w-5xl lg:grid-cols-[1fr_26rem] lg:gap-20 lg:py-16">
      <div className="lg:pt-6">
        <h1>{TITLE[mode]}</h1>
        <p className="lead mt-4 max-w-md">
          {mode === "reset" ? "Use the recovery code you saved when you made your account."
            : "Your classes, lessons and progress, on any phone, tablet or computer."}
        </p>
        {mode !== "reset" && (
          <p className="mt-8 hidden max-w-md border-t border-line pt-6 text-soft lg:block">
            Only here for a class? <Link href="/join" className="link">Join with its code</Link>. No account needed.
          </p>
        )}
      </div>

      <form onSubmit={submit} className="space-y-5">
        {mode !== "reset" && (
          <Glide role="group" aria-label="Sign in or create an account" className="grid grid-cols-2 rounded-[14px] bg-raise p-1">
            {(["in", "up"] as const).map((m) => (
              <button key={m} type="button" aria-pressed={mode === m} onClick={() => change(m)}
                className="min-h-11 rounded-xl font-semibold text-soft hover:text-ink">
                {m === "in" ? "Sign in" : "Create account"}
              </button>
            ))}
          </Glide>
        )}
        {mode === "up" && (
          <>
            <fieldset>
              <legend className="font-semibold">How will you use MindStage?</legend>
              <div className="mt-1.5 grid grid-cols-2 gap-3">
                {ROLES.map(([value, label, about]) => (
                  <label key={value} className={`press cursor-pointer rounded-[14px] border-[1.5px] px-4 py-3 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-main ${role === value ? "border-main" : "border-line hover:border-ink"}`}>
                    <input type="radio" name="role" value={value} checked={role === value} onChange={() => { setRole(value); setError(""); }} className="sr-only" />
                    <span className="block font-semibold">{label}</span>
                    <span className="mt-0.5 block text-[15px] text-soft">{about}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            <Field label="Your name" value={name} onChange={setName} autoComplete="name" maxLength={40} required />
          </>
        )}
        <Field label="Email" type="email" value={email} onChange={setEmail} autoComplete="username" inputMode="email" maxLength={254} required />
        {mode === "reset" && (
          <Field label="Recovery code" value={code} onChange={setCode} autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={40} required placeholder="ABCDE-FGHJK-LMNPQ-RSTUV" />
        )}
        <Field label={mode === "reset" ? "New password" : "Password"} type="password" value={password} onChange={setPassword} required maxLength={128}
          minLength={mode === "in" ? undefined : 8} autoComplete={mode === "in" ? "current-password" : "new-password"}
          hint={mode === "in" ? undefined : "At least 8 characters. A few words together are easy to remember and hard to guess."} />
        {second !== null && (
          <div className="rise">
            <Field label="Code" value={second} onChange={setSecond} autoFocus required maxLength={20} autoComplete="one-time-code" autoCapitalize="characters" spellCheck={false}
              hint="The 6 digits your authenticator app shows for MindStage. No phone? Use one of your backup codes." />
          </div>
        )}
        <input type="text" name="website" value={website} onChange={(e) => setWebsite(e.target.value)} tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px] h-0 w-0 opacity-0" />
        {error && <p className="rounded-[14px] border-[1.5px] border-bad px-4 py-3 text-[15px]" role="alert">{error}</p>}
        <Submit busy={busy}>{mode === "in" ? "Sign in" : mode === "up" ? "Create account" : "Save and sign in"}</Submit>
        <div className="text-center text-[15px] text-soft">
          {mode === "up" ? <p>We use your email only to sign you in. <Link href="/privacy" className="underline underline-offset-4 hover:text-ink">What we keep</Link></p>
            : <button type="button" onClick={() => change(mode === "in" ? "reset" : "in")} className="min-h-11 underline underline-offset-4 hover:text-ink">{mode === "in" ? "Forgot your password?" : "Back to sign in"}</button>}
        </div>
        {mode !== "reset" && <p className="border-t border-line pt-5 text-center text-[15px] text-soft lg:hidden">Only here for a class? <Link href="/join" className="link">Join with its code</Link></p>}
      </form>
    </div>
  );
}
