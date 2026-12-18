import { describe, expect, it } from "vitest";
import {
  hasSpanishOptionLabel,
  localizedOptionLabel,
  localizedShownLabel,
  placeholdersOf,
  templateOf,
} from "./option-label-text.js";

const spanishNames = (english: string): string | null => (english === "Rhino" ? "Rino" : null);

describe("option labels in Spanish (#1560)", () => {
  it("swaps an exact label and keeps English in English", () => {
    expect(localizedOptionLabel("Confuse your identity", "es")).toBe("Confunde a tu identidad");
    expect(localizedOptionLabel("Confuse your identity", "en")).toBe("Confuse your identity");
  });

  it("falls back to the English for a label with no Spanish", () => {
    expect(localizedOptionLabel("A label no card prints", "es")).toBe("A label no card prints");
    expect(hasSpanishOptionLabel("A label no card prints")).toBe(false);
  });

  it("fills a template, with the card's Spanish name where it has one", () => {
    expect(localizedOptionLabel("Resolve Rhino's boost cards first", "es", spanishNames)).toBe(
      "Resuelve primero las cartas de Aumento de Rino",
    );
    expect(localizedOptionLabel("Resolve Klaw's boost cards first", "es", spanishNames)).toBe(
      "Resuelve primero las cartas de Aumento de Klaw",
    );
    expect(localizedOptionLabel("Rhino (under Shadow of the Past)", "es", spanishNames)).toBe(
      "Rino (debajo de Shadow of the Past)",
    );
    expect(templateOf("Resolve Rhino's boost cards first")).toBe("Resolve {card}'s boost cards first");
  });

  it("a number placeholder matches digits only", () => {
    expect(localizedOptionLabel("Facedown boost card 3 (dealt 3rd)", "es")).toBe(
      "Carta de Aumento boca abajo 3 (la 3.ª repartida)",
    );
    expect(localizedOptionLabel("Option two", "es")).toBe("Option two");
    expect(localizedOptionLabel("Option 2", "es")).toBe("Opción 2");
  });

  it("an exact label wins over a template that would also match it", () => {
    expect(localizedOptionLabel("Proxima Midnight gets +2 ATK for this attack", "es", () => "ES")).toBe(
      "Medianoche Próxima recibe +2 ATQ para este ataque",
    );
  });

  it("a shown label translates its first line and keeps the notes under it", () => {
    expect(localizedShownLabel("Do not advance\nA note the client added.", "es")).toBe(
      "No avances\nA note the client added.",
    );
  });

  it("puts resource and counter words in Spanish; an unknown counter type keeps the label English", () => {
    expect(localizedOptionLabel("Paid: 1 physical, 2 wild", "es")).toBe("Pagado: 1 Físico, 2 Universal");
    expect(localizedOptionLabel("Wild 1: energy", "es")).toBe("Universal 1: Energía");
    expect(localizedOptionLabel("Remove 2 secret counters", "es")).toBe("Quita 2 contadores de secreto");
    expect(localizedOptionLabel("Remove 1 toon counter", "es")).toBe("Quita 1 contador de dibujo animado");
    expect(localizedOptionLabel("Remove 3 mystery counters", "es")).toBe("Remove 3 mystery counters");
    expect(localizedOptionLabel("Rhino: Incite 2", "es", spanishNames)).toBe("Rino: Incitar 2");
    expect(localizedOptionLabel("Rejoin at full · +3 threat", "es")).toBe("Vuelve con toda tu Vida · +3 de Amenaza");
  });

  it("reads a template's placeholders in order", () => {
    expect(placeholdersOf("{card} (under {card2})")).toEqual(["card", "card2"]);
  });
});
