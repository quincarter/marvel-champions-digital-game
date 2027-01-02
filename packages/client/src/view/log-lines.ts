/**
 * The game log, built from the engine's `GameEvent` stream.
 *
 * The design canvas (Components.dc.html section 05) shows the log as numbered
 * beats with status tags inline, and struck through when a status is spent:
 *
 *     R3.2  You played Stun → STUNNED attached to Klaw.
 *     R3.5  Klaw's attack cancelled — STUNNED discarded.
 *     R3.5  She-Hulk took 0 damage — TOUGH spent.
 *
 * Most `GameEvent`s are bookkeeping the player should never read (stack frames,
 * timing windows, trigger announcements). `logLine` returns null for those, so
 * the log stays a readable account of the table rather than an engine trace.
 * The full trace is still in the session log for replay.
 */

import {
  activeVillain,
  cannotBeDefeated,
  cardOf,
  cardsInPlay,
  cardTypeName,
  getCard,
  getInstance,
  isOwnedEncounterCard,
  maxHitPoints,
  playerCardOwnerOf,
  STATUS_NAMES,
  tuckLimitOf,
  type EngineDeps,
  type GameEvent,
  type GameState,
  type InstanceId,
  type PlayerId,
  type StatusName,
} from "@mc/engine";
import { gameEncounterSetName } from "../content/game-deps.js";
import { GAUNTLET_CARD, STONES } from "./scenery/gauntlet.js";
import { inLanguage, type MessageKey, type Params, type PluralBase } from "../i18n/translate.js";
import { abilityShortLabelOf } from "./ability-label.js";
import { cardNameResolverOf, localizedOptionLabel } from "./option-label-text.js";
import { scenarioAreaLabel } from "./scenario-area-pile.js";
import { facedownRoleName, facedownUntilLater, staysInPlay } from "./facedown-history.js";
import { foeWord } from "./foe-words.js";
import { unavailableOptionLines, unofferedReason } from "./ability-refusal.js";
import { threatBlockedClause } from "./threat-block.js";
import { faceNameThen } from "./log-face-then.js";
import { heroFaceNameAt } from "./hero-names.js";
import { cardName, faceUpName, optionLabelOf, playerName, seatName } from "./names.js";
import { faceVisible } from "./visibility.js";
import { adjustmentText } from "./manual-adjust-model.js";
import { factsOf, headingAfter, thwartsAfter, type LogFacts, type OpenThwart } from "./log-facts.js";
import { cardMentionsOf, type LogCardMention } from "./log-card-mentions.js";
import {
  ENGLISH,
  SEAT_MARK,
  capWord,
  cardWord,
  englishOf,
  listWord,
  msg,
  msgPlural,
  helperWords,
  perLanguage,
  renderWords,
  wordingNow,
  type LineLink,
} from "./log-words.js";
import { LOG_LINES_EN } from "../i18n/log-lines-en.js";
import { followActivations, NO_ACTIVATIONS, type ActivationOutcome, type ActivationState } from "./log-activations.js";
import { keywordWaitsAfter, waitsToSay, type KeywordWait } from "./keyword-waits.js";
import { isLastSpaceTaken } from "./grid-space-name.js";

/**
 * The log's sentences are catalog messages (`i18n/log-lines-en.ts`, issue #1560): a line about a player has a `.you`
 * form for the viewer ("You draw", "Rhino attacks you"), which other languages word with their own verb forms.
 */
type LogKey = Extract<MessageKey, `logLine.${string}`>;
/** A line key with a `<key>.you` form. */
type YouBase = { [K in LogKey]: K extends `${infer B}.you` ? (B extends LogKey ? B : never) : never }[LogKey];
/** A plural line (`<key>_one` / `_other`) with a `<key>.you` plural too. */
type PluralYouBase = {
  [K in Extract<PluralBase, `logLine.${string}`>]: `${K}.you` extends PluralBase ? K : never;
}[Extract<PluralBase, `logLine.${string}`>];

/**
 * A line is built as words in no language yet (`log-words.ts`) and worded when it is drawn: inside this module `t` and
 * `tPlural` make those words rather than text, so the builders below read as ordinary catalog lookups.
 */
const t = msg;
const tPlural = msgPlural;

/** A catalog word for an engine value ("power" counters, "side_scheme"), else the value as the engine has it. */
function wordFor(
  prefix: "logLine.counterType." | "logLine.type." | "logLine.stat.",
  value: string,
  fallback = value,
): string {
  const key = `${prefix}${value}`;
  return Object.hasOwn(LOG_LINES_EN, key) ? t(key as LogKey) : fallback;
}

/**
 * `english`, the printed name of card `cardId`, in the app language when that language's name table is loaded
 * (`card-names.ts`): only a printed name is swapped, so a qualified or role name ("Rhino (2)", "a facedown card") stays.
 */
function localName(state: GameState, cardId: string | undefined, english: string): string {
  if (cardId === undefined) return english;
  if (getCard(state, cardId as Parameters<typeof getCard>[1])?.name !== english) return english;
  return cardWord(cardId, english);
}

/** A card's printed name from its id, in the app language (`localName`); undefined when the pool has no such card. */
function printedName(state: GameState, cardId: Parameters<typeof getCard>[1]): string | undefined {
  const printed = getCard(state, cardId)?.name;
  return printed === undefined ? undefined : localName(state, cardId as string, printed);
}

/** `cardName` in the app language: its placeholder words translated, a printed name in the language's own. */
function shownName(state: GameState, id: InstanceId): string {
  const english = cardName(state, id);
  if (english === "a facedown card") return t("logLine.aFacedownCard");
  if (english === "something") return t("logLine.something");
  return localName(state, state.instances[id]?.cardId as string | undefined, english);
}

/** A card's name as the log words it now (`cardName` in the app language), for a surface that words beside the log. */
export const shownCardName = (state: GameState, id: InstanceId): string =>
  renderWords(shownName(state, id), wordingNow(), false).text;

/** `faceUpName` in the app language. */
const faceUp = (state: GameState, id: InstanceId): string =>
  localName(state, state.instances[id]?.cardId as string | undefined, faceUpName(state, id));

/** A line that opens with a card named only as far as the table may see it ("a facedown card") starts with a capital. */
const cap = capWord;

export type { StatusName };

/** The statuses the client draws as a token: every status card the engine has, not a pack's counters. */
export const isDrawnStatus = (status: string): status is StatusName =>
  (STATUS_NAMES as readonly string[]).includes(status);

/** A status token rendered inside a line; `spent` draws it struck through. */
export interface LogTag {
  readonly status: StatusName;
  readonly spent: boolean;
}

/** Which side of the table the beat came from, for the line's ink treatment. */
export type LogVoice = "player" | "villain" | "scenario" | "win" | "loss";

export interface LogLine {
  /** Stable key for the virtualized list; never reused. */
  readonly id: string;
  /** The design's beat reference: round, then the beat's place in it. */
  readonly ref: string;
  readonly round: number;
  readonly text: string;
  readonly tags: readonly LogTag[];
  readonly voice: LogVoice;
  /** A line the room told (who left, what the host answered): it names other players. */
  readonly room?: true;
  /** The card names `text` prints, which the log draws as links to the card (issue #1340); absent when it names none. */
  readonly cards?: readonly LogCardMention[];
}

/**
 * A line as the log keeps it (issue #1560): plain data, worded in no language yet. `words` is a catalog message with
 * its plain values (`log-words.ts`), `links` the card names it links, by their place in those words; neither holds a
 * game state. `shownLine` words it, in the app's language with the card names it has loaded, when it is drawn.
 */
export interface LogEntry {
  readonly id: string;
  readonly ref: string;
  readonly round: number;
  readonly words: string;
  readonly links: readonly LineLink[];
  readonly tags: readonly LogTag[];
  readonly voice: LogVoice;
  /** `LogLine.room`; its `ref` is worded when shown. */
  readonly room?: true;
  /** Says nothing that happened (a keyword waiting), so "Go back to here" does not land on it (`undoLinesOf`). */
  readonly aside?: true;
  /** What the new tables' log shows of it besides its words (`log-facts.ts`); absent for a line made of plain text. */
  readonly facts?: LogFacts;
}

export interface LogState {
  /** The heading the newest line goes under (`headingAfter`), in no language yet; absent before anything happened. */
  readonly heading?: string;
  /** The enemy attacks and schemes under way, whose lines the new tables' log tells as one row. */
  readonly activations?: ActivationState;
  /** The thwarts under way: a choice in the middle of one puts its threat in a later command. */
  readonly thwarts?: readonly OpenThwart[];
  /** Keywords waiting for a reveal to finish, those already written about included (`keyword-waits.ts`). */
  readonly waits?: readonly KeywordWait[];
  readonly lines: readonly LogEntry[];
  /** Beats so far in the current round, for the `R3.5` reference. */
  readonly round: number;
  readonly beat: number;
  readonly nextId: number;
  /** Encounter cards a surge dealt, so their reveal line can say so when it comes in a later command than the deal. */
  readonly surgeDealt?: readonly InstanceId[];
  /**
   * Encounter cards dealt facedown outside the villain phase's own deals (`DealtBefore`) and not revealed since, so the
   * villain phase walkthrough opened after them can say where they came from (issue #984).
   */
  readonly dealtBefore?: readonly DealtBefore[];
}

/** A line's fields other than its words. */
type LineFields = Omit<LogEntry, "words" | "links">;

/**
 * The card names a line links, found in its English wording (`cardMentionsOf`, which reads the game as it stood) and
 * kept as plain values: each by the card name piece it is, else by its text and which time the line prints it.
 */
function linksOf(words: string, state: GameState, events: readonly GameEvent[], at: number): readonly LineLink[] {
  const english = renderWords(words, ENGLISH);
  return cardMentionsOf(english.text, state, events, at).map((mention): LineLink => {
    const face = mention.face ? { face: mention.face } : {};
    const piece = english.cards.find((card) => card.start === mention.start && card.end === mention.end);
    if (piece) return { cardId: mention.cardId, ...face, index: piece.index };
    const name = english.text.slice(mention.start, mention.end);
    let nth = 0;
    for (
      let from = english.text.indexOf(name);
      from >= 0 && from < mention.start;
      from = english.text.indexOf(name, from + 1)
    ) {
      nth++;
    }
    return { cardId: mention.cardId, ...face, name, nth };
  });
}

/** What dealt an encounter card facedown (`encounterCardDealt`'s source, the engine's own word). */
export type EncounterDealSource = Extract<GameEvent, { type: "encounterCardDealt" }>["source"];

/**
 * An encounter card dealt facedown by something other than the villain phase's step 3 (a card each, hazards) or a
 * surge, which the strip and the log already mark: the card a player is dealt when their deck runs out (RRG 1.8
 * "Player Deck", p. 33), or a card effect. It waits facedown for the next reveal step.
 */
export interface DealtBefore {
  readonly instanceId: InstanceId;
  readonly playerId: PlayerId;
  readonly source: EncounterDealSource;
}

/** Whether a deal by `source` is one `DealtBefore` keeps (not step 3's own, not a surge's). */
export const keepsDealtBefore = (source: EncounterDealSource): boolean =>
  source !== "surge" && source !== "villainPhase" && source !== "hazard";

export const emptyLog = (): LogState => ({ lines: [], round: 0, beat: 0, nextId: 1 });

/** What a single event says, or null when it is engine bookkeeping. */
interface Beat {
  readonly text: string;
  readonly tags?: readonly LogTag[];
  readonly voice: LogVoice;
}

/** The id of the log's opening "Seed …" line (`withSeedLine`). */
export const SEED_LINE_ID = "line-seed";

/**
 * The log with its opening line naming the game's seed, for replaying a game exactly and for bug reports. Added once,
 * before anything else: a log that already has lines (or the seed line) is returned as it is.
 */
export function withSeedLine(log: LogState, seed: number): LogState {
  if (log.lines.length > 0) return log;
  const line: LogEntry = {
    id: SEED_LINE_ID,
    ref: "SEED",
    round: 0,
    words: t("logLine.seed", { seed }),
    links: [],
    tags: [],
    voice: "scenario",
  };
  return { ...log, lines: [line] };
}

/** An attack's or scheme's result line, told what came of it: that is known only after the line is written. */
function withOutcome(line: LogEntry, came: ReadonlyMap<string, ActivationOutcome>): LogEntry {
  const facts = line.facts;
  const role = facts?.role;
  if (facts?.of === undefined || (role?.is !== "attack" && role?.is !== "scheme")) return line;
  const outcome = came.get(facts.of);
  return outcome ? { ...line, facts: { ...facts, role: { ...role, came: outcome } } } : line;
}

/**
 * Folds a command's events onto the log. `state` is the state *after* the
 * command, which is what the client holds; names are resolved from its card
 * pool, so a card that left play is still named.
 */
export function appendEvents(
  log: LogState,
  events: readonly GameEvent[],
  state: GameState,
  perspectiveId: PlayerId | null,
  deps: EngineDeps,
  /** Caps the retained lines so the list never grows without bound. */
  limit = 400,
  /** Find the card names each line prints (`LogLine.cards`); off for a log no one clicks (the exported text). */
  links = true,
  /**
   * What happened between these events and `state`, when they are worded apart from the rest (a reload during the villain
   * phase words the game before the phase first): not given lines here, only read to name a card as it was (#1655).
   */
  after: readonly GameEvent[] = [],
  /**
   * Places in `events` (an event's index) to keep the log of as well, handed to `keep` in order: a resumed game's whole
   * history comes at once, and Undo can go back to any command in it.
   */
  points: readonly number[] = [],
  keep: (log: LogState, point: number) => void = () => {},
): LogState {
  const known = after.length > 0 ? [...events, ...after] : events;
  let round = log.round;
  let beat = log.beat;
  let nextId = log.nextId;
  let heading = log.heading ?? t("logLine.row.setup");
  let activations = log.activations ?? NO_ACTIVATIONS;
  let thwarts = log.thwarts ?? [];
  let waits = log.waits ?? [];
  // One person may play several heroes, each "you" in turn, so the new tables' rows name them all.
  const you = state.players.length > 1 ? null : perspectiveId;
  /** What the attacks and schemes that landed in these events came to. */
  const came = new Map<string, ActivationOutcome>();
  /** Where in the events each was known. */
  const cameAt = new Map<string, number>();
  /** The new lines, made once the loop is done: their fields, their words and the event each says. */
  const fresh: {
    fields: LineFields;
    words: string;
    named?: string;
    at: number;
    heading: string;
    thwarts: readonly OpenThwart[];
    of?: string;
    /** A keyword waiting: says no event of its own, so has no pictures or sums, and links its card from `context`. */
    context?: readonly GameEvent[];
  }[] = [];
  let previous: GameEvent | undefined;
  // Cards a surge dealt that have not been revealed since, kept in event order as the loop runs: a deal from any other
  // source clears the mark (encounter instance ids survive the deck reset), and a reveal uses it up.
  const surgeDealt = [...(log.surgeDealt ?? [])];
  const dealtBefore = [...(log.dealtBefore ?? [])];
  const unmark = (id: InstanceId): void => {
    const i = surgeDealt.indexOf(id);
    if (i >= 0) surgeDealt.splice(i, 1);
    const j = dealtBefore.findIndex((card) => card.instanceId === id);
    if (j >= 0) dealtBefore.splice(j, 1);
  };

  /** The log so far, all but its lines: `made` of the new ones. */
  const soFar = () => ({
    made: fresh.length,
    fields: {
      round,
      beat,
      nextId,
      heading,
      activations,
      thwarts,
      waits,
      surgeDealt: surgeDealt.slice(-40),
      dealtBefore: dealtBefore.slice(-40),
    },
  });
  const kept: { readonly point: number; readonly at: ReturnType<typeof soFar> }[] = [];

  for (const [at, event] of events.entries()) {
    if (points.includes(at)) kept.push({ point: at, at: soFar() });
    if (event.type === "encounterCardDealt") {
      unmark(event.instanceId);
      if (event.source === "surge") surgeDealt.push(event.instanceId);
      else if (keepsDealtBefore(event.source)) {
        dealtBefore.push({ instanceId: event.instanceId, playerId: event.playerId, source: event.source });
      }
    }
    // Sent back to an encounter deck or discard unrevealed (a discard, a reset's reshuffle): it is no longer the surge's
    // facedown card, so a later reveal of it from the deck is not "from surge".
    if (event.type === "cardMoved" && (event.to.kind === "encounterDiscard" || event.to.kind === "encounterDeck")) {
      unmark(event.instanceId);
    }
    if (event.type === "roundStarted") {
      round = event.round;
      beat = 0;
    }
    heading = headingAfter(event, heading, round, state, you);
    const followed = followActivations(activations, event);
    activations = followed.state;
    thwarts = thwartsAfter(thwarts, event);
    waits = keywordWaitsAfter(waits, event);
    if (followed.outcome) {
      came.set(followed.outcome.of, followed.outcome.came);
      cameAt.set(followed.outcome.of, at);
    }
    // A card moving into a scenario area only reads as a *redirect* ("instead of a discard pile") when it actually
    // was on its way to one: `leavePlay` emits `cardDiscardedFromPlay` right before the `cardMoved` it redirects
    // (engine `effects.ts`'s own comment, "The discard is still attempted ... so it is logged as one"). A plain move
    // into a scenario area — The Grand Collection's own Setup, Collector II/III's When Revealed — has no such event
    // in front of it, and calling that "instead of a discard pile" is simply wrong: nothing here was ever headed to
    // one.
    const redirected =
      event.type === "cardMoved" &&
      event.to.kind === "scenarioArea" &&
      previous?.type === "cardDiscardedFromPlay" &&
      previous.instanceId === event.instanceId;
    const burst = { events: known, at, surgeDealt };
    const described = describe(event, state, perspectiveId, deps, redirected, undefined, burst);
    const named =
      links && described && you !== perspectiveId
        ? describe(event, state, you, deps, redirected, undefined, burst)?.text
        : undefined;
    previous = event;
    if (event.type === "encounterCardRevealed") unmark(event.instanceId);
    if (!described) continue;
    // Something is about to happen while a keyword still waits: say why it has not resolved, once, first (#1827).
    const before = waitLinesBefore(waits, state, known, at);
    waits = before.waits;
    for (const { words, context } of before.lines) {
      beat += 1;
      fresh.push({
        fields: { id: `line-${nextId++}`, ref: `R${round}.${beat}`, round, tags: [], voice: "scenario", aside: true },
        words,
        at,
        heading,
        thwarts,
        context,
      });
    }
    beat += 1;
    fresh.push({
      fields: {
        id: `line-${nextId++}`,
        ref: `R${round}.${beat}`,
        round,
        tags: described.tags ?? [],
        voice: described.voice,
      },
      words: described.text,
      ...(named !== undefined && named !== described.text ? { named } : {}),
      at,
      heading,
      thwarts,
      ...(followed.of !== undefined ? { of: followed.of } : {}),
    });
  }

  // Only the lines kept are made, and their card names found: a resumed game folds its whole history here. The log at an
  // earlier point has the lines before that point, older than the newest ones.
  const until = (made: number): number => log.lines.length + made;
  const dropped = Math.max(0, until(kept[0]?.at.made ?? fresh.length) - limit);
  const lines = log.lines.slice(Math.min(dropped, log.lines.length));
  fresh.forEach((line, i) => {
    if (log.lines.length + i < dropped) return;
    const event = known[line.at]!;
    // The exported text (`links` off) shows no pictures or sums, so it needs no facts either.
    const facts =
      links && !line.context
        ? factsOf(event, {
            state,
            viewer: you,
            events: known,
            at: line.at,
            heading: line.heading,
            ...(line.of !== undefined ? { of: line.of } : {}),
            thwarts: line.thwarts,
            card: cardNamer(event, state, undefined, { events: known, at: line.at }),
            shownThen: (id) => shownThen(id, event, state, { events: known, at: line.at }),
            onlyOption: onlyOptionBefore({ events: known, at: line.at }),
            heldAtZero:
              event.type === "damageDealt" &&
              villainHeldAtZero(state, deps, event.targetInstanceId, { events: known, at: line.at }),
          })
        : null;
    lines.push({
      ...line.fields,
      words: line.words,
      links: !links
        ? []
        : line.context
          ? linksOf(line.words, state, line.context, 0)
          : linksOf(line.words, state, known, line.at),
      ...(facts
        ? {
            facts:
              line.named === undefined
                ? facts
                : { ...facts, named: { words: line.named, links: linksOf(line.named, state, known, line.at) } },
          }
        : {}),
    });
  });

  const told = came.size > 0 ? lines.map((line) => withOutcome(line, came)) : lines;
  for (const { point, at } of kept) {
    const end = until(at.made) - dropped;
    const start = Math.max(0, end - limit);
    // An attack still under way there has not come to anything yet.
    const then = told
      .slice(start, end)
      .map((line, i) => ((cameAt.get(line.facts?.of ?? "") ?? -1) < point ? line : lines[start + i]!));
    keep({ lines: then, ...at.fields }, point);
  }
  return { lines: told.slice(Math.max(0, told.length - limit)), ...soFar().fields };
}

