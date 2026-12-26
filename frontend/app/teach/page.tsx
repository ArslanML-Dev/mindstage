"use client";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useState } from "react";
import HoldButton from "@/components/HoldButton";
import SceneHead from "@/components/SceneHead";
import Spinner from "@/components/Spinner";
import { api, once, tokenKey } from "@/lib/api";
import { forgetClass, rememberClass, useMyClasses, type SavedClass } from "@/lib/classes";
import { modelById } from "@/lib/models";
import { toast } from "@/lib/toast";

const IDEAS = ["Biology 9A", "Physics 11", "Computer Science 2nd year"];

export default function NewClass() {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [website, setWebsite] = useState(""); // honeypot: hidden from people, bots fill it in
  const { account, mine, error: listError, refresh } = useMyClasses();
  const [picked, setPicked] = useState<string[] | null>(null); // classes ticked, or null when not choosing
  const [gone, setGone] = useState<string[]>([]); // off the list at once, back if the server refuses
  const [all, setAll] = useState(false), shown = mine.filter((c) => !gone.includes(c.code)), owned = shown.filter((c) => c.owned);
  const [deleting, setDeleting] = useState(""); // the class waiting for a yes

  async function remove(codes: string[]) {
    setDeleting("");
    setPicked(null);
    setGone(codes);
    const done = await Promise.allSettled(codes.map((code) => api(`/api/account/classes/${code}/delete`, { method: "POST" })));
    const failed = done.filter((d) => d.status === "rejected").length, ok = codes.length - failed;
    if (ok) toast(ok === 1 ? "Class deleted" : `${ok} classes deleted`);
    if (failed) toast(failed === 1 ? "One class couldn't be deleted. Try again" : `${failed} classes couldn't be deleted. Try again`, { bad: true });
    await refresh();
    setGone([]);
  }

  function forget(c: SavedClass) {
    const token = localStorage.getItem(tokenKey(c.code)) ?? "";
    forgetClass(c.code);
    void refresh();
    toast(`${c.title} is off this device`, { undo: () => { rememberClass(c.code, c.title, token); void refresh(); } });
  }

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const room = await api<{ code: string; teacher_token: string }>("/api/classrooms", {
        method: "POST", headers: { "Content-Type": "application/json", ...once() },
        body: JSON.stringify({ title: title.trim() || "My class", website }), retries: 2,
      });
      rememberClass(room.code, title.trim() || "My class", room.teacher_token);
      router.push(`/teach/${room.code}`);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <>
    <SceneHead model={modelById("magnet")!} teach>
      <h1>Start a live class</h1>
      <p className="lead mt-4 max-w-[32em]">Students follow on their own phones or laptops. They answer, ask, and tell you when they&apos;re lost.</p>
      <form onSubmit={create} className="mt-8 max-w-xl">
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Name the class" autoFocus aria-label="Class name" maxLength={120} className="field !text-[1.15rem]" />
        <div className="mt-3 flex flex-wrap gap-2">{IDEAS.map((t) => <button type="button" key={t} onClick={() => setTitle(t)} aria-pressed={title === t} className="chip">{t}</button>)}</div>
        <button disabled={busy} className="btn mt-5">{busy ? <><Spinner /> Making the class</> : "Get a code for students"}</button>
        {error && <p className="mt-3 text-bad" role="alert">{error}</p>}
        <input type="text" name="website" value={website} onChange={(e) => setWebsite(e.target.value)} tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px] h-0 w-0 opacity-0" />
      </form>
      <p className="mt-8 text-soft">Teaching from one screen? <Link href="/board" className="link">Use the classroom board</Link></p>
      {listError && <p className="mt-4 text-warn" role="alert">Your account&apos;s classes didn&apos;t load. {listError} <button type="button" onClick={refresh} className="underline underline-offset-4">Try again</button></p>}
    </SceneHead>

    {shown.length > 0 && (
      <section className="mx-auto max-w-4xl pt-12">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2>My classes</h2>
          <div className="flex gap-2">
            {owned.length > 1 && <button type="button" className="btn-2 btn-small" aria-pressed={!!picked} onClick={() => { setPicked(picked ? null : []); setDeleting(""); }}>{picked ? "Cancel" : "Select"}</button>}
            <Link href="/teach/overview" className="btn-2 btn-small">What to teach again</Link>
          </div>
        </div>
        <p className="mt-2 text-soft">{account ? (mine.some((c) => !c.owned) ? <>Some are only on this device. <Link href="/account" className="link">Move them to your account</Link></> : "Saved to your account.")
          : <>Only on this device. <Link href="/signin?new&next=/teach" className="link">Create an account</Link> to open them anywhere.</>}</p>
        {picked && (
          <div className="rise sticky top-2 z-20 mt-4 flex flex-wrap items-center gap-3 rounded-2xl bg-raise px-4 py-3">
            <p className="mr-auto" role="status">{picked.length ? `${picked.length} selected. Deleting can't be undone.` : "Tick the classes to delete."}</p>
            <button type="button" className="btn-2 btn-small" onClick={() => setPicked(picked.length === owned.length ? [] : owned.map((c) => c.code))}>{picked.length === owned.length ? "Select none" : "Select all"}</button>
            {picked.length > 0 && <HoldButton onHeld={() => remove(picked)}>{`Hold to delete ${picked.length}`}</HoldButton>}
          </div>
        )}
        <ul className="long-list mt-4 divide-y divide-line">
          {(all || picked ? shown : shown.slice(0, 20)).map((c) => (
            <li key={c.code} className="flex flex-wrap items-center justify-between gap-x-3 py-2.5">
              {picked && c.owned && <input type="checkbox" className="h-6 w-6 shrink-0 accent-[var(--main)]" aria-label={`Select ${c.title}`} checked={picked.includes(c.code)} onChange={() => setPicked(picked.includes(c.code) ? picked.filter((x) => x !== c.code) : [...picked, c.code])} />}
              <Link href={`/teach/${c.code}`} className="min-w-0 flex-1 py-1.5 hover:underline">
                <span className="block truncate font-semibold">{c.title}</span>
                <span className="text-[15px] text-soft">
                  {c.code}{c.createdAt ? `, ${new Date(c.createdAt).toLocaleDateString()}` : ""}
                </span>
              </Link>
              <div className="flex shrink-0 gap-4 text-[15px] text-soft">
                <Link href={`/class/${c.code}/handout`} className="py-3 hover:text-ink">Print</Link>
                {c.owned ? (
                  <button type="button" onClick={() => setDeleting(c.code)} className="py-3 hover:text-bad" aria-label={`Delete ${c.title}`}>Delete</button>
                ) : (
                  <button type="button" onClick={() => forget(c)}
                    className="py-3 hover:text-bad" aria-label={`Forget ${c.title}`}>Forget</button>
                )}
              </div>
              {deleting === c.code && (
                <div className="basis-full pt-2">
                  <p>Delete this class, its lessons and its students&apos; answers? This can&apos;t be undone.</p>
                  <div className="mt-2 flex gap-2">
                    <HoldButton onHeld={() => remove([c.code])}>Hold to delete</HoldButton>
                    <button type="button" onClick={() => setDeleting("")} className="btn-2 btn-small">Keep it</button>
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
        {!all && !picked && shown.length > 20 && <button type="button" className="btn-2 mt-5" onClick={() => setAll(true)}>Show all {shown.length}</button>}
      </section>
    )}
    </>
  );
}
