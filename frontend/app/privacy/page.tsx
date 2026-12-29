import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "What we keep · MindStage", description: "What MindStage stores, who sees it and how to delete it." };

const PARTS: [string, string[]][] = [
  ["With an account", [
    "Your name, your email and whether you teach or study. The email is only for signing in: we send nothing to it, and we don't check that it's yours.",
    "Your password and recovery code are kept as one-way hashes, so nobody can read them, including us.",
    "If you turn on two-step sign-in, we keep the key your authenticator app shares with us, and one-way hashes of your backup codes. Turning it off deletes them.",
    "For each device you sign in on, we keep its kind, such as \"Chrome on Android\", and when it was last used. Your account page shows them.",
    "A security log notes sign-ins, password changes and deletions, with your account's number but no name, email or address. It can't be edited, so it stays after an account is deleted.",
    "One cookie keeps you signed in for 30 days after your last visit. There are no advertising or tracking cookies.",
  ]],
  ["Counting visits", [
    "We count which pages are opened, with PostHog in the EU. Each visit is a random number that is forgotten when you close the tab. No names, no class codes, nothing you type, no clicks and no screen recording.",
    "If your browser sends \"Do Not Track\" or Global Privacy Control, you aren't counted.",
  ]],
  ["Without an account", [
    "Your browser holds a private key for your progress and for each class you make. Clear the browser and they're gone, unless you moved them to an account.",
    "The name you type when you join a class is stored with your answers.",
    "The last 12 lessons you opened are kept in your browser, so they open without internet. So are revision answers that are waiting to be sent.",
  ]],
  ["In a class", [
    "Teachers see each student's name, answers, questions, “I'm lost” taps, revision and drawings in their own classes, and can give a mark for a lesson. Only you and that teacher see your mark. Other students don't, unless the teacher puts a drawing up for everyone, and then it has no name on it.",
    "Lessons open for anyone with the class code, so don't put private information in your notes. The pages and photos you upload are kept with the lesson, and students can open one only after you have put it on the board.",
    "Notes, questions about them and quiz results without names are sent to Google Gemini to write lessons, translations and answers. So is a drawing, without a name, when a student asks to have it checked.",
  ]],
  ["Deleting it", [
    "Delete your account from the account page: your classes, their answers and your revision history go at once.",
    "Answers you gave in someone else's class stay in the class totals, with your name removed.",
  ]],
];

export default function Privacy() {
  return (
    <div className="mx-auto max-w-2xl py-4 sm:py-10">
      <h1>What we keep</h1>
      <p className="lead mt-4">MindStage stores what a class needs to work, and nothing to sell or advertise with.</p>
      {PARTS.map(([title, points]) => (
        <section key={title} className="mt-10 border-t border-line pt-6">
          <h2>{title}</h2>
          <ul className="mt-3 space-y-3 text-soft">{points.map((p) => <li key={p}>{p}</li>)}</ul>
        </section>
      ))}
      <p className="mt-10"><Link href="/account" className="link">Your account</Link></p>
    </div>
  );
}
