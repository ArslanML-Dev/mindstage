import { say, SUBJECTS, type Model } from "./models";
import { inkOf } from "./solid";

/** Draws a story-size picture of a model as it stands on screen, then shares it (phones) or downloads it. */
export async function savePoster(model: Model, view: HTMLCanvasElement, hi: boolean) {
  const W = 1080, H = 1920, c = document.createElement("canvas"), x = c.getContext("2d")!;
  const font = getComputedStyle(document.body).fontFamily, sign = getComputedStyle(document.querySelector("h1") ?? document.body).fontFamily, INK = "#14211e";
  c.width = W; c.height = H;
  x.fillStyle = SUBJECTS[model.subject].paper; x.fillRect(0, 0, W, H);
  x.fillStyle = "#22312d"; x.fillRect(0, 0, W, 26); x.fillRect(0, H - 26, W, 26);
  x.strokeStyle = INK; x.lineWidth = 4; x.strokeRect(36, 62, W - 72, H - 124);
  const side = Math.min(view.width, view.height); // the middle of the view, where the model is
  x.drawImage(view, (view.width - side) / 2, (view.height - side) / 2, side, side, -40, 130, W + 80, W + 80);
  const wrap = (text: string, y: number, size: number, weight: number, colour: string, left = 80) => {
    x.font = `${weight} ${size}px ${weight > 600 ? sign : font}`; x.fillStyle = colour;
    let line = "";
    for (const w of [...text.split(" "), "\n"]) { if (w === "\n" || x.measureText(line + w).width > W - left - 80) { x.fillText(line.trim(), left, y); y += size * 1.28; line = ""; } line += `${w} `; }
    return y;
  };
  let y = wrap(say(model.name, hi), 1330, 128, 800, "#a3200f") - 34;
  y = wrap(say(model.line, hi), y, 44, 400, INK) + 26;
  for (const p of model.parts.slice(0, 3)) { if (y > 1730) break; x.fillStyle = inkOf(p.colour); x.beginPath(); x.arc(96, y - 12, 13, 0, 7); x.fill(); y = wrap(say(p.name, hi), y, 40, 600, INK, 134) + 8; }
  x.font = `600 36px ${font}`; x.fillStyle = INK; x.fillText("mindstage-ai.vercel.app", 80, 1830);
  const blob = await new Promise<Blob | null>((done) => c.toBlob(done, "image/jpeg", 0.92));
  if (!blob) return;
  const file = new File([blob], `${model.id}.jpg`, { type: "image/jpeg" });
  if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file] }).catch(() => {}); return; }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = file.name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
}
