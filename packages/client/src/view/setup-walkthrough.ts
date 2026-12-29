/**
 * Setup deal & mulligan (W3, docs/phase4-screen-gaps.md §3 — D06, P13, L05).
 *
 * The dedicated screen shown once, before round 1, in place of the generic
 * pending-choice sheet: villain and main scheme placed, starting threat,
 * setup cards revealed, obligations shuffled in, opening hands, mulligan.
 * Every fact here is read off live `GameState` — the checklist, the current
 * decider, each seat's hand — except two things the engine's *state* only
 * ever shows the *result* of, never the path there: which encounter card was
 * revealed most recently, and how many cards a seat that has already
 * resolved its mulligan actually discarded. Those two live in
 * `SetupWalkthroughLog`, a small accumulator over the same `GameEvent`
 * stream `view/log-lines.ts` already turns into the log — folded forward one
 * command's `events` at a time by the scene, the same way `LogState` is.
 *
 * **Composition** (docs/design-reference.md's `ScreensDesktop_05–06`,
 * `ScreensPhone_02` P13, `ScreensTablet_02–03` L05): an ink void ground
 * throughout. A header bar names the screen and "Step N of M"; below it a
 * row of checklist chips — green check for done, red fill for the step in
 * progress, gray outline for what's still ahead. Desktop and tablet-portrait
 * split the body: a paper-toned "YOUR OPENING HAND — <hero>" panel (full
 * cards, each with its own mulligan toggle, "Mulligan N"/"Keep all N" below
 * it) beside "OTHER SEATS" (kept/still-deciding status cards) on the left,
 * and a persistent sidebar on the right carrying "SETUP CARD REVEALED" (the
 * most recently revealed encounter card, full rules text) over "SETUP LOG"
 * (`view/log-lines.ts`'s own numbered-beat wording). Phone stacks the same
 * five groups in one column, sidebar folded under the body. **Tablet
 * landscape (L05) is a different composition, not a narrower version of the
 * same one**: one column per seat, every seat's hand visible at once — the
 * deciding seat's own column carries the toggles and the commit row: "all
 * four seats mulligan on one screen" is the point of that layout, so this
 * module's `seats[].hand` is what it reads for every seat, not only the one
 * deciding.
 *
 * "Why this matters" (P13) is out of scope — §4 hasn't settled advice text.
 */

import type { AnyCard } from "@mc/content";
import { languageNow, t, tPlural } from "../i18n/translate.js";
import {
  activeVillain,
  cardOf,
  getPlayer,
  playerOrder,
  type EngineDeps,
  type GameEvent,
  type GameState,
  type GameStep,
  type InstanceId,
  type PlayerId,
} from "@mc/engine";
import { artFor, type ArtSource } from "../art/art-source.js";
import { aspectName } from "./aspect-stamp.js";
import { blindRevealOf, eventsForBlindLog, type BlindConfig } from "./civil-war-blind.js";
import { characterPanel, deckAspect, handCardView, schemePanel, type HandCardView } from "./board-model.js";
import { foeWord } from "./foe-words.js";
import { cardDisplayName } from "./hero-names.js";
import { hpNumber } from "./hp-format.js";
import { inspectModel } from "./inspect-model.js";
import { appendEvents, emptyLog, plainLogLine, type LogLine, type LogState } from "./log-lines.js";
import { shownLines } from "./log-words.js";
import { cardName, playerName } from "./names.js";
export { creationEventsOf } from "./creation-events.js";

export type SetupStepState = "done" | "current" | "pending";

export interface SetupChecklistItem {
  readonly key: "placed" | "threat" | "revealed" | "mulligan" | "firstPlayer";
  readonly label: string;
  readonly state: SetupStepState;
}

export type SetupSeatState = "deciding" | "kept" | "mulliganed" | "waiting";

export interface SetupSeatStatus {
  readonly playerId: PlayerId;
  readonly name: string;
  /** "Aggression · obligation Ritual Combat shuffled in", or "" when neither is known. */
  readonly subtitle: string;
  readonly state: SetupSeatState;
  /** "Deciding", "Kept 6 · ready", "Mulliganed 2 · redrawing", "Still deciding", "Waiting for a hand" (nothing dealt). */
  readonly statusLabel: string;
  readonly handSize: number;
  /** Cards actually discarded so far, once resolved; null while still deciding or waiting. */
  readonly mulliganedCount: number | null;
  /** This seat's current hand, full information — every seat's hand is already dealt (RRG 1.8 Appendix II step 14) and one human plays every seat, so nothing here is hidden from the operator. */
  readonly hand: readonly HandCardView[];
  /**
   * This hand is not this device's to read (a room game's other seat, `view/hand-privacy.ts`, #887): `hand` is empty
   * and the screen draws `handSize` card backs with no names, art or hover.
   */
  readonly handHidden: boolean;
}

