/** Issue #1679: a villain's chip opens the villain on the table, at the stage it has reached. */
import { describe, expect, test } from "vitest";
import type { GameState } from "@mc/engine";
import { currentCardsById } from "../../content/pool.js";
import { villainInPlay } from "./villain.js";

const cards = currentCardsById();
const rhino = cards.get("01094")!;

type Villain = { id: string; defeated?: boolean; defeatedInPlay?: true; leavesAfterWhenDefeated?: true };

function table(villains: readonly Villain[], over: { active?: string; facedown?: string; tucked?: string } = {}) {
  const instance = (id: string) => ({
    instanceId: id,
    cardId: rhino.id,
    faceup: over.facedown !== id,
    tucked: over.tucked && id === "v2" ? [over.tucked] : [],
  });
  return {
    cardPool: { [rhino.id]: rhino },
    activeVillainId: over.active ?? "v1",
    villains: villains.map(({ id, defeated = false, ...rest }) => ({
      instanceId: id,
      cardId: rhino.id,
      defeated,
      ...rest,
    })),
    instances: Object.fromEntries(villains.map(({ id }) => [id, instance(id)])),
  } as unknown as GameState;
}

describe("villainInPlay", () => {
  test("finds the villain by its card, and by name for another printing of it", () => {
    expect(rhino.type).toBe("villain");
    expect(villainInPlay(table([{ id: "v1" }]), rhino)).toBe("v1");
    expect(villainInPlay(table([{ id: "v1" }]), { ...rhino, id: "other" as typeof rhino.id })).toBe("v1");
  });

  test("takes the active villain ahead of the others", () => {
    expect(villainInPlay(table([{ id: "v1" }, { id: "v2" }], { active: "v2" }), rhino)).toBe("v2");
  });

  test("keeps a defeated villain that is still in play", () => {
    expect(villainInPlay(table([{ id: "v1", defeated: true, defeatedInPlay: true }]), rhino)).toBe("v1");
    expect(villainInPlay(table([{ id: "v1", defeated: true, leavesAfterWhenDefeated: true }]), rhino)).toBe("v1");
  });

  test("is none for a villain out of play or for another kind of card", () => {
    expect(villainInPlay(table([{ id: "v1", defeated: true }]), rhino)).toBeNull();
    expect(villainInPlay(table([{ id: "v1" }], { facedown: "v1" }), rhino)).toBeNull();
    expect(villainInPlay(table([{ id: "v1" }, { id: "v2" }], { tucked: "v1" }), rhino)).toBe("v2");
    expect(villainInPlay(table([{ id: "v1" }]), cards.get("40197")!)).toBeNull();
  });
});
