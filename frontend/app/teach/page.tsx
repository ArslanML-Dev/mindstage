"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Spinner } from "@/components/GenerateProgress";
import { api, tokenKey } from "@/lib/api";

const IDEAS = ["Biology 9A · Photosynthesis", "Physics 11 · Newton's laws", "DBMS · Normalisation"];

export default function NewClass() {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const room = await api<{ code: string; teacher_token: string }>("/api/classrooms", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: title.trim() || "My class" }), retries: 2,
      });
      localStorage.setItem(tokenKey(room.code), room.teacher_token);
      router.push(`/teach/${room.code}`);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={create} className="scene-in mx-auto mt-10 max-w-md space-y-4 rounded-2xl border border-line bg-panel p-8">
      <h1 className="font-display text-3xl">Start a class</h1>
      <p className="text-sm text-mist">You&apos;ll get a code for students, then add your notes.</p>
      <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Biology 9A · Photosynthesis" autoFocus
        aria-label="Class name" maxLength={120}
        className="w-full rounded-lg border border-line bg-ink px-4 py-3 outline-none transition-colors focus:border-sky" />
      <div className="flex flex-wrap gap-2">
        {IDEAS.map((t) => (
          <button type="button" key={t} onClick={() => setTitle(t)}
            className="press rounded-full border border-line px-3 py-1 text-xs text-mist hover:border-sky hover:text-white">{t}</button>
        ))}
      </div>
      <button disabled={busy} className="press flex w-full items-center justify-center gap-2 rounded-full bg-sky py-3 font-semibold text-ink hover:bg-white disabled:opacity-60">
        {busy ? <><Spinner className="border-ink border-t-transparent" /> Creating…</> : "Create class"}
      </button>
      {error && <p className="text-sm text-red-400" role="alert">{error}</p>}
    </form>
  );
}
