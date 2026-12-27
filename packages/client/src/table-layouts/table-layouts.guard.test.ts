import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { DEFAULT_TABLE_LAYOUT_ID, TABLE_LAYOUTS } from "./index.js";

const SRC = fileURLToPath(new URL("../", import.meta.url));
const LIST = "table-layouts/index.ts";

/** Any spelling of a layout's name in code or prose: `face-off`, `faceOff`, `FaceOff`, `FACE_OFF`, "face off". */
const nameOf = (id: string): RegExp => new RegExp(id.split("-").join("[-_ ]?"), "i");

/** Classic is an everyday word: only its own code, and asking whether it is the one in use, count as naming it. */
const CLASSIC =
  /["'/]classic\/|classicLayout|[!=]==?\s*(["']classic["']|DEFAULT_TABLE_LAYOUT_ID)|case\s+(["']classic["']|DEFAULT_TABLE_LAYOUT_ID)/;

/** The files outside `id`'s folder that name it. */
function filesNaming(id: string, files: ReadonlyMap<string, string>): string[] {
  const folder = `table-layouts/${id}/`;
  const named = id === DEFAULT_TABLE_LAYOUT_ID ? CLASSIC : nameOf(id);
  return [...files]
    .filter(([file, text]) => !file.startsWith(folder) && file !== LIST && named.test(`${file}\n${text}`))
    .map(([file]) => file);
}

const folders = readdirSync(`${SRC}table-layouts`, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name);

describe("a table layout can be taken out by deleting its folder and its line in the list", () => {
  it("lists every layout folder once, and no layout without one", () => {
    expect(TABLE_LAYOUTS.map((entry) => entry.id).sort()).toEqual([...folders].sort());
  });

  it("names no layout outside its own folder and the list", () => {
    const files = new Map(
      readdirSync(SRC, { recursive: true, encoding: "utf8" })
        .map((name) => name.replaceAll("\\", "/"))
        .filter((name) => /\.(ts|css|json)$/.test(name) && name !== "table-layouts/table-layouts.guard.test.ts")
        .map((name) => [name, readFileSync(SRC + name, "utf8")]),
    );
    expect(files.size).toBeGreaterThan(1000);
    for (const id of folders)
      expect(
        filesNaming(id, files),
        `Only table-layouts/${id}/ and ${LIST} may name "${id}". Ask what a layout can do, never which one it is.`,
      ).toEqual([]);
  });

  it("catches a name however it is spelled, and what is really about Classic", () => {
    const files = new Map([
      ["scenes/a.ts", "if (layout === faceOff)"],
      ["scenes/b.ts", "// only on the Face-off table"],
      ["scenes/face-off-art.ts", ""],
      ["scenes/c.ts", "a classic scrollbar"],
      ["view/d.ts", 'import { classicLayout } from "../table-layouts/classic/classic-layout.js";'],
      ["view/e.ts", 'if (saved === "classic") hideTabs();'],
      ["view/f.ts", "if (id !== DEFAULT_TABLE_LAYOUT_ID) hideTabs();"],
      ["view/g.ts", 'case "classic":'],
      ["view/h.ts", "const saved = stored ?? DEFAULT_TABLE_LAYOUT_ID;"],
      ["table-layouts/face-off/layout.ts", "faceOff"],
      [LIST, "face-off classicLayout"],
    ]);
    expect(filesNaming("face-off", files)).toEqual(["scenes/a.ts", "scenes/b.ts", "scenes/face-off-art.ts"]);
    expect(filesNaming(DEFAULT_TABLE_LAYOUT_ID, files)).toEqual(["view/d.ts", "view/e.ts", "view/f.ts", "view/g.ts"]);
  });
});
