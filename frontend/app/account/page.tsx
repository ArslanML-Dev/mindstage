"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Field, RecoveryCode, Submit } from "@/components/AccountFields";
import QRCode from "@/components/QRCode";
import CopyButton from "@/components/CopyButton";
import { changePassword, confirmTwoStep, deleteAccount, homeFor, myActivity, myDevices, newRecoveryCode, showAccount, signOut, signOutDevice, signOutOthers, startTwoStep, stopTwoStep, useAccount, type Account, type Activity, type Device } from "@/lib/account";
import { api, tokenKey } from "@/lib/api";
import { accountClasses, forgetClass, savedClasses, type SavedClass } from "@/lib/classes";
import { dropKey, studentsHere } from "@/lib/student";
import { toast } from "@/lib/toast";

const quiet = "btn-2 btn-small";
const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export default function AccountPage() {
  const account = useAccount();
  const router = useRouter();
  const [leaving, setLeaving] = useState(false);
  useEffect(() => { if (account === null && !leaving) router.replace("/signin?next=/account"); }, [account, leaving, router]);
  if (!account) return <div className="shimmer mx-auto mt-6 h-64 max-w-2xl" aria-label="Loading your account" />;
  const leave = () => { setLeaving(true); router.replace("/"); };
  return (
    <div className="mx-auto max-w-2xl py-4 sm:py-10">
      <NameLine account={account} />
      <OnThisDevice account={account} />
      <Security twoStep={!!account.two_step} />
      <DeleteAccount onGone={leave} />
      <SignOutRow onOut={leave} />
    </div>
  );
}

function NameLine({ account }: { account: Account }) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(account.name);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      showAccount(await api<Account>("/api/account/name", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name }) }));
      setEditing(false);
    } catch (err) { setError((err as Error).message); } finally { setBusy(false); }
  }
  return (
    <header>
      <h1 className="break-words">{account.name}</h1>
      <p className="mt-3 break-all text-soft">{account.email}</p>
      {editing ? (
        <form onSubmit={save} className="mt-5 max-w-sm space-y-3">
          <Field label="Your name" hint="Teachers see this next to your answers." value={name} onChange={setName} maxLength={40} required autoComplete="name" />
          <Submit busy={busy} disabled={!name.trim()}>Save name</Submit>
          {error && <p className="text-[15px] text-bad" role="alert">{error}</p>}
        </form>
      ) : (
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href={homeFor(account)} className="btn">{account.role === "teacher" ? "My classes" : "My progress"}</Link>
          <button onClick={() => { setName(account.name); setEditing(true); }} className={quiet}>Change name</button>
        </div>
      )}
    </header>
  );
}

