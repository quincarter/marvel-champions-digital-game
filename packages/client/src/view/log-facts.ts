/**
 * What a log line is about, kept beside its words for the new tables' log (#659, `view/table-log.ts`): the card it
 * pictures, its amount, short words that leave the amount out, and what an attack was made of. Read from the event as
 * the line is written, since Charge or a boost card has left play by the time the log is drawn. Plain data in no
 * language yet, like the line itself (`log-words.ts`); Classic's log doesn't read it.
 */
import {
  cardOf,
  getInstance,
  mainSchemeValue,
  type EngineDeps,
  type GameEvent,
  type GameState,
  type InstanceId,
  type PlayerId,
} from "@mc/engine";
import type { CardBack, CardFace } from "../art/art-source.js";
import type { LOG_LINES_EN } from "../i18n/log-lines-en.js";
import { faceOf } from "./board-model.js";
import type { ActivationOutcome } from "./log-activations.js";
import { faceAtLine, faceChangesAfter } from "./log-face-then.js";
import { msg } from "./log-words.js";
import { playerName } from "./names.js";

export type LogAmountKind = "damage" | "heal" | "threatUp" | "threatDown";
export type LogKind = "damage" | "threat" | "cards";

export interface LogPicture {
  readonly cardId: string;
  readonly face?: CardFace;
}

/** One term of an attack or scheme added up; `words` name it, in no language yet. */
export interface LogTerm {
  readonly words: string;
  readonly n: number;
  readonly card?: LogPicture;
}

/** The line's part in an enemy's attack or scheme (`LogFacts.of`), which the log tells as one row (`table-log.ts`). */
export type LogRole =
  /** An enemy starts to attack or scheme. */
  | { readonly is: "activation" }
  | { readonly is: "boost"; readonly term: LogTerm }
  /** Who defended, or that nobody did. */
  | { readonly is: "defense" }
  | {
      readonly is: "attack";
      /** The lead when it hits for nothing, and when it defeats. */
      readonly missed: string;
      readonly defeats: string;
      /** The enemy's ATK and each modifier. */
      readonly atk: readonly LogTerm[];
      readonly boost: number;
      readonly defense: LogTerm | null;
      /** The damage it set out to deal, and what came of it, once known. */
      readonly damage: number;
      readonly came?: ActivationOutcome;
      readonly total: string;
    }
  | {
      readonly is: "scheme";
      readonly sch: LogTerm;
      readonly boost: number;
      /** The threat it set out to place, and what came of it, once known. */
      readonly placed: number;
      readonly came?: ActivationOutcome;
      readonly total: string;
    }
  | { readonly is: "hurt"; readonly n: number }
  | { readonly is: "prevented"; readonly term: LogTerm }
  | { readonly is: "defeated" }
  | { readonly is: "threat" }
  /** Only a heading says it ("Round 3 begins", "You take a turn"). */
  | { readonly is: "heading" };

export interface LogFacts {
  /** "Round 3: your turn": the heading the line goes under. */
  readonly heading: string;
  readonly kinds: readonly LogKind[];
  /** The attack or scheme the line is part of (`log-activations.ts`). */
  readonly of?: string;
  /** The bold start of the row, and the words after it; the line's own words when absent. */
  readonly lead?: string;
  readonly rest?: string;
  readonly picture?: LogPicture;
  /** The card the event is about, pictured when the line names it. */
  readonly subject?: string;
  /** The back of a card that came facedown, for a line that names no card. */
  readonly back?: CardBack;
  /** The hero of the player it happened to, pictured when the line names no card ("You draw 5 cards"). */
  readonly seat?: LogPicture;
  readonly amount?: { readonly kind: LogAmountKind; readonly n: number };
  readonly role?: LogRole;
}

type RowKey = Extract<keyof typeof LOG_LINES_EN, `logLine.row.${string}`>;
const row = (key: RowKey, params?: Parameters<typeof msg>[1]): string => msg(key, params);

