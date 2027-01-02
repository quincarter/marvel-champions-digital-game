/**
 * Renders the powers' sheets (`art/powers/`) from `effects.js` and the cut-outs of `cut.py`, laid out as
 * `packages/client/src/view/power-clips.ts` reads them.
 *
 *   python scripts/powers/cut.py
 *   node scripts/powers/render.mjs [names, thor,storm]
 *
 * An effect has up to three layers: `over` (the figure and its power), `sky` (weather over the whole table) and
 * `mat` and `card` (the marks it leaves). It can say how far in from the frame's edge a layer fades out (`fade`,
 * `skyFade`, `marksFade`, in the canvas's pixels) and how hard it is compressed (`quality`: the busiest lose nothing to
 * see at 0.62).
 *
 * Each frame is drawn over black and over white, and what the two differ by is how see-through it is. The sheets go to
 * `.media/powers/`; copy them to `incoming/art/powers/` for a pull request.
 */
import fs from "node:fs/promises";
import http from "node:http";
import path from "node:path";
import { CLIPS, frameTimes, HIT, powerAfterMs, sheetsOf, SHEET } from "../../packages/client/src/view/power-clips.ts";
import { launch } from "../lib/table-shots.mjs";

const root = path.resolve(import.meta.dirname, "../..");
const out = path.join(root, ".media/powers");
/** Only a WebP's picture and transparency: the Linux app has drawn files with a colour profile blank. */
function withoutProfile(webp) {
  const chunks = [];
  for (let at = 12; at + 8 <= webp.length;) {
    const end = at + 8 + webp.readUInt32LE(at + 4);
    const padded = end + (end % 2);
    if (["VP8X", "VP8 ", "VP8L", "ALPH"].includes(webp.toString("latin1", at, at + 4)))
      chunks.push(Buffer.from(webp.subarray(at, padded)));
    at = padded;
  }
  // Transparency is the one feature left to announce.
  if (chunks[0]?.toString("latin1", 0, 4) === "VP8X") chunks[0][8] &= 0x10;
  const body = Buffer.concat(chunks);
  const head = Buffer.from(webp.subarray(0, 12));
  head.writeUInt32LE(body.length + 4, 4);
  return Buffer.concat([head, body]);
}

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".png": "image/png" };
const server = http.createServer(async (request, response) => {
  const url = new URL(request.url, "http://localhost").pathname;
  const file = url.startsWith("/cut/")
    ? path.join(out, "cut", path.basename(url))
    : path.join(import.meta.dirname, path.basename(url) || "effects.js");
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
async function renderLayer({ name, layer, times, after, sheet, share, turned }) {
  const { c, x, W, H, G, FX3, loadArt } = await import("/effects.js");
  window.loaded ??= fetch("/cut/meta.json")
    .then((reply) => reply.json())
    .then((meta) => loadArt("", Object.keys(meta)));
  await window.loaded;
  const effect = FX3[name];
  const fade = { over: effect.fade, sky: effect.skyFade, marks: effect.marksFade }[layer] ?? 70;
  const card = { x: G.x - 104, y: G.y - 145, width: 208, height: 290 };
  const shot = (background, t) => {
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.globalAlpha = 1;
    x.fillStyle = background;
    x.fillRect(0, 0, W, H);
    x.save();
    if (layer === "over") effect.over(t);
    else if (layer === "sky") effect.sky?.(t);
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
        // One that is turned is cut off at the card's edges on the table: what may lie within those, from close by.
        if (turned) x.arc(G.x, G.y, Math.hypot(card.width, card.height) / 2 / 0.7, 0, Math.PI * 2);
        else x.rect(card.x, card.y, card.width, card.height);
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
      if (layer !== "sky" && edge < 8 && through < 25) cut += 1;
      const shown = Math.min(1, edge / fade) * Math.min(1, (after + 8 - t) / 210);
      for (let k = 0; k < 3; k += 1) image.data[i + k] = (black[i + k] * 255) / alpha;
      image.data[i + 3] = alpha * shown * (2 - shown);
    }
    const column = frame % sheet.columns;
    const row = Math.floor(frame / sheet.columns);
    pen.drawImage(await createImageBitmap(image), column * width, row * height, width, height);
  }
  if (empty) return null;
  const blob = await canvas.convertToBlob({ type: "image/webp", quality: effect.quality ?? 0.78 });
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
      if (!(name in CLIPS)) throw new Error(`${name} is not in CLIPS (power-clips.ts)`);
      const sheets = new Map(sheetsOf(name).map(({ layer, ...sheet }) => [layer, sheet]));
      for (const layer of ["over", "sky", "marks"]) {
        const { name: sheetName, share } = sheets.get(layer) ?? { share: 0.1 };
        const made = await page.evaluate(renderLayer, {
          name,
          layer,
          times: frameTimes(name),
          after: powerAfterMs(name),
          sheet: SHEET,
          share,
          turned: CLIPS[name].prints !== undefined,
        });
        if ((made !== null) !== sheets.has(layer)) throw new Error(`${name}: CLIPS is wrong about its ${layer}`);
        if (!made) continue;
        const file = `${sheetName}.webp`;
        const bytes = withoutProfile(Buffer.from(made.data, "base64"));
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
