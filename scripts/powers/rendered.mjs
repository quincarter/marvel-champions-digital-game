/**
 * What each power's sheets were last rendered from, in `rendered.json`, so that a change cannot leave them behind: its
 * timing and sheets (`layout`, which `render.test.mjs` holds against the client's), and what is drawn and with which
 * cut-outs (`drawing`, which takes a browser: `render.mjs --stale`).
 */
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { CLIPS, frameTimes, powerAfterMs, SHEET, sheetsOf } from "../../packages/client/src/view/power-clips.ts";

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
  mark(JSON.stringify([SHEET, frameTimes(name), powerAfterMs(name), sheets(name), CLIPS[name].prints !== undefined]));

/**
 * The part of a shader `library` that `code` reaches: its functions, those that they call in turn, and all that is no
 * function.
 */
export function reached(library, code) {
  const parts = [];
  let depth = 0;
  let part = "";
  for (const line of library.replace(/\/\/.*$/gm, "").split("\n")) {
    part += `${line.trim()}\n`;
    for (const letter of line) depth += letter === "{" ? 1 : letter === "}" ? -1 : 0;
    if (depth > 0 || !/[;}]\s*$|^\s*#/.test(line)) continue;
    parts.push({ name: /^\s*\w+ (\w+)\([^)]*\)\s*\{/.exec(part)?.[1] ?? null, part });
    part = "";
  }
  if (depth !== 0 || part.trim() !== "")
    throw new Error(`a part of the shader library never ends: ${part.slice(0, 80)}`);
  const found = new Set(parts.filter(({ name }) => name === null));
  const words = [code];
  for (let text = words.pop(); text !== undefined; text = words.pop()) {
    const called = new Set(text.match(/\w+/g));
    for (const each of parts)
      if (!found.has(each) && called.has(each.name)) {
        found.add(each);
        words.push(each.part);
      }
  }
  return parts.filter((each) => found.has(each)).map((each) => each.part);
}
