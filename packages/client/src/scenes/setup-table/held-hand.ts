/**
 * A decision about the cards in hand, asked on a table of loose cards with the hand lifted and held large, as the
 * mulligan holds it (`setup-table.ts`): the table stays in view, a press on a card picks or unpicks it, and the panel
 * under the cards holds the answers. The decision scene keeps the picks and sends them (`TableAsk`); this only draws
 * what it is told and says where everything stands.
 */

import type Phaser from "phaser";
import type { InstanceId } from "@mc/engine";
import { SETUP_TIMING } from "../../view/setup-timeline.js";
import { askingText, cardWords } from "../../view/choice-compact.js";
import { HELD_CAPTION, heldButtons, heldHand, type HeldHandInput } from "../../view/held-hand.js";
import { isPhoneSetup } from "../../view/setup-table-places.js";
import type { HandScroll } from "../../view/hand-scroll.js";
import type { Rect } from "../../view/layout.js";
import type { HandCardView } from "../../view/board-model.js";
import { hoverSlotOf } from "../../view/card-hover.js";
import type { ArtSource, CardFace } from "../../art/art-source.js";
import { drawArt, type CardArt } from "../../art/card-art.js";
import { bindDragSurface } from "../../ui/hold-target.js";
import { setMask } from "../../ui/rex.js";
import { onTap } from "../../ui/tap.js";
import { textStyle } from "../../ui/theme.js";
import { fitText, fitWrapped, McButton } from "../../ui/widgets.js";
import { signal, surface, typeRole } from "../../tokens.js";
import { BACK_OUT_GLYPH_IDS, DECLINE_GLYPH_IDS } from "../../view/choice-glyphs.js";
import type { BoardDrawContext } from "../board/context.js";
import { focusKey } from "../board/selection.js";
import type { GlyphSet } from "../../ui/glyph-hints.js";
import type { ShortcutId } from "../../view/input-shortcuts.js";
import { addPressShield } from "../../ui/press-shield.js";
import { paintYellowBox, YELLOW_TINT } from "../yellow-box.js";
import { drawHeldCard, drawHeldPanel } from "./held-card.js";

/** How long the hand takes to come up. */
export const LIFT_MS = 380;

/** A phone's title, over one line of words. */
const PHONE_TITLE_SIZE = 18;
/** The height a title of one line is given on a phone. */
const PHONE_TITLE_ROOM = 20;
/** Under this a two-line title is on a short panel. */
const PHONE_TITLE_TALL = 34;

/** What a lifted hand is asked with, beyond its cards and picks (`TableAsk.hand`). */
export interface HandLift {
  /** Written on a picked card. */
  readonly tag: string;
  /** What a picked card wears in place of `tag`: its place, where the order of the picks is the answer. */
  readonly tags?: ReadonlyMap<InstanceId, string>;
  /** The cards lie facedown, for one player's eyes: a press on any of them turns them all over. */
  readonly reveal?: () => void;
  /** The cards of the hand a press cannot add, each with why in a word or two; they are greyed. */
  readonly blocked: ReadonlyMap<InstanceId, string>;
  /** The card that asks, where one does: its picture stands beside the words, and a press reads it. */
  readonly source: {
    readonly cardId: string;
    readonly name: string;
    readonly art: ArtSource | null;
    /** The side the hover shows: an identity's form, a scheme's side. Absent: the card's default face. */
    readonly face?: CardFace;
    /** The card's text, shown under the panel's words as far as there is room. */
    readonly text: string;
    /** The word that finds the part that asks, where the text has to be cut; null to cut it at its end. */
    readonly stem: string | null;
    readonly inspect: () => void;
    /** Where it was drawn, for the keys and the pad. */
    readonly placed: (rect: Rect) => void;
  } | null;
  readonly confirm: {
    readonly label: string;
    readonly enabled: boolean;
    readonly onClick: () => void;
    /** The keys that press it as things stand, for its glyph; read again as the focus moves. */
    readonly glyph?: (set: GlyphSet) => readonly ShortcutId[] | null;
  };
  /** Going on with none picked; null where some must be. */
  readonly decline: { readonly label: string; readonly onClick: () => void } | null;
  /** Taking the question back (Nevermind); null where there is no way back. */
  readonly back: { readonly label: string; readonly onClick: () => void } | null;
  /** PEEK AT TABLE, where the row covers the table; null for a hand held with the table in sight. */
  readonly peek: { readonly label: string; readonly onClick: () => void } | null;
  /** Where the answers were drawn, for the keys and the pad. A button that cannot be pressed is left out. */
  readonly placed: (rects: { confirm: Rect | null; decline: Rect | null }) => void;
}

