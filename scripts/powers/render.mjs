/**
 * Renders the powers' sheets (`art/powers/`) from `effects.js` and the cut-outs of `cut.py`, laid out as
 * `packages/client/src/view/power-clips.ts` reads them.
 *
 *   python scripts/powers/cut.py
 *   node scripts/powers/render.mjs [names, thor,storm]
 *   node scripts/powers/render.mjs --look [names]
 *   node scripts/powers/render.mjs --put <names>
 *   node scripts/powers/render.mjs --stale
 *
 * `--look` only takes one picture of a few moments, to `.media/powers/look/`: quick, and of a power with no clip yet
 * too. Without a name it shows the ready-made moves (`moves.js`). `--stale` names the powers that are drawn another way
 * than when their sheets were rendered, such as after a change to a part that several share or to a cut-out.
 *
 * An effect has up to three layers: `over` (the figure and its power), `sky` (weather over the whole table) and
 * `mat` and `card` (the marks it leaves). It can say how far in from the frame's edge a layer fades out (`fade`,
 * `skyFade`, `marksFade`, in the canvas's pixels) and how hard it is compressed (`quality`: the busiest lose nothing to
 * see at 0.62).
 *
 * Each frame is drawn over black and over white, and what the two differ by is how see-through it is. The sheets go to
 * `.media/powers/`; `--put` also takes them to `art/powers/` (the game here) and `incoming/art/powers/` (the pull
 * request), and notes in `rendered.json` what each was made for, which `render.test.mjs` holds against
 * the powers as they are.
 */
import fs from "node:fs/promises";
import http from "node:http";
import path from "node:path";
import { parseArgs } from "node:util";
import {
  CLIPS,
  FRAMES,
  frameTimes,
  HIT,
  powerAfterMs,
  powerHoldsMs,
  sheetsOf,
  SHEET,
} from "../../packages/client/src/view/power-clips.ts";
import { launch } from "../lib/table-shots.mjs";
import { layoutOf, mark, reached, RENDERED } from "./rendered.mjs";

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
  const { c, x, W, H, G, FX3, frame: now, loadArt } = await import("/effects.js");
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
  /** How many solid pixels run into each side of the frame, and in which frames. */
  const cut = {};
  for (const [frame, t] of times.entries()) {
    now.gap = t - (times[frame - 1] ?? t - 18);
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
      if (layer !== "sky" && edge < 8 && through < 25) {
        const side = edge === px ? "left" : edge === py ? "top" : edge === H - 1 - py ? "bottom" : "right";
        const found = (cut[side] ??= { pixels: 0, from: frame, to: frame });
        found.pixels += 1;
        found.to = frame;
      }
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

/** In the page: a few moments of each effect over a plain table, with the two cards it goes between. */
async function look({ names, turned }) {
  const { c, x, W, H, G, F, FX3, SAMPLES, frame, loadArt } = await import("/effects.js");
  const meta = await fetch("/cut/meta.json").then((reply) => reply.json());
  await loadArt("", Object.keys(meta));
  const times = [-430, -300, -180, -80, 0, 60, 160, 300, 520, 800];
  const effects = names.length > 0 ? FX3 : SAMPLES;
  const wanted = names.length > 0 ? names : Object.keys(SAMPLES);
  const canvas = new OffscreenCanvas(5 * W * 0.4, wanted.length * 2 * H * 0.4);
  const pen = canvas.getContext("2d");
  pen.imageSmoothingQuality = "high";
  frame.gap = 40;
  for (const [row, name] of wanted.entries()) {
    if (!effects[name]) throw new Error(`no such power: ${name}`);
    for (const [i, t] of times.entries()) {
      x.setTransform(1, 0, 0, 1, 0, 0);
      x.globalAlpha = 1;
      x.fillStyle = "#3b4356";
      x.fillRect(0, 0, W, H);
      effects[name].mat?.(t);
      x.fillStyle = "#77809a";
      for (const at of [F, G]) x.fillRect(at.x - 104, at.y - 145, 208, 290);
      // Only on the card, as in the game
      x.save();
      x.beginPath();
      if (turned.includes(name)) x.arc(G.x, G.y, Math.hypot(208, 290) / 2 / 0.7, 0, Math.PI * 2);
      else x.rect(G.x - 104, G.y - 145, 208, 290);
      x.clip();
      effects[name].card?.(t);
      x.restore();
      effects[name].sky?.(t);
      effects[name].over(t);
      const left = (i % 5) * W * 0.4;
      const top = (row * 2 + Math.floor(i / 5)) * H * 0.4;
      pen.drawImage(c, left, top, W * 0.4, H * 0.4);
      pen.fillStyle = "#fff";
      pen.font = "15px sans-serif";
      pen.fillText(`${i === 0 ? `${name}  ` : ""}${t}`, left + 8, top + 20);
    }
  }
  const bytes = new Uint8Array(await (await canvas.convertToBlob({ type: "image/jpeg", quality: 0.9 })).arrayBuffer());
  return btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join(""));
}

