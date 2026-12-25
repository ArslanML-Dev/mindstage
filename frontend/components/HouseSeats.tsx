import type { StudentRow } from "@/lib/api";

const ROWS = [7, 9, 11, 13, 15];
const SEAT: Record<StudentRow["status"], { fill: string; stroke: string; label: string }> = {
  help: { fill: "#f08a4b", stroke: "#f08a4b", label: "need help" },
  watch: { fill: "#6b4a1f", stroke: "#f2b544", label: "to keep an eye on" },
  early: { fill: "#3b2328", stroke: "#c9b8a8", label: "too early to say" },
  ok: { fill: "#8fd694", stroke: "#8fd694", label: "doing well" },
};

/** The room as seen from the stage, one point of light per student. Whoever needs the teacher most sits nearest. */
export default function HouseSeats({ students }: { students: StudentRow[] }) {
  const rows: number[] = [];
  for (let seats = 0; rows.length < ROWS.length && (rows.length < 3 || seats < students.length); seats += ROWS[rows.length - 1]) rows.push(ROWS[rows.length]);
  let next = 0;
  const seats = rows.flatMap((n, r) => {
    const radius = 78 + r * 27, spread = 56; // degrees each side of straight ahead
    return Array.from({ length: n }, (_, k) => {
      // Fill each row from the middle outwards.
      const slot = (n - 1) / 2 + (k % 2 ? 1 : -1) * Math.ceil(k / 2);
      const deg = -spread + (2 * spread * slot) / (n - 1), a = (deg * Math.PI) / 180;
      return { x: Math.round((180 + radius * Math.sin(a)) * 10) / 10, y: Math.round((radius * Math.cos(a) - 8) * 10) / 10, student: students[next++] };
    });
  });
  const height = 78 + (rows.length - 1) * 27 + 12;
  const counts = (Object.keys(SEAT) as StudentRow["status"][]).map((s) => [s, students.filter((x) => x.status === s).length] as const).filter(([, n]) => n);
  return (
    <figure className="mx-auto w-full max-w-md">
      <svg viewBox={`0 0 360 ${height}`} className="w-full overflow-visible" role="img" aria-label={counts.map(([s, n]) => `${n} ${SEAT[s].label}`).join(", ")}>
        <defs>
          <radialGradient id="stage-glow" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stopColor="#f2b544" stopOpacity="0.55" /><stop offset="1" stopColor="#f2b544" stopOpacity="0" /></radialGradient>
        </defs>
        <circle cx="180" cy="4" r="66" fill="url(#stage-glow)" />
        {seats.map((s, i) => {
          const look = s.student && SEAT[s.student.status];
          return (
            <g key={i} transform={`translate(${s.x} ${s.y})`}>
              {s.student && <title>{`${s.student.name}: ${SEAT[s.student.status].label}`}</title>}
              <circle r={look ? 6 : 2} fill={look ? look.fill : "#3b2328"} stroke={look ? look.stroke : "none"} strokeWidth="1.5" />
            </g>
          );
        })}
      </svg>
      <figcaption className="mt-3 flex flex-wrap justify-center gap-x-5 gap-y-1 text-sm text-mist">
        {counts.map(([s, n]) => (
          <span key={s} className="flex items-center gap-2">
            <span className="h-3 w-3 rounded-full border" style={{ background: SEAT[s].fill, borderColor: SEAT[s].stroke }} aria-hidden /> {n} {n === 1 && s === "help" ? "needs help" : SEAT[s].label}
          </span>
        ))}
      </figcaption>
    </figure>
  );
}
