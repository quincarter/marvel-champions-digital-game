/**
 * A question that picks players, on a table of loose cards (#659): each candidate's hero card flies from where that
 * player is on the table and lies large over the player's area, a tap picks it, and the held hand's panel under the
 * cards holds the answers. This is which questions are asked so, what they say, where everything stands and how the
 * cards move. Pure; `scenes/players-pick/` draws it.
 */

import type { ChoicePrompt, PendingChoice, PlayerId } from "@mc/engine";
import { t, tPlural } from "../i18n/translate.js";
import { orderPlayersLine, orderWordsOf } from "./choice-confirm-words.js";
import { hit } from "../tokens.js";
import { CARD_ASPECT, type Rect } from "./layout.js";
import { NARRATION_SHADOW } from "./story-bubble-model.js";
import { isPhoneSetup, setupPanelRect } from "./setup-table-places.js";

/** The prompts that pick players: one (`choosePlayer`, every slot) or the order of all (`orderPlayers`). */
export const PLAYER_PROMPTS = ["choosePlayer", "orderPlayers"] as const satisfies readonly ChoicePrompt["kind"][];

export interface PlayerPickOption {
  readonly optionId: string;
  readonly playerId: PlayerId;
}

export interface PlayerPick {
  readonly options: readonly PlayerPickOption[];
  /** The order of the picks is the answer: each picked card is numbered. */
  readonly ordered: boolean;
  readonly least: number;
  readonly most: number;
}

/**
 * The question as the cards on the table ask it, or null for one the sheet keeps: not about players, one candidate
 * only, or a choice made for the enemy team, whose notice only the sheet shows.
 */
export function playerPickOf(
  choice: Pick<PendingChoice, "prompt" | "options" | "ordered" | "minSelections" | "maxSelections" | "authority">,
): PlayerPick | null {
  if (!(PLAYER_PROMPTS as readonly string[]).includes(choice.prompt.kind)) return null;
  if (choice.authority === "enemyTeam") return null;
  const options = choice.options.flatMap(({ optionId, ref }) =>
    ref.kind === "player" ? [{ optionId, playerId: ref.playerId }] : [],
  );
  if (options.length < 2 || options.length !== choice.options.length || options.length > 4) return null;
  return { options, ordered: choice.ordered, least: choice.minSelections, most: choice.maxSelections };
}

/**
 * The pick as this table asks it on the hero cards: only a table of loose cards does, and never the Board's own
 * question or a guided run. The decision's sheet and the villain phase beside it both ask this.
 */
export function playerPickOnTable(
  choice: Parameters<typeof playerPickOf>[0],
  table: { readonly looseCards: boolean; readonly local: boolean; readonly guided: boolean },
): PlayerPick | null {
  return table.looseCards && !table.local && !table.guided ? playerPickOf(choice) : null;
}

/** Why the game asks, as the collapsed sheet words it for an order; `rules` is the asking card's own text. */
export function playerPickWhy(prompt: ChoicePrompt, card: string | null, rules: string | null): string | null {
  if (prompt.kind !== "orderPlayers") return rules;
  return orderPlayersLine({ prompt }, card) ?? t("playerPick.why.forEachNoCard");
}

/** The instruction, in the collapsed sheet's words: what is still missing, or once nothing is, what was asked. */
export function playerPickLead(pick: PlayerPick, picked: number): string {
  if (picked > 0 && picked < pick.least) return t("choice.words.pickMore", { count: pick.least - picked });
  if (pick.ordered) return t("choice.words.pickPlayersInOrder", { count: pick.least });
  return tPlural("choice.words.pickPlayers", pick.least);
}

