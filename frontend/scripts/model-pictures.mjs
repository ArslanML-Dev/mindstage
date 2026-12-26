// Takes the pictures in public/models from the running site: npm run dev, then
//   node scripts/model-pictures.mjs http://localhost:3000 [id ...]
// Needs Playwright with Chromium on the machine; it is not a dependency of the site.
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
const { chromium } = createRequire(import.meta.url)("playwright");
const [, , site = "http://localhost:3000", ...only] = process.argv;
const ids = only.length ? only : ["heart", "cell", "solar", "dna", "earth", "neuron", "eye", "volcano", "atom", "light", "magnet", "salt", "water", "network"];
const cutOpen = ["earth", "volcano", "eye"];
const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
await Promise.all([0, 1, 2].map(async (lane) => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  for (const id of ids.filter((_, i) => i % 3 === lane)) {
    await page.goto(`${site}/explore/${id}`);
    await page.waitForTimeout(1200);
    if (cutOpen.includes(id)) await page.locator("input[type=range]").first().fill("100");
    await page.addStyleTag({ content: `body * { visibility: hidden } .solid > canvas { visibility: visible } .night { visibility: visible; position: fixed; inset: 0; z-index: 99; --gx: 50% !important } .solid { position: fixed !important; left: 0; top: -20px; width: 640px; height: 800px } nextjs-portal { display: none }` });
    await page.waitForTimeout(3600);
    const png = `/tmp/model-${id}.png`;
    await page.screenshot({ path: png, clip: { x: 0, y: 0, width: 640, height: 800 } });
    execFileSync("convert", [png, "-quality", "82", `public/models/${id}.webp`]);
  }
}));
await browser.close();
