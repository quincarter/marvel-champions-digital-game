import { describe, expect, it } from "vitest";
import { CORE_CARDS, type AnyCard, type HeroIdentityCard, type MainSchemeCard, type VillainCard } from "@mc/content";
import { separatedSideCard } from "@mc/engine";
import { POOL_CARDS } from "../content/pool-cards.js";
import {
  cardSideToggle as rawCardSideToggle,
  printedSideOf,
  sideLabelText,
  type CardLookup,
} from "./card-side-toggle.js";

/** The toggle with its button's words in English, as the sheet words them. */
const cardSideToggle = (...args: Parameters<typeof rawCardSideToggle>) => {
  const toggle = rawCardSideToggle(...args);
  return toggle && { ...toggle, label: sideLabelText(toggle.says) };
};

const scheme = CORE_CARDS.find((card): card is MainSchemeCard => card.type === "main_scheme")!;
const stageB = { kind: "mainSchemeStage", stageIndex: 0, side: "B" } as const;

describe("cardSideToggle on a main scheme", () => {
  it("offers the A side on a scheme showing its B side, and names it", () => {
    const toggle = cardSideToggle(scheme, stageB, 0);
    expect(toggle?.label).toBe("Show A side");
    expect(toggle?.face).toEqual(stageB);
  });

  it("shows the A side once flipped, and offers the way back", () => {
    const toggle = cardSideToggle(scheme, stageB, 1);
    expect(toggle?.label).toBe("Show B side");
    expect(toggle?.face).toEqual({ kind: "mainSchemeStage", stageIndex: 0, side: "A" });
  });

  it("flips from an A side the sheet opened on", () => {
    const stageA = { kind: "mainSchemeStage", stageIndex: 0, side: "A" } as const;
    expect(cardSideToggle(scheme, stageA, 0)?.label).toBe("Show B side");
    expect(cardSideToggle(scheme, stageA, 1)?.face).toEqual(stageB);
  });

  it("keeps the stage it was opened on", () => {
    const toggle = cardSideToggle(scheme, { kind: "mainSchemeStage", stageIndex: 1, side: "B" }, 1);
    expect(toggle?.face).toEqual({ kind: "mainSchemeStage", stageIndex: 1, side: "A" });
  });

  it("offers nothing for a card that is not a main scheme stage", () => {
    const other = CORE_CARDS.find((card) => card.type !== "main_scheme" && card.type !== "hero_identity")!;
    expect(cardSideToggle(other, { kind: "front" }, 0)).toBeNull();
    expect(cardSideToggle(scheme, { kind: "front" }, 0)).toBeNull();
    expect(cardSideToggle(undefined, stageB, 0)).toBeNull();
  });

  it("offers nothing for a stage whose other face is a separate card", () => {
    const linked = {
      ...scheme,
      stages: scheme.stages.map((stage) => ({ ...stage, otherFaceId: "other" })),
    } as unknown as AnyCard;
    expect(cardSideToggle(linked, stageB, 0)).toBeNull();
  });
});

const identity = (id: string): HeroIdentityCard =>
  POOL_CARDS.find((card): card is HeroIdentityCard => card.type === "hero_identity" && card.id === id)!;

/** The faces and labels `presses` presses of the toggle step through, from `face`. */
const lookup: CardLookup = (id) => POOL_CARDS.find((card) => card.id === id);

const walk = (card: AnyCard, face: Parameters<typeof cardSideToggle>[1], presses: number) =>
  Array.from({ length: presses }, (_, step) => {
    const toggle = cardSideToggle(card, face, step);
    return toggle && { face: toggle.face, label: toggle.label };
  });

describe("cardSideToggle on a hero identity (issue #532)", () => {
  it("steps a two-sided identity between its hero and alter-ego sides", () => {
    const spiderMan = identity("01001a");
    expect(walk(spiderMan, { kind: "hero" }, 3)).toEqual([
      { face: { kind: "hero" }, label: "Show Alter-Ego" },
      { face: { kind: "alterEgo" }, label: "Show Hero" },
      { face: { kind: "hero" }, label: "Show Alter-Ego" },
    ]);
  });

  it("starts from the side the sheet opened on", () => {
    const spiderMan = identity("01001a");
    expect(cardSideToggle(spiderMan, { kind: "alterEgo" }, 0)).toMatchObject({
      face: { kind: "alterEgo" },
      label: "Show Hero",
    });
    expect(cardSideToggle(spiderMan, { kind: "alterEgo" }, 1)?.face).toEqual({ kind: "hero" });
  });

  it("steps through every extra hero form, naming each hero face", () => {
    const antMan = identity("12001a");
    expect(walk(antMan, { kind: "hero" }, 4)).toEqual([
      { face: { kind: "hero" }, label: "Show Alter-Ego" },
      { face: { kind: "alterEgo" }, label: "Show Giant Ant-Man" },
      { face: { kind: "heroForm", index: 1 }, label: "Show Tiny Ant-Man" },
      { face: { kind: "hero" }, label: "Show Alter-Ego" },
    ]);
  });

  it("starts an in-game identity in an extra form on that form", () => {
    const antMan = identity("12001a");
    expect(cardSideToggle(antMan, { kind: "heroForm", index: 1 }, 1)?.face).toEqual({ kind: "hero" });
  });
});

