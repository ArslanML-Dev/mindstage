import type { Metadata } from "next";
import TeachNav from "@/components/TeachNav";

export const metadata: Metadata = { title: "Know what to teach again · MindStage", description: "One report across all your classes." };

export default function ReportLayout({ children }: { children: React.ReactNode }) {
  return <><TeachNav /><div className="pt-4">{children}</div></>;
}
