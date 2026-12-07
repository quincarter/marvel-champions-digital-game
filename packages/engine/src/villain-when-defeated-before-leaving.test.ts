/**
 * A villain defeated while others remain stays in play, with its attachments, while its When Defeated abilities
 * resolve, and leaves play after them, its attachments discarded as it goes: RRG 1.8 "When Defeated Abilities" (p. 48),
 * "A defeated card leaves play after its 'When Defeated' ability is resolved", and "Attachment" (p. 8), an attachment
 * stays in play until its host leaves play. Owner decision 2026-12-07 (PR #1311, option A), following RRG 1.8 over the
 * older ruling HoH #158 (Sep 29, 2022), which had the attachment (Taunting Presence) leave first. Synthetic cards: an
 * attachment whose constant stops threat being removed from the main scheme, on a villain whose When Defeated removes
 * threat from it.
 */

import { flat } from "@mc/content";
import { describe, expect, it } from "vitest";
import { replay, startSession } from "./engine.js";
import type { InstanceId } from "./ids.js";
import { activeEncounterDeckId, mustInstance } from "./query.js";
import { cardsInPlay } from "./select.js";
import { createGame } from "./setup.js";
import type { GameState } from "./state.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { driveSession } from "./testing/drive.js";
import { stubAttachment, stubEvent, stubMainScheme, stubTreachery, stubVillain } from "./testing/fixtures.js";
import { DEFAULT_CARDS, DEFAULT_DECK, HERO } from "./testing/scenario.js";
import { copiesOf, encounterCardInVillainArea, playFree } from "./testing/wave3.js";

const RELIEF = stubAbility("relief.when-defeated", {
  trigger: { kind: "whenDefeated" },
  effects: [{ kind: "removeThreat", target: { kind: "mainScheme" }, amount: { kind: "const", value: 3 } }],
});
const LOCK = stubAbility("lock.constant", {
  trigger: { kind: "constant", rules: [{ kind: "threatCannotBeRemoved", target: { categories: ["mainScheme"] } }] },
  effects: [],
});
const SLAY_ABILITY = stubAbility("slay.action", {
  trigger: { kind: "action" },
  effects: [{ kind: "dealDamage", target: { kind: "villain" }, amount: { kind: "const", value: 10 } }],
});
const SLAY = stubEvent({ id: "slay", cost: 0, abilities: [SLAY_ABILITY.ref] });
const FILLER = stubTreachery({ id: "filler", boostIcons: 0 });
const MAIN = stubMainScheme({
  id: "plan",
  stages: [{ startingThreat: flat(5), targetThreat: flat(99), acceleration: flat(0) }],
});
const LOCKING = stubAttachment({ id: "locking", attachesTo: { kind: "villain" }, abilities: [LOCK.ref] });
const PLAIN = stubAttachment({ id: "plain", attachesTo: { kind: "villain" } });
/** "Forced Interrupt: When this card leaves play, place 1 threat on the main scheme." */
const PARTING = stubAbility("parting.interrupt", {
  trigger: { kind: "interrupt", forced: true, on: { on: "cardLeavesPlay", selfIs: "target" } },
  effects: [{ kind: "placeThreat", target: { kind: "mainScheme" }, amount: { kind: "const", value: 1 } }],
});
const LEAVING = stubAttachment({ id: "leaving", attachesTo: { kind: "villain" }, abilities: [PARTING.ref] });
const villain = (id: string) =>
  stubVillain({ id, name: id, stages: [{ hp: flat(10), atk: 0, sch: 0, abilities: [RELIEF.ref] }] });
const FIRST = villain("first");
/** "When Defeated: Set this villain aside." (the Sinister Six villains' own text, synthetic). */
const ASIDE = stubAbility("aside.when-defeated", {
  trigger: { kind: "whenDefeated" },
  effects: [{ kind: "setVillainAside", villain: { kind: "self" } }],
});
const LEAVER = stubVillain({
  id: "leaver",
  name: "leaver",
  stages: [{ hp: flat(10), atk: 0, sch: 0, abilities: [ASIDE.ref] }],
});
const SECOND = villain("second");
const deps = depsOf(RELIEF, LOCK, SLAY_ABILITY, PARTING, ASIDE);

/** Two villains (the first active), `card` attached to the first. */
function start(
  card: typeof LOCKING,
  firstVillain = FIRST,
): {
  readonly state: GameState;
  readonly first: InstanceId;
  readonly id: InstanceId;
} {
  const created = createGame(
    {
      seed: 3,
      cards: [...DEFAULT_CARDS, firstVillain, SECOND, MAIN, FILLER, SLAY, LOCKING, PLAIN, LEAVING],
      villainCardId: firstVillain.id,
      villains: [firstVillain, SECOND].map((v) => ({ villainCardId: v.id, encounterDeck: [] })),
      sharedEncounterDeck: true,
      mainSchemeCardId: MAIN.id,
      encounterDeck: [card.id, ...copiesOf(FILLER.id, 20)],
      includeIdentitySets: false,
      players: [{ identityCardId: HERO.id, deck: [...DEFAULT_DECK, ...copiesOf(SLAY.id, 3)] }],
    },
    deps,
  );
  if (!created.ok) throw new Error(created.error.message);
  const begun = driveSession(startSession(created.state), deps).session.state;
  const first = begun.villains.find((v) => v.cardId === firstVillain.id)!.instanceId;
  const taken = encounterCardInVillainArea(begun, card.id);
  const state: GameState = {
    ...taken.state,
    activeVillainId: first,
    villainArea: taken.state.villainArea.filter((id) => id !== taken.id),
    instances: {
      ...taken.state.instances,
      [taken.id]: { ...mustInstance(taken.state, taken.id), attachedTo: first, controllerId: null },
      [first]: { ...mustInstance(taken.state, first), attachments: [taken.id] },
    },
  };
  return { state, first, id: taken.id };
}