/** Classes and progress made here before signing in. Nothing moves until it's asked for: devices are shared. */
function OnThisDevice({ account }: { account: Account }) {
  const [classes, setClasses] = useState<SavedClass[]>([]);
  const [people, setPeople] = useState<{ name: string; key: string }[]>([]);
  const [busy, setBusy] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const look = useCallback(() => { setClasses(savedClasses()); setPeople(studentsHere()); }, []);
  useEffect(look, [look]);

  const claim = (body: object) => api<{ classes: number; answers: number }>("/api/account/claim", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
  async function run(id: string, work: () => Promise<string>) {
    setBusy(id);
    setError("");
    setNote("");
    try { setNote(await work()); } catch (e) { setError((e as Error).message); }
    setBusy("");
    look();
  }
  const moveClasses = () => run("classes", async () => {
    const batch = classes.slice(0, 50);
    await claim({ classes: batch.map((c) => ({ code: c.code, token: localStorage.getItem(tokenKey(c.code)) ?? "" })) });
    const owned = new Set((await accountClasses()).map((c) => c.code));
    const moved = batch.filter((c) => owned.has(c.code));
    moved.forEach((c) => forgetClass(c.code));
    const left = batch.length - moved.length;
    return `${count(moved.length, "class", "classes")} moved to your account.${left ? ` ${count(left, "class", "classes")} couldn't be moved: deleted, or already in another account.` : ""}`;
  });
  const movePerson = (p: { name: string; key: string }) => run(p.key, async () => {
    const out = await claim({ student_key: p.key });
    dropKey(p.name);
    return out.answers ? `${count(out.answers, "answer", "answers")} moved to your account.` : "There were no answers under that name yet, so nothing was moved.";
  });

  if (!classes.length && !people.length && !note) return null;
  return (
    <section className="mt-10 rounded-[20px] bg-raise p-5 sm:p-7">
      <h2 >Made on this device before you signed in</h2>
      {(classes.length > 0 || people.length > 0) && <p className="mt-2 text-soft">Move it to your account to open it anywhere. After that, only you can.</p>}
      <ul className="mt-4 divide-y divide-line">
        {classes.length > 0 && (
          <li className="flex flex-wrap items-center justify-between gap-3 py-4">
            <div className="min-w-0">
              <p className="font-semibold">{count(classes.length, "class", "classes")}</p>
              <p className="text-[15px] text-soft">{classes.slice(0, 3).map((c) => c.title).join(", ")}{classes.length > 3 ? "" : ""}</p>
            </div>
            <button disabled={!!busy} onClick={moveClasses} className={quiet}>{busy === "classes" ? "Moving" : "Move to my account"}</button>
          </li>
        )}
        {people.map((p) => (
          <li key={p.key} className="flex flex-wrap items-center justify-between gap-3 py-4">
            <div className="min-w-0">
              <p className="font-semibold">Progress saved as “<span className="capitalize">{p.name}</span>”</p>
              <p className="text-[15px] text-soft">Only if this is you. It becomes {account.name}&apos;s.</p>
            </div>
            <button disabled={!!busy} onClick={() => movePerson(p)} className={quiet}>{busy === p.key ? "Moving" : "This is me"}</button>
          </li>
        ))}
      </ul>
      {note && <p className="mt-3 text-good" role="status">{note}</p>}
      {error && <p className="mt-3 text-[15px] text-bad" role="alert">{error}</p>}
    </section>
  );
}

function Row({ title, about, action, open, onToggle, children }: { title: string; about: string; action: string; open: boolean; onToggle: () => void; children: React.ReactNode }) {
  return (
    <div className="border-t border-line py-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 flex-1 basis-60">
          <h3 className="!text-[1.05rem]">{title}</h3>
          <p className="mt-0.5 text-[15px] text-soft">{about}</p>
        </div>
        <button onClick={onToggle} aria-expanded={open} className={quiet}>{open ? "Cancel" : action}</button>
      </div>
      {open && <div className="rise mt-5 max-w-md">{children}</div>}
    </div>
  );
}

/** Turning two-step sign-in on (password, scan, one working code, backup codes) or off. */
function TwoStep({ on, onDone }: { on: boolean; onDone: (note: string) => void }) {
  const [password, setPassword] = useState(""), [code, setCode] = useState("");
  const [setup, setSetup] = useState<{ secret: string; uri: string } | null>(null);
  const [backups, setBackups] = useState<string[]>([]);
  const [busy, setBusy] = useState(false), [error, setError] = useState("");
  async function run(e: React.FormEvent, work: () => Promise<void>) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try { await work(); } catch (err) { setError((err as Error).message); }
    setBusy(false);
  }
  const problem = error && <p className="text-[15px] text-bad" role="alert">{error}</p>;
  const passwordField = <Field label="Your password" type="password" value={password} onChange={setPassword} autoComplete="current-password" required maxLength={128} />;
  const codeField = (hint: string) => <Field label="Code" value={code} onChange={setCode} required maxLength={20} autoComplete="one-time-code" autoCapitalize="characters" spellCheck={false} hint={hint} />;

  if (backups.length) return (
    <div className="space-y-5">
      <p><b>It&apos;s on. Save these backup codes now.</b> Each one signs you in once if you lose your phone. We can&apos;t show them again, and without your phone or a code nobody can open this account, including us.</p>
      <ul className="grid grid-cols-2 gap-x-4 gap-y-2 rounded-[20px] bg-raise px-4 py-5 text-center tabular-nums tracking-wider">{backups.map((c) => <li key={c}>{c}</li>)}</ul>
      <div className="flex flex-wrap gap-3">
        <button type="button" className="btn" onClick={() => onDone("Two-step sign-in is on.")}>I&apos;ve saved them</button>
        <CopyButton text={backups.join("\n")} label="Copy codes" />
      </div>
    </div>
  );
  if (on) return (
    <form className="space-y-4" onSubmit={(e) => run(e, async () => { await stopTwoStep(password, code); onDone("Two-step sign-in is off."); })}>
      {passwordField}{codeField("From your app, or a backup code.")}{problem}
      <Submit busy={busy}>Turn it off</Submit>
    </form>
  );
  if (setup) return (
    <form className="space-y-4" onSubmit={(e) => run(e, async () => setBackups(await confirmTwoStep(code)))}>
      <p>Scan this with an authenticator app, such as Google Authenticator. On this phone? <a href={setup.uri} className="link">Open it in the app</a>.</p>
      <QRCode text={setup.uri} size={210} label="QR code for your authenticator app" />
      <p className="text-[15px] text-soft">Or type this key: <span className="break-all tracking-wider text-ink">{setup.secret.match(/.{1,4}/g)!.join(" ")}</span></p>
      {codeField("The 6 digits the app shows now.")}{problem}
      <Submit busy={busy}>Turn it on</Submit>
    </form>
  );
  return (
    <form className="space-y-4" onSubmit={(e) => run(e, async () => { setSetup(await startTwoStep(password)); setPassword(""); })}>
      {passwordField}{problem}
      <Submit busy={busy}>Continue</Submit>
    </form>
  );
}

