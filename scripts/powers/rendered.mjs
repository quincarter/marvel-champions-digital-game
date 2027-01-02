/** What each power's sheets were last rendered for: a change to its timing or its marks cannot leave them behind. */
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { CLIPS, frameTimes, powerAfterMs, sheetsOf } from "../../packages/client/src/view/power-clips.ts";

export const RENDERED = fileURLToPath(new URL("rendered.json", import.meta.url));

const sheets = (name) => sheetsOf(name).map(({ name: file, layer, share }) => [file, layer, share]);
/** All that `render.mjs` takes from `CLIPS` for one power, as a few letters. */
export const madeFor = (name) =>
  createHash("sha256")
    .update(JSON.stringify([frameTimes(name), powerAfterMs(name), sheets(name), CLIPS[name].prints !== undefined]))
    .digest("hex")
    .slice(0, 12);
