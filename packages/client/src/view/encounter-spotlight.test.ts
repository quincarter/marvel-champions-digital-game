import type { GameEvent } from "@mc/engine";
import { beforeAll, describe, expect, test } from "vitest";
import { POOL_DEPS } from "../content/pool.js";
import { LocalEngineHost } from "../engine/local-host.js";
import { SessionStore } from "../store/session-store.js";
import {
  cardSpotlightEndAt,
  cardSpotlightHeld,
  cardSpotlightInspect,
  cardSpotlightInspectable,
  cardSpotlightPress,
  cardSpotlightTimingFor,
  ENCOUNTER_ENTER_MS,
  ENCOUNTER_MIN_READ_MS,
  ENCOUNTER_OUTRO_MS,
  ENCOUNTER_TURN_MS,
  encounterCardRect,
  encounterEndAt,
  encounterFrameAt,
  encounterPress,
  encounterSpotlightAt,
  encounterStartRect,
  encounterTimingFor,
  encounterSpotlightKey,
  encounterTurnAt,
  encounterTypeWordOf,
  spotlightShowedBeat,
  type EncounterTiming,
  turnCardSpotlightsOf,
  turnEncounterSpotlightsOf,
} from "./encounter-spotlight.js";
import { SPOTLIGHT_INTRO_MS, SPOTLIGHT_OUTRO_MS } from "./boost-spotlight.js";
import { encounterHoldAt } from "./villain-phase-reveal.js";
import {
  appendWalkthrough,
  emptyWalkthrough,
  type EncounterTracking,
  type WalkthroughBeat,
} from "./villain-walkthrough.js";

interface Phase {
  readonly beats: readonly WalkthroughBeat[];
  readonly encounter: EncounterTracking;
}

/**
 * Issue #1531: each revealed encounter card gets the boost card spotlight's moment. Played from real Rhino games (ending
 * every turn), whose first villain phases reveal "Shadow of the Past", Vulture and Highway Robbery (seed 11) and
 * Explosion, which surges into Sandman (seed 2026).
 */
async function villainPhase(seed: number): Promise<Phase> {
  const store = new SessionStore(new LocalEngineHost());
  await store.start({
    scenarioId: "rhino",
    difficulty: "standard",
    players: [{ starterDeckId: "core-spider-man-justice" }],
    seed,
  });
  const viewer = store.state.game!.players[0]!.playerId;
  let walkthrough = emptyWalkthrough(store.state.game!.round);
  let began = false;
  for (let step = 0; step < 80 && !store.state.game!.outcome; step++) {
    const { actions } = store.state.legal!;
    if (actions.kind === "choice") {
      await store.resolveChoice(actions.choice.options.slice(0, actions.choice.minSelections).map((o) => o.optionId));
    } else if (actions.kind === "turn") {
      await store.dispatch(actions.legal.find((entry) => entry.action.kind === "endTurn")!.example);
    } else break;
    walkthrough = appendWalkthrough(walkthrough, store.state.lastEvents, store.state.game!, viewer, POOL_DEPS);
    if (walkthrough.activeStep !== null) began = true;
    if (began && walkthrough.complete) break;
  }
  return { beats: walkthrough.steps.flatMap((step) => step.beats), encounter: walkthrough.encounter };
}

const names = { typeOf: () => "Treachery" };
const notFlipped = (): boolean => false;
/** The beats (1-based) a card's reveal is on. */
const revealsOf = (beats: readonly WalkthroughBeat[]): number[] =>
  beats.flatMap((beat, index) => (beat.eventType === "encounterCardRevealed" ? [index + 1] : []));