/** A card of the row: one of the hand, or one found in a pile, with the back it turns over from. */
export interface HeldCard extends Pick<HandCardView, "instanceId" | "name" | "art"> {
  readonly turnsFrom?: ArtSource;
  /** A scheme, which lies sideways in its place in the row. */
  readonly sideways?: boolean;
  /** Written under it, a line each. */
  readonly caption?: readonly string[];
}

/** Where a card lies in its place in the row: all of it, or as wide and in the middle for one printed sideways. */
function lies(slot: Rect, card: HeldCard, x = slot.x): Rect {
  if (!card.sideways) return { ...slot, x };
  const height = Math.round((slot.width * slot.width) / slot.height);
  return { ...slot, x, y: slot.y + (slot.height - height) / 2, height };
}

export interface HeldHandDraw {
  readonly title: string;
  /** The instruction in bold over the words, where the question has one to set apart. */
  readonly lead?: string | null;
  readonly words: string;
  /** Why the last answer was turned down, in place of the words. */
  readonly refused: string | null;
  readonly lift: HandLift;
  readonly cards: readonly HeldCard[];
  readonly picked: ReadonlySet<InstanceId>;
  readonly viewport: Rect;
  readonly hero: Rect | null;
  readonly piles: Rect | null;
  /** Where the hero's and the villain's names and health stand, on a table with a side for each. */
  readonly sides: { readonly hero: Rect; readonly villain: Rect } | null;
  /** What the cards leave showing: the minions and the villain's health, and the hero's where there is room. */
  readonly inSight: readonly Rect[];
  readonly inSightIfRoom: readonly Rect[];
  /** Where the table's yellow box asks in the panel's place (`HeldHandInput.corner`). */
  readonly corner?: HeldHandInput["corner"];
  /** The row's scroll, kept by the Board across draws. */
  readonly scroll: HandScroll;
  /** Where each card lay in the hand before it was lifted; a card with none comes straight up. */
  readonly from: ReadonlyMap<InstanceId, Rect>;
  readonly still: boolean;
  /** The cards are drawn from a deck. */
  readonly draws?: boolean;
  /** The cards were scrolled: what is laid over them follows. */
  readonly moved: () => void;
}

export interface HeldHandDrawn {
  /** The window the cards scroll in; null where every one shows whole. */
  readonly row: Rect | null;
  /** Poses the lift as it is `elapsedMs` after it began; true once every card is in its place. */
  pose(elapsedMs: number): boolean;
  /** Where each card lies now, however far the row has been scrolled since it was drawn. */
  slots(): ReadonlyMap<InstanceId, Rect>;
}

interface Based {
  readonly box: Phaser.GameObjects.Container;
  readonly to: Rect;
  readonly from: Rect | null;
  /** Its back, lying over it until it has turned; null for one that does not turn. */
  readonly back: Phaser.GameObjects.Image | null;
  /** How long after the first card it sets off. */
  readonly delayMs: number;
}

/** Cards out of a pile leave it one after the other, and the last of a whole deck no later than this. */
const DEAL_GAP_MS = 60;
const DEAL_SPREAD_MS = 480;
/** Drawn from a deck they come slower, each seen leaving it. */
const DRAW_GAP_MS = 150;
const DRAW_SPREAD_MS = 1050;
const DRAW_MS = 460;

/** How long after the one before it each of `count` cards drawn from a deck leaves it. */
export const drawGapMs = (count: number): number => Math.min(DRAW_GAP_MS, DRAW_SPREAD_MS / Math.max(1, count - 1));

const easeOut = (t: number): number => 1 - (1 - t) ** 3;

