/**
 * The held-open villain-phase recap (D3 / T3 / P4): "WHAT CHANGED" tiles over five columns, one per villain step,
 * every card in the order it happened.
 *
 * Pure view model. The completed `Walkthrough` supplies the order and the wording of every beat (which is the log's
 * own wording, never retyped here); numbers come from the engine state through the selectors the board already uses
 * (`mainSchemeCalloutOf`, `seatRow`), read from the state before and after the phase. Nothing is computed that the
 * engine does not already say, and no card text is invented.
 */
import {
  cardOf,
  cardsInPlay,
  categoriesOf,
  getCard,
  isCaptiveAlly,
  getInstance,
  getPlayer,
  mainSchemeStateOf,
  maxHitPoints,
  remainingHitPoints,
  schemesInPlay,
} from "@mc/engine";
import type { EngineDeps, GameState, InstanceId, PlayerId } from "@mc/engine";
import { schemePanel, seatRow } from "./board-model.js";
import type { CardFace } from "../art/art-source.js";
import { t, tPlural } from "../i18n/translate.js";
import { activationEnemyName, activationHeadline, activationHiddenFace } from "./villain-breakdown.js";
import { cardName, shortSeatName } from "./names.js";
import { shownPrintedName } from "./log-lines.js";
import { dealtReasonWords } from "./dealt-pile.js";
import { activeVillainWording } from "./villain-active-change.js";
import { mainSchemeCalloutOf } from "./villain-main-scheme.js";
import { recapTypeWordOf } from "./villain-recap-tile.js";
import {
  stepTitleOf,
  type ActiveVillainChange,
  type ActivationBeat,
  type BeatChange,
  type DealtBefore,
  type Walkthrough,
  type WalkthroughBeat,
} from "./villain-walkthrough.js";

/** One "WHAT CHANGED" tile. */
export interface RecapChange {
  readonly kind: "threat" | "hp" | "allyHp" | "encounterDeck" | "firstPlayer";
  /** "THE BREAK-IN!", "SPIDER-MAN · YOU", "TIGRA", "2 ALLIES", "ENCOUNTER DECK", "FIRST PLAYER". */
  readonly label: string;
  /**
   * Before / after the phase. Both null on a tile that is a word (`text`); `from` alone is null when the state from
   * before the phase is not known, and then the tile says only where the number stands now.
   */
  readonly from: number | null;
  readonly to: number | null;
  /** The ceiling printed after the arrow ("/ 14 THREAT", "/ 10"); null when it is not readable. */
  readonly max: number | null;
  /** The small note after the numbers: "NO DAMAGE", "1 DISCARDED", "NOW YOU"; null when there is none. */
  readonly note: string | null;
  /** The word shown instead of numbers: "NOW YOU" or the hero's name (first player), "LEFT PLAY" (an ally gone). */
  readonly text: string | null;
  readonly highlight: boolean;
  /** The seat a tile is about (an HP tile). */
  readonly playerId: PlayerId | null;
}

/** A player's reaction inside an activation or under a revealed card. */
export interface RecapResponse {
  /** "YOU", the hero's name, or null when the beat cannot be attributed to a seat. */
  readonly seat: string | null;
  readonly isViewer: boolean;
  readonly playerId: PlayerId | null;
  readonly text: string;
}

/** One thing under an entry, in the order it happened: an effect of it, or a player's answer. */
export interface RecapTold {
  readonly text: string;
  /** Set for a player's answer (also listed in `RecapEntry.responses`). */
  readonly response: RecapResponse | null;
  /**
   * The line only says what an entry's own line may say already: who defends, the ally the attack defeated leaving play,
   * or the status card that took the activation's place. A view that says it in the entry's line leaves this one out.
   */
  readonly says?: "defender" | "defeat" | "cancel";
  /** The type of a card revealed outside the reveal step, which has no entry of its own to say it. */
  readonly detail?: string;
  readonly change: BeatChange | null;
  readonly subject: InstanceId | null;
}

/** Who defended an attack: an ally, or a hero (by its identity, or by a "(defense)" card it played). */
export interface RecapDefender {
  readonly instanceId: InstanceId;
  readonly ally: boolean;
  /** The player whose hero defended; null for an ally. */
  readonly playerId: PlayerId | null;
}

/** How an entry came out, for a view that says it in one line. */
export type RecapOutcome =
  | {
      readonly kind: "attack";
      readonly enemyName: string;
      /** The player the enemy activated against. */
      readonly attackedPlayerId: PlayerId;
      /** The character the attack resolved against, after any defense or redirect. */
      readonly targetId: InstanceId;
      /** Whose identity that is; null when it is not a hero. */
      readonly targetPlayerId: PlayerId | null;
      readonly defender: RecapDefender | null;
      /** The damage of the attack's own hit; null when it put none on anyone. An overkill spill is a line of its own. */
      readonly taken: number | null;
      /** The target, when this attack defeated it. */
      readonly defeatedId: InstanceId | null;
      /** Indirect or divided damage: dealt, but in shares told on their own lines, so none of it is this line's. */
      readonly shared?: true;
      /** What the target and the defender were called when it happened. */
      readonly targetName?: string;
      readonly defenderName?: string;
    }
  | { readonly kind: "scheme"; readonly enemyName: string; readonly playerId: PlayerId; readonly threat: number }
  | { readonly kind: "threat"; readonly schemeName: string; readonly threat: number }
  /** A stunned or confused enemy discarded the card instead of acting. */
  | {
      readonly kind: "cancelled";
      readonly enemyName: string;
      readonly playerId: PlayerId;
      readonly activation: "attack" | "scheme";
      readonly status: "stunned" | "confused";
    };

