import type { Metadata } from "next";

export const metadata: Metadata = { title: "Start a live class · MindStage", description: "Turn a topic or your notes into a live lesson that students follow on their own screens." };

export default function TeachLayout({ children }: { children: React.ReactNode }) {
  return children;
}
