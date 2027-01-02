/**
 * Every status card type in the game and how it behaves, in one table: what the engine needs to know about a status
 * beyond its own built-in effect (stunned and confused cancel, tough prevents; those stay where they are resolved).
 *
 * PREVIEW WORDING (issue #1827 §5.4 and §5.5). Weakened, empowered and the Buff / Debuff traits come from preview
 * photos of the unreleased Core 2 status cards, read by a player; no Rules Reference covers them. CHECK EVERY ENTRY
 * MARKED `preview` AND THE READINGS BELOW AGAINST THE PRINTED CARDS AND THEIR RULES REFERENCE when they are out. The
 * text read:
 *
 * - Weakened (Debuff): "When this character activates, it gets −1 to that activation, then discard this card. When this
 *   character would be empowered, discard this card instead."
 * - Empowered (Buff): "When this character activates, it gets +1 to that activation, then discard this card. When this
 *   character would be weakened, discard this card instead."
 *
 * No official card gives either, so only a pack can bring them into a game, and a character that never held one carries
 * no count for it (`StatusCounts.weakened` / `empowered` stay absent): other games save and replay as before.
 *
 * Engine readings, each changeable here or where it says:
 * - What "activates" covers: `ACTIVATING_POWERS` for a hero, alter-ego or ally; an enemy's attack and scheme, made by
 *   the villain phase or by a card (RRG 1.8 "Activation", p. 6). The same attack resolved against another character
 *   (`additionalResolution`) is not another one, and an attack on another enemy (`enemyAttacksEnemy`) is none
 *   (docs/phase7-wave3.md §3.23).
 * - When it applies. The text is a plain "when", not a "would": in the activation's interrupt window, after its "would"
 *   interrupts ("'Would'", p. 48) and ahead of every triggered ability ("Status Cards", p. 41). So an activation that a
 *   stunned or confused card, "cannot activate", a printed "—" or a "would" interrupt replaces never began, and the
 *   card stays ("Confuse, Confused", p. 13; "Stun, Stunned", p. 41); one cancelled later did begin, and the card is
 *   spent ("Ability", p. 5, step 2a). By analogy with stunned and confused.
 * - What it changes: that activation and no other, one nested in it included. It is a modifier, summed with the others
 *   and the total stopped at 0 ("Modifiers", p. 29); a "—" is never changed ("Dash (Value)", p. 15).
 * - A divided basic power is one activation (RRG 1.8 FAQ "Wasp (#1C)", p. 61), so it spends one card, on
 *   the first share that begins.
 * - How it is carried out: `resolve/activation-statuses.ts`.
 * - Steady and stalwart name only stunned and confused (RRG 1.8 pp. 40, 41), so `steadyStalwart` is false for the
 *   others: one weakened and one empowered card per character ("Status Cards", p. 41), active with one.
 * - A weakened and an empowered card meet as their text says: the one held is discarded and the other is not placed
 *   (`opposes`, `effects.ts` `giveStatus`).
 */
import type { BasicPowerName, StatusName, StatusTrait } from "./spec.js";
import type { StatusCounts } from "./state.js";

export interface StatusRule {
  readonly trait: StatusTrait;
  /** RRG 1.8 "Steady" (p. 41) and "Stalwart" (p. 40) name this status: a second card allowed, or none. */
  readonly steadyStalwart: boolean;
  /** "When this character activates, it gets `bonus` to that activation, then discard this card." */
  readonly activationBonus?: 1 | -1;
  /** "When this character would be [`opposes`], discard this card instead." */
  readonly opposes?: StatusName;
  /** Read from preview photos: to check against the printed card (file header). */
  readonly preview?: true;
}

export const STATUS_RULES: Readonly<Record<StatusName, StatusRule>> = {
  confused: { trait: "debuff", steadyStalwart: true },
  stunned: { trait: "debuff", steadyStalwart: true },
  tough: { trait: "buff", steadyStalwart: false },
  weakened: { trait: "debuff", steadyStalwart: false, activationBonus: -1, opposes: "empowered", preview: true },
  empowered: { trait: "buff", steadyStalwart: false, activationBonus: 1, opposes: "weakened", preview: true },
};

/** Every status card type: RRG 1.8 "Status Cards" (p. 41) order, then the preview ones. */
export const STATUS_NAMES = Object.keys(STATUS_RULES) as readonly StatusName[];

/**
 * The basic powers whose use is a hero's, alter-ego's or ally's "activation". Engine reading, open with the owner
 * (#1827): FFG calls a basic recovery "that activation" (ruling September 10, 2026 - Ruling 3 (A), Elektra), though an
 * older answer kept the word for enemies (January 31, 2025). A card ability is not one, "(attack)" and "(thwart)"
 * included, and neither is an ally's defense, which uses no basic power (ruling March 16, 2025, Melinda May).
 */
export const ACTIVATING_POWERS: ReadonlySet<BasicPowerName> = new Set(["attack", "thwart", "defense", "recover"]);

/**
 * A weakened or empowered card given to a character whose activation is already under way (by an interrupt to it, a
 * boost card, a constant's refill) waits for its next one. Engine reading by analogy; THE ONE PLACE TO CHANGE IT: false
 * makes such a card change the activation in progress, as long as its interrupt windows are open.
 *
 * - Stunned and confused cards given once an attack or thwart was initiated leave it alone (rulings July 13 and 20,
 *   2023, 46 and 50; October 12, 2023, 97, Widow's Bite: the attack "was initiated … before receiving the status").
 * - Status cards are the first tier of the interrupts (RRG 1.8 "Ability", p. 5, step 2a), and a tier that has passed is
 *   not checked again (rulings January 31 and March 6, 2025, Superhuman Strength).
 * - A card given before the activation is initiated still counts: by a "would" interrupt, or while its costs are paid
 *   (ruling April 30, 2026 - Ruling 5).
 */
export const GIVEN_UNDER_WAY_WAITS: boolean = true;

/** How many `status` cards these counts hold (a preview status never held has no count). */
export const statusesHeld = (statuses: StatusCounts | undefined, status: StatusName): number => statuses?.[status] ?? 0;

/** The status card types with this trait, in `STATUS_NAMES` order. */
export const statusesWithTrait = (trait: StatusTrait): readonly StatusName[] =>
  STATUS_NAMES.filter((status) => STATUS_RULES[status].trait === trait);

/** What the status cards held add to the character's next activation: −1 weakened, +1 empowered, 0 with neither. */
export const activationBonusOf = (statuses: StatusCounts | undefined): number =>
  STATUS_NAMES.reduce(
    (sum, status) => sum + (STATUS_RULES[status].activationBonus ?? 0) * statusesHeld(statuses, status),
    0,
  );