type EventType = GameEvent["type"];
/** The lines each filter keeps besides those with an amount of its kind. */
const DAMAGE_EVENTS: ReadonlySet<EventType> = new Set<EventType>([
  "attackResolved",
  "damageDealt",
  "damageHealed",
  "damagePrevented",
  "damagePlaced",
  "damageReduced",
  "damageCapped",
  "damageNotDealt",
  "damageAboveCapRemoved",
  "damageDoubled",
  "healBlocked",
  "consequentialDamageModified",
  "enemyAttackedEnemy",
  "playerAttackEnded",
  "attackRetargeted",
  "attackTargetSkipped",
  "defenderDeclared",
  "defenseDeclined",
  "characterDefeated",
  "playerEliminated",
  "overkillSpilled",
  "retaliateIgnoredByRanged",
  "hitPointsSet",
  "hitPointsFell",
  "damagePoolResolved",
]);
const THREAT_EVENTS: ReadonlySet<EventType> = new Set<EventType>([
  "schemeResolved",
  "threatPlaced",
  "threatRemoved",
  "threatRemovalBlocked",
  "playerThwartEnded",
  "schemeDefeated",
  "mainSchemeAdvanced",
  "mainSchemeCompleted",
  "accelerationTokenAdded",
  "accelerationTokenRedirected",
]);
const CARD_EVENTS: ReadonlySet<EventType> = new Set<EventType>([
  "cardPlayed",
  "cardMoved",
  "cardDrawn",
  "cardDiscardedFromPlay",
  "cardPutIntoPlayFacedown",
  "cardAddedFromCollection",
  "cardNotTucked",
  "cardsSwapped",
  "boostCardDealt",
  "boostCardFlipped",
  "characterBoostCardFlipped",
  "boostCancelled",
  "boostIgnored",
  "encounterCardRevealed",
  "surgeTriggered",
  "revealedCardDiscarded",
  "playCostReduced",
  "playerDeckReset",
  "scenarioDeckReset",
  "separateDeckReset",
  "searchFoundNothing",
  "deckTopShown",
  "deckDiscardCostSettled",
  "handRefilled",
  "putIntoPlayRefused",
  "uniqueEntryBlocked",
]);

const kindsOf = (type: EventType): readonly LogKind[] => [
  ...(DAMAGE_EVENTS.has(type) ? (["damage"] as const) : []),
  ...(THREAT_EVENTS.has(type) ? (["threat"] as const) : []),
  ...(CARD_EVENTS.has(type) ? (["cards"] as const) : []),
];

/** What part of the game a line belongs to, as `appendEvents` folds the events (`LogState.heading`). */
export function headingAfter(
  event: GameEvent,
  heading: string,
  round: number,
  state: GameState,
  viewer: PlayerId | null,
): string {
  if (event.type === "roundStarted") return row("logLine.row.round", { round: event.round });
  if (event.type === "turnStarted") {
    return event.playerId === viewer
      ? row("logLine.row.turn.you", { round })
      : row("logLine.row.turn", { round, who: playerName(state, event.playerId) });
  }
  if (event.type === "stepChanged" && event.to.phase !== event.from.phase) {
    if (event.to.phase === "villain") return row("logLine.row.villainPhase", { round });
    if (event.to.phase === "setup") return row("logLine.row.setup");
  }
  return heading;
}

/** What `factsOf` reads: the event's place in its command, and the log's own way of naming a card there. */
export interface FactsContext {
  readonly state: GameState;
  readonly viewer: PlayerId | null;
  readonly deps: EngineDeps;
  readonly events: readonly GameEvent[];
  readonly at: number;
  readonly heading: string;
  readonly of?: string;
  readonly card: (id: InstanceId) => string;
}

