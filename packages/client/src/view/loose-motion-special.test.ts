import type { GameEvent, InstanceId, PlayerId, ZoneId } from "@mc/engine";
import { describe, expect, it } from "vitest";
import {
  LOOSE_MOTION_CAP_MS,
  planLooseMotion,
  stillPlan,
  type LooseMotionInput,
  type LooseMotionPlan,
} from "./loose-motion.js";
import { jolt, WORD_MS } from "./loose-motion-special.js";

const p1 = "p1" as PlayerId;
const id = (name: string) => name as InstanceId;
const deck = (name: string): ZoneId => ({ kind: "separateDeck", playerId: p1, name });
const discard = (name: string): ZoneId => ({ kind: "separateDiscard", playerId: p1, name });
const playArea: ZoneId = { kind: "playArea", playerId: p1 };
const resolving: ZoneId = { kind: "resolving", playerId: p1 };

const moved = (card: string, from: ZoneId, to: ZoneId): GameEvent =>
  ({ type: "cardMoved", instanceId: id(card), from, to }) as unknown as GameEvent;
const formChanged = (to: "hero" | "alterEgo"): GameEvent => ({ type: "formChanged", playerId: p1, to });

function plan(events: readonly GameEvent[], extra: Partial<LooseMotionInput> = {}) {
  return planLooseMotion({
    events,
    card: (card) => ({ role: card === "hero" ? "hero" : card === "spell" ? "event" : "enemy", playerId: p1 }),
    beats: [{ anchor: id("villain"), text: "-7" }],
    choicePending: false,
    identity: () => ({ id: id("hero"), traits: [], name: "Hero" }),
    ...extra,
  });
}
const forms = (made: ReturnType<typeof plan>) => made!.acts.flatMap((act) => (act.kind === "form" ? [act.style] : []));

describe("a change of form", () => {
  it.each([
    [["GIANT"], "hero", "grow"],
    [["TINY"], "hero", "shrink"],
    [[], "hero", "flip"],
    // Scott Lang coming back prints neither, and a traited face in alter-ego would still only turn over.
    [["GIANT"], "alterEgo", "flip"],
  ] as const)("with %j to %s is a %s", (traits, to, style) => {
    const made = plan([formChanged(to)], { identity: () => ({ id: id("hero"), traits, name: "" }) });
    expect(forms(made)).toEqual([style]);
    expect(made!.releaseAt).toBeGreaterThan(0);
  });

  it.each([
    ["energy", "Photon", "energy"],
    ["mass", "Dense", "solid"],
    ["mass", "Intangible", "phase"],
    ["suit", "Stealth Suit", null],
  ] as const)("of a %s form card to %s turns the card and shows %s", (formType, formName, style) => {
    const made = plan([
      { type: "additionalFormChanged", playerId: p1, formType, formName, instanceId: id("formCard") },
    ]);
    expect(made!.acts.some((act) => act.kind === "turn" && act.card === "formCard")).toBe(true);
    expect(forms(made)).toEqual(style ? [style] : []);
  });
});

it("lets the table go before a giant lands where the picture of a whole side shows it growing", () => {
  const giant = { identity: () => ({ id: id("hero"), traits: ["GIANT"], name: "" }) };
  const card = plan([formChanged("hero")], giant)!;
  const side = plan([formChanged("hero")], { ...giant, onSide: (each) => each === id("hero") })!;
  expect(side.releaseAt).toBeLessThan(card.releaseAt);
  expect(side.acts).toMatchObject(card.acts.map(({ kind, start, end }) => ({ kind, start, end })));
});

describe("the word a change of form stamps", () => {
  const to = (traits: readonly string[], name: string) =>
    plan([formChanged("hero")], { identity: () => ({ id: id("hero"), traits, name }) })!;
  const formOf = (made: LooseMotionPlan) => made.acts.find((act) => act.kind === "form")!;

  it("is the name on the other side for a plain flip", () => {
    expect(formOf(to([], "Spider-Man"))).toMatchObject({ style: "flip", word: { name: "Spider-Man" } });
    expect(formOf(to(["GIANT"], "Ant-Man"))).toMatchObject({ word: "giant" });
  });

  it.each([[[]], [["GIANT"]], [["TINY"]]])("stays up its whole time with %j, past the card's own turn", (traits) => {
    const made = to(traits, "Ant-Man");
    const act = formOf(made);
    expect(act.kind === "form" && made.endAt - act.wordAt).toBe(WORD_MS);
  });

  it("comes once the other side of a plain flip shows", () => {
    const act = formOf(to([], "Spider-Man"));
    expect(act.kind === "form" && act.wordAt - act.start).toBe(360);
  });

  it("holds nothing back for a teammate's change, which nothing on this table shows", () => {
    expect(plan([formChanged("hero")], { seat: "p2" as PlayerId })).toBeNull();
    expect(plan([formChanged("hero")], { seat: p1 })).not.toBeNull();
  });
});

