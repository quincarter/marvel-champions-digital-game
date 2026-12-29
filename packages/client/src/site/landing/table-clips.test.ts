import { readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { TABLE_LAYOUTS } from "../../table-layouts/index.js";
import { LANDING_TEXT } from "./landing-text.js";
import { SHOWN_TABLES } from "./table-clips.js";

describe("the landing page's tables", () => {
  it("are the game's own, in its order and by its names", () => {
    for (const language of ["en", "es"] as const)
      expect(SHOWN_TABLES.map(({ id, text }) => [id, LANDING_TEXT[language][text]])).toEqual(
        TABLE_LAYOUTS.map(({ id, name }) => [id, name[language]]),
      );
  });

  it("each have a picture and a clip, for a wide and an upright screen, in both languages", () => {
    const files = readdirSync(new URL("../../../site/landing/tables/", import.meta.url));
    const wanted = SHOWN_TABLES.flatMap(({ id }) =>
      ["wide", "tall"].flatMap((shape) =>
        ["en", "es"].flatMap((language) => ["webp", "mp4"].map((kind) => `${id}-${shape}-${language}.${kind}`)),
      ),
    );
    expect(files.sort()).toEqual(wanted.sort());
  });
});