export interface RecapEntry {
  /**
   * What the entry is: a `card` (a revealed card, the threat placed, the deal, the token), an `activation` (a villain or
   * minion acting, whether in step 2 or started by an encounter card), `activeVillain` (the active counter moving), or
   * `mainScheme` (a main scheme completed, and advanced, with what the new stage put into play).
   */
  readonly kind: "card" | "activation" | "activeVillain" | "mainScheme";
  /** An activation a revealed card started: that card's name. */
  readonly fromCard?: string;
  readonly headline: string;
  /** "ATK 2 + boost 1 = 3", "No hazard icons"-style secondary line; null when there is none. */
  readonly detail: string | null;
  /** The card the entry is about: the activating enemy, the scheme that gained threat, the revealed card. */
  readonly cardInstanceId: InstanceId | null;
  /**
   * The face to draw for that card instead of the one it shows now: an enemy that was facedown when it acted and has
   * left play since (#291), drawn as it was. Absent for the rest.
   */
  readonly cardFace?: CardFace;
  readonly cardType: string | null;
  /** The seat the entry belongs to (who an enemy hit, who a card was revealed for). */
  readonly seat: string | null;
  readonly seatIsViewer: boolean;
  readonly boostInstanceIds: readonly InstanceId[];
  /** What the card/activation did, in the log's words (a revealed card's effects). */
  readonly effects: readonly string[];
  /** The one record of both `effects` and `responses`, in the order they happened and with what each changed. */
  readonly told: readonly RecapTold[];
  /** What the headline's own beat changed, where the headline is a beat with no outcome to say it. */
  readonly change?: BeatChange;
  /** Absent for a card, a deal, and an activation that never resolved. */
  readonly outcome?: RecapOutcome;
  /** Player cards and abilities that answered. Empty means "No responses" (the scene words that). */
  readonly responses: readonly RecapResponse[];
  /** Step 3's own deal, not the cards that waited from before the phase. */
  readonly dealtNow?: true;
  /** Step 5 only: the token went from a player to the same player, so nothing happened. */
  readonly tokenStayed?: true;
  /** Step 3 only: every card dealt, with its recipient. */
  readonly dealt: readonly {
    readonly instanceId: InstanceId;
    readonly playerId: PlayerId;
    readonly seat: string;
    readonly isViewer: boolean;
  }[];
}

export interface RecapColumn {
  readonly number: number;
  readonly title: string;
  readonly entries: readonly RecapEntry[];
}

export interface VillainRecap {
  readonly round: number;
  readonly changes: readonly RecapChange[];
  readonly columns: readonly RecapColumn[];
  /** The active villain as the phase left it; null once there is none. */
  readonly villain: { readonly name: string; readonly hp: number; readonly max: number } | null;
}

/** Events whose beats are a player answering (rather than the phase narrating itself). */
const RESPONSE_EVENTS: ReadonlySet<string> = new Set([
  "cardPlayed",
  "abilityResolved",
  "damagePrevented",
  "revealCancelled",
  "revealReplaced",
  "defenderDeclared",
  "cardDrawn",
]);

const isResponse = (beat: WalkthroughBeat): boolean =>
  beat.eventType !== undefined && RESPONSE_EVENTS.has(beat.eventType);

/**
 * A beat as the recap reads it: `allyGone` marks an ally's defeat or its leaving play another way (#1712), and
 * `revealedType` is the type word of the card a reveal turned up.
 */
type RecapBeat = WalkthroughBeat & { readonly allyGone?: true; readonly revealedType?: string };

/**
 * A step's beats for the recap. Those that only narrate the screen's own stop ("Auto-advance paused…") are left out, as
 * nothing happened in them. An ally is told by what the card was as the phase began (as `allyTiles` does),
 * so a minion controlled as an ally counts; one that came into play since goes by its printed type. A defeat is
 * followed by the log's "left play" for the same card, which the recap does not repeat.
 */
function recapBeats(beats: readonly WalkthroughBeat[], before: GameState | null, after: GameState): RecapBeat[] {
  const inPlayBefore = new Set(before ? cardsInPlay(before) : []);
  const isAlly = ({ instanceId, cardId }: NonNullable<WalkthroughBeat["leftPlay"]>): boolean =>
    before && inPlayBefore.has(instanceId)
      ? categoriesOf(before, instanceId).includes("ally")
      : getCard(after, cardId)?.type === "ally";
  const defeated = new Set<InstanceId>();
  return beats.flatMap((beat): RecapBeat[] => {
    if (beat.pause) return [];
    if (beat.eventType === "encounterCardRevealed" && beat.subject) {
      const type = cardOf(after, beat.subject)?.type;
      return [type ? { ...beat, revealedType: recapTypeWordOf(type) } : beat];
    }
    if (!beat.leftPlay) return [beat];
    const { instanceId } = beat.leftPlay;
    if (beat.eventType === "characterDefeated") defeated.add(instanceId);
    else if (defeated.delete(instanceId)) return [];
    return [isAlly(beat.leftPlay) ? { ...beat, allyGone: true } : beat];
  });
}

export function villainRecapOf(
  full: Walkthrough,
  before: GameState | null,
  after: GameState,
  viewer: PlayerId | null,
  deps: EngineDeps,
): VillainRecap {
  const walkthrough: Walkthrough = {
    ...full,
    steps: full.steps.map((step) => ({ ...step, beats: recapBeats(step.beats, before, after) })),
  };
  const seatLabel = (playerId: PlayerId | null | undefined): string | null =>
    playerId == null ? null : playerId === viewer ? t("villainRecap.you") : shortSeatName(after, playerId, viewer);
  const respond = (beat: WalkthroughBeat): RecapResponse => ({
    seat: seatLabel(beat.seatId),
    isViewer: beat.seatId != null && beat.seatId === viewer,
    playerId: beat.seatId ?? null,
    text: beat.text,
  });

  const villainId = after.activeVillainId;
  const villainHp = villainId ? remainingHitPoints(after, villainId, deps) : undefined;
  const villainMax = villainId ? maxHitPoints(after, villainId, deps) : undefined;

  const schemes: SchemeContext = { before, after };
  return {
    round: walkthrough.round,
    villain:
      villainId && villainHp !== undefined && villainMax !== undefined
        ? { name: cardName(after, villainId), hp: villainHp, max: villainMax }
        : null,
    changes: changesOf(full, before, after, viewer, deps),
    columns: walkthrough.steps.map((step) => {
      const column = columnOf(step);
      return { ...column, entries: column.entries.map(finished) };
    }),
  };

  function columnOf(step: Walkthrough["steps"][number]): {
    number: number;
    title: string;
    entries: readonly RecapDraft[];
  } {
    switch (step.kind) {
      case "placeThreat":
        return {
          number: step.number,
          title: stepTitleOf(step.kind),
          entries: threatEntries(step.beats, after, viewer, respond, schemes),
        };
      case "enemyActivations":
        return {
          number: step.number,
          title: stepTitleOf(step.kind),
          entries: activationEntries(step.beats, after, viewer, respond, schemes),
        };
      case "dealEncounterCards":
        return {
          number: step.number,
          title: stepTitleOf(step.kind),
          entries: dealEntries(walkthrough, after, viewer, seatLabel, respond),
        };
      case "revealEncounterCards":
        return {
          number: step.number,
          title: stepTitleOf(step.kind),
          entries: revealEntries(walkthrough, step.beats, after, viewer, seatLabel, respond, schemes),
        };
      default:
        return {
          number: step.number,
          title: stepTitleOf(step.kind),
          entries: [passEntry(step.beats, before, after, viewer, respond)],
        };
    }
  }
}

