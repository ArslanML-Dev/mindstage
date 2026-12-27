import type { Metadata } from "next";

export const metadata: Metadata = { title: "Stuck on a question · MindStage", description: "Get one hint at a time, so the answer is still yours." };

export default function StuckLayout({ children }: { children: React.ReactNode }) {
  return children;
}
