import type { Metadata } from "next";

export const metadata: Metadata = { title: "Two-minute reading and numbers check · MindStage", description: "Find out who can read yet. Only counts are kept, never names." };

export default function ReadingLayout({ children }: { children: React.ReactNode }) {
  return children;
}
