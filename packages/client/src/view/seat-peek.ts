/**
 * Looking at another seat's side of the table (`SessionState.peekSeat`). One person plays every seat in a multi-seat
 * game, so a teammate's hand is theirs to read: PEEK AT TABLE's banner lists every seat to switch the table beneath to
 * (the acting seat first among equals, marked as the one deciding), and the team rail's View does the same outside a
 * decision. Back, from any seat, puts the table on the seat that acts and the decision in front again.
 *
 * Controller: every seat button wears LB + a face button, by seat order (seat 1 LB + A, seat 2 LB + B, seat 3 LB + X,
 * seat 4 LB + Y), the bumper row of the direct-pick combos (`view/pick-assign.ts`), so the same seat wears the same
 * combo on the banner and in the team rail and nothing pages. The rail's Act (acting for a seat off turn) wears RB and
 * the same face button (`seatActSlot`). On the keyboard the rail's View is F1 to F4 by seat and Act is Shift + the
 * same key (`view/input-shortcuts.ts` `viewSeat1`-`4`, `actSeat1`-`4`).
 *
 * Pure: the scenes draw into these.
 */
import { t } from "../i18n/translate.js";
import type { PlayerId } from "@mc/engine";
import type { PickBumper } from "./pad-layer-bindings.js";
import { PAD_PICK_FACES, PAD_PICK_MODIFIERS, padPickBinding } from "./pick-assign.js";

export interface SeatPeekChip {
  readonly playerId: PlayerId;
  /** The hero's name as the table shows it. */
  readonly name: string;
  /** The seat the table is showing now. */
  readonly viewing: boolean;
  /** The seat the decision (or the turn) belongs to: where Back goes. */
  readonly home: boolean;
  /** The direct-pick slot whose combo selects it (LB + a face button), or null past the fourth seat. */
  readonly slot: number | null;
}

/** The pick slot (`view/pick-assign.ts`) seat `index` (0-based, in seat order) wears: LB with A, B, X, Y in turn. */
export function seatPeekSlot(index: number): number | null {
  if (!Number.isInteger(index) || index < 0 || index >= PAD_PICK_FACES.length) return null;
  const slot = PAD_PICK_MODIFIERS.indexOf("lb") * PAD_PICK_FACES.length + index;
  return padPickBinding(slot) ? slot : null;
}

/**
 * The pick slot seat `index`'s Act wears on the team rail (a seat holding an Action off turn, RRG "Player Turn" pp.
 * 34-35): RB with A, B, X, Y in turn, the bumper beside View's, so a seat's two buttons share its face button.
 */
export function seatActSlot(index: number): number | null {
  if (!Number.isInteger(index) || index < 0 || index >= PAD_PICK_FACES.length) return null;
  const slot = PAD_PICK_MODIFIERS.indexOf("rb") * PAD_PICK_FACES.length + index;
  return padPickBinding(slot) ? slot : null;
}

/** A team rail shortcut: View or Act on the seat `seat` (0-based, seat order), from a pad combo or a key. */
export interface SeatShortcut {
  readonly kind: "view" | "act";
  readonly seat: number;
}

/** The rail shortcut a bumper and a face button (standard-layout meaning, after any Nintendo swap) mean, or null. */
export function seatShortcutOfPad(bumper: PickBumper, faceIndex: number): SeatShortcut | null {
  const seat = PAD_PICK_FACES.indexOf(faceIndex);
  if (seat < 0) return null;
  return { kind: bumper === "lb" ? "view" : "act", seat };
}

/**
 * Whether a rail shortcut may act now, the one rule for the pad and the keyboard (#1079 review): an open direct pick
 * owns the combos and keys (its candidates wear them), and a replay only reads, so View works there but never Act.
 * Whether the seat's button is on the rail at all is the caller's to check, at the moment of the press.
 */
export function seatShortcutAllowed(
  shortcut: SeatShortcut,
  table: { readonly pickOpen: boolean; readonly replay: boolean },
): boolean {
  if (table.pickOpen) return false;
  return !(table.replay && shortcut.kind === "act");
}

