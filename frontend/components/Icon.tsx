const PATH = {
  moon: "M19.500 14.200A8 8 0 0 1 9.800 4.500a8 8 0 1 0 9.700 9.700z", person: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.500 20a7.500 7.500 0 0 1 15 0", copy: "M9 9h11v11H9zM5 15H4V4h11v1",
  bars: "M4 19h16M6 16v-4M11 16V8M16 16V5", photo: "M4 7.500h3.500L9 5h6l1.500 2.500H20V19H4zM12 9.800a3.200 3.200 0 1 0 0 6.400 3.200 3.200 0 0 0 0-6.400z",
  cube: "M12 3l8 4.500v9L12 21l-8-4.500v-9zM4 7.500l8 4.500 8-4.500M12 12v9", plan: "M5 5h14v15H5zM5 9.500h14M9 3v4M15 3v4M9 13h2M13 13h2M9 16.500h2", help: "M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM9.700 9.800a2.400 2.400 0 1 1 3.500 2.100c-.8.400-1.200.900-1.200 1.800M12 16.500v.1", search: "M10.500 4.500a6 6 0 1 0 0 12 6 6 0 0 0 0-12zM15 15l5 5",
  board: "M3 5h18v11H3zM12 16v4M8 20h8", heart: "M12 19.500S4 14.800 4 9.300A4.300 4.300 0 0 1 12 7a4.300 4.300 0 0 1 8 2.300c0 5.500-8 10.200-8 10.200z", share: "M12 15V4M8 7.500L12 3.500l4 4M6 12v8h12v-8", up: "M6 15l6-6 6 6", down: "M6 9l6 6 6-6",
  sound: "M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 9a4 4 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11", stop: "M7 7h10v10H7z", ask: "M4 5h16v11h-9l-4 4v-4H4zM9 10.500h6",
  mic: "M12 4a2.5 2.5 0 0 0-2.5 2.500v5a2.5 2.5 0 0 0 5 0v-5A2.5 2.5 0 0 0 12 4zM6 11.500a6 6 0 0 0 12 0M12 17.500V21",
  notes: "M6 3.500h12v17H6zM9 8h6M9 12h6M9 16h3.5", join: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2.500v2.500M20 14v6h-6", full: "M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5",
  point: "M5 4l14 7-6 2-2.5 6z", back: "M15 5l-7 7 7 7", fwd: "M9 5l7 7-7 7", close: "M6 6l12 12M18 6L6 18", yes: "M5 12.500l4.5 4.500L19 7.5", play: "M8 5.500v13l10-6.500z", pause: "M8 6v12M16 6v12",
  print: "M7 9V4h10v5M7 16H4V9h16v7h-3M7 14h10v6H7z", again: "M5 12a7 7 0 1 0 2.2-5.100L5 9M5 4v5h5", file: "M7 3.500h7l4 4v13H7zM14 3.500v4h4",
  pen: "M4 20l1-4.500L16 4.500a2 2 0 0 1 2.800 0l.700.700a2 2 0 0 1 0 2.800L8.500 19zM14 6.500l3.500 3.500", marker: "M9 14l-3 3v3h4l2-2M9 14l7-10 4 3-7 10zM9 14l4 3", erase: "M8 19l-4.500-4.500a1.500 1.500 0 0 1 0-2L12 4a1.500 1.500 0 0 1 2 0l5.500 5.500a1.500 1.500 0 0 1 0 2L12 19zM8 8l8 7.500M8 19h12",
  undo: "M8 5L4 9l4 4M4 9h10a5.500 5.500 0 0 1 0 11h-4", redo: "M16 5l4 4-4 4M20 9H10a5.500 5.500 0 0 0 0 11h4", clear: "M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13M10.500 11v5M13.500 11v5", text: "M5 7V5h14v2M12 5v14M9.500 19h5", save: "M12 4v11M7.500 11l4.500 4.500 4.500-4.500M5 20h14",
  line: "M5 19L19 5", arrow: "M5 19L19 5M10 5h9v9", box: "M4 6h16v12H4z", circle: "M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16z", plus: "M12 5v14M5 12h14", many: "M3.500 4.500h7v6h-7zM13.500 4.500h7v6h-7zM3.500 13.500h7v6h-7zM13.500 13.500h7v6h-7z", clock: "M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 8v4.500l3 2",
  globe: "M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM4 12h16M12 4c2.500 2.300 3.500 5 3.500 8s-1 5.700-3.500 8c-2.500-2.300-3.500-5-3.500-8s1-5.700 3.500-8z",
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