/**
 * The lines to put in front of the one `events[at]` is about to get: one for each keyword still waiting for a reveal to
 * finish and not yet written about (`keyword-waits.ts`), with the list so marked. `context` is what the line's card is
 * named and linked from, read at its first event: the wait itself, which names the card being revealed however far back
 * it was revealed, then `events[at]`, which has not happened yet, and the rest. Shared by the log and the villain
 * phase's rail.
 */
export function waitLinesBefore(
  waits: readonly KeywordWait[],
  state: GameState,
  events: readonly GameEvent[],
  at: number,
): {
  readonly waits: readonly KeywordWait[];
  readonly lines: readonly { readonly words: string; readonly context: readonly GameEvent[] }[];
} {
  const toSay = waitsToSay(waits);
  if (toSay.due.length === 0) return { waits: toSay.waits, lines: [] };
  const lines = toSay.due.map(({ said: _said, ...wait }) => {
    const told = { type: "keywordWaits" as const, ...wait };
    const context = [told, ...events.slice(at)];
    const name = cardNamer(told, state, undefined, { events: context, at: 0 });
    return { words: t(`logLine.keywordWaits.${wait.keyword}`, { card: name(wait.revealInstanceId) }), context };
  });
  return { waits: toSay.waits, lines };
}

/**
 * Exposed for tests: one event's line, or null if it isn't player-readable. `redirected` is the one piece of
 * context that depends on the event before it in the same burst (`appendEvents`'s own lookback) — see that
 * function's comment on `cardMoved`/`discardRedirected`.
 */
export function logLine(
  event: GameEvent,
  state: GameState,
  perspectiveId: PlayerId | null,
  deps: EngineDeps,
  redirected = false,
  faceNames?: ReadonlyMap<InstanceId, string>,
  burst?: Burst,
): Beat | null {
  const beat = describe(event, state, perspectiveId, deps, redirected, faceNames, burst);
  return beat ? { ...beat, text: renderWords(beat.text, wordingNow()).text } : beat;
}

/** A beat's text with its status tags written as words, for a surface that draws no chips (the rail, the recap). */
export function beatTextWithStatus(beat: { readonly text: string; readonly tags?: readonly LogTag[] }): string {
  const tags = beat.tags ?? [];
  if (tags.length === 0 || /[.!]$/.test(beat.text)) return beat.text;
  return `${beat.text} ${statusWords(tags)}.`;
}

/**
 * A line as plain text, for a surface with no status chips (the setup log): the Board's log ends "Unus is" and draws a
 * STUNNED chip after it, so a surface without chips must say the word itself.
 */
export function plainLogLine(line: LogLine): LogLine {
  if (line.tags.length === 0 || /[.!]$/.test(line.text)) return { ...line, tags: [] };
  return { ...line, text: `${line.text} ${statusWords(line.tags)}.`, tags: [] };
}

/** "stunned and tough" ("el estado Aturdido", "los estados Aturdido y Duro"), for a surface that draws no chips. */
const statusWords = (tags: readonly LogTag[]): string =>
  renderWords(
    tPlural("logLine.statusWords", tags.length, {
      names: listWord(tags.map((tag) => t(`logLine.statusWord.${tag.status}`))),
    }),
    wordingNow(),
    false,
  ).text;

/** True when an ability's effects hold a play the player must make (`playFromHand.mustPay`, owner rulings 62B and 63B). */
const mustPlayCardIn = (definition: unknown): boolean =>
  definition !== undefined && JSON.stringify(definition).includes('"mustPay":true');

/** What dealt `instanceId`, from the `encounterCardDealt` that follows its move to the dealt pile (null if none does). */
function dealSourceOf(burst: Burst, instanceId: InstanceId): EncounterDealSource | null {
  for (let i = burst.at + 1; i < burst.events.length; i++) {
    const next = burst.events[i]!;
    if (next.type === "encounterCardDealt" && next.instanceId === instanceId) return next.source;
    if (next.type === "cardMoved") return null;
  }
  return null;
}

/** The card is revealed next, before any step change or other move: it was parked, not dealt. */
function revealedAtOnce(burst: Burst, instanceId: InstanceId): boolean {
  for (let i = burst.at + 1; i < burst.events.length; i++) {
    const next = burst.events[i]!;
    if (next.type === "framePushed" || next.type === "framePopped" || next.type === "triggerEvent") continue;
    return next.type === "encounterCardRevealed" && next.instanceId === instanceId;
  }
  return false;
}

/**
 * The name a villain went by when `event` happened, when the same command swaps it for another card of its title
 * afterward (`villainReplaced`, reason `swap`: God of Lies's Avatars). The log is written from the state after the whole
 * command, where the instance already holds the new card, so without this "Loki the Wretch gets 5 shatter counters"
 * reads "Loki the Knave gets ..." (the counters were on the Wretch). A reveal is left alone: it names the card now up.
 */
function swappedOutName(state: GameState, id: InstanceId, event: GameEvent, burst: Burst | undefined): string | null {
  if (!burst || event.type === "encounterCardRevealed" || event.type === "villainReplaced") return null;
  for (let i = burst.at + 1; i < burst.events.length; i++) {
    const later = burst.events[i]!;
    if (later.type === "villainReplaced" && later.instanceId === id && later.reason === "swap") {
      return printedName(state, later.fromCardId) ?? null;
    }
  }
  return null;
}

type AnyCardId = Parameters<typeof getCard>[1];

/** A facedown card's role, for a line about it before a later event in the command took it out of play (#291). */
function hiddenThenName(id: InstanceId, burst: Burst | undefined): string | null {
  const role = burst ? facedownUntilLater(burst.events, burst.at, id) : null;
  return role ? facedownRoleName(role) : null;
}

/**
 * A card that went back into its owner's separate deck in this command instead of leaving play (Daredevil's Sense
 * upgrades): it was faceup in play a moment ago, so the lines about it name it, though by the end of the command it sits
 * hidden in the deck ("a facedown card", issue #782's log).
 */
function returnedCard(id: InstanceId, event: GameEvent, burst: Burst | undefined): AnyCardId | null {
  const returned = [event, ...(burst?.events ?? [])].find(
    (candidate): candidate is Extract<GameEvent, { type: "returnedToSeparateDeck" }> =>
      // `replaced`: it left play (`landedInSeparateDeck`), so the table saw it faceup. A return without it is a move
      // from anywhere, a hidden zone included (an eliminated player's dealt encounter cards), and stays unnamed.
      candidate.type === "returnedToSeparateDeck" && candidate.instanceId === id && candidate.replaced === true,
  );
  return returned?.cardId ?? null;
}

/** The command's whole event list and where `event` sits in it: a few lines read the events around them. */
export interface Burst {
  readonly events: readonly GameEvent[];
  readonly at: number;
  /** One card's own history (Inspect): what the log leaves to another card's line is still told. */
  readonly oneCard?: true;
  /** Where the event's own command ends, when later commands' events follow it for naming only (Inspect). */
  readonly commandEnd?: number;
  /** Cards a surge dealt and not yet revealed, as of this event (`LogState.surgeDealt`, folded in event order). */
  readonly surgeDealt?: readonly InstanceId[];
}

/** The ability whose effects are resolving at this point of the burst: the last `abilityResolved` before it. */
function resolvingAbilityBefore(burst: Burst): Extract<GameEvent, { type: "abilityResolved" }> | null {
  for (let i = burst.at - 1; i >= 0; i--) {
    const earlier = burst.events[i]!;
    if (earlier.type === "abilityResolved") return earlier;
  }
  return null;
}

/** Whether a surge dealt this card and it has not been revealed since: `appendEvents` keeps the list in event order. */
const dealtBySurge = (burst: Burst | undefined, instanceId: InstanceId): boolean =>
  burst?.surgeDealt?.includes(instanceId) ?? false;

/**
 * How a line names a card: as it was when `event` happened, where the command has changed it since (turned over, put
 * back in a deck, advanced a stage).
 */
function cardNamer(
  event: GameEvent,
  state: GameState,
  faceNames: ReadonlyMap<InstanceId, string> | undefined,
  burst: Burst | undefined,
): (id: InstanceId) => string {
  const named = (cardId: AnyCardId | null): string | null => cardId && cardIdName(state, cardId);
  return (id) =>
    faceNames?.get(id) ??
    hiddenThenName(id, burst) ??
    swappedOutName(state, id, event, burst) ??
    named(returnedCard(id, event, burst)) ??
    named(openThenCard(id, state, burst)) ??
    faceNameAsOf(state, id, burst) ??
    shownName(state, id);
}

/** The card a line names though it is hidden by now, for its picture; null for one the table had not seen. */
const shownThen = (id: InstanceId, event: GameEvent, state: GameState, burst: Burst): AnyCardId | null =>
  hiddenThenName(id, burst) === null ? (returnedCard(id, event, burst) ?? openThenCard(id, state, burst)) : null;

/**
 * The face a card showed when this happened, if the command changed it since (`log-face-then.ts`): the threat came off
 * Secure the Landing Pad, not the Cosmo it then turned into (issue #700).
 */
function faceNameAsOf(state: GameState, id: InstanceId, burst: Burst | undefined): string | null {
  const then = burst ? faceNameThen(state, id, burst.events, burst.at) : null;
  return then && localName(state, then.cardId, then.name);
}

/** The name `id` went by when event `at` happened: a main scheme's stage may have changed since. */
export function nameAsOf(state: GameState, id: InstanceId, events: readonly GameEvent[], at: number): string {
  const then = faceNameThen(state, id, events, at);
  return then
    ? renderWords(localName(state, then.cardId, then.name), wordingNow(), false).text
    : shownCardName(state, id);
}

/** A card's printed name from its id, in the app language, for a line that says what a card was when it was public. */
export function shownPrintedName(state: GameState, cardId: Parameters<typeof getCard>[1]): string | undefined {
  const words = printedName(state, cardId);
  return words === undefined ? undefined : renderWords(words, wordingNow(), false).text;
}

