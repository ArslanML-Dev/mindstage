const DOTS = [[13.2, 6, 1.7], [13, 12, 1.7], [13, 18.4, 1.7], [13.4, 25, 1.7], [8, 9, 1.5], [7.4, 15.6, 1.5], [8.2, 22, 1.5], [3, 12.4, 1.2], [3.2, 19, 1.2]];

/** The logo: scattered grains on the left, settled into a solid shape on the right. */
export default function Mark({ className = "h-7 w-7" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <path d="M17 3a13 13 0 0 1 0 26z" fill="var(--main)" />
      {DOTS.map(([x, y, r]) => <circle key={`${x}${y}`} cx={x} cy={y} r={r} fill="currentColor" />)}
    </svg>
  );
}
