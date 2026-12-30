/**
 * The marks a loose-cards table puts on cards already placed: a story character to protect, a campaign card, a card
 * that counts down or fills up, which side of the table a position card stands for, the place or show in play, and the
 * main scheme that is the active one. Every answer is the engine's or card data (`loose-kind-table.ts` for the rest).
 */

import { isCampaignCard } from "./campaign-cards.js";
import { shownName } from "./shown-name.js";
import {
  abilityRefsOf,
  cardOf,
  cardsInPlay,
  currentName,
  faceVisible,
  focusedMainSchemeId,
  getInstance,
  leavingPlayLoses,
  lossCountdowns,
  traitsOf,
  type EngineDeps,
  type GameState,
  type InstanceId,
} from "@mc/engine";
import { t } from "../i18n/translate.js";
import { heldByOf } from "./board-model.js";
import { counterGoalsOf } from "./counter-goal.js";
import { evidenceInputOf } from "./evidence-model.js";
import { COUNTDOWN_COUNTERS, REPLACING_PLACES, type CounterRule } from "./loose-kind-table.js";

export type MarkKind = "protect" | "campaign" | "countdown" | "villainSpot" | "yourSpot" | "current" | "active";

export interface CardMark {
  readonly kind: MarkKind;
  readonly words: string;
  /** The attached card it speaks for, on that card's host. */
  readonly of?: InstanceId;
  /** What a small tile says where `words` do not fit. */
  readonly short?: string;
  /** What a campaign card has left to use, 0 included; absent for one that counts nothing. */
  readonly left?: number;
  /** `danger` is a count close to what it sets off; said in the words too, never by color alone. */
  readonly tone: "info" | "good" | "danger";
}

export interface LooseMarks {
  readonly byCard: ReadonlyMap<InstanceId, readonly CardMark[]>;
  /** Captive allies by the scheme that holds them, for the large view of everyone the same card holds. */
  readonly captives: ReadonlyMap<InstanceId, readonly InstanceId[]>;
  /** Baron Zemo's evidence still in the envelope; null in a game without evidence. */
  readonly evidence: number | null;
}

export const campaignCardsOf = (state: GameState, ids: readonly InstanceId[]): readonly InstanceId[] =>
  ids.filter((id) => isCampaignCard(state, id));

/** The counters `card`'s own abilities spend: what a campaign card with a plain counter has left to use. */
function spentCounters(state: GameState, deps: EngineDeps, id: InstanceId): readonly string[] {
  const card = cardOf(state, id);
  if (!card) return [];
  return abilityRefsOf(card).flatMap((ref) => {
    const spent = deps.abilities[ref.id]?.cost?.spendCounters;
    return spent && spent.target !== "identity" ? [spent.counterType] : [];
  });
}

/** Cards of the encounter side that wait on a count; a player's own Uses cards say theirs as their counters. */
const ENCOUNTER_HELD: ReadonlySet<string> = new Set(["attachment", "environment", "obligation", "minion"]);

/**
 * The countdown kind `id` counts by: one it fills up with is read from its text, as a new game's holds none of them and
 * its other face waits for none.
 */
const countdownCounter = (state: GameState, deps: EngineDeps, id: InstanceId): string | undefined =>
  Object.keys(counterGoalsOf(state, id, deps)).find((name) => COUNTDOWN_COUNTERS[name]?.fillsAt !== undefined) ??
  Object.keys(getInstance(state, id)?.counters ?? {}).find(
    (name) => name in COUNTDOWN_COUNTERS && COUNTDOWN_COUNTERS[name]!.fillsAt === undefined,
  );

/** `n` counters of a countdown kind: the words, and whether it is one step from going off. */
function countdownOf(rule: CounterRule, count: number): { readonly words: string; readonly near: boolean } {
  return rule.fillsAt === undefined
    ? { words: t("board.mark.left", { count }), near: count <= 1 }
    : { words: t("board.mark.filled", { count, goal: rule.fillsAt }), near: count >= rule.fillsAt - 1 };
}