/** An entry as its builder writes it: what happened under it is told once, in `told`. */
type RecapDraft = Omit<RecapEntry, "effects" | "responses">;

/** The grid's two lists, from the one record of what happened under the entry. */
const finished = (draft: RecapDraft): RecapEntry => ({
  ...draft,
  effects: draft.told
    .filter((told) => !told.response)
    .map((told) => (told.detail ? `${told.text.replace(/\.$/, "")} · ${told.detail}` : told.text)),
  responses: draft.told.flatMap((told) => (told.response ? [told.response] : [])),
});

const blank = (): RecapDraft => ({
  kind: "card",
  headline: "",
  detail: null,
  cardInstanceId: null,
  cardType: null,
  seat: null,
  seatIsViewer: false,
  boostInstanceIds: [],
  told: [],
  dealt: [],
});

// ---- WHAT CHANGED ----

type TileFactory = (partial: Partial<RecapChange> & Pick<RecapChange, "kind" | "label">) => RecapChange;

/** The most extra scheme tiles drawn one by one; past this they fold into a single tile holding the sums. */
export const MAX_SCHEME_TILES = 2;

/**
 * The schemes other than the central main scheme that got threat this phase: a villain's own side scheme (Breakout),
 * each main scheme of Tower Defense or Kang's areas, a side scheme that came into play. The central main scheme's tile
 * says nothing about where most of a Wrecking Crew round's threat went.
 */
function otherSchemeTiles(
  before: GameState | null,
  after: GameState,
  deps: EngineDeps,
  tile: TileFactory,
): RecapChange[] {
  const central = after.mainScheme.instanceId;
  const moved: { readonly name: string; readonly from: number; readonly to: number; readonly max: number | null }[] =
    [];
  for (const id of schemesInPlay(after)) {
    if (id === central) continue;
    const to = getInstance(after, id)?.threat ?? 0;
    const from = before ? (getInstance(before, id)?.threat ?? 0) : to;
    if (from === to) continue;
    const isMain = mainSchemeStateOf(after, id) !== undefined;
    const panel = schemePanel(after, id, deps, isMain);
    moved.push({ name: panel.name, from, to, max: isMain ? panel.target : null });
  }
  if (moved.length <= MAX_SCHEME_TILES) {
    return moved.map((scheme) =>
      tile({
        kind: "threat",
        label: scheme.name.toUpperCase(),
        from: scheme.from,
        to: scheme.to,
        max: scheme.max,
        note: scheme.max === null ? t("villainRecap.threat") : null,
      }),
    );
  }
  const sum = (pick: (scheme: (typeof moved)[number]) => number): number =>
    moved.reduce((total, scheme) => total + pick(scheme), 0);
  return [
    tile({
      kind: "threat",
      label: t("villainRecap.schemes", { count: moved.length }),
      from: sum((scheme) => scheme.from),
      to: sum((scheme) => scheme.to),
      note: t("villainRecap.threat"),
    }),
  ];
}

/**
 * The allies whose hit points the phase changed share one tile, and those who left play in it another, so a narrow tile
 * never has to say both. One ally is named; more are counted, their hit points together. Without them the tiles said
 * only the hero was hurt by a card that hits every character (Concussive Blast, #1712).
 */
function allyTiles(before: GameState | null, after: GameState, deps: EngineDeps, tile: TileFactory): RecapChange[] {
  if (!before) return [];
  // In play as anything: an ally made a minion (Baron Zemo's Deceived) has not left play.
  const stillInPlay = new Set(cardsInPlay(after));
  const changed = cardsInPlay(before)
    .filter((id) => categoriesOf(before, id).includes("ally"))
    .map((id) => {
      const stayed = stillInPlay.has(id);
      return {
        id,
        stayed,
        from: remainingHitPoints(before, id, deps) ?? 0,
        to: stayed ? (remainingHitPoints(after, id, deps) ?? 0) : 0,
      };
    })
    .filter((ally) => !ally.stayed || ally.from !== ally.to);
  const labelOf = (allies: typeof changed): string =>
    allies.length === 1 ? cardName(before, allies[0]!.id).toUpperCase() : tPlural("villainRecap.allies", allies.length);
  const tilesOf = (allies: typeof changed): RecapChange[] => {
    const hurt = allies.filter((ally) => ally.stayed);
    const gone = allies.filter((ally) => !ally.stayed);
    const tiles: RecapChange[] = [];
    const sum = (hp: "from" | "to"): number => hurt.reduce((total, ally) => total + ally[hp], 0);
    // One ally's healing can hide another's damage in the sum ("6 → 6"), so then each has a tile.
    if (hurt.length > 1 && sum("from") === sum("to")) tiles.push(...hurt.flatMap((ally) => tilesOf([ally])));
    else if (hurt.length > 0) {
      tiles.push(
        tile({
          kind: "allyHp",
          label: labelOf(hurt),
          from: sum("from"),
          to: sum("to"),
          max: hurt.length === 1 ? (maxHitPoints(after, hurt[0]!.id, deps) ?? null) : null,
        }),
      );
    }
    if (gone.length > 0) {
      tiles.push(tile({ kind: "allyHp", label: labelOf(gone), text: tPlural("villainRecap.leftPlay", gone.length) }));
    }
    return tiles;
  };
  // An ally no player controls (Robert Kelly on Find the Senator) is not one of theirs, so it keeps a tile of its own.
  const captives = changed.filter((ally) => isCaptiveAlly(before, ally.id));
  return [...captives.flatMap((ally) => tilesOf([ally])), ...tilesOf(changed.filter((a) => !captives.includes(a)))];
}

