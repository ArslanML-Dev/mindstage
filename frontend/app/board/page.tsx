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
  const { making, error, make, page } = useMakeLesson();
  const [topic, setTopic] = useState("");
  const [notes, setNotes] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [asking, setAsking] = useState(false); // step two: their own notes
  const [short, setShort] = useState("");
  const [website, setWebsite] = useState(""); // honeypot
  const [level, setLevel] = useState<Level>(""), mic = useListen(setTopic), known = modelFor(topic), model = known ?? modelById("cell")!;
  const mine = useMyClasses().mine.slice(0, 6);

  useDraft("board", { topic, notes }, (kept) => { setTopic(kept.topic); setNotes(kept.notes); if (kept.notes) setAsking(true); });

  useEffect(() => {
    const asked = new URLSearchParams(window.location.search);
    if (asked.has("topic")) setTopic(asked.get("topic")!.slice(0, 120)); // from the class report
    if (asked.has("notes")) setAsking(true);
    setLevel(asLevel(asked.get("level")) || keptLevel());
  }, []);

  const own = !!file || notes.trim().length > 0, start = (withNotes: boolean) => make({ topic, notes: withNotes ? notes : "", file: withNotes ? file : null, level, website });
  const next = () => { if (topic.trim().length < 3) return setShort("Type a topic, or start from your notes."); setShort(""); setAsking(true); window.scrollTo({ top: 0 }); };

  if (making) return <GenerateProgress title={making} page={page} />;
  return (
    <>
      <SceneHead model={model} clarity={1} labels={!!known} teach>
        {asking ? (
          <form key="notes" className="rise" onSubmit={(e) => { e.preventDefault(); void start(own); }}>
            <h1>Do you have notes to follow?</h1>
            <p className="lead mt-4 max-w-xl">Add your own, or the ones your school or college gave you. The lesson keeps to them, and your pages go on the board in the same words, ready to draw on.</p>
            <div className="mt-6"><NotesInput notes={notes} onNotes={setNotes} file={file} onFile={setFile} /></div>
            <label className="mb-1.5 mt-5 block text-soft" htmlFor="lesson-name">Topic{own && ", if you want to name it"}</label>
            <input id="lesson-name" value={topic} onChange={(e) => setTopic(e.target.value)} maxLength={120} autoComplete="off" className="field w-full max-w-xl" />
            <FieldError id="topic-error">{error}</FieldError>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button className="btn">{own ? "Make the lesson" : "Make it without notes"}</button>
              <button type="button" onClick={() => setAsking(false)} className="btn-2">Back</button>
            </div>
          </form>
        ) : (
          <form key="topic" onSubmit={(e) => { e.preventDefault(); next(); }}>
            <h1>What are you teaching today?</h1>
            <p className="lead mt-4 max-w-xl">You get a lesson for the classroom board in under a minute. Students only need to watch.</p>
            <div className="ask-row mt-6">
              <span className="flex min-w-0 flex-1"><input value={topic} onChange={(e) => setTopic(e.target.value)} maxLength={120} placeholder="Type a topic" aria-label="Topic" aria-invalid={!!(short || error)} aria-describedby="topic-error" autoComplete="off" /><MicButton mic={mic} label="Say the topic" /></span>
              <button className="btn">Next</button>
            </div>
            <FieldError id="topic-error">{short || error || mic.problem}</FieldError>
            <div className="mt-3.5 flex flex-wrap gap-2">
              {TOPICS.map((t) => <button type="button" key={t} onClick={() => setTopic(t)} aria-pressed={topic === t} className="chip">{t}</button>)}
            </div>
            <button type="button" onClick={() => setAsking(true)} className="btn-2 mt-4"><Icon name="file" />Start from my notes</button>
            <p className="mb-2 mt-6 text-soft">Who is it for?</p>
            <LevelPicker value={level} onChange={setLevel} />
            <p className="mt-4 text-soft">Students on their own phones or laptops? <Link href="/teach" className="link">Start a live class</Link></p>
            <input type="text" name="website" value={website} onChange={(e) => setWebsite(e.target.value)} tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px] h-0 w-0 opacity-0" />
          </form>
        )}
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
    </>
  );
}