describe("printedSideOf an identity (issue #532)", () => {
  const antMan = identity("12001a");
  const printed = (live: Parameters<typeof cardSideToggle>[1], step: number) =>
    printedSideOf(antMan, live, cardSideToggle(antMan, live, step), lookup)?.face ?? null;

  it("reads another side as printed once the toggle leaves the side in play", () => {
    expect(printed({ kind: "hero" }, 1)).toEqual({ kind: "alterEgo" });
    expect(printed({ kind: "alterEgo" }, 2)).toEqual({ kind: "hero" });
  });

  it("keeps the live sheet on the side in play, including after a wrap", () => {
    expect(printed({ kind: "hero" }, 0)).toBeNull();
    expect(printed({ kind: "hero" }, 3)).toBeNull();
    expect(printed({ kind: "heroForm", index: 1 }, 3)).toBeNull();
  });

  it("keeps the live sheet for a scheme's other side", () => {
    expect(printedSideOf(scheme, stageB, cardSideToggle(scheme, stageB, 1), lookup)).toBeNull();
  });
});

describe("cardSideToggle on an identity opened on a printing (#1186)", () => {
  const identity = POOL_CARDS.find((card): card is HeroIdentityCard => card.type === "hero_identity")!;
  const printed = { kind: "hero", printing: "x.frog.01g" } as const;

  it("keeps the printing on the face it draws, so the sheet reads the printing's own record", () => {
    expect(cardSideToggle(identity, printed, 0)?.face).toEqual(printed);
    // A paired printing prints its own alter-ego face too (The Thing's 01c/01d).
    expect(cardSideToggle(identity, printed, 1)?.face).toEqual({ kind: "alterEgo", printing: "x.frog.01g" });
    expect(cardSideToggle(identity, { kind: "alterEgo", printing: "x.frog.01g" }, 1)?.face).toEqual(printed);
  });

  it("keeps it when the toggle wraps back to the hero side", () => {
    const faces = 1 + 1 + (identity.additionalHeroForms?.length ?? 0);
    expect(cardSideToggle(identity, printed, faces)?.face).toEqual(printed);
  });
});

