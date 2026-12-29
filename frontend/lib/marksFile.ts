import type { Marks } from "./api";

/** One spreadsheet cell. A name starting with = + - or @ would run as a formula in Excel, so it gets a quote in front. */
const cell = (v: string | number | null) => {
  const s = typeof v === "string" && /^[=+\-@\t]/.test(v) ? `'${v}` : String(v ?? "");
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** Saves the lesson's marks as a CSV that opens in Excel and Google Sheets. */
export function saveMarksFile(m: Marks) {
  const head = ["Student", `Mark (out of ${m.out_of})`, "Suggested", "Note", "Questions", "Answered", "Right first time", "Fixed later", "Said I'm lost", "Asked", "Drawings"];
  const rows = m.students.map((s) => [s.name, s.mark, s.suggested, s.note, m.questions, s.answered, s.right, s.fixed, s.lost, s.asked, s.drawings]);
  const url = URL.createObjectURL(new Blob(["\uFEFF" + [head, ...rows].map((r) => r.map(cell).join(",")).join("\r\n")], { type: "text/csv" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: `${m.title} ${m.topic} marks.csv`.replace(/[\\/:*?"<>|]/g, " ") });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
