/**
 * Makes the table animations' sound effects from their recipes (`scripts/sfx/`) and writes them as MP3s.
 * Needs ffmpeg on the PATH, which encodes them and reads the hand refill the card sounds are cut from.
 *
 * Usage: node scripts/make-sfx.mjs [--out <folder>] [name ...]
 *   Writes to packages/client/src/audio/sfx/animations unless --out names another folder; no names makes them all.
 */
import { spawnSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { SPECIAL_RECIPES } from "./sfx/special-cards.mjs";
import { RECIPES } from "./sfx/table-animations.mjs";
import { wav } from "./sfx/synth.mjs";

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    out: {
      type: "string",
      default: fileURLToPath(new URL("../packages/client/src/audio/sfx/animations", import.meta.url)),
    },
  },
});
mkdirSync(values.out, { recursive: true });

function write(name, recipe) {
  const files = recipe.files ?? 1;
  for (let take = 1; take <= files; take++) {
    const file = join(values.out, `${name}${files > 1 ? `-${take}` : ""}.mp3`);
    const input = wav(recipe.make(1000 + take * 97, take - 1).finish(recipe.level));
    const args = ["-v", "error", "-y", "-i", "-", "-codec:a", "libmp3lame", "-b:a", "96k", "-map_metadata", "-1", file];
    const { status, stderr, error } = spawnSync("ffmpeg", args, { input });
    if (status !== 0) throw new Error(`${file}: ${error?.message ?? stderr}`);
    console.log(file);
  }
}

const recipes = { ...RECIPES, ...SPECIAL_RECIPES };
const names = positionals.length > 0 ? positionals : Object.keys(recipes);
const unknown = names.filter((name) => !Object.hasOwn(recipes, name));
if (unknown.length > 0) throw new Error(`No recipe for ${unknown.join(", ")}`);
for (const name of names) write(name, recipes[name]);
