import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { DEFAULT_TABLE_LAYOUT_ID, TABLE_LAYOUTS } from "./index.js";

const rootOf = (path: string): string => fileURLToPath(new URL(path, import.meta.url));
const SRC = rootOf("../");
const LIST = "table-layouts/index.ts";

/**
 * Any spelling of a layout's name in code or prose: `face-off`, `faceoff`, `faceOff`, `FaceOff`, `FACE_OFF`, "face off".
 * A whole name only, so "interface offers" is not one.
 */
const names = (id: string, text: string): boolean =>
  // Most files hold nothing like it, and this is much quicker to say than the whole answer.
  new RegExp([...id.replaceAll("-", "")].join("[-_ ]?"), "i").test(text) &&
  new RegExp(`(?<![a-z])${[...id.replaceAll("-", "")].join("[-_ ]?")}(?![a-z])`).test(
    text
      .replace(/([a-z0-9])([A-Z])/g, "$1-$2")
      .replace(/([A-Z])([A-Z][a-z])/g, "$1-$2")
      .toLowerCase(),
  );

/** Classic is an everyday word: only its own code, and asking whether it is the one in use, count as naming it. */
const CLASSIC_IN_USE =
  /([!=]==?|\bcase)\s*(["']classic["']|DEFAULT_TABLE_LAYOUT_ID)|(["']classic["']|DEFAULT_TABLE_LAYOUT_ID)\s*[!=]==?/;
const namesClassic = (text: string): boolean => /["'/]classic\/|classicLayout/.test(text) || CLASSIC_IN_USE.test(text);

/** The files outside `id`'s own folders, its code's and its browser tests', that name it. */
function filesNaming(id: string, files: ReadonlyMap<string, string>): string[] {
  const own = [`table-layouts/${id}/`, `e2e/table-layouts/${id}/`];
  const named = (text: string): boolean => (id === DEFAULT_TABLE_LAYOUT_ID ? namesClassic(text) : names(id, text));
  return [...files]
    .filter(
      ([file, text]) => !own.some((folder) => file.startsWith(folder)) && file !== LIST && named(`${file}\n${text}`),
    )
    .map(([file]) => file);
}

const folders = readdirSync(`${SRC}table-layouts`, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name);

describe("a table layout can be taken out by deleting its folder and its line in the list", () => {
  it("lists every layout folder once, and no layout without one", () => {
    expect(TABLE_LAYOUTS.map((entry) => entry.id).sort()).toEqual([...folders].sort());
    // `names` looks for every spelling of a name written this way.
    for (const id of folders) expect(id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
  });

  it("names no layout outside its own folder and the list", () => {
    const files = new Map(
      [
        { root: SRC, as: "" },
        { root: rootOf("../../e2e/"), as: "e2e/" },
        // Its own files alone: the page, and the Vite and Playwright settings.
        { root: rootOf("../../"), as: "client/", shallow: true },
        { root: rootOf("../../../ui/src/"), as: "@mc/ui/" },
        { root: rootOf("../../../../scripts/"), as: "scripts/" },
      ].flatMap(({ root, as, shallow }) =>
        readdirSync(root, { recursive: !shallow, withFileTypes: true })
          .filter((entry) => entry.isFile() && entry.name !== "table-layouts.guard.test.ts")
          .map((entry) => `${entry.parentPath}/${entry.name}`.replaceAll("\\", "/"))
          // A picture or a sound is looked at by its name alone.
          .map((path): [string, string] => [
            as + path.slice(root.length),
            /\.(ts|mjs|cjs|css|json|md|html|glsl|py|sh|ps1|cmd)$/.test(path) ? readFileSync(path, "utf8") : "",
          ]),
      ),
    );
    expect(files.size).toBeGreaterThan(1000);
    for (const id of folders)
      expect(
        filesNaming(id, files),
        `Only table-layouts/${id}/, e2e/table-layouts/${id}/ and ${LIST} may name "${id}". Ask what a layout can do, never which one it is.`,
      ).toEqual([]);
  });

  it("catches a name however it is spelled, and what is really about Classic", () => {
    const files = new Map([
      ["scenes/a.ts", "if (layout === faceOff)"],
      ["scenes/b.ts", "// only on the Face-off table"],
      ["scenes/face-off-art.ts", ""],
      ["scenes/j.ts", "new MCFaceOffMat()"],
      ["scenes/c.ts", "a classic scrollbar; the interface offers it"],
      ["scenes/i.ts", "interfaceOffer, replayMatchup"],
      ["scenes/l.ts", "playMat"],
      ["art/face-off.webp", ""],
      ["view/d.ts", 'import { classicLayout } from "../table-layouts/classic/classic-layout.js";'],
      ["view/e.ts", 'if (saved === "classic") hideTabs();'],
      ["view/f.ts", "if (id !== DEFAULT_TABLE_LAYOUT_ID) hideTabs();"],
      ["view/g.ts", 'case "classic":'],
      ["view/k.ts", 'if ("classic" === saved) hideTabs();'],
      ["view/h.ts", "const saved = stored ?? DEFAULT_TABLE_LAYOUT_ID;"],
      ["table-layouts/face-off/layout.ts", "faceOff"],
      ["e2e/table-layouts/face-off/phone.spec.ts", "faceOff"],
      [LIST, "face-off classicLayout"],
    ]);
    expect(filesNaming("face-off", files)).toEqual([
      "scenes/a.ts",
      "scenes/b.ts",
      "scenes/face-off-art.ts",
      "scenes/j.ts",
      "art/face-off.webp",
    ]);
    expect(filesNaming("playmat", files)).toEqual(["scenes/l.ts"]);
    expect(filesNaming(DEFAULT_TABLE_LAYOUT_ID, files)).toEqual([
      "view/d.ts",
      "view/e.ts",
      "view/f.ts",
      "view/g.ts",
      "view/k.ts",
    ]);
  });
});
