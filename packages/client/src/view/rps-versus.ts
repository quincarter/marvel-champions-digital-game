/**
 * Rock, Paper, Scissors (44056) as a "versus" scene (issue #1655): the card chosen from hand against the card discarded
 * from the deck, and which one wins. Plain data; `ui/rps-versus.ts` draws it, over the table, in the overlay of the
 * boost and encounter spotlights (`scenes/turn-boost-spotlight.ts`).
 *
 * Which resource beat which is read back off the two cards, as the card's script does it. Where the discarded card went
 * is read off the events and the game: a response may have taken it before the win could (White Fox, 40057).
 */
import {
  cardOf,
  printedResources,
  printedResourcesOf,
  type EngineDeps,
  type GameState,
  type InstanceId,
  type PlayerId,
  type ResourcePool,
} from "@mc/engine";
import type { ResourceIconType } from "@mc/content";
import { t } from "../i18n/translate.js";
import type { BackOutTrailEntry } from "./back-out.js";
import type { Rect } from "./layout.js";
import { resourceName } from "./resource-glyphs.js";
import { sceneCardName } from "./table-scene.js";

export const ROCK_PAPER_SCISSORS = "44056";

export interface VersusSpotlight {
  readonly kind: "versus";
  readonly key: string;
  /** Rock, Paper, Scissors itself. */
  readonly source: InstanceId;
  /** The player who used the card. */
  readonly playerId: PlayerId;
  /** The card picked from hand, or null when this device does not show that hand: then `why` is null too. */
  readonly chosen: InstanceId | null;
  /** The card discarded from the top of the deck. */
  readonly discarded: InstanceId;
  /** The resources each card counted as: a card in hand may not count as printed (Haywire). Null for a hidden card. */
  readonly pools: { readonly chosen: ResourcePool | null; readonly discarded: ResourcePool };
  /**
   * For the player who used the card. "noWin" is a hidden card that took nothing to hand: beside the open one, saying
   * more would name its resource.
   */
  readonly result: "win" | "lose" | "tie" | "noWin";
  /**
   * Where the discarded card went: the hand that won it, the discard pile, the new deck its discard emptied the old one
   * into, or somewhere another card's ability took it (Skrull Business, 56056, tucks it under itself).
   */
  readonly lies: "hand" | "discard" | "reshuffled" | "elsewhere";
  /** The winning resource and the one it beats; null for a tie, or when saying it would give the hidden card away. */
  readonly why: { readonly winner: ResourceIconType; readonly loser: ResourceIconType } | null;
}

/** The card's own diagram: each beats the next, a wild beats the three, and nothing beats a wild. */
const BEATS: readonly (readonly [ResourceIconType, ResourceIconType])[] = [
  ["energy", "mental"],
  ["mental", "physical"],
  ["physical", "energy"],
  ["wild", "energy"],
  ["wild", "mental"],
  ["wild", "physical"],
];

function beats(a: ResourcePool, b: ResourcePool): VersusSpotlight["why"] {
  const pair = BEATS.find(([winner, loser]) => a[winner] > 0 && b[loser] > 0);
  return pair ? { winner: pair[0], loser: pair[1] } : null;
}

/**
 * The scene for the last command of `trail` when it finished a use of Rock, Paper, Scissors, or null for any other. The
 * use may have begun some commands back: a response to the discard is answered before the card resolves.
 *
 * Choosing a hand card does not reveal it: "Players are not obligated to disclose the cards in their hand" (RRG 1.8
 * "Table Talk", p. 42), and the card says "choose". Only the discarded card is open (p. 16). `seesHand` is the device's
 * own rule (`view/hand-privacy.ts`).
 */