const mainThreat = (state: GameState): number => mustInstance(state, state.mainScheme.instanceId).threat;

describe("a defeated villain's When Defeated resolves before it and its attachments leave play (RRG 1.8 pp. 8, 48)", () => {
  it("the attachment's constant still holds during the When Defeated, and the attachment is discarded after; replay deep-equal", () => {
    const { state: before, first, id } = start(LOCKING);
    const threat = mainThreat(before);
    const { state, events, session } = playFree(before, deps, SLAY.id);
    expect(state.villains.find((v) => v.instanceId === first)?.defeated).toBe(true);
    expect(state.villains.find((v) => v.instanceId === first)?.leavesAfterWhenDefeated).toBeUndefined();
    expect(state.outcome).toBeNull();
    expect(mainThreat(state)).toBe(threat);
    expect(cardsInPlay(state)).not.toContain(first);
    expect(cardsInPlay(state)).not.toContain(id);
    expect(state.encounterDecks[activeEncounterDeckId(state)]!.discard).toContain(id);
    // The defeat, then the When Defeated (its removal blocked by the attachment's rule), then the attachment's discard.
    const defeatedAt = events.findIndex((e) => e.type === "characterDefeated" && e.instanceId === first);
    const resolvedAt = events.findIndex(
      (e) => e.type === "abilityResolved" && e.instanceId === first && e.abilityId === RELIEF.ref.id,
    );
    const discardedAt = events.findIndex((e) => e.type === "cardMoved" && e.instanceId === id);
    expect(defeatedAt).toBeGreaterThanOrEqual(0);
    expect(resolvedAt).toBeGreaterThan(defeatedAt);
    expect(discardedAt).toBeGreaterThan(resolvedAt);
    const replayed = replay(session.log, deps);
    if (!replayed.ok) throw new Error(replayed.error.message);
    expect(replayed.state).toEqual(session.state);
  });

  it('an attachment\'s "when this leaves play" interrupt resolves after the When Defeated, as the attachment leaves', () => {
    const { state: before, first, id } = start(LEAVING);
    const threat = mainThreat(before);
    const { state, events, session } = playFree(before, deps, SLAY.id);
    expect(mainThreat(state)).toBe(threat - 3 + 1);
    const whenDefeatedAt = events.findIndex((e) => e.type === "abilityResolved" && e.abilityId === RELIEF.ref.id);
    const interruptAt = events.findIndex((e) => e.type === "abilityResolved" && e.abilityId === PARTING.ref.id);
    const discardedAt = events.findIndex((e) => e.type === "cardMoved" && e.instanceId === id);
    expect(whenDefeatedAt).toBeGreaterThanOrEqual(0);
    expect(interruptAt).toBeGreaterThan(whenDefeatedAt);
    expect(discardedAt).toBeGreaterThan(interruptAt);
    // One interrupt window, on the attachment's own leaving, not on the defeat.
    const windows = events.flatMap((e) =>
      e.type === "windowOpened" && e.timing === "interrupt" ? [e.event.kind] : [],
    );
    expect(windows).toEqual(["cardLeavesPlay"]);
    expect(cardsInPlay(state)).not.toContain(first);
    expect(state.stack).toEqual([]);
    const replayed = replay(session.log, deps);
    if (!replayed.ok) throw new Error(replayed.error.message);
    expect(replayed.state).toEqual(session.state);
  });

  it("control: an attachment without the constant does not stop the When Defeated, and goes with its host", () => {
    const { state: before, first, id } = start(PLAIN);
    const threat = mainThreat(before);
    const { state } = playFree(before, deps, SLAY.id);
    expect(state.villains.find((v) => v.instanceId === first)?.defeated).toBe(true);
    expect(mainThreat(state)).toBe(threat - 3);
    expect(cardsInPlay(state)).not.toContain(id);
  });

  it("a villain that sets itself aside in its own When Defeated discards its tucked cards too (#1324 review); replay deep-equal", () => {
    const { state: staged, first, id } = start(PLAIN, LEAVER);
    // Tuck an encounter card under the villain (surgery).
    const deckId = activeEncounterDeckId(staged);
    const piles = staged.encounterDecks[deckId]!;
    const tucked = piles.deck[0]!;
    const before: GameState = {
      ...staged,
      encounterDecks: { ...staged.encounterDecks, [deckId]: { ...piles, deck: piles.deck.slice(1) } },
      instances: { ...staged.instances, [first]: { ...mustInstance(staged, first), tucked: [tucked] } },
    };
    const { state, session } = playFree(before, deps, SLAY.id);
    expect(state.encounterSetAside).toContain(first);
    expect(mustInstance(state, first).tucked).toEqual([]);
    expect(mustInstance(state, first).attachments).toEqual([]);
    const discard = state.encounterDecks[activeEncounterDeckId(state)]!.discard;
    expect(discard).toContain(tucked);
    expect(discard).toContain(id);
    expect(state.stack).toEqual([]);
    const replayed = replay(session.log, deps);
    if (!replayed.ok) throw new Error(replayed.error.message);
    expect(replayed.state).toEqual(session.state);
  });
});
