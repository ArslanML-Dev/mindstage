import type { Metadata } from "next";

export const metadata: Metadata = { title: "Teach on the classroom board · MindStage", description: "Type a topic and get a drawn lesson with questions, full screen on the classroom board. No phones or accounts needed." };

export default function BoardLayout({ children }: { children: React.ReactNode }) {
  return children;
}
