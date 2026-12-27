/**
 * Makes the table animations' sound effects from their recipes (`scripts/sfx/`) and writes them as
 * MP3s. Needs ffmpeg on the PATH, which encodes them and reads the hand refill the card sounds are cut from.
 *
 * Usage: node scripts/make-sfx.mjs [--out <folder>] [name ...]
 *   Writes to packages/client/src/audio/sfx/animations unless --out names another folder; no names makes them all.
 */
import { spawnSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { SPECIAL_RECIPES } from "./sfx/special-cards.mjs";
import { OPTIONS, RECIPES } from "./sfx/table-animations.mjs";
import { wav } from "./sfx/synth.mjs";

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    out: { type: "string", default: "packages/client/src/audio/sfx/animations" },
    options: { type: "boolean" },
  },
});
mkdirSync(values.out, { recursive: true });

function write(name, recipe) {
  const files = recipe.files ?? 1;
  for (let take = 1; take <= files; take++) {
    const file = join(values.out, `${name}${files > 1 ? `-${take}` : ""}.mp3`);
    const input = wav(recipe.make(1000 + take * 97).finish(recipe.level));
    const args = ["-v", "error", "-y", "-i", "-", "-codec:a", "libmp3lame", "-b:a", "96k", "-map_metadata", "-1", file];
    const { status, stderr, error } = spawnSync("ffmpeg", args, { input });
    if (status !== 0) throw new Error(`${file}: ${error?.message ?? stderr}`);
    console.log(file);
  }
}

const wanted = (name) => positionals.length === 0 || positionals.includes(name);
for (const [name, recipe] of Object.entries({ ...RECIPES, ...SPECIAL_RECIPES })) if (wanted(name)) write(name, recipe);
if (values.options) for (const [name, recipe] of Object.entries(OPTIONS)) if (wanted(name)) write(`${name}--b`, recipe);
