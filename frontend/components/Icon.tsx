const PATH = {
  sound: "M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 9a4 4 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11", stop: "M7 7h10v10H7z", ask: "M4 5h16v11h-9l-4 4v-4H4zM9 10.500h6",
  mic: "M12 4a2.5 2.5 0 0 0-2.5 2.500v5a2.5 2.5 0 0 0 5 0v-5A2.5 2.5 0 0 0 12 4zM6 11.500a6 6 0 0 0 12 0M12 17.500V21",
  notes: "M6 3.500h12v17H6zM9 8h6M9 12h6M9 16h3.5", join: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2.500v2.500M20 14v6h-6", full: "M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5",
  point: "M5 4l14 7-6 2-2.5 6z", back: "M15 5l-7 7 7 7", fwd: "M9 5l7 7-7 7", close: "M6 6l12 12M18 6L6 18", yes: "M5 12.500l4.5 4.500L19 7.5", play: "M8 5.500v13l10-6.500z", pause: "M8 6v12M16 6v12",
  print: "M7 9V4h10v5M7 16H4V9h16v7h-3M7 14h10v6H7z", again: "M5 12a7 7 0 1 0 2.2-5.100L5 9M5 4v5h5", file: "M7 3.500h7l4 4v13H7zM14 3.500v4h4",
  sun: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2.500v2M12 19.500v2M2.5 12h2M19.5 12h2M5.3 5.300l1.4 1.400M17.3 17.300l1.4 1.400M18.7 5.300l-1.4 1.400M6.7 17.300l-1.4 1.4",
};
export type IconName = keyof typeof PATH;

/** One set of line icons, drawn at one stroke. They sit beside words, so screen readers skip them. */
export default function Icon({ name, className = "" }: { name: IconName; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={`h-[1.35em] w-[1.35em] shrink-0 ${className}`} aria-hidden>
      <path d={PATH[name]} />
    </svg>
  );
}