describe("the encounter card spotlight in the villain phase", () => {
  let three: readonly WalkthroughBeat[];
  let surge: readonly WalkthroughBeat[];
  let threeCards: EncounterTracking;
  let surgeCards: EncounterTracking;
  const at3 = (revealed: number, played = new Set<string>(), flipped: (id: string) => boolean = notFlipped) =>
    encounterSpotlightAt(three, revealed, played, names, flipped, threeCards);

  beforeAll(async () => {
    const [a, b] = await Promise.all([villainPhase(11), villainPhase(2026)]);
    [three, threeCards, surge, surgeCards] = [a.beats, a.encounter, b.beats, b.encounter];
  }, 60_000);

  test("plays on each card's reveal and nowhere else, once", () => {
    const at = revealsOf(three);
    expect(at).toHaveLength(3);
    for (let revealed = 1; revealed <= three.length; revealed++) {
      const spot = at3(revealed);
      expect(spot !== null, `beat ${revealed}`).toBe(at.includes(revealed));
    }
    const first = at3(at[0]!)!;
    expect(first).toMatchObject({ kind: "encounter", card: three[at[0]! - 1]!.encounterInstanceId, faceUp: false });
    // Its words are the phase log's: who revealed which card.
    expect(first.line).toBe(three[at[0]! - 1]!.text);
    expect(first.line).toMatch(/revealed/);
    // The heading never names the card's type until it has turned over: the tag, for then, does.
    expect(first.heading).not.toMatch(/Treachery/);
    expect(first.tag).toBe(`${first.heading} · Treachery`);
    // Played once: a redraw of the same beat starts nothing.
    expect(at3(at[0]!, new Set([first.key]))).toBeNull();
  });

  test("the card dealt in step 3 comes out of its player's pile; one a surge deals comes off the deck", () => {
    const first = at3(revealsOf(three)[0]!)!;
    expect(first).toMatchObject({ from: "dealt", seat: threeCards.dealt[0]!.playerId });
    const [explosion, sandman] = revealsOf(surge);
    const at = (revealed: number) => encounterSpotlightAt(surge, revealed, new Set(), names, notFlipped, surgeCards)!;
    expect(at(explosion!).from).toBe("dealt");
    expect(at(sandman!).from).toBe("deck");
  });

  test("a card in play revealing its new face (a villain's next stage) gets no spotlight: it was never drawn", () => {
    const index = revealsOf(three)[0]!;
    const beats = three.map((beat, i) => (i === index - 1 ? { ...beat, inPlay: true as const } : beat));
    expect(encounterSpotlightAt(beats, index, new Set(), names, notFlipped, threeCards)).toBeNull();
  });

  test("the heading counts the phase's cards as far as the screen has got: a surge card adds to the count", () => {
    const [explosion, sandman] = revealsOf(surge);
    const at = (revealed: number) => encounterSpotlightAt(surge, revealed, new Set(), names, notFlipped, surgeCards)!;
    // One card dealt: no count until the surge deals a second.
    expect(at(explosion!).heading).toBe("Encounter card");
    expect(at(sandman!).heading).toBe("Encounter card 2 of 2");
  });

  test("a card the player flipped over opens on its face", () => {
    const at = revealsOf(three)[0]!;
    const card = three[at - 1]!.encounterInstanceId!;
    expect(at3(at, new Set(), (id) => id === card)!.faceUp).toBe(true);
    const face = encounterFrameAt(ENCOUNTER_ENTER_MS / 2, encounterTimingFor(false, 3, true), true);
    expect(face).toMatchObject({ side: "face", turnScaleX: 1 });
    // One press sends it on: it has nothing to turn.
    expect(encounterPress(encounterTimingFor(false, 3, true), true, ENCOUNTER_ENTER_MS + 50)).toMatchObject({
      releaseMs: ENCOUNTER_ENTER_MS + 50,
    });
  });

  test("Hold each encounter card asks no second press for a card the spotlight showed whose reveal is its last beat", () => {
    // Shadow of the Past and Vulture are one beat each: the hold stops on the reveal itself.
    const [shadow, vulture] = revealsOf(three);
    expect(encounterHoldAt(three, shadow!, new Set())).not.toBeNull();
    expect(encounterHoldAt(three, vulture!, new Set())).not.toBeNull();
    const played = new Set(
      [shadow!, vulture!].map((at) => encounterSpotlightKey(three[at - 1]!.encounterInstanceId!, at)),
    );
    expect(spotlightShowedBeat(three, shadow!, played)).toBe(true);
    expect(spotlightShowedBeat(three, vulture!, played)).toBe(true);
    // Not played (the spotlight off, or a review): the hold stops there as before.
    expect(spotlightShowedBeat(three, shadow!, new Set())).toBe(false);
  });

  test("a card that does more after its reveal still holds on its last beat, for what it did", () => {
    const [explosion, sandman] = revealsOf(surge);
    const explosionId = surge[explosion! - 1]!.encounterInstanceId!;
    // Explosion surges on the beat after its reveal: that beat is the hold, and the spotlight does not touch it.
    expect(encounterHoldAt(surge, explosion!, new Set())).toBeNull();
    expect(encounterHoldAt(surge, explosion! + 1, new Set())).toBe(explosionId);
    const played = new Set([encounterSpotlightKey(explosionId, explosion!)]);
    expect(spotlightShowedBeat(surge, explosion! + 1, played)).toBe(false);
    expect(surge[sandman! - 1]!.text).toMatch(/surge/);
  });
});