/**
 * In the page: all that is drawn for a power, frame by frame, without drawing it, with the pixels of the cut-outs it
 * uses (not their files, which another version of Pillow packs differently).
 */
async function trace({ name, times }) {
  const { FX3, LIBRARY, AROUND, drawn, frame, loadArt } = await import("/effects.js");
  window.meta ??= await fetch("/cut/meta.json").then((reply) => reply.json());
  await loadArt("", []);
  drawn.to = [];
  const effect = FX3[name];
  for (const [i, t] of times.entries()) {
    frame.gap = t - (times[i - 1] ?? t - 18);
    for (const layer of ["over", "sky", "mat", "card"]) {
      drawn.to.push(layer);
      effect[layer]?.(t);
    }
  }
  const arts = [...new Set(drawn.to.flatMap(([, , options]) => options?.art ?? []))].sort();
  const round = (_, value) => (typeof value === "number" ? Number(value.toFixed(4)) : value);
  const text = JSON.stringify([effect, drawn.to, arts.map((art) => window.meta[art])], round);
  drawn.to = null;
  window.pixels ??= {};
  for (const art of arts) {
    if (window.pixels[art]) continue;
    const picture = await createImageBitmap(await (await fetch(`/cut/${art}.png`)).blob());
    const pen = new OffscreenCanvas(picture.width, picture.height).getContext("2d");
    pen.drawImage(picture, 0, 0);
    const { data } = pen.getImageData(0, 0, picture.width, picture.height);
    window.pixels[art] = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", data))).join();
  }
  return { text: text + AROUND, library: LIBRARY, pixels: arts.map((art) => window.pixels[art]) };
}

/** What a power is drawn from now, as `rendered.json` has it. */
async function drawingOf(page, name) {
  const { text, library, pixels } = await page.evaluate(trace, { name, times: frameTimes(name) });
  const code = text.replaceAll("\\n", " ");
  // Without its spaces: lines broken elsewhere draw the same
  const parts = [code, ...reached(library, code), renderLayer.toString().replace(/\/\/.*$/gm, "")];
  return mark(...parts.map((part) => part.replace(/\s/g, "")), ...pixels);
}

const { values: flags, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    look: { type: "boolean", default: false },
    put: { type: "boolean", default: false },
    stale: { type: "boolean", default: false },
  },
});
if (positionals.length > 1) throw new Error("name the powers with commas and no spaces: thor,storm");
if (Number(flags.look) + Number(flags.put) + Number(flags.stale) > 1)
  throw new Error("--look and --stale only look: one of --look, --stale and --put at a time");
