"use client";
import Icon from "./Icon";
import Spinner from "./Spinner";
import { LANGS, type Lang } from "@/lib/language";

/** Which language to read in, each written the way its readers write it. */
export default function LanguagePicker({ value, onChange, busy = false, className = "" }: { value: Lang; onChange: (lang: Lang) => void; busy?: boolean; className?: string }) {
  return (
    <label className={`tool relative !text-ink focus-within:outline-3 focus-within:outline-main ${className}`} title="Language">
      {busy ? <Spinner /> : <Icon name="globe" />}
      <select value={value} onChange={(e) => onChange(e.target.value as Lang)} aria-label="Language" aria-busy={busy} className="min-h-11 cursor-pointer bg-transparent font-semibold outline-0">
        {LANGS.map(([id, name]) => <option key={id} value={id} lang={id} className="bg-page text-ink">{name}</option>)}
      </select>
    </label>
  );
}
