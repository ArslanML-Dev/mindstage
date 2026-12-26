import TeachNav from "@/components/TeachNav";

export default function ReportLayout({ children }: { children: React.ReactNode }) {
  return <><TeachNav /><div className="pt-4">{children}</div></>;
}