export function looseMarks(state: GameState, deps: EngineDeps): LooseMarks {
  const byCard = new Map<InstanceId, CardMark[]>();
  const captives = new Map<InstanceId, InstanceId[]>();
  const add = (id: InstanceId, mark: CardMark): void => {
    const marks = byCard.get(id);
    if (marks) marks.push(mark);
    else byCard.set(id, [mark]);
  };
  // "If there are no Morlock allies in play, the players lose": each card counted is one to protect.
  const counted = new Set(
    lossCountdowns(state, deps)
      .filter((countdown) => countdown.pile.kind === "inPlay" && countdown.direction === "down")
      .flatMap((countdown) => countdown.members),
  );
  for (const id of cardsInPlay(state)) {
    const instance = getInstance(state, id);
    const card = cardOf(state, id);
    // A facedown card says nothing about what it is: a Drone made of a campaign card is a Drone.
    if (!instance || !card || !faceVisible(state, id)) continue;
    // An ally, or a support such as the Daily Bugle's, whose leaving loses the game or is counted toward losing it.
    const guarded = card.type === "ally" || card.type === "support";
    const losesIfGone = guarded && (counted.has(id) || leavingPlayLoses(state, deps, id) !== null);
    if (losesIfGone) add(id, { kind: "protect", words: t("board.mark.protect"), tone: "good" });
    const held = card.type === "ally" ? heldByOf(state, id) : null;
    if (held?.kind === "captive") captives.set(held.hostId, [...(captives.get(held.hostId) ?? []), id]);

    const campaign = isCampaignCard(state, id);
    const uses = "keywords" in card && card.keywords.some((keyword) => keyword.name === "uses");
    const spent = campaign ? spentCounters(state, deps, id) : [];
    // A counter is what there is to spend where the card says Uses, or where its own ability pays with it.
    const counts = uses || spent.length > 0;
    const left = Object.entries(instance.counters).reduce(
      (total, [name, count]) => total + (uses || spent.includes(name) ? (count ?? 0) : 0),
      0,
    );
    if (campaign) {
      const words = counts ? t("board.mark.campaignLeft", { count: left }) : t("board.mark.campaign");
      const short = counts ? { short: t("board.mark.left", { count: left }), left } : {};
      add(id, { kind: "campaign", words, ...short, tone: "info" });
    }
    const counter = countdownCounter(state, deps, id);
    const countdown = counter
      ? countdownOf(COUNTDOWN_COUNTERS[counter]!, instance.counters[counter] ?? 0)
      : // Uses on a card of the encounter's: it leaves when they run out, in red only where that loses the game.
        !campaign && uses && left > 0 && (ENCOUNTER_HELD.has(card.type) || "specificTo" in card)
        ? { words: t("board.mark.left", { count: left }), near: losesIfGone && left <= 1 }
        : null;
    if (countdown) {
      const tone = countdown.near ? "danger" : "info";
      add(id, { kind: "countdown", words: countdown.words, tone });
      // A card on an identity or on another card is a chip or an edge there: the host says it, by name.
      const host = instance.attachedTo;
      if (host) {
        const name = shownName(state, id, currentName(state, id) ?? card.name);
        add(host, { kind: "countdown", words: `${name} · ${countdown.words}`, tone, of: id });
      }
    }

    if (card.type !== "environment") continue;
    const traits = traitsOf(state, id, deps).map((trait) => trait.toUpperCase() as string);
    if (traits.includes("VILLAIN POSITION"))
      add(id, { kind: "villainSpot", words: t("board.mark.villainHere"), tone: "danger" });
    if (traits.includes("HERO POSITION")) add(id, { kind: "yourSpot", words: t("board.mark.youHere"), tone: "good" });
    if (traits.includes("SETTING") || REPLACING_PLACES.has(card.id))
      add(id, { kind: "current", words: t("board.mark.inPlay"), tone: "info" });
  }
  if ((state.extraMainSchemes?.length ?? 0) > 0) {
    const active = focusedMainSchemeId(state, deps);
    if (active) add(active, { kind: "active", words: t("board.mark.activeScheme"), tone: "good" });
  }
  const sealed = evidenceInputOf(state);
  const evidence = sealed ? Object.values(sealed.hiddenPileSizes ?? {}).reduce((total, size) => total + size, 0) : null;
  return { byCard, captives, evidence };
}