function describe(
  event: GameEvent,
  state: GameState,
  viewer: PlayerId | null,
  deps: EngineDeps,
  redirected = false,
  faceNames?: ReadonlyMap<InstanceId, string>,
  burst?: Burst,
): Beat | null {
  const who = (id: PlayerId): string =>
    id === viewer ? `${SEAT_MARK}${t("logLine.you")}` : seatOf(state, id, seatName(state, id, viewer));
  /** "You draw" vs "Spider-Man draws": the line's `.you` form for the viewer, else its own with the seat as `{who}`. */
  const say = (id: PlayerId, base: YouBase, params?: Params): string =>
    id === viewer ? t(`${base}.you` as LogKey, params) : t(base, { ...params, who: who(id) });
  const sayCount = (id: PlayerId, base: PluralYouBase, count: number, params?: Params): string =>
    id === viewer
      ? tPlural(`${base}.you` as PluralBase, count, params)
      : tPlural(base, count, { ...params, who: who(id) });
  /** "your" deck vs "their" deck. */
  const own = (id: PlayerId | null | undefined): string => t(id === viewer ? "logLine.your" : "logLine.their");
  const card = cardNamer(event, state, faceNames, burst);
  const host = (id: InstanceId): string => faceNameAsOf(state, id, burst) ?? faceUp(state, id);
  /** A card every player saw as this happened (a hand discard, a surge), named though it is hidden by now (#1655). */
  const publicCard = (id: InstanceId): string => {
    const cardId = state.instances[id]?.cardId;
    return cardId === undefined || faceVisible(state, id) ? card(id) : cardIdName(state, cardId);
  };
  const foe = (id: InstanceId | undefined): string =>
    perLanguage((lang) => foeWord(id ? cardOf(state, id) : undefined, { lower: true, lang }));
  /** A seat as the object of a phrase: "for you", "para ti". */
  const whom = (id: PlayerId): string =>
    id === viewer ? perLanguage((lang) => (lang === "en" ? who(id) : t("logLine.youObject"))) : who(id);

  switch (event.type) {
    case "roundStarted":
      return { text: t("logLine.round", { round: event.round }), voice: "scenario" };
    // Competitive play (MC56 p. 17): a team met a win condition; the game goes on until both sides have played as many
    // phases. A generic line until the competitive screens word each condition.
    case "teamResultRecorded": {
      const side = state.teams?.find((team) => team.teamId === event.trigger.teamId)?.side;
      const team = side ? t(`logLine.team.${side}`) : t("logLine.team.a");
      return {
        text: t("logLine.teamResult", { team }),
        voice: "scenario",
      };
    }
    // Competitive play (MC56 p. 16): each team's phase in turn; during setup, each team's game area sets up in turn.
    case "activeTeamChanged": {
      const side = state.teams?.find((team) => team.teamId === event.teamId)?.side;
      const team = side ? t(`logLine.team.${side}`) : t("logLine.team.other");
      return { text: t(`logLine.activeTeam.${event.phase}`, { team }), voice: "scenario" };
    }
    /**
     * Most `cardMoved`s are bookkeeping the player watches happen on the board
     * (a card sliding from hand to play). Dealt encounter cards are the
     * exception: RRG "Villain Phase" step 3 moves a card straight into a
     * facedown zone with no other event marking it, so without this case the
     * step produced zero beats and read as broken (the walkthrough showed
     * "Happening now" for every other step but this one).
     *
     * The card is never named here, even though `card()` would resolve to the
     * right name once revealed: this command usually runs step 4 (reveal)
     * right after step 3 in the same burst, so by the *final* state the card
     * may already be faceup in a new zone and `cardName` would say its name —
     * spoiling step 4's own reveal beat by answering it one step early. "A
     * facedown encounter card" is true regardless of what happens later in the
     * same command.
     */
    case "cardMoved":
      // A boost card whose Boost ability attaches it (Red Skull's Luger: "[star] Boost: Attach to Red Skull") moved
      // with no line, so the keyword it gave the attack in progress came from nowhere on the log (issue #623).
      if (event.from.kind === "boost" && event.to.kind === "attachment") {
        return {
          text: t("logLine.boostAttaches", { card: card(event.instanceId), host: card(event.to.hostInstanceId) }),
          voice: "villain",
        };
      }
      if (event.to.kind === "dealtEncounter") {
        // A card parked there from anywhere but an encounter deck (`revealCard`: MojoMania 1B's SHOW environment from
        // a set-aside set, a search, a discard pile) is not dealt to anyone: the reveal's own line follows.
        if (event.from.kind !== "encounterDeck" && event.from.kind !== "dealtEncounter") return null;
        // A reveal outside the villain phase (a setup reveal) parks the card there for a moment too, but is revealed at
        // once, with no step between: that is a reveal, not a deal, and the reveal's own line follows.
        if (burst && revealedAtOnce(burst, event.instanceId)) return null;
        // A surge's own line ("X surges, Y is dealt another encounter card") says it, so this would repeat it (#1006 1.4).
        const dealSource = burst ? dealSourceOf(burst, event.instanceId) : null;
        if (dealSource === "surge" && !burst?.oneCard) return null;
        // A search-and-reveal (Rhino II, The Rose II) parks the card and reveals it in the same breath: not a deal (1.5).
        if (burst && dealSource === "ability" && searchedAndRevealed(burst, event.instanceId)) return null;
        // The deal a deck running out costs (RRG 1.8 "Player Deck", p. 33) says so: that card is revealed in the next
        // villain phase on top of step 3's, and a bare "dealt a facedown encounter card" left it unexplained (#984).
        const deckRanOut = dealSource === "deckReset";
        // A card effect's deal names the effect (#1006 1.5): the defeat or ability it follows in this command.
        const dealtBy = burst && dealSource === "ability" ? effectDealtBy(burst, card) : null;
        const dealt = event.to.playerId;
        return {
          text: say(dealt, "logLine.dealt", {
            because: deckRanOut ? t(dealt === viewer ? "logLine.dealt.because.you" : "logLine.dealt.because") : "",
            by: dealtBy ? t("logLine.paren", { text: dealtBy }) : "",
          }),
          voice: "villain",
        };
      }
      // A card put into play from the encounter discard (Hot Pursuit, The Masters of Evil, Masters of Mayhem): without a
      // line a minion just shows up as a target (#1006 1.3).
      if (event.from.kind === "encounterDiscard" && event.to.kind === "playArea") {
        const engages = cardOf(state, event.instanceId)?.type === "minion";
        return {
          text: engages
            ? say(event.to.playerId, "logLine.fromEncounterDiscard.engages", { card: card(event.instanceId) })
            : t("logLine.fromEncounterDiscard", { card: card(event.instanceId) }),
          voice: "villain",
        };
      }
      // A player's own deck milled onto its discard (Black Cat's Forced Response): a cost's discard has its own line,
      // and so does an elimination's cleanup (issue #1118), which the "out of the game" line says.
      if (
        event.from.kind === "deck" &&
        event.to.kind === "discard" &&
        event.why?.kind !== "playerEliminated" &&
        !burst?.events.some(
          (other) => other.type === "deckDiscardCostSettled" && other.discarded.includes(event.instanceId),
        )
      ) {
        return {
          text: t("logLine.milled", { card: cardIdName(state, event.cardId), own: own(event.from.playerId) }),
          voice: "player",
        };
      }
      // A card discarded from the deck and then added to hand, when it was the deck's last: the emptied deck reshuffled it
      // in between, so it comes back out of the deck (Gamora 19020, issue #1827). Its discard line already named it.
      if (event.from.kind === "deck" && event.to.kind === "hand" && justMilled(burst, event.instanceId)) {
        return {
          text: t("logLine.deckToHand", {
            card: cardIdName(state, event.cardId),
            from: own(event.from.playerId),
            to: own(event.to.playerId),
          }),
          voice: "player",
        };
      }
      // A card taken back from a discard pile (Black Cat adds the [mental] ones): it sat faceup, so it is named.
      if (event.from.kind === "discard" && event.to.kind === "hand") {
        return {
          text: t("logLine.discardToHand", {
            card: cardIdName(state, event.cardId),
            from: own(event.from.playerId),
            to: own(event.to.playerId),
          }),
          voice: "player",
        };
      }
      // A card moving into a scenario area: a card that would have gone to a discard pile went there instead (The
      // Collector's redirect, docs/phase7-wave3.md §3.14) — otherwise silent: the card just vanishes from play with
      // nothing on the log explaining where it went, since it never touches a discard pile a player might think to
      // check. A plain move into the area (The Grand Collection's own Setup, Collector II/III's When Revealed) gets
      // its own, unrelated wording: it was never headed to a discard pile, so saying "instead of" one is wrong.
      if (event.to.kind === "scenarioArea") {
        const { name } = event.to;
        const area = helperWords(() => scenarioAreaLabel(name));
        return redirected
          ? {
              text: t("logLine.intoAreaInstead", {
                card: card(event.instanceId),
                area,
              }),
              voice: "villain",
            }
          : {
              text: t("logLine.intoArea", {
                card: card(event.instanceId),
                area,
              }),
              voice: "villain",
            };
      }
      // The mission area (wave 8 §3.33): in play, under no player's control. A move into it that the area's own
      // `scenarioPlayAreaEntered` already words (the event beside it) is left to that line.
      if (event.to.kind === "scenarioPlayArea") {
        if (event.from.kind === "scenarioPlayArea") {
          return {
            text: t("logLine.areaMove", { card: card(event.instanceId), from: event.from.name, to: event.to.name }),
            voice: "villain",
          };
        }
        const worded = burst?.events.some(
          (other, at) =>
            other.type === "scenarioPlayAreaEntered" &&
            other.instanceId === event.instanceId &&
            Math.abs(at - burst.at) <= 2,
        );
        if (worded) return null;
        return { text: t("logLine.areaPut", { card: card(event.instanceId), area: event.to.name }), voice: "villain" };
      }
      if (event.from.kind === "scenarioPlayArea") {
        return {
          text: t("logLine.areaLeave", { card: card(event.instanceId), area: event.from.name }),
          voice: "villain",
        };
      }
      // docs/phase7-wave10.md §3.15: a defeated ally goes facedown under the main scheme. Seen when it was defeated.
      if (
        event.to.kind === "tucked" &&
        burst?.events.some((other) => other.type === "characterDefeated" && other.instanceId === event.instanceId)
      ) {
        return {
          text: t("logLine.defeatedTucked", {
            card: instancePrintedName(state, event.instanceId) ?? t("logLine.aCardCap"),
            host: host(event.to.hostInstanceId),
          }),
          voice: "villain",
        };
      }
      // docs/phase7-wave10-hero-packs.md H3.12 (Ionic Physiology): a card tucked under another card, and one leaving
      // from under it (the basic attack discards them). A defeated ally's tuck is worded above; a spent tucked card
      // has its own line (`tuckedCardSpent`).
      if (
        event.to.kind === "tucked" &&
        event.from.kind !== "tucked" &&
        !burst?.events.some((other) => other.type === "cardNotTucked" && other.instanceId === event.instanceId)
      ) {
        return {
          text: cap(t("logLine.tucked", { card: card(event.instanceId), host: host(event.to.hostInstanceId) })),
          voice: "player",
        };
      }
      if (
        event.from.kind === "tucked" &&
        event.to.kind === "discard" &&
        !burst?.events.some((other) => other.type === "tuckedCardSpent" && other.instanceId === event.instanceId)
      ) {
        return {
          text: cap(t("logLine.untucked", { card: card(event.instanceId), host: host(event.from.hostInstanceId) })),
          voice: "player",
        };
      }
      // A Labor card (an encounter card a player owns, H3.1) that is defeated or completed reaches the victory display.
      if (event.to.kind === "victoryDisplay" && isOwnedEncounterCard(state, event.instanceId)) {
        return { text: cap(t("logLine.toVictoryDisplay", { card: card(event.instanceId) })), voice: "player" };
      }
      // A card an effect removed from the game (Pirate Commander, Pirate Lackey): the player never learned which one they
      // lost (#1655).
      if (event.to.kind === "removedFromGame" && (event.from.kind === "hand" || event.from.kind === "deck")) {
        const run = event.from.kind === "deck" ? deckRemovalsAround(burst, event.from.playerId) : null;
        const count = run ? run.before + 1 + run.after : 1;
        if (run && count > NAMED_REMOVALS && !burst?.oneCard) {
          return run.before === 0
            ? { text: sayCount(event.from.playerId, "logLine.removedCards", count), voice: "villain" }
            : null;
        }
        return {
          text: say(
            event.from.playerId,
            event.from.kind === "hand" ? "logLine.removedFromHand" : "logLine.removedFromDeck",
            {
              card: cardIdName(state, event.cardId),
            },
          ),
          voice: "villain",
        };
      }
      // A card an effect found in a deck or discard pile and put into play (Build Support, Superpower Training): only the
      // player who found nothing had a line (#1655).
      if (event.why?.kind === "putIntoPlay" && (event.from.kind === "deck" || event.from.kind === "discard")) {
        const pile = event.from.kind;
        const under = event.to.kind === "playArea" ? event.to.playerId : event.from.playerId;
        const params = { card: cardIdName(state, event.cardId) };
        // Under another player's control (Build Support, Make the Call): the event does not say whose effect it was, so
        // the line names whose pile it left and who has it now.
        if (under !== event.from.playerId) {
          return {
            text: say(event.from.playerId, pile === "deck" ? "logLine.fromDeckFor" : "logLine.fromDiscardFor", {
              ...params,
              whom: whom(under),
            }),
            voice: "player",
          };
        }
        return {
          text: say(under, pile === "deck" ? "logLine.fromDeckIntoPlay" : "logLine.fromDiscardIntoPlay", {
            ...params,
            own: own(under),
          }),
          voice: "player",
        };
      }
      // An Infinity Stone put into play from its deck (Thanos, Loki): the card shows on the table, but what it does
      // waits for the Infinity Gauntlet's next Forced Response, so the line says when.
      if (
        event.from.kind === "scenarioDeck" &&
        event.to.kind === "villainArea" &&
        STONES.some((stone) => stone.cardId === event.cardId)
      ) {
        const gauntlet = cardsInPlay(state).find((id) => state.instances[id]?.cardId === GAUNTLET_CARD);
        const params = { card: cardIdName(state, event.cardId) };
        return {
          text: gauntlet
            ? t("logLine.stoneEnters.gauntlet", { ...params, gauntlet: card(gauntlet) })
            : t("logLine.stoneEnters", params),
          voice: "villain",
        };
      }
      // An attachment changing hosts by an ability (the Power Stone, #1655). A move its holder leaving play caused, or
      // one that changed who controls it, has its own line.
      if (
        event.from.kind === "attachment" &&
        event.to.kind === "attachment" &&
        !hostMoveTold(burst, event.instanceId)
      ) {
        return {
          text: cap(
            t("logLine.attachmentMoves", {
              card: card(event.instanceId),
              from: host(event.from.hostInstanceId),
              to: host(event.to.hostInstanceId),
            }),
          ),
          voice: "scenario",
        };
      }
      // A minion a card held (Thunderbolt Backup's end-of-round swap) comes off it and engages a player: the engine
      // records only the move, so without this line the swap read as one minion being held and nothing else.
      if (
        event.from.kind === "attachment" &&
        event.to.kind === "playArea" &&
        cardOf(state, event.instanceId)?.type === "minion" &&
        !burst?.events.some((other) => other.type === "cardDetached" && other.instanceId === event.instanceId)
      ) {
        return {
          text: say(event.to.playerId, "logLine.leavesHost", {
            card: card(event.instanceId),
            host: host(event.from.hostInstanceId),
          }),
          voice: "villain",
        };
      }
      return null;
    // A set-aside modular set joining the deck (Mojo's 1B, The Hood): which one, since the board only shows a deck grow.
    case "setAsideModularSetShuffledIn":
      return {
        text:
          event.placement === "shuffledOnTop"
            ? t("logLine.setShuffledOnTop", { set: setLabel(event.encounterSetId) })
            : t("logLine.setShuffledIn", { set: setLabel(event.encounterSetId) }),
        voice: "scenario",
      };
    case "villainAdded":
      return {
        // A card in play as a minion that is a villain again where it is (Whisper in the Dark leaving it).
        text: event.asStatusChange
          ? t("logLine.villainAgain", { card: card(event.instanceId), foe: foe(event.instanceId) })
          : t("logLine.villainJoins", { card: card(event.instanceId), foe: foe(event.instanceId) }),
        voice: "villain",
      };
    case "villainRemoved":
      return { text: t("logLine.villainRemoved", { card: card(event.instanceId) }), voice: "villain" };
    case "villainSetAside":
      return { text: t("logLine.villainSetAside", { card: card(event.instanceId) }), voice: "villain" };
    case "villainReplaced": {
      const foeOf = (id: typeof event.fromCardId): string =>
        perLanguage((lang) => foeWord(getCard(state, id), { lower: true, lang }));
      const from = printedName(state, event.fromCardId);
      const to = printedName(state, event.toCardId);
      if (event.reason === "swap") {
        return {
          text: t("logLine.villainSwap", {
            from: from ?? t("logLine.theFoe", { foe: foeOf(event.fromCardId) }),
            to: to ?? t("logLine.anotherCard"),
          }),
          voice: "villain",
        };
      }
      const incoming = to ?? t("logLine.anotherFoe", { foe: foeOf(event.toCardId) });
      return {
        text: from
          ? t("logLine.villainReplace", { to: incoming, from })
          : t("logLine.villainReplace.defeatedFoe", { to: incoming, foe: foeOf(event.fromCardId) }),
        voice: "villain",
      };
    }
    case "scenarioDeckReset":
      return { text: t("logLine.scenarioDeckReset", { name: event.name }), voice: "scenario" };
    case "separateDeckReset":
      return {
        text: say(event.playerId, "logLine.separateDeckReset", { name: event.name }),
        voice: "player",
      };
    // RRG 1.8 FAQ "Hercules Hero Pack - Labor Cards" (p. 65): a revealed attachment that found nothing to attach to.
    case "revealedCardDiscarded":
      return {
        text: cap(say(event.playerId, "logLine.revealedNoHost", { card: card(event.instanceId) })),
        voice: "villain",
      };
    // docs/phase7-wave10-box-heroes.md B3.1 (Hunted): the board shows nothing change for the upgrade, so say why.
    case "playedUpgradeHasNoHost":
      return {
        text: cap(t("logLine.upgradeNoHost", { card: card(event.instanceId) })),
        voice: "player",
      };
    // Issue #1655: preventing damage that is a cost leaves the cost unpaid (RRG 1.8 "Cost", p. 14), and nothing on the
    // board says why the ability then did nothing. An unpaid play or resource ability has its own line right after.
    case "costDamageSettled": {
      if (!event.stoppedAbility) return null;
      return {
        text: cap(
          t("logLine.costDamageNotPaid", {
            card: event.instanceId === null ? t("logLine.theAbility") : card(event.instanceId),
            taken: event.taken,
            amount: event.amount,
          }),
        ),
        voice: "player",
      };
    }
    // Issue #1235: the card left the table without entering play, so say why.
    case "playCostNotPaid":
      return {
        text: cap(t("logLine.playCostNotPaid", { card: card(event.instanceId) })),
        voice: "player",
      };
    // Issue #1235 (owner ruling B): a resource ability's own cost failed, so its resources were not generated.
    case "resourceCostNotPaid": {
      const lost = poolWords(event.lost) || t("logLine.nothing");
      const rest =
        event.stillCovered === null
          ? ""
          : t(event.stillCovered ? "logLine.resourceCostNotPaid.covered" : "logLine.resourceCostNotPaid.short");
      return {
        text: cap(t("logLine.resourceCostNotPaid", { card: card(event.instanceId), lost, rest })),
        voice: "player",
      };
    }
    case "paymentShortfallSettled": {
      const target = event.payingForInstanceId === null ? t("logLine.theAbility") : card(event.payingForInstanceId);
      return {
        text: cap(
          event.covered
            ? say(event.playerId, "logLine.shortfallCovered", { target, pool: poolWords(event.pool) })
            : say(event.playerId, "logLine.shortfallNotCovered", { target }),
        ),
        voice: "player",
      };
    }
    // Issue #1235: a cost left unpaid stopped what it paid for, which the board shows only by nothing happening.
    case "unpaidCostStopped": {
      // An "(attack)" ability's attack goes on without the one enemy whose additional cost to attack was not paid.
      if (event.targetInstanceId !== undefined) {
        return {
          text: cap(t("logLine.unpaid.target", { card: card(event.instanceId), target: card(event.targetInstanceId) })),
          voice: "player",
        };
      }
      return {
        text: cap(t(`logLine.unpaid.${event.stopped}`, { card: card(event.instanceId) })),
        voice: "player",
      };
    }
    // docs/phase7-wave10-hero-packs.md H3.12: "Max 3 cards tucked here."
    case "cardNotTucked": {
      const limit = tuckLimitOf(state, deps, event.hostInstanceId);
      return {
        text: cap(
          limit === null
            ? t("logLine.notTucked.noMore", { card: card(event.instanceId), host: host(event.hostInstanceId) })
            : t("logLine.notTucked.max", { card: card(event.instanceId), host: host(event.hostInstanceId), limit }),
        ),
        voice: "player",
      };
    }
    // RRG 1.8 "Interrupt" (p. 25): the damage changed under it, so it does not initiate (owner decision 29B).
    case "interruptConditionLapsed":
      return {
        text: cap(t("logLine.interruptLapsed", { card: card(event.instanceId) })),
        voice: "player",
      };
    // docs/phase7-wave10-box-heroes.md B3.3 (Skrull Business): taken away from the discard, still counted as discarded.
    case "deckDiscardStillCounted":
      return {
        text:
          event.takenByInstanceId === null
            ? cap(t("logLine.stillCounted", { card: card(event.instanceId) }))
            : cap(t("logLine.stillCounted.by", { card: card(event.instanceId), by: card(event.takenByInstanceId) })),
        voice: "player",
      };
    case "returnedToSeparateDeck":
      return {
        text: say(event.playerId, "logLine.backToDeck", { card: card(event.instanceId), name: event.name }),
        voice: "player",
      };
    case "attackRetargeted":
      return {
        text: t("logLine.attackRetargeted", {
          enemy: card(event.enemyInstanceId),
          target: card(event.targetInstanceId),
        }),
        voice: "villain",
      };
    case "accelerationTokenRedirected":
      return {
        text: t("logLine.accelerationRedirected", { to: card(event.to), from: card(event.from) }),
        voice: "villain",
      };
    case "turnStarted":
      return { text: say(event.playerId, "logLine.turn"), voice: "player" };
    case "formChanged": {
      // An identity with more than one hero face names the face it changed to ("You changed to Giant Ant-Man."), and
      // a change between two hero faces is not a flip to hero form.
      const seat = state.players.find((player) => player.playerId === event.playerId);
      const identity = seat ? cardOf(state, seat.identity.instanceId) : undefined;
      const face =
        event.to === "hero" && identity?.type === "hero_identity" && (identity.additionalHeroForms ?? []).length > 0
          ? heroFaceNameAt(identity, event.heroFormIndex ?? 0)
          : null;
      const changed = face !== null && event.fromHeroFormIndex != null;
      const key = event.byEffect
        ? changed
          ? "logLine.form.wasChanged"
          : "logLine.form.wasFlipped"
        : changed
          ? "logLine.form.changed"
          : "logLine.form.flipped";
      return {
        text: say(event.playerId, key, {
          form: face ?? t(event.to === "hero" ? "logLine.formWord.hero" : "logLine.formWord.alter-ego"),
        }),
        voice: "player",
      };
    }
    case "cardPlayed":
      return {
        text:
          event.resourcesPaid > 0
            ? say(event.playerId, "logLine.playedFor", {
                card: publicCard(event.instanceId),
                cost: event.resourcesPaid,
              })
            : say(event.playerId, "logLine.played", { card: publicCard(event.instanceId) }),
        voice: "player",
      };
    // Star-Lord's "What could go wrong?" and its own shape of ability (docs/phase7-wave3.md §3.20): the reduction
    // is named on the play itself, not offered in the printed Interrupt's own window, so without a line here a
    // card costing less than it should looked unexplained — `cardPlayed`'s own "for N" already shows the reduced
    // price, but not why.
    case "playCostReduced":
      return {
        text: t("logLine.costReduced", {
          card: card(event.instanceId),
          target: card(event.cardInstanceId),
          amount: event.amount,
        }),
        voice: "player",
      };
    case "damageDealt": {
      // An ally's consequential damage (RRG 1.8 "Consequential Damage", p. 13) is dealt to it by itself, after what
      // its attack or thwart triggered, so a response's choices can put it in a later command than that attack or thwart.
      if (event.consequentialFrom) {
        return {
          text: t(
            event.consequentialFrom === "attack" ? "logLine.consequential.attack" : "logLine.consequential.thwart",
            {
              card: card(event.targetInstanceId),
              amount: event.amount,
            },
          ),
          voice: "player",
        };
      }
      const selfDealt = event.sourceInstanceId !== null && event.sourceInstanceId === event.targetInstanceId;
      // A villain left at no hit points that cannot be defeated yet (Proxima Midnight while Corvus Glaive stands): it
      // stays, activates and can heal, which read as a bug with nothing said.
      const held = villainHeldAtZero(state, deps, event.targetInstanceId, burst)
        ? ` ${cap(t("logLine.heldAtZero", { card: card(event.targetInstanceId) }))}`
        : "";
      // Named, so a player can see the keyword worked (#444: "Rhino took 1 damage from Black Panther" read as nothing).
      if (event.retaliate && event.sourceInstanceId) {
        return {
          text: `${t("logLine.retaliate", {
            card: card(event.targetInstanceId),
            amount: event.amount,
            source: card(event.sourceInstanceId),
          })}${held}`,
          voice: "player",
        };
      }
      const text = !event.sourceInstanceId
        ? t("logLine.damage", { card: card(event.targetInstanceId), amount: event.amount })
        : selfDealt
          ? t("logLine.damage.self", { card: card(event.targetInstanceId), amount: event.amount })
          : t("logLine.damage.from", {
              card: card(event.targetInstanceId),
              amount: event.amount,
              source: card(event.sourceInstanceId),
            });
      return { text: `${text}${held}`, voice: "player" };
    }
    case "damagePrevented":
      // Part of the damage may still land, on the next line, so these say how much was stopped, and by what when the
      // engine knows (#1655: "took 0 damage" and then "took 2 damage" of one hit read as a contradiction).
      if (event.reason === "reduced") {
        return {
          text: t(event.nothingTaken ? "logLine.damageReduced.none" : "logLine.damageReduced", {
            card: card(event.targetInstanceId),
            amount: event.amount,
          }),
          voice: "player",
        };
      }
      if (event.reason === "effect") {
        const params = { card: card(event.targetInstanceId), amount: event.amount };
        return {
          text:
            event.preventerInstanceId === event.targetInstanceId
              ? cap(t("logLine.prevented.self", params))
              : event.preventerInstanceId
                ? cap(t("logLine.prevented.by", { ...params, source: publicCard(event.preventerInstanceId) }))
                : t("logLine.prevented.amount", params),
          voice: "player",
        };
      }
      return {
        // "Cannot be dealt damage" (The Red House on Red Skull): without the reason an overkill into it reads as a bug.
        text: t(event.reason === "cannotTakeDamage" ? "logLine.prevented.cannot" : "logLine.prevented", {
          card: card(event.targetInstanceId),
        }),
        // "Tough" is the only prevention with a token to strike through.
        ...(event.reason === "tough" ? { tags: [{ status: "tough", spent: true } as const] } : {}),
        voice: "player",
      };
    // Damage put on a card without being dealt (Armored Rhino Suit takes Rhino's damage instead): #1006 1.3. A manual
    // adjustment (no source) has its own line.
    case "damagePlaced":
      if (event.sourceInstanceId === null) return null;
      return {
        text:
          event.sourceInstanceId === event.targetInstanceId
            ? t("logLine.damagePlaced", { amount: event.amount, card: card(event.targetInstanceId) })
            : t("logLine.damagePlaced.by", {
                amount: event.amount,
                card: card(event.targetInstanceId),
                source: card(event.sourceInstanceId),
              }),
        voice: "player",
      };
    case "tokensDiscarded":
      return {
        text: t("logLine.tokensDiscarded", {
          card: card(event.instanceId),
          what:
            listWord(
              [
                event.damage > 0 ? t("logLine.tokens.damage", { amount: event.damage }) : null,
                event.threat > 0 ? t("logLine.tokens.threat", { amount: event.threat }) : null,
              ].filter((part): part is string => part !== null),
            ) || t("logLine.tokens.none"),
        }),
        voice: "scenario",
      };
    case "manualAdjustment":
      // Issue #791: a correction by hand, not a game event, so it is worded apart from the rules' own lines.
      return {
        text: t("logLine.manualAdjust", { what: helperWords(() => adjustmentText(event.adjustment, card, whom)) }),
        voice: "player",
      };
    case "damageHealed":
      return {
        text: t("logLine.healed", { card: card(event.targetInstanceId), amount: event.amount }),
        voice: "player",
      };
    // A tough status card has timing priority over every other interrupt that would otherwise fire first
    // (docs/phase7-wave3.md §3.12) — logged only when some other interrupt was actually waiting, so the ordinary
    // "took 0 damage — TOUGH spent" line stays the whole story the rest of the time.
    // docs/phase7-wave6.md §3.12: the board shows no change, so say why the heal did nothing.
    case "healBlocked":
      return {
        text: event.sourceInstanceId
          ? t("logLine.healBlocked.by", { card: card(event.targetInstanceId), source: card(event.sourceInstanceId) })
          : t("logLine.healBlocked", { card: card(event.targetInstanceId) }),
        voice: "scenario",
      };
    // §3.3: a cap on sustained damage, not a prevention.
    case "damageCapped":
      return {
        text: t("logLine.damageCapped", { card: card(event.targetInstanceId), amount: event.amount }),
        voice: "scenario",
      };
    // An interrupt lowered the damage dealt (Metal Bracer; ruling August 26, 2026 - Ruling 2), not a prevention.
    case "damageReduced":
      return {
        text: t("logLine.damageReduced", { card: card(event.targetInstanceId), amount: event.amount }),
        voice: "player",
      };
    // docs/phase7-wave11-scenarios.md §S3.5: "cannot be dealt damage", so none was dealt (not a prevention).
    case "damageNotDealt":
      return {
        text: t("logLine.damageNotDealt", { card: card(event.targetInstanceId), amount: event.amount }),
        voice: "scenario",
      };
    // Ruling Oct 10, 2025: a sustained-damage cap back in effect lowers the damage already on the card.
    case "damageAboveCapRemoved":
      return {
        text: t("logLine.damageAboveCap", { card: card(event.instanceId), damage: event.damage, amount: event.amount }),
        voice: "scenario",
      };
    // §3.68: say why the damage is more than was dealt.
    case "damageDoubled":
      return {
        text: t("logLine.damageDoubled", { card: card(event.targetInstanceId), from: event.from, to: event.to }),
        voice: "scenario",
      };
    // §3.15: an activation that dealt no boost card, so a missing boost isn't read as a bug.
    case "boostWithheld":
      return {
        text: t("logLine.boostWithheld", {
          enemy: card(event.enemyInstanceId),
          activation: t(`logLine.activation.${event.activation}`),
        }),
        voice: "villain",
      };
    // A boost card's "Boost: … cancel this activation" (mephisto-nep Blackheart): say why no damage or threat followed.
    case "activationCancelled": {
      const others = event.discardedBoostCards.filter((id) => id !== event.byInstanceId).length;
      const rest = others === 0 ? "" : tPlural("logLine.otherBoostsDiscarded", others);
      return {
        text: t("logLine.activationCancelled", {
          by: card(event.byInstanceId),
          enemy: card(event.enemyInstanceId),
          activation: t(`logLine.activation.${event.activation}`),
          rest,
        }),
        voice: "villain",
      };
    }
    // §3.34: the activation never began.
    case "activationBlocked":
      return {
        text: t(event.activation === "attack" ? "logLine.cannotAttack" : "logLine.cannotScheme", {
          enemy: card(event.enemyInstanceId),
        }),
        voice: "villain",
      };
    case "consequentialDamageModified":
      return {
        text: t("logLine.consequentialChanged", { card: card(event.instanceId), from: event.from, to: event.to }),
        voice: "player",
      };
    // §3.18: the order is for the replay log only; never name a stage here.
    case "mainSchemeStagesShuffled":
      return { text: t("logLine.stagesShuffled"), voice: "scenario" };
    case "mainSchemeStageToVictoryDisplay":
      return {
        text: t("logLine.stageToVictory", { card: card(event.schemeInstanceId), stage: event.stageIndex + 1 }),
        voice: "player",
      };
    // docs/phase7-wave6.md §3.69: "any number of …" - say what was chosen, so the effect that follows reads.
    case "numberChosen":
      return {
        text: say(event.playerId, "logLine.numberChosen", { amount: event.amount }),
        voice: "player",
      };
    // docs/phase7-wave7.md §3.33: "choose a card type" - the type the rest of the ability reads.
    case "cardTypeChosen":
      return {
        text: say(event.playerId, "logLine.cardTypeChosen", { type: cardTypeName(event.cardType) }),
        voice: "player",
      };
    // docs/phase7-wave7.md §3.83: a reported fact from outside the game - the number the next effect reads.
    case "factReported": {
      return {
        text:
          event.fact === "minutesAway"
            ? say(event.playerId, "logLine.away", { minutes: tPlural("logLine.minutes", event.amount) })
            : say(event.playerId, event.amount === 1 ? "logLine.talked" : "logLine.notTalked"),
        voice: "player",
      };
    }
    // docs/phase7-wave7.md §3.81: the found card is not named; where it goes (facedown or not) is the next effect's.
    case "cardAddedFromCollection":
      return {
        text: say(event.ownerId, "logLine.fromCollection"),
        voice: "player",
      };
    // §3.66: the board shows no change, so say why the card's ability did nothing.
    case "scenarioDeckClosed":
      return {
        text: t("logLine.deckClosed", {
          name: event.name,
          card: printedName(state, event.sourceCardId) ?? t("logLine.aCard"),
        }),
        voice: "scenario",
      };
    // #431: an interrupt or response that answered what happened but could not be used says why nothing was asked.
    case "abilityNotOffered": {
      // The helper translates as it goes, so its words are kept for every language the line may be shown in.
      const why = helperWords(() =>
        unofferedReason(state, event.instanceId, event.playerId, event.abilityId, event.reason, deps),
      );
      return {
        text: t("logLine.notOffered", {
          card: card(event.instanceId),
          timing: t(`logLine.timing.${event.timing}`),
          why,
        }),
        voice: "player",
      };
    }
    // #1295: a "remove threat from a side scheme" that found every scheme blocked (Taunting Presence on Light at the End)
    // changes nothing on the board, so say what stopped it, as the engine read it when the choice was made (the blocker
    // may be gone by now: Taunting Presence leaves with its defeated host). Any other choice that found nothing stays
    // unworded.
    case "choiceFoundNothing": {
      const blocked = event.blocked;
      if (!blocked || !threatBlockedClause(state, blocked)) return null;
      const why = helperWords(() => threatBlockedClause(state, blocked) ?? "");
      // The ability whose choice it was: the last one to start resolving before it in this burst. A When Defeated's
      // villain has left play by now (the Sinister Six set themselves aside), so it is named by its printed name.
      const resolving = burst ? resolvingAbilityBefore(burst) : null;
      const source = resolving ? state.instances[resolving.instanceId] : undefined;
      const named = !resolving
        ? null
        : faceVisible(state, resolving.instanceId)
          ? card(resolving.instanceId)
          : ((source && printedName(state, source.cardId)) ?? card(resolving.instanceId));
      return {
        text: named
          ? t("logLine.noThreatRemoved.source", { source: named, why })
          : t("logLine.noThreatRemoved", { why }),
        voice: "scenario",
      };
    }
    case "interruptsPreempted":
      return { text: t("logLine.toughPriority"), voice: "scenario" };
    case "threatPlaced": {
      // Issue 182: Security Cameras on an exhausted character places the threat with no prompt, and a bare "2 threat
      // placed on Alert Level." reads as threat from nowhere.
      const forced = onlyOptionBefore(burst);
      const why =
        forced === undefined
          ? ""
          : forced === null
            ? t("logLine.onlyOptionLeft")
            : t("logLine.onlyOptionLeft.for", { card: card(forced) });
      return {
        text: t("logLine.threatPlaced", { amount: event.amount, card: card(event.schemeInstanceId), why }),
        voice: "scenario",
      };
    }
    case "threatRemoved":
      return {
        text: t("logLine.threatRemoved", { amount: event.amount, card: card(event.schemeInstanceId) }),
        voice: "player",
      };
    case "threatRemovalBlocked":
      return {
        text: t("logLine.removalBlocked", {
          card: card(event.schemeInstanceId),
          reason: t(
            event.reason === "crisis"
              ? "logLine.removalBlocked.crisis"
              : event.reason === "patrol"
                ? "logLine.removalBlocked.patrol"
                : "logLine.removalBlocked.rule",
          ),
        }),
        voice: "scenario",
      };
    /**
     * Worth a line for the same reason `threatRemovalBlocked` is: the board
     * shows no change, so without it a card that refused to enter play reads as
     * a bug. RRG 1.8 "Unique Icon" gives the two dispositions — a player card's
     * effect simply has no effect, a non-villain encounter card is discarded.
     */
    case "uniqueEntryBlocked": {
      // Both cards usually carry the same title, so each is named by its type ("the Proxima Midnight minion",
      // "the villain Proxima Midnight") and the reason is said in a few words (RRG 1.8 "Unique", pp. 45-46).
      // A blocked flip names the face that could not enter (`event.cardId`), not the card still showing its old one.
      const face = getCard(state, event.cardId);
      const flipped = face !== undefined && getInstance(state, event.instanceId)?.cardId !== event.cardId;
      const blocked = face ? localName(state, face.id as string, face.name) : card(event.instanceId);
      const blockedType = face
        ? wordFor("logLine.type.", face.type, face.type.replace(/_/g, " "))
        : typeWord(state, event.instanceId);
      const matchedType = typeWord(state, event.matchedInstanceId);
      const inPlay =
        englishOf(blockedType) === englishOf(matchedType) &&
        englishOf(blocked) === englishOf(card(event.matchedInstanceId))
          ? t("logLine.unique.another")
          : t("logLine.unique.inPlay", { type: matchedType, card: card(event.matchedInstanceId) });
      const subject = t(/^the /i.test(englishOf(blocked)) ? "logLine.unique.subjectThe" : "logLine.unique.subject", {
        card: blocked,
        type: blockedType,
      });
      if (flipped) {
        const before = card(event.instanceId);
        return {
          text: t(event.disposition === "discarded" ? "logLine.unique.flipDiscarded" : "logLine.unique.flipBlocked", {
            before,
            subject,
            inPlay,
          }),
          voice: event.disposition === "discarded" ? "scenario" : "player",
        };
      }
      return {
        text: t(event.disposition === "discarded" ? "logLine.unique.discarded" : "logLine.unique.noEffect", {
          subject,
          inPlay,
        }),
        voice: event.disposition === "discarded" ? "scenario" : "player",
      };
    }
    // An upgrade put into play with no legal host stays where it was (RRG 1.8 "Attach To", p. 8).
    case "putIntoPlayRefused":
      if (event.reason === "cannotEnterPlay")
        return {
          text: t(event.exceptRevealed ? "logLine.refused.unlessRevealed" : "logLine.refused.thisGame", {
            card: card(event.instanceId),
          }),
          voice: "player",
        };
      if (event.reason === "noSuchArea")
        return { text: t("logLine.refused.noSuchArea", { card: card(event.instanceId) }), voice: "player" };
      if (event.reason === "cardType")
        return {
          text: t("logLine.refused.cardType", { card: card(event.instanceId) }),
          voice: "player",
        };
      // RRG 1.8 "Max, Maximum" (p. 28): no one can take control of another copy of a "Max 1 per player" card.
      if (event.reason === "maxPerPlayer")
        return {
          text: t("logLine.refused.maxPerPlayer", { card: card(event.instanceId) }),
          voice: "player",
        };
      // RRG 1.8 "Play, Put into Play" (p. 32): a "[type] form only" card needs its player in that form.
      if (event.reason === "wrongForm")
        return {
          text: t("logLine.refused.wrongForm", { card: card(event.instanceId) }),
          voice: "player",
        };
      return { text: t("logLine.refused.noHost", { card: card(event.instanceId) }), voice: "player" };
    case "statusGiven":
      return {
        text: t("logLine.statusGiven", { card: card(event.instanceId) }),
        tags: [{ status: event.status, spent: false }],
        voice: "player",
      };
    case "statusRemoved":
      // The `damagePrevented` just before already says "took 0 damage" with the tough chip (#1006 1.4).
      if (event.reason === "preventedDamage" && event.status === "tough" && toughAlreadyTold(burst, event.instanceId)) {
        return null;
      }
      // A weakened or empowered card says what it did as it goes, or what it went instead of (#1827).
      if (event.reason === "activated" && event.activation)
        return {
          text: t("logLine.status.activated", {
            card: card(event.instanceId),
            amount: signedBonus(event.activation.bonus),
            power: t(`logLine.statusPower.${event.activation.power}`),
          }),
          tags: [{ status: event.status, spent: true }],
          voice: "player",
        };
      if (event.reason === "opposed" && event.insteadOf)
        return {
          text: t("logLine.status.opposed", {
            card: card(event.instanceId),
            status: t(`log.status.${event.insteadOf}`),
          }),
          tags: [{ status: event.status, spent: true }],
          voice: "player",
        };
      return {
        text: statusRemovedText(
          event.reason,
          card(event.instanceId),
          event.cancelled ? event.cancelled === "thwart" : isPlayerCharacter(state, event.instanceId),
        ),
        tags: [{ status: event.status, spent: true }],
        voice: event.reason === "cancelledAttack" || event.reason === "cancelledSchemeOrThwart" ? "villain" : "player",
      };
    // Every attack starts one of these; the villain phase's own is worded by `enemyActivated`, so only one that follows
    // another attack of the same enemy (Hydra Jet-Trooper's "attacks you after this activation") needs a line (#1006 1.3).
    case "triggerEvent": {
      const started = event.event;
      if (event.phase !== "initiated" || started.kind !== "enemyAttack" || !burst) return null;
      const began = attackBegan(burst, started.enemyInstanceId, started.attackedPlayerId);
      if (began === "ownActivation") return null;
      // A quickstrike attack says so (issue #1135): it comes as the minion engages, with no activation to explain it.
      return {
        text: say(started.attackedPlayerId, "logLine.attacks", {
          card: card(started.enemyInstanceId),
          again: began === "again" ? t("logLine.again") : "",
          why: started.keyword === "quickstrike" ? t("logLine.quickstrike") : "",
        }),
        voice: "villain",
      };
    }
    case "activationSkipped": {
      if (event.reason !== "playerEliminated" || event.activation !== "attack") return null;
      const eliminated = eliminatedTargetOf(burst, event.enemyInstanceId);
      return {
        text: eliminated ? say(eliminated, "logLine.attackEnds") : t("logLine.attackEnds.someone"),
        voice: "villain",
      };
    }
    case "enemyActivated":
      return {
        text: say(
          event.playerId,
          event.activation === "attack" ? "logLine.activated.attack" : "logLine.activated.scheme",
          {
            card: card(event.enemyInstanceId),
          },
        ),
        voice: "villain",
      };
    case "boostCardFlipped":
      return {
        // The boost card is named: its own Boost ability can change the attack (Red Skull's Luger attaches and gives
        // the attack ranged, so retaliate is ignored; issue #623), and an unnamed card left that unexplained.
        // By its printed name: the card was faceup when flipped, even if it is back in a hidden deck by the end of the
        // command (a reshuffle later in the same burst), where `card()` would only say "a facedown card".
        text: tPlural("logLine.boost", event.boostIcons, {
          card: instancePrintedName(state, event.instanceId) ?? card(event.instanceId),
          enemy: card(event.enemyInstanceId),
        }),
        voice: "villain",
      };
    // docs/phase7-wave11-scenarios.md §S3.7: a villainous ally or hero turns up its boost card as its basic power
    // resolves; the icons go to the stat powering that use.
    case "characterBoostCardFlipped":
      return {
        text: tPlural("logLine.villainousBoost", event.boostIcons, {
          character: card(event.characterInstanceId),
          card: card(event.instanceId),
          stat: wordFor("logLine.stat.", event.stat, event.stat.toUpperCase()),
        }),
        voice: "scenario",
      };
    // A player card (Attacrobatics, Target Acquired) cancelling all or part of a just-flipped boost card
    // (RRG 1.8 "Boost", p. 11) — worded so the villain-phase breakdown can show it beside the boost card itself.
    case "boostCancelled":
      return {
        text:
          event.scope === "ability"
            ? t("logLine.boostCancelled.ability", { card: card(event.instanceId) })
            : event.scope === "discarded"
              ? t("logLine.boostCancelled.discarded", { card: card(event.instanceId) })
              : t("logLine.boostCancelled.icons", { card: card(event.instanceId) }),
        voice: "player",
      };
    // "Ignore each 'Boost' ability" (`ignoreBoost` `only: "abilities"`, The Punisher community scenario): say why the
    // card's Boost ability did not resolve though its icons counted. Ignoring the whole card stays silent: its flip line
    // already shows 0 icons.
    case "boostIgnored":
      return event.abilityOnly
        ? {
            text: t("logLine.boostIgnored", { card: card(event.instanceId) }),
            voice: "villain",
          }
        : null;
    // "Each boost icon counts twice" (`RuleSpec boostIconsMultiplied`): the count the boost card adds, after the flip.
    case "boostIconsMultiplied":
      return {
        text: t("logLine.boostMultiplied", {
          card: card(event.instanceId),
          times: event.factor === 2 ? t("logLine.twice") : t("logLine.times", { factor: event.factor }),
          icons: event.icons,
          enemy: card(event.enemyInstanceId),
          counted: event.counted,
        }),
        voice: "villain",
      };
    // Its Boost moved the card out before the count (a Ninja card shuffled away or given to Elektra): the flip line
    // above showed amplify icons it never adds (ruling December 4, 2026 - Ruling 4; #1538).
    case "boostAmplifyWithheld":
      return {
        text: tPlural("logLine.amplifyWithheld", event.icons, {
          card: instancePrintedName(state, event.instanceId) ?? card(event.instanceId),
          holder: card(event.holderInstanceId),
        }),
        // A villainous hero's or ally's card reads with its flip line (`characterBoostCardFlipped`): scenario.
        voice: getInstance(state, event.holderInstanceId)?.controllerId ? "scenario" : "villain",
      };
    case "defenderDeclared":
      // A card ability declared the defender (`byEffect`): no exhaustion or choice is implied, so it is not "defends".
      return {
        text: event.byEffect
          ? t("logLine.declaredDefender", {
              defender: card(event.defenderInstanceId),
              attacker: card(event.attackInstanceId),
            })
          : t(event.withoutExhausting ? "logLine.defends.ready" : "logLine.defends", {
              defender: card(event.defenderInstanceId),
            }),
        voice: "player",
      };
    case "defenseDeclined":
      // By name once there is more than one seat: a line baked in under one seat's perspective would otherwise read
      // "You did not defend" to the seat that was not even attacked.
      return {
        text:
          state.players.length > 1
            ? t("logLine.noDefense", { who: seatOf(state, event.playerId, playerName(state, event.playerId)) })
            : say(event.playerId, "logLine.noDefense"),
        voice: "player",
      };
    // Psychic Misdirection (`modifyAttack.damageTo`, docs/phase7-wave6.md §3.36): the whole amount lands on another
    // enemy, and the attacked character takes none.
    case "attackResolved":
      // Determined Defense (`modifyAttack.removesThreatFrom`): no damage, threat comes off a scheme instead. The
      // `thwart` / `removeThreat` event that follows says how much really came off (a crisis icon can stop it).
      if (event.removesThreatFrom !== undefined) {
        const amount = event.threatInstead ?? 0;
        return {
          text: t("logLine.attackRemovedThreat", {
            enemy: card(event.enemyInstanceId),
            target: card(event.targetInstanceId),
            amount,
            scheme: card(event.removesThreatFrom),
            atk: event.baseAtk,
            boost: event.boostIcons,
            def: event.defenseReduction,
          }),
          voice: "villain",
        };
      }
      return {
        text: t(event.damageTo ? "logLine.attackHit.instead" : "logLine.attackHit", {
          enemy: card(event.enemyInstanceId),
          target: card(event.damageTo ?? event.targetInstanceId),
          damage: event.damageDealt,
          original: card(event.targetInstanceId),
          atk: event.baseAtk,
          boost: event.boostIcons,
          def: event.defenseReduction,
        }),
        voice: "villain",
      };
    // Moondragon's "that minion attacks another enemy of your choice" (docs/phase7-wave3.md §3.23) — an enemy
    // attacking a different enemy, rather than a player, which nothing else on the board shows happening.
    case "enemyAttackedEnemy":
      return {
        text: event.skipped
          ? t("logLine.enemyAttackSkipped", {
              attacker: card(event.attackerInstanceId),
              target: card(event.targetInstanceId),
              reason: t(`logLine.enemyAttackSkipped.${event.skipped}`),
            })
          : t("logLine.enemyAttacksEnemy", {
              attacker: card(event.attackerInstanceId),
              target: card(event.targetInstanceId),
              damage: event.damageDealt,
            }),
        voice: "villain",
      };
    // A player's attack whose attacker left play first (Speed Demon's attack defeating the attacking ally;
    // docs/phase7-wave4.md §4 Q20): without this line the attack silently does nothing.
    case "playerAttackEnded":
      return {
        text: t("logLine.playerAttackEnded", {
          attacker: card(event.attackerInstanceId),
          target: card(event.targetInstanceId),
          gone: card(event.reason === "targetLeftPlay" ? event.targetInstanceId : event.attackerInstanceId),
        }),
        voice: "player",
      };
    // A basic thwart whose scheme left play first (RRG 1.8 p. 13): without this line the thwart silently does nothing.
    case "playerThwartEnded":
      return {
        text: t("logLine.playerThwartEnded", {
          thwarter: card(event.thwarterInstanceId),
          scheme: card(event.schemeInstanceId),
        }),
        voice: "player",
      };
    // A thwart for 0 (issue #1827): without this line a character only exhausts.
    case "thwartRemovedNothing":
      return {
        text: t("logLine.thwartRemovedNothing", {
          thwarter: card(event.thwarterInstanceId),
          scheme: card(event.schemeInstanceId),
        }),
        voice: "player",
      };
    // An attack (an "(attack)" ability's damage instruction, or an unlabeled "attack the villain" effect) skipped an
    // enemy its player cannot attack (guard): without this line the villain silently takes none of the damage.
    case "attackTargetSkipped":
      // Owner decision, 2026-10-08 (docs/phase7-wave8.md §4.1 row 65): the enemy could be attacked, but the attack was
      // canceled, so the instruction's damage to it isn't dealt. Not "can't attack": that is the guard reading below.
      if (event.reason === "attackCancelled") {
        return {
          text: t("logLine.targetSkipped.cancelled", {
            attacker: card(event.attackerInstanceId),
            target: card(event.targetInstanceId),
          }),
          voice: "player",
        };
      }
      // An attack ability that moved to a new target (A.I.M. Grunt's Preparation): the other targets aren't attacked.
      if (event.reason === "attackRetargeted") {
        return {
          text: t("logLine.targetSkipped.retargeted", {
            attacker: card(event.attackerInstanceId),
            target: card(event.targetInstanceId),
          }),
          voice: "player",
        };
      }
      return {
        text: t("logLine.targetSkipped.cannot", {
          attacker: card(event.attackerInstanceId),
          target: card(event.targetInstanceId),
        }),
        voice: "player",
      };
    // Bookkeeping: the attack's own damage line and its "after the attack" lines say everything a player reads.
    case "attackAwaitsAbility":
    case "activationAwaitsAbility":
      return null;
    // An "(attack)" ability's damage instruction took over the attack its ability began (the attack takes its target
    // and amount now); the damage itself has its own line right after.
    case "attackResumed":
      return {
        text: t(event.keywords.length > 0 ? "logLine.attackResumed.keywords" : "logLine.attackResumed", {
          attacker: card(event.attackerInstanceId),
          target: card(event.targetInstanceId),
          amount: event.amount,
          keywords: event.keywords.join(", "),
        }),
        voice: "player",
      };
    // The scheme half of the same breakdown, worded the same way. The third term only appears when something actually
    // changed the threat ("reduce the amount of threat placed … by 1"); an attack always has a defense term, a scheme
    // has no equivalent that is always present.
    case "schemeResolved":
      // Part of the total went on another card (`enemyScheme.divert`): its own `threatPlaced` line comes first.
      if (event.diverted) {
        return {
          text: t("logLine.schemeDiverted", {
            enemy: card(event.enemyInstanceId),
            diverted: event.diverted.amount,
            to: card(event.diverted.toInstanceId),
            placed: event.threatPlaced,
            scheme: card(event.schemeInstanceId),
          }),
          voice: "villain",
        };
      }
      // Psychic Manipulation (`modifyAttack.removesThreat`, §3.35): the total comes off the scheme instead of going on.
      if (event.removesThreat) {
        const total = Math.max(0, event.baseSch + event.boostIcons + event.threatBonus);
        return {
          text: t("logLine.schemeRemoved", {
            enemy: card(event.enemyInstanceId),
            total,
            scheme: card(event.schemeInstanceId),
          }),
          voice: "player",
        };
      }
      return {
        text: t("logLine.schemed", {
          enemy: card(event.enemyInstanceId),
          threat: event.threatPlaced,
          scheme: card(event.schemeInstanceId),
          sch: event.baseSch,
          boost: event.boostIcons,
          bonus:
            event.threatBonus === 0
              ? ""
              : t("logLine.schemeBonus", {
                  sign: event.threatBonus < 0 ? "−" : "+",
                  amount: Math.abs(event.threatBonus),
                }),
        }),
        voice: "villain",
      };
    case "characterDefeated":
      return { text: t("logLine.defeated", { card: card(event.instanceId) }), voice: "player" };
    case "schemeDefeated":
      return { text: t("logLine.cleared", { card: card(event.instanceId) }), voice: "player" };
    case "villainStageAdvanced":
      return {
        text: t("logLine.villainStage", { foe: foe(event.instanceId), stage: event.stageIndex + 1 }),
        voice: "villain",
      };
    // The Wrecking Crew's active counter moving to another villain (`state.activeVillainId`) is otherwise silent —
    // no damage, threat or status marks it — so without a line here the board's other three panels lit up ACTIVE
    // for no reason the log ever gave.
    case "activeVillainChanged":
      return {
        text:
          event.reason === "nextInRow"
            ? t("logLine.activeCounter", { card: card(event.to) })
            : t("logLine.activeFoe", { foe: foe(event.to), card: card(event.to) }),
        voice: "villain",
      };
    // The Collector flipping between its finite front and ∞ back (docs/phase7-wave3.md §3.1) — `hitPointsReset`
    // is present on that flip and on Risky Business's Green Goblin (whose own two faces both reset the dial), so
    // it names what actually happens to the hit point dial rather than leaving the player to infer it from the
    // panel alone. A flip between two ordinary faces that *keeps* its damage (Risky Business's Norman Osborn) has
    // nothing extra to say.
    case "villainFlipped":
      // An Avatar of Loki that would be defeated flips to its Fading Figment (the pod's neutral cards are in play).
      if (state.pod?.neutral && event.from === "A" && event.to === "B") {
        const cardId = state.instances[event.instanceId]?.cardId;
        const villain = cardId === undefined ? undefined : getCard(state, cardId);
        const side = villain?.type === "villain" ? villain.sides.find((each) => each.side === event.to) : undefined;
        return {
          text: t("logLine.lokiFigment", {
            card: localName(state, cardId as string | undefined, side?.name ?? cardName(state, event.instanceId)),
          }),
          voice: "villain",
        };
      }
      return {
        text: t(event.hitPointsReset ? "logLine.villainFlips.reset" : "logLine.villainFlips", {
          card: card(event.instanceId),
          side: event.to,
        }),
        voice: "villain",
      };
    // docs/phase7-wave11-scenarios.md §S3.4: the face a villain is put into play on (Disturbed Psyche's Setup). Not a
    // flip, so it reads as where the villain starts.
    case "villainSideSet":
      return {
        text: t(event.random ? "logLine.villainSide.random" : "logLine.villainSide", {
          card: card(event.instanceId),
          side: event.to,
        }),
        voice: "villain",
      };
    // Control of a card moved. "firstPlayer": it followed the token to a new seat (the Milano, docs/phase7-wave3.md
    // §3.13). "attachedTo": an upgrade attached to another player's hero is controlled by that player (RRG 1.8
    // "Upgrade", p. 44). "effect": a card took control of it. Otherwise silent, since nothing about the card's own
    // state changes, only who may use its ability.
    case "controllerChanged": {
      // The host at emission: the upgrade may have moved or been discarded since (older logs carry none).
      const attachedTo = event.hostInstanceId;
      const text =
        event.reason === "attachedTo"
          ? attachedTo
            ? say(event.to, "logLine.control.attachedHost", { card: card(event.instanceId), host: card(attachedTo) })
            : say(event.to, "logLine.control.attached", { card: card(event.instanceId) })
          : event.reason === "effect"
            ? say(event.to, "logLine.control.effect", { card: card(event.instanceId) })
            : say(event.to, "logLine.control.firstPlayer", { card: card(event.instanceId) });
      return { text, voice: "scenario" };
    }
    case "mainSchemeAdvanced": {
      // The stage's printed number: its index is not that on a card holding several stages of one number, or when the
      // main scheme deck is chosen stages of the card (docs/phase7-wave10.md §3.2).
      const scheme = cardOf(state, event.schemeInstanceId ?? state.mainScheme.instanceId);
      const printed = scheme?.type === "main_scheme" ? scheme.stages[event.stageIndex]?.stageNumber : undefined;
      return { text: t("logLine.schemeAdvances", { stage: printed ?? event.stageIndex + 1 }), voice: "villain" };
    }
    case "mainSchemeCompleted":
      return { text: t("logLine.schemeComplete"), voice: "loss" };
    // docs/phase7-wave10.md §3.2: the stages picked for this game, by name, in the order they are played.
    case "mainSchemeStagesChosen": {
      const scheme = cardOf(state, event.schemeInstanceId);
      const stages = scheme?.type === "main_scheme" ? scheme.stages : [];
      const names = event.order.map(
        (index) => stages[index]?.name ?? t("logLine.stageN", { stage: stages[index]?.stageNumber ?? index + 1 }),
      );
      return { text: t("logLine.stagesChosen", { stages: names.join(t("logLine.then")) }), voice: "scenario" };
    }
    // docs/phase7-wave11-scenarios.md §S3.1: a main scheme per player, each in its play area.
    case "mainSchemesChosen": {
      const picks = event.picks.map((pick) =>
        t("logLine.pick", { who: who(pick.playerId), card: card(pick.schemeInstanceId) }),
      );
      const random = event.picks.some((pick) => pick.random);
      return {
        text: t(random ? "logLine.schemesChosen.random" : "logLine.schemesChosen", { picks: picks.join("; ") }),
        voice: "scenario",
      };
    }
    // docs/phase7-wave10.md §3.19 (MC56 p. 20): a permanent attachment (Cap's Shield) whose holder left play moves on.
    case "permanentAttachmentRehosted":
      return {
        text:
          event.fromInstanceId === null
            ? t("logLine.attachedTo", { card: card(event.instanceId), host: host(event.hostInstanceId) })
            : t("logLine.attachmentMoves", {
                card: card(event.instanceId),
                from: host(event.fromInstanceId),
                to: host(event.hostInstanceId),
              }),
        voice: "villain",
      };
    // docs/phase7-wave10.md §3.10: a defeated minion given to a foe as a facedown boost card. It was seen when it was
    // defeated, so its name is said; a boost card dealt from a deck is never named.
    case "boostCardDealt": {
      if (!event.outsideActivation) return null;
      const seen = burst !== undefined && defeatedBeforeDeal(burst, event.instanceId);
      return {
        text: seen
          ? t("logLine.boostGiven", {
              card: instancePrintedName(state, event.instanceId) ?? t("logLine.aCardCap"),
              enemy: host(event.enemyInstanceId),
            })
          : t("logLine.boostDealt", { enemy: host(event.enemyInstanceId) }),
        voice: "scenario",
      };
    }
    case "encounterCardRevealed": {
      // A Labor card is an encounter card its owner's identity holds in a separate deck (H3.1): say which deck.
      const owned = getInstance(state, event.instanceId);
      if (isOwnedEncounterCard(state, event.instanceId) && owned?.home.kind === "separateDeck" && owned.ownerId) {
        return {
          text:
            owned.ownerId === viewer
              ? say(event.playerId, "logLine.revealedFromYourDeck", {
                  card: card(event.instanceId),
                  deck: owned.home.name,
                })
              : say(event.playerId, "logLine.revealedFromDeck", {
                  card: card(event.instanceId),
                  owner: who(owned.ownerId),
                  deck: owned.home.name,
                }),
          voice: "villain",
        };
      }
      return {
        text: say(
          event.playerId,
          dealtBySurge(burst, event.instanceId) ? "logLine.revealedSurge" : "logLine.revealed",
          {
            card: card(event.instanceId),
          },
        ),
        voice: "villain",
      };
    }
    case "surgeTriggered":
      return {
        // Owner decision 22B: a surge deals a facedown encounter card that waits for the reveal step.
        text: say(event.playerId, "logLine.surges", { card: publicCard(event.instanceId) }),
        voice: "villain",
      };
    // "The first [Technique] attachment revealed each round gains surge" (Nebula I-III) or "the first treachery the
    // engaged player reveals each villain phase gains surge" (Mister Knife) — a printed rule handing the card a
    // keyword it wasn't dealt with, otherwise indistinguishable from the card just printing surge itself
    // (docs/phase7-wave3.md §3.8).
    case "surgeGranted":
      return {
        // From a printed rule (the first of its kind each round) or another card's ability: the event names neither.
        text: t("logLine.gainsSurge", { card: publicCard(event.instanceId) }),
        voice: "villain",
      };
    // Run Them to Ground (`jj` 61020): the round ends with no villain phase (hero-pack spec H3.7).
    case "villainPhaseSkipped":
      // A player phase played in its place, within the same round (custom content: Out of the Game).
      if (event.playerPhaseInstead) return { text: t("logLine.extraPlayerPhase"), voice: "villain" };
      return { text: t("logLine.villainPhaseSkipped"), voice: "villain" };
    case "accelerationTokenAdded":
      return {
        text: tPlural("logLine.acceleration", event.total),
        voice: "villain",
      };
    case "overkillSpilled":
      return { text: t("logLine.overkill", { amount: event.amount, card: card(event.toInstanceId) }), voice: "player" };
    // MC56 p. 6: a choice the first player made for "the enemy team" (the grim rule). The chosen names come from the
    // matching `choiceRequested` earlier in the same burst; without it the line says only who decided.
    case "choiceResolved": {
      if (!event.onBehalfOf) return null;
      const requested = burst?.events.find(
        (other) => other.type === "choiceRequested" && other.choice.choiceId === event.choiceId,
      );
      const options = requested?.type === "choiceRequested" ? requested.choice.options : null;
      if (!options) return { text: say(event.playerId, "logLine.enemyChoiceBy"), voice: "scenario" };
      const chosen = event.selectedOptionIds.map((id) => {
        const option = options.find((o) => o.optionId === id);
        // Worded in each language (the label is translated as it is made), so the log can switch language (#1560).
        return option ? helperWords(() => optionLabelOf(state, option)) : id;
      });
      const named = chosen.length === 0 ? t("logLine.nothing") : listWord(chosen, "andOrComma");
      return { text: say(event.playerId, "logLine.enemyChose", { named }), voice: "scenario" };
    }
    case "firstPlayerChanged":
      return {
        text: say(event.playerId, "logLine.firstPlayer"),
        voice: "scenario",
      };
    case "playerEliminated":
      // A seat that sits a scenario out is eliminated with no defeat, and `playerSatOut` follows it in the same
      // burst (owner decision 66B): that pair reads as one neutral line, not as a loss.
      if (burst?.events.slice(burst.at + 1).some((e) => e.type === "playerSatOut" && e.playerId === event.playerId)) {
        return null;
      }
      // RRG 1.8 "Player Elimination" (p. 34) steps 4 and 5: every card the player owns goes to their discard pile, and
      // that pile leaves the game with the rest. Said here once, not as a mill line per card of the deck (#1118).
      return {
        text: say(event.playerId, "logLine.eliminated"),
        voice: "loss",
      };
    case "playerSatOut":
      return {
        text: sayCount(event.playerId, "logLine.satOut", event.startingPlayerCount),
        voice: "scenario",
      };
    case "cardDiscardedFromPlay":
      // A Temporary card's own line says it is discarded; "left play" would be a third (#1006 1.4).
      if (
        burst?.events.some(
          (e) => e.type === "keywordResolved" && e.keyword === "temporary" && e.instanceId === event.instanceId,
        )
      ) {
        return null;
      }
      return { text: t("logLine.leftPlay", { card: card(event.instanceId) }), voice: "player" };
    // A draw a card effect makes (Unflappable's response): the hand refill and the turn's draws have their own lines.
    case "cardDrawn": {
      const drawn = drawRunBy(burst, event.playerId);
      if (!drawn) return null;
      return {
        text: sayCount(event.playerId, "logLine.draws", drawn),
        voice: "player",
      };
    }
    // "Treat the next card you spend as if it has double the resources" (yondu-dh Jackpot!): why it counted for more.
    case "spentCardDoubled":
      return {
        text: say(event.playerId, "logLine.spentDoubled", {
          card: card(event.instanceId),
          times: event.factor === 2 ? t("logLine.double") : t("logLine.times", { factor: event.factor }),
        }),
        voice: "player",
      };
    case "playerSideSchemeLimitDiscard":
      return {
        text: say(event.chosenBy, "logLine.sideSchemeLimit", { card: card(event.instanceId) }),
        voice: "player",
      };
    // RRG 1.8 "Player Deck" (p. 33): a deck that empties reshuffles its discard pile at once, and the player is
    // dealt a facedown encounter card for it — a rule that used to run silently, with only the following draw or
    // discard-cost payment as any evidence it happened.
    case "playerDeckReset":
      return { text: say(event.playerId, "logLine.deckReset"), voice: "scenario" };
    // An optional search that found no card the player could take (owner decision 2026-11-08): said, not silent.
    case "searchFoundNothing":
      return {
        text: say(event.playerId, "logLine.searchNothing"),
        voice: "player",
      };
    case "cardPutIntoPlayFacedown":
      return {
        text: say(event.playerId, "logLine.facedownEngaged", { as: t(`logLine.facedownAs.${event.as}`) }),
        voice: "villain",
      };
    case "gameEnded":
      return {
        text: event.wonByInstanceId
          ? t("logLine.end.cardWin", { source: card(event.wonByInstanceId) })
          : outcomeText(event.outcome, card, foe(activeVillain(state).instanceId)),
        // A concession is neither a win nor a defeat (the RRG has no concede rule; see `GameOutcome`), so it takes
        // the neutral voice rather than being colored as a loss.
        voice:
          event.outcome.result === "win"
            ? "win"
            : event.outcome.result === "conceded" || event.outcome.result === "teams"
              ? "scenario"
              : "loss",
      };
    /**
     * The engine emits one of these for *every* resolved ability — a
     * "when revealed" on an encounter card, a constant's own resource
     * ability, a forced interrupt — most of which is exactly the bookkeeping
     * this switch otherwise stays quiet about, and whose own effects already
     * speak for themselves elsewhere (damage, threat, a status). Reported
     * (2026-09-16): Doctor Strange's Invocation cards resolved with nothing
     * in the log to say so ("the Special doesn't seem to be firing, or I
     * can't tell") — Spell Mastery pays an Invocation card's cost and
     * resolves its "Special" with no event of its own besides this one, so
     * without a line here the whole action was silent.
     *
     * The filter, found by scanning a real Doctor Strange playthrough
     * (`abilityLabelOf`'s own test file runs the same real-content check):
     * only an ability with something to actually say — a printed sub-ability
     * name ("Spell Mastery", "Natural Talent") or a `special` trigger (every
     * Invocation card's "Special", always worth naming even with no printed
     * label of its own) — gets a line. Every other resolution (when-revealed,
     * an unlabeled forced interrupt/response, a plain action with no printed
     * name) stays quiet, the same as before this case existed: `card()`
     * alone, with no ability name attached, would only repeat information
     * already on the board with nothing new to say.
     */
    case "abilityResolved": {
      // The printed name is translated as it is made: kept for every language, so the log can switch language (#1560).
      const shortIn = (): string | null => abilityShortLabelOf(state, event.instanceId, event.abilityId, deps);
      const short = shortIn();
      // A Forced Action the player had to use (Trance, Temptation): always told, so the log shows it was paid.
      if (event.forced) {
        // A "must play it" Forced Action (Alluring Call, Trance of Greed; `playFromHand.mustPay`) that found no card
        // legal to play and payable plays nothing and asks nothing: the log says so, or the outcome is invisible.
        const unplayed =
          mustPlayCardIn(deps.abilities[event.abilityId]) &&
          !burst?.events
            .slice(burst.at + 1, burst.commandEnd)
            .some((later) => later.type === "cardPlayed" || later.type === "choiceRequested");
        return {
          text: t("logLine.forcedAction", {
            card: card(event.instanceId),
            short: short ? t("logLine.paren", { text: helperWords(() => shortIn() ?? "") }) : "",
            unplayed: unplayed ? t("logLine.forcedAction.unplayed") : "",
          }),
          voice: "player",
        };
      }
      if (!short) return null;
      // Temporary's own `keywordResolved` line says it (#1006 1.4).
      if (String(event.abilityId) === "keyword:temporary") return null;
      // "Remove each energy counter" (Bishop) is labelled with a stand-in count, and the `counterRemoved` beside it says
      // how many really came off (#1006 1.4): that line stays, the label drops its counter clause.
      // Kept or dropped the same in every language: the counter clause is matched in English.
      if (!inLanguage("en", () => withoutCounterClause(shortIn() ?? "", event.instanceId, burst))) return null;
      const label = helperWords(() => withoutCounterClause(shortIn() ?? "", event.instanceId, burst));
      // A Special that blanked a text box (Blizzard) names whose, from the lasting effect it just added.
      // A per-player blank (`forPlayers`) is blank to those players only, and the line says whose.
      const blanked = blankedBy(burst, state, event.instanceId);
      const forWhom = blanked.forPlayers
        ? t("logLine.blanked.for", {
            players: listWord(blanked.forPlayers.map((id) => seatOf(state, id, playerName(state, id)))),
          })
        : "";
      const blankedNote =
        blanked.targets.length > 0
          ? t("logLine.blanked", { targets: blanked.targets.map(card).join(", "), forWhom })
          : "";
      return {
        text: t("logLine.ability", { card: card(event.instanceId), label, blanked: blankedNote }),
        voice: "player",
      };
    }

    // Forced Actions still owed when the last turn ended (RRG 1.8 "Action", p. 6): each is put to its player before the
    // phase can end.
    case "forcedActionsRequired": {
      const owed = event.actions.map((action) =>
        t("logLine.pick", { who: who(action.playerId), card: card(action.instanceId) }),
      );
      return { text: t("logLine.forcedOwed", { owed: owed.join("; ") }), voice: "scenario" };
    }
    // Double-sided cards whose other side nobody may read until each flips (Hypnotic Gaze). Only the front's name is
    // told: the event names the instances, and they all share one front.
    case "reversesHidden": {
      // One name per printed name, however many cards share it.
      const all = event.instanceIds.map((id) => card(id));
      const names = all.filter((name, at) => all.findIndex((other) => englishOf(other) === englishOf(name)) === at);
      return { text: t("logLine.reversesHidden", { names: names.join(", ") }), voice: "scenario" };
    }
    // The pod's shared record (docs/phase7-wave9.md section 3.66; God of Lies): Loki's hit points and Worlds Collide's
    // threat live in the pod, not on their cards, so these two events are the only trace of a change to either. A
    // `sharedStateChanged` carries the same change as the event before it and stays silent.
    case "sharedEventEmitted": {
      const neutral = state.pod?.neutral;
      if (event.event.type === "sharedVillainDamaged") {
        const loki = neutral ? card(neutral.villainInstanceId) : t("logLine.sharedVillain");
        return {
          text: t("logLine.sharedDamage", { loki, amount: event.event.amount }),
          voice: "villain",
        };
      }
      const worlds = neutral ? card(neutral.mainSchemeInstanceId) : t("logLine.sharedScheme");
      return {
        text: t(
          event.event.cause === "identityDefeated" ? "logLine.sharedThreat.defeat" : "logLine.sharedThreat.scheme",
          {
            worlds,
            amount: event.event.amount,
          },
        ),
        voice: "villain",
      };
    }
    case "sharedResultApplied": {
      const neutral = state.pod?.neutral;
      const loki = neutral ? card(neutral.villainInstanceId) : t("logLine.sharedVillain");
      const worlds = neutral ? card(neutral.mainSchemeInstanceId) : t("logLine.sharedScheme");
      if (event.result === "sharedVillainFlipped")
        return { text: t("logLine.sharedFlips", { loki }), voice: "scenario" };
      if (event.result === "sharedVillainDefeated")
        return { text: t("logLine.sharedDefeated", { loki }), voice: "scenario" };
      return { text: t("logLine.sharedComplete", { worlds, loki }), voice: "loss" };
    }
    // A dial set rather than damaged or healed: an Avatar swapped in starts at its printed hit points.
    case "hitPointsSet":
      return {
        text: t("logLine.hitPointsSet", { card: card(event.instanceId), remaining: event.remaining }),
        voice: "villain",
      };
    // A counter limit ("Max 1 synergy counter here"): the counters that did not fit are not placed.
    case "countersNotPlaced":
      return {
        text: tPlural("logLine.countersNotPlaced", event.amount, {
          type: counterWord(event.counterType),
          card: card(event.instanceId),
        }),
        voice: "player",
      };
    // A double-sided card turned over by a card (Phoenix Force, RRG 1.8 "Flip", p. 20): without a line its face, its
    // traits and its text changed with nothing in the log to say so.
    case "cardFlipped": {
      const pooled = cardOf(state, event.instanceId);
      const face = event.flipped ? (pooled && "flipSide" in pooled ? pooled.flipSide : undefined) : pooled;
      const named = face && "traits" in face ? face.traits[0] : undefined;
      return {
        text: t("logLine.cardFlipped", {
          card: card(event.instanceId),
          face: named ? named.toUpperCase() : t(event.flipped ? "logLine.otherSide" : "logLine.frontSide"),
        }),
        voice: "player",
      };
    }
    // docs/phase7-wave11-scenarios.md §S3.15: a card put into play on its other face ("Failed side faceup", MC60 p. 9
    // step 12). Not a flip, so it reads as the face the card starts on.
    case "cardEnteredOnOtherFace": {
      const pooled = cardOf(state, event.instanceId);
      const face = pooled && "flipSide" in pooled ? pooled.flipSide : undefined;
      // The face's first trait is its printed side name on the campaign environments (COMPLETED / FAILED, MC60 205-209).
      const named = face && "traits" in face ? face.traits[0] : undefined;
      return {
        text: named
          ? t("logLine.enteredOnSide", { card: card(event.instanceId), side: named.toUpperCase() })
          : t("logLine.enteredOnOtherSide", { card: card(event.instanceId) }),
        voice: "scenario",
      };
    }
    // A counter put on or taken off a card by an ability (Phoenix Force's power counters, a Uses card's tokens).
    case "counterAdded":
    case "counterRemoved": {
      // RRG 1.8 "Main Scheme" (p. 27), step 1: a main scheme's counters go back to the pool as it advances.
      if (event.type === "counterRemoved" && event.returnedOnAdvance) {
        return {
          text: tPlural("logLine.countersReturn", event.amount, {
            type: counterWord(event.counterType),
            card: card(event.instanceId),
          }),
          voice: "villain",
        };
      }
      const added = event.type === "counterAdded";
      return {
        text: tPlural(added ? "logLine.countersGained" : "logLine.countersLost", event.amount, {
          card: card(event.instanceId),
          type: counterWord(event.counterType),
        }),
        voice: "player",
      };
    }
    // A card an encounter card exhausts (Sonic Boom, Exhaustion, Melter's boost): the player did not choose it, and a card
    // exhausted in the villain phase stays exhausted through the next player phase (RRG 1.8 "End of Player Phase", p. 18,
    // readies at the end of the player phase), so without a line it reads as a card that failed to ready (issue 136).
    // The player's own exhausts (costs, attacks, thwarts, defenses) stay quiet: the board shows them as they are made.
    case "cardExhausted": {
      const source = event.sourceInstanceId;
      if (!source || source === event.instanceId || playerCardOwnerOf(state, source) !== null) return null;
      return { text: t("logLine.exhausts", { source: card(source), card: card(event.instanceId) }), voice: "villain" };
    }
    // A card an ability readies names that ability's card ("discard Indomitable → ready your hero", Leading Blow's ready
    // once its attack is over, issue #1827): the end-of-phase ready has no source and no line. A ready paid as a cost has
    // its own line (`readyCardsCostSettled`).
    case "cardReadied": {
      const source = event.sourceInstanceId;
      if (!source) return null;
      // Read up to the card's next exhaust: a reload words the whole game as one batch, later costs included.
      const next = burst?.events
        .slice(burst.at + 1)
        .find(
          (later) =>
            (later.type === "cardExhausted" && later.instanceId === event.instanceId) ||
            (later.type === "readyCardsCostSettled" && later.instanceIds.includes(event.instanceId)),
        );
      if (next?.type === "readyCardsCostSettled") return null;
      return {
        text:
          source === event.instanceId
            ? t("logLine.readies", { card: card(event.instanceId) })
            : t("logLine.readiedBy", { source: card(source), card: card(event.instanceId) }),
        voice: "player",
      };
    }
    // Storm's Weather Control / Weather Goddess, and every other swap (RRG 1.8 "Swap", p. 42).
    case "cardsSwapped":
      return {
        text:
          event.how === "outOfPlay"
            ? t("logLine.swapped", { outgoing: card(event.outgoing), incoming: card(event.incoming) })
            : t("logLine.swappedInPlay", { outgoing: card(event.outgoing), incoming: card(event.incoming) }),
        voice: "player",
      };
    case "swapRefused":
      return {
        text: t("logLine.swapRefused", { reason: swapRefusedReason(event.reason, event.exceptRevealed === true) }),
        voice: "player",
      };
    // docs/phase7-wave11-scenarios.md §S3.2 (Change of Venue): a main scheme swapped with a set-aside one.
    case "mainSchemeSwapped": {
      const swapped = { incoming: card(event.incoming), outgoing: card(event.outgoing) };
      return {
        text:
          event.playArea === null
            ? t("logLine.schemeSwapped", swapped)
            : say(event.playArea, "logLine.schemeSwapped.area", swapped),
        voice: "scenario",
      };
    }

    // docs/phase7-wave8.md §3.63: an additional cost to change form (Spectrum-style "2 resources of the same type").
    // The cards that print it are not named: they are in the form-change prompt's header and in Inspect.
    case "formChangeCostAsked":
      return {
        text: t("logLine.formCostAsked", { form: formWord(event.to) }),
        voice: "player",
      };
    case "formChangeCostSettled":
      return {
        text:
          event.outcome === "paid"
            ? say(event.playerId, "logLine.formCost.paid", { form: formWord(event.to) })
            : event.outcome === "declined"
              ? say(event.playerId, "logLine.formCost.declined")
              : say(event.playerId, "logLine.formCost.cannot"),
        voice: "player",
      };
    // docs/phase7-wave8.md §3.64: a card has a player make a basic attack or thwart.
    case "basicPowerInstructed": {
      const from = event.sourceInstanceId
        ? t("logLine.prefixed", { source: card(event.sourceInstanceId), text: card(event.characterInstanceId) })
        : card(event.characterInstanceId);
      const attack = event.power === "attack";
      // Owner row 82: a divided basic power names each share ("Spider-Man attacks Rhino 2, Vulture 1").
      if (event.divide && event.divide.length > 1) {
        const shares = event.divide
          .map((share) => t("logLine.basic.share", { card: card(share.targetInstanceId), amount: share.amount }))
          .join(", ");
        return {
          text: t(attack ? "logLine.basic.attackShares" : "logLine.basic.thwartShares", { from, shares }),
          voice: "player",
        };
      }
      const key = attack
        ? event.useAtk
          ? "logLine.basic.attackAtk"
          : "logLine.basic.attack"
        : event.useAtk
          ? "logLine.basic.thwartAtk"
          : "logLine.basic.thwart";
      return {
        text: t(key, { from, target: card(event.targetInstanceId) }),
        voice: "player",
      };
    }
    case "basicPowerNotMade":
      return {
        text: ((reason: string) =>
          event.sourceInstanceId
            ? t("logLine.prefixed", { source: card(event.sourceInstanceId), text: reason })
            : reason)(
          t(
            event.reason === "noLegalUse"
              ? "logLine.noBasic.noLegalUse"
              : event.reason === "costNotPaid"
                ? "logLine.noBasic.costNotPaid"
                : "logLine.noBasic.other",
          ),
        ),
        voice: "player",
      };
    // docs/phase7-wave8.md §3.54: "ready [a card] →".
    case "readyCardsCostSettled": {
      const names = event.instanceIds.map((id) => card(id)).join(", ") || t("logLine.noCard");
      return {
        text: t(event.paid ? "logLine.readiedCost" : "logLine.readiedCost.not", { names }),
        voice: "player",
      };
    }
    // docs/phase7-wave8.md §3.55: "discard up to N cards from the top of your deck →".
    case "deckDiscardCostSettled": {
      const params = event.paid
        ? { count: tPlural("logLine.cards", event.discarded.length) }
        : { discarded: event.discarded.length, count: tPlural("logLine.cards", event.chosen) };
      const key = event.paid ? "logLine.deckDiscardCost" : "logLine.deckDiscardShort";
      return {
        text: event.playerId ? say(event.playerId, key, params) : t(`${key}.anyone`, params),
        voice: "player",
      };
    }
    // docs/phase7-wave8.md §3.5: an optional setup rule, with the amount the players stated.
    case "setupOptionApplied":
      return { text: t("logLine.setupOption", { text: plainRuleText(event.text) }), voice: "scenario" };
    // docs/phase7-wave8.md §3.7: villains laid out in a row, left to right.
    case "villainRowSet":
      return {
        text: t("logLine.villainRow", {
          foes: perLanguage((lang) =>
            foeWord(event.order[0] ? cardOf(state, event.order[0]) : undefined, { plural: true, lang }),
          ),
          names: event.order.map((id) => card(id)).join(", "),
        }),
        voice: "scenario",
      };
    // docs/phase7-wave8.md §3.39 / §3.71: a raised moment is bookkeeping, except one that carries a count of cards
    // pulled (a "discard N cards" cost that something answers), which is worth a line.
    case "momentRaised": {
      const pulled = event.carriedVars?.["pulled.count"];
      if (pulled === undefined) return null;
      return {
        text: sayCount(event.playerId, "logLine.discardedCards", pulled),
        voice: "player",
      };
    }
    // docs/phase7-wave8.md §3.48: the top card of a deck is public while a rule says so.
    case "deckTopShown": {
      const run = deckRemovalsAround(burst, event.playerId);
      // One of the cards a mass removal goes through: only the card left on top at the end is worth a line.
      if (run.after > 0 && run.before + run.after > NAMED_REMOVALS) return null;
      return {
        text: say(event.playerId, "logLine.topShown", { card: printedName(state, event.cardId) ?? t("logLine.aCard") }),
        voice: "player",
      };
    }
    case "deckTopHidden":
      return { text: say(event.playerId, "logLine.topHidden"), voice: "player" };
    // docs/phase7-wave8.md §3.62: the declared types of a payment's wilds. A declaration the engine skipped as
    // equivalent was not the player's decision, so it says nothing.
    case "wildTypesDeclared":
      if (event.skipped) return null;
      return {
        text: sayCount(event.playerId, "logLine.wilds", event.declared.length, {
          types: event.declared.map((type) => resourceWord(type)).join(", "),
        }),
        voice: "player",
      };
    // Owner row 79: the player said which resources of a payment were the paid ones; the rest is overpaid.
    case "paidResourcesChosen": {
      const paid = poolWords(event.paidAs);
      const over = poolWords(event.overpaidAs);
      return {
        text: over
          ? say(event.playerId, "logLine.paidWithOver", { card: card(event.instanceId), paid, over })
          : say(event.playerId, "logLine.paidWith", { card: card(event.instanceId), paid }),
        voice: "player",
      };
    }
    // docs/phase7-wave8.md §3.11: "resolve its 'Forced Response' / 'Special' →" as the cost.
    case "resolveAbilityCostSettled": {
      const what = t(event.trigger === "special" ? "logLine.trigger.special" : "logLine.trigger.forcedResponse");
      return {
        text: t(event.paid ? "logLine.abilityCost" : "logLine.abilityCost.not", {
          card: card(event.ofInstanceId),
          what,
        }),
        voice: "player",
      };
    }
    // docs/phase7-wave8.md §3.18: a villain's next stage revealed with no defeat.
    case "villainStageRevealed":
      return {
        text: t("logLine.stageRevealed", { card: card(event.instanceId), stage: event.toStageNumber }),
        voice: "villain",
      };
    // RRG 1.8 "Ranged" (p. 36): the attack ignores the attacked character's retaliate (issue #623).
    case "retaliateIgnoredByRanged":
      return {
        text: t("logLine.rangedIgnores", {
          attacker: card(event.attackerInstanceId),
          target: card(event.targetInstanceId),
          amount: event.amount,
        }),
        // A player's ranged attack (Hawkeye) against an enemy with retaliate reads as the player's, not the villain's.
        voice: getInstance(state, event.attackerInstanceId)?.controllerId ? "player" : "villain",
      };
    // docs/phase7-wave8.md §3.21: an ability that had triggered but a rule says to ignore.
    case "abilityIgnored": {
      const labelIn = (): string | null => abilityShortLabelOf(state, event.instanceId, event.abilityId, deps);
      const label = labelIn() === null ? t("logLine.abilityWord") : helperWords(() => labelIn() ?? "");
      return {
        text: t("logLine.abilityIgnored", { card: card(event.instanceId), label }),
        voice: "scenario",
      };
    }
    // docs/phase7-wave8.md §3.10: a "considered to have hit points" rule stopped applying with the dial at zero.
    case "hitPointsFell":
      return {
        text: t("logLine.hitPointsFell", { card: card(event.instanceId), to: event.to, damage: event.damage }),
        voice: "player",
      };
    // docs/phase7-wave8.md §3.33: the mission area.
    case "scenarioPlayAreaCreated":
      return {
        text: t(event.closed ? "logLine.areaCreated.closed" : "logLine.areaCreated", { name: event.name }),
        voice: "scenario",
      };
    case "scenarioPlayAreaEntered":
      return {
        text:
          event.from === "inPlay"
            ? t("logLine.areaEntered.moved", { card: card(event.instanceId), area: event.name })
            : t("logLine.areaEntered", { card: card(event.instanceId), area: event.name }),
        voice: "villain",
      };
    // docs/phase7-wave8.md §3.36: a pairing; a pair that doesn't match is said in words, never by color alone.
    case "cardsPaired": {
      const pairer = event.playerId;
      if (event.pairs.length === 0)
        return { text: pairer ? say(pairer, "logLine.noPairs") : t("logLine.noPairs.anyone"), voice: "player" };
      const pairs = event.pairs
        .map((pair) =>
          t("logLine.pair", {
            card: card(pair.cardInstanceId),
            character: card(pair.characterInstanceId),
            match: t(pair.matched ? "logLine.pair.match" : "logLine.pair.noMatch"),
          }),
        )
        .join(", ");
      return {
        text: pairer ? say(pairer, "logLine.paired", { pairs }) : t("logLine.paired.anyone", { pairs }),
        voice: "player",
      };
    }
    // docs/phase7-wave8.md §3.37: a pool of damage dealt out one character at a time.
    case "damagePoolResolved":
      return {
        text: t(event.lost > 0 ? "logLine.damagePool.lost" : "logLine.damagePool", {
          pool: event.pool,
          dealt: event.dealt,
          lost: event.lost,
        }),
        voice: "player",
      };
    // docs/phase7-wave8.md §3.44: cards already held that count toward the starting hand.
    case "startingHandCredited":
      return {
        text: sayCount(event.playerId, "logLine.handCredited", event.amount, {
          all: event.credit !== event.amount ? t("logLine.allTold", { credit: event.credit }) : "",
        }),
        voice: "player",
      };
    case "startingHandCreditApplied":
      return {
        text: say(event.playerId, "logLine.handCreditApplied", {
          drawn: event.drawn,
          size: event.handSize,
          credit: event.credit,
        }),
        voice: "player",
      };
    // RRG 1.8 "End of Player Phase" (p. 18) step 2, said for a full hand too, so a hand size of 1 (Iron Man with no
    // Tech upgrades) does not read as a draw that never happened (issue #150).
    case "handRefilled":
      return {
        text:
          event.drawn === 0
            ? say(event.playerId, "logLine.handFull", { size: event.handSize })
            : sayCount(event.playerId, "logLine.refill", event.drawn, { size: event.handSize }),
        voice: "player",
      };
    // RRG 1.8 "Ownership and Control" (p. 31): a player became a card's owner by taking it.
    case "ownershipChanged":
      return {
        text: say(event.playerId, "logLine.ownership", { card: card(event.instanceId) }),
        voice: "player",
      };
    case "deckDiscardNotCounted":
      return { text: t("logLine.notCountedDiscarded", { card: card(event.instanceId) }), voice: "player" };

    case "keywordResolved":
      return event.keyword === "temporary"
        ? { text: t("logLine.temporary", { card: card(event.instanceId) }), voice: "player" }
        : null;

    // Wave 9 (docs/phase7-wave9.md). `card()` names a card only as far as this table may see it, so a facedown card
    // in a line below reads "a facedown card".

    // §3.31: an extra cost to attack, thwart or defend with a character.
    case "additionalPowerCostPaid":
      return {
        text: say(event.playerId, "logLine.powerCostPaid", {
          power: t(`logLine.power.${event.power}`),
          card: card(event.characterInstanceId),
        }),
        voice: "player",
      };
    case "additionalPowerCostAsked":
      return {
        text: say(event.playerId, "logLine.defendCostAsked", { card: card(event.characterInstanceId) }),
        voice: "player",
      };
    case "additionalPowerCostNotPaid":
      return {
        text: t("logLine.defendCostNotPaid", { card: card(event.characterInstanceId) }),
        voice: "player",
      };
    // docs/phase7-wave10-hero-packs.md H3.16: an extra cost to attack one enemy (Brother vs. Brother). The discard
    // itself has no line, so this one says why a card left the hand.
    case "additionalAttackCostPaid":
      return {
        text: say(event.playerId, "logLine.attackCostPaid", {
          source: card(event.sourceInstanceId),
          target: card(event.targetInstanceId),
        }),
        voice: "player",
      };
    case "additionalAttackCostNotPaid":
      return {
        text: t("logLine.attackCostNotPaid", {
          source: card(event.sourceInstanceId),
          target: card(event.targetInstanceId),
        }),
        voice: "player",
      };

    // §3.29 (b): Baron Zemo's accusation. The guess and the mole are open to every player (the pile was turned faceup
    // just before `moleIdentified`), so the board members may be named.
    case "accusationMade":
      return {
        text: say(event.playerId, "logLine.accuses", { card: cardIdName(state, event.accused.boardMember) }),
        voice: "player",
      };
    case "moleIdentified": {
      if (!event.mole) return { text: t("logLine.noMole", { pile: pileLabel(event.pile) }), voice: "scenario" };
      const mole = t("logLine.mole", { card: cardIdName(state, event.mole.boardMember) });
      if (!event.accused) return { text: mole, voice: "scenario" };
      return {
        text:
          event.wrong.length === 0
            ? t("logLine.moleRight", { mole })
            : tPlural("logLine.moleWrong", event.wrong.length, { mole }),
        voice: "scenario",
      };
    }

    // §3.29 (a): hidden piles. `hiddenPilesDealt` carries sizes only, so only sizes are said; the other two carry card
    // ids because the engine has already made those cards open to every player.
    case "hiddenPilesDealt":
      if (event.kept) return null;
      return {
        text: t("logLine.pilesDealt", {
          piles: event.piles.map((p) => t("logLine.pileSize", { pile: pileLabel(p.pile), size: p.size })).join(", "),
        }),
        voice: "scenario",
      };
    case "hiddenPileCardsGained":
      return {
        text:
          event.cardIds.length === 0
            ? t("logLine.pileEmpty", { pile: pileLabel(event.pile) })
            : t("logLine.pileGained", {
                cards: event.cardIds.map((id) => cardIdName(state, id)).join(", "),
                pile: pileLabel(event.pile),
              }),
        voice: "player",
      };
    case "hiddenPileRevealed":
      return {
        text:
          event.cardIds.length === 0
            ? t("logLine.pileRevealedEmpty", { pile: pileLabel(event.pile) })
            : t("logLine.pileRevealed", {
                pile: pileLabel(event.pile),
                cards: event.cardIds.map((id) => cardIdName(state, id)).join(", "),
              }),
        voice: "scenario",
      };

    // §3.26: a card that turned over to another card and kept its counters.
    case "cardFlippedToOtherFace": {
      const kept = Object.entries(event.keptCounters ?? {}).filter(([, n]) => n > 0);
      const counters = kept
        .map(([type, n]) => tPlural("logLine.counterCount", n, { type: counterWord(type) }))
        .join(", ");
      const keeps = counters ? t("logLine.keeps", { counters }) : "";
      // Named by the face it left and the face it turned to ("Secure the Landing Pad turns over to Cosmo"), since the
      // card is the new face by now and "Cosmo turns over" hides what it was (issue #700).
      const from = printedName(state, event.from);
      const to = printedName(state, event.to);
      // A face the viewer cannot see keeps `card`'s hidden name ("a facedown card turns over").
      const named = faceVisible(state, event.instanceId) && from !== undefined && to !== undefined && from !== to;
      return {
        text: named
          ? t("logLine.turnsOverTo", { from, to, keeps })
          : t("logLine.turnsOver", { card: card(event.instanceId), keeps }),
        voice: "scenario",
      };
    }
    // §3.6: counters moved between cards; an all-purpose counter takes the type of its new card.
    case "countersMoved": {
      const words = (type: string): string => counterWord(type, type.replace(/_/g, " "));
      const became =
        event.toCounterType && event.toCounterType !== event.counterType
          ? tPlural("logLine.countersBecome", event.amount, { type: words(event.toCounterType) })
          : "";
      return {
        text: tPlural("logLine.countersMoved", event.amount, {
          type: words(event.counterType),
          from: card(event.from),
          to: card(event.to),
          became,
        }),
        voice: "player",
      };
    }

    // §3.19, §3.21: an ally held captive, a minion held by an environment.
    case "controlReleased":
      return {
        text: t("logLine.captive", { card: card(event.instanceId), host: host(event.hostInstanceId) }),
        voice: "villain",
      };
    case "minionHeld":
      // The holder by the face that is up: Thunderbolt Backup is the flipped side of its card, which `cardName` would not name.
      return {
        text: t("logLine.held", { card: card(event.instanceId), host: host(event.hostInstanceId) }),
        voice: "villain",
      };
    // §3.24
    case "engagementRotated":
      return {
        text: t("logLine.engagementRotated", { count: event.moves.length }),
        voice: "villain",
      };
    // §3.17: the top card of a scenario deck comes into play.
    case "scenarioDeckTopEnteredPlay":
      return {
        text: t("logLine.deckTopEntered", { card: card(event.instanceId), name: event.name }),
        voice: "villain",
      };

    // §3.42: the encounter deck's top card shown to everyone while a rule says so (`deckTopShown`'s sibling).
    case "encounterTopShown":
      return { text: t("logLine.encounterTopShown", { card: cardIdName(state, event.cardId) }), voice: "villain" };
    case "encounterTopHidden":
      return { text: t("logLine.encounterTopHidden"), voice: "villain" };
    // §3.43: discards from the top of the encounter deck. The card went to the discard pile faceup; one shuffled into
    // a reset deck is named by `card()` only if this table can see it.
    case "cardDiscardedFromEncounterDeck":
      return {
        text: t("logLine.encounterDiscarded", { card: card(event.instanceId) }),
        voice: "villain",
      };
    // #627: the discard is on the board, but a count of nothing is not: "for each boost icon" just stops.
    case "boostIconsCounted": {
      const icons = event.count === 0 ? t("logLine.boostIcons.none") : tPlural("logLine.boostIcons", event.count);
      const name = discardedThenName(event.cardInstanceId, burst, state) ?? card(event.cardInstanceId);
      return {
        text: event.countedInstanceId
          ? t("logLine.iconsCountedInstead", {
              counted: discardedThenName(event.countedInstanceId, burst, state) ?? card(event.countedInstanceId),
              card: name,
              icons,
            })
          : t(event.adjusted ? "logLine.iconsCountAs" : "logLine.iconsHas", { card: name, icons }),
        voice: event.byEncounter ? "villain" : "player",
      };
    }
    case "encounterDiscardCostSettled": {
      const n = event.discarded.length;
      const by = event.playerId;
      return {
        text: event.paid
          ? by
            ? sayCount(by, "logLine.encounterCost", n)
            : tPlural("logLine.encounterCost.anyone", n)
          : by
            ? say(by, "logLine.encounterCostNot")
            : t("logLine.encounterCostNot.anyone"),
        voice: "player",
      };
    }
    // §3.46 (c): a tucked card spent as if from hand.
    case "tuckedCardSpent":
      return {
        text: say(event.playerId, "logLine.tuckedSpent", {
          card: card(event.instanceId),
          host: card(event.hostInstanceId),
        }),
        voice: "player",
      };
    // A hand discard, read from what the engine says it was for (`cardDiscardedFromHand.why`), never from the events
    // around it, so a log folded from a whole game's history (a resume, an export) reads each discard as the live log
    // did (issue #1060). A card spent in the player's own payment says nothing of its own (the play is the line); one
    // spent from another player's hand is help paying (issue #1006 1.1). A Manual adjust's discard is told by its own
    // "Manual adjust:" line. Every other hand discard names its card: a mulligan's, the end-of-turn discard down to
    // hand size, and an effect's or a cost's (an Outrider boost's random discard, Hunted by Hydra), so a card that
    // leaves a hand never goes without a word.
    case "cardDiscardedFromHand": {
      const discards = (base: "logLine.handDiscard" | "logLine.handDiscardHelp" | "logLine.handDiscardMulligan") =>
        say(event.playerId, base, { card: publicCard(event.instanceId) });
      switch (event.why?.kind) {
        case "spent":
          return event.why.paidFor === event.playerId
            ? null
            : { text: discards("logLine.handDiscardHelp"), voice: "player" };
        case "adjust":
          return null;
        case "mulligan":
          return { text: discards("logLine.handDiscardMulligan"), voice: "player" };
        case "handSize":
        case "effect":
        case "cost":
        case undefined:
          return { text: discards("logLine.handDiscard"), voice: "player" };
      }
    }
    // Hero packs H3.19: another player pays a part of a cost in the user's place (Coordinated Effort).
    case "costPartPaidBy": {
      return {
        text: say(event.helperId, "logLine.helpsPay", {
          card: card(event.sourceInstanceId),
          part: t(`logLine.costPart.${event.part}`),
        }),
        voice: "player",
      };
    }
    // §3.41: a reveal replaced by other reveals (each logs its own `encounterCardRevealed`).
    case "revealReplaced":
      return {
        text: sayCount(event.playerId, "logLine.revealReplaced", event.withInstanceIds.length, {
          card: card(event.instanceId),
        }),
        voice: "villain",
      };
    // §3.1: Vulnerable discards a character that became stunned or confused.
    case "vulnerableDiscarded":
      return {
        text: t("logLine.vulnerable", {
          card: card(event.instanceId),
          status: t(`logLine.statusWord.${event.status}`),
        }),
        voice: "player",
      };
    // §3.12: a look-at that put the cards back in an order of the player's choosing. Which card went where is not on
    // the event, and not said here: the cards are facedown.
    case "cardsRearranged":
      return {
        text:
          event.moved === 0
            ? say(event.playerId, "logLine.sameOrder")
            : say(event.playerId, "logLine.rearranged", { count: event.instanceIds.length }),
        voice: "player",
      };

    // Skipped on purpose (wave 9), no line:
    // - `scenarioDeckTopLeft`: the card's own move or flip says where it went, and the next top card's
    //   `scenarioDeckTopEnteredPlay` follows.
    // - `threatCostSettled`: the `threatRemoved` before it is the line.
    // - `damageBeyondZeroLost`: a dial correction; the damage was already logged in full and the card shows its hit points.
    // - `abilityGained.grantedByInstanceId`: rules bookkeeping on an event already skipped; Inspect shows the ability.

    // A "choose one" with nothing left to choose: the ability did nothing, and this says why (#1655).
    case "noOptionAvailable": {
      const { chooserId } = event.unavailable;
      const why = helperWords(() =>
        unavailableOptionLines(state, event.unavailable, deps)
          .map((line) => `${line}.`)
          .join(" "),
      );
      return {
        text:
          chooserId === null || state.players.length <= 1
            ? t("logLine.noOption", { why })
            : chooserId === viewer
              ? t("logLine.noOption.forYou", { why })
              : t("logLine.noOption.for", { why, who: who(chooserId) }),
        voice: "player",
      };
    }

    // A "choose one" that asked nobody because the other options could not be chosen: say why each was not offered, so
    // nobody thinks an option was skipped by mistake (#412). One with every option offered is the answer, not a line.
    case "optionChosen": {
      // What a player chose for a side scheme's ability, mostly as it was defeated (Sanctuary: how much to spend, or
      // nothing) or revealed (Reactor Overload). A defeated scheme is gone by then, so without a line a "Spend none"
      // looks like the scheme did nothing.
      const asked = event.askedBy;
      if (asked && cardOf(state, asked.sourceInstanceId)?.type === "side_scheme") {
        return {
          text: say(asked.playerId, "logLine.schemeChoice", {
            card: card(asked.sourceInstanceId),
            label: helperWords(() => localizedOptionLabel(event.label, undefined, cardNameResolverOf(state))),
          }),
          voice: "player",
        };
      }
      if (!event.onlyOption || !event.unavailable || isLastSpaceTaken(event, state)) return null;
      const unavailable = event.unavailable;
      const why = [
        helperWords(() =>
          unavailableOptionLines(state, unavailable, deps)
            .map((line) => `${line}.`)
            .join(" "),
        ),
      ];
      // With more than one player, say whose choice it was: in "each player chooses" one player's line follows another's
      // (Under Attack 01151), and an unnamed "Only option left" read as the first player's pick being forced on them.
      const chooser = event.unavailable.chooserId;
      // The option as the choice sheet's notice words it, in each language (option-notice.ts).
      const label = helperWords(() => localizedOptionLabel(event.label, undefined, cardNameResolverOf(state)));
      const params = { label, why: why.join(" ") };
      return {
        text:
          chooser === null || state.players.length <= 1
            ? t("logLine.onlyOption", params)
            : chooser === viewer
              ? t("logLine.onlyOption.forYou", params)
              : t("logLine.onlyOption.for", { ...params, who: who(chooser) }),
        voice: "player",
      };
    }

    // Bookkeeping the player never reads: the stack, timing windows, trigger
    // announcements, per-card zone moves, and choice plumbing. The Inspect
    // overlay and the replay log carry these instead.
    default:
      return null;
  }
}