function changesOf(
  walkthrough: Walkthrough,
  before: GameState | null,
  after: GameState,
  viewer: PlayerId | null,
  deps: EngineDeps,
): RecapChange[] {
  const tile = (partial: Partial<RecapChange> & Pick<RecapChange, "kind" | "label">): RecapChange => ({
    from: null,
    to: null,
    max: null,
    note: null,
    text: null,
    highlight: false,
    playerId: null,
    ...partial,
  });
  const changes: RecapChange[] = [];
  // Healed back to where it started is not "no damage": the phase's own beats say who was hurt.
  const hurt = new Set(walkthrough.steps.flatMap((step) => step.beats.map((beat) => beat.hurt)));

  const scheme = mainSchemeCalloutOf(after, deps).panel;
  const schemeBefore = before ? mainSchemeCalloutOf(before, deps).panel : null;
  changes.push(
    tile({
      kind: "threat",
      label: scheme.name.toUpperCase(),
      from: schemeBefore?.threat ?? null,
      to: scheme.threat,
      max: scheme.target,
    }),
  );

  changes.push(...otherSchemeTiles(before, after, deps, tile));

  const seats = [...after.players].sort((a, b) => a.seatIndex - b.seatIndex);
  const ordered = [...seats.filter((p) => p.playerId === viewer), ...seats.filter((p) => p.playerId !== viewer)];
  for (const player of ordered) {
    const now = seatRow(after, player.playerId, deps);
    const was = before && getPlayer(before, player.playerId) ? seatRow(before, player.playerId, deps) : null;
    const to = now.hp?.current ?? null;
    const from = was?.hp?.current ?? null;
    const name = shortSeatName(after, player.playerId, null).toUpperCase();
    changes.push(
      tile({
        kind: "hp",
        label: player.playerId === viewer ? t("villainRecap.nameYou", { name }) : name,
        from,
        to,
        max: now.hp?.max ?? null,
        note: from !== null && from === to && !hurt.has(player.identity.instanceId) ? t("villainRecap.noDamage") : null,
        playerId: player.playerId,
      }),
    );
  }

  changes.push(...allyTiles(before, after, deps, tile));

  const deckId = after.encounterDeckOrder[0];
  const deckNow = deckId === undefined ? undefined : after.encounterDecks[deckId];
  if (deckId !== undefined && deckNow) {
    const deckWas = before?.encounterDecks[deckId];
    const discarded = deckWas ? deckNow.discard.length - deckWas.discard.length : null;
    changes.push(
      tile({
        kind: "encounterDeck",
        label: t("villainRecap.encounterDeck").toUpperCase(),
        from: deckWas?.deck.length ?? null,
        to: deckNow.deck.length,
        note: discarded !== null && discarded > 0 ? t("villainRecap.discarded", { count: discarded }) : null,
      }),
    );
  }

  const first = after.firstPlayerId;
  changes.push(
    tile({
      kind: "firstPlayer",
      label: t("villainRecap.firstPlayer"),
      text: first === viewer ? t("villainRecap.nowYou") : shortSeatName(after, first, viewer),
      highlight: true,
      playerId: first,
    }),
  );
  return changes;
}

// ---- columns ----

/** The row for the active counter moving: the new active villain's card, "Active villain → Piledriver (Buddy System)". */
function activeVillainEntry(change: ActiveVillainChange, after: GameState): RecapDraft {
  return {
    ...blank(),
    kind: "activeVillain",
    headline: activeVillainWording(change, after).line,
    cardInstanceId: change.to,
  };
}

/**
 * Step 1, in the order it happened: the threat the main scheme gets, and a row for anything else, such as the stage it
 * advances to and what that starts (a minion it reveals with quickstrike attacks here).
 */
function threatEntries(
  beats: readonly RecapBeat[],
  after: GameState,
  viewer: PlayerId | null,
  respond: (beat: WalkthroughBeat) => RecapResponse,
  schemes: SchemeContext,
): RecapDraft[] {
  const rows = splitRows(beats, true);
  const isThreat = (beat: RecapBeat): boolean => beat.eventType === "threatPlaced";
  const sections = rows.filter((item): item is Section => "card" in item);
  const threat = sections.find((section) => section.beats.some(isThreat)) ?? sections[0];
  return rows.map((item) => {
    if ("activation" in item) return activationEntryOf(item.activation, item.beats, after, viewer, respond);
    if (!("card" in item)) return rowEntry(item, after, schemes);
    if (item !== threat) return looseEntry(item.beats, respond);
    const first = item.beats.find(isThreat);
    const head = first ?? item.beats[0]!;
    const main = after.mainScheme.instanceId;
    const grew = first?.change?.targetInstanceId === main ? first.change.amount : null;
    return {
      ...blank(),
      headline: head.text,
      cardInstanceId: main,
      ...(head.schemeFace && first ? { cardFace: head.schemeFace } : {}),
      cardType: "main_scheme",
      told: toldOf(
        item.beats.filter((beat) => beat !== head),
        respond,
      ),
      ...(grew === null
        ? head.change
          ? { change: head.change }
          : {}
        : { outcome: { kind: "threat", schemeName: first!.schemeName ?? cardName(after, main), threat: grew } }),
    };
  });
}

/**
 * The beats' words, with cards discarded from the encounter deck gathered into one line that still names them all: a
 * boost card can discard seven (Sandman).
 */
function foldDiscards(beats: readonly RecapBeat[]): readonly RecapBeat[] {
  const nameOf = (beat: RecapBeat): string | null => {
    const mention = beat.cards?.[0];
    return mention ? beat.text.slice(mention.start, mention.end) : null;
  };
  const discards = beats.filter((beat) => beat.eventType === "cardDiscardedFromEncounterDeck" && nameOf(beat) !== null);
  if (discards.length < 2) return beats;
  return beats.flatMap((beat) => {
    if (!discards.includes(beat)) return [beat];
    if (beat !== discards[0]) return [];
    const names = discards.map((each) => nameOf(each)!).join(", ");
    return [{ ...beat, text: tPlural("villainRecap.encounterDiscarded", discards.length, { names }) }];
  });
}

function toldOf(
  beats: readonly RecapBeat[],
  respond: (beat: WalkthroughBeat) => RecapResponse,
  says: (beat: RecapBeat) => RecapTold["says"] = () => undefined,
): RecapTold[] {
  return foldDiscards(beats).map((beat) => {
    const said = beat.eventType === "defenderDeclared" ? "defender" : says(beat);
    return {
      text: beat.text,
      response: isResponse(beat) ? respond(beat) : null,
      ...(said ? { says: said } : {}),
      ...(beat.revealedType ? { detail: beat.revealedType } : {}),
      change: beat.change ?? null,
      subject: beat.subject ?? null,
    };
  });
}

