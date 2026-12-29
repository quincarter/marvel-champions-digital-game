import { describe, expect, it } from "vitest";
import type { GameState, InstanceId, PlayerId } from "@mc/engine";
import type { InspectModel } from "../../view/inspect-model.js";
import type { Subject } from "./subject.js";
import { cardChipOfTable, factsOfSubject, setNameOf } from "./table-facts.js";

const id = "c1" as InstanceId;
const tableWith = (faceup: boolean, hand: readonly InstanceId[] = []): GameState =>
  ({
    instances: { [id]: { instanceId: id, cardId: "01001", faceup, flippedSide: false } },
    cardPool: {},
    players: [{ playerId: "p1", hand, identity: { instanceId: "i1" } }],
    villains: [],
  }) as unknown as GameState;

const model = (set?: InspectModel["set"]) => ({ set }) as InspectModel;

describe("factsOfSubject", () => {
  const input = {
    table: tableWith(true, [id]),
    deps: { abilities: {} },
    model: model(),
    viewerId: "p1" as PlayerId,
    legal: null,
  };

  it("says nothing of a printed card, or of another side of a card in hand", () => {
    const subject = { instanceId: id, sideStep: 0 } as Subject;
    expect(factsOfSubject({ ...input, table: null, subject })).toBeNull();
    expect(factsOfSubject({ ...input, subject: { ...subject, sideStep: 1 } })).toBeNull();
    expect(factsOfSubject({ ...input, subject: { ...subject, card: {} } as Subject })).toBeNull();
  });
});

describe("cardChipOfTable", () => {
  it("is null for a facedown card, so a chip never names it", () => {
    expect(cardChipOfTable(tableWith(false), id, () => null)).toBeNull();
  });

  it("is null for a card no longer in the game", () => {
    expect(cardChipOfTable(tableWith(true), "gone" as InstanceId, () => null)).toBeNull();
  });
});

describe("setNameOf", () => {
  const set = { packCode: "core", number: "5", copies: 1, unique: false, heroCardId: "01001a" };

  it("names the pack and the hero", () => {
    expect(setNameOf(model(set), [{ code: "core", name: "Core Set" }], () => "Spider-Man")).toEqual({
      pack: "Core Set",
      hero: "Spider-Man",
    });
  });

  it("is null when the pack is not known", () => {
    expect(setNameOf(model(set), [], () => null)).toBeNull();
  });
});