/** A printed rule's text with its icon markup spoken: "Place 2[per_hero] threat" reads "Place 2 per hero threat". */
function plainRuleText(text: string): string {
  return text
    .replace(/\[per_hero\]/g, " per hero")
    .replace(/\[([a-z_]+)\]/g, (_, name: string) => name.replace(/_/g, " "))
    .replace(/\s+/g, " ")
    .trim();
}

/** A card's type as a word for a log sentence: "minion", "villain", "side scheme". */
function typeWord(state: GameState, id: InstanceId): string {
  const card = cardOf(state, id);
  if (card?.type === "villain") return perLanguage((lang) => foeWord(card, { lower: true, lang }));
  const type = card?.type ?? "card";
  return wordFor("logLine.type.", type, type.replace(/_/g, " "));
}

/** A seat's name in the app language: its identity's printed name in that language (`localName`). */
function seatOf(state: GameState, id: PlayerId, english: string): string {
  const seat = state.players.find((player) => player.playerId === id);
  return seat
    ? localName(state, state.instances[seat.identity.instanceId]?.cardId as string | undefined, english)
    : english;
}

/** The printed name of the card an instance is, in the app language; undefined when it has none. */
function instancePrintedName(state: GameState, id: InstanceId): string | undefined {
  const card = cardOf(state, id);
  return card ? localName(state, card.id as string, card.name) : undefined;
}