/** The card an instance showed when the line happened; none while its face is hidden. */
function pictureOf(id: InstanceId | null | undefined, ctx: FactsContext): LogPicture | undefined {
  if (!id) return undefined;
  const card = cardOf(ctx.state, id);
  const now = faceOf(ctx.state, id);
  if (!card || now.kind === "back") return undefined;
  const then = faceAtLine(ctx.state, id, card, now, faceChangesAfter(ctx.events, ctx.at));
  return then ? { cardId: then.card.id, face: then.face } : { cardId: card.id, face: now };
}

/** Events after which a scheme's threat now says nothing about its threat at the line. */
const RESETS_THREAT: ReadonlySet<EventType> = new Set<EventType>([
  "mainSchemeAdvanced",
  "mainSchemeCompleted",
  "mainSchemeSwapped",
  "mainSchemeFlippedToOtherFace",
  "mainSchemeStageRevealed",
  "schemeDefeated",
  "manualAdjustment",
  "tokensDiscarded",
]);

/**
 * A scheme's threat just after the line, and its target: its threat now, less what later events of the command did. Null
 * when a later event changed the scheme itself, so the row leaves the total out rather than guess.
 */
function threatThen(id: InstanceId, ctx: FactsContext): { readonly now: number; readonly of: number | null } | null {
  const instance = getInstance(ctx.state, id);
  if (!instance) return null;
  let now = instance.threat;
  for (let i = ctx.at + 1; i < ctx.events.length; i++) {
    const later = ctx.events[i]!;
    if (RESETS_THREAT.has(later.type)) return null;
    if (later.type === "threatPlaced" && later.schemeInstanceId === id) now -= later.amount;
    if (later.type === "threatRemoved" && later.schemeInstanceId === id) now += later.amount;
  }
  if (now < 0) return null;
  const target = ctx.state.mainScheme.instanceId === id ? mainSchemeValue(ctx.state, "targetThreat", ctx.deps) : 0;
  return { now, of: target > 0 ? target : null };
}

/** Whether a threat removal is part of a thwart by `thwarter` (its trigger is open around it). */
function thwartedBy(thwarter: InstanceId, scheme: InstanceId, ctx: FactsContext): boolean {
  for (let i = ctx.at - 1; i >= 0; i--) {
    const earlier = ctx.events[i]!;
    if (earlier.type !== "triggerEvent" || earlier.event.kind !== "thwart") continue;
    if (earlier.event.schemeInstanceId !== scheme) continue;
    return earlier.phase === "initiated" && earlier.event.thwarterInstanceId === thwarter;
  }
  return false;
}