describe("cardSideToggle on any other double-sided card (issue #1493)", () => {
  const byId = (id: string): AnyCard => lookup(id)!;

  it("steps a card printed as two cards between them, naming the side a press shows", () => {
    // Chief Tactical Officer (50183a) flips to Tactical Officer's Aid (50183b).
    const chief = byId("50183a");
    expect(cardSideToggle(chief, { kind: "front" }, 0, lookup)).toMatchObject({
      face: { kind: "front" },
      label: "Show Tactical Officer's Aid",
    });
    expect(cardSideToggle(chief, { kind: "front" }, 1, lookup)).toMatchObject({
      face: { kind: "front" },
      cardId: "50183b",
      label: "Show Chief Tactical Officer",
    });
    expect(cardSideToggle(byId("50183b"), { kind: "front" }, 1, lookup)?.cardId).toBe("50183a");
  });

  it("needs a lookup to find the other card", () => {
    expect(cardSideToggle(byId("50183a"), { kind: "front" }, 0)).toBeNull();
  });

  it("steps a card with a flip side between its front and that side, from the face it opened on", () => {
    const card = POOL_CARDS.find((c) => "flipSide" in c && c.flipSide && c.flipSide.name !== c.name)!;
    const flipName = (card as { flipSide: { name: string } }).flipSide.name;
    expect(cardSideToggle(card, { kind: "front" }, 0)).toMatchObject({
      face: { kind: "front" },
      label: `Show ${flipName}`,
    });
    expect(cardSideToggle(card, { kind: "front" }, 1)).toMatchObject({
      face: { kind: "flipSide" },
      label: `Show ${card.name}`,
    });
    expect(cardSideToggle(card, { kind: "flipSide" }, 0)?.face).toEqual({ kind: "flipSide" });
    expect(cardSideToggle(card, { kind: "flipSide" }, 1)?.face).toEqual({ kind: "front" });
  });

  it("steps a villain through its sides at the stage it opened on", () => {
    const villain = POOL_CARDS.find(
      (c): c is VillainCard => c.type === "villain" && c.sides.length === 2 && c.sides[0].name !== c.sides[1]!.name,
    )!;
    const live = { kind: "villainStage", sideIndex: 0, stageIndex: 1 } as const;
    expect(cardSideToggle(villain, live, 0)).toMatchObject({ face: live, label: `Show ${villain.sides[1]!.name}` });
    const other = cardSideToggle(villain, live, 1)!;
    expect(other).toMatchObject({
      face: { kind: "villainStage", sideIndex: 1, stageIndex: 1 },
      label: `Show ${villain.sides[0].name}`,
    });
    expect(printedSideOf(villain, live, other, lookup)).toEqual({ card: villain, face: other.face });
    expect(printedSideOf(villain, live, cardSideToggle(villain, live, 2), lookup)).toBeNull();
  });

  it("reads the other card as printed in a game", () => {
    const chief = byId("50183a");
    const toggle = cardSideToggle(chief, { kind: "front" }, 1, lookup);
    expect(printedSideOf(chief, { kind: "front" }, toggle, lookup)).toEqual({
      card: byId("50183b"),
      face: { kind: "front" },
    });
    expect(
      printedSideOf(chief, { kind: "front" }, cardSideToggle(chief, { kind: "front" }, 2, lookup), lookup),
    ).toBeNull();
  });

  it("offers nothing for a facedown card or a single-faced one", () => {
    expect(cardSideToggle(byId("50183a"), { kind: "back", back: "encounter" }, 0, lookup)).toBeNull();
    const single = CORE_CARDS.find(
      (c) => c.type === "ally" && c.otherFaceId === undefined && !("flipSide" in c && c.flipSide),
    )!;
    expect(cardSideToggle(single, { kind: "front" }, 0, lookup)).toBeNull();
  });

  it("leaves a main scheme on an environment's back to the scheme's own sheet", () => {
    const environment = POOL_CARDS.find(
      (c) => c.otherFaceId !== undefined && lookup(c.otherFaceId as string)?.type === "main_scheme",
    );
    expect(environment).toBeDefined();
    expect(cardSideToggle(environment, { kind: "front" }, 0, lookup)).toBeNull();
  });

  it("shows the identity face behind a separated identity's support and upgrade sides (SP//dr)", () => {
    // The sides as the engine builds them for the game's pool (`separatedSideCard`).
    const identity = byId("31001a") as HeroIdentityCard;
    const suit = separatedSideCard(identity, "heroCardOtherSide");
    const upgrade = separatedSideCard(identity, "alterEgoCardOtherSide");
    expect(cardSideToggle(suit, { kind: "front" }, 0, lookup)?.label).toBe("Show other side");
    expect(cardSideToggle(suit, { kind: "front" }, 1, lookup)).toMatchObject({
      cardId: "31001a",
      face: { kind: "hero" },
    });
    expect(cardSideToggle(upgrade, { kind: "front" }, 0, lookup)?.label).toBe("Show Peni Parker");
    expect(cardSideToggle(upgrade, { kind: "front" }, 1, lookup)).toMatchObject({
      cardId: "31001a",
      face: { kind: "alterEgo" },
      label: `Show ${upgrade.name}`,
    });
  });
});

describe("SideLabel (issue #1493)", () => {
  it("says what the label names, so the sheet can word it in the card language", () => {
    const chief = lookup("50183a")!;
    expect(cardSideToggle(chief, { kind: "front" }, 0, lookup)?.says).toEqual({
      kind: "name",
      name: "Tactical Officer's Aid",
      cardId: "50183b",
      face: { kind: "front" },
    });
    expect(cardSideToggle(scheme, stageB, 0)?.says).toEqual({ kind: "letter", letter: "A" });
    expect(cardSideToggle(identity("01001a"), { kind: "hero" }, 0)?.says).toEqual({ kind: "alterEgo" });
    expect(cardSideToggle(identity("01001a"), { kind: "hero" }, 1)?.says).toEqual({ kind: "hero" });
  });
});
