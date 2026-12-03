import { describe, expect, test } from "vitest";
import type { AnyCard } from "@mc/content";
import { thenChoicesFor } from "../scenes/deck-builder/filters-data.js";
import { sortPool } from "./deck-builder-model.js";

const card = (name: string, type: string): AnyCard =>
  ({ id: name, name, aspect: "basic", type, cost: 1, setCode: "core", collectorNumber: "1" }) as never as AnyCard;

describe("the Then sort key (#1135)", () => {
  test("Name and Match offer none, so the Then button is hidden", () => {
    expect(thenChoicesFor("name")).toEqual([null]);
    expect(thenChoicesFor("match")).toEqual([null]);
  });

  test("the other keys still offer the rest", () => {
    expect(thenChoicesFor("type")).toEqual([null, "name", "aspect", "cost", "pack"]);
    expect(thenChoicesFor("cost")).toContain("type");
  });

  test("a second key left over under Name or Match is not applied", () => {
    // Same name, so the name ties; Type would put the ally first if it were applied, the ids put the event first.
    const twin = (id: string, type: string): AnyCard =>
      ({ id, name: "Twin", aspect: "basic", type, cost: 1, setCode: "core", collectorNumber: "1" }) as never as AnyCard;
    const cards = [twin("a-event", "event"), twin("b-ally", "ally")];
    const order = (primary: "name" | "match") =>
      sortPool(cards, { primary, secondary: "type", typeLang: "en" }, [], new Map()).map((c) => c.id as string);
    expect(order("name")).toEqual(["a-event", "b-ally"]);
    expect(order("match")).toEqual(["a-event", "b-ally"]);
    // The same second key does apply under another primary.
    expect(
      sortPool(cards, { primary: "cost", secondary: "type", typeLang: "en" }, []).map((c) => c.id as string),
    ).toEqual(["b-ally", "a-event"]);
  });
});

describe("sorting by Type (#1135)", () => {
  const cards = [
    card("Resource", "resource"),
    card("Ally", "ally"),
    card("Upgrade", "upgrade"),
    card("Support", "support"),
    card("Event", "event"),
    card("Scheme", "player_side_scheme"),
  ];
  const order = (lang: "en" | "es"): string[] =>
    sortPool(cards, { primary: "type", secondary: null, typeLang: lang }, []).map((c) => c.name);

  test("follows the English labels shown", () => {
    // "ally", "event", "resource", "side scheme", "support", "upgrade"
    expect(order("en")).toEqual(["Ally", "Event", "Resource", "Scheme", "Support", "Upgrade"]);
  });

  test("follows the Spanish labels shown, not the English ids", () => {
    // "aliado", "apoyo", "evento", "mejora", "plan secundario de jugador", "recurso"
    expect(order("es")).toEqual(["Ally", "Support", "Event", "Upgrade", "Scheme", "Resource"]);
  });
});
