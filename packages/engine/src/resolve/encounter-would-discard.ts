/**
 * The "would be discarded" interrupt window in front of a discard from the top of an encounter deck (`TriggerEvent
 * encounterCardBeingDiscarded`, #1552): "Forced Interrupt: When a card is discarded from the top of the encounter deck,
 * put that card into play facedown, engaged with you as a Lilin minion. (Limit once per player per round.)" (Lilin Army,
 * community pack `mephisto-nep` 1.2.6). The encounter deck's counterpart of `resolve/would-discard.ts`, built the same
 * way: nothing is read or announced for a registry with no listener (`listensForEncounterWouldDiscard`), so such a game
 * keeps its log, its state, its random numbers and its replay, and an event goes on the stack only when an ability
 * could react (`heard`).
 *
 * What the rules text settles, and how it is built here:
 *
 * - **The card is known.** It is taken off the top to be discarded, so the window opens with it named and still on
 *   top of the deck; a replacing ability takes it from there (`putIntoPlayFacedown.cards`,
 *   `inEncounterWouldDiscardWindow`).
 * - **A replaced card was never discarded.** RRG 1.8 "Replacement Effect" (p. 37): "When an effect is replaced, it is
 *   no longer considered imminent and no further interrupts or responses to that effect can be triggered"; "Interrupt"
 *   (p. 25). So it gets no `cardDiscardedFromDeck`, is not one of the cards "discarded this way" (`<bind>.count`, the
 *   icon totals, `forEachDiscarded`), and is not the match of "discard cards … until a [X] is discarded", which keeps
 *   discarding to the next match.
 * - **"Discard N cards" does not discard an extra card for a replaced one.** ENGINE READING (#1552): RRG 1.8 "Discard"
 *   (p. 16) and "Encounter Deck" (p. 17, "discard cards from the encounter deck until the discard condition is met or
 *   the encounter deck is empty") do not say whether a replaced discard counts toward N. The closest ruling keeps it
 *   among the N: Masterful Mirage with Maze of Mirrors, "discard 4 … (or as many cards as possible). For any encounter
 *   cards discarded this way, deal them to yourself" (docs/rulings/rrg-1-0-to-1-4/43-sinister-motives-miles-and-gwen.md),
 *   with no extra card discarded. Each card taken off the top is one of the N (`EncounterTopDiscardRun.reached`),
 *   discarded or replaced; the replaced one is simply not discarded.
 * - **Only a discarded last card ends the discard.** RRG 1.8 "Encounter Deck" (p. 17) stops the effect "if the encounter
 *   deck is emptied this way", by its own discard: "Do not continue the discard effect with the newly shuffled encounter
 *   deck." A replaced last card was not discarded; the move that took it reset the deck (`moveCard`,
 *   `resetEncounterDeckIfEmpty`), and the discard goes on from the new deck. NOT SETTLED for the encounter deck: this
 *   follows the January 24, 2025 ruling (docs/rulings/post-rrg-1-6/07-january-2025.md, #69), where Maze of Mirrors
 *   empties Magneto's deck in the middle of Magnetic Pull and "he will keep discarding cards from his newly shuffled
 *   deck". Owner question on #1552 (recommended B, as built; A would stop here).
 * - **Each card has its own window** (RRG 1.8 "Triggering Condition", p. 45), opened as its turn comes, so the next
 *   card is the one on top once the window has closed. **The responses wait for all of them** (RRG 1.8 "Discard",
 *   p. 16: "Responses to the discarding of any of those cards are resolved after all discards are made"): the discards
 *   made meanwhile stay recorded until the effect is done (`DeckDiscard.madeBy`, `announceDeckDiscards`).
 * - **A cost is not replaced.** RRG 1.8 "Cost" (p. 13), as `cardBeingDiscarded` has it: `AbilityCost
 *   .discardFromEncounterDeck` and `encounterLookDiscard` announce nothing.
 *
 * How the effect pauses: the effects frame's cursor stays on the discarding effect while a card waits
 * (`Frame<"effects">.encounterTopDiscard`); the event's apply step discards the card and records it on that frame;
 * once the event has left the stack the effect resumes where it stopped. When it is done it hands what it did to the
 * effect's own resolution (`applyEffect`'s `discardEncounterCards` / `discardEncounterUntil`), which binds and loops
 * exactly as it does for a game with no window.
 */

