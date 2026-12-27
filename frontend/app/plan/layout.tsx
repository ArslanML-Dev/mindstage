import type { Metadata } from "next";

export const metadata: Metadata = { title: "Plan a whole chapter · MindStage", description: "Turn a chapter into a plan of lessons, one period at a time." };

export default function PlanLayout({ children }: { children: React.ReactNode }) {
  return children;
}