export function drawHeldHand(ctx: BoardDrawContext, input: HeldHandDraw): HeldHandDrawn {
  const { scene } = ctx;
  const { cards, lift, scroll, viewport } = input;
  const captions = cards.some((card) => card.caption !== undefined);
  const held = heldHand({
    viewport,
    hero: input.hero,
    piles: input.piles,
    sides: input.sides,
    inSight: input.inSight,
    inSightIfRoom: input.inSightIfRoom,
    ...(input.corner ? { corner: input.corner } : {}),
    count: cards.length,
    captions,
    cardScale: ctx.cardScale,
    roomy: lift.source !== null,
    back: lift.back !== null,
  });
  const row = held.row;
  const last = held.cards.at(-1);
  if (row && last) scroll.measure(row, last.x + last.width);
  else scroll.release();
  const at = row ? scroll.scrollX : 0;

  // The gaps between the cards answer nothing on the table below; a drag that starts in one still scrolls the row.
  const words = captions ? HELD_CAPTION : 0;
  const withWords = (rect: Rect): Rect => ({ ...rect, height: rect.height + words });
  const block = withWords(around(row ? [row] : held.cards));
  const ground = scene.add.zone(block.x, block.y, block.width, block.height).setOrigin(0, 0);
  ground.setInteractive({ useHandCursor: lift.reveal !== undefined });
  // Facedown cards are one button as wide as the row shows, so none scrolled out of it answers over what lies there.
  if (lift.reveal) onTap(ground, lift.reveal, "foundReveal");
  if (row) bindDragSurface(scene, ground, scroll.drag, lift.reveal !== undefined);
  ctx.frame.raisedHand = around([block, held.panel]);
  ctx.frame.innerScroll.push(block, held.panel);

  const strip = scene.add.container(0, 0);
  const place = (scrollX: number): void => {
    // Facedown cards answer only by being turned over: nothing may read one by its place.
    if (lift.reveal) return;
    cards.forEach((card, index) => {
      const slot = held.cards[index]!;
      const rect = lies(slot, card, slot.x - scrollX);
      ctx.frame.hitRects.set(card.instanceId, rect);
      ctx.frame.focusRects.set(focusKey({ kind: "card", instanceId: card.instanceId }), rect);
    });
  };
  const gap = input.draws
    ? drawGapMs(cards.length)
    : Math.min(DEAL_GAP_MS, DEAL_SPREAD_MS / Math.max(1, cards.length - 1));
  const moving: Based[] = cards.map((card, index) => {
    const slot = held.cards[index]!;
    const whole = { ...slot, x: slot.x - at };
    const rect = lift.reveal ? whole : lies(slot, card, whole.x);
    const start = scene.children.list.length;
    const picked = input.picked.has(card.instanceId);
    const why = lift.blocked.get(card.instanceId);
    let back: Phaser.GameObjects.Image | null = null;
    if (lift.reveal) drawHeldCard(scene, ctx.art, rect, { name: "", art: card.turnsFrom ?? null }, null);
    else if (ctx.motion.isArriving(card.instanceId))
      // As in the fan (`board/hand.ts`): a card still flying in from the deck leaves its slot empty until it lands.
      ctx.frame.heldArriving.add(card.instanceId);
    else {
      const tag = picked ? (lift.tags?.get(card.instanceId) ?? lift.tag) : (why ?? null);
      drawHeldCard(scene, ctx.art, rect, card, tag, picked ? "picked" : "blocked");
      if (card.turnsFrom && !input.still)
        back = drawArt(scene, ctx.art.request(scene, card.turnsFrom), whole, { fit: "contain" });
      if (card.caption)
        drawCaption(scene, { ...whole, y: whole.y + whole.height + 2, height: words - 2 }, card.caption);
      ctx.makeTapTarget(
        // Down to the foot of the words, which stand under the whole slot, a sideways card's too.
        { ...rect, height: whole.y + whole.height + words - rect.y },
        card.instanceId,
        undefined,
        row ? scroll.drag : undefined,
        undefined,
        row ? withWords(row) : undefined,
      );
    }
    const box = scene.add.container(0, 0, scene.children.list.slice(start));
    strip.add(box);
    const from = input.from.get(card.instanceId) ?? null;
    return { box, to: rect, from, back, delayMs: card.turnsFrom || input.draws ? index * gap : 0 };
  });
  place(at);
  let clipped = row === null;
  /** Cuts the strip off at the row's ends, once. */
  const clip = (): void => {
    if (clipped || !row) return;
    clipped = true;
    for (const { box } of moving) box.setVisible(true);
    // Scrolled cards end at the row's ends, not over what stands beside it. Only sideways: the lift comes from below.
    const mask = scene.make.graphics({}, false);
    mask.fillStyle(0xffffff).fillRect(row.x, viewport.y, row.width, viewport.height);
    ctx.frame.masks.push(mask);
    setMask(strip, mask, "world");
  };
  // Cards that come from beside the row are cut only once they lie in it, and the ones past its end come with it.
  const reaches = (rect: Rect): boolean => row !== null && rect.x < row.x + row.width && rect.x + rect.width > row.x;
  if (row && !input.still && moving.some(({ from }) => from && !reaches(from)))
    for (const { box, to } of moving) box.setVisible(reaches(to));
  else clip();

  if (input.corner) {
    addPressShield(scene, held.panel);
    paintYellowBox(scene.add.graphics(), held.panel);
  } else drawHeldPanel(scene, held.panel);
  drawHeldAnswers(
    {
      scene,
      art: ctx.art,
      button: (made) => ctx.frame.buttons.push(made),
      hint: (made, ids) => void (ctx.glyphsFit && ctx.hints.button(made, ids, input.corner ? "paper" : "ink")),
      commitHint: (made, idsNow) => void (ctx.glyphsFit && ctx.hints.button(made, ["activate"], "ink", { idsNow })),
      hover: (cardId, rect) => ctx.frame.cardHovers.set(hoverSlotOf(cardId, "heldSource"), rect),
      backRect: (rect) => ctx.frame.focusRects.set("handBack", rect),
    },
    held.panel,
    input,
  );

  if (row) {
    const style = { ...textStyle({ ...typeRole.label, size: 26 }, surface.paper.hex), fontStyle: "bold" };
    const chevron = (x: number, glyph: string): Phaser.GameObjects.Text =>
      scene.add
        .text(x, row.y + row.height / 2, glyph, style)
        .setOrigin(0.5)
        .setStroke("#000000", 6);
    const back = chevron(row.x + 9, "‹");
    const more = chevron(row.x + row.width - 9, "›");
    const hint = (scrollX: number): void => {
      back.setVisible(scrollX > 0.5);
      more.setVisible(scrollX < scroll.maxScroll - 0.5);
    };
    hint(at);
    scroll.attach((scrollX) => {
      clip();
      strip.setX(at - scrollX);
      place(scrollX);
      hint(scrollX);
      input.moved();
    });
  }

  const duration = input.still ? SETUP_TIMING.fade : input.draws ? DRAW_MS : LIFT_MS;
  let posedAt = Infinity;
  /** Where a card is on its way, which is where it goes on from when the question is answered before it lands. */
  const lieOf = ({ to, from, delayMs }: Based): Rect => {
    const eased = easeOut(Math.min(1, Math.max(0, (posedAt - delayMs) / duration)));
    if (input.still || !from || eased === 1) return to;
    const between = (a: number, b: number): number => a + (b - a) * eased;
    return {
      x: between(from.x, to.x),
      y: between(from.y, to.y),
      width: between(from.width, to.width),
      height: between(from.height, to.height),
    };
  };
  return {
    row,
    slots() {
      const moved = row ? scroll.scrollX - at : 0;
      const lies = moving.map(lieOf);
      return new Map(cards.map(({ instanceId }, k) => [instanceId, { ...lies[k]!, x: lies[k]!.x - moved }]));
    },
    pose(elapsedMs) {
      posedAt = elapsedMs;
      let done = true;
      for (const { box, to, from, back, delayMs } of moving) {
        const t = Math.min(1, Math.max(0, (elapsedMs - (input.still ? 0 : delayMs)) / duration));
        const eased = easeOut(t);
        if (t < 1) done = false;
        if (!box.active) continue;
        // Turned over halfway: narrowed to its edge, with the back in front until then.
        const turn = back ? Math.abs(Math.cos(Math.PI * eased)) : 1;
        back?.setVisible(eased < 0.5);
        if (input.still) {
          box.setAlpha(t);
          continue;
        }
        if (!from) {
          box.setAlpha(eased);
          continue;
        }
        // Grown and carried about its own middle, from the middle of where it lay.
        const scale = from.width / to.width + (1 - from.width / to.width) * eased;
        const cx = to.x + to.width / 2;
        const cy = to.y + to.height / 2;
        const x = from.x + from.width / 2 + (cx - from.x - from.width / 2) * eased;
        const y = from.y + from.height / 2 + (cy - from.y - from.height / 2) * eased;
        box.setScale(scale * turn, scale).setPosition(x - scale * turn * cx, y - scale * cy);
      }
      if (done) clip();
      return done;
    },
  };
}

