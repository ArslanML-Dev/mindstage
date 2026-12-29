"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import GenerateProgress from "@/components/GenerateProgress";
import Icon from "@/components/Icon";
import FieldError from "@/components/FieldError";
import LevelPicker from "@/components/LevelPicker";
import MicButton from "@/components/MicButton";
import NotesInput from "@/components/NotesInput";
import SceneHead from "@/components/SceneHead";
import TopicPicture from "@/components/TopicPicture";
import { useMyClasses } from "@/lib/classes";
import { asLevel, keptLevel, type Level } from "@/lib/levels";
import { useDraft } from "@/lib/draft";
import { useListen } from "@/lib/listen";
import { modelById, modelFor } from "@/lib/models";
import { useMakeLesson } from "@/lib/useMakeLesson";

const TOPICS = ["Photosynthesis", "How a volcano erupts", "Database normalisation", "The French Revolution"];

/** Teaching on the classroom board, step one: name a topic or bring notes. No codes and no student phones needed. */
export default function NewBoard() {
  const { making, error, make } = useMakeLesson();
  const [topic, setTopic] = useState("");
  const [notes, setNotes] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [more, setMore] = useState(false);
  const [website, setWebsite] = useState(""); // honeypot
  const [level, setLevel] = useState<Level>(""), mic = useListen(setTopic), known = modelFor(topic), model = known ?? modelById("cell")!;
  const mine = useMyClasses().mine.slice(0, 6);

  useDraft("board", { topic, notes }, (kept) => { setTopic(kept.topic); setNotes(kept.notes); if (kept.notes) setMore(true); });

  useEffect(() => {
    const asked = new URLSearchParams(window.location.search);
    if (asked.has("topic")) setTopic(asked.get("topic")!.slice(0, 120)); // from the class report
    if (asked.has("notes")) setMore(true);
    setLevel(asLevel(asked.get("level")) || keptLevel());
  }, []);

  if (making) return <GenerateProgress title={making} />;
  return (
    <>
      <SceneHead model={model} clarity={1} labels={!!known} teach>
        <h1>What are you teaching today?</h1>
        <p className="lead mt-4 max-w-xl">You get a lesson for the classroom board in under a minute. Students only need to watch.</p>
        <div className="mt-6 flex flex-wrap gap-2" role="group" aria-label="Start from">
          {([[false, "A topic", "ask"], [true, "My own notes", "file"]] as const).map(([own, name, icon]) => <button type="button" key={name} onClick={() => setMore(own)} aria-pressed={more === own} className="chip inline-flex items-center gap-2"><Icon name={icon} />{name}</button>)}
        </div>
        {more && <p className="mt-4 max-w-xl text-soft">Your pages go on the board in your own words, ready to draw on, along with a lesson of moving pictures made from them. Students can open a page once you have shown it.</p>}
        <form onSubmit={(e) => { e.preventDefault(); void make({ topic, notes: more ? notes : "", file: more ? file : null, level, website }); }} className="mt-5">
          {more && <div className="rise mb-5"><NotesInput notes={notes} onNotes={setNotes} file={file} onFile={setFile} /></div>}
          <div className="ask-row on-night">
            <span className="flex min-w-0 flex-1"><input value={topic} onChange={(e) => setTopic(e.target.value)} maxLength={120} placeholder={more ? "Name the lesson, if you like" : "Type a topic"} aria-label="Topic" aria-invalid={!!error} aria-describedby="topic-error" autoComplete="off" /><MicButton mic={mic} label="Say the topic" /></span>
            <button className="btn">Make the lesson</button>
          </div>
          <FieldError id="topic-error">{error || mic.problem}</FieldError>
          {!more && (
            <div className="mt-3.5 flex flex-wrap gap-2">
              {TOPICS.map((t) => <button type="button" key={t} onClick={() => setTopic(t)} aria-pressed={topic === t} className="chip">{t}</button>)}
            </div>
          )}
          <p className="mb-2 mt-6 text-soft">Who is it for?</p>
          <LevelPicker value={level} onChange={setLevel} />
          <input type="text" name="website" value={website} onChange={(e) => setWebsite(e.target.value)} tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px] h-0 w-0 opacity-0" />
        </form>
      </SceneHead>

      {mine.length > 0 && (
        <section className="mt-12">
          <h2>Teach one again</h2>
          <p className="mt-2 text-soft">Lessons you have opened on this device also open without internet.</p>
          <ul className="mt-5 grid grid-cols-2 gap-x-5 gap-y-7 sm:grid-cols-3">
            {mine.map((c) => (
              <li key={c.code}>
                <Link href={`/board/${c.code}`} className="group block">
                  <TopicPicture name={c.title} clarity={1} count={1500} className="max-w-52" />
                  <span className="line-clamp-2 font-semibold leading-snug group-hover:underline">{c.title}</span>
                  <span className="text-[15px] text-soft">{c.createdAt ? new Date(c.createdAt).toLocaleDateString(undefined, { day: "numeric", month: "short" }) : "Earlier"}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      <p className="mt-14 border-t border-line pt-6 text-soft">Students on their own phones or laptops? <Link href="/teach" className="link">Start a live class</Link></p>
    </>
  );
}