const EVENTS: Record<string, string> = {
  signed_up: "Account made", signed_in: "Signed in", signed_out: "Signed out", wrong_password: "Wrong password tried", password_changed: "Password changed",
  password_reset: "Password reset with the recovery code", new_recovery_code: "New recovery code", two_step_on: "Two-step sign-in turned on", two_step_off: "Two-step sign-in turned off",
  device_signed_out: "Device signed out", others_signed_out: "Other devices signed out", copied_sign_in: "A copied sign-in was blocked", class_deleted: "Class deleted",
};
const when = (iso: string) => new Date(iso).toLocaleString(undefined, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

/** Every browser signed in to this account, each with its own way out, and the account's latest events. */
function Devices() {
  const [devices, setDevices] = useState<Device[] | null>(null), [events, setEvents] = useState<Activity[]>([]), [error, setError] = useState("");
  const load = useCallback(() => {
    setError("");
    Promise.all([myDevices(), myActivity()]).then(([d, a]) => { setDevices(d); setEvents(a); }).catch((e: Error) => setError(e.message));
  }, []);
  useEffect(load, [load]);
  /** The row goes at once and comes back if the server says no. */
  async function out(gone: Device[], work: () => Promise<unknown>) {
    const before = devices;
    setDevices((l) => l && l.filter((d) => !gone.includes(d)));
    try { await work(); toast(gone.length === 1 ? `${gone[0].device} is signed out.` : "Your other devices are signed out."); } catch (e) { setDevices(before); setError((e as Error).message); }
  }
  if (error && !devices) return <p className="text-bad" role="alert">{error} <button type="button" className="link" onClick={load}>Try again</button></p>;
  if (!devices) return <div className="shimmer h-28" aria-label="Loading your devices" />;
  const others = devices.filter((d) => !d.here);
  return (
    <div>
      <ul className="divide-y divide-line">
        {devices.map((d) => (
          <li key={d.id} className="flex min-h-16 items-center justify-between gap-3 py-3">
            <div className="min-w-0"><p className="font-semibold">{d.device}</p><p className="text-[15px] text-soft">{d.here ? "This device" : `Last used ${when(d.last_seen)}`}</p></div>
            {!d.here && <button type="button" className={quiet} aria-label={`Sign out ${d.device}`} onClick={() => out([d], () => signOutDevice(d.id))}>Sign out</button>}
          </li>
        ))}
      </ul>
      {others.length > 1 && <button type="button" className={`${quiet} mt-3`} onClick={() => out(others, signOutOthers)}>Sign out all {others.length} others</button>}
      {error && <p className="mt-3 text-[15px] text-bad" role="alert">{error}</p>}
      <h4 className="mt-7 font-semibold">Lately</h4>
      <ul className="mt-2 space-y-1.5 text-[15px] text-soft">
        {events.map((e) => <li key={e.at} className="flex justify-between gap-4"><span>{EVENTS[e.event] ?? e.event}{e.detail && e.event !== "others_signed_out" ? `, ${e.detail}` : ""}</span><time dateTime={e.at} className="shrink-0">{when(e.at)}</time></li>)}
      </ul>
      <p className="mt-4 text-[15px]">Something you don&apos;t recognise? Change your password: that signs out every other device.</p>
    </div>
  );
}

function Security({ twoStep }: { twoStep: boolean }) {
  const [open, setOpen] = useState<"" | "password" | "code" | "two" | "devices">("");
  const [password, setPassword] = useState("");
  const [fresh, setFresh] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");

  function toggle(which: "password" | "code" | "two" | "devices") {
    setOpen(open === which ? "" : which);
    setPassword(""); setFresh(""); setCode(""); setError(""); setNote("");
  }
  async function run(work: () => Promise<void>) {
    setBusy(true);
    setError("");
    setNote("");
    try { await work(); } catch (e) { setError((e as Error).message); }
    setBusy(false);
  }
  const problem = error && <p className="text-[15px] text-bad" role="alert">{error}</p>;

  return (
    <section className="mt-12">
      <h2 className="mb-4">Signing in</h2>
      <Row title="Password" about="Changing it signs you out everywhere else." action="Change" open={open === "password"} onToggle={() => toggle("password")}>
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void run(async () => { await changePassword(password, fresh); setOpen(""); setNote("Password changed. Other devices are signed out."); }); }}>
          <Field label="Current password" type="password" value={password} onChange={setPassword} autoComplete="current-password" required maxLength={128} />
          <Field label="New password" type="password" value={fresh} onChange={setFresh} autoComplete="new-password" minLength={8} maxLength={128} required hint="At least 8 characters." />
          {problem}
          <Submit busy={busy}>Change password</Submit>
        </form>
      </Row>
      <Row title="Recovery code" about="The way back in if you forget your password. A new one replaces the old." action="Get a new one" open={open === "code"} onToggle={() => toggle("code")}>
        {code ? <RecoveryCode code={code} onDone={() => toggle("code")} /> : (
          <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void run(async () => setCode((await newRecoveryCode(password)).recovery_code)); }}>
            <Field label="Your password" type="password" value={password} onChange={setPassword} autoComplete="current-password" required maxLength={128} />
            {problem}
            <Submit busy={busy}>Show a new code</Submit>
          </form>
        )}
      </Row>
      <Row title="Two-step sign-in" about={twoStep ? "On. Signing in takes your password and a code from your phone." : "Off. Add a code from your phone, so a stolen password isn't enough."} action={twoStep ? "Turn off" : "Set up"} open={open === "two"} onToggle={() => toggle("two")}>
        <TwoStep on={twoStep} onDone={(done) => { setOpen(""); setNote(done); }} />
      </Row>
      <Row title="Devices" about="Where you're signed in, and what happened lately. Left yourself signed in on a school computer?" action="Show" open={open === "devices"} onToggle={() => toggle("devices")}>
        <Devices />
      </Row>
      {note && <p className="mt-4 text-good" role="status">{note}</p>}
    </section>
  );
}

