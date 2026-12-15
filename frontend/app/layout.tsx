import type { Metadata } from "next";
import { Inter, Space_Grotesk } from "next/font/google";
import Link from "next/link";
import ServerStatus from "@/components/ServerStatus";
import "./globals.css";

const grotesk = Space_Grotesk({ subsets: ["latin"], weight: ["500", "600", "700"], variable: "--font-grotesk" });
const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

export const metadata: Metadata = {
  title: "MindStage — live lessons from your notes",
  description: "Turn teacher notes into live visual lessons synced to every student, with quizzes and doubts answered from the notes.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${grotesk.variable} ${inter.variable}`}>
      <body className="min-h-screen font-sans antialiased">
        <header className="sticky top-0 z-30 border-b border-line bg-ink/80 backdrop-blur">
          <nav className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4">
            <Link href="/" className="font-display text-xl font-bold tracking-tight">
              Mind<span className="text-sky">Stage</span>
            </Link>
            <div className="flex items-center gap-6 text-[15px] font-medium text-mist">
              <ServerStatus />
              <Link href="/teach" className="transition-colors hover:text-white">Teach</Link>
              <Link href="/join" className="transition-colors hover:text-white">Join a class</Link>
            </div>
          </nav>
        </header>
        <main className="mx-auto max-w-6xl px-5 py-8">{children}</main>
        <footer className="mx-auto max-w-6xl px-5 py-10 text-sm text-mist">
          Built by Arslan Khan · FastAPI, Postgres + pgvector, Gemini, Next.js ·{" "}
          <a href="https://github.com/ArslanML-Dev/mindstage" className="underline decoration-line underline-offset-4 hover:text-white">source</a>
        </footer>
      </body>
    </html>
  );
}