export interface SetupRevealedCard {
  readonly instanceId: InstanceId;
  readonly name: string;
  readonly typeLine: string;
  readonly rulesText: string;
  readonly art: ArtSource | null;
}

export interface SetupWalkthroughView {
  readonly stepLabel: string;
  readonly checklist: readonly SetupChecklistItem[];
  /** Whether the opening hands are dealt (RRG 1.8 Appendix II step 14). Before that no seat has kept anything. */
  readonly handsDealt: boolean;
  /** The heroes' obligation cards that went into the encounter deck. */
  readonly obligations: readonly { readonly name: string; readonly art: ArtSource | null }[];
  readonly villainName: string;
  readonly mainSchemeName: string;
  readonly startingThreat: number;
  /** The seat the engine is asking to mulligan right now, or null once every seat has answered. */
  readonly decidingPlayerId: PlayerId | null;
  /** Every seat, in the engine's own order (`playerOrder`) — the order seats are actually asked in. */
  readonly seats: readonly SetupSeatStatus[];
  readonly revealedCard: SetupRevealedCard | null;
  readonly setupLog: readonly LogLine[];
  /** True once `state.step.phase` has left "setup" — the scene's own signal to hand off to the Board. */
  readonly complete: boolean;
}

/** The accumulator: what happened along the way, since the engine's state alone only ever shows where things ended up. */
export interface SetupWalkthroughLog {
  readonly log: LogState;
  /** Every `encounterCardRevealed` instance seen so far, in order; the panel shows the last one. */
  readonly revealedInstanceIds: readonly InstanceId[];
  /** How many cards each seat actually discarded for its mulligan, once that seat's `resolveChoice` has landed. */
  readonly mulliganedCounts: Readonly<Partial<Record<PlayerId, number>>>;
  /**
   * The shuffle key `gameCreated` names — a real event, not a fabricated one — for the "Seed …" line
   * `staticSetupLines` prepends. Null until that event has been seen (never, in practice: it is always
   * the very first event of the very first command, so it is set on the first `advanceSetupWalkthroughLog` call).
   */
  readonly seed: number | null;
}

export const emptySetupWalkthroughLog = (): SetupWalkthroughLog => ({
  log: emptyLog(),
  revealedInstanceIds: [],
  mulliganedCounts: {},
  seed: null,
});

/**
 * Folds one command's `events` onto the accumulator. Safe to call with every
 * command's events while the setup scene is alive, including the very first
 * (which is where every Core scenario's villain/scheme placement and any
 * setup-triggered reveal actually happens) — `appendEvents` already skips
 * whatever isn't player-readable, and a hand discard there reads as the
 * mulligan's (or, from an effect, names its card: issue #1060).
 */
export function advanceSetupWalkthroughLog(
  accumulator: SetupWalkthroughLog,
  events: readonly GameEvent[],
  state: GameState,
  perspectiveId: PlayerId | null,
  deps: EngineDeps,
): SetupWalkthroughLog {
  const log = appendEvents(accumulator.log, events, state, perspectiveId, deps);
  const revealedInstanceIds = [
    ...accumulator.revealedInstanceIds,
    ...events
      .filter(
        (event): event is Extract<GameEvent, { type: "encounterCardRevealed" }> =>
          event.type === "encounterCardRevealed",
      )
      .map((event) => event.instanceId),
  ];
  // Summed: a seat with an additional mulligan (docs/phase7-wave5.md §3.26) discards once per pass.
  const mulliganedCounts = addCounts(accumulator.mulliganedCounts, mulliganedCountsOf(events));
  const seed =
    accumulator.seed ??
    events.find((event): event is Extract<GameEvent, { type: "gameCreated" }> => event.type === "gameCreated")?.seed ??
    null;
  return { log, revealedInstanceIds, mulliganedCounts, seed };
}

