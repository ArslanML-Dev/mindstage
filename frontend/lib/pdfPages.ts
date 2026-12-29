import type { PDFPageProxy } from "pdfjs-dist";

export type PageShot = { page: number; blob: Blob };
const MOST = 12, WIDE = 1400, ALL = 2_600_000, PATIENCE = 6_000; // pictures, pixels, bytes and milliseconds
type Tools = typeof import("pdfjs-dist");

/** Is there more on this page than words: a photo, a chart, a table? A few rules and underlines don't count. */
async function hasFigure(page: PDFPageProxy, { OPS }: Tools) {
  const { fnArray, argsArray } = await page.getOperatorList();
  let paths = 0;
  return fnArray.some((fn, i) => {
    const a = argsArray[i];
    if (fn === OPS.paintImageXObject) return a[1] >= 300 && a[2] >= 200;
    if (fn === OPS.shadingFill) return true;
    if (fn === OPS.constructPath && a[0] !== OPS.endPath) paths += (a[1]?.[0]?.length ?? 0) > 60 ? 4 : 1; // a curve is one long path
    return paths >= 8;
  });
}

/** Where to cut a tall page in two so that each half fills the board: the emptiest place near the middle, never through a line. */
function cut(rows: boolean[]) {
  const h = rows.length, mid = h / 2;
  let best = 0, score = -Infinity, from = -1;
  for (let y = Math.round(h * 0.36); y <= h * 0.64; y++) {
    if (rows[y]) { from = -1; continue; }
    if (from < 0) from = y;
    const gap = y - from, at = from + gap / 2, s = Math.min(gap, h * 0.03) * 3 - Math.abs(at - mid) * 0.5;
    if (s > score) { score = s; best = Math.round(at); }
  }
  return best;
}

/** Which rows of the page have something on them, and how far left and right it reaches. */
function inked(c: HTMLCanvasElement) {
  const { data } = c.getContext("2d")!.getImageData(0, 0, c.width, c.height), rows: boolean[] = [];
  let left = c.width, right = 0;
  for (let y = 0; y < c.height; y++) {
    let dark = 0;
    for (let x = 0, i = y * c.width * 4; x < c.width; x += 2, i += 8) if (data[i] + data[i + 1] + data[i + 2] < 690) { dark++; left = Math.min(left, x); right = Math.max(right, x); }
    rows.push(dark > 2);
  }
  return { rows, left, right };
}

/** One piece of a page without its empty margins, so what is on it fills the board. */
function piece(c: HTMLCanvasElement, { rows, left, right }: ReturnType<typeof inked>, top: number, bottom: number) {
  const out = document.createElement("canvas"), pad = 36, y0 = Math.max(top, rows.indexOf(true, top) - pad), y1 = Math.min(bottom, rows.lastIndexOf(true, bottom - 1) + pad);
  const x0 = Math.max(0, left - pad), x1 = Math.min(c.width, right + pad);
  out.width = x1 - x0; out.height = y1 - y0;
  out.getContext("2d")!.drawImage(c, -x0, -y0);
  return out;
}

async function shoot(file: File, shots: PageShot[], stopped: () => boolean, onFirst?: (picture: string) => void) {
  const pdf = await import("pdfjs-dist/legacy/build/pdf.mjs") as unknown as Tools; // 1.8 MB with its worker: only for someone who opens a PDF
  pdf.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/legacy/build/pdf.worker.min.mjs", import.meta.url).toString();
  const job = pdf.getDocument({ data: await file.arrayBuffer(), useWasm: false });
  try {
    const doc = await job.promise, room = Math.min(ALL, 10_600_000 - file.size); // the API takes 11 MB in one go
    let size = 0;
    for (let n = 1; n <= Math.min(doc.numPages, 40) && shots.length < MOST && !stopped(); n++) {
      const page = await doc.getPage(n);
      const wanted = await hasFigure(page, pdf);
      if (wanted || n === 1) {
        const plain = page.getViewport({ scale: 1 }), viewport = page.getViewport({ scale: WIDE / plain.width }), c = document.createElement("canvas");
        c.width = WIDE; c.height = Math.min(4000, Math.round(viewport.height));
        c.getContext("2d", { willReadFrequently: true });
        await page.render({ canvas: c, viewport, background: "#fff" }).promise;
        const ink = inked(c), middle = c.height > WIDE * 1.1 ? cut(ink.rows) : 0, halves = middle ? [[0, middle], [middle, c.height]] : [[0, c.height]];
        if (n === 1 && ink.rows.slice(...halves[0]).includes(true)) onFirst?.(piece(c, ink, halves[0][0], halves[0][1]).toDataURL("image/jpeg", 0.8));
        for (const [top, bottom] of wanted ? halves : []) {
          if (ink.rows.slice(top, bottom).filter(Boolean).length < 20) continue; // an empty half, or a page that could not be drawn
          const blob = await new Promise<Blob | null>((done) => piece(c, ink, top, bottom).toBlob(done, "image/jpeg", 0.85));
          if (!blob || size + blob.size > room || shots.length >= MOST || stopped()) return;
          size += blob.size;
          shots.push({ page: n, blob });
        }
      }
      page.cleanup();
    }
  } finally { void job.destroy(); }
}

/** The pages of a PDF that hold a chart, a table or a photo, exactly as they look. Tall pages come as two halves, large
    enough for the back row. `onFirst` gets page 1 as a picture as soon as it is drawn. Whatever goes wrong or takes too long, the lesson is made without them. */
export async function pdfPages(file: File, onFirst?: (picture: string) => void): Promise<PageShot[]> {
  if (!/\.pdf$/i.test(file.name)) return [];
  const shots: PageShot[] = [];
  let late = false;
  const wait = new Promise<void>((done) => setTimeout(() => { late = true; done(); }, PATIENCE));
  try { await Promise.race([shoot(file, shots, () => late, onFirst), wait]); } catch { /* the server still reads its words */ }
  late = true;
  return [...shots];
}

/** Puts a file of notes into an upload, with its exact pages when it is a PDF. */
export async function addNotes(form: FormData, file: File, onFirst?: (picture: string) => void) {
  form.append("file", file);
  for (const { page, blob } of await pdfPages(file, onFirst)) form.append("shots", blob, `${page}.jpg`);
}
