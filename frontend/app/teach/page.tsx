"use client";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Spinner } from "@/components/GenerateProgress";
import { api } from "@/lib/api";
import { forgetClass, rememberClass, savedClasses, type SavedClass } from "@/lib/classes";

const IDEAS = ["Biology 9A · Photosynthesis", "Physics 11 · Newton's laws", "DBMS · Normalisation"];

export default function NewClass() {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [website, setWebsite] = useState(""); // honeypot: hidden from people, bots fill it in
  const [mine, setMine] = useState<SavedClass[]>([]);

  useEffect(() => setMine(savedClasses()), []);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const room = await api<{ code: string; teacher_token: string }>("/api/classrooms", {
        method: "POST", headers: { "Content-Type": "application/json" },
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
    <div className="mx-auto mt-10 max-w-md space-y-8">
    <form onSubmit={create} className="scene-in space-y-4 rounded-2xl border border-line bg-panel p-8">
      <h1 className="font-display text-3xl">Start a class</h1>
      <p className="text-sm text-mist">You&apos;ll get a code for students, then add your notes.</p>
      <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Biology 9A · Photosynthesis" autoFocus
        aria-label="Class name" maxLength={120}
        className="w-full rounded-lg border border-line bg-ink px-4 py-3 outline-none transition-colors focus:border-spot" />
      <div className="flex flex-wrap gap-2">
        {IDEAS.map((t) => (
          <button type="button" key={t} onClick={() => setTitle(t)}
            className="press rounded-full border border-line px-3 py-1 text-xs text-mist hover:border-spot hover:text-paper">{t}</button>
        ))}
      </div>
      <button disabled={busy} className="press flex w-full items-center justify-center gap-2 rounded-full bg-spot py-3 font-semibold text-ink hover:bg-paper disabled:opacity-60">
        {busy ? <><Spinner className="border-ink border-t-transparent" /> Creating…</> : "Create class"}
      </button>
      {error && <p className="text-sm text-red-400" role="alert">{error}</p>}
      <input type="text" name="website" value={website} onChange={(e) => setWebsite(e.target.value)}
        tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px] h-0 w-0 opacity-0" />
    </form>

    {mine.length > 0 && (
      <Link href="/teach/overview" className="fade-up card-hover block rounded-2xl border border-spot/50 bg-spot/10 p-6">
        <span className="block font-display text-2xl">What should I teach again?</span>
        <span className="mt-1 block text-sm text-mist">Weak topics and who needs help, across all your classes.</span>
      </Link>
    )}
    {mine.length > 0 && (
      <section className="fade-up rounded-2xl border border-line bg-panel/60 p-6">
        <h2 className="font-display text-xl">My classes</h2>
        <p className="text-xs text-mist">Saved in this browser only. Your teacher key never leaves this device.</p>
        <ul className="mt-4 divide-y divide-line">
          {mine.map((c) => (
            <li key={c.code} className="flex items-center justify-between gap-3 py-2.5">
              <Link href={`/teach/${c.code}`} className="min-w-0 hover:text-spot">
                <span className="block truncate font-semibold">{c.title}</span>
                <span className="text-xs text-mist">
                  {c.code}{c.createdAt ? ` · ${new Date(c.createdAt).toLocaleDateString()}` : ""}
                </span>
              </Link>
              <div className="flex shrink-0 gap-3 text-xs text-mist">
                <Link href={`/class/${c.code}/handout`} className="hover:text-paper">Handout</Link>
                <button type="button" onClick={() => { forgetClass(c.code); setMine(savedClasses()); }}
                  className="hover:text-red-400" aria-label={`Forget ${c.title}`}>Forget</button>
              </div>
            </li>
          ))}
        </ul>
      </section>
    )}
    </div>
  );
}