/** How many cards each seat discarded for its mulligans in `events` (a seat with none is left out). */
export function mulliganedCountsOf(events: readonly GameEvent[]): Readonly<Partial<Record<PlayerId, number>>> {
  const counts: Partial<Record<PlayerId, number>> = {};
  for (const event of events) {
    if (event.type !== "cardDiscardedFromHand" || event.why?.kind !== "mulligan") continue;
    counts[event.playerId] = (counts[event.playerId] ?? 0) + 1;
  }
  return counts;
}

type SeatCounts = Readonly<Partial<Record<PlayerId, number>>>;

function addCounts(a: SeatCounts, b: SeatCounts): SeatCounts {
  if (Object.keys(b).length === 0) return a;
  const sum: Partial<Record<PlayerId, number>> = { ...a };
  for (const [id, count] of Object.entries(b) as [PlayerId, number][]) sum[id] = (sum[id] ?? 0) + count;
  return sum;
}

/**
 * The accumulator with its mulligan counts read from every command the game has run (the store's `commandTrail`, one
 * entry with its events per command), not only from the updates this screen folded one by one (#1358). An online room's
 * update can arrive without its events (a guest's catch-up batch, a reconnect's log, a host resumed from its save), and
 * the screen can open after some seats have answered: either way the folded counts miss those seats, which then read
 * "Kept" though they mulliganed. The trail has every command's events, on the host and on every guest.
 *
 * `version` is the table's command count. A trail that holds every command is the whole truth (an Undo that cut it
 * takes its mulligans back with it). One a command short is the host's own command, which joins the trail just after
 * its update lands: that update's `lastEvents` are the missing command's, so they are added. A trail further behind
 * than that is not read, and the folded counts stand.
 */
export function withTrailMulligans(
  accumulator: SetupWalkthroughLog,
  trail: readonly { readonly events: readonly GameEvent[] }[],
  version: number,
  lastEvents: readonly GameEvent[],
): SetupWalkthroughLog {
  const missing = version - trail.length;
  if (missing > 1) return accumulator;
  const fromTrail = mulliganedCountsOf(trail.flatMap((entry) => entry.events));
  const mulliganedCounts = missing === 1 ? addCounts(fromTrail, mulliganedCountsOf(lastEvents)) : fromTrail;
  return { ...accumulator, mulliganedCounts };
}

/** What the setup screen reads off each store update (`SessionState`'s fields of the same names). */
export interface SetupWalkthroughUpdate {
  readonly version: number;
  readonly lastEvents: readonly GameEvent[];
  /** A catch-up's whole history (a guest's batch, a reconnect, a resumed save); empty on an ordinary update. */
  readonly resumedHistory: readonly GameEvent[];
  readonly commandTrail: readonly { readonly events: readonly GameEvent[] }[];
  /** The game's creation events, as the store keeps them (`creationEventsOf`); null when it never saw them. */
  readonly creationEvents: readonly GameEvent[] | null;
  /** The game's config: a blind game's log never names its hidden stage 2 (Pause and a bug report read this log). */
  readonly config?: BlindConfig | null;
}

/** The setup screen's running state: the accumulator it draws, and what it needs to build that again from scratch. */
export interface SetupWalkthroughTracker {
  readonly log: SetupWalkthroughLog;
  /**
   * The events from before the first command (the game's creation: the seed, the setup reveals), or null while they
   * are not known (a screen that opened after the first update). With the trail, they make the whole game.
   */
  readonly base: readonly GameEvent[] | null;
  /** The update last read, by identity, so the store notifying the same update again changes nothing. */
  readonly seen: SetupWalkthroughUpdate | null;
}

export const emptySetupWalkthroughTracker = (): SetupWalkthroughTracker => ({
  log: emptySetupWalkthroughLog(),
  base: null,
  seen: null,
});

/**
 * The setup screen's tracker after a store update (#1358). The screen used to fold each update's own events onto what
 * it had, so whatever came without them was lost: a guest's catch-up, a reconnect's log, a resumed save, a seat that
 * answered before the screen opened. Those seats read "Kept" though they mulliganed. Now the accumulator is built from
 * the game's whole history whenever it is known, in this order:
 *
 * 1. A catch-up's history (`resumedHistory`, new by identity) is the authority: the log is built again from it, also
 *    when the command count did not change (a reconnect to a log the host cut and played again).
 * 2. Otherwise, a trail that holds every command (`commandTrail`, one entry with its events per command, on the host
 *    and on every guest) built on the creation events (the store's, kept for the whole game, so a screen opened
 *    mid-setup has them too): an Undo that cut the trail takes its lines, reveals and counts with it. Without the
 *    creation events (never, in practice) the trail alone is built on, keeping the seed already seen.
 * 3. Otherwise (the host's own command joins the trail one notification after its update) the update's events are
 *    folded on, and the mulligan counts are still read off the trail.
 */