/**
 * What an activation's own line says already, so its row does not say it again: that the enemy activated, its boost cards
 * (drawn under the line), that nobody defended, how it resolved, its own hit and its own threat. Everything else that
 * happened during it is told.
 */
const SAID_BY_HEAD: ReadonlySet<string> = new Set([
  "enemyActivated",
  "boostCardFlipped",
  "defenseDeclined",
  "attackResolved",
  "schemeResolved",
]);

/** The threat a scheme's own resolution put on its scheme, after anything prevented. */
function ownPlacement(activation: ActivationBeat, members: readonly RecapBeat[]): RecapBeat | undefined {
  // Nothing of its own was placed: threat on the same scheme after it is another card's.
  if (activation.kind !== "scheme" || !activation.resolved || activation.placed === undefined) return undefined;
  const at = members.findIndex((beat) => beat.eventType === "schemeResolved");
  const scheme = activation.resolved.schemeInstanceId;
  return at < 0
    ? undefined
    : members
        .slice(at + 1)
        .find((beat) => !beat.boostEffect && beat.change?.kind === "threat" && beat.change.targetInstanceId === scheme);
}

/** One villain or minion acting, from the beats of its activation: who it hit or schemed against, and the sum. */
function activationEntryOf(
  activation: ActivationBeat,
  members: readonly RecapBeat[],
  after: GameState,
  viewer: PlayerId | null,
  respond: (beat: WalkthroughBeat) => RecapResponse,
): RecapDraft {
  const target = activation.kind === "attack" ? activation.attackedPlayerId : activation.playerId;
  // A Drone that has left play since is a player card now, but it was a minion when it acted (#291).
  const hiddenFace = activationHiddenFace(activation);
  const cardType = activation.enemyFacedownAs?.kind ?? cardOf(after, activation.enemyInstanceId)?.type ?? null;
  const isMinion = cardType === "minion";
  let detail: string | null = null;
  if (activation.kind === "attack" && activation.resolved) {
    const r = activation.resolved;
    detail =
      isMinion && activation.boosts.length === 0
        ? t("villainRecap.atkMinion", { atk: r.baseAtk })
        : t("villainRecap.atkSum", { atk: r.baseAtk, boost: r.boostIcons, total: r.baseAtk + r.boostIcons });
  } else if (activation.kind === "scheme" && activation.resolved) {
    const r = activation.resolved;
    const bonus = r.threatBonus === 0 ? "" : r.threatBonus > 0 ? ` + ${r.threatBonus}` : ` − ${-r.threatBonus}`;
    detail =
      isMinion && activation.boosts.length === 0
        ? t("villainRecap.schMinion", { sch: r.baseSch })
        : t("villainRecap.schSum", {
            sch: r.baseSch,
            boost: `${r.boostIcons}${bonus}`,
            total: r.baseSch + r.boostIcons + r.threatBonus,
          });
    // Which scheme took the threat: a villain's own side scheme, one of two main schemes. By its name as it took it,
    // not the stage it may have advanced to since.
    const placed = members.find((beat) => beat.eventType === "schemeResolved");
    detail += ` → ${placed?.schemeName ?? cardName(after, r.schemeInstanceId)}`;
  }
  const outcome = outcomeOf(activation, members, after);
  const says = (beat: RecapBeat): RecapTold["says"] => {
    if (beat.cancelled) return "cancel";
    const defeated = outcome?.kind === "attack" ? outcome.defeatedId : null;
    return beat.allyGone && beat.leftPlay?.instanceId === defeated ? "defeat" : undefined;
  };

  const placement = ownPlacement(activation, members);
  return {
    ...blank(),
    ...(outcome ? { outcome } : {}),
    told: toldOf(
      members.filter(
        (beat) =>
          !SAID_BY_HEAD.has(beat.eventType ?? "") &&
          !beat.announces &&
          !beat.restates &&
          !beat.ownHit &&
          beat !== placement,
      ),
      respond,
      says,
    ),
    kind: "activation",
    headline: activationHeadline(activation, after, viewer, true),
    detail,
    cardInstanceId: activation.enemyInstanceId,
    ...(hiddenFace ? { cardFace: hiddenFace } : {}),
    cardType: cardType === "blank" ? null : cardType,
    seat: target === viewer ? t("villainRecap.you") : shortSeatName(after, target, viewer),
    seatIsViewer: target === viewer,
    boostInstanceIds: activation.boosts.map((boost) => boost.instanceId),
  };
}

/** The activation's result: what took its place, or its resolution and the damage or threat its own beats report. */
function outcomeOf(activation: ActivationBeat, members: readonly RecapBeat[], after: GameState): RecapOutcome | null {
  const enemyName = activationEnemyName(activation, after);
  const cancelled = members.find((beat) => beat.cancelled)?.cancelled;
  if (cancelled && !activation.resolved) {
    return {
      kind: "cancelled",
      enemyName,
      playerId: activation.kind === "attack" ? activation.attackedPlayerId : activation.playerId,
      activation: activation.kind,
      status: cancelled,
    };
  }
  if (!activation.resolved) return null;
  if (activation.kind === "scheme") {
    // What was really placed, not the sum before anything prevented it (a prevention has no line of its own).
    return { kind: "scheme", enemyName, playerId: activation.playerId, threat: activation.placed ?? 0 };
  }
  const { damageTo, targetInstanceId } = activation.resolved;
  const targetId = damageTo ?? targetInstanceId;
  const ownerOf = (id: InstanceId): PlayerId | null =>
    after.players.find((player) => player.identity.instanceId === id)?.playerId ?? null;
  const targetPlayerId = ownerOf(targetId);
  const hits = members.flatMap((beat) => (beat.ownHit && beat.change ? [beat.change.amount] : []));
  const declared = activation.defender;
  let defender: RecapDefender | null = null;
  if (declared?.instanceId != null) {
    // A "(defense)" card is the defense of the hero the attack is against.
    const instanceId = declared.labeled ? targetId : declared.instanceId;
    const playerId = ownerOf(instanceId);
    defender = { instanceId, ally: playerId === null, playerId };
  }
  const gone = members.find((beat) => beat.allyGone && beat.leftPlay?.instanceId === targetId);
  return {
    kind: "attack",
    enemyName,
    attackedPlayerId: activation.attackedPlayerId,
    targetId,
    targetPlayerId,
    defender,
    ...(activation.resolved.targetName ? { targetName: activation.resolved.targetName } : {}),
    ...(declared?.name ? { defenderName: declared.name } : {}),
    taken: hits.length > 0 ? hits.reduce((sum, amount) => sum + amount, 0) : null,
    ...(hits.length === 0 && members.some((beat) => beat.share) ? { shared: true as const } : {}),
    defeatedId: gone ? targetId : null,
  };
}

