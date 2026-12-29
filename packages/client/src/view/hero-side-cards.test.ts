import type { InstanceId } from "@mc/engine";
import { describe, expect, it } from "vitest";
import type { BoardModel, CharacterPanel } from "./board-model.js";
import { heroSideCards, onIdentity, withoutForms } from "./hero-side-cards.js";

const panel = (instanceId: string, more: object = {}) =>
  ({ instanceId, cardType: "upgrade", hp: null, attachments: [], ...more }) as unknown as CharacterPanel;
const table = (...myPlayArea: CharacterPanel[]) =>
  ({
    myPlayArea,
    formCards: [{ formType: "mass", title: "Mass form", cards: [{ instanceId: "dense" }] }],
    separateDecks: [],
    perspectiveId: "p1",
  }) as unknown as BoardModel;
const won = panel("won", { campaign: true });

describe("heroSideCards", () => {
  it("are the hero's own cards and the campaign's, not the ones played", () => {
    const { own, campaign } = heroSideCards(table(panel("played"), won), {});
    expect(own.map((card) => card.key)).toEqual(["dense"]);
    expect(campaign).toEqual([won]);
  });

  it("leave the campaign's in the play area while one of them holds another card", () => {
    const holds = panel("holds", { campaign: true, attachments: [{}] });
    expect(heroSideCards(table(won, holds), {}).campaign).toEqual([]);
  });

  it("are all in the play area of a table of picture tiles", () => {
    expect(heroSideCards(table(won), { pictureTiles: true })).toMatchObject({ own: [], campaign: [] });
  });
});

it("a form card is not drawn again among what is attached to the hero", () => {
  const me = panel("vision", { attachments: [{ instanceId: "dense" }, { instanceId: "obligation" }] });
  const { attachments } = withoutForms({ ...table(), me });
  expect(attachments.map((one) => one.instanceId)).toEqual(["obligation"]);
});

it("what lies in the play area is not drawn again on the identity", () => {
  const me = panel("vision", { attachments: ["dense", "worn", "gaze", "kiss"].map((instanceId) => ({ instanceId })) });
  const { attachments } = onIdentity({ ...table(panel("worn")), me }, new Set(["gaze" as InstanceId]));
  expect(attachments.map((one) => one.instanceId)).toEqual(["kiss"]);
});
