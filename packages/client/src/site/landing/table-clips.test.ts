import { describe, expect, it } from "vitest";
import { TABLE_LAYOUTS } from "../../table-layouts/index.js";
import { SHOWN_TABLES, fileOf } from "./table-clips.js";

describe("the landing page's tables", () => {
  it("are all of the game's in its own order, each with a picture and a clip for a wide and an upright screen in both languages", () => {
    expect(SHOWN_TABLES.map(({ id }) => id)).toEqual(TABLE_LAYOUTS.map(({ id }) => id));
    for (const { id } of SHOWN_TABLES)
      for (const shape of ["wide", "tall"] as const)
        for (const language of ["en", "es"] as const)
          for (const kind of ["webp", "mp4"] as const)
            expect(fileOf(id, shape, language, kind), `${id} ${shape} ${language} ${kind}`).toBeTruthy();
  });
});
