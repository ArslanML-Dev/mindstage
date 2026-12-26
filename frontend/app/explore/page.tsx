import type { Metadata } from "next";
import { Suspense } from "react";
import Library from "@/components/Library";

export const metadata: Metadata = { title: "Explore in 3D · MindStage", description: "Turn a beating heart, cut the Earth open, unzip DNA. 14 models with their parts explained in English and Hindi, free and without an account." };

export default function Explore() {
  return <Suspense><Library /></Suspense>;
}
