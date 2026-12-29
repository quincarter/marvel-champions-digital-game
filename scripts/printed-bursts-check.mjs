/**
 * Measures how surely the game finds the stats printed on the card scans (`packages/client/src/view/printed-burst.ts`,
 * #659), over every scan `pnpm assets:fetch` brought in. Run it after new scans land or the finder changes:
 *
 *   node scripts/printed-bursts-check.mjs [es]
 *
 * It lists the characters it misses, by pack (those keep their badges in play), and the cards that print no stats whose
 * art comes closest to passing for one, against the finder's `LEAST_FOUND`.
 */
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const client = path.join(root, "packages/client");
const sharp = createRequire(path.join(client, "package.json"))("sharp");
const { findPrintedBursts, surestMatch, LEAST_FOUND, READ_BOX, READ_HEIGHT, READ_WIDTH } = await import(
  pathToFileURL(path.join(client, "src/view/printed-burst.ts")).href
);

const locale = process.argv[2];
const scans = path.join(root, locale ? `assets/card-art-locales/${locale}` : "assets/card-art", "bundles/cards");
if (!existsSync(scans)) throw new Error(`no scans in ${scans}: run pnpm assets:fetch first`);

const KIND = { hero: "hero", alter_ego: "alter_ego", ally: "ally", minion: "enemy", villain: "enemy" };
const WITHOUT = new Set(["event", "support", "upgrade", "treachery", "resource"]);
const raw = path.join(root, "packages/content/raw/marvelcdb");
const cards = new Map();
for (const file of readdirSync(raw).filter((name) => name.endsWith(".json")))
  for (const card of JSON.parse(readFileSync(path.join(raw, file), "utf8")).cards)
    if (card.type_code in KIND || WITHOUT.has(card.type_code)) cards.set(card.code, card);
const waiting = [...cards.values()].filter(({ code }) => existsSync(path.join(scans, `${code}.png`)));

const missed = new Map();
const close = [];
let printed = 0;
const readNext = async () => {
  for (let card = waiting.pop(); card; card = waiting.pop()) {
    const { x: left, y: top, width, height } = READ_BOX;
    const pixels = await sharp(path.join(scans, `${card.code}.png`))
      .resize(READ_WIDTH, READ_HEIGHT, { fit: "fill" })
      .ensureAlpha()
      .extract({ left, top, width, height })
      .raw()
      .toBuffer();
    const kind = KIND[card.type_code];
    if (!kind) {
      close.push({
        name: `${card.code} ${card.name}`,
        found: Math.max(surestMatch(pixels, "ally"), surestMatch(pixels, "enemy")),
      });
      continue;
    }
    for (const [stat, at] of Object.entries(findPrintedBursts(pixels, kind))) {
      printed++;
      if (!at) missed.set(card.pack_code, [...(missed.get(card.pack_code) ?? []), `${card.code} ${card.name} ${stat}`]);
    }
  }
};
await Promise.all(Array.from({ length: 12 }, readNext));

const all = [...missed.values()].flat();
console.log(`${printed} printed stats, ${all.length} not found`);
for (const [pack, names] of [...missed].sort()) console.log(`  ${pack}: ${names.join(", ")}`);
close.sort((a, b) => b.found - a.found);
console.log(`${close.length} cards without stats; the closest to passing (${LEAST_FOUND} passes):`);
for (const { name, found } of close.slice(0, 12)) console.log(`  ${found.toFixed(3)} ${name}`);