/** What is written under a card, on a band of its own over the table. */
function drawCaption(scene: Phaser.Scene, rect: Rect, lines: readonly string[]): void {
  scene.add.graphics().fillStyle(surface.ink.hex, 0.92).fillRect(rect.x, rect.y, rect.width, rect.height);
  const words = scene.add
    .text(rect.x + rect.width / 2, rect.y + rect.height / 2, lines.join("\n"), {
      ...textStyle(typeRole.label, surface.paper.hex),
      align: "center",
    })
    .setLetterSpacing(0)
    .setOrigin(0.5);
  fitWrapped(words, rect.width - 6, 3, typeRole.label.size);
}

/** The box around `rects`. */
function around(rects: readonly Rect[]): Rect {
  const x = Math.min(...rects.map((rect) => rect.x));
  const y = Math.min(...rects.map((rect) => rect.y));
  const right = Math.max(...rects.map((rect) => rect.x + rect.width));
  const bottom = Math.max(...rects.map((rect) => rect.y + rect.height));
  return { x, y, width: right - x, height: bottom - y };
}

/**
 * As much of the asking card's text as `room` holds, the part that asks first (`askingText`, as the compact decision
 * sheet cuts it). With `whole`, a text whose asking part does not all fit is left out instead of cut short.
 */
