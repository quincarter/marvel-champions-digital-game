/**
 * Which basic powers a table with a rect for them shows (`BoardLayout.basics`), and whether they can be pressed. Pure;
 * `scenes/board/basic-powers.ts` draws it.
 */

import type { InstanceId } from "@mc/engine";
import type { StatTile } from "./board-model.js";
import type { PowerBurst } from "./basic-powers-layout.js";

/** The order they stand in. */
const POWERS = ["thwart", "attack", "recover", "defend"] as const satisfies readonly PowerBurst[];
const STAT_OF = { thwart: "THW", attack: "ATK", recover: "REC", defend: "DEF" } as const;

/** A card of this seat's play area that may stand in for an exhausted identity. */
export interface PowersStandIn {
  readonly instanceId: InstanceId;
  readonly stats: readonly StatTile[];
  readonly exhausted: boolean;
}

export interface PowersInput<A extends PowersStandIn = PowersStandIn> {
  readonly stats: readonly StatTile[];
  /** The identity is exhausted, in either form: an ally that can still act takes the block (#1827). */
  readonly identityExhausted?: boolean;
  /** This seat's cards in play, in the order they are looked through. */
  readonly allies?: readonly A[];
  /** Who the engine lists a basic attack or thwart for now, legal ones only. */
  readonly actors?: ReadonlySet<InstanceId>;
  /** What the engine offers this seat now; undefined while nothing is worked out. */
  readonly basics?: readonly { readonly action: string; readonly enabled: boolean; readonly loading?: boolean }[];
  /** A game only watched or replayed. */
  readonly replay: boolean;
  /** The table is still showing the villain phase. */
  readonly held: boolean;
  /** The game waits on an answer: who defends, which card to discard. */
  readonly choicePending: boolean;
  /** Another seat is acting, or a teammate's side is being looked at. */
  readonly otherSeat: boolean;
  /** This seat is out of the game. */
  readonly out: boolean;
}

export interface PowersShown<A extends PowersStandIn = PowersStandIn> {
  /** Whether the controls are drawn: the numbers are information and stay up without them. */
  readonly live: boolean;
  /** Whose numbers these are when not the identity's; null for the identity's own. */
  readonly ally: A | null;
  readonly powers: readonly { readonly key: PowerBurst; readonly stat: StatTile | undefined }[];
}

/**
 * A power shows when the identity has its number, or when someone could use it now (an ally, while the identity is an
 * alter-ego with no such number).
 */
export function powersShown<A extends PowersStandIn>(input: PowersInput<A>): PowersShown<A> {
  const live = !input.replay && !input.held && !input.choicePending && !input.otherSeat && !input.out;
  // Only where it can be pressed: off turn the engine lists nobody, and the identity's DEF is what is wanted then.
  const ally =
    live && input.identityExhausted
      ? (input.allies?.find((each) => !each.exhausted && input.actors?.has(each.instanceId)) ?? null)
      : null;
  // An ally has no REC or DEF to show, and both its powers stand even when one is barred, as the identity's do.
  if (ally) {
    const powers = (["thwart", "attack"] as const).map((key) => ({
      key,
      stat: ally.stats.find((tile) => tile.label === STAT_OF[key]),
    }));
    return { live, ally, powers };
  }
  const powers = POWERS.flatMap((key): PowersShown<A>["powers"] => {
    const stat = input.stats.find((tile) => tile.label === STAT_OF[key]);
    if (stat) return [{ key, stat }];
    if (!live || key === "defend") return [];
    const offer = input.basics?.find((basic) => basic.action === key);
    return offer?.enabled || offer?.loading ? [{ key, stat }] : [];
  });
  return { live, ally: null, powers };
}

/** A power's word with how many characters could use it, when it is more than one: the press then asks which. */
export const powerWord = (word: string, characters: number): string =>
  characters > 1 ? `${word} ×${characters}` : word;

/** A power's `word` with the card's own letters in place of its name, keeping the ✕ and the count behind it. */
export const shortPowerWord = (word: string, letters: string): string =>
  letters + (/( ✕)?( ×\d+)?$/.exec(word)?.[0] ?? "");