export function trackSetupWalkthrough(
  tracker: SetupWalkthroughTracker,
  update: SetupWalkthroughUpdate,
  state: GameState,
  perspectiveId: PlayerId | null,
  deps: EngineDeps,
): SetupWalkthroughTracker {
  const seen = tracker.seen;
  if (
    seen &&
    seen.version === update.version &&
    seen.lastEvents === update.lastEvents &&
    seen.resumedHistory === update.resumedHistory &&
    seen.commandTrail === update.commandTrail &&
    seen.creationEvents === update.creationEvents
  )
    return tracker;
  const blind = blindRevealOf(update.config, state);
  const fold = (log: SetupWalkthroughLog, events: readonly GameEvent[]): SetupWalkthroughLog =>
    advanceSetupWalkthroughLog(log, eventsForBlindLog(events, blind), state, perspectiveId, deps);
  const rebuild = (events: readonly GameEvent[]): SetupWalkthroughLog => {
    const built = fold(emptySetupWalkthroughLog(), events);
    // A history without the game's creation keeps the seed already seen.
    return built.seed === null ? { ...built, seed: tracker.log.seed } : built;
  };
  const trailEvents = update.commandTrail.flatMap((entry) => entry.events);
  const complete = update.commandTrail.length >= update.version;

  const history = update.resumedHistory;
  if (history.length > 0 && history !== seen?.resumedHistory) {
    const known = update.creationEvents ?? tracker.base;
    // A history that starts at the game's creation is the whole game. One of commands only keeps the creation already
    // known (its reveals and log lines) in front of it, as the trail rebuild below does.
    if (!history.some((event) => event.type === "gameCreated")) {
      return { log: rebuild([...(known ?? []), ...history]), base: known, seen: update };
    }
    const commandsFrom = history.length - trailEvents.length;
    const base = complete && commandsFrom >= 0 ? history.slice(0, commandsFrom) : known;
    return { log: rebuild(history), base, seen: update };
  }
  // The creation events: the first update's own, on a screen that saw the game start. Only an update that holds the
  // game's creation counts: a later version-0 update (a seat taken, an Undo back to the start) carries none.
  const created = update.version === 0 && update.lastEvents.some((event) => event.type === "gameCreated");
  const base = update.creationEvents ?? tracker.base ?? (created ? update.lastEvents : null);
  if (complete) return { log: rebuild([...(base ?? []), ...trailEvents]), base, seen: update };

  const fresh = seen === null || seen.version !== update.version || seen.lastEvents !== update.lastEvents;
  const folded = fresh ? fold(tracker.log, update.lastEvents) : tracker.log;
  return {
    log: withTrailMulligans(folded, update.commandTrail, update.version, update.lastEvents),
    base,
    seen: update,
  };
}

/** How far setup has got, as this screen tells it (its checklist's chips and whether hands are dealt). */
export type SetupProgress = "beforeScenario" | "resolvingSetup" | "mulligan" | "playerSetup" | "done";

/**
 * A step kind with no place here is a type error, never a chip that silently reads as done (issue #1677). An older build
 * in a newer host's room can still meet one: `fallback` keeps its screen up.
 */
const unmapped = <T>(_step: never, fallback: T): T => fallback;

/**
 * Where a `GameStep` stands. A campaign window pushes its instructions after moving the step on, so a choice one of them
 * asks reads as the step that follows the window; a `scenarioSetup` step is therefore a campaign asking before the
 * scenario is set up ("rejoin or sit out"), over a table with no threat, no setup cards and no hands.
 */