/** What stands under the instruction: each part a sentence, run on in one paragraph. */
export function playerPickSentences(parts: readonly (string | null | undefined)[]): string {
  return parts
    .filter((part): part is string => Boolean(part))
    .map((part) => (/[.!?…”"]$/.test(part) ? part : `${part}.`))
    .join(" ");
}

/** A player's line under their card: sitting out or eliminated first, then the side and hit points. */
export function playerPickHealthLine(
  player: { readonly sittingOut?: boolean; readonly eliminated?: boolean },
  form: string | null,
  hp: string | null,
): string {
  const away = player.sittingOut ? t("board.seat.sittingOut") : player.eliminated ? t("board.seat.eliminated") : null;
  return [away, form, hp].filter(Boolean).join(" · ");
}

/** What the cards do on this frame: stay off a covered screen, wait where they are, or be on their way. */
export function playerPickMoment(now: {
  readonly covered: boolean;
  readonly boostSpotlight: boolean;
  readonly waitedMs: number;
  readonly band: boolean;
  readonly artReady: boolean;
  readonly reducedMotion: boolean;
}): "covered" | "wait" | "fly" {
  if (now.covered || now.boostSpotlight) return "covered";
  if (now.reducedMotion) return "fly";
  const early =
    // A moment first: a band that comes with the question is put up as the table hears of it.
    now.waitedMs < PICK_SETTLE_MS ||
    (now.band && now.waitedMs < PICK_BAND_WAIT_MS) ||
    (!now.artReady && now.waitedMs < PICK_ART_WAIT_MS);
  return early ? "wait" : "fly";
}

/** Each name as the button says it: without the alter-ego in brackets, unless two heroes then read alike. */
export function shortHeroNames(names: readonly string[]): readonly string[] {
  const bare = names.map((name) => name.replace(/\s*\([^)]*\)$/, ""));
  return new Set(bare).size === bare.length ? bare : names;
}

/** The button says what it does, by the heroes picked in the order picked. */
export function playerPickConfirmLabel(pick: PlayerPick, names: readonly string[]): string {
  if (names.length < pick.least || names.length === 0)
    return pick.ordered ? t("playerPick.confirm.order") : t("playerPick.confirm.choose");
  // In the collapsed sheet's words, so the two say the same thing the same way.
  return orderWordsOf(names);
}

/** The order the cards go home in: as picked, but the chosen one of a single pick last. Options not picked lead. */
export function playerPickReturnOrder(pick: PlayerPick, selected: readonly string[]): readonly string[] {
  const rest = pick.options.map((option) => option.optionId).filter((id) => !selected.includes(id));
  return [...rest, ...selected];
}

const GAP = 10;
const EDGE = 8;
/** Room above a card for it to lift into when picked. */
export const PICK_LIFT = 8;
/** A caption line under a card: the name, then health. */
const LINE = 17;
/** The line of engaged minions, pictures and count, where a card has room for it. */
const MINION_LINE = 24;
/** The View table button under the caption, as drawn; it presses a full target tall. */
const VIEW_HEIGHT = 32;
const WIDEST = 240;
/** Under this a card's caption says less. */
export const NARROW_CAPTION = 130;
/** A card this small gives up the minions' line to grow. */
const MINIONS_FROM = 96;
const PHONE_PANEL = 168;
const SIDEWAYS_PANEL = 0.46;

export interface PlayerPickPlace {
  readonly card: Rect;
  readonly name: Rect;
  readonly health: Rect;
  /** Null where the card has no room for it. */
  readonly minions: Rect | null;
  readonly view: Rect;
  readonly viewPress: Rect;
}

export interface PlayerPickLayout {
  readonly panel: Rect;
  readonly places: readonly PlayerPickPlace[];
}

/** How far a picked card reaches above its resting place: it lifts, and its stamp stands proud of its corner. */
export const PICK_BADGE_REACH = PICK_LIFT + 14;

const overlaps = (a: Rect, b: Rect): boolean =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

/** A seat's card, stamp, names and View, as one patch nothing is laid over. */
export function playerPickBlock(place: PlayerPickPlace): Rect {
  const { card, view } = place;
  const x = Math.min(card.x - 6, view.x);
  const right = Math.max(card.x + card.width + 12, view.x + view.width);
  const y = card.y - PICK_BADGE_REACH;
  return { x, y, width: right - x, height: view.y + view.height - y };
}

/** The narration caption's sizes: a phone's, a larger screen's, and the small one where neither fits. */
export const PICK_CAPTION_SIZES = {
  phone: { textSize: 13, lead: 19, padX: 8, padY: 4 },
  wide: { textSize: 16, lead: 26, padX: 12, padY: 7 },
  small: { textSize: 12, lead: 16, padX: 6, padY: 3 },
} as const;

/** How much taller than its type size the lead's drawn line is. */
const LEAD_LEADING = 2;

/** The height a one-line caption needs, its shadow included: the lead's line, the padding and the shadow. */
export function playerPickNarrationRoom(viewport: Rect): number {
  const set = PICK_CAPTION_SIZES[isPhoneSetup(viewport) ? "phone" : "wide"];
  return set.lead + LEAD_LEADING + set.padY * 2 + NARRATION_SHADOW;
}

/**
 * Where the narration caption of `size` stands: over the middle of the row of cards, else at the top left over the
 * dimmed table where nothing of the question lies. Null where neither holds it.
 */
export function playerPickCaptionSpot(at: {
  readonly area: Rect;
  readonly top: number;
  readonly layout: PlayerPickLayout;
  readonly size: { readonly width: number; readonly height: number };
}): Rect | null {
  const { area, top, layout, size } = at;
  const widest = area.width - EDGE * 2;
  if (size.width > widest) return null;
  const blocks = [layout.panel, ...layout.places.map(playerPickBlock)];
  const clear = (rect: Rect): boolean =>
    rect.y >= top && rect.y + rect.height <= area.y + area.height && !blocks.some((block) => overlaps(rect, block));
  const rowTop = Math.min(...layout.places.map((place) => place.card.y));
  const row = layout.places.filter((place) => place.card.y === rowTop).map(playerPickBlock);
  const left = Math.min(...row.map((block) => block.x));
  const right = Math.max(...row.map((block) => block.x + block.width));
  const x = Math.round(
    Math.max(area.x + EDGE, Math.min((left + right - size.width) / 2, area.x + area.width - EDGE - size.width)),
  );
  const over = { x, y: rowTop - PICK_BADGE_REACH - size.height - 2, ...size };
  if (clear(over)) return over;
  const corner = { x: area.x + EDGE, y: top, ...size };
  return clear(corner) ? corner : null;
}

export interface PlayerPickRoom {
  /** The screen less a panel docked at its side (`playerPickArea`). */
  readonly area: Rect;
  /** The title bar's foot: nothing stands above it. */
  readonly top: number;
  readonly count: number;
  /** The height kept over the cards for the narration caption (`playerPickNarrationRoom`); 0 keeps none. */
  readonly narration?: number;
}

/** A panel docked down the side keeps its width; one docked at the foot is covered by this question's own. */
export function playerPickArea(viewport: Rect, dock: Rect | null): Rect {
  const side = dock && dock.height >= viewport.height * 0.7 && dock.x > viewport.width * 0.4;
  return side ? { ...viewport, width: dock.x - viewport.x } : viewport;
}

const DOCK_PAD = 8;

/**
 * A panel docked at the side has nothing to show while its question is asked over the table: the asking card stands in
 * it, its picture over its text. Null where nothing is docked at the side.
 */
export function playerPickDockCard(viewport: Rect, dock: Rect | null) {
  if (!dock || playerPickArea(viewport, dock) === viewport) return null;
  const rail = {
    x: dock.x + DOCK_PAD,
    y: dock.y + DOCK_PAD,
    width: dock.width - DOCK_PAD * 2,
    height: dock.height - DOCK_PAD * 2,
  };
  const inner = rail.width - DOCK_PAD * 2;
  const height = Math.round(Math.min(inner / CARD_ASPECT, rail.height * 0.55));
  const art = { x: rail.x + DOCK_PAD, y: rail.y + DOCK_PAD, width: inner, height };
  const textY = art.y + art.height + 10;
  const text = { x: art.x, y: textY, width: inner, height: Math.max(0, rail.y + rail.height - DOCK_PAD - textY) };
  return { mode: "rail" as const, rail, art, text };
}

export function playerPickLayout({ area, top, count, narration = 0 }: PlayerPickRoom): PlayerPickLayout {
  const phone = isPhoneSetup(area);
  const sideways = phone && area.width > area.height;
  const foot = area.y + area.height;
  const panel: Rect = sideways
    ? { x: area.x, y: top, width: Math.round(area.width * SIDEWAYS_PANEL), height: foot - top }
    : phone
      ? { x: area.x, y: foot - PHONE_PANEL, width: area.width, height: PHONE_PANEL }
      : setupPanelRect(area, 0);
  // A short sideways panel holds its words and answers at the foot, as the held hand's does.
  if (sideways) {
    const height = Math.min(panel.height, PHONE_PANEL);
    Object.assign(panel, { y: foot - height, height });
  }
  const room: { -readonly [K in keyof Rect]: Rect[K] } = sideways
    ? { x: panel.x + panel.width + EDGE, y: top, width: area.width - panel.width - EDGE * 2, height: foot - top - EDGE }
    : { x: area.x + EDGE, y: top, width: area.width - EDGE * 2, height: panel.y - top - EDGE };

  // Cards that would fill the room to the title bar give up a little of it, so the caption has somewhere to stand.
  // Sideways it stands in the free corner over the panel where that is tall enough, and the cards keep their size.
  const cornerHolds = sideways && panel.y - top >= narration;
  const kept = narration === 0 || cornerHolds ? 0 : narration + PICK_BADGE_REACH + 2 - PICK_LIFT;
  room.y += kept;
  room.height -= kept;
  // One row, or two by two: whichever draws the cards larger.
  const grids = count > 2 ? [count, Math.ceil(count / 2)] : [count];
  const sized = grids.map((columns) => {
    const rows = Math.ceil(count / columns);
    const cellWidth = (room.width - GAP * (columns - 1)) / columns;
    const cellHeight = (room.height - GAP * (rows - 1)) / rows;
    const fit = (caption: number): number =>
      Math.floor(Math.min(WIDEST, cellWidth, (cellHeight - PICK_LIFT - caption) * CARD_ASPECT));
    const short = LINE * 2 + VIEW_HEIGHT + 8;
    const withMinions = fit(short + MINION_LINE);
    const minions = withMinions >= MINIONS_FROM;
    return { columns, rows, minions, width: minions ? withMinions : fit(short) };
  });
  const best = sized.reduce((a, b) => (b.width > a.width ? b : a));
  const width = Math.max(1, best.width);
  const height = Math.round(width / CARD_ASPECT);
  const caption = LINE * 2 + (best.minions ? MINION_LINE : 0) + VIEW_HEIGHT + 8;
  const block = PICK_LIFT + height + caption;
  const total = best.rows * block + (best.rows - 1) * GAP;
  // Stood on the foot of its room: over the player's own area, as the held hand is.
  const startY = room.y + Math.max(0, room.height - total);
  // A narrow card's caption is as wide as its cell.
  const captionWidth = Math.min((room.width - GAP * (best.columns - 1)) / best.columns, Math.max(width, 156));
  const cell = Math.max(width, captionWidth);
  const places = Array.from({ length: count }, (_, index): PlayerPickPlace => {
    const row = Math.floor(index / best.columns);
    const across = Math.min(best.columns, count - row * best.columns);
    const long = across * cell + (across - 1) * GAP;
    const left = Math.round(room.x + (room.width - long) / 2 + (index - row * best.columns) * (cell + GAP));
    const cardY = startY + row * (block + GAP) + PICK_LIFT;
    const card = { x: Math.round(left + (cell - width) / 2), y: cardY, width, height };
    const name = { x: left, y: cardY + height + 2, width: Math.floor(cell), height: LINE };
    const health = { ...name, y: name.y + LINE };
    const minions = best.minions ? { ...name, y: health.y + LINE, height: MINION_LINE } : null;
    const viewY = (minions ? minions.y + minions.height : health.y + LINE) + 4;
    const view = { ...name, y: viewY, height: VIEW_HEIGHT };
    const viewPress = { ...view, y: viewY - (hit.target - VIEW_HEIGHT) / 2, height: hit.target };
    return { card, name, health, minions, view, viewPress };
  });
  return { panel, places };
}

/** How long one card takes to fly, and how long after the one before it sets off. */
export const PICK_FLIGHT_MS = 380;
/** The longest the cards wait for their pictures before flying without them. */
export const PICK_ART_WAIT_MS = 500;
/** The longest they wait for the phase band to cross the table. */
export const PICK_BAND_WAIT_MS = 3000;
export const PICK_SETTLE_MS = 100;
export const PICK_STAGGER_MS = 90;
/** How long a picked card's pop takes, and how long after the one before it. */
export const PICK_POP_MS = 180;
export const PICK_POP_STAGGER_MS = 110;

const clamp = (value: number): number => Math.max(0, Math.min(1, value));
const easeOut = (value: number): number => 1 - (1 - value) ** 3;

export interface FlightPose {
  readonly scale: number;
  /** The container's offset, its contents drawn at their resting place. */
  readonly x: number;
  readonly y: number;
}

/** A card drawn at `to`, carried and grown about its middle from `from`; `progress` 0 is at `from`, 1 at rest. */
export function flightPose(from: Rect, to: Rect, progress: number): FlightPose {
  const eased = easeOut(clamp(progress));
  const scale = from.width / to.width + (1 - from.width / to.width) * eased;
  const cx = to.x + to.width / 2;
  const cy = to.y + to.height / 2;
  const x = from.x + from.width / 2 + (cx - from.x - from.width / 2) * eased;
  const y = from.y + from.height / 2 + (cy - from.y - from.height / 2) * eased;
  return { scale, x: x - scale * cx, y: y - scale * cy };
}

/** A card drawn at `at`, carried and shrunk to `home`; `progress` 0 is where it lies, 1 is home. */
export function homePose(at: Rect, home: Rect, progress: number): FlightPose {
  const eased = easeOut(clamp(progress));
  const scale = 1 + (home.width / at.width - 1) * eased;
  const cx = at.x + at.width / 2;
  const cy = at.y + at.height / 2;
  const x = cx + (home.x + home.width / 2 - cx) * eased;
  const y = cy + (home.y + home.height / 2 - cy) * eased;
  return { scale, x: x - scale * cx, y: y - scale * cy };
}

/** A card's own shape in the middle of where the player is drawn: a seat's strip is wide, a side tall. */
export function cardWithin(rect: Rect): Rect {
  const width = Math.min(rect.width, rect.height * CARD_ASPECT);
  const height = width / CARD_ASPECT;
  return { x: rect.x + (rect.width - width) / 2, y: rect.y + (rect.height - height) / 2, width, height };
}

/** How far card `index` of `count` is along its flight out, `elapsed` after the first set off. */
export const flightOutProgress = (index: number, elapsed: number): number =>
  clamp((elapsed - index * PICK_STAGGER_MS) / PICK_FLIGHT_MS);

export const flightOutMs = (count: number): number => PICK_FLIGHT_MS + Math.max(0, count - 1) * PICK_STAGGER_MS;

/** The pops of the picked cards, one after the other, end here; the flight home follows. */
export const popsMs = (picked: number): number => (picked > 0 ? (picked - 1) * PICK_POP_STAGGER_MS + PICK_POP_MS : 0);

/** A picked card's pop: its scale, `elapsed` after the first began. */
export function popScale(index: number, elapsed: number): number {
  const at = clamp((elapsed - index * PICK_POP_STAGGER_MS) / PICK_POP_MS);
  return 1 + 0.09 * Math.sin(Math.PI * at);
}
