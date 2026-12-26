import type { Metadata } from "next";
import { notFound } from "next/navigation";
import ModelPage from "@/components/ModelPage";
import { modelById, MODELS } from "@/lib/models";

type Props = { params: Promise<{ id: string }> };
export const dynamicParams = false;
export const generateStaticParams = () => MODELS.map((m) => ({ id: m.id }));
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const m = modelById((await params).id);
  return m ? { title: `${m.name[0]} in 3D · MindStage`, description: `${m.line[0]}. Turn it, open it, and hear what each part does, in English or Hindi.` } : {};
}

export default async function Page({ params }: Props) {
  const m = modelById((await params).id);
  if (!m) notFound();
  return <ModelPage id={m.id} />;
}
