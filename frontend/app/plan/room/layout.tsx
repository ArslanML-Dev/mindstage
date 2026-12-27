import type { Metadata } from "next";

export const metadata: Metadata = { title: "One teacher, several classes · MindStage", description: "One period planned for two to four classes sitting in the same room." };

export default function PlanRoomLayout({ children }: { children: React.ReactNode }) {
  return children;
}
