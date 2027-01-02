/**
 * What a campaign box's cards just did on a table of loose cards (#659), read off the table before and the table after:
 * a place replaced, a counter running down or out, a captive freed, a marker moving on, a card turning over. Decided by
 * kind from card data, never by one card; it moves and decides nothing itself.
 */
import {
  cardOf,
  cardsInPlay,
  getInstance,
  isCaptiveAlly,
  locateCard,
  traitsOf,
  type EngineDeps,
  type GameState,
  type InstanceId,
  type PlayerId,
  statusesHeld,
} from "@mc/engine";
import {
  FACE_WORDS,
  FILLED_COUNTERS,
  LOCK_COUNTERS,
  MARKER_COUNTERS,
  POSITION_TRAITS,
  WHEEL_CARD_TRAITS,
  WHEEL_TRAIT,
  type CampaignWord,
} from "./loose-campaign-table.js";
import { isDrawnStatus } from "./log-lines.js";
import { COUNTDOWN_COUNTERS, REPLACING_PLACES } from "./loose-kind-table.js";
import { campaignCardsOf } from "./loose-marks.js";

export type CampaignChange =
  | {
      readonly kind: "place";
      readonly card: InstanceId;
      readonly gone: readonly InstanceId[];
      /** The card that spins to pick it; null when nothing was spun. */
      readonly wheel: InstanceId | null;
      /** The player it was dealt to facedown, where it waited to be revealed. */
      readonly dealtTo?: PlayerId;
    }
  | {
      readonly kind: "countdown";
      readonly ticked: readonly InstanceId[];
      readonly off: readonly InstanceId[];
      /** The statuses the cards that went off put on the heroes. */
      readonly stamps: readonly { readonly on: InstanceId; readonly word: CampaignWord }[];
    }
  | { readonly kind: "freed"; readonly card: InstanceId; readonly from: InstanceId }
  /** An ally was taken from its player and is held on or under `on`, `facedown` or not. */
  | { readonly kind: "captured"; readonly card: InstanceId; readonly on: InstanceId; readonly facedown: boolean }
  /** A ship was exhausted to shoot counters off `target`. */
  | { readonly kind: "shot"; readonly card: InstanceId; readonly target: InstanceId; readonly amount: number }
  /** An Infinity Stone came out of its deck into play; `gauntlet` is what takes it, where it is on the table. */
  | { readonly kind: "stone"; readonly card: InstanceId; readonly gauntlet: InstanceId | null }
  /** Another villain took the active counter; `old` had it. */
  | { readonly kind: "activated"; readonly card: InstanceId; readonly old: InstanceId }
  | { readonly kind: "lock"; readonly card: InstanceId }
  | { readonly kind: "cell"; readonly cell: InstanceId; readonly card: InstanceId }
  | {
      readonly kind: "flip";
      readonly card: InstanceId;
      readonly word: CampaignWord | null;
      readonly wash: number | null;
    }
  | { readonly kind: "fills"; readonly card: InstanceId; readonly amount: number }
  | {
      readonly kind: "marker";
      readonly from: InstanceId;
      readonly to: InstanceId;
      readonly threat: number;
      /** Whose marker it is: the villain, whose picture the token wears. */
      readonly bearer: InstanceId;
    }
  /** A campaign card's use called this ally out of a deck. */
  | { readonly kind: "called"; readonly card: InstanceId; readonly playerId: PlayerId; readonly hero: InstanceId }
  | { readonly kind: "mission"; readonly card: InstanceId; readonly area: string };

/** Who shoots what off whom: the Milano at Nebula's Ship's evasion (16093, "Shoot the Thrusters!"). */
const SHOTS = [["16142", "16093", "evasion"]] as const;

/** The Infinity Gauntlet's own deck of Stones, and the Gauntlet (MC21 p. 16). */
export const STONE_DECK = "Infinity Stone";
const GAUNTLET = "21129";

export interface CampaignRead {
  readonly changes: readonly CampaignChange[];
  /** A campaign card's use was paid and what it brings has not arrived: pass it back in with the next read. */
  readonly calling: boolean;
}

const total = (counters: Readonly<Record<string, number>>, keep: (name: string) => boolean): number =>
  Object.entries(counters).reduce((sum, [name, count]) => sum + (keep(name) ? count : 0), 0);

