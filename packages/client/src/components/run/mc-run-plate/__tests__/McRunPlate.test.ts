// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { find, findAll, mount, stopsOf, wordsOf } from "../../test-support.js";
import type { MapActionModel, RunPlateModel } from "../../run-map.types.js";
import type { RunEvent } from "../../run.types.js";
import "../mc-run-plate.js";

afterEach(() => document.body.replaceChildren());

const action = (type: MapActionModel["type"], target: string, stop: string): MapActionModel => ({
  type,
  target,
  stop,
  label: stop,
  glyph: null,
  primary: type === "place",
});
const model: RunPlateModel = {
  glow: "#ff8a2b",
  kicker: "Issue 1 · Won",
  title: "Cold Open",
  lines: ["+3 units for each hero"],
  cards: [{ cardId: "16150", name: "Hydro-Bomb", hero: "Groot", picture: { src: "x.webp", missing: "Hydro-Bomb" } }],
  actions: [action("read", "n1", "read:n1"), action("open", "n1", "issue:n1"), action("place", "n2", "crew")],
};

describe("mc-run-plate", () => {
  it("says the place and what it left, and each button raises its own event", async () => {
    const el = await mount("mc-run-plate", { model });
    expect(wordsOf(el)).toContain("+3 units for each hero");
    expect(stopsOf(el)).toEqual(["read:n1", "issue:n1", "crew"]);
    const seen: RunEvent[] = [];
    el.addEventListener("mc-run", (event) => seen.push((event as CustomEvent<RunEvent>).detail));
    for (const button of findAll(el, "mc-hint-button")) button.dispatchEvent(new CustomEvent("mc-press"));
    expect(seen).toEqual([
      { type: "read", nodeId: "n1" },
      { type: "open", nodeId: "n1" },
      { type: "place", placeId: "n2" },
    ]);
  });

  it("gives a bought card its id, so the pointer zooms it", async () => {
    const el = await mount("mc-run-plate", { model });
    const tile = find(el, "mc-picture-tile")!;
    expect([tile.getAttribute("card-id"), tile.getAttribute("aria-label")]).toEqual(["16150", "Groot: Hydro-Bomb"]);
  });
});