interface ActivationGroup {
  activation: ActivationBeat;
  beats: RecapBeat[];
}
interface SchemeGroup {
  readonly schemeChange: RecapBeat[];
}
/** Beats that are no activation's: a revealed card's own, or (card null) those that belong to nothing. */
interface Section {
  readonly card: InstanceId | null;
  /** Which of that card's reveals this phase: a card shuffled back can be revealed again. */
  readonly nth: number;
  readonly beats: RecapBeat[];
}
type RowItem = ActivationGroup | SchemeGroup | Section | { readonly move: ActiveVillainChange };

/** What naming a main scheme's change needs: the card in the slot it happened to. */
interface SchemeContext {
  readonly before: GameState | null;
  readonly after: GameState;
}

const STARTS_SCHEME_CHANGE: ReadonlySet<string> = new Set(["mainSchemeCompleted", "mainSchemeAdvanced"]);

/** What a new stage does as it comes into play: it discards from the encounter deck and puts cards into play. */
const OF_SCHEME_CHANGE: ReadonlySet<string> = new Set([
  "mainSchemeCompleted",
  "mainSchemeAdvanced",
  "mainSchemeStageRevealed",
  "cardDiscardedFromEncounterDeck",
  "cardDiscardedFromPlay",
  "cardMoved",
  "cardPutIntoPlayFacedown",
  "statusGiven",
  "threatPlaced",
  "countersPlaced",
]);

/** A main scheme completed and advanced: the advance in the log's words, the rest of it under that. */
function schemeChangeEntry(beats: readonly RecapBeat[], scheme: SchemeContext): RecapDraft {
  const head = beats.find((beat) => beat.eventType === "mainSchemeAdvanced") ?? beats[0]!;
  const rest = beats.filter((beat) => beat !== head && beat.eventType !== "mainSchemeCompleted");
  return {
    ...blank(),
    kind: "mainScheme",
    headline: head.text,
    cardInstanceId: scheme.after.mainScheme.instanceId,
    cardType: "main_scheme",
    told: toldOf(rest, (beat) => ({ seat: null, isViewer: false, playerId: null, text: beat.text })).map((told) => ({
      ...told,
      response: null,
    })),
  };
}

function rowEntry(
  item: { readonly move: ActiveVillainChange } | SchemeGroup,
  after: GameState,
  scheme: SchemeContext,
): RecapDraft {
  return "move" in item ? activeVillainEntry(item.move, after) : schemeChangeEntry(item.schemeChange, scheme);
}

/** Beats that belong to no activation and no card: the first is the row's own words. */
function looseEntry(beats: readonly RecapBeat[], respond: (beat: WalkthroughBeat) => RecapResponse): RecapDraft {
  const [head, ...rest] = foldDiscards(beats);
  return {
    ...blank(),
    headline: head!.text,
    cardInstanceId: head!.subject ?? null,
    ...(head!.revealedType ? { detail: head!.revealedType } : {}),
    ...(head!.change ? { change: head!.change } : {}),
    told: toldOf(rest, respond),
  };
}

/** What an activation's resolution leaves behind: its damage and threat, already in the activation's own sum. */
const AFTERMATH: ReadonlySet<string> = new Set([
  "damageDealt",
  "damagePlaced",
  "damagePrevented",
  "damageNotDealt",
  "damageCapped",
  "damageDoubled",
  "damageIncreased",
  "amountIncreased",
  "damageReduced",
  "damageBeyondZeroLost",
  "overkillSpilled",
  "threatPlaced",
  "threatRemoved",
]);

/**
 * What an attack or a scheme does for itself before it has resolved. A card revealed in the middle of one has its other
 * beats to itself.
 */
const OF_ACTIVATION: ReadonlySet<string> = new Set([
  "boostCardFlipped",
  "boostCardDealt",
  "boostCancelled",
  "boostAmplifyWithheld",
  "boostIconsCounted",
  "defenderDeclared",
  "defenseDeclined",
  "attackResolved",
  "schemeResolved",
  "cardPlayed",
  "abilityResolved",
  "cardDrawn",
  "damagePrevented",
  "counterAdded",
]);

/**
 * Splits a step's beats into rows, in the order they happened: each activation, the active counter moving, a main scheme
 * changing, and (in the reveal step) each card's own beats. An activation begins at the beat that `startsActivation`
 * (the engine's `enemyActivated`, or, for one an effect started, its first boost or its resolution) and stays open until
 * it has resolved, whatever is revealed or moves meanwhile. In step 2 everything after it belongs to it until the next
 * begins; under an encounter card it ends once its damage or threat has landed, so the card's remaining text stays the
 * card's.
 */