export function campaignChanges(
  before: GameState,
  after: GameState,
  deps: EngineDeps,
  calling = false,
  began = before,
): CampaignRead {
  // The same table has nothing to show.
  if (before === after) return { changes: [], calling };
  const was = new Set(cardsInPlay(before));
  const now = new Set(cardsInPlay(after));
  const changes: CampaignChange[] = [];
  // A card facedown as something else is that, whatever card lies under it.
  const typeOf = (state: GameState, id: InstanceId): string | undefined =>
    getInstance(state, id)?.facedownAs?.kind ?? cardOf(state, id)?.type;
  const traits = (state: GameState, id: InstanceId): readonly string[] =>
    traitsOf(state, id, deps).map((trait) => (trait as string).toUpperCase());
  const isPlace = (state: GameState, id: InstanceId): boolean =>
    typeOf(state, id) === "environment" &&
    (traits(state, id).includes("SETTING") || REPLACING_PLACES.has(cardOf(state, id)!.id));

  const gonePlaces = [...was].filter((id) => !now.has(id) && isPlace(before, id));
  for (const id of now) {
    if (was.has(id) || !isPlace(after, id)) continue;
    // A replayed phase can take the old place away at one step and only show the new one at a later one.
    const replaced = gonePlaces.length > 0 || cardsInPlay(began).some((each) => !now.has(each) && isPlace(began, each));
    if (!replaced) continue;
    const from = locateCard(before, id);
    // Only a show picked from the set-aside ones is spun for: one drawn from the encounter deck just arrives.
    // `began` is the table before the whole of what is being told, which a replayed phase tells a step at a time.
    const spun = traits(after, id).includes(WHEEL_TRAIT) && began.encounterSetAside.includes(id);
    const wheel = spun
      ? [...now].find((each) => traits(after, each).some((trait) => WHEEL_CARD_TRAITS.has(trait)))
      : null;
    changes.push({
      kind: "place",
      card: id,
      gone: gonePlaces,
      wheel: wheel ?? null,
      ...(from?.kind === "dealtEncounter" ? { dealtTo: from.playerId } : {}),
    });
  }

  // Held faceup on a card under nobody's control, or put under a scheme that keeps it (32104, 56064b, 50081).
  for (const id of was) {
    if (typeOf(before, id) !== "ally") continue;
    const next = getInstance(after, id);
    let on: InstanceId | null = null;
    if (now.has(id)) on = isCaptiveAlly(after, id) && !isCaptiveAlly(before, id) ? (next?.attachedTo ?? null) : null;
    else {
      const host = Object.values(after.instances).find((each) => each.tucked.includes(id))?.instanceId;
      if (host !== undefined && typeOf(after, host)?.endsWith("scheme")) on = host;
    }
    if (on !== null) changes.push({ kind: "captured", card: id, on, facedown: next?.faceup === false });
  }

  for (const [ship, target, counter] of SHOTS) {
    const card = [...now].find((id) => cardOf(after, id)?.id === ship);
    const at = [...now].find((id) => cardOf(after, id)?.id === target);
    if (card === undefined || at === undefined) continue;
    if (getInstance(before, card)?.exhausted !== false || getInstance(after, card)?.exhausted !== true) continue;
    const amount = (getInstance(before, at)?.counters[counter] ?? 0) - (getInstance(after, at)?.counters[counter] ?? 0);
    if (amount > 0) changes.push({ kind: "shot", card, target: at, amount });
  }

  for (const id of now) {
    const from = was.has(id) ? null : locateCard(before, id);
    if (from?.kind !== "scenarioDeck" || from.name !== STONE_DECK) continue;
    const gauntlet = [...now].find((each) => cardOf(after, each)?.id === GAUNTLET) ?? null;
    changes.push({ kind: "stone", card: id, gauntlet });
  }

  // A villain that was not on the table (a new one coming in) is not one taking over from another.
  if (before.activeVillainId !== after.activeVillainId && was.has(after.activeVillainId))
    changes.push({ kind: "activated", card: after.activeVillainId, old: before.activeVillainId });

  const ticked: InstanceId[] = [];
  const off: InstanceId[] = [];
  const markers = new Map<string, { from?: InstanceId; to?: InstanceId }>();
  const newAllies = [...now].filter((id) => !was.has(id) && typeOf(after, id) === "ally");
  const opened = new Set<InstanceId>();
  for (const id of was) {
    const old = getInstance(before, id);
    const next = getInstance(after, id);
    if (!old) continue;
    const stays = now.has(id) && next !== undefined;
    for (const [name, count] of Object.entries(old.counters)) {
      const left = stays ? (next.counters[name] ?? 0) : 0;
      const rule = COUNTDOWN_COUNTERS[name];
      if (rule && rule.fillsAt === undefined && count > 0 && left < count) {
        // Taken off the table with more than its last counter on it: something else discarded it.
        if (left === 0 && (stays || count === 1)) off.push(id);
        else if (stays) ticked.push(id);
      }
      if (LOCK_COUNTERS.has(name) && count > 0 && left < count) {
        const flippedNow = next !== undefined && (next.flipped !== old.flipped || next.cardId !== old.cardId);
        if (left > 0) changes.push({ kind: "lock", card: id });
        else if (flippedNow || !stays) {
          // The prisoner is the cell's own other face, or a card of its own.
          const ally = stays && typeOf(after, id) === "ally" ? id : newAllies.find((each) => !opened.has(each));
          if (ally) {
            opened.add(ally);
            changes.push({ kind: "cell", cell: id, card: ally });
          }
        }
      }
      if (MARKER_COUNTERS.has(name) && count > 0 && left < count) {
        markers.set(name, { ...markers.get(name), from: id });
      }
    }
  }
  for (const id of now) {
    const next = getInstance(after, id);
    if (!next) continue;
    for (const [name, count] of Object.entries(next.counters)) {
      if (!MARKER_COUNTERS.has(name)) continue;
      if (count > (was.has(id) ? (getInstance(before, id)?.counters[name] ?? 0) : 0))
        markers.set(name, { ...markers.get(name), to: id });
    }
  }
  for (const { from, to } of markers.values()) {
    if (!from || !to || from === to) continue;
    const threat = (getInstance(after, to)?.threat ?? 0) - (getInstance(before, to)?.threat ?? 0);
    changes.push({ kind: "marker", from, to, threat: Math.max(0, threat), bearer: after.villains[0]!.instanceId });
  }

  if (ticked.length + off.length > 0) {
    const stamps = after.players.flatMap((player) => {
      const hero = player.identity.instanceId;
      const had = getInstance(before, hero)?.statuses;
      const has = getInstance(after, hero)?.statuses;
      if (off.length === 0 || !had || !has) return [];
      return Object.keys(has)
        .filter(isDrawnStatus)
        .filter((status) => statusesHeld(has, status) > statusesHeld(had, status))
        .map((word) => ({ on: hero, word }));
    });
    changes.push({ kind: "countdown", ticked, off, stamps });
  }

  for (const id of now) {
    const next = getInstance(after, id);
    const old = getInstance(before, id);
    if (!next || !old) continue;
    // Freed: it was held on or under a scheme (or as a captive), and now stands on its own.
    if (typeOf(after, id) === "ally" && next.attachedTo === null && !opened.has(id)) {
      const host =
        was.has(id) && old.attachedTo !== null
          ? old.attachedTo
          : Object.values(before.instances).find((each) => each.tucked.includes(id))?.instanceId;
      if (host && (typeOf(before, host)?.endsWith("scheme") || (was.has(id) && isCaptiveAlly(before, id)))) {
        changes.push({ kind: "freed", card: id, from: host });
        continue;
      }
    }
    if (!was.has(id) || !next.faceup || !old.faceup) continue;
    const turned = next.flipped !== old.flipped || next.cardId !== old.cardId;
    const type = typeOf(after, id);
    const counted = Object.keys(old.counters);
    const filled = counted.map((name) => FILLED_COUNTERS[name]).find((rule) => rule !== undefined);
    if (turned) {
      // A cell is told by the card that comes out of it.
      if (counted.some((name) => LOCK_COUNTERS.has(name))) {
        if (changes.some((change) => change.kind === "cell" && change.cell === id)) continue;
      }
      if (type !== "environment" && type !== "attachment" && !type?.endsWith("scheme")) continue;
      const faceWord = traits(after, id)
        .map((trait) => FACE_WORDS[trait])
        .find((word) => word !== undefined);
      const position = traits(after, id).some((trait) => POSITION_TRAITS.has(trait));
      const raised = next.flipped === true;
      const word =
        filled?.word ?? faceWord ?? (position && raised !== (old.flipped === true) ? (raised ? "up" : "down") : null);
      changes.push({ kind: "flip", card: id, word, wash: filled?.wash ?? null });
      continue;
    }
    // A card that fills up, shown on the schemes' side. Counters that count down, mark or lock are told above.
    if (type !== "environment" && type !== "side_scheme" && !(type === "attachment" && filled)) continue;
    const plain = (name: string): boolean => {
      if (MARKER_COUNTERS.has(name) || LOCK_COUNTERS.has(name)) return false;
      const rule = COUNTDOWN_COUNTERS[name];
      return rule === undefined || rule.fillsAt !== undefined;
    };
    const added = total(next.counters, plain) - total(old.counters, plain);
    if (added > 0) changes.push({ kind: "fills", card: id, amount: added });
  }

  const campaign = new Set(campaignCardsOf(before, [...was]));
  const spent = [...campaign].some(
    (id) =>
      total(getInstance(before, id)?.counters ?? {}, () => true) >
      total(getInstance(after, id)?.counters ?? {}, () => true),
  );
  let waiting = calling || spent;
  for (const player of after.players) {
    const old = before.players.find((each) => each.playerId === player.playerId);
    if (!old) continue;
    for (const id of newAllies) {
      if (waiting && old.deck.includes(id)) {
        changes.push({ kind: "called", card: id, playerId: player.playerId, hero: player.identity.instanceId });
      }
    }
    for (const [area, { cards }] of Object.entries(after.scenarioPlayAreas ?? {})) {
      for (const id of cards) {
        if (old.hand.includes(id) && typeOf(after, id) === "ally") changes.push({ kind: "mission", card: id, area });
      }
    }
  }
  // Still waiting while its search is open; once an ally came, or nothing is left to answer, it is over.
  waiting = waiting && after.pendingChoice !== null;
  return { changes, calling: waiting };
}