describe("encounter cards revealed on a player's turn", () => {
  const reveal = (instanceId: string): GameEvent =>
    ({ type: "encounterCardRevealed", instanceId, cardId: "x", playerId: "p1" }) as unknown as GameEvent;
  const other = { type: "turnEnded" } as unknown as GameEvent;

  test("each reveal is a spotlight, at its place among the command's events, with the log's words", () => {
    const spots = turnEncounterSpotlightsOf(
      [other, reveal("a"), other, reveal("b")],
      { typeOf: (id) => (id === "a" ? "Minion" : null) },
      (event) => (event.type === "encounterCardRevealed" ? `You revealed ${event.instanceId}.` : null),
      (index) => `turn:7:${index}`,
    );
    expect(spots.map((entry) => entry.index)).toEqual([1, 3]);
    expect(spots[0]!.spot).toEqual({
      kind: "encounter",
      key: encounterSpotlightKey("a", "turn:7:1"),
      card: "a",
      heading: "Encounter card",
      tag: "Encounter card · Minion",
      line: "You revealed a.",
      faceUp: false,
      from: "deck",
      seat: "p1",
    });
    // A type with no word of its own is left off the tag.
    expect(spots[1]!.spot.tag).toBe("Encounter card");
  });

  test("a reveal and the boost card its attack takes play in the order they happened, each under its own setting", () => {
    // A treachery revealed on a player's turn whose attack takes a boost card (Stampede: "Rhino attacks you").
    const flip = {
      type: "boostCardFlipped",
      instanceId: "boost",
      enemyInstanceId: "rhino",
      boostIcons: 2,
    } as unknown as GameEvent;
    const names = { nameOf: (id: string) => id, printsBoost: () => false, typeOf: () => "Treachery" };
    const both = (boosts: boolean, reveals: boolean): string[] =>
      turnCardSpotlightsOf(
        [reveal("stampede"), other, flip],
        names,
        () => "You revealed Stampede.",
        (index) => `turn:3:${index}`,
        [],
        { boosts, reveals },
      ).map((spot) => `${spot.kind}:${spot.card}`);
    expect(both(true, true)).toEqual(["encounter:stampede", "boost:boost"]);
    expect(both(true, false)).toEqual(["boost:boost"]);
    expect(both(false, true)).toEqual(["encounter:stampede"]);
    expect(both(false, false)).toEqual([]);
  });

  test("the tag's type words come from the card type, and a type with no word gives none", () => {
    expect(encounterTypeWordOf("side_scheme")).toBe("Side scheme");
    expect(encounterTypeWordOf("treachery")).toBe("Treachery");
    expect(encounterTypeWordOf("evidence")).toBeNull();
    expect(encounterTypeWordOf(undefined)).toBeNull();
  });
});

