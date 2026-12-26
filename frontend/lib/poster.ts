import { say, SUBJECTS, type Model } from "./models";

/** Draws a story-size picture of a model as it stands on screen, then shares it (phones) or downloads it. */
export async function savePoster(model: Model, view: HTMLCanvasElement, hi: boolean) {
  const W = 1080, H = 1920, c = document.createElement("canvas"), x = c.getContext("2d")!;
  const sky = SUBJECTS[model.subject], font = getComputedStyle(document.body).fontFamily;
  c.width = W; c.height = H;
  const glow = x.createRadialGradient(W / 2, 700, 40, W / 2, 700, 900);
  glow.addColorStop(0, sky.glow); glow.addColorStop(1, sky.sky);
  x.fillStyle = glow; x.fillRect(0, 0, W, H);
  const side = Math.min(view.width, view.height); // the middle of the view, where the model is
  x.drawImage(view, (view.width - side) / 2, (view.height - side) / 2, side, side, -40, 130, W + 80, W + 80);
  const wrap = (text: string, y: number, size: number, weight: number, colour: string, left = 80) => {
    x.font = `${weight} ${size}px ${font}`; x.fillStyle = colour;
    let line = "";
    for (const w of [...text.split(" "), "\n"]) { if (w === "\n" || x.measureText(line + w).width > W - left - 80) { x.fillText(line.trim(), left, y); y += size * 1.28; line = ""; } line += `${w} `; }
    return y;
  };
  let y = wrap(say(model.name, hi), 1330, 104, 600, "#fff") - 34;
  y = wrap(say(model.line, hi), y, 44, 400, "#ffffffcc") + 26;
  for (const p of model.parts.slice(0, 3)) { if (y > 1740) break; x.fillStyle = p.colour; x.beginPath(); x.arc(96, y - 12, 13, 0, 7); x.fill(); y = wrap(say(p.name, hi), y, 40, 600, "#fff", 134) + 8; }
  x.font = `600 36px ${font}`; x.fillStyle = "#ffffffb0"; x.fillText("mindstage-ai.vercel.app", 80, 1856);
  const blob = await new Promise<Blob | null>((done) => c.toBlob(done, "image/jpeg", 0.92));
  if (!blob) return;
  const file = new File([blob], `${model.id}.jpg`, { type: "image/jpeg" });
  if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file] }).catch(() => {}); return; }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = file.name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
}
