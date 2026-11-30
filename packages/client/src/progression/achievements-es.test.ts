import { beforeAll, describe, expect, test } from "vitest";
import { loadCardNames } from "../view/card-names.js";
import { loadCardText } from "../view/card-text.js";
import { ACHIEVEMENTS } from "./achievements.js";
import { achievementTextIn, hasSpanishAchievement } from "./achievements-es.js";

describe("the achievements in Spanish", () => {
  beforeAll(async () => {
    await Promise.all([loadCardNames("es"), loadCardText("es")]);
  });

  test("every achievement id has a Spanish name and description", () => {
    const missing = ACHIEVEMENTS.filter((a) => !hasSpanishAchievement(a)).map((a) => a.id);
    expect(missing).toEqual([]);
  });

  test("English stays as printed, and a pack's own achievements are left alone", () => {
    const first = ACHIEVEMENTS[0]!;
    expect(achievementTextIn(first, "en")).toEqual({ name: first.name, description: first.description });
    const pack = { ...first, pack: { id: "p", name: "P" } };
    expect(achievementTextIn(pack, "es")).toEqual({ name: first.name, description: first.description });
  });

  test("generated ones take the proper names from the Spanish card data and product names", () => {
    const byId = (id: string) =>
      achievementTextIn(
        ACHIEVEMENTS.find((a) => a.id === id)!,
        "es",
      );
    expect(byId("beat-rhino").name).toBe("Cae Rino");
    expect(byId("hero-01001a").description).toBe("Gana una partida con Spiderman (Peter Parker).");
    expect(byId("box-villains-cycle1").name).toBe("Caja completada: La Tiranía de Cráneo Rojo");
    expect(byId("campaign-expert-gmw").description).toBe(
      "Completa la campaña Los más buscados de la galaxia como Campaña Experta.",
    );
  });

  test("no Spanish text keeps an English sentence of the descriptions", () => {
    const english = /\b(Win|Beat|Play|Lose|Complete|with|the|your|game|games)\b/;
    const left = ACHIEVEMENTS.filter((a) => !a.id.startsWith("mods-"))
      .map((a) => ({ id: a.id, ...achievementTextIn(a, "es") }))
      .filter((a) => english.test(a.description.replace(/\([^)]*\)/g, "")))
      .map((a) => `${a.id}: ${a.description}`);
    expect(left).toEqual([]);
  });
});