function splitRows(beats: readonly RecapBeat[], inReveal: boolean): readonly RowItem[] {
  const rows: RowItem[] = [];
  const sections = new Map<InstanceId | null, Section>();
  let open: ActivationGroup | null = null;
  let changing: SchemeGroup | null = null;
  let aftermath = false;
  // The card being revealed when the open activation began.
  let openedUnder: InstanceId | null = null;
  // The latest row of each enemy, and "X attacks …" lines whose attack has no row yet.
  const groups = new Map<InstanceId, ActivationGroup>();
  let announced: RecapBeat[] = [];
  const announcedAt = new Map<RecapBeat, number>();
  const start = (activation: ActivationBeat, beat: RecapBeat): void => {
    const enemy = activation.enemyInstanceId;
    const said = announced.filter((each) => each.announces === enemy);
    announced = announced.filter((each) => each.announces !== enemy);
    open = { activation, beats: [...said, beat] };
    groups.set(enemy, open);
    rows.push(open);
  };
  const unresolved = (): boolean => open !== null && open.activation.resolved === null;
  const close = (): void => {
    open = null;
    aftermath = false;
  };
  const aside = (beat: RecapBeat): void => {
    const card = beat.encounterInstanceId ?? null;
    let section = sections.get(card);
    if (section && card !== null && beat.eventType === "encounterCardRevealed") {
      if (section.beats.some((each) => each.eventType === "encounterCardRevealed")) {
        section = { card, nth: section.nth + 1, beats: [] };
        sections.set(card, section);
        rows.push(section);
      }
    }
    // A step-2 beat of no card belongs where it happened, not with the ones before the activations.
    if (!section || (card === null && rows.at(-1) !== section)) {
      section = { card, nth: 0, beats: [] };
      sections.set(card, section);
      rows.push(section);
    }
    section.beats.push(beat);
  };
  for (const beat of beats) {
    const type = beat.eventType;
    const card = beat.encounterInstanceId ?? null;
    if (type && changing && OF_SCHEME_CHANGE.has(type) && !beat.retaliate && !beat.boostEffect) {
      changing.schemeChange.push(beat);
      continue;
    }
    changing = null;
    if (type && STARTS_SCHEME_CHANGE.has(type)) {
      changing = { schemeChange: [beat] };
      rows.push(changing);
      if (inReveal && !unresolved()) close();
      continue;
    }
    if (beat.activeChange) {
      rows.push({ move: beat.activeChange });
      // Under a card the counter moving ends an activation that has resolved; in step 2 it goes on around it.
      if (inReveal && !unresolved()) close();
      continue;
    }
    // Until the damage or the threat lands, everything answers the activation: a card played to prevent it, the cost it
    // was paid with, a choice. Retaliate answers the attack even past that (#444), and an ally the attack defeated is its
    // doing, as is a boost ability that waits for the damage (Sonic Boom, #1712).
    const now = beat.activation;
    if (beat.announces && !beat.startsActivation) {
      announced.push(beat);
      announcedAt.set(beat, rows.length);
      continue;
    }
    // An activation that ended without resolving takes nothing more: under a card, what follows is the card's.
    if (inReveal && now?.over && !now.resolved && open && now.enemyInstanceId === open.activation.enemyInstanceId) {
      close();
      aside(beat);
      continue;
    }
    const landing = now?.kind === "attack" ? now.landing : now?.placing;
    // Back to an activation set aside while another went by. One that has resolved goes on as it would have.
    if (now && !beat.startsActivation && open && now.enemyInstanceId !== open.activation.enemyInstanceId) {
      const held = groups.get(now.enemyInstanceId);
      const goesOn = held?.activation.resolved === now.resolved && (!inReveal || landing);
      if (held && (held.activation.resolved === null || goesOn)) {
        open = held;
        aftermath = inReveal && held.activation.resolved !== null;
      }
    }
    const ofResolved = beat.retaliate || beat.allyGone || beat.boostEffect || beat.ownHit;
    if (aftermath && open && !beat.startsActivation && (ofResolved || landing || (type && AFTERMATH.has(type)))) {
      if (now?.enemyInstanceId === open.activation.enemyInstanceId) open.activation = now;
      open.beats.push(beat);
      continue;
    }
    // Under a card the resolution ends the activation: what follows is the card going on with its text.
    if (aftermath) close();
    if (beat.startsActivation && beat.activation) {
      openedUnder = card;
      start(beat.activation, beat);
      continue;
    }
    const same = open && now && now.enemyInstanceId === open.activation.enemyInstanceId;
    if (same && (!inReveal || card === openedUnder || (type && OF_ACTIVATION.has(type)) || type === undefined)) {
      open!.activation = now;
      open!.beats.push(beat);
      if (inReveal && (type === "attackResolved" || type === "schemeResolved")) aftermath = true;
      continue;
    }
    if (inReveal) {
      if (!unresolved()) close();
      aside(beat);
    } else if (now && !now.over) {
      start(now, beat);
    } else aside(beat);
  }
  // An attack announced and never gone on with: its line is all there is of it, told where it was announced.
  for (const beat of announced.reverse()) {
    const card = beat.encounterInstanceId ?? null;
    const section = card === null ? undefined : rows.find((row): row is Section => "card" in row && row.card === card);
    if (section) {
      section.beats.push(beat);
      section.beats.sort((a, b) => beats.indexOf(a) - beats.indexOf(b));
    } else rows.splice(announcedAt.get(beat)!, 0, { card, nth: 0, beats: [beat] });
  }
  return rows;
}

function activationEntries(
  beats: readonly RecapBeat[],
  after: GameState,
  viewer: PlayerId | null,
  respond: (beat: WalkthroughBeat) => RecapResponse,
  schemes: SchemeContext,
): RecapDraft[] {
  return splitRows(beats, false).map((item) => {
    if ("activation" in item) return activationEntryOf(item.activation, item.beats, after, viewer, respond);
    return "beats" in item ? looseEntry(item.beats, respond) : rowEntry(item, after, schemes);
  });
}

function dealEntries(
  walkthrough: Walkthrough,
  after: GameState,
  viewer: PlayerId | null,
  seatLabel: (id: PlayerId) => string | null,
  respond: (beat: WalkthroughBeat) => RecapResponse,
): RecapDraft[] {
  const before = walkthrough.encounter.dealtBefore ?? [];
  const earlier = before.length > 0 ? [dealtBeforeEntry(before, after, viewer, seatLabel)] : [];
  const dealt = walkthrough.encounter.dealt.filter((card) => !card.duringReveal);
  // The deal itself is the row's own words; anything else the step did is told under it.
  const rest = walkthrough.steps[2]!.beats.filter((beat) => !beat.deal);
  if (dealt.length === 0 && walkthrough.steps[2]!.beats.length === 0) return earlier;
  const counts = new Map<PlayerId, number>();
  for (const card of dealt) counts.set(card.playerId, (counts.get(card.playerId) ?? 0) + 1);
  const values = [...counts.values()];
  const even = values.length > 0 && values.every((n) => n === values[0]);
  const headline = even
    ? tPlural("villainRecap.dealtEach", values[0]!)
    : [...counts].map(([id, n]) => `${shortSeatName(after, id, null)}: ${n}`).join(" · ") ||
      t("villainRecap.noneDealt");
  return [
    {
      ...blank(),
      headline,
      told: toldOf(rest, respond),
      ...(dealt.length > 0 ? { dealtNow: true as const } : {}),
      dealt: dealt.map((card) => ({
        instanceId: card.instanceId,
        playerId: card.playerId,
        seat: seatLabel(card.playerId) ?? card.playerId,
        isViewer: card.playerId === viewer,
      })),
    },
    ...earlier,
  ];
}

