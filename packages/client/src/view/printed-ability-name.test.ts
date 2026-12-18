import { afterEach, describe, expect, it } from "vitest";
import type { AnyCard } from "@mc/content";
import { CARDS_BY_ID } from "../content/pool.js";
import { loadCardText, resetCardTextForTest, textFingerprint } from "./card-text.js";
import { abilityHeadingsOf, headingIn, localizedAbilityName } from "./printed-ability-name.js";

afterEach(() => resetCardTextForTest());

const spiderMan = CARDS_BY_ID.get("01001a") as AnyCard;
const sheHulk = CARDS_BY_ID.get("01019a") as AnyCard;

describe("printed ability names in Spanish (#1560)", () => {
  it("reads each line's heading, without quotes, and skips lines with none", () => {
    expect(
      abilityHeadingsOf('Max 1 per player.\n"Do You Even Lift?" — Response: deal 2 damage.\nForced Interrupt: x.'),
    ).toEqual(["Do You Even Lift?"]);
  });

  it("pairs headings by place, and gives none when the two texts do not line up", () => {
    expect(headingIn("A — Action: x.\nB — Response: y.", "Uno — Acción: x.\nDos — Respuesta: y.", "B")).toBe("Dos");
    expect(headingIn("A — Action: x.\nB — Response: y.", "Uno — Acción: x.", "B")).toBeNull();
    expect(headingIn("A — Action: x.", "Uno — Acción: x.", "C")).toBeNull();
  });

  it("names Spider-Man's Spider-Sense and She-Hulk's quoted heading from the Spanish card text", async () => {
    await loadCardText("es");
    expect(localizedAbilityName(spiderMan, "01001a.spider-sense", "Spider-Sense", "es")).toBe("Sentido arácnido");
    expect(localizedAbilityName(sheHulk, "01019a.do-you-even-lift", "Do You Even Lift?", "es")).toBe(
      "¡Deberías hacer pesas!",
    );
    expect(localizedAbilityName(spiderMan, "01001a.spider-sense", "Spider-Sense", "en")).toBeNull();
  }, 60_000);

  it("keeps the English before the Spanish text is loaded, and for a face the table lacks", async () => {
    expect(localizedAbilityName(spiderMan, "01001a.spider-sense", "Spider-Sense", "es")).toBeNull();
    await loadCardText("es", () => Promise.resolve({}));
    expect(localizedAbilityName(spiderMan, "01001a.spider-sense", "Spider-Sense", "es")).toBeNull();
  });

  it("uses a face whose Spanish translates this very printing", async () => {
    const english = "Spider-Sense — Interrupt: When the villain initiates an attack against you, draw 1 card.";
    await loadCardText("es", () =>
      Promise.resolve({
        "01001a": { t: "Sentido arácnido — Interrupción: roba 1 carta.", e: textFingerprint(english) },
      }),
    );
    expect(localizedAbilityName(spiderMan, "01001a.spider-sense", "Spider-Sense", "es")).toBe("Sentido arácnido");
  });
});