export function setupProgressOf(step: GameStep): SetupProgress {
  if (step.phase !== "setup") return "done";
  switch (step.kind) {
    case "campaignWindow":
      switch (step.window) {
        case "beforeScenarioSetup":
          return "beforeScenario";
        case "afterScenarioSetup":
        case "beforeStartingHands":
        case "beforePlayerSetup":
          return "resolvingSetup";
        case "afterMulligans":
          return "playerSetup";
        default:
          return unmapped(step.window, "resolvingSetup");
      }
    case "scenarioSetup":
      return "beforeScenario";
    case "villainSetupAbilities":
    case "scenarioSetupInstructions":
    case "teamScenarioSetup":
    // The step a standalone game sits on while the scenario's own setup abilities are still resolving.
    case "drawStartingHands":
      return "resolvingSetup";
    case "mulligan":
      return "mulligan";
    case "playerSetupAbilities":
      return "playerSetup";
    default:
      return unmapped(step, "resolvingSetup");
  }
}

/** Opening hands are dealt once setup is past the draw. */
const handsDealtAt = (progress: SetupProgress): boolean =>
  progress === "mulligan" || progress === "playerSetup" || progress === "done";

const CHIP_ORDER: readonly SetupProgress[] = ["beforeScenario", "resolvingSetup", "mulligan", "playerSetup", "done"];

function stateFor(progress: SetupProgress, chip: "resolvingSetup" | "mulligan" | "playerSetup"): SetupStepState {
  const at = CHIP_ORDER.indexOf(progress);
  const target = CHIP_ORDER.indexOf(chip);
  return at > target ? "done" : at === target ? "current" : "pending";
}

function foeOf(state: GameState, lower: boolean): string {
  return foeWord(cardOf(state, activeVillain(state).instanceId), { lower, lang: languageNow() });
}

function checklistOf(state: GameState, deps: EngineDeps, revealedCount: number): readonly SetupChecklistItem[] {
  const progress = setupProgressOf(state.step);
  const scheme = schemePanel(state, state.mainScheme.instanceId, deps, true);
  const placedLabel = t("setupScreen.checklist.placed", { foe: foeOf(state, false) });
  // Before the scenario is set up nothing is placed yet: the chips say so instead of reading as done.
  const before = progress === "beforeScenario";
  return [
    { key: "placed", label: placedLabel, state: before ? "current" : "done" },
    before
      ? { key: "threat", label: t("setupScreen.checklist.threat"), state: "pending" }
      : { key: "threat", label: t("setupScreen.checklist.threatCount", { count: scheme.threat }), state: "done" },
    {
      key: "revealed",
      label: t("setupScreen.checklist.revealed", { count: revealedCount }),
      state: stateFor(progress, "resolvingSetup"),
    },
    { key: "mulligan", label: t("setupScreen.checklist.mulligan"), state: stateFor(progress, "mulligan") },
    { key: "firstPlayer", label: t("setupScreen.checklist.firstPlayer"), state: stateFor(progress, "playerSetup") },
  ];
}

/** The header's words for the step in progress, sentence-style (the chips' own labels are upper-cased). */
function captionOf(state: GameState, key: SetupChecklistItem["key"] | null): string {
  switch (key) {
    case "placed":
    case "threat":
      return t("setupScreen.caption.placed", { foe: foeOf(state, true) });
    case "revealed":
      return t("setupScreen.caption.resolving");
    case "mulligan":
      return t("setupScreen.caption.mulligan");
    case "firstPlayer":
      return t("setupScreen.caption.firstPlayer");
    case null:
      return t("setupScreen.caption.done");
    default:
      return unmapped(key, t("setupScreen.caption.resolving"));
  }
}

/** RRG 1.8 Appendix II step 4: a hero's own obligation card, shuffled into the encounter deck. Read straight off the printed identity, the same field S3's `view/encounter-preview.ts` reads (no engine re-derivation). */
function obligationOf(state: GameState, playerId: PlayerId, cardsById: ReadonlyMap<string, AnyCard>): AnyCard | null {
  const player = getPlayer(state, playerId);
  if (!player) return null;
  const identity = cardOf(state, player.identity.instanceId);
  if (!identity || identity.type !== "hero_identity") return null;
  return cardsById.get(identity.obligationCardId as string) ?? null;
}

function obligationNoteOf(
  state: GameState,
  playerId: PlayerId,
  cardsById: ReadonlyMap<string, AnyCard>,
): string | null {
  const obligation = obligationOf(state, playerId, cardsById);
  return obligation ? t("setupScreen.seat.obligation", { name: cardDisplayName(obligation) }) : null;
}