export function rpsVersusOf(
  trail: readonly BackOutTrailEntry[],
  game: GameState,
  { deps, seesHand }: { readonly deps: EngineDeps; readonly seesHand: (playerId: PlayerId) => boolean },
): VersusSpotlight | null {
  const isIt = (id: InstanceId): boolean => (game.instances[id]?.cardId as string | undefined) === ROCK_PAPER_SCISSORS;
  const finished = trail.at(-1)?.events.find((event) => event.type === "abilityResolved" && isIt(event.instanceId));
  if (finished?.type !== "abilityResolved") return null;
  const source = finished.instanceId;
  const uses = trail.map(({ command }) => command.type === "useAbility" && command.cardInstanceId === source);
  const began = uses.lastIndexOf(true);
  const command = trail[began]?.command;
  if (command?.type !== "useAbility") return null;
  const events = trail.slice(began).flatMap((entry) => entry.events);
  const chosen = command.costChoices?.pick?.[0];
  const milledAt = events.findIndex((event) => event.type === "cardDiscardedFromDeck" && event.by === source);
  const milled = events[milledAt];
  if (!chosen || milled?.type !== "cardDiscardedFromDeck") return null;
  const discarded = milled.instanceId;
  const theirs = cardOf(game, discarded);
  if (!theirs) return null;

  // From wherever it lies: a discard that empties the deck has already shuffled the card into the new one.
  const taken = events
    .slice(milledAt + 1)
    .some((event) => event.type === "cardMoved" && event.instanceId === discarded && event.to.kind === "hand");
  const [a, b] = [printedResourcesOf(game, chosen, deps), printedResources(theirs)];
  const won = beats(a, b);
  const lost = won ? null : beats(b, a);
  const wonIt = taken && won !== null;
  const shown = seesHand(command.playerId);
  return {
    kind: "versus",
    key: `versus:${trail.length}`,
    source,
    playerId: command.playerId,
    chosen: shown ? chosen : null,
    discarded,
    pools: { chosen: shown ? a : null, discarded: b },
    result: shown ? (won ? "win" : lost ? "lose" : "tie") : wonIt ? "win" : "noWin",
    lies: wonIt
      ? "hand"
      : game.players.some((player) => player.discard.includes(discarded))
        ? "discard"
        : game.players.some((player) => player.deck.includes(discarded))
          ? "reshuffled"
          : "elsewhere",
    why: shown ? (won ?? lost) : null,
  };
}

/** The scene's words: the verdict, and what became of the discarded card. */
export function versusWords(
  spot: VersusSpotlight,
  game: GameState,
  viewer: PlayerId | null,
): { readonly verdict: string; readonly outcome: string } {
  const card = sceneCardName(game, spot.discarded);
  const mine = spot.playerId === viewer;
  return {
    verdict: spot.why
      ? t("rps.beats", { winner: resourceName(spot.why.winner), loser: resourceName(spot.why.loser) })
      : t(spot.result === "win" ? "rps.win" : spot.result === "noWin" ? "rps.noWin" : "rps.tie"),
    outcome: t(
      {
        hand: mine ? ("rps.toYourHand" as const) : ("rps.toHand" as const),
        discard: "rps.stays" as const,
        reshuffled: "rps.reshuffled" as const,
        elsewhere: "rps.moved" as const,
      }[spot.lies],
      { card },
    ),
  };
}

export interface VersusLayout {
  readonly title: { readonly x: number; readonly y: number };
  readonly chosen: Rect;
  readonly discarded: Rect;
  readonly vs: { readonly x: number; readonly y: number; readonly size: number };
  /** The top of the words under the cards, and how wide they may run. */
  readonly words: { readonly x: number; readonly y: number; readonly width: number };
}

const TITLE = 44;
/** The caption over each card ("From hand"), clear of the winner's ring, and the resource pips under it. */
const CAPTION = 30;
export const VERSUS_PIPS = 34;
const WORDS = 92;
const CARD_ASPECT = 63 / 88;

/** The two cards side by side about "VS", as large as the screen allows, between the title and the words. */
export function versusLayout(view: Rect): VersusLayout {
  const gap = Math.min(130, Math.max(52, view.width * 0.12));
  const room = view.height - TITLE - CAPTION - VERSUS_PIPS - WORDS - 16;
  const width = Math.min((view.width - 24 - gap) / 2, Math.max(60, room) * CARD_ASPECT, 300);
  const height = width / CARD_ASPECT;
  const block = TITLE + CAPTION + height + VERSUS_PIPS + WORDS;
  const top = view.y + Math.max(4, (view.height - block) / 2);
  const cx = view.x + view.width / 2;
  const y = top + TITLE + CAPTION;
  return {
    title: { x: cx, y: top + TITLE / 2 },
    chosen: { x: cx - gap / 2 - width, y, width, height },
    discarded: { x: cx + gap / 2, y, width, height },
    vs: { x: cx, y: y + height / 2, size: Math.round(gap * 0.62) },
    words: { x: cx, y: y + height + VERSUS_PIPS + 4, width: Math.min(view.width - 24, 560) },
  };
}
