"use client";
import { useMemo, useState } from "react";
import Visual from "./Visual";
import type { Scene } from "@/lib/api";
import { inkOf, pictureOf, wordsOf } from "@/lib/visualFigure";

const LINKED = ["drawing", "flowchart", "cycle", "compare", "timeline"]; // pictures whose parts the story can name

/** One idea: its picture, and the words that explain it. A word and its part share a colour, and touching either shows both. */
export default function SceneView({ scene, big = false, children }: { scene: Scene; big?: boolean; children?: React.ReactNode }) {
  return <Idea key={scene.title} scene={scene} big={big}>{children}</Idea>;
}

function Idea({ scene, big, children }: { scene: Scene; big: boolean; children?: React.ReactNode }) {
  const [focus, setFocus] = useState(-1);
  const { words, colours } = useMemo(() => {
    const pic = pictureOf(scene.visual);
    return { words: wordsOf(scene.story, LINKED.includes(scene.visual.type) ? pic.names : []), colours: pic.figure.parts.map((p) => p.colour) };
  }, [scene]);
  const flip = (part: number) => setFocus(focus === part ? -1 : part);
  return (
    <article className={`idea idea-${scene.visual.type} ${big ? "idea-big" : ""}`}>
      <div className="idea-pic"><Visual v={scene.visual} focus={focus} onFocus={setFocus} /></div>
      <div className="idea-words">
        <h2 className="focus-in">{scene.title}</h2>
        <p className="say rise" style={{ "--i": 2 } as React.CSSProperties}>
          {words.map((w, i) => w.part === undefined ? w.text : (
            <span key={i} role="button" tabIndex={0} aria-pressed={focus === w.part} className="word" style={{ "--c": inkOf(colours[w.part]) } as React.CSSProperties} onClick={() => flip(w.part!)}
              onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); flip(w.part!); } }}>{w.text}</span>
          ))}
        </p>
        {scene.analogy && <p className="like rise" style={{ "--i": 4 } as React.CSSProperties}>{scene.analogy}</p>}
        {children}
      </div>
    </article>
  );
}