import type { EngineDeps } from "../abilities.js";
import { type Ctx, pushFrames, setFrame, updateFrame } from "../ctx.js";
import { discardEncounterTopCard } from "../encounter-discard-cost.js";
import { drawEncounterCard, type EncounterDeckDiscarder, leaveCauseSide } from "../effects.js";
import type { InstanceId } from "../ids.js";
import { activeEncounterDeckId, encounterDeckOf, getInstance } from "../query.js";
import { addPools, EMPTY_POOL } from "../resources.js";
import { effectEncounterDeckId, type EffectContext, matchesQuery, resolveValue } from "../select.js";
import type { EffectSpec } from "../spec.js";
import type { EncounterTopDiscardRun } from "../stack.js";
import type { GameState } from "../state.js";
import type { TriggerEvent } from "../trigger-events.js";
import { eventFrame, type Frame } from "./frames.js";
import { heard } from "./triggers.js";

type BeingDiscarded = Extract<TriggerEvent, { kind: "encounterCardBeingDiscarded" }>;
type EncounterTopDiscardEffect = Extract<EffectSpec, { kind: "discardEncounterCards" | "discardEncounterUntil" }>;

const LISTENS = new WeakMap<EngineDeps, boolean>();

/**
 * Whether any ability in the registry triggers on `encounterCardBeingDiscarded`; cached per registry. Only abilities
 * are read: the DSL refuses a lasting `eachTimeUntil` on this event (`checkLastingEncounterWouldDiscard` in
 * `@mc/cards`' validate.ts), which `heard` would otherwise also hear.
 */
export function listensForEncounterWouldDiscard(deps: EngineDeps): boolean {
  const cached = LISTENS.get(deps);
  if (cached !== undefined) return cached;
  const listens = Object.values(deps.abilities).some((definition) => {
    const trigger = definition.trigger;
    if (!("on" in trigger) || !trigger.on) return false;
    const kinds = typeof trigger.on.on === "string" ? [trigger.on.on] : trigger.on.on;
    return kinds.includes("encounterCardBeingDiscarded");
  });
  LISTENS.set(deps, listens);
  return listens;
}

const discarderOf = (frame: Frame<"effects">, context: EffectContext, bind: string | undefined) =>
  ({
    sourceInstanceId: frame.selfInstanceId,
    how: "effect",
    playerId: context.controllerId,
    ...(bind ? { boundOn: { frameId: frame.frameId, slot: bind } } : {}),
    madeBy: frame.frameId,
  }) satisfies EncounterDeckDiscarder;

const recorded = (
  run: EncounterTopDiscardRun,
  id: InstanceId,
  read: Pick<EncounterTopDiscardRun, "boostIcons" | "starIcons" | "resources">,
): EncounterTopDiscardRun => ({
  ...run,
  discarded: [...run.discarded, id],
  boostIcons: run.boostIcons + read.boostIcons,
  starIcons: run.starIcons + read.starIcons,
  resources: addPools(run.resources, read.resources),
});

/**
 * `EffectSpec discardEncounterCards` / `discardEncounterUntil` in a game where an ability listens for the "would be
 * discarded" window (see the file comment). Takes one card at a time off the top; a card an ability hears waits in its
 * window, the frame keeping its progress and its cursor, and the effect resumes here once that window has closed.
 * When the discarding is over, returns what it did, with the frame's cursor past the effect and its progress cleared,
 * for the effect's own resolution to finish (`applyEffect`, passed the returned frame); returns null while it waits.
 */
export function stepEncounterTopDiscard(
  ctx: Ctx,
  frame: Frame<"effects">,
  effect: EncounterTopDiscardEffect,
  context: EffectContext,
): Frame<"effects"> | null {
  let run = frame.encounterTopDiscard ?? startRun(ctx, effect, context);
  const by = discarderOf(frame, context, effect.bind);
  const deckId = run.deckId;
  // The card that waited in its window: if its event's apply step discarded it, is it the search's match? A replaced
  // card was not discarded, so it is not (RRG 1.8 "Replacement Effect", p. 37).
  const waited = run.waitingOn;
  if (waited !== undefined) {
    const { waitingOn: _, ...rest } = run;
    run = rest;
    // A replaced last card: the deck was emptied by the replacement, not "this way" (see the file comment), so go on.
    if (run.stopped && !run.discarded.includes(waited)) run = { ...run, stopped: false };
    if (
      effect.kind === "discardEncounterUntil" &&
      run.discarded.includes(waited) &&
      matchesQuery(ctx.state, waited, effect.filter, context)
    )
      run = { ...run, found: waited };
  }
  while (!run.stopped && run.reached < run.limit && run.found === undefined) {
    const id = drawEncounterCard(ctx, deckId);
    if (!id) break;
    const last = encounterDeckOf(ctx.state, deckId).deck.length === 1;
    run = { ...run, reached: run.reached + 1, stopped: last };
    const source = frame.selfInstanceId ? getInstance(ctx.state, frame.selfInstanceId) : undefined;
    const side = leaveCauseSide(ctx.state, source?.cardId);
    const event: BeingDiscarded = {
      kind: "encounterCardBeingDiscarded",
      instanceId: id,
      encounterDeckId: deckId,
      sourceInstanceId: frame.selfInstanceId,
      ...(side ? { by: side } : {}),
      resolvingPlayerId: context.controllerId ?? ctx.state.firstPlayerId,
      frameId: frame.frameId,
      last,
    };
    if (heard(ctx.state, ctx.deps, event)) {
      setFrame(ctx, { ...frame, encounterTopDiscard: { ...run, waitingOn: id } });
      pushFrames(ctx, [eventFrame(ctx, event)]);
      return null;
    }
    run = recorded(run, id, discardEncounterTopCard(ctx, deckId, id, by));
    if (effect.kind === "discardEncounterUntil" && matchesQuery(ctx.state, id, effect.filter, context))
      run = { ...run, found: id };
  }
  const { encounterTopDiscard: _, ...rest } = frame;
  const done: Frame<"effects"> = { ...rest, answer: null, cursor: frame.cursor + 1 };
  setFrame(ctx, done);
  return { ...done, encounterTopDiscard: run };
}