function drawCardText(
  scene: Phaser.Scene,
  room: Rect,
  source: Pick<NonNullable<HandLift["source"]>, "text" | "stem">,
  whole: boolean,
  ink: number,
): void {
  if (!source.text) return;
  const probe = scene.add.text(0, 0, "Ag", textStyle(typeRole.body, ink)).setVisible(false);
  const one = probe.height;
  const step = probe.setText("Ag\nAg").height - one;
  probe.setWordWrapWidth(room.width);
  const lines = room.height < one ? 0 : 1 + Math.floor((room.height - one) / step);
  const linesOf = (text: string): number => probe.getWrappedText(text).length;
  const fits = lines > 0 && (!whole || linesOf(askingText(source.text, lines, linesOf, source.stem)) <= lines);
  const words = fits ? cardWords(source.text, lines, linesOf, source.stem) : "";
  probe.destroy();
  if (!fits) return;
  scene.add
    .text(room.x, room.y, words, textStyle(typeRole.body, ink))
    .setAlpha(ink === surface.paper.hex ? 0.8 : 1)
    .setWordWrapWidth(room.width)
    .setMaxLines(lines);
}

/** The asking card's picture: a press reads it, and a resting mouse shows it large. */
function drawSource(host: AnswersHost, rect: Rect, source: NonNullable<HandLift["source"]>): void {
  const { scene } = host;
  drawHeldCard(scene, host.art, rect, source, null);
  const zone = scene.add.zone(rect.x, rect.y, rect.width, rect.height).setOrigin(0, 0);
  onTap(zone.setInteractive({ useHandCursor: true }), source.inspect, "heldSource");
  const hovered = { ...rect, cardId: source.cardId, ...(source.face ? { face: source.face } : {}) };
  host.hover(source.cardId, hovered);
  source.placed(rect);
}

/** What the panel's words and answers are drawn on. */
export interface AnswersHost {
  readonly scene: Phaser.Scene;
  readonly art: CardArt;
  readonly button: (made: McButton) => void;
  /** Hangs the pad's glyph on a button, where glyphs fit. */
  readonly hint: (made: McButton, ids: typeof DECLINE_GLYPH_IDS) => void;
  /** The forward button's glyph, which comes and goes with the focus. */
  readonly commitHint?: (made: McButton, glyph: NonNullable<HandLift["confirm"]["glyph"]>) => void;
  /** The asking card's picture, for the mouse's popover. */
  readonly hover: (cardId: string, rect: Rect & { readonly cardId: string; readonly face?: CardFace }) => void;
  readonly backRect: (rect: Rect) => void;
}

