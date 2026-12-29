import type { Metadata, Viewport } from "next";
import { Anek_Devanagari, Anek_Latin, Atkinson_Hyperlegible_Next } from "next/font/google";
import Link from "next/link";
import Everywhere from "@/components/Everywhere";
import Mark from "@/components/Mark";
import Offline from "@/components/Offline";
import Search from "@/components/Search";
import ServerStatus from "@/components/ServerStatus";
import Toasts from "@/components/Toasts";
import Tour from "@/components/Tour";
import BackButton from "@/components/BackButton";
import { ThemeButton, TopLinks } from "@/components/SiteNav";
import "./globals.css";

// Reading: drawn by the Braille Institute so that every letter stays distinct from the back of a room.
const atkinson = Atkinson_Hyperlegible_Next({ subsets: ["latin"], variable: "--font-atkinson", adjustFontFallback: false });
// Headings: Anek, by Ek Type in Mumbai, narrow and heavy like the titles on printed school charts, and drawn for Indian scripts as well.
const anek = Anek_Latin({ subsets: ["latin"], axes: ["wdth"], variable: "--font-anek" });
const anekHi = Anek_Devanagari({ subsets: ["devanagari"], axes: ["wdth"], variable: "--font-anek-hi", preload: false });

export const metadata: Metadata = {
  metadataBase: new URL("https://mindstage-ai.vercel.app"),
  alternates: { canonical: "./" },
  openGraph: { type: "website", siteName: "MindStage", locale: "en_IN", url: "./" },
  twitter: { card: "summary_large_image" },
  title: "MindStage · Bring the spark back to class",
  description: "Type a topic and MindStage draws the lesson for your classroom board. Students follow, answer, and revise what they missed.",
};

export const viewport: Viewport = {
  themeColor: [{ media: "(prefers-color-scheme: light)", color: "#d2dcd1" }, { media: "(prefers-color-scheme: dark)", color: "#1d2b29" }], viewportFit: "cover",
};

// Runs before the first paint: a saved choice of light or dark never flashes the other one, and the sun stands where it is at this hour.
const THEME = `var d=document.documentElement,h=new Date().getHours();d.style.setProperty("--sun-x",Math.max(0,Math.min(100,(h-7)*10))+"%");try{var t=localStorage.getItem("mindstage-theme");if(t)d.dataset.theme=t}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${atkinson.variable} ${anek.variable} ${anekHi.variable}`} suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: THEME }} /></head>
      <body className="min-h-screen font-sans antialiased">
        <a href="#main" className="skip">Skip to content</a>
        <header className="relative z-30 pt-[env(safe-area-inset-top)]">
          <nav aria-label="MindStage" className="mx-auto flex h-16 max-w-[1240px] items-center gap-2 px-5 max-sm:gap-1 max-sm:px-3">
            <BackButton className="-ml-2" />
            <Link href="/" className="flex min-h-11 items-center gap-2.5 font-sign text-[1.7rem] font-bold [font-stretch:84%]" aria-label="MindStage home"><Mark /><span className="max-md:sr-only">MindStage</span></Link>
            <Search />
            <div className="flex shrink-0 items-center gap-1">
              <ServerStatus />
              <TopLinks />
              <ThemeButton />
            </div>
          </nav>
        </header>
        <main id="main" className="mx-auto max-w-[1240px] px-5 pb-16">{children}</main>
        <footer className="border-t-[6px] border-(--oxide) bg-(--dado) text-[15px] text-white print:hidden"><div className="mx-auto flex max-w-[1240px] flex-wrap justify-between gap-x-6 gap-y-2 px-5 py-8">
          <div className="flex items-center gap-3 [--flame:#ffcf4d] [--sign:#fff]">
            <Mark className="h-11 w-11 shrink-0" />
            <p><span className="block font-sign text-[1.45rem] font-bold leading-tight [font-stretch:84%]">Bring the spark back to class</span>MindStage, built by Arslan Khan</p>
          </div>
          <p className="flex gap-5">
            <Link href="/privacy" className="underline underline-offset-4 hover:decoration-2">What we keep</Link>
            <a href="https://github.com/ArslanML-Dev/mindstage" className="underline underline-offset-4 hover:decoration-2">Source code</a>
          </p>
        </div></footer>
        <Offline />
        <Toasts />
        <Tour />
        <Everywhere />
      </body>
    </html>
  );
}
