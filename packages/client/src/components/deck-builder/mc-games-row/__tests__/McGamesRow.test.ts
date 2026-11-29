// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { builderEvents, inner, mount, press, settle, stop, stopKeys, tap } from "../../shared/test-support.js";
import "../mc-games-row.js";
import type { McGamesRow } from "../McGamesRow.js";
import type { GamesRowModel } from "../mc-games-row.types.js";

afterEach(() => document.body.replaceChildren());

const model = (over: Partial<GamesRowModel> = {}): GamesRowModel => ({
  cardId: "01022",
  name: "Web-Swing",
  detail: "Won with in 4 of 5 games",
  picture: { src: null },
  action: { label: "Add", kind: "add" },
  ...over,
});

describe("mc-games-row", () => {
  it("frees the picture's tap when the model goes null, and binds the new one when it returns", async () => {
    const row = model({ cardId: "a" });
    const el = await mount<McGamesRow>("mc-games-row", { model: row, section: "cut" });
    const seen = builderEvents(el);
    const first = inner(el, ".art")!;
    el.model = null;
    await el.updateComplete;
    el.model = row;
    await el.updateComplete;
    const second = inner(el, ".art")!;
    expect(second).not.toBe(first);
    tap(first);
    expect(seen).toEqual([]);
    tap(second);
    expect(seen).toEqual([{ type: "open", cardId: "a" }]);
  });

  it("names its button by the label and the card", async () => {
    const el = await mount<McGamesRow>("mc-games-row", { model: model(), section: "try" });
    expect(stopKeys(el)).toEqual(["games:try:add:01022"]);
    expect(inner(el, ".name")!.textContent).toBe("Web-Swing");
    expect(inner(el, ".detail")!.textContent).toBe("Won with in 4 of 5 games");
  });

  it("adds or removes a copy, as the deck list and the pool do", async () => {
    const add = await mount<McGamesRow>("mc-games-row", { model: model(), section: "try" });
    const seenAdd = builderEvents(add);
    press(stop(add, "games:try:add:01022"));
    document.body.replaceChildren();
    const cut = await mount<McGamesRow>("mc-games-row", {
      model: model({ action: { label: "Cut", kind: "remove" } }),
      section: "try",
    });
    const seenCut = builderEvents(cut);
    press(stop(cut, "games:try:remove:01022"));
    expect(seenAdd).toEqual([{ type: "add", cardId: "01022" }]);
    expect(seenCut).toEqual([{ type: "remove", cardId: "01022" }]);
  });

  it("opens the card on a tap on its picture, and has no button for a card that is kept", async () => {
    const el = await mount<McGamesRow>("mc-games-row", { model: model({ action: null }) });
    const seen = builderEvents(el);
    tap(inner(el, ".art")!);
    expect(seen).toEqual([{ type: "open", cardId: "01022" }]);
    expect(stopKeys(el)).toEqual([]);
  });

  it("keys its stop by kind, section and card, so a new label or language does not rename it", async () => {
    const el = await mount<McGamesRow>("mc-games-row", {
      model: model({ action: { label: "Añadir", kind: "add" } }),
      section: "try",
    });
    expect(stopKeys(el)).toEqual(["games:try:add:01022"]);
    el.model = model({ action: { label: "Quitar", kind: "remove" } });
    await settle(el);
    expect(stopKeys(el)).toEqual(["games:try:remove:01022"]);
    el.model = model({ action: { label: "Cortar", kind: "remove" } });
    await settle(el);
    expect(stopKeys(el)).toEqual(["games:try:remove:01022"]);
  });
});
