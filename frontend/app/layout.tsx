import type { Metadata, Viewport } from "next";
import { Fraunces, IBM_Plex_Mono, Instrument_Sans } from "next/font/google";
import Link from "next/link";
import ServerStatus from "@/components/ServerStatus";
import "./globals.css";

// A theatre poster pairing: a soft, slightly wonky serif for the stage, a clean sans for reading, mono for tickets.
const fraunces = Fraunces({ subsets: ["latin"], axes: ["SOFT", "WONK", "opsz"], style: ["normal", "italic"], variable: "--font-fraunces" });
const instrument = Instrument_Sans({ subsets: ["latin"], variable: "--font-instrument" });
const plexMono = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400", "500"], variable: "--font-plex-mono" });

export const metadata: Metadata = {
  title: "MindStage · every class is a performance",
  description: "Turn teacher notes into live visual lessons synced to every student, with quizzes and doubts answered from the notes.",
};

export const viewport: Viewport = { themeColor: "#110a0b" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${fraunces.variable} ${instrument.variable} ${plexMono.variable}`}>
      <body className="min-h-screen font-sans antialiased">
        <header className="sticky top-0 z-30 bg-ink/85 backdrop-blur">
          <nav className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4">
            <Link href="/" className="group flex items-baseline gap-1 font-display text-2xl tracking-tight" aria-label="MindStage home">
              <span className="italic">Mind</span><span className="text-spot transition-[letter-spacing] group-hover:tracking-wide">Stage</span>
            </Link>
            <div className="flex items-center gap-4 text-[15px] font-medium text-mist sm:gap-6">
              <ServerStatus />
              <Link href="/board" className="hidden transition-colors hover:text-paper sm:inline">Smartboard</Link>
              <Link href="/teach" className="hidden transition-colors hover:text-paper sm:inline">Live class</Link>
              <Link href="/join" className="transition-colors hover:text-paper"><span className="sm:hidden">Join</span><span className="hidden sm:inline">Join a class</span></Link>
              <Link href="/me" className="transition-colors hover:text-paper">My progress</Link>
            </div>
          </nav>
          <div className="marquee-bulbs" aria-hidden />
        </header>
        <main className="mx-auto max-w-6xl px-5 py-8">{children}</main>
        <footer className="mx-auto max-w-6xl px-5 py-10 text-sm text-mist">
          <span className="font-display italic text-paper">Curtain call.</span> Built by Arslan Khan · FastAPI, Postgres + pgvector, Gemini, Next.js ·{" "}
          <a href="https://github.com/ArslanML-Dev/mindstage" className="underline decoration-line underline-offset-4 hover:text-paper">source</a>
        </footer>
      </body>
    </html>
  );
}
