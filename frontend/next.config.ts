import type { NextConfig } from "next";
import { POSTHOG_HOST } from "./lib/visits";

const API_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000").replace(/\/$/, "");
const DEV = process.env.NODE_ENV === "development";

// What a page may load and talk to. Next.js writes small inline scripts into pages that are built once and served to
// everyone, so inline scripts stay allowed; running text as code, other sites' scripts and frames are not.
const CSP = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${DEV ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  `connect-src 'self' ${API_URL} ${API_URL.replace(/^http/, "ws")} ${POSTHOG_HOST}${DEV ? " ws:" : ""}`,
  "worker-src 'self'",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  ...(DEV || API_URL.startsWith("http://") ? [] : ["upgrade-insecure-requests"]),
].join("; ");

const SECURITY_HEADERS = [
  { key: "Content-Security-Policy", value: CSP },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(self), geolocation=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Sign-in goes through this site, so its cookie is first-party. Safari and Firefox block it from another domain.
  async rewrites() {
    return [{ source: "/api/auth/:path*", destination: `${API_URL}/api/auth/:path*` }];
  },
  async headers() {
    return [{ source: "/:path*", headers: SECURITY_HEADERS },
      // Pictures change rarely: kept for a day, then checked again behind the scenes.
      { source: "/:file(models/.*|icon-.*)", headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }] }];
  },
};

export default nextConfig;
