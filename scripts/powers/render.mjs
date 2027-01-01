/**
 * Renders the powers' sheets (`art/powers/`) from `effects.js` and the cut-outs of `cut.py`, laid out as
 * `packages/client/src/view/power-clips.ts` reads them.
 *
 *   python scripts/powers/cut.py
 *   node scripts/powers/render.mjs [names, thor,storm]
 *
 * Each frame is drawn over black and over white, and what the two differ by is how see-through it is. The sheets go to
 * `.media/powers/`; copy them to `incoming/art/powers/` for a pull request.
 */
import fs from "node:fs/promises";
import http from "node:http";
import path from "node:path";
import { FRAME_TIMES, HIT, MARKS_SHARE, SHEET } from "../../packages/client/src/view/power-clips.ts";
import { launch } from "../lib/table-shots.mjs";

const root = path.resolve(import.meta.dirname, "../..");
const out = path.join(root, ".media/powers");
/** What an effect is called where that is not its sheet's name. */
const SHEET_NAME = { kick: "spider-man-kick" };
/** How far in from the frame's edge a power fades out, in the canvas's pixels; what fills the sky needs more. */
const FADE = { storm: 190, thor: 130 };
/** The busiest compress to a third less with no loss to see. */
const QUALITY = { storm: 0.62, "she-hulk": 0.62, thor: 0.62, magneto: 0.62 };

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".png": "image/png" };
const server = http.createServer(async (request, response) => {
  const url = new URL(request.url, "http://localhost").pathname;
  const file = url.startsWith("/cut/")
    ? path.join(out, "cut", path.basename(url))
    : path.join(import.meta.dirname, "effects.js");
  response.setHeader("content-type", url === "/" ? TYPES[".html"] : (TYPES[path.extname(file)] ?? "text/plain"));
  if (url === "/") return response.end("<!doctype html>");
  try {
    response.end(await fs.readFile(file));
  } catch {
    response.writeHead(404).end();
  }
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const origin = `http://127.0.0.1:${server.address().port}`;
await fs.mkdir(out, { recursive: true });

/** In the page: one layer of an effect as a WebP sheet, and whether solid paint reaches the edge of a frame. */
async function renderLayer({ name, layer, times, sheet, share, fade, quality }) {
  const { c, x, W, H, G, FX3, loadArt } = await import("/effects.js");
  window.loaded ??= fetch("/cut/meta.json")
    .then((reply) => reply.json())
    .then((meta) => loadArt("", Object.keys(meta)));
  await window.loaded;
  const effect = FX3[name];
  const card = { x: G.x - 104, y: G.y - 145, width: 208, height: 290 };
  const shot = (background, t) => {
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.globalAlpha = 1;
    x.fillStyle = background;
    x.fillRect(0, 0, W, H);
    x.save();
    if (layer === "over") effect.over(t);
    else {
      // The table's marks lie round the card, its own only on it.
      effect.mat?.(t);
      if (effect.mat) x.fillRect(card.x, card.y, card.width, card.height);
      if (effect.card) {
        const before = new OffscreenCanvas(W, H);
        before.getContext("2d").drawImage(c, 0, 0);
        effect.card(t);
        const after = new OffscreenCanvas(W, H);
        after.getContext("2d").drawImage(c, 0, 0);
        x.drawImage(before, 0, 0);
        x.beginPath();
        x.rect(card.x, card.y, card.width, card.height);
        x.clip();
        x.drawImage(after, 0, 0);
      }
    }
    x.restore();
    return x.getImageData(0, 0, W, H).data;
  };
  const width = sheet.frameWidth * share;
  const height = sheet.frameHeight * share;
  const canvas = new OffscreenCanvas(sheet.columns * width, Math.ceil(times.length / sheet.columns) * height);
  const pen = canvas.getContext("2d");
  pen.imageSmoothingQuality = "high";
  let empty = true;
  let cut = 0;
  for (const [frame, t] of times.entries()) {
    const black = shot("#000", t);
    const white = shot("#fff", t);
    const image = new ImageData(W, H);
    for (let i = 0; i < black.length; i += 4) {
      const through = Math.min(white[i] - black[i], white[i + 1] - black[i + 1], white[i + 2] - black[i + 2]);
      const alpha = Math.max(255 - through, black[i], black[i + 1], black[i + 2]);
      if (alpha < 5) continue;
      empty = false;
      const px = (i / 4) % W;
      const py = Math.floor(i / 4 / W);
      const edge = Math.min(px, W - 1 - px, py, H - 1 - py);
      // Nothing solid may run out of the frame: it would be cut off over the open table.
      if (edge < 8 && through < 25) cut += 1;
      const shown = Math.min(1, edge / fade) * Math.min(1, (1108 - t) / 210);
      for (let k = 0; k < 3; k += 1) image.data[i + k] = (black[i + k] * 255) / alpha;
      image.data[i + 3] = alpha * shown * (2 - shown);
    }
    const column = frame % sheet.columns;
    const row = Math.floor(frame / sheet.columns);
    pen.drawImage(await createImageBitmap(image), column * width, row * height, width, height);
  }
  if (empty) return null;
  const blob = await canvas.convertToBlob({ type: "image/webp", quality });
  const url = await new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.readAsDataURL(blob);
  });
  return { data: url.slice(url.indexOf(",") + 1), cut };
}

const browser = await launch();
try {
  const first = await browser.newPage();
  await first.goto(origin);
  const { names, hit } = await first.evaluate(async () => {
    const { FX3, G, W } = await import("/effects.js");
    return { names: Object.keys(FX3), hit: { x: G.x / W, y: G.y / W } };
  });
  await first.close();
  // The sheets' layout says where the hit is: the effects have to agree.
  if (Math.hypot(hit.x - HIT.x / SHEET.frameWidth, hit.y - HIT.y / SHEET.frameWidth) > 0.001)
    throw new Error("effects.js and power-clips.ts put the hit in different places");
  const wanted = process.argv[2]?.split(",") ?? names;
  const unknown = wanted.filter((name) => !names.includes(name));
  if (unknown.length > 0) throw new Error(`no such power: ${unknown.join(", ")} (there are ${names.join(", ")})`);
  const queue = [...wanted];
  const worker = async () => {
    const page = await browser.newPage();
    await page.goto(origin);
    for (let name = queue.shift(); name; name = queue.shift()) {
      for (const [layer, share] of [
        ["over", 1],
        ["marks", MARKS_SHARE],
      ]) {
        const made = await page.evaluate(renderLayer, {
          name,
          layer,
          times: FRAME_TIMES,
          sheet: SHEET,
          share,
          fade: FADE[name] ?? 70,
          quality: QUALITY[name] ?? 0.78,
        });
        if (!made) continue;
        const file = `${SHEET_NAME[name] ?? name}${layer === "marks" ? "-marks" : ""}.webp`;
        const bytes = Buffer.from(made.data, "base64");
        await fs.writeFile(path.join(out, file), bytes);
        console.log(
          `${file} ${Math.round(bytes.length / 1024)} KB${made.cut > 0 ? `, ${made.cut} solid pixels cut off` : ""}`,
        );
      }
    }
  };
  await Promise.all(Array.from({ length: 4 }, worker));
} finally {
  await browser.close();
  server.close();
}