/** What the new tables' log needs of `event` besides its line. */
export function factsOf(event: GameEvent, ctx: FactsContext): LogFacts {
  const { state, viewer, card } = ctx;
  const mine = (id: InstanceId | null | undefined): boolean =>
    !!id && viewer !== null && state.players.some((p) => p.playerId === viewer && p.identity.instanceId === id);
  const pic = (id: InstanceId | null | undefined): { readonly picture?: LogPicture } => {
    const picture = pictureOf(id, ctx);
    return picture ? { picture } : {};
  };
  const term = (words: string, n: number, id?: InstanceId | null): LogTerm => {
    const picture = pictureOf(id, ctx);
    return { words, n, ...(picture ? { card: picture } : {}) };
  };
  const subject = "instanceId" in event && event.instanceId ? cardOf(state, event.instanceId)?.id : undefined;
  const player = "playerId" in event ? state.players.find((p) => p.playerId === event.playerId) : undefined;
  const seat = pictureOf(player?.identity.instanceId, ctx);
  const base = {
    heading: ctx.heading,
    kinds: kindsOf(event.type),
    ...(ctx.of !== undefined ? { of: ctx.of } : {}),
    ...(subject ? { subject } : {}),
    ...(seat ? { seat } : {}),
  };

  switch (event.type) {
    case "roundStarted":
    case "turnStarted":
      return { ...base, role: { is: "heading" } };
    case "enemyActivated":
      return { ...base, ...pic(event.enemyInstanceId), role: { is: "activation" } };
    case "triggerEvent":
      return event.event.kind === "enemyAttack"
        ? {
            ...base,
            ...pic(event.event.enemyInstanceId),
            role: { is: "activation" },
          }
        : base;
    case "boostCardFlipped":
      return {
        ...base,
        ...pic(event.instanceId),
        role: {
          is: "boost",
          term: term(
            row("logLine.row.sum.boost", { card: card(event.instanceId) }),
            event.boostIcons,
            event.instanceId,
          ),
        },
      };
    case "defenderDeclared":
      return {
        ...base,
        ...pic(event.defenderInstanceId),
        ...(event.byEffect
          ? {}
          : {
              rest: mine(event.defenderInstanceId)
                ? row("logLine.row.defended.you")
                : row("logLine.row.defended", { who: card(event.defenderInstanceId) }),
              role: { is: "defense" } as const,
            }),
      };
    case "defenseDeclined":
      return {
        ...base,
        rest:
          event.playerId === viewer
            ? row("logLine.row.undefended.you")
            : row("logLine.row.undefended", { who: playerName(state, event.playerId) }),
        role: { is: "defense" },
      };
    case "attackResolved": {
      if (event.removesThreatFrom !== undefined) return { ...base, ...pic(event.enemyInstanceId) };
      const hurt = event.damageTo ?? event.targetInstanceId;
      const enemy = card(event.enemyInstanceId);
      const you = mine(hurt);
      const target = card(hurt);
      const parts = event.atkParts;
      const atk = [
        term(row("logLine.row.sum.attack", { enemy }), parts?.base ?? event.baseAtk, event.enemyInstanceId),
        ...(parts?.modifiers ?? []).map((part) =>
          part.sourceInstanceId === null
            ? term(row("logLine.row.sum.thisAttack"), part.amount)
            : term(card(part.sourceInstanceId), part.amount, part.sourceInstanceId),
        ),
      ];
      return {
        ...base,
        ...pic(event.enemyInstanceId),
        lead: you ? row("logLine.row.hit.you", { enemy }) : row("logLine.row.hit", { enemy, target }),
        amount: { kind: "damage", n: event.damageDealt },
        role: {
          is: "attack",
          missed: you ? row("logLine.row.attacked.you", { enemy }) : row("logLine.row.attacked", { enemy, target }),
          defeats: you ? row("logLine.row.defeats.you", { enemy }) : row("logLine.row.defeats", { enemy, target }),
          atk,
          boost: event.boostIcons,
          // The hero who defended, whoever takes the damage.
          defense:
            event.defenseReduction > 0
              ? term(
                  mine(event.targetInstanceId)
                    ? row("logLine.row.sum.defense.you")
                    : row("logLine.row.sum.defense", { who: card(event.targetInstanceId) }),
                  -event.defenseReduction,
                )
              : null,
          damage: event.damageDealt,
          total: you ? row("logLine.row.sum.damage.you") : row("logLine.row.sum.damage", { target }),
        },
      };
    }
    case "schemeResolved": {
      const enemy = card(event.enemyInstanceId);
      if (event.removesThreat || event.diverted) return { ...base, ...pic(event.enemyInstanceId) };
      return {
        ...base,
        ...pic(event.enemyInstanceId),
        lead: row("logLine.row.schemed", { enemy }),
        amount: { kind: "threatUp", n: event.threatPlaced },
        role: {
          is: "scheme",
          sch: term(row("logLine.row.sum.scheme", { enemy }), event.baseSch, event.enemyInstanceId),
          boost: event.boostIcons,
          placed: event.threatPlaced,
          total: row("logLine.row.sum.threat", { scheme: card(event.schemeInstanceId) }),
        },
      };
    }
    case "damageDealt": {
      const target = card(event.targetInstanceId);
      const you = mine(event.targetInstanceId);
      const by = event.viaInstanceId ?? event.sourceInstanceId;
      const own = event.sourceInstanceId === event.targetInstanceId;
      const self = by === null || (own && event.viaInstanceId === undefined);
      const byYou = event.viaInstanceId === undefined && mine(event.sourceInstanceId);
      const source = by === null ? "" : card(by);
      const lead = event.consequentialFrom
        ? row("logLine.row.consequential", { card: target })
        : self
          ? you
            ? row("logLine.row.hurt.you")
            : row("logLine.row.hurt", { card: target })
          : event.retaliate
            ? row(you ? "logLine.row.retaliate.you" : "logLine.row.retaliate", { source, target })
            : you
              ? row("logLine.row.hit.you", { enemy: source })
              : byYou
                ? row("logLine.row.youHit", { target })
                : row("logLine.row.hit", { enemy: source, target });
      return {
        ...base,
        ...pic(self ? event.targetInstanceId : by),
        lead,
        amount: { kind: "damage", n: event.amount },
        role: { is: "hurt", n: event.amount },
      };
    }
    case "damagePrevented":
      return {
        ...base,
        ...pic(event.preventerInstanceId ?? event.targetInstanceId),
        role: {
          is: "prevented",
          term:
            event.reason === "tough"
              ? term(row("logLine.row.sum.tough"), -event.amount)
              : event.preventerInstanceId
                ? term(card(event.preventerInstanceId), -event.amount, event.preventerInstanceId)
                : term(row("logLine.row.sum.prevented"), -event.amount),
        },
      };
    case "damageReduced":
      return {
        ...base,
        ...pic(event.targetInstanceId),
        role: {
          is: "prevented",
          term: term(row("logLine.row.sum.prevented"), -event.amount),
        },
      };
    case "damageHealed": {
      const target = card(event.targetInstanceId);
      const you = mine(event.targetInstanceId);
      const by = event.sourceInstanceId;
      const lead =
        by === undefined || by === event.targetInstanceId
          ? you
            ? row("logLine.row.healed.you")
            : row("logLine.row.healed", { card: target })
          : row(you ? "logLine.row.healedBy.you" : "logLine.row.healedBy", { source: card(by), card: target });
      return { ...base, ...pic(by ?? event.targetInstanceId), lead, amount: { kind: "heal", n: event.amount } };
    }
    case "threatPlaced": {
      const scheme = card(event.schemeInstanceId);
      const then = threatThen(event.schemeInstanceId, ctx);
      const lead = event.entering
        ? row("logLine.row.entered", { scheme })
        : !then
          ? row("logLine.row.grew", { scheme })
          : then.of === null
            ? row("logLine.row.grewTo", { scheme, now: then.now })
            : row("logLine.row.grewToOf", { scheme, now: then.now, of: then.of });
      return {
        ...base,
        ...pic(event.schemeInstanceId),
        lead,
        amount: { kind: "threatUp", n: event.amount },
        role: { is: "threat" },
      };
    }
    case "threatRemoved": {
      const scheme = card(event.schemeInstanceId);
      const by = event.viaInstanceId ?? event.sourceInstanceId;
      const thwarter = event.viaInstanceId === undefined ? event.sourceInstanceId : null;
      const thwarts = thwarter !== null && thwartedBy(thwarter, event.schemeInstanceId, ctx);
      const lead =
        by === null
          ? row("logLine.row.fell", { scheme })
          : thwarts
            ? mine(thwarter)
              ? row("logLine.row.thwarted.you", { scheme })
              : row("logLine.row.thwarted", { who: card(by), scheme })
            : thwarter !== null && mine(thwarter)
              ? row("logLine.row.fellBy.you", { scheme })
              : row("logLine.row.fellBy", { source: card(by), scheme });
      return {
        ...base,
        ...pic(by ?? event.schemeInstanceId),
        lead,
        amount: { kind: "threatDown", n: event.amount },
      };
    }
    case "cardMoved":
      return event.to.kind === "dealtEncounter" ? { ...base, back: "encounter" } : base;
    case "characterDefeated":
      return { ...base, role: { is: "defeated" } };
    default:
      return base;
  }
}