describe("an encounter card comes in facedown, turns over at a press and goes at the next", () => {
  const click = encounterTimingFor(false, 3, false);

  test("Click: it arrives facedown and waits; a press turns it, the next sends it on, a third ends it", () => {
    expect(encounterFrameAt(0, click, false)).toMatchObject({ travel: 0, side: "back", turned: false });
    const arrived = encounterFrameAt(60_000, click, false);
    expect(arrived).toMatchObject({ travel: 1, side: "back", turnScaleX: 1, turned: false, textAlpha: 0 });
    expect(arrived.headingAlpha).toBe(1);
    expect(encounterEndAt(click, false)).toBe(Number.POSITIVE_INFINITY);

    // A press while it is still coming in turns it as soon as it has arrived.
    const early = encounterPress(click, false, 100);
    expect(early).toMatchObject({ turnMs: 100 });
    if (early === "end") throw new Error("ended");
    expect(encounterFrameAt(ENCOUNTER_ENTER_MS - 1, early, false).side).toBe("back");

    const turned = encounterPress(click, false, 2000);
    if (turned === "end") throw new Error("ended");
    expect(encounterFrameAt(2000 + ENCOUNTER_TURN_MS / 2 + 10, turned, false).side).toBe("face");
    const up = encounterFrameAt(2000 + ENCOUNTER_TURN_MS + 500, turned, false);
    expect(up).toMatchObject({ side: "face", turnScaleX: 1, turned: true, textAlpha: 1 });
    expect(encounterEndAt(turned, false)).toBe(Number.POSITIVE_INFINITY);

    // A press mid-turn (the second of a double tap) is ignored: the face stays up for the next press.
    expect(encounterPress(turned, false, 2100)).toEqual(turned);
    const at = 2000 + ENCOUNTER_TURN_MS + 300;
    const going = encounterPress(turned, false, at);
    if (going === "end") throw new Error("ended");
    expect(encounterEndAt(going, false)).toBe(at + ENCOUNTER_OUTRO_MS);
    expect(encounterPress(going, false, at + 100)).toBe("end");
    expect(encounterFrameAt(encounterEndAt(going, false), going, false).cardAlpha).toBe(0);
  });

  test("Auto: it turns over and goes on its own within the chosen time", () => {
    const auto = encounterTimingFor(true, 3, false);
    expect(encounterEndAt(auto, false)).toBe(3000);
    expect(encounterFrameAt(ENCOUNTER_ENTER_MS + 100, auto, false).turned).toBe(false);
    expect(encounterFrameAt(2000, auto, false).turned).toBe(true);
    // A press before it turns turns it at once; it still goes on its own after.
    const pressed = encounterPress(auto, false, ENCOUNTER_ENTER_MS + 100);
    if (pressed === "end") throw new Error("ended");
    expect(Number.isFinite(encounterEndAt(pressed, false))).toBe(true);
    // Every setting is kept to, the short ones by shortening the wait and the read, down to a read the face can be seen
    // in: the 1.5s setting runs a little long rather than flash the face.
    for (const seconds of [2, 2.5, 3, 5]) {
      expect(encounterEndAt(encounterTimingFor(true, seconds, false), false)).toBe(seconds * 1000);
      expect(encounterEndAt(encounterTimingFor(true, seconds, true), true)).toBe(seconds * 1000);
    }
    for (const faceUp of [false, true]) {
      const short = encounterTimingFor(true, 1.5, faceUp);
      expect(short.holdMs).toBeGreaterThanOrEqual(ENCOUNTER_MIN_READ_MS);
      // The line under the card comes in fully before it goes.
      const leave = encounterEndAt(short, faceUp) - ENCOUNTER_OUTRO_MS;
      expect(encounterFrameAt(leave - 1, short, faceUp).textAlpha).toBe(1);
    }
  });

  test("the kind-neutral helpers give a boost card its own one-press timing", () => {
    const boost = { kind: "boost" } as never;
    const timing = cardSpotlightTimingFor(boost, false, 3);
    expect(timing).toEqual({ holdMs: null, releaseMs: null });
    expect(cardSpotlightEndAt(boost, timing)).toBe(Number.POSITIVE_INFINITY);
    expect(cardSpotlightPress(boost, timing, 1000)).toEqual({ holdMs: null, releaseMs: 1000 });
    const spot = { kind: "encounter", faceUp: false } as never;
    expect(cardSpotlightPress(spot, cardSpotlightTimingFor(spot, false, 3), 1000)).toMatchObject({ turnMs: 1000 });
  });

  test("Inspect works only while the face is up and still there, and stops Auto so the card waits", () => {
    // A boost card: its face is up once the intro has played, and Auto at 3s starts to send it on at 3000 - 650.
    const boost = { kind: "boost" } as never;
    const auto = cardSpotlightTimingFor(boost, true, 3);
    expect(cardSpotlightInspectable(boost, auto, SPOTLIGHT_INTRO_MS - 1)).toBe(false);
    expect(cardSpotlightInspectable(boost, auto, SPOTLIGHT_INTRO_MS)).toBe(true);
    // On Auto it keeps working while the card goes, so a late press opens Inspect instead of skipping the card.
    expect(cardSpotlightInspectable(boost, auto, 3000 - SPOTLIGHT_OUTRO_MS)).toBe(true);
    expect(cardSpotlightInspectable(boost, auto, 3000)).toBe(false);
    const held = cardSpotlightHeld(boost, auto, 1000);
    expect(held).toEqual({ holdMs: null, releaseMs: null });
    expect(cardSpotlightEndAt(boost, held)).toBe(Number.POSITIVE_INFINITY);
    // A press still sends it on afterwards, as on Click to continue.
    expect(cardSpotlightPress(boost, held, 9000)).toEqual({ holdMs: null, releaseMs: 9000 });
    // A late press while Auto sends it on brings it back to wait: nothing plays on under the sheet.
    const late = cardSpotlightHeld(boost, auto, 2500);
    expect(late).toEqual({ holdMs: null, releaseMs: null });
    expect(cardSpotlightEndAt(boost, late)).toBe(Number.POSITIVE_INFINITY);
    // A card the player sent on has no Inspect any more: it goes on as it was.
    const sent = { holdMs: null, releaseMs: 1200 };
    expect(cardSpotlightInspectable(boost, sent, 1199)).toBe(true);
    expect(cardSpotlightInspectable(boost, sent, 1300)).toBe(false);
    expect(cardSpotlightHeld(boost, sent, 1300)).toBe(sent);
    // Already waiting for a press: the same timing, so nothing redraws.
    const click = cardSpotlightTimingFor(boost, false, 3);
    expect(cardSpotlightHeld(boost, click, 1000)).toBe(click);

    // An encounter card facedown: never before it has turned over, so Inspect cannot show the card early.
    const facedown = { kind: "encounter", faceUp: false } as never;
    const waiting = cardSpotlightTimingFor(facedown, false, 3);
    expect(cardSpotlightInspectable(facedown, waiting, 60_000)).toBe(false);
    expect(cardSpotlightHeld(facedown, waiting, 60_000)).toBe(waiting);
    const turned = cardSpotlightPress(facedown, waiting, 1000) as EncounterTiming;
    expect(cardSpotlightInspectable(facedown, turned, 1000 + ENCOUNTER_TURN_MS - 1)).toBe(false);
    expect(cardSpotlightInspectable(facedown, turned, 1000 + ENCOUNTER_TURN_MS)).toBe(true);
    // Auto on an encounter card: held on its face, it no longer ends on its own.
    const autoEncounter = cardSpotlightTimingFor(facedown, true, 3) as EncounterTiming;
    const faceAt = encounterTurnAt(autoEncounter) + ENCOUNTER_TURN_MS;
    const heldEncounter = cardSpotlightHeld(facedown, autoEncounter, faceAt);
    expect(heldEncounter).toMatchObject({ turnMs: autoEncounter.turnMs, holdMs: null, releaseMs: null });
    expect(cardSpotlightEndAt(facedown, heldEncounter)).toBe(Number.POSITIVE_INFINITY);
    expect(cardSpotlightInspectable(facedown, heldEncounter, 60_000)).toBe(true);
  });

  test("a press of Inspect gives the printed card and the held timing, or nothing", () => {
    const boost = { kind: "boost" } as never;
    const auto = cardSpotlightTimingFor(boost, true, 3);
    expect(cardSpotlightInspect(boost, auto, 1000, "01103")).toEqual({
      cardId: "01103",
      timing: { holdMs: null, releaseMs: null },
    });
    // Not yet face up, already going, or no card known: nothing opens.
    expect(cardSpotlightInspect(boost, auto, SPOTLIGHT_INTRO_MS - 1, "01103")).toBeNull();
    expect(cardSpotlightInspect(boost, { holdMs: null, releaseMs: 1200 }, 1300, "01103")).toBeNull();
    // A late press while Auto sends it on opens Inspect and holds the card.
    expect(cardSpotlightInspect(boost, auto, 2500, "01103")).toEqual({
      cardId: "01103",
      timing: { holdMs: null, releaseMs: null },
    });
    // The same for an encounter card: held during its outro, it waits.
    const encounter = { kind: "encounter", faceUp: true } as never;
    const autoEncounter = cardSpotlightTimingFor(encounter, true, 3) as EncounterTiming;
    const outro = cardSpotlightEndAt(encounter, autoEncounter) - 100;
    const heldEncounter = cardSpotlightInspect(encounter, autoEncounter, outro, "01103")!.timing;
    expect(cardSpotlightEndAt(encounter, heldEncounter)).toBe(Number.POSITIVE_INFINITY);
    expect(cardSpotlightInspect(boost, auto, 1000, undefined)).toBeNull();
    const facedown = { kind: "encounter", faceUp: false } as never;
    expect(cardSpotlightInspect(facedown, cardSpotlightTimingFor(facedown, false, 3), 60_000, "01103")).toBeNull();
  });

  test("it starts on its pile at the pile's size, or just under the screen with no pile", () => {
    const view = { x: 0, y: 0, width: 1440, height: 900 };
    const card = encounterCardRect(view, 44, 84);
    expect(card.y).toBeGreaterThan(44);
    expect(card.height).toBeLessThanOrEqual(450);
    const pile = { x: 100, y: 600, width: 60, height: 84 };
    const fromPile = encounterStartRect(view, card, pile);
    expect(fromPile.height).toBe(84);
    expect(fromPile.x + fromPile.width / 2).toBe(130);
    expect(encounterStartRect(view, card, null)).toMatchObject({ y: 916, height: card.height, x: card.x });
  });
});