function DeleteAccount({ onGone }: { onGone: () => void }) {
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function remove(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try { await deleteAccount(password); onGone(); } catch (err) { setError((err as Error).message); setBusy(false); }
  }
  return (
    <section className="mt-12">
      <h2 className="mb-4">Your data</h2>
      <Row title="Delete account" about="Read what we keep on the privacy page." action="Delete" open={open} onToggle={() => { setOpen(!open); setPassword(""); setError(""); }}>
        <form onSubmit={remove} className="space-y-4">
          <p>
            This deletes your account, every class you made with its lessons and its students&apos; answers, and your revision
            history. Answers you gave in other classes stay in their totals without your name. It can&apos;t be undone.
          </p>
          <Field label="Your password" type="password" value={password} onChange={setPassword} autoComplete="current-password" required maxLength={128} />
          {error && <p className="text-[15px] text-bad" role="alert">{error}</p>}
          <button disabled={busy || !password} className="btn-2 !border-bad text-bad">{busy ? "Deleting" : "Delete everything"}</button>
        </form>
      </Row>
    </section>
  );
}

function SignOutRow({ onOut }: { onOut: () => void }) {
  const [error, setError] = useState("");
  return (
    <div className="flex flex-wrap items-center gap-4 border-t border-line pt-6">
      <button className={quiet} onClick={() => signOut().then(onOut).catch((e: Error) => setError(e.message))}>Sign out</button>
      <Link href="/privacy" className="py-3 text-[15px] text-soft underline underline-offset-4 hover:text-ink">What we keep</Link>
      {error && <p className="text-[15px] text-bad" role="alert">You&apos;re still signed in. {error}</p>}
    </div>
  );
}