export function drawHeldAnswers(
  host: AnswersHost,
  panel: Rect,
  input: Pick<HeldHandDraw, "title" | "lead" | "words" | "refused" | "lift" | "viewport" | "corner">,
): void {
  const { scene } = host;
  const { lift } = input;
  // Dark words on the table's yellow box, light ones on the ink panel.
  const ink = input.corner ? surface.inkOnHue.hex : surface.paper.hex;
  const at = heldButtons(panel, input.viewport, {
    decline: lift.decline !== null,
    back: lift.back !== null,
    source: lift.source !== null,
    peek: lift.peek !== null,
    corner: input.corner !== undefined,
  });
  if (lift.source && at.source) drawSource(host, at.source, lift.source);
  const title = scene.add.text(at.title.x, at.title.y, input.title, textStyle(typeRole.barTitle, ink));
  // A short panel's title keeps one full-size line where it fits, and wraps smaller only where it does not.
  const short = at.titleLines > 1 && at.title.height < PHONE_TITLE_TALL;
  if (short) title.setFontSize(PHONE_TITLE_SIZE);
  if (at.titleLines > 1 && !(short && title.width <= at.title.width))
    fitWrapped(title, at.title.width, at.titleLines, Math.floor(at.title.height / at.titleLines) - 2);
  else
    fitText(
      title,
      at.title.width,
      short || at.title.height <= PHONE_TITLE_ROOM ? PHONE_TITLE_SIZE : typeRole.barTitle.size,
    );
  let { y } = at.words;
  let lines = at.wordLines;
  const lead = input.refused ? null : (input.lead ?? null);
  if (lead) {
    const bold = scene.add.text(at.words.x, y, lead, textStyle(typeRole.rowTitle, ink));
    fitText(bold, at.words.width, typeRole.rowTitle.size);
    y += bold.height + 2;
    lines -= 1;
  }
  // One line of room holds the instruction alone.
  const said = input.refused ?? (lines > 0 ? input.words : "");
  const words = scene.add.text(
    at.words.x,
    y,
    said,
    textStyle(
      input.corner ? { ...typeRole.body, weight: 700 } : typeRole.body,
      input.refused && !input.corner ? signal.caution.hex : ink,
    ),
  );
  if (lines <= 1) fitText(words, at.words.width, typeRole.body.size);
  else fitWrapped(words, at.words.width, lines, typeRole.body.size);
  if (lift.source) {
    // In what the words leave over the drawn answers: nothing on the panel moves or gives way for it. The words
    // press nothing, so they may lie where an answer's press area reaches past its button.
    const top = words.y + words.displayHeight + 1;
    const buttons = Math.min(at.confirm.y, at.decline?.y ?? at.confirm.y);
    const room = { ...at.cardText, y: top, height: buttons - 2 - top };
    const sideways = !input.corner && isPhoneSetup(input.viewport) && input.viewport.width > input.viewport.height;
    drawCardText(scene, room, lift.source, sideways, ink);
  }

  const button = (
    rect: Rect,
    kind: "primary" | "quiet" | "onInk",
    label: string,
    onClick: () => void,
    press: Rect | null,
    enabled = true,
  ): McButton => {
    const made = new McButton(scene, {
      kind,
      label,
      type: kind === "onInk" ? typeRole.label : typeRole.barTitle,
      rect,
      ...(press ? { hit: press } : {}),
      ...(input.corner ? { tint: kind === "primary" && enabled ? YELLOW_TINT.filled : YELLOW_TINT.outlined } : {}),
      enabled,
      onClick,
    });
    host.button(made);
    return made;
  };
  const { confirm } = lift;
  const go = button(at.confirm, "primary", confirm.label, confirm.onClick, at.press.confirm, confirm.enabled);
  if (confirm.glyph) host.commitHint?.(go, confirm.glyph);
  if (lift.decline && at.decline) {
    const decline = button(at.decline, "quiet", lift.decline.label, lift.decline.onClick, at.press.decline);
    host.hint(decline, DECLINE_GLYPH_IDS);
  }
  if (lift.back && at.back) {
    const back = button(at.back, "onInk", lift.back.label, lift.back.onClick, at.press.back);
    host.hint(back, BACK_OUT_GLYPH_IDS);
    host.backRect(at.back);
  }
  if (lift.peek && at.peek) {
    const peek = button(at.peek, "onInk", lift.peek.label, lift.peek.onClick, at.press.peek);
    host.hint(peek, ["peek"]);
  }
  lift.placed({ confirm: lift.confirm.enabled ? at.confirm : null, decline: at.decline });
}