/** A counter type in words ("power"), else as the card prints it. */
const counterWord = (type: string, fallback = type): string => wordFor("logLine.counterType.", type, fallback);

/** A resource type in words ("physical"), else as the engine names it. */
const resourceWord = (type: string): string =>
  type === "physical" || type === "mental" || type === "energy" || type === "wild"
    ? t(`logLine.resource.${type}`)
    : type;

/** "hero form" / "alter-ego form" (`names.ts`'s `formWords`, in the app language). */
const formWord = (form: string): string =>
  form === "hero" ? t("logLine.formWord.hero") : t("logLine.formWord.alter-ego");

/** Bookkeeping events that sit between an effect and the one it caused without changing what happened. */
const isFrameEvent = (event: GameEvent): boolean =>
  event.type === "framePushed" || event.type === "framePopped" || event.type === "triggerEvent";

/**
 * When the event being described comes straight from a "choose one" that asked nobody (`optionChosen.onlyOption`):
 * the card that pass of a "for each" was about (its `targetChosen` just before), or null when there was none.
 * Undefined when the event did not come from such a choice.
 */
function onlyOptionBefore(burst: Burst | undefined): InstanceId | null | undefined {
  if (!burst) return undefined;
  let i = burst.at - 1;
  while (i >= 0 && isFrameEvent(burst.events[i]!)) i--;
  const chosen = burst.events[i];
  if (chosen?.type !== "optionChosen" || chosen.onlyOption !== true) return undefined;
  for (i--; i >= 0 && isFrameEvent(burst.events[i]!); i--);
  const target = burst.events[i];
  return target?.type === "targetChosen" && target.instanceIds.length === 1 ? target.instanceIds[0]! : null;
}

