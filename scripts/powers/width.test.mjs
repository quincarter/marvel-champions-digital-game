import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { it } from "node:test";

// oxfmt leaves comments and the shaders' text as they are, and that is most of these files.
it("keeps the powers' comments and shaders within 120 columns", () => {
  const wide = readdirSync(import.meta.dirname)
    .filter((file) => /\.m?js$/.test(file))
    .flatMap((file) =>
      readFileSync(path.join(import.meta.dirname, file), "utf8")
        .split("\n")
        .flatMap((line, i) => (line.trimEnd().length > 120 ? [`${file}:${i + 1}`] : [])),
    );
  assert.deepEqual(wide, []);
});
