import type { MetadataRoute } from "next";
import { MODELS } from "@/lib/models";

const PAGES = ["", "/board", "/explore", "/plan", "/plan/room", "/reading", "/stuck", "/teach", "/join", "/privacy"];

/** The pages anyone can open without a class code. */
export default function sitemap(): MetadataRoute.Sitemap {
  return [...PAGES, ...MODELS.map((m) => `/explore/${m.id}`)].map((path) => ({ url: `https://mindstage-ai.vercel.app${path}` }));
}