/** Whether this hit, its target's last in the command, left a villain at no hit points that cannot be defeated yet. */
function villainHeldAtZero(state: GameState, deps: EngineDeps, id: InstanceId, burst: Burst | undefined): boolean {
  if (!state.villains.some((villain) => villain.instanceId === id)) return false;
  const max = maxHitPoints(state, id, deps);
  if (max === undefined || (state.instances[id]?.damage ?? 0) < max || !cannotBeDefeated(state, deps, id)) return false;
  return !burst?.events.slice(burst.at + 1).some((e) => e.type === "damageDealt" && e.targetInstanceId === id);
}

/**
 * The cards a blanking lasting effect from `source`'s card was just placed on, in this command, and the players it is
 * blank to when it is a per-player blank (`forPlayers`; absent: everyone).
 */
function blankedBy(
  burst: Burst | undefined,
  state: GameState,
  source: InstanceId,
): { readonly targets: readonly InstanceId[]; readonly forPlayers?: readonly PlayerId[] } {
  if (!burst) return { targets: [] };
  const cardId = state.instances[source]?.cardId;
  for (let i = burst.at; i >= 0; i--) {
    const earlier = burst.events[i]!;
    if (earlier.type !== "lastingEffectAdded" || earlier.effect.kind !== "blankTextBox") continue;
    if (earlier.effect.sourceCardId === undefined || earlier.effect.sourceCardId === cardId) {
      const { targets, forPlayers } = earlier.effect;
      return forPlayers ? { targets, forPlayers } : { targets };
    }
  }
  return { targets: [] };
}

