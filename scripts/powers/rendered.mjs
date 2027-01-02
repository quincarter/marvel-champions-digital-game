/**
 * What each power's sheets were last rendered from, in `rendered.json`, so that a change cannot leave them behind: its
 * timing and sheets (`layout`, which `render.test.mjs` holds against the client's), and what is drawn and with which
 * cut-outs (`drawing`, which takes a browser: `render.mjs --stale`).
 */
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { CLIPS, frameTimes, powerAfterMs, sheetsOf } from "../../packages/client/src/view/power-clips.ts";

export const RENDERED = fileURLToPath(new URL("rendered.json", import.meta.url));

/** A few letters that are others as soon as anything in `parts` is. */
export const mark = (...parts) => {
  const hash = createHash("sha256");
  for (const part of parts) hash.update(part);
  return hash.digest("hex").slice(0, 12);
};

const sheets = (name) => sheetsOf(name).map(({ name: file, layer, share }) => [file, layer, share]);
/** All that `render.mjs` takes from `CLIPS` for one power. */
export const layoutOf = (name) =>
  mark(JSON.stringify([frameTimes(name), powerAfterMs(name), sheets(name), CLIPS[name].prints !== undefined]));
