/** Short messages at the bottom of the screen. Anything that can be taken back carries an Undo. */
export type Toast = { id: number; text: string; undo?: () => void; bad?: boolean };
let last = 0;
const listeners = new Set<(t: Toast) => void>();
export function toast(text: string, more: { undo?: () => void; bad?: boolean } = {}) { const t = { id: ++last, text, ...more }; listeners.forEach((l) => l(t)); }
export function onToast(l: (t: Toast) => void) { listeners.add(l); return () => { listeners.delete(l); }; }