const swapRefusedReason = (
  reason: "missingCard" | "bothInPlay" | "cannotLeavePlay" | "unsupported" | "unique" | "cannotEnterPlay",
  exceptRevealed: boolean,
): string => {
  switch (reason) {
    case "cannotEnterPlay":
      return t(exceptRevealed ? "logLine.swapRefused.unlessRevealed" : "logLine.swapRefused.thisGame");
    case "cannotLeavePlay":
      return t("logLine.swapRefused.cannotLeavePlay");
    case "unique":
      return t("logLine.swapRefused.unique");
    case "bothInPlay":
      return t("logLine.swapRefused.bothInPlay");
    default:
      return t("logLine.swapRefused.missing");
  }
};

/**
 * The name of a card discarded faceup earlier in this command, or null. The deck's reset can have shuffled it back
 * facedown by now, and it was open to everyone all the same. A card only looked at on top of the deck (Astral
 * Projection) has no such move and stays unnamed.
 */
function discardedThenName(id: InstanceId, burst: Burst | undefined, state: GameState): string | null {
  const moved = burst?.events
    .slice(0, burst.at)
    .find((e) => e.type === "cardMoved" && e.instanceId === id && e.to.kind === "encounterDiscard");
  return moved?.type === "cardMoved" ? cardIdName(state, moved.cardId) : null;
}

