/** Who a lesson, a plan or a hint is for. The values are the ones the API accepts (backend/app/study.py). */
export type Level = "" | "3-5" | "6-8" | "9-10" | "11-12" | "college" | "work";
export const LEVELS: [Level, string][] = [["3-5", "Class 3 to 5"], ["6-8", "Class 6 to 8"], ["9-10", "Class 9 and 10"], ["11-12", "Class 11 and 12"], ["college", "College"], ["work", "Professional"]];
export const asLevel = (v: string | null): Level => LEVELS.find(([id]) => id === v)?.[0] ?? "";

const KEY = "mindstage-level";
export const keptLevel = (): Level => { try { return asLevel(localStorage.getItem(KEY)); } catch { return ""; } };
export const keepLevel = (level: Level) => { try { localStorage.setItem(KEY, level); } catch { /* storage blocked */ } };