/** The obligations this game shuffled in, one a seat: a scenario may leave them out (`includeIdentitySets`). */
function obligationsShown(
  state: GameState,
  cardsById: ReadonlyMap<string, AnyCard>,
): SetupWalkthroughView["obligations"] {
  if (setupProgressOf(state.step) === "beforeScenario") return [];
  const inGame = new Set(Object.values(state.instances).map((instance) => instance?.cardId));
  return playerOrder(state).flatMap(({ playerId }) => {
    const card = obligationOf(state, playerId, cardsById);
    return card && inGame.has(card.id) ? [{ name: cardDisplayName(card), art: artFor(card, { kind: "front" }) }] : [];
  });
}

function seatStatusOf(
  state: GameState,
  accumulator: SetupWalkthroughLog,
  deps: EngineDeps,
  cardsById: ReadonlyMap<string, AnyCard>,
  playerId: PlayerId,
  handVisible: boolean,
): SetupSeatStatus {
  const player = getPlayer(state, playerId);
  const step = state.step;
  const stillDeciding =
    step.phase === "setup" && step.kind === "mulligan" && step.remainingPlayerIds.includes(playerId);
  const isCurrent = state.pendingChoice?.prompt.kind === "mulligan" && state.pendingChoice.playerId === playerId;
  const mulliganed = accumulator.mulliganedCounts[playerId] ?? 0;

  // Nothing dealt yet: no seat has kept or mulliganed anything (issue #1677).
  const dealt = handsDealtAt(setupProgressOf(step));
  const seatState: SetupSeatState = isCurrent
    ? "deciding"
    : stillDeciding || !dealt
      ? "waiting"
      : mulliganed > 0
        ? "mulliganed"
        : "kept";
  const handSize = player?.hand.length ?? 0;
  const statusLabel: string = !dealt
    ? t("setupScreen.seat.noHand")
    : seatState === "deciding"
      ? t("setupScreen.seat.deciding")
      : seatState === "waiting"
        ? t("setupScreen.seat.stillDeciding")
        : seatState === "mulliganed"
          ? t("setupScreen.seat.mulliganed", { count: mulliganed })
          : t("setupScreen.seat.kept", { count: handSize });

  const aspect = deckAspect(state, playerId);
  const subtitle = [aspect ? aspectName(aspect, languageNow()) : null, obligationNoteOf(state, playerId, cardsById)]
    .filter((part): part is string => part !== null)
    .join(" · ");

  return {
    playerId,
    name: playerName(state, playerId),
    subtitle,
    state: seatState,
    statusLabel,
    handSize,
    mulliganedCount: seatState === "waiting" || seatState === "deciding" ? null : mulliganed,
    hand: player && handVisible ? player.hand.map((id) => handCardView(state, id, playerId, deps)) : [],
    handHidden: !handVisible,
  };
}

/**
 * The setup log's own prefix (fidelity pass, 2026-09-18): the facts a real
 * table would read straight off what's on it the moment "Deal it out" lands —
 * the seed, the villain's stage and HP, the main scheme's starting threat, how
 * many obligations were shuffled in, and every seat's dealt hand size. None of
 * this is a fabricated event: it is `GameState` (and one real `gameCreated`
 * event's `seed`, threaded through the accumulator) worded as the log's own
 * beat lines, the same way every other line here is a fact about the state,
 * not a new one invented for the screen. Real events the accumulator has
 * folded since (an encounter reveal, a later mulligan) are appended after
 * these, never before — this is the table as it was dealt, and the log is the
 * table as it has changed since.
 */
