import { useId } from "react";

const HEART = "M12 19.500S4 14.800 4 9.300A4.300 4.300 0 0 1 12 7a4.300 4.300 0 0 1 8 2.300c0 5.500-8 10.200-8 10.200z";
/** The save mark: it fills from the bottom like a glass, and drains when taken back. */
export default function LiquidHeart({ on }: { on: boolean }) {
  const id = useId();
  return (
    <svg viewBox="0 0 24 24" className="liquid h-[1.35em] w-[1.35em] shrink-0" data-on={on || undefined} aria-hidden>
      <clipPath id={id}><path d={HEART} /></clipPath>
      <g clipPath={`url(#${id})`}><g className="liquid-rise"><path className="liquid-wave" d="M-24 6q3-2.400 6 0t6 0 6 0 6 0 6 0 6 0 6 0 6 0v24h-48z" /></g></g>
      <path d={HEART} fill="none" stroke="currentColor" strokeWidth="1.800" strokeLinejoin="round" />
    </svg>
  );
}
