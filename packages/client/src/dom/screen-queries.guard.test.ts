import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const ROOTS = ["../views/", "../components/", "../../../ui/src/"].map((path) =>
  fileURLToPath(new URL(path, import.meta.url)),
);
/** The context menu is placed against the window itself. */
const ALLOWED = ["mc-context-menu.styles.ts"];
const SIZE_MEDIA_QUERY = /@media[^{;]*\b(width|height|orientation|aspect-ratio)\b/;

const filesUnder = (dir: string): string[] =>
  readdirSync(dir, { recursive: true, encoding: "utf8" })
    .filter((name) => /\.(ts|css)$/.test(name) && !/\.test\.ts$|node_modules/.test(name))
    .map((name) => dir + name.replaceAll("\\", "/"));

describe("size queries in Lit styles", () => {
  it("ask the screen the element is drawn in, never the window", () => {
    const files = ROOTS.flatMap(filesUnder);
    expect(files.length).toBeGreaterThan(100);
    const offenders = files.filter(
      (file) =>
        !ALLOWED.some((name) => file.endsWith(name)) &&
        SIZE_MEDIA_QUERY.test(readFileSync(file, "utf8").replace(/\/\*[\s\S]*?\*\//g, "")),
    );
    expect(
      offenders,
      "Use `@container mc-screen (...)` instead of a width or height `@media` query: couch mode lays pages out smaller " +
        "than the window, and `@media` still reads the window (.claude/agents/lit-expert.md).",
    ).toEqual([]);
  });
});