function startRun(ctx: Ctx, effect: EncounterTopDiscardEffect, context: EffectContext): EncounterTopDiscardRun {
  // The deck each effect discards from with no window, so a game is the same whether or not an ability listens:
  // `discardEncounterUntil` reads the effect's encounter deck, `discardEncounterCards` the active villain's
  // (`discardTopOfEncounterDeck`'s default).
  const deckId =
    effect.kind === "discardEncounterUntil"
      ? effectEncounterDeckId(ctx.state, context)
      : activeEncounterDeckId(ctx.state);
  const piles = encounterDeckOf(ctx.state, deckId);
  return {
    deckId,
    reached: 0,
    // A search is bounded by the encounter cards there are, as `discardEncounterUntil` is, so it cannot loop forever.
    limit:
      effect.kind === "discardEncounterCards"
        ? Math.max(0, resolveValue(ctx.state, effect.count, context, ctx.deps))
        : piles.deck.length + piles.discard.length,
    discarded: [],
    boostIcons: 0,
    starIcons: 0,
    resources: EMPTY_POOL,
    stopped: false,
  };
}

/**
 * An `encounterCardBeingDiscarded` whose interrupts have resolved: the card is discarded now if it is still on top of
 * its deck, and recorded on the frame making the discard. One a replacement took away (or that is no longer there) is
 * not discarded and not recorded; the frame resumes with the next card.
 */
export function applyEncounterWouldDiscard(ctx: Ctx, event: BeingDiscarded): void {
  if (encounterDeckOf(ctx.state, event.encounterDeckId).deck[0] !== event.instanceId) return;
  const frame = ctx.state.stack.find((f) => f.frameId === event.frameId);
  const bind = frame?.kind === "effects" ? boundSlotOf(frame) : undefined;
  const read = discardEncounterTopCard(ctx, event.encounterDeckId, event.instanceId, {
    sourceInstanceId: event.sourceInstanceId,
    how: "effect",
    playerId: event.resolvingPlayerId,
    ...(bind ? { boundOn: { frameId: event.frameId, slot: bind } } : {}),
    madeBy: event.frameId,
  });
  updateFrame(ctx, event.frameId, (f) =>
    f.kind === "effects" && f.encounterTopDiscard
      ? { ...f, encounterTopDiscard: recorded(f.encounterTopDiscard, event.instanceId, read) }
      : f,
  );
}

/** The slot the discarding effect at the frame's cursor binds its cards to, if any. */
function boundSlotOf(frame: Frame<"effects">): string | undefined {
  const effect = frame.effects[frame.cursor];
  return effect?.kind === "discardEncounterCards" || effect?.kind === "discardEncounterUntil" ? effect.bind : undefined;
}

/**
 * Whether `id` is the card of an `encounterCardBeingDiscarded` window still on the stack (replaced or not) and still
 * on top of its deck: where a replacing ability takes it from (`putIntoPlayFacedown.cards`, #1552).
 */
export function inEncounterWouldDiscardWindow(state: GameState, id: InstanceId): boolean {
  return state.stack.some(
    (frame) =>
      frame.kind === "event" &&
      frame.event.kind === "encounterCardBeingDiscarded" &&
      frame.event.instanceId === id &&
      encounterDeckOf(state, frame.event.encounterDeckId).deck[0] === id,
  );
}
