import type { MetadataRoute } from "next";

/** Search engines may read the public pages. Classes, accounts and progress belong to the people in them. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/class/", "/board/", "/teach/", "/me", "/account"] },
    sitemap: "https://mindstage-ai.vercel.app/sitemap.xml",
  };
}
