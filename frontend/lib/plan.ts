import type { Level } from "./levels";

export type Period = { title: string; goal: string; steps: { minutes: number; what: string }[]; homework: string; done?: boolean };
export type PlanAsk = { chapter: string; level: Level; periods: number; minutes: number; note: string };
export type Plan = PlanAsk & { id: string; list: Period[]; start: string; time: string; days: number[]; sample?: boolean };

const KEY = "mindstage-plans";
/** Plans stay in this browser, newest first. */
export function keptPlans(): Plan[] {
  try { const v = JSON.parse(localStorage.getItem(KEY) ?? "[]"); return Array.isArray(v) ? v.filter((p) => p?.id && Array.isArray(p.list) && Array.isArray(p.days)) : []; } catch { return []; }
}
export function keepPlan(plan: Plan): Plan[] {
  const all = [plan, ...keptPlans().filter((p) => p.id !== plan.id)].slice(0, 20);
  try { localStorage.setItem(KEY, JSON.stringify(all)); } catch { /* storage blocked: the plan lasts for this visit */ }
  return all;
}
export function dropPlan(id: string): Plan[] {
  const all = keptPlans().filter((p) => p.id !== id);
  try { localStorage.setItem(KEY, JSON.stringify(all)); } catch { /* storage blocked */ }
  return all;
}

export const isoDay = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
/** The date of each period: from the first day on, only on the weekdays this class meets (0 is Sunday). */
export function periodDates(plan: Pick<Plan, "start" | "days">, count: number): Date[] {
  const [y, m, d] = plan.start.split("-").map(Number), day = new Date(y, m - 1, d), out: Date[] = [];
  if (Number.isNaN(day.getTime()) || !plan.days.length) return out;
  while (out.length < count) { if (plan.days.includes(day.getDay())) out.push(new Date(day)); day.setDate(day.getDate() + 1); }
  return out;
}

const text = (s: string) => s.replace(/\\/g, "\\\\").replace(/[,;]/g, "\\$&").replace(/\r?\n/g, "\\n");
/** Calendar lines may hold 75 bytes; longer ones continue on the next line after a space. */
function fold(line: string) {
  const out = [""]; let size = 0;
  for (const ch of line) { const n = new TextEncoder().encode(ch).length; if (size + n > 73) { out.push(" "); size = 1; } out[out.length - 1] += ch; size += n; }
  return out.join("\r\n");
}
/** The plan as a calendar file that Google, Apple and Outlook calendars open. Times are local to the school. */
export function toCalendar(plan: Plan): string {
  const [h, min] = plan.time.split(":").map(Number), p2 = (n: number) => String(n).padStart(2, "0");
  const stamp = (d: Date) => `${isoDay(d).replace(/-/g, "")}T${p2(d.getHours())}${p2(d.getMinutes())}00`;
  const events = periodDates(plan, plan.list.length).flatMap((date, i) => {
    const p = plan.list[i], from = new Date(date); from.setHours(h || 0, min || 0, 0, 0);
    return ["BEGIN:VEVENT", `UID:${plan.id}-${i}@mindstage`, `DTSTAMP:${stamp(new Date())}`, `DTSTART:${stamp(from)}`, `DTEND:${stamp(new Date(from.getTime() + plan.minutes * 60_000))}`, `SUMMARY:${text(p.title)}`,
      `DESCRIPTION:${text([p.goal, ...p.steps.map((s) => `${s.minutes} min: ${s.what}`), p.homework && `Homework: ${p.homework}`].filter(Boolean).join("\n"))}`, "END:VEVENT"];
  });
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//MindStage//Chapter plan//EN", ...events, "END:VCALENDAR"].map(fold).join("\r\n") + "\r\n";
}
