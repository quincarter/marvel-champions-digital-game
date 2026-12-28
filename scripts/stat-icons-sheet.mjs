/**
 * Bakes the stat and resource icons (packages/client/src/art/stat-icons/svg, drawn by bluefireF5ran for #659) into one
 * sheet, so the table draws them all from one texture. Run it after changing an SVG:
 *
 *   node scripts/stat-icons-sheet.mjs
 */
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../packages/client");
const sharp = createRequire(path.join(root, "package.json"))("sharp");
const home = path.join(root, "src/art/stat-icons");

const SHEET = { width: 2048, height: 1024 };
/** Clear pixels round each picture, so one drawn at an eighth of this size still picks up nothing of its neighbour. */
const GAP = 16;
/** Drawn no larger than this on a 4K screen; the SVGs hold 292x211 and 256x256. */
const BURST = { width: 196, height: 142 };
const TILE = { width: 124, height: 124 };
/** One, two or three damage icons in a row, each picture as wide as they are together. */
const DAMAGE_HEIGHT = 60;

const svg = (folder, name) => readFileSync(path.join(home, "svg", folder, `${name}.svg`), "utf8");
const names = (folder) =>
  readdirSync(path.join(home, "svg", folder))
    .filter((file) => file.endsWith(".svg"))
    .map((file) => file.slice(0, -4))
    .sort((a, b) => a.localeCompare(b, "en", { numeric: true }));

/** As wide as the picture's own box makes it at `height`. */
function sized(source, height) {
  const [, width, tall] = /viewBox="0 0 (\d+) (\d+)"/.exec(source).map(Number);
  return { width: Math.round((width * height) / tall), height };
}

/** What lies behind the printed resource in a "double" picture: its first group, moved into a tile's own box. */
function behind(source) {
  const start = source.indexOf('<g transform="translate(198 28)">');
  if (start < 0) throw new Error("a double picture without its back tile");
  let depth = 0;
  for (const tag of source.slice(start).matchAll(/<g\b|<\/g>/g)) {
    depth += tag[0] === "</g>" ? -1 : 1;
    if (depth > 0) continue;
    const inner = source.slice(start, start + tag.index).replace('<g transform="translate(198 28)">', "");
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">${inner}</svg>`;
  }
  throw new Error("unclosed group");
}

const pictures = [
  ...["inlay", "inlay-bright", "burst", "number", "number-star"].flatMap((folder) =>
    names(folder).map((name) => ({ name: `${folder}/${name}`, source: svg(folder, name), size: BURST })),
  ),
  ...names("resource").map((name) => ({ name: `resource/${name}`, source: svg("resource", name), size: TILE })),
  ...names("double").map((name) => ({ name: `double/${name}`, source: behind(svg("double", name)), size: TILE })),
  ...names("consequential").map((name) => {
    const source = svg("consequential", name);
    return { name: `consequential/${name}`, source, size: sized(source, DAMAGE_HEIGHT) };
  }),
];

const frames = {};
const layers = [];
let x = GAP;
let y = GAP;
let row = 0;
for (const { name, source, size } of pictures) {
  if (row !== 0 && (x + size.width + GAP > SHEET.width || row !== size.height)) {
    x = GAP;
    y += row + GAP;
  }
  row = size.height;
  if (y + size.height + GAP > SHEET.height) throw new Error(`the sheet is full at ${name}`);
  const input = await sharp(Buffer.from(source), { density: 288 })
    .resize({ ...size, fit: "fill" })
    .png()
    .toBuffer();
  layers.push({ input, left: x, top: y });
  frames[name] = [x, y, size.width, size.height];
  x += size.width + GAP;
}

await sharp({ create: { ...SHEET, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
  .composite(layers)
  .webp({ quality: 90, alphaQuality: 95, effort: 6 })
  .toFile(path.join(home, "sheet.webp"));
writeFileSync(
  path.join(home, "frames.ts"),
  `/** Where each picture lies in \`sheet.webp\`: x, y, width, height. Written by \`scripts/stat-icons-sheet.mjs\`. */
export const STAT_ICON_FRAMES = {
${Object.entries(frames)
  .map(([name, at]) => `  "${name}": [${at.join(", ")}],`)
  .join("\n")}
} as const satisfies Readonly<Record<string, readonly [number, number, number, number]>>;

export type StatIconFrame = keyof typeof STAT_ICON_FRAMES;
`,
);
console.log(`${pictures.length} pictures, down to y ${y + row}`);