export function staticSetupLines(
  state: GameState,
  deps: EngineDeps,
  cardsById: ReadonlyMap<string, AnyCard>,
  seed: number | null,
): readonly LogLine[] {
  const villain = activeVillain(state);
  const villainPanel = characterPanel(state, villain.instanceId, deps);
  const deckSize = state.encounterDecks[villain.encounterDeckId]?.deck.length ?? 0;
  const scheme = schemePanel(state, state.mainScheme.instanceId, deps, true);
  const mainSchemeName = cardName(state, state.mainScheme.instanceId);
  const obligationCount = playerOrder(state).filter(
    (player) => obligationNoteOf(state, player.playerId, cardsById) !== null,
  ).length;
  const handSizes = playerOrder(state).map((player) => getPlayer(state, player.playerId)?.hand.length ?? 0);
  const progress = setupProgressOf(state.step);

  const lines = (texts: readonly string[]): readonly LogLine[] =>
    texts.map((text, index) => ({
      id: `setup-fact-${index}`,
      ref: t("setupScreen.fact.ref"),
      round: 0,
      text,
      tags: [],
      voice: "scenario" as const,
    }));

  // Before the scenario is set up there is nothing to report but the seed: the villain, schemes and hands come next.
  if (progress === "beforeScenario") {
    return lines([seed !== null ? t("setupScreen.fact.seedWaiting", { seed }) : t("setupScreen.fact.waiting")]);
  }
  const at = { name: villainPanel.name, stage: villain.stageIndex + 1 };
  return lines(
    [
      seed !== null ? t("setupScreen.fact.seed", { seed, count: deckSize }) : null,
      villainPanel.hp
        ? t("setupScreen.fact.villainHp", { ...at, hp: hpNumber(villainPanel.hp.max) })
        : t("setupScreen.fact.villain", at),
      t("setupScreen.fact.scheme", { name: mainSchemeName, threat: scheme.threat }),
      obligationCount > 0 ? tPlural("setupScreen.fact.obligations", obligationCount) : null,
      handsDealtAt(progress) ? t("setupScreen.fact.hands", { sizes: handSizes.join(" / ") }) : null,
    ].filter((text): text is string => text !== null),
  );
}

function revealedCardOf(
  state: GameState,
  accumulator: SetupWalkthroughLog,
  deps: EngineDeps,
): SetupRevealedCard | null {
  const instanceId = accumulator.revealedInstanceIds.at(-1);
  if (instanceId === undefined) return null;
  // Any perspective reads the same thing here: a revealed encounter card is public to the whole table
  // (RRG 1.8 "Reveal"), so `firstPlayerId` is a neutral, always-valid viewer rather than "whoever is deciding".
  const model = inspectModel(state, instanceId, null, state.firstPlayerId, deps);
  return { instanceId, name: model.name, typeLine: model.typeLine, rulesText: model.rulesText, art: model.art };
}

export function setupWalkthroughViewOf(
  state: GameState,
  accumulator: SetupWalkthroughLog,
  deps: EngineDeps,
  cardsById: ReadonlyMap<string, AnyCard>,
  /** Whether a seat's hand is drawn face up on this device; the default shows every hand (`view/hand-privacy.ts`). */
  handVisible: (playerId: PlayerId) => boolean = () => true,
): SetupWalkthroughView {
  const revealedCount = accumulator.revealedInstanceIds.length;
  const checklist = checklistOf(state, deps, revealedCount);
  const currentIndex = checklist.findIndex((item) => item.state === "current");
  const doneCount = checklist.filter((item) => item.state === "done").length;
  const stepIndex = currentIndex >= 0 ? currentIndex : doneCount;
  const current = currentIndex >= 0 ? checklist[currentIndex] : null;
  // "Step 5 of 6 · opening hands — mulligan": the header's inline caption (fidelity pass, 2026-09-18, D06) —
  // the current step's own checklist label, lowercased, or a wrap-up note once every step is done.
  const stepLabel = t("setupScreen.stepCaption", {
    step: Math.min(stepIndex + 1, checklist.length),
    total: checklist.length,
    doing: captionOf(state, current?.key ?? null),
  });

  const villainName = cardName(state, activeVillain(state).instanceId);
  const mainSchemeName = cardName(state, state.mainScheme.instanceId);
  const startingThreat = schemePanel(state, state.mainScheme.instanceId, deps, true).threat;

  const seats = playerOrder(state).map((player) =>
    seatStatusOf(state, accumulator, deps, cardsById, player.playerId, handVisible(player.playerId)),
  );
  const decidingPlayerId = state.pendingChoice?.prompt.kind === "mulligan" ? state.pendingChoice.playerId : null;

  return {
    stepLabel,
    checklist,
    handsDealt: handsDealtAt(setupProgressOf(state.step)),
    obligations: obligationsShown(state, cardsById),
    villainName,
    mainSchemeName,
    startingThreat,
    decidingPlayerId,
    seats,
    revealedCard: revealedCardOf(state, accumulator, deps),
    setupLog: [
      ...staticSetupLines(state, deps, cardsById, accumulator.seed),
      ...shownLines(accumulator.log).map(plainLogLine),
    ],
    complete: state.step.phase !== "setup",
  };
}
