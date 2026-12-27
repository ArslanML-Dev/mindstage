import type { Metadata, Viewport } from "next";
import { Atkinson_Hyperlegible_Next, Literata } from "next/font/google";
import Link from "next/link";
import Everywhere from "@/components/Everywhere";
import Mark from "@/components/Mark";
import Offline from "@/components/Offline";
import Search from "@/components/Search";
import ServerStatus from "@/components/ServerStatus";
import Toasts from "@/components/Toasts";
import Tour from "@/components/Tour";
import { BottomNav, ThemeButton, TopLinks } from "@/components/SiteNav";
import "./globals.css";

// One family, drawn by the Braille Institute so that every letter stays distinct from the back of a room.
const atkinson = Atkinson_Hyperlegible_Next({ subsets: ["latin"], variable: "--font-atkinson", adjustFontFallback: false });

// Headings on the home page. Literata was drawn for reading books on screens, so it feels like a good textbook.
const literata = Literata({ subsets: ["latin"], variable: "--font-book", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL("https://mindstage-ai.vercel.app"),
  alternates: { canonical: "./" },
  openGraph: { type: "website", siteName: "MindStage", locale: "en_IN", url: "./" },
  twitter: { card: "summary_large_image" },
  title: "MindStage · see the idea",
  description: "Type a topic and MindStage draws the lesson for your classroom board. Students follow, answer, and revise what they missed.",
};

export const viewport: Viewport = {
  themeColor: [{ media: "(prefers-color-scheme: light)", color: "#ffffff" }, { media: "(prefers-color-scheme: dark)", color: "#131017" }], viewportFit: "cover",
};

// Runs before the first paint, so a saved choice of light or dark never flashes the other one.
const THEME = `try{var t=localStorage.getItem("mindstage-theme");if(t)document.documentElement.dataset.theme=t}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${atkinson.variable} ${literata.variable}`} suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: THEME }} /></head>
      <body className="min-h-screen font-sans antialiased">
        <a href="#main" className="skip">Skip to content</a>
        <header className="relative z-30 pt-[env(safe-area-inset-top)]">
          <nav aria-label="MindStage" className="mx-auto flex h-16 max-w-[1240px] items-center gap-3 px-5">
            <Link href="/" className="flex min-h-11 items-center gap-2.5 text-[1.3rem] font-bold tracking-tight" aria-label="MindStage home"><Mark />MindStage</Link>
            <div className="ml-auto flex items-center gap-1">
              <ServerStatus />
              <Search />
              <TopLinks />
              <ThemeButton />
            </div>
          </nav>
        </header>
        <main id="main" className="mx-auto max-w-[1240px] px-5 pb-16">{children}</main>
        <footer className="mx-auto flex max-w-[1240px] flex-wrap justify-between gap-x-6 gap-y-2 px-5 py-9 text-[15px] text-soft print:hidden">
          <p>Built by Arslan Khan</p>
          <p className="flex gap-5">
            <Link href="/privacy" className="underline underline-offset-4 hover:text-ink">What we keep</Link>
            <a href="https://github.com/ArslanML-Dev/mindstage" className="underline underline-offset-4 hover:text-ink">Source code</a>
          </p>
        </footer>
        <BottomNav />
        <Offline />
        <Toasts />
        <Tour />
        <Everywhere />
      </body>
    </html>
  );
}
