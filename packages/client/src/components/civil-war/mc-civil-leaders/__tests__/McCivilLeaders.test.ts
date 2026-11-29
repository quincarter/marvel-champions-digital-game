// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import "@mc/ui";
import "../mc-civil-leaders.js";
import { leaderCopyOf } from "../../../../view/civil-leader-copy.js";
import type { McCivilLeaders } from "../McCivilLeaders.js";

afterEach(() => document.body.replaceChildren());

async function mount(lang: "en" | "es" = "en"): Promise<McCivilLeaders> {
  const el = document.createElement("mc-civil-leaders");
  el.leaders = [
    {
      scenarioId: "s",
      cardId: "c",
      name: "Iron Man",
      word: "Leader",
      action: "civil:leader:s",
      selected: false,
      openingStage: "I",
      ownSet: "Iron Man set",
      copy: leaderCopyOf({ name: "Iron Man", cards: 10 }, [{ numeral: "I", hp: "10" }], lang),
      stages: [
        {
          numeral: "I",
          hp: "10",
          hpByPlayers: [],
          face: { cardId: "c1", face: { kind: "front" }, landscape: false, name: "Iron Man" },
        },
      ],
    },
  ] as never;
  el.expertNote = "Expert uses III and IV";
  el.pictures = { leader: () => ({ src: null }), face: () => ({ src: null }), back: { src: null } };
  document.body.append(el);
  await el.updateComplete;
  return el;
}

describe("mc-civil-leaders", () => {
  it("says the stage lines, the always-in line and the read button in English", async () => {
    const el = await mount();
    const root = el.shadowRoot!;
    expect(root.querySelector(".stage")!.textContent).toBe("Stage I: 10 HP");
    expect(root.querySelector(".always")!.textContent).toBe("Always in: Iron Man set, 10 cards");
    expect(root.querySelector(".read")!.textContent).toBe("Read stage I ▸");
  });

  it("says all of it in Spanish, including the Choose this leader offer", async () => {
    const el = await mount("es");
    const root = el.shadowRoot!;
    expect(root.querySelector(".stage")!.textContent).toBe("Etapa I: 10 PV");
    expect(root.querySelector(".always")!.textContent).toBe("Siempre incluido: Conjunto Iron Man, 10 cartas");
    expect(root.querySelector(".read")!.textContent).toBe("Leer la etapa I ▸");
    const card = root.querySelector("mc-press-card")! as unknown as { holdAction: { choice?: { label: string } } };
    expect(card.holdAction.choice!.label).toBe("Elegir a este líder");
  });

  it("renders what it is given", async () => {
    const el = await mount();
    const root = el.shadowRoot!;
    expect(root.querySelector(".name")!.textContent).toBe("Iron Man");
    expect(root.querySelector("mc-press-card")!.getAttribute("data-stop")).toBe("civil:leader:s");
    expect(root.querySelector(".note")!.textContent).toBe("Expert uses III and IV");
    expect((root.querySelector("mc-card-art") as unknown as { cardId: string }).cardId).toBe("c1");
  });

  it("offers Choose this leader when reading a leader that is not chosen", async () => {
    const el = await mount();
    const card = el.shadowRoot!.querySelector("mc-press-card")! as unknown as {
      holdAction: { choice?: { optionId: string } };
    };
    expect(card.holdAction.choice!.optionId).toBe("civil:leader:s");
  });
});