/**
 * The cards that waited facedown from before the phase (`EncounterTracking.dealtBefore`), with why each was dealt: they
 * are revealed in step 4 with step 3's own, so without this row the reveal step showed more cards than "1 card each"
 * (issue #984: Stampede, dealt when the player's deck ran out, then the card step 3 dealt).
 */
function dealtBeforeEntry(
  before: readonly DealtBefore[],
  after: GameState,
  viewer: PlayerId | null,
  seatLabel: (id: PlayerId) => string | null,
): RecapDraft {
  const reasons = [
    ...new Set(
      before.map((card) => {
        if (card.source !== "deckReset" || card.playerId === viewer) return dealtReasonWords(card.source, null);
        return t("villainRecap.theirDeckRanOut", { who: shortSeatName(after, card.playerId, viewer) });
      }),
    ),
  ];
  const count = before.length;
  return {
    ...blank(),
    headline: tPlural("villainRecap.dealtEarlier", count, { reasons: reasons.join(" · ") }),
    dealt: before.map((card) => ({
      instanceId: card.instanceId,
      playerId: card.playerId,
      seat: seatLabel(card.playerId) ?? card.playerId,
      isViewer: card.playerId === viewer,
    })),
  };
}

/**
 * One entry per revealed card, then, in the order it happened, a row of its own for each activation the card started
 * ("Each Masters of Evil minion attacks you") and for the active counter moving (Buddy System). They used to be folded
 * into the card's own text lines, where an attack read as one more sentence of the card's effect.
 */
function revealEntries(
  walkthrough: Walkthrough,
  all: readonly RecapBeat[],
  after: GameState,
  viewer: PlayerId | null,
  seatLabel: (id: PlayerId) => string | null,
  respond: (beat: WalkthroughBeat) => RecapResponse,
  schemes: SchemeContext,
): RecapDraft[] {
  // A card revealed in an earlier step is told there. Until this step's first reveal its beats still name that card.
  const isReveal = (beat: RecapBeat): boolean => beat.eventType === "encounterCardRevealed";
  const earlier = walkthrough.steps
    .filter((step) => step.number < 4)
    .flatMap((step) => step.beats.flatMap((beat) => (isReveal(beat) && beat.subject ? [beat.subject] : [])));
  const firstReveal = all.findIndex(isReveal);
  const beats = all.map((beat, at) => {
    const old = beat.encounterInstanceId && earlier.includes(beat.encounterInstanceId);
    return old && (firstReveal < 0 || at < firstReveal) ? { ...beat, encounterInstanceId: null } : beat;
  });
  const rows = splitRows(beats, true);
  const sections = rows.flatMap((item) => ("card" in item ? [item] : []));
  const ownOf = (id: InstanceId, nth: number): readonly RecapBeat[] =>
    sections.filter((section) => section.card === id && section.nth === nth).flatMap((section) => section.beats);
  const revealed = walkthrough.encounter.revealed.filter((card) => {
    const at = earlier.indexOf(card.instanceId);
    if (at >= 0) earlier.splice(at, 1);
    return at < 0;
  });
  const entries: RecapDraft[] = [];
  const headlines = new Map<InstanceId, string>();
  const shown = new Map<InstanceId, number>();
  /** A card revealed where it was in play goes by the side it showed, which only its own line says. */
  const nameInPlay = (id: InstanceId, nth: number): string | undefined => {
    const beat = ownOf(id, nth).find((each) => isReveal(each) && each.inPlay);
    const mention = beat?.cards?.at(-1);
    return beat && mention && beat.text.slice(mention.start, mention.end);
  };
  /** The entry of `id`'s `nth` reveal, and of any before it that is not shown yet. */
  const cardEntry = (id: InstanceId, nth: number): void => {
    const reveals = revealed.filter((each) => each.instanceId === id);
    for (let at = shown.get(id) ?? 0; at <= nth && at < reveals.length; at++) {
      const card = reveals[at]!;
      shown.set(id, at + 1);
      const printed = getCard(after, card.cardId);
      const headline = nameInPlay(id, at) ?? shownPrintedName(after, card.cardId) ?? t("villainRecap.aCard");
      headlines.set(id, headline);
      entries.push({
        ...blank(),
        headline,
        cardInstanceId: card.instanceId,
        cardType: printed?.type ?? null,
        seat: seatLabel(card.playerId),
        seatIsViewer: card.playerId === viewer,
        told: toldOf(
          ownOf(id, at).filter((beat) => beat.eventType !== "encounterCardRevealed"),
          respond,
        ),
      });
    }
  };
  for (const item of rows) {
    if ("card" in item) {
      if (item.card !== null && revealed.some((card) => card.instanceId === item.card)) cardEntry(item.card, item.nth);
      else entries.push(looseEntry(item.beats, respond));
    } else if ("activation" in item) {
      const under = item.beats[0]!.encounterInstanceId ?? null;
      if (under !== null) cardEntry(under, (shown.get(under) ?? 1) - 1);
      const row = activationEntryOf(item.activation, item.beats, after, viewer, respond);
      const from = under === null ? undefined : headlines.get(under);
      entries.push(from ? { ...row, fromCard: from } : row);
    } else entries.push(rowEntry(item, after, schemes));
  }
  // A reveal that no beat was told of.
  for (const card of revealed) cardEntry(card.instanceId, revealed.length);
  return entries;
}

function passEntry(
  beats: readonly RecapBeat[],
  before: GameState | null,
  after: GameState,
  viewer: PlayerId | null,
  respond: (beat: WalkthroughBeat) => RecapResponse,
): RecapDraft {
  // The token's move is the row's own words.
  const told = toldOf(
    beats.filter((beat) => beat.eventType !== "firstPlayerChanged"),
    respond,
  );
  const word = (id: PlayerId): string => (id === viewer ? t("villainRecap.youWord") : shortSeatName(after, id, viewer));
  const to = after.firstPlayerId;
  if (!before) return { ...blank(), headline: t("villainRecap.firstPlayerNow", { who: word(to) }), told };
  // One line: the token's whole move, so the last row of the left column is not a header with its text below the fold.
  return {
    ...blank(),
    headline: t("villainRecap.tokenPasses", { from: word(before.firstPlayerId), to: word(to) }),
    told,
    ...(before.firstPlayerId === to && told.length === 0 ? { tokenStayed: true as const } : {}),
  };
}