/** Zones whose cards every player sees faceup (a card in one is named by its face). */
const OPEN_ZONES: ReadonlySet<string> = new Set([
  "playArea",
  "villainArea",
  "scenarioArea",
  "scenarioPlayArea",
  "attachment",
  "scenarioDiscard",
  "separateDiscard",
  "encounterDiscard",
  "discard",
  "resolving",
]);

const ENTERS_PLAY: ReadonlySet<string> = new Set(["playArea", "villainArea"]);
const HIDDEN_SOURCES: ReadonlySet<string> = new Set(["deck", "encounterDeck", "discard"]);

/**
 * Whether `id` was defeated or left play faceup earlier in this command, with nothing else moving it in between: the
 * defeat's own When Defeated can take a dozen bookkeeping events (frames, triggers, `abilityResolved`) before the move
 * it causes (Dreadpool, 44038: defeated, then dealt facedown to the player). A defeat that took it out of play
 * facedown (`facedownAs`, an Ultron Drone) is not one: that card stays hidden.
 */
function leftPlayJustBefore(burst: Burst, at: number, id: InstanceId): boolean {
  for (let i = at - 1; i >= 0; i--) {
    const e = burst.events[i]!;
    if ((e.type === "characterDefeated" || e.type === "cardDiscardedFromPlay") && e.instanceId === id) {
      return e.facedownAs === undefined || e.facedownAs === null;
    }
    // Another move or turn of the card in between: whatever it was before is that event's to say.
    if ((e.type === "cardMoved" || e.type === "cardTurnedFacedown") && e.instanceId === id) return false;
  }
  return false;
}

/** Zones a card can be moved into facedown with no other event saying so (so being there proves nothing). */
const FACEDOWN_CAPABLE: ReadonlySet<string> = new Set(["scenarioArea", "attachment"]);

/**
 * The card that was faceup at the moment of the event being described, though the state after the command
 * holds it hidden (dealt facedown on defeat, shuffled back into the encounter deck after a reveal, discarded from the
 * deck and then reset into it; issue #1006 section 1.2). Read from the command's own events: the nearest reveal or move
 * of the card at or before the event says where it was then (none: the first move after it says where it came from). A
 * card dealt facedown and never revealed finds no open zone and stays unnamed. Only a card the state still hides is
 * looked up, so every card that reads fine keeps its name. A card in play facedown by the end of the command (Mitigated
 * Threat, discarded and then put into play as a facedown minion; #1655) is looked up only before it went facedown.
 */
function openThenCard(id: InstanceId, state: GameState, burst: Burst | undefined): AnyCardId | null {
  if (!burst) return null;
  const instance = state.instances[id];
  if (!instance || faceVisible(state, id)) return null;
  // Set once the move that brought it here is found: a move before that one is an earlier stay of the card, which says
  // nothing of this one (a resumed game's burst is its whole history, where the card may have been shuffled in before).
  let entered = false;
  for (let i = Math.min(burst.at, burst.events.length - 1); i >= 0; i--) {
    const earlier = burst.events[i]!;
    if (earlier.type === "encounterCardRevealed" && earlier.instanceId === id) return earlier.cardId;
    if (!entered && earlier.type === "cardFlippedToOtherFace" && earlier.instanceId === id) return earlier.to;
    // A card turned facedown in play, or played from a hand (an Ultron Drone is a player card in play facedown), is
    // not one the table has seen.
    if (
      (earlier.type === "cardTurnedFacedown" || earlier.type === "cardPutIntoPlayFacedown") &&
      earlier.instanceId === id
    ) {
      return null;
    }
    if (earlier.type === "cardMoved" && earlier.instanceId === id) {
      // A Drone passed to another player is as facedown as before: only how it entered play says what the table saw.
      if (staysInPlay(earlier)) continue;
      if (entered) break;
      // Facedown on the table now, and this is the move that put it there.
      if (
        instance.facedownAs &&
        (ENTERS_PLAY.has(earlier.to.kind) || FACEDOWN_CAPABLE.has(earlier.to.kind)) &&
        !burst.events.some(
          (event, at) => at > burst.at && event.type === "cardMoved" && event.instanceId === id && !staysInPlay(event),
        )
      )
        return null;
      // A facedown move into a scenario area or onto a card (`moveCardsTo` / `attachCard` with `facedown`) leaves no
      // other mark, so it names the card only when it came from an open zone; else keep looking for a reveal.
      if (FACEDOWN_CAPABLE.has(earlier.to.kind) && !OPEN_ZONES.has(earlier.from.kind)) {
        entered = true;
        continue;
      }
      // Into play from a deck or discard: it may have entered facedown (an Ultron Drone, a controlled minion).
      if (ENTERS_PLAY.has(earlier.to.kind) && HIDDEN_SOURCES.has(earlier.from.kind)) {
        entered = true;
        continue;
      }
      return OPEN_ZONES.has(earlier.to.kind) && !(earlier.to.kind === "playArea" && earlier.from.kind === "hand")
        ? earlier.cardId
        : null;
    }
  }
  for (let i = burst.at + 1; i < burst.events.length; i++) {
    const later = burst.events[i]!;
    // Facedown until this: what it is was not known yet.
    if (later.type === "cardTurnedFaceup" && later.instanceId === id) return null;
    // It was another card until this (a Holding Cell that opens into the ally inside).
    if (later.type === "cardFlippedToOtherFace" && later.instanceId === id) return later.from;
    if (later.type === "cardMoved" && later.instanceId === id && !staysInPlay(later)) {
      // The engine says it was faceup until this move (Universal Weapon, shuffled away by its own ability; #1655).
      if (later.wasFaceup) return later.cardId;
      if (FACEDOWN_CAPABLE.has(later.from.kind) || !OPEN_ZONES.has(later.from.kind)) return null;
      // A card in play may be facedown (a Drone): only a leave-play event right before its move shows it was faceup.
      if (ENTERS_PLAY.has(later.from.kind) && !leftPlayJustBefore(burst, i, id)) return null;
      return later.cardId;
    }
  }
  return null;
}

/**
 * How the enemy's attack at `burst.at` began: `ownActivation` (an `enemyActivated` for it is the nearest marker, and
 * words it), `again` (the same enemy attacked the same player earlier in this step), or `effect` (a card's attack, which
 * emits no activation of its own).
 */
function attackBegan(burst: Burst, enemyId: InstanceId, playerId: PlayerId): "ownActivation" | "again" | "effect" {
  let marker: "ownActivation" | "again" | "effect" | null = null;
  for (let i = burst.at - 1; i >= 0; i--) {
    const earlier = burst.events[i]!;
    if (earlier.type === "stepChanged") break;
    if (
      marker === null &&
      earlier.type === "enemyActivated" &&
      earlier.enemyInstanceId === enemyId &&
      earlier.playerId === playerId
    ) {
      marker = "ownActivation";
    }
    if (
      earlier.type === "triggerEvent" &&
      earlier.phase === "initiated" &&
      earlier.event.kind === "enemyAttack" &&
      earlier.event.enemyInstanceId === enemyId &&
      earlier.event.attackedPlayerId === playerId
    ) {
      return marker === "ownActivation" ? "ownActivation" : "again";
    }
  }
  return marker ?? "effect";
}

/**
 * Whether the card just dealt facedown was defeated in front of everyone and not shuffled away since. The burst can be a
 * whole game, so a defeat from an earlier trip through the deck must not name a card nobody has seen this time.
 */
function defeatedBeforeDeal(burst: Burst, id: InstanceId): boolean {
  for (let i = burst.at - 1; i >= 0; i--) {
    const earlier = burst.events[i]!;
    if (earlier.type === "characterDefeated" && earlier.instanceId === id) return true;
    if (earlier.type === "deckShuffled" && earlier.order.includes(id)) return false;
    if (earlier.type === "cardMoved" && earlier.instanceId === id && earlier.to.kind === "encounterDeck") return false;
  }
  return false;
}

/** More removals in a row than this from one deck are one line with a count (Balance the Scales takes half a deck). */
const NAMED_REMOVALS = 3;

/**
 * How many cards in a row left this player's deck for good before and after this event. A deck kept faceup (Magik's)
 * shows its new top card between them.
 */
function deckRemovalsAround(
  burst: Burst | undefined,
  playerId: PlayerId,
): { readonly before: number; readonly after: number } {
  const inRun = (event: GameEvent): boolean =>
    event.type === "cardMoved" &&
    event.to.kind === "removedFromGame" &&
    event.from.kind === "deck" &&
    event.from.playerId === playerId;
  const topCard = (event: GameEvent): boolean =>
    (event.type === "deckTopShown" || event.type === "deckTopHidden") && event.playerId === playerId;
  if (!burst) return { before: 0, after: 0 };
  const reach = (step: 1 | -1): number => {
    let found = 0;
    for (let i = burst.at + step; i >= 0 && i < burst.events.length; i += step) {
      const event = burst.events[i]!;
      if (inRun(event)) found++;
      else if (!isFrameEvent(event) && !topCard(event)) break;
    }
    return found;
  };
  return { before: reach(-1), after: reach(1) };
}

/** Whether the line right after an attachment's move to another host tells it: the events that follow the move at once. */
function hostMoveTold(burst: Burst | undefined, id: InstanceId): boolean {
  const after = burst?.events.slice(burst.at + 1) ?? [];
  // SP//dr's form change carries every attachment over to the other card: the form change is what is told.
  const settled = after.find((e) => !isFrameEvent(e) && e.type !== "cardMoved" && e.type !== "countersMoved");
  // Armed to the Teeth's swap: its own line names both weapons.
  if (settled?.type === "cardsSwapped" && (settled.outgoing === id || settled.incoming === id)) return true;
  if (settled?.type === "separatedCardFlipped" && settled.movedAttachments?.includes(id)) return true;
  const next = after.find((e) => !isFrameEvent(e));
  return (next?.type === "permanentAttachmentRehosted" || next?.type === "controllerChanged") && next.instanceId === id;
}

/** Whether a `damagePrevented` (tough) for this target came just before the event at `burst.at`. */
function toughAlreadyTold(burst: Burst | undefined, target: InstanceId): boolean {
  if (!burst) return false;
  for (let i = burst.at - 1; i >= Math.max(0, burst.at - 3); i--) {
    const earlier = burst.events[i]!;
    if (earlier.type === "damagePrevented" && earlier.reason === "tough" && earlier.targetInstanceId === target) {
      return true;
    }
  }
  return false;
}

/** The player an ended attack was aimed at, from the nearest earlier elimination or activation of `enemyId`. */
function eliminatedTargetOf(burst: Burst | undefined, enemyId: InstanceId): PlayerId | null {
  if (!burst) return null;
  for (let i = burst.at - 1; i >= 0; i--) {
    const earlier = burst.events[i]!;
    if (earlier.type === "playerEliminated") return earlier.playerId;
    if (earlier.type === "enemyActivated" && earlier.enemyInstanceId === enemyId) return earlier.playerId;
  }
  return null;
}

/** The deal of `id` is followed, in the same command and step, by its reveal: a search, not a deal for the reveal step. */
function searchedAndRevealed(burst: Burst, id: InstanceId): boolean {
  for (let i = burst.at + 1; i < burst.events.length; i++) {
    const next = burst.events[i]!;
    if (next.type === "encounterCardRevealed" && next.instanceId === id) return true;
    if (next.type === "stepChanged" || next.type === "roundStarted" || next.type === "turnStarted") return false;
    if (next.type === "cardMoved" && next.instanceId === id && next.from.kind === "dealtEncounter") return false;
  }
  return false;
}

/** What an effect-dealt encounter card followed: the defeat or ability just before it, named; null when none is found. */
function effectDealtBy(burst: Burst, card: (id: InstanceId) => string): string | null {
  for (let i = burst.at - 1; i >= Math.max(0, burst.at - 40); i--) {
    const earlier = burst.events[i]!;
    if (earlier.type === "stepChanged") return null;
    if (earlier.type === "schemeDefeated" || earlier.type === "characterDefeated") {
      return t("logLine.dealtBy.defeated", { card: card(earlier.instanceId) });
    }
    if (earlier.type === "abilityResolved" || earlier.type === "cardPlayed") {
      return t("logLine.dealtBy.card", { card: card(earlier.instanceId) });
    }
  }
  return null;
}

/**
 * Whether the draw at `burst.at` runs inside a stack frame, which is what tells a card effect's draw from the
 * opening hands, the mulligan's refill and a turn's refill (the flow draws those with no frame open). The frame may
 * have been pushed by an earlier command (Avengers Mansion: the ability, then the target choice answered later), so
 * a frame popped after the draw with no push before it in this burst counts too. A step change ends the search both
 * ways: a frame never spans one.
 */
function drawsInsideFrame(burst: Burst): boolean {
  let depth = 0;
  for (let i = burst.at - 1; i >= 0; i--) {
    const e = burst.events[i]!;
    if (e.type === "stepChanged") break;
    if (e.type === "framePopped") depth++;
    else if (e.type === "framePushed") {
      if (depth === 0) return true;
      depth--;
    }
  }
  depth = 0;
  for (let i = burst.at + 1; i < burst.events.length; i++) {
    const e = burst.events[i]!;
    if (e.type === "stepChanged") break;
    if (e.type === "framePushed") depth++;
    else if (e.type === "framePopped") {
      if (depth === 0) return true;
      depth--;
    }
  }
  return false;
}

/**
 * How many cards `playerId` draws in the run of draws that starts at `burst.at`, when a card effect is making them
 * (the draw sits inside a stack frame; see `drawsInsideFrame`); 0 for every draw after the run's first and for a draw
 * no card effect made (the opening hands, a mulligan's or a turn's refill have their own lines).
 */
function drawRunBy(burst: Burst | undefined, playerId: PlayerId): number {
  if (!burst) return 0;
  const sameDraw = (e: GameEvent): boolean => e.type === "cardDrawn" && e.playerId === playerId;
  const gap = (e: GameEvent): boolean =>
    e.type === "cardMoved" || e.type === "framePushed" || e.type === "framePopped" || e.type === "triggerEvent";
  for (let i = burst.at - 1; i >= 0; i--) {
    const earlier = burst.events[i]!;
    if (sameDraw(earlier)) return 0;
    if (!gap(earlier)) break;
  }
  if (!drawsInsideFrame(burst)) return 0;
  let count = 1;
  for (let i = burst.at + 1; i < burst.events.length; i++) {
    const next = burst.events[i]!;
    if (sameDraw(next)) count++;
    else if (!gap(next)) break;
  }
  return count;
}

/**
 * A label without its "remove N <type> counter(s)" clause when a `counterRemoved` in the command says it: one of that
 * card's, or one of that type from another card ("We Are Groot" takes up to 4 of Groot's, so its printed 4 is not what
 * was paid; issue #1827).
 */
function withoutCounterClause(label: string, instanceId: InstanceId, burst: Burst | undefined): string {
  const told = (type: string): boolean =>
    burst?.events.some((e) => e.type === "counterRemoved" && (e.instanceId === instanceId || e.counterType === type)) ??
    false;
  return label
    .split(", ")
    .filter((part) => {
      const type = /^remove (?:\d+|X) ([\w-]+) counters?$/.exec(part)?.[1];
      return type === undefined || !told(type);
    })
    .join(", ");
}

/**
 * Whether the ability resolving at this point of the burst discarded this card from its deck before the move to hand, or
 * is the card's own answer to being discarded (Digging Deep), whose discard was told in an earlier command.
 * A draw is never one (`cardDrawn` follows its move): what was drawn stays the player's own.
 */
function justMilled(burst: Burst | undefined, instanceId: InstanceId): boolean {
  if (!burst) return false;
  const next = burst.events[burst.at + 1];
  if (next?.type === "cardDrawn" && next.instanceId === instanceId) return false;
  for (let i = burst.at - 1; i >= 0; i--) {
    const earlier = burst.events[i]!;
    if (earlier.type === "abilityResolved") return earlier.instanceId === instanceId;
    if (earlier.type === "choiceRequested") return false;
    if (earlier.type === "cardMoved" && earlier.instanceId === instanceId && earlier.to.kind === "discard")
      return earlier.from.kind === "deck";
  }
  return false;
}

/** A card's printed name from its id; only for cards an event has already made open to every player. */
const cardIdName = (state: GameState, cardId: AnyCardId): string => printedName(state, cardId) ?? t("logLine.aCard");

/** A hidden pile's table name: the pile ids are scenario-defined, so only the known envelopes are dressed up. */
const pileLabel = (pile: string): string => (pile === "aim" ? "A.I.M." : pile === "shield" ? "S.H.I.E.L.D." : pile);

/** An encounter set's display name, or its id when the pool doesn't know it. */
const setLabel = (id: string): string => gameEncounterSetName(id) ?? id;

/** Fallback for logs saved before `statusRemoved.cancelled`: a hero identity (either form) or ally: when its confused status is spent the cancelled activity is its thwart, not a scheme. */
const isPlayerCharacter = (state: GameState, id: InstanceId): boolean => {
  const type = cardOf(state, id)?.type;
  return type === "hero_identity" || type === "ally";
};

/** "+1" or "−1", with the minus sign the beats use. */
export const signedBonus = (bonus: number): string => (bonus > 0 ? `+${bonus}` : `\u2212${-bonus}`);

const statusRemovedText = (reason: string, name: string, thwart: boolean): string => {
  switch (reason) {
    case "cancelledAttack":
      return t("logLine.status.attackCancelled", { card: name });
    case "cancelledSchemeOrThwart":
      return t(thwart ? "logLine.status.thwartCancelled" : "logLine.status.schemeCancelled", { card: name });
    case "preventedDamage":
      return t("logLine.status.prevented", { card: name });
    case "piercing":
      return t("logLine.status.piercing", { card: name });
    default:
      return t("logLine.status.lost", { card: name });
  }
};

const outcomeText = (
  outcome: {
    readonly result: string;
    readonly reason: string;
    readonly sourceInstanceId?: InstanceId;
    readonly causeInstanceId?: InstanceId;
  },
  card: (id: InstanceId) => string,
  foe = "villain",
): string => {
  switch (outcome.reason) {
    case "villainDefeated":
      return t("logLine.end.villainDefeated", { foe });
    case "allVillainsDefeated":
      return t("logLine.end.allVillainsDefeated", { foe });
    case "mainSchemeCompleted":
      return t("logLine.end.mainScheme");
    case "playerConceded":
      return t("logLine.end.conceded");
    // Competitive play (MC56 p. 17): a result per team. A generic line until the competitive game-over screen words it.
    case "competitiveEnded":
      return t("logLine.end.competitive");
    // A team gave the competitive game up (N12): it loses and the other team wins at once.
    case "teamConceded":
      return t("logLine.end.teamConceded");
    // A card's own text lost it (The Champion's ratings, Robert Kelly leaving play). The engine names the card, and
    // the card that met its condition when that is another one; a log saved before it always did may name neither.
    case "cardAbility":
      if (!outcome.sourceInstanceId) return t("logLine.end.cardText");
      return outcome.causeInstanceId
        ? t("logLine.end.cardCause", { cause: card(outcome.causeInstanceId), source: card(outcome.sourceInstanceId) })
        : t("logLine.end.card", { source: card(outcome.sourceInstanceId) });
    // RRG 1.8 "Encounter Deck" (p. 17): no cards in both the encounter deck and its discard pile.
    case "encounterDeckExhausted":
      return t("logLine.end.encounterDeck");
    default:
      return t("logLine.end.heroes");
  }
};

/** "1 physical, 1 mental" for a resource pool (zero entries left out); empty for an empty pool. */
function poolWords(pool: Readonly<Record<"physical" | "mental" | "energy" | "wild", number>>): string {
  return (["physical", "mental", "energy", "wild"] as const)
    .filter((type) => pool[type] > 0)
    .map((type) => t("logLine.amount", { amount: pool[type], type: resourceWord(type) }))
    .join(", ");
}