/** The seat index (0-based) a seat combo's slot means, or null for a slot that is no seat's. */
export function seatIndexOfSlot(slot: number | null): number | null {
  if (slot === null) return null;
  const base = PAD_PICK_MODIFIERS.indexOf("lb") * PAD_PICK_FACES.length;
  const index = slot - base;
  return index >= 0 && index < PAD_PICK_FACES.length ? index : null;
}

/**
 * Every seat the banner offers, in seat order: each one's name, whether the table shows it, and whether it is the seat
 * that acts. A one-seat game offers none (there is nobody else to look at). A seat that is out stays listed: its
 * player may still want to read what it left behind.
 */
export function seatPeekChips(
  game: { readonly players: readonly { readonly playerId: PlayerId }[] },
  viewingId: PlayerId | null,
  homeId: PlayerId | null,
  nameOf: (playerId: PlayerId) => string,
): readonly SeatPeekChip[] {
  if (game.players.length < 2) return [];
  return game.players.map((player, index) => ({
    playerId: player.playerId,
    name: nameOf(player.playerId),
    viewing: player.playerId === viewingId,
    home: player.playerId === homeId,
    slot: seatPeekSlot(index),
  }));
}

/** A seat button's words: the hero, with a mark on the one deciding so Back's destination is never a guess. */
export function seatPeekLabel(chip: SeatPeekChip): string {
  return chip.home ? `${chip.name} ★` : chip.name;
}

/** The banner's line while a seat other than the acting one is shown: whose side the table is on. */
export function seatPeekQuestionPrefix(viewingName: string | null): string {
  return viewingName === null ? t("decision.yours") : t("decision.lookingAt", { name: viewingName });
}

/**
 * Whether Peril keeps seat `playerId`'s hand face down on the table now (#1237): a decision marked Peril is open and it
 * is another seat's. RRG v1.8 "Peril" p. 32 and "Table Talk" p. 42: the player resolving a peril card cannot consult
 * the other players, so their hands are not theirs to read; cards in play stay open information, so the rest of that
 * seat's side still shows. The deciding seat's own hand always shows, and so does every hand on a device that does not
 * decide (`decidesHere` false: a room's other device, whose own hand is its player's to read).
 */
export function perilHidesHand(
  game: {
    readonly pendingChoice?: { readonly playerId: PlayerId; readonly soleDecider: boolean } | null;
  } | null,
  playerId: PlayerId,
  decidesHere: (decider: PlayerId) => boolean = () => true,
): boolean {
  const choice = game?.pendingChoice;
  return choice != null && choice.soleDecider && choice.playerId !== playerId && decidesHere(choice.playerId);
}

/**
 * How the table draws seat `playerId`'s hand (`boardModel`'s `handVisible`): face down where room hand privacy hides it
 * (`privacyVisible` false), "peril" where Peril does (`perilHidesHand`; never in a replay, which answers nothing), face
 * up otherwise.
 */
export function shownHandVisibility(
  game: Parameters<typeof perilHidesHand>[0],
  playerId: PlayerId,
  table: {
    readonly privacyVisible: boolean;
    readonly replay: boolean;
    readonly decidesHere: (decider: PlayerId) => boolean;
    /**
     * Whether this table hides hands under Peril at all: `Settings.perilHidesHands` on this device (off by default, one
     * person plays every seat), a room's `LobbySettings.perilHidesHands` (on by default, the host's to change).
     */
    readonly perilHides: boolean;
  },
): boolean | "peril" {
  if (!table.privacyVisible) return false;
  return table.perilHides && !table.replay && perilHidesHand(game, playerId, table.decidesHere) ? "peril" : true;
}

/** The button beside a choose-a-player row that peeks at that seat's side of the table. */
export const viewTableLabel = (): string => t("seatPeek.viewTable");

/** VIEW TABLE's width: room for its words, and on a desktop for its combo glyph (LB + a face button) beside them. */
export function viewTableWidth(phone: boolean): number {
  return phone ? 96 : 156;
}
