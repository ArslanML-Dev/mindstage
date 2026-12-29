// Takes the pictures in public/models from the running site: npm run dev, then
//   node scripts/model-pictures.mjs http://localhost:3000 [id ...]
// Needs Playwright with Chromium on the machine; it is not a dependency of the site.
import { writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
const { chromium } = createRequire(import.meta.url)("playwright");
const [, , site = "http://localhost:3000", ...only] = process.argv;
const ids = only.length ? only : ["heart", "cell", "solar", "dna", "earth", "neuron", "eye", "volcano", "atom", "light", "magnet", "salt", "water", "network"];
const cutOpen = ["earth", "volcano"];
const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
await Promise.all([0, 1].map(async (lane) => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, reducedMotion: "reduce" });
  for (const id of ids.filter((_, i) => i % 2 === lane)) {
    await page.goto(`${site}/explore/${id}`);
    await page.waitForTimeout(3000);
    if (cutOpen.includes(id)) await page.locator("input[type=range]").first().fill("100");
    // the canvas alone, so the picture has no paper of its own
    await page.addStyleTag({ content: ".solid { position: fixed !important; left: 0; top: 0; width: 640px !important; height: 640px !important; min-height: 0 !important }" });
    await page.waitForTimeout(6000);
    const data = await page.evaluate(() => document.querySelector(".solid > canvas").toDataURL("image/png"));
    const png = `/tmp/model-${id}.png`;
    writeFileSync(png, Buffer.from(data.split(",")[1], "base64"));
    execFileSync("convert", [png, "-trim", "+repage", "-resize", "600x600", "-gravity", "center", "-background", "none", "-extent", "640x640", "-quality", "82", `public/models/${id}.webp`]);
  }
}));
await browser.close();
