"use client";
import { useMemo } from "react";
import { qrModules, qrPath } from "@/lib/qr";

/** A scan-to-join QR code drawn as one SVG path (dark modules on paper, with the standard quiet zone). */
export default function QRCode({ text, size = 180, label }: { text: string; size?: number; label: string }) {
  const { d, n } = useMemo(() => {
    const m = qrModules(text);
    return { d: qrPath(m), n: m.length + 8 };
  }, [text]);
  return (
    <svg viewBox={`0 0 ${n} ${n}`} width={size} height={size} role="img" aria-label={label}
      shapeRendering="crispEdges" className="rounded-lg">
      <rect width={n} height={n} fill="#f6eddc" />
      <path d={d} fill="#110a0b" />
    </svg>
  );
}