const [named] = positionals;
const browser = await launch();
try {
  const first = await browser.newPage();
  await first.goto(origin);
  const { names, hit, ratio } = await first.evaluate(async () => {
    const { FX3, G, W, H } = await import("/effects.js");
    return { names: Object.keys(FX3), hit: { x: G.x / W, y: G.y / H }, ratio: H / W };
  });
  // The sheets' layout says where the hit is: the effects have to agree.
  if (Math.hypot(hit.x - HIT.x / SHEET.frameWidth, hit.y * ratio - HIT.y / SHEET.frameWidth) > 0.001)
    throw new Error("effects.js and power-clips.ts put the hit in different places");
  const wanted = named?.split(",") ?? (flags.look ? [] : names);
  const unknown = wanted.filter((name) => !names.includes(name));
  if (unknown.length > 0) throw new Error(`no such power: ${unknown.join(", ")} (there are ${names.join(", ")})`);
  if (flags.look) {
    const page = await browser.newPage();
    await page.goto(origin);
    const turned = wanted.filter((name) => CLIPS[name]?.prints !== undefined);
    const picture = path.join(out, "look", `${(named ?? "moves").slice(0, 80)}.jpg`);
    await fs.mkdir(path.dirname(picture), { recursive: true });
    await fs.writeFile(picture, Buffer.from(await page.evaluate(look, { names: wanted, turned }), "base64"));
    console.log(path.relative(root, picture));
    wanted.length = 0;
  }
  if (flags.stale) {
    const rendered = JSON.parse(await fs.readFile(RENDERED, "utf8"));
    const page = await browser.newPage();
    await page.goto(origin);
    const stale = [];
    // One that is still being made has no clip yet
    for (const name of wanted.filter((each) => each in CLIPS))
      if (rendered[name]?.drawing !== (await drawingOf(page, name))) stale.push(name);
    console.log(stale.length > 0 ? `to render again: ${stale.join(",")}` : "every sheet is as it is drawn now");
    process.exitCode = stale.length > 0 ? 1 : 0;
    wanted.length = 0;
  }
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
        const cut = Object.entries(made.cut).map(
          ([side, { pixels, from, to }]) => `, ${pixels} solid pixels cut off at the ${side} in frames ${from}-${to}`,
        );
        console.log(`${file} ${Math.round(bytes.length / 1024)} KB${cut.join("")}`);
      }
    }
  };
  await Promise.all(Array.from({ length: 4 }, worker));
  if (wanted.length > 0) {
    // For `check.py`: where the frames are, and what is hit in each, as shares of one
    const card = { width: 208 / 1100, height: 290 / 730 };
    // And the first frame after a beaten card has left: 560 ms after the hit, or when the clip says
    const left = (name) => frameTimes(name).findIndex((t) => t > Math.max(560, powerHoldsMs(name)));
    const gone = Object.fromEntries(Object.keys(CLIPS).map((name) => [name, left(name)]));
    // And the first in which its marks fade, in the last 150 ms of a card that leaves 620 ms after an ordinary blow
    const fading = (name) => frameTimes(name).findIndex((t) => t > Math.max(620, powerHoldsMs(name)) - 150);
    const fades = Object.fromEntries(Object.keys(CLIPS).map((name) => [name, fading(name)]));
    const layout = { frames: FRAMES, columns: SHEET.columns, hit: [hit.x, hit.y], card, gone, fades };
    await fs.writeFile(path.join(out, "layout.json"), JSON.stringify(layout));
  }
  if (flags.put && wanted.length > 0) {
    const rendered = JSON.parse(await fs.readFile(RENDERED, "utf8"));
    for (const name of wanted) {
      for (const { name: sheet } of sheetsOf(name))
        for (const folder of ["art/powers", "incoming/art/powers"]) {
          await fs.mkdir(path.join(root, folder), { recursive: true });
          await fs.copyFile(path.join(out, `${sheet}.webp`), path.join(root, folder, `${sheet}.webp`));
        }
      rendered[name] = { layout: layoutOf(name), drawing: await drawingOf(first, name) };
    }
    const sorted = Object.fromEntries(Object.entries(rendered).sort(([a], [b]) => (a < b ? -1 : 1)));
    await fs.writeFile(RENDERED, `${JSON.stringify(sorted, null, 2)}\n`);
  }
} finally {
  await browser.close();
  server.close();
}
