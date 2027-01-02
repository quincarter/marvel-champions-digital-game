import type { AnyCard } from "@mc/content";
import { describe, expect, it } from "vitest";
import { cardTitledAs } from "./titles.js";

const card = (name: string, subtitle?: string): AnyCard =>
  ({ type: "ally", name, ...(subtitle ? { subtitle } : {}) }) as unknown as AnyCard;
const titled = (one: AnyCard, name: string): boolean => cardTitledAs(one, one.name, name);

describe("cardTitledAs", () => {
  it("reads a plain name as the title or the subtitle", () => {
    expect(titled(card("Honey Badger", "Gabby Kinney"), "Honey Badger")).toBe(true);
    expect(titled(card("Honey Badger", "Gabby Kinney"), "Gabby Kinney")).toBe(true);
    expect(titled(card("Honey Badger", "Gabby Kinney"), "X-23")).toBe(false);
  });

  it("reads a hero/alter-ego name as its second half: T'Challa, but not another Black Panther", () => {
    expect(titled(card("T'Challa"), "Black Panther/T'Challa")).toBe(true);
    expect(titled(card("Black Panther", "Shuri"), "Black Panther/T'Challa")).toBe(false);
  });

  it("does not split SP//dr, whose slashes are printed", () => {
    expect(titled(card("SP//dr Suit"), "SP//dr Suit")).toBe(true);
    expect(titled(card("/dr Suit"), "SP//dr Suit")).toBe(false);
  });
});