describe("a change on a card that is doing something else", () => {
  it("waits for the card's own blow", () => {
    const made = plan([
      { type: "cardExhausted", instanceId: id("hero") } as GameEvent,
      {
        type: "damageDealt",
        sourceInstanceId: id("hero"),
        targetInstanceId: id("villain"),
        amount: 3,
      } as unknown as GameEvent,
      formChanged("hero"),
    ]);
    const lunge = made!.acts.find((act) => act.kind === "lunge")!;
    expect(made!.acts.find((act) => act.kind === "form")).toMatchObject({
      start: lunge.end,
      tableAt: made!.releaseAt,
    });
  });

  it("plays one change of face for two on one card, the one with a look of its own", () => {
    const energy = (formName: string): GameEvent => ({
      type: "additionalFormChanged",
      playerId: p1,
      formType: "energy",
      formName,
      instanceId: id(formName),
    });
    const made = plan([energy("Gamma"), energy("Photon"), formChanged("alterEgo")]);
    expect(forms(made)).toEqual(["energy"]);
    expect(made!.acts.find((act) => act.kind === "form")).toMatchObject({ source: "Photon" });
  });
});

describe("a second deck", () => {
  const deckOf = (card: string) => (card === "spell" ? "Invocation" : null);
  const travels = (made: ReturnType<typeof plan>) => made!.acts.flatMap((act) => (act.kind === "travel" ? [act] : []));

  it("casts an Invocation as the card's own doing: it flies from its deck and no hero lunges", () => {
    const made = plan(
      [
        { type: "cardExhausted", instanceId: id("hero") } as GameEvent,
        {
          type: "damageDealt",
          sourceInstanceId: id("hero"),
          targetInstanceId: id("villain"),
          amount: 7,
        } as unknown as GameEvent,
        moved("spell", resolving, discard("Invocation")),
      ],
      { deckOf },
    );
    expect(made!.acts.map((act) => act.kind).sort()).toEqual(["burst", "travel"]);
    expect(travels(made)[0]!.from).toMatchObject({ pile: "separateDeck", name: "Invocation" });
    // The hit shows before the card lands.
    expect(made!.releaseAt).toBeLessThan(travels(made)[0]!.land);
  });

  it("swaps the weather at once, and washes in the new weather's color", () => {
    const made = plan([moved("sun", playArea, deck("Weather")), moved("storm", deck("Weather"), playArea)], {
      cardId: (card) => (card === "storm" ? "36004" : "36002"),
    });
    expect(travels(made).map((act) => act.start)).toEqual([0, 0]);
    // The new weather has no place on a held table, so the table is let go as the cards set off.
    expect(made!.releaseAt).toBe(1);
    expect(made!.acts.filter((act) => act.kind === "wash")).toMatchObject([{ flash: 600 }]);
  });

  it("holds the new weather up as it turns over, and turns the old one face down on its way back", () => {
    const made = plan([moved("sun", playArea, deck("Weather")), moved("storm", deck("Weather"), playArea)]);
    const [old, next] = travels(made);
    expect(old).toMatchObject({ face: "back", held: false, land: 720, flip: { at: 590 } });
    expect(next).toMatchObject({ face: "front", held: true, land: 1500, flip: { at: 315 } });
  });

  it("brings a Gift out only after its Labor has been seen to fall", () => {
    const [gift] = travels(plan([moved("gift", deck("Gift"), playArea)]));
    expect(gift).toMatchObject({ off: 1150, land: 2650, flip: { at: 1465 } });
  });

  it("shows the back of a Ninja card going into the encounter deck", () => {
    const made = plan([moved("ninja", deck("Ninja"), { kind: "encounterDeck" } as ZoneId), formChanged("hero")]);
    expect(travels(made)[0]).toMatchObject({ face: "back", flip: null });
    // The hero turns once the card is away, and keeps its old face from when the table is let go until then.
    expect(made!.releaseAt).toBe(720);
    expect(made!.acts.find((act) => act.kind === "form")).toMatchObject({ start: 870, tableAt: 720 });
  });

  it("flies nothing when a discard is shuffled back", () => {
    expect(plan([moved("spell", discard("Invocation"), deck("Invocation"))])).toBeNull();
  });

  it("stays under the cap after an attack has used the time", () => {
    const made = plan([
      {
        type: "damageDealt",
        sourceInstanceId: id("hero"),
        targetInstanceId: id("villain"),
        amount: 3,
      } as unknown as GameEvent,
      moved("gift", deck("Gift"), playArea),
    ]);
    expect(travels(made)).toHaveLength(1);
    expect(made!.endAt).toBeLessThanOrEqual(LOOSE_MOTION_CAP_MS);
    expect(travels(made)[0]!.end).toBeLessThanOrEqual(LOOSE_MOTION_CAP_MS);
    expect(travels(made)[0]!.word).toMatchObject({ word: "laborDone" });
  });

  it("only fades with reduced motion: no wash, no flash, nothing held back", () => {
    const still = stillPlan(
      plan([moved("sun", playArea, deck("Weather")), moved("storm", deck("Weather"), playArea), formChanged("hero")], {
        cardId: () => "36004",
      })!,
    )!;
    expect(still.releaseAt).toBe(0);
    expect(still.cues).toEqual([]);
    expect(still.acts.some((act) => act.kind === "wash")).toBe(false);
    for (const act of still.acts)
      if (act.kind === "travel") expect(act).toMatchObject({ start: 0, land: 0, word: null });
  });
});

describe("a heavy landing", () => {
  it("shakes the whole table, far cards less and later, and a phone less", () => {
    expect(jolt(0, false)).toEqual({ high: 20, wait: 0 });
    expect(jolt(400, false)).toEqual({ high: 15, wait: 88 });
    expect(jolt(2000, false).high).toBe(5);
    expect(jolt(100, true)).toEqual({ high: 9, wait: 35 });
  });
});
