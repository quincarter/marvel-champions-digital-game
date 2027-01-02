/**
 * The player's hand: the row of cards, its scroll on the small-screen board, and each
 * card's face — a scan, or the generated fallback.
 */

import { drawHandResources } from "./hand-resources.js";
import { countChipText } from "../../view/gift-count.js";
import { handTagWord, noTargetTag, unpayableTag, type HandTag } from "../../view/hand-reason.js";
import { hopCard } from "./refusal-note.js";
import { teamUpTagFor, type TeamUpRole } from "../../view/team-up-model.js";
import type Phaser from "phaser";
import type { ResourceIconType } from "@mc/content";
import { cardOf, type GameState, type InstanceId } from "@mc/engine";
import { CARD_BACKS, artFor } from "../../art/art-source.js";
import { t } from "../../i18n/translate.js";
import { drawArt, type CardArt } from "../../art/card-art.js";
import { appSession } from "../../session.js";
import { accent, hit, ink, minType, signal, surface, typeRole } from "../../tokens.js";
import { caseOf, cssOf, textStyle } from "../../ui/theme.js";
import { zonesHintFits } from "../../view/glyph-placement.js";
import { addPressShield } from "../../ui/press-shield.js";
import { McButton, McSelectionRing, fitText, fitTight, fitWrapped, label } from "../../ui/widgets.js";
import { sortChipAt } from "../../view/play-area-header.js";
import { faceOf, resourceIconList, type BoardModel, type HandCardView } from "../../view/board-model.js";
import type { DiscardChoiceView } from "../../view/discard-choice-model.js";
import { FORCED_ACTION_CODE } from "../../view/forced-actions.js";
import type { IllegalReason } from "../../view/highlights.js";
import { DEFENSE_LOCKOUT_TAG, isDefenseBarMessage } from "../../view/defense-lockout.js";
import { handRow, type HandRowLayout } from "../../view/hand-row.js";
import { handSink, looseFan, PACKED_STRIP, partFan, tagLie } from "../../view/loose-hand.js";
import { clipFan, drawFan } from "./loose/hand-fan.js";
import type { VillainHandTagKind } from "../../view/villain-hand-tags.js";
import { isShortTable, rectsOverlap, type PromptRect, type Rect } from "../../view/layout.js";
import { HAND_RISE, payFlanks, paysOnTable, type PayRoom } from "../../view/pay-on-table.js";
import { BAR_ROW } from "../../view/payment-bar-layout.js";
import { addBarStop } from "./bar-stops.js";
import {
  isCompactTag,
  severalWaysCards,
  sourceTagText,
  spentTagText,
  tileCardOf,
  type PaymentSourceView,
  type PaymentView,
  wayOf,
  payerKey,
} from "../../view/payment-model.js";
import type { BoardDrawContext } from "./context.js";
import {
  SOURCE_BAR_NOTE,
  drawAllianceHelpBar,
  drawAbilityBar,
  destinationQuestionRow,
  drawDestinationBar,
  drawFormBar,
  drawPlayConfirmBar,
  drawSourceBar,
  drawThwartStatBar,
  drawWarningBox,
} from "./controller-bar.js";
import { COST_HELP_NOTE_ROW, costChoiceBarHeight, drawCostChoiceBar, drawCostHelpBar } from "./cost-choice-bar.js";
import { drawDiscardBar } from "./discard-bar.js";
import { drawHandTagLayer, fitHandTag } from "./hand-tags.js";
import { rowsRise } from "./payer-row.js";
import { costPicture, drawPaymentBar, drawPaymentBox, drawPaymentFoot } from "./payment-bar.js";
import { drawPromptBox } from "./prompt-box.js";
import { drawMyPiles } from "./piles.js";
import { focusKey } from "./selection.js";
import {
  RESOURCE_LETTER,
  iconFontReady,
  resourceFill,
  resourceGlyph,
  resourceGlyphSpec,
  resourceInk,
} from "../../view/resource-glyphs.js";
import { setMask } from "../../ui/rex.js";
import { bindDragSurface } from "../../ui/hold-target.js";
import { addTapTarget } from "./tap-target.js";

import type { HandScroll } from "../../view/hand-scroll.js";
import { fillCardShape, strokeCardShape, paintCardPanel } from "../../ui/card-frame.js";
export { HandScroll } from "../../view/hand-scroll.js";

/** The hand's caption row height. */
const HAND_CAPTION_HEIGHT = 20;

/**
 * The hand row. On the small-screen board (`Board - Phone`) a crowded hand scrolls
 * instead of shrinking below a readable size: every card at full size, the row
 * dragged or wheeled sideways (PLAN.md Phase 4, "the phone hand crowds at six
 * cards"). The long table never crowds this badly at any realistic hand size,
 * so it keeps the older shrink-and-overlap row (`cardRow`'s default).
 *
 * The small-screen row is one masked container, and a scroll only moves it
 * (`HandScroll#attach`): the cards are clipped to `cardArea`, so they slide
 * under the pile column and the payment strip rather than across them, and the
 * board is not rebuilt once per pointer move.
 */
/** A mode bar: 44px controls with 4px above and below (`hit.target` is the floor for anything tapped). */
const BAR_HEIGHT = BAR_ROW;
/** Below this much height under a bar there is no room for a card or a pile: the hand row is left out (#1608). */
const MIN_HAND_ROW = 40;
/** Above a fan's middle card, for the tags hung over its top edge. */
const FAN_HEADROOM = 4;
/**
 * A fan's caption, Sort button and zone keys stand in a column of their own left of the cards: a card picked out stands
 * higher than the hand zone, so nothing above the row is clear of it. The cards get the caption row's height back.
 */
const FAN_COLUMN = 96;
/** On a phone the cards need that width more: the button says what it does and not the order it is in. */
const PHONE_COLUMN = 52;
const isPhoneHand = ({ formFactor }: BoardDrawContext): boolean =>
  formFactor === "phone" || formFactor === "phoneLandscape";
/**
 * A phone's hand this low keeps its cards near their usual size and shows their names: over a villain phase docked right
 * under it, their feet run behind that.
 */
const LOW_HAND = 74;
const LOW_FAN = 92;
const LEAST_SORT = 24;
/**
 * On a short table a fanned card lies this share of the hand's height under its top: picked out it then stands whole on
 * the screen's foot, and still under the mats, whose lowest cards show their health there.
 */
const SHORT_RISE = 0.27;
const isLowHand = (ctx: BoardDrawContext, rect: Rect): boolean => isPhoneHand(ctx) && rect.height < LOW_HAND;
/** The lowest hand whose column has room for the order it shows and the keys under it. */
const FULL_COLUMN = 100;
/** The narrowest hand that still gives up a column to its caption. */
const CAPTIONED_HAND = 180;
const fanColumn = (ctx: BoardDrawContext): number => (isPhoneHand(ctx) ? PHONE_COLUMN : FAN_COLUMN);

/** The fanned card each hand last scrolled into view for focus. */
const revealedFor = new WeakMap<HandScroll, InstanceId | null>();

/**
 * `foot`: the box is a phone's, over the buttons under the hand. The cards then stand on it at their full height, and
 * the ones that can pay glow where they lie.
 */
export function drawHand(
  ctx: BoardDrawContext,
  zone: Rect,
  model: BoardModel,
  prompt?: PromptRect,
  foot = false,
): void {
  const later: Later = {};
  drawHandZone(ctx, zone, model, later, prompt, foot && !formsBesideHand(ctx, zone));
  if (!later.ask) return;
  // A box of the layout's own is drawn over the hand's cards: a long question may spread over them.
  later.ask();
  // What the box lies over is no stop for the keyboard or a pad until it closes. A target's box is drawn after the
  // table, at the rect it has claimed here.
  const box = ctx.frame.promptBox;
  const sort = focusKey({ kind: "handSort" });
  const at = ctx.frame.focusRects.get(sort);
  if (box && at && rectsOverlap(box, at)) ctx.frame.focusRects.delete(sort);
  // Key glyphs are drawn over everything, so one the box lies over is not drawn at all.
  later.zonesHint?.(box);
}

/** On a wide screen "Which form?" takes only the end of the foot: the hand stays, as under a larger screen's box. */
const formsBesideHand = ({ frame }: BoardDrawContext, zone: Rect): boolean =>
  frame.formBox !== null && frame.formBox.layout.box.x > zone.x + zone.width / 2;

/** What the hand's zone leaves to be drawn once its cards are, where the layout has a prompt box. */
interface Later {
  ask?: () => void;
  zonesHint?: (box: Rect | null) => void;
}

function drawHandZone(
  ctx: BoardDrawContext,
  zone: Rect,
  model: BoardModel,
  later: Later,
  prompt: Rect | undefined,
  foot: boolean,
): void {
  let rect = zone;
  const { scene, hand, smallScreen } = ctx;
  // A loose-cards table has no ground under the hand: the table's own shows.
  if (!ctx.looseCards)
    scene.add.graphics().fillStyle(surface.ink.hex, 1).fillRect(rect.x, rect.y, rect.width, rect.height);

  // While paying, or choosing a discard cost, the caption line gives way to
  // that mode's bar: the hand is the instrument of the decision, so the count
  // belongs directly over it. The two modes are mutually exclusive — only one
  // `Selection` is ever open at a time (`board/selection.ts`).
  const handAsk =
    ctx.handAsk?.hand && (foot || ctx.handAsk.hand.payment) ? { ...ctx.handAsk, hand: ctx.handAsk.hand } : null;
  const payment = handAsk?.hand.payment ?? ctx.controller.paymentView();
  const costDiscard = handAsk ? null : ctx.controller.discardChoiceView();
  const discard: HandPick | null = payment
    ? null
    : handAsk
      ? { source: null, picked: handAsk.hand.picked, candidates: handAsk.cards, helperCards: [], mark: "check" }
      : costDiscard;
  const playConfirmation = ctx.controller.playConfirmation();
  const allianceHelp = ctx.controller.allianceHelpView();
  const costChoice = ctx.controller.costChoiceView();
  const costHelp = ctx.controller.costHelpView();
  const sourceChoice = ctx.controller.sourceChoice();
  const formChoice = ctx.controller.formChoice();
  const abilityChoice = ctx.controller.abilityChoice();
  const handUseChoice = ctx.controller.handUseChoice();
  const destinationChoice = ctx.controller.destinationChoice();
  const thwartStatChoice = ctx.controller.thwartStatChoice();
  const warning = ctx.controller.warning();
  let top = rect.y + HAND_CAPTION_HEIGHT;
  let sortButton: { readonly rect: Rect; readonly container: Phaser.GameObjects.Container } | null = null;
  // A mode asks in the layout's prompt box, or in a strip `height` tall over the hand, which then starts under it.
  const tone = prompt ? "box" : "strip";
  let stripUp = false;
  let boxUp = false;
  // The words and the buttons stand at the hand's two sides, and it stays where it is.
  let flanked = false;
  const shields: Phaser.GameObjects.Zone[] = [];
  // On a phone's table of loose cards the strip stands on the hand, over the foot of the table: the cards are what it
  // asks for, and they keep their height.
  const short = foot && isShortTable(scene.scale.gameSize);
  const raised = ctx.looseCards === true && (isPhoneHand(ctx) || short);
  const bar = (height: number): Rect => {
    if (prompt) {
      boxUp = foot;
      return prompt;
    }
    stripUp = true;
    top = raised ? rect.y + 4 : rect.y + height + 4;
    const at = { x: rect.x, y: raised ? rect.y - height : rect.y, width: rect.width, height };
    // Made before the strip's own buttons, so it lies under them: a press on its words reaches no card below.
    shields.push(addPressShield(scene, at));
    return (ctx.frame.askStrip = at);
  };
  const ask = (): void => {
    if (warning) {
      drawWarningBox(ctx, bar(BAR_HEIGHT), warning);
    } else if (thwartStatChoice) {
      drawThwartStatBar(ctx, bar(BAR_HEIGHT), thwartStatChoice, tone);
    } else if (sourceChoice && foot) {
      // The Board asks it on the table, as it does a target (`BoardScene#drawTargetingPanel`).
      ctx.frame.promptBox = prompt ?? null;
    } else if (sourceChoice) {
      drawSourceBar(ctx, bar(hit.target + SOURCE_BAR_NOTE), sourceChoice, tone);
    } else if (formChoice) {
      drawFormBar(ctx, bar(BAR_HEIGHT), formChoice, tone);
    } else if (abilityChoice) {
      const pick = (index: number): void => {
        const option = abilityChoice.options[index];
        if (option) void ctx.controller.chooseEventAbility(option.abilityId);
      };
      drawAbilityBar(ctx, bar(BAR_HEIGHT), abilityChoice, pick, tone);
    } else if (handUseChoice) {
      const pick = (index: number): void => void ctx.controller.chooseHandUse(index);
      drawAbilityBar(ctx, bar(BAR_HEIGHT), handUseChoice, pick, tone);
    } else if (destinationChoice) {
      // On a narrow bar the question gets its own line above the buttons, so the bar is that much taller.
      drawDestinationBar(ctx, bar(BAR_HEIGHT + destinationQuestionRow(rect.width)), destinationChoice, tone);
    } else if (playConfirmation) {
      drawPlayConfirmBar(ctx, bar(BAR_HEIGHT), playConfirmation, tone);
    } else if (allianceHelp) {
      drawAllianceHelpBar(ctx, bar(BAR_HEIGHT), allianceHelp, tone);
    } else if (costHelp) {
      const note = costHelp.unavailable.length > 0 ? COST_HELP_NOTE_ROW : 0;
      drawCostHelpBar(ctx, bar(BAR_HEIGHT + note), costHelp, tone);
    } else if (costChoice) {
      // Taller when its counts stack under the question or wrap onto more rows (a narrow phone, many counters).
      // The bar keeps a hand row's room under it where more columns can (a 768-tall screen); a portrait phone gives it up.
      const height = prompt
        ? 0
        : costChoiceBarHeight(
            scene,
            rect.width,
            raised ? rect.height : rect.height - MIN_HAND_ROW - 12,
            rect.height,
            costChoice,
          );
      drawCostChoiceBar(ctx, bar(height), costChoice, tone);
    } else if (payment) {
      const flanks = foot ? payFlanks(rect, ctx.table, ctx.sidesFoot) : null;
      if (flanks) {
        flanked = boxUp = true;
        drawPaymentFoot(ctx, flanks.words, payment, handAsk, flanks.buttons);
      } else if (foot && prompt) drawPaymentFoot(ctx, bar(BAR_HEIGHT), payment, handAsk);
      else if (handAsk) drawPaymentBox(ctx, bar(BAR_HEIGHT), payment, handAsk);
      else drawPaymentBar(ctx, bar(BAR_HEIGHT), payment, tone);
    } else if (handAsk) {
      drawPromptBox(ctx, bar(BAR_HEIGHT), {
        title: handAsk.hand.title,
        lines: [{ text: handAsk.question }],
        ...handAsk.buttons,
        beside: true,
        ...costPicture(ctx, handAsk.hand.source),
      });
    } else if (costDiscard) {
      drawDiscardBar(ctx, bar(BAR_HEIGHT), costDiscard, tone, foot);
    } else if (prompt && ctx.controller.selection.kind === "targeting") {
      // The Board draws it once every card is placed; the box's ground is claimed now, for what is drawn before then.
      ctx.frame.promptBox = prompt;
    }
  };
  // A phone's box raises the hand over it, so it is drawn first; a larger screen's lies over the cards.
  if (prompt && !foot) later.ask = ask;
  else ask();
  // A strip may have grown upward as it was drawn.
  const asked = ctx.frame.askStrip;
  for (const shield of asked ? shields : []) {
    shield.setPosition(asked!.x, asked!.y).setSize(asked!.width, asked!.height);
    shield.input?.hitArea.setSize(asked!.width, asked!.height);
  }
  const handRest = rect.y;
  if (boxUp && !flanked) {
    const under = rect.y + rect.height - (ctx.frame.promptBox?.y ?? rect.y + rect.height);
    // The cards are what a payment asks for. Any other question that needs their room has it.
    if (!payment && !discard && under > rect.height / 2) {
      hand.release();
      return;
    }
    rect = { ...rect, y: rect.y - Math.max(0, under) };
    ctx.frame.raisedHand = rect;
  }
  // Shown in the row: what the box and the table do not.
  const lit = ctx.looseCards === true;
  const pressable: PayRoom = {
    rectOf: (source) => ctx.frame.focusRects.get(focusKey({ kind: "card", instanceId: source.instanceId })),
    scrolls: (source) => ctx.scrollsAway?.(source.instanceId) ?? false,
    top: ctx.zones.chrome.y + ctx.zones.chrome.height,
    handRest: boxUp && !flanked ? handRest : Infinity,
    handTop: rect.y,
    handRise: HAND_RISE + (payment && prompt ? rowsRise(prompt, payment) : 0),
  };
  const sources = payment?.tableSources.filter(
    (source) =>
      !(lit && (ctx.frame.paysInRow.has(source.instanceId) || paysOnTable(source, payment.tableSources, pressable))),
  );
  const subjectTile = payment && !lit && payment.subject !== null && !payment.subjectInHand ? payment.subject : null;
  const tableTiles = sources ? sources.length + (subjectTile ? 1 : 0) : (discard?.helperCards.length ?? 0);
  // Nothing over the hand: a loose-cards table puts the caption beside the cards then, unless tiles need its room.
  const column = ctx.looseCards && !stripUp && !boxUp;
  // Between a lesson's guide and an open log the cards need all the hand's width.
  const captioned = column && tableTiles === 0 && rect.width >= CAPTIONED_HAND;
  if (boxUp) top = rect.y;
  else if (column) {
    top = rect.y;
    if (captioned) drawHandColumn(ctx, rect, model, short || rect.height < FULL_COLUMN, prompt && !foot ? later : null);
  } else if (!stripUp) {
    const caption = label(
      scene,
      rect.x + 10,
      rect.y + 4,
      // The deck and discard counts moved onto the piles themselves (`piles.ts`).
      // `handLimit` is the real hand; the strip can also carry cards played "as if in your hand" (`HandCardView.from`).
      // The hand size beside it, so a hand already at a small hand size (Iron Man's 1) reads as full (#150).
      model.handHidden
        ? t(model.handHiddenByPeril ? "hand.hiddenPeril" : "hand.hidden", { count: model.handLimit })
        : t("board.hand.caption", { limit: model.handLimit, size: model.myHandSize }),
      typeRole.label,
      surface.paper.hex,
      ink.label,
    );
    // The Sort button at the caption row's right end (#1584), with two cards or more to sort.
    const sortRight = rect.x + rect.width - 10;
    sortButton = model.handHidden
      ? null
      : drawHandSort(ctx, rect, top, sortRight, caption.x + caption.width, model.handLimit);
    const sortChip = sortButton?.rect ?? null;
    const right = sortChip ? sortChip.x - 8 : sortRight;
    // A Forced Action still owed: End turn waits for it, and the caption row says which card (words, in caution yellow).
    const endTurn = ctx.marks?.basics.find((basic) => basic.action === "endTurn");
    // (The small-screen phone board puts the reason on the End turn button itself.)
    let noteLeft: number | null = sortChip ? right : null;
    if (!smallScreen && endTurn?.code === FORCED_ACTION_CODE && endTurn.reason) {
      // A long list steps down to fit the room left of the pile column, never over the hand's own tags.
      const note = scene.add
        .text(right, rect.y + 3, endTurn.reason, textStyle(typeRole.label, signal.caution.hex))
        .setOrigin(1, 0)
        .setMaxLines(1);
      fitText(note, Math.min(rect.width * 0.6, 520), typeRole.label.size);
      noteLeft = note.x - note.displayWidth;
    }
    // "[ ] Zones" beside the caption: the keys (or LB RB) that jump between zones. Desktop and tablet landscape only,
    // and not when the owed-Forced-Action note above would run into it.
    const zonesX = caption.x + caption.width + 12;
    if (ctx.glyphsFit && zonesHintFits(zonesX, noteLeft, appSession().settings.glyphSize)) {
      // The word sits after the glyph's full width and stays put as the glyph closes: nothing shifts.
      const word = label(scene, 0, 0, t("board.hand.zones"), typeRole.label, surface.paper.hex, ink.label).setOrigin(
        0,
        0.5,
      );
      ctx.hints.inline(zonesX, rect.y + 4 + caption.height / 2, ["zonePrevious", "zoneNext"], 14, { word });
    }
  }

  const left = boxUp ? 2 : captioned ? fanColumn(ctx) + (isPhoneHand(ctx) ? 2 : 8) : 10;
  const inner: Rect = {
    x: rect.x + left,
    y: top,
    width: rect.width - left - (boxUp || (column && isPhoneHand(ctx)) ? 2 : 10),
    height: rect.y + rect.height - top - 8,
  };
  if (model.handHidden) {
    drawHiddenHand(ctx, inner, model, smallScreen);
    return;
  }
  // A bar that takes the whole hand area (the either/or choices in a grid on a small phone, #1608) leaves no room for a
  // card: the row is left out rather than drawn squeezed under the bar, its piles over the bar's buttons. It is back
  // as soon as the choice is made and the bar is one row again. The last draw's row is released, so a coasting flick or
  // a wheel scroll does not move what this redraw destroyed. The payment and discard bars always keep the row: its
  // cards are what they pay with.
  if (costChoice && inner.height < MIN_HAND_ROW) {
    hand.release();
    return;
  }
  const fan: false | "expanded" = smallScreen ? "expanded" : false;
  // Where the table has its own place for the piles (`ctx.myPiles`), they are drawn there with the table's zones.
  const piles = ctx.myPiles ? "none" : smallScreen ? "stacked" : "flank";
  // Flat while cards from the table stand in the row with it.
  const fanned = (column || boxUp) && tableTiles === 0;
  const row = handRow(inner, {
    handCount: fanned ? 0 : model.hand.length,
    tableTiles,
    fan,
    piles,
    landscape: model.hand.map((card) => card.landscape),
    evenTiles: prompt !== undefined,
  });
  // The fan's foot runs off the screen's own edge, never onto buttons under the hand.
  // While it pays, a card's resources at its foot have to show.
  const hang = fanned && !flanked && rect.y + rect.height >= scene.scale.gameSize.height - 24;
  const handFoot = rect.y + rect.height;
  // With no row of buttons under it, the villain phase's panel is: opaque, over this scene and its presses.
  const docked = fanned && !flanked && !hang && isLowHand(ctx, rect) && ctx.zones.actionBar?.height === 0;
  const bottom = hang ? scene.scale.gameSize.height : docked ? rect.y + LOW_FAN : handFoot - 4;
  const fanTop = top + FAN_HEADROOM + (hang && short ? rect.height * SHORT_RISE : 0);
  const fanCards = fanned
    ? looseFan(
        { x: row.cardArea.x, y: fanTop, width: row.cardArea.width, height: bottom - fanTop },
        {
          count: model.hand.length,
          landscape: model.hand.map((card) => card.landscape),
          scroll: smallScreen,
          hang,
          sink: handSink(rect.height, ctx.standardZones.hand?.height ?? rect.height, ctx.cardScale),
          ...(boxUp ? { strip: hit.target } : {}),
        },
      )
    : null;
  const slots = fanCards ?? row.slots;
  // The small-screen hand's whole strip takes a sideways drag once it scrolls, not only its cards: a finger that starts
  // in a gap or above a short card still scrolls the hand. Made before the cards and table tiles, so each keeps its own
  // press.
  const dragSurface =
    smallScreen || fanCards
      ? scene.add.zone(row.cardArea.x, top, row.cardArea.width, rect.y + rect.height - top).setOrigin(0, 0)
      : null;
  if (payment && lit) glowOnTable(ctx, payment, sources ?? []);
  if (payment && sources) drawPaymentTable(ctx, row, subjectTile, sources, severalWaysCards(payment), lit);
  else if (discard && discard.helperCards.length > 0) drawHelperDiscardTable(ctx, row, discard);

  const focusedId = fanCards ? ctx.focusedAmong(model.hand.map((card) => card.instanceId)) : null;
  const focused = model.hand.findIndex((card) => card.instanceId === focusedId);
  // The card a turn begins on lies in the fan until the player moves.
  const lifted = focused >= 0 && !ctx.handResting ? focused : null;
  const flat = slots.map((slot) => slot.x);
  const parts = fanCards?.map((_, up) =>
    partFan(fanCards, up, row.cardArea, { scroll: smallScreen, ...(boxUp ? { strip: hit.target } : {}) }),
  );
  const standing = (lifted === null ? null : parts?.[lifted]) ?? flat;
  /** How much of a fanned card is left of the next one, whichever other card is picked out. */
  const seenOf = (index: number): number =>
    Math.min(
      slots[index]!.width,
      ...[flat, ...(parts ?? [])]
        .filter((_, i) => i - 1 !== index)
        .map((xs) => (xs[index + 1] ?? Infinity) - xs[index]!),
    );
  const rowRight = slots.reduce((max, slot, i) => Math.max(max, standing[i]! + slot.width), row.cardArea.x);
  // A tilted card at the end reaches a little past its slot.
  hand.measure(row.cardArea, fanCards && rowRight > row.cardArea.x + row.cardArea.width ? rowRight + 12 : rowRight);
  if (dragSurface && hand.canScroll) {
    dragSurface.setInteractive();
    bindDragSurface(scene, dragSurface, hand.drag);
  }

  // A step of the order slides each card from where it was drawn to its new slot (#1584), in the row's own x before its
  // scroll, as the play area's do (`view/play-area-shuffle.ts`); its rects follow the card as it is drawn.
  const now = scene.time.now;
  const places = new Map<string, number>();
  model.hand.forEach((card, index) => {
    const slot = slots[index];
    if (slot) places.set(card.instanceId, ctx.handShuffle.xFor(card.instanceId, slot.x, now, index));
  });
  // A fan's cards also move up or down its arc and lean anew.
  const stands = new Map(
    model.hand.flatMap((card, index) => {
      const to = fanCards?.[index];
      return to ? [[card.instanceId, ctx.handShuffle.standFor(card.instanceId, to, now, index)] as const] : [];
    }),
  );
  const lifts = model.hand.map((card, index) => {
    const slot = slots[index];
    return slot ? ctx.handShuffle.liftFor(card.instanceId, slot.x, now, index) : 0;
  });
  const drawCards = (scrollX: number): void => {
    model.hand.forEach((card, index) => {
      const slot = slots[index];
      if (!slot) return;
      const drawn: Rect = { ...slot, x: (places.get(card.instanceId) ?? slot.x) - scrollX, y: slot.y - lifts[index]! };
      ctx.frame.hitRects.set(card.instanceId, drawn);
      ctx.frame.focusRects.set(focusKey({ kind: "card", instanceId: card.instanceId }), drawn);
    });
  };
  // Focus that has just moved to a fanned card scrolls it in; a redraw with the same focus keeps the player's scroll.
  if (fanCards && focusedId !== revealedFor.get(hand)) {
    revealedFor.set(hand, focusedId);
    const slot = fanCards[focused];
    if (slot) hand.reveal({ ...slot, x: standing[focused]! });
  }
  const drawnAt = hand.scrollX;
  if (!fanCards) drawCards(drawnAt);
  ctx.handShuffle.drawn(places, now, drawnAt, stands);
  if (fanCards) {
    // Presses are clipped only where the row scrolls: an unscrolled fan's outer cards lean past the card area.
    const across = hand.canScroll ? row.cardArea : rect;
    const clip =
      hand.canScroll || docked ? { x: across.x, y: 0, width: across.width, height: docked ? handFoot : bottom } : null;
    if (clip) ctx.frame.handStrip.push({ ...clip, y: rect.y, height: rect.height });
    const drawn = drawFan(
      ctx,
      model.hand.map((card, index) => {
        const slot = fanCards[index]!;
        const x = places.get(card.instanceId) ?? slot.x;
        // A card picked to pay stands out of the row.
        const picked = boxUp && isPicked(card.instanceId, payment, discard) ? PICKED_RISE : 0;
        const stand = stands.get(card.instanceId) ?? slot;
        const y = stand.y - picked - lifts[index]!;
        const at = { ...slot, x, y, angle: stand.angle, raised: { ...slot.raised, x } };
        return {
          id: card.instanceId,
          card: at,
          draw: ctx.motion.isArriving(card.instanceId)
            ? undefined
            : (rectAt: Rect) => {
                // Opaque under a dimmed card, or the card it laps shows through it.
                fillCardShape(scene.add.graphics().fillStyle(surface.ink.hex, 1), rectAt);
                setBack(ctx, card.instanceId, () =>
                  drawHandCard(
                    ctx,
                    rectAt,
                    card,
                    payment,
                    discard,
                    clip,
                    {
                      seen: seenOf(index),
                      foot: docked ? handFoot : bottom,
                      // The row's last card shows whole only once it is scrolled in: until then its tag has its left side.
                      tagStrip: hand.canScroll ? PACKED_STRIP : seenOf(index),
                    },
                    boxUp,
                  ),
                );
              },
        };
      }),
      drawnAt,
      clip,
      // A card still sliding to its place in the order is as far from it there.
      (up) => parts![up]!.map((x, i) => x + (places.get(model.hand[i]!.instanceId) ?? flat[i]!) - flat[i]!),
      lifted,
    );
    drawn.place(drawnAt);
    if (hand.canScroll) {
      clipFan(ctx, drawn.layer, row.cardArea);
      const hint = drawHandScrollHint(
        scene,
        row.cardArea,
        { ...rect, y: top, height: rect.y + rect.height - top },
        hand,
        drawnAt,
      );
      hand.attach((scrollX) => {
        drawn.place(scrollX);
        hint(scrollX);
        handAsk?.moved();
        ctx.onRegionScroll();
      });
    }
    if (!ctx.myPiles) drawMyPiles(ctx, row, model);
    return;
  }

  const before = scene.children.list.length;
  // The small-screen hand's clipped strip (the mask below): a card takes presses only where it shows.
  const strip: Rect | null = smallScreen
    ? { x: row.cardArea.x, y: rect.y, width: row.cardArea.width, height: rect.height }
    : null;
  if (strip) ctx.frame.handStrip.push(strip);
  model.hand.forEach((card, index) => {
    const slot = slots[index];
    // A card still flying in from the deck leaves its slot empty; its ghost fills it (`BoardMotion#isArriving`).
    if (slot && !ctx.motion.isArriving(card.instanceId))
      setBack(ctx, card.instanceId, () =>
        drawHandCard(
          ctx,
          { ...slot, x: (places.get(card.instanceId) ?? slot.x) - drawnAt, y: slot.y - lifts[index]! },
          card,
          payment,
          discard,
          strip,
          null,
          boxUp,
        ),
      );
  });
  if (smallScreen) {
    // Everything the cards just added (frames, scans, rings, tap zones), reparented into one clipped strip —
    // `SetupDealScene#drawOpeningHand`'s trick. The rects above follow it, so beats, travels and the focus ring
    // still find a card where it is. The tags go into a layer of their own over it (`handTagLayer`).
    const container = scene.add.container(0, 0);
    const tags = new Set<Phaser.GameObjects.GameObject>(ctx.frame.handTags);
    const drawn = scene.children.list.slice(before, -1).filter((child) => !tags.has(child));
    if (drawn.length > 0) container.add(drawn);
    const clipTo = (layer: Phaser.GameObjects.Container): void => {
      const mask = scene.make.graphics({}, false);
      mask.fillStyle(0xffffff).fillRect(row.cardArea.x, rect.y, row.cardArea.width, rect.height);
      ctx.frame.masks.push(mask);
      setMask(layer, mask, "world");
    };
    clipTo(container);
    const tagLayer = drawHandTagLayer(ctx);
    clipTo(tagLayer);
    // A fade and a chevron on whichever edge has more cards past it, so a crowded hand (or a payment strip with the
    // card you need off screen) is seen to scroll (QA A-10).
    // The fade starts under the mode bar, so it never dims the bar's own buttons.
    const hint = drawHandScrollHint(
      scene,
      row.cardArea,
      { ...rect, y: top, height: rect.y + rect.height - top },
      hand,
      drawnAt,
    );
    hand.attach((scrollX) => {
      container.setX(drawnAt - scrollX);
      tagLayer.setX(drawnAt - scrollX);
      drawCards(scrollX);
      hint(scrollX);
      handAsk?.moved();
      ctx.onRegionScroll();
    });
  } else drawHandTagLayer(ctx);
  // Over the cards' tags, which ride up into the caption row (the phone's fanned-out hand): the button stays readable,
  // and its press area stops above the cards, so it never takes a card's tap.
  if (sortButton) scene.children.bringToTop(sortButton.container);

  if (!ctx.myPiles) drawMyPiles(ctx, row, model);
}

/**
 * The hand's Sort button (#1584) at the caption row's right end, ending at `right`: the order it shows
 * (`Settings.handOrder`), and a tap steps to the next one. Only this device's table changes, never the game. Drawn with
 * two cards or more and room beside the caption; returns where it sits and its container, or null.
 */
function drawHandSort(
  ctx: BoardDrawContext,
  rect: Rect,
  top: number,
  right: number,
  captionRight: number,
  cards: number,
): { readonly rect: Rect; readonly container: Phaser.GameObjects.Container } | null {
  const { scene } = ctx;
  const order = appSession().settings.handOrder;
  const words = t("board.playArea.sort", {
    order: t(order === "played" ? "board.hand.sort.played" : `board.playArea.sort.${order}`),
  });
  const measure = label(scene, 0, 0, words, typeRole.label, surface.paper.hex);
  // Laid out as the play area's is (`view/play-area-header.ts`), never over the caption's own words ("Hand 6 · size 6").
  const chip = sortChipAt({ right, y: rect.y + 2, cards, sortWords: measure.width, leftLimit: captionRight });
  measure.destroy();
  if (!chip) return null;
  const button = new McButton(scene, {
    kind: "secondary",
    label: words,
    type: typeRole.label,
    rect: chip,
    // The caption row's full height to press (20px), as the play area's Sort button takes its header's (`zones.ts`):
    // the cards start right below it and are tap targets of their own.
    hit: { ...chip, y: rect.y, height: Math.max(chip.height, top - rect.y) },
    onClick: ctx.stepHandOrder,
  });
  ctx.frame.buttons.push(button);
  ctx.frame.focusRects.set(focusKey({ kind: "handSort" }), chip);
  return { rect: chip, container: button.container };
}

/**
 * What the flat hand's caption row says and offers, stacked down the left of a fanned hand (`FAN_COLUMN`): the hand's
 * size, its Sort button, the zone keys and a Forced Action still owed.
 */
function drawHandColumn(
  ctx: BoardDrawContext,
  rect: Rect,
  model: BoardModel,
  short: boolean,
  later: Later | null,
): void {
  const { scene, smallScreen } = ctx;
  const x = rect.x + 6;
  const phone = isPhoneHand(ctx);
  const width = fanColumn(ctx) - 6;
  const words = model.handHidden
    ? t(model.handHiddenByPeril ? "hand.hiddenPeril" : "hand.hidden", { count: model.handLimit })
    : t("board.hand.caption", { limit: model.handLimit, size: model.myHandSize });
  const low = isLowHand(ctx, rect) && !model.handHidden;
  // Too low for its size and its limit over the button: its size.
  const shown = low ? words.split(" · ")[0]! : words.replace(" · ", "\n");
  const caption = label(scene, x, rect.y + (low ? 2 : 4), shown, typeRole.label, surface.paper.hex, ink.label);
  if (model.handHidden) caption.setWordWrapWidth(width, true);
  else fitTight(caption, width, typeRole.label.size);
  // A low column stands on the screen's foot: the key strip of a card picked out lies over it.
  if (short && !model.handHidden) caption.setY(Math.max(caption.y, rect.y + rect.height - caption.height - 50));
  let y = caption.y + caption.height + (short ? 2 : low ? 3 : 6);
  const sortHeight = low ? Math.min(38, rect.y + rect.height - 3 - y) : phone ? 38 : short ? 26 : 32;
  if (!model.handHidden && model.hand.length >= 2 && sortHeight >= LEAST_SORT) {
    const order = appSession().settings.handOrder;
    const chip: Rect = { x, y, width, height: sortHeight };
    const button = new McButton(scene, {
      kind: "secondary",
      // On two lines, what it does over the order it shows.
      label:
        phone || short
          ? t("board.hand.sortShort")
          : t("board.playArea.sort", {
              order: t(order === "played" ? "board.hand.sort.played" : `board.playArea.sort.${order}`),
            }).replace(": ", ":\n"),
      type: typeRole.label,
      rect: chip,
      onClick: ctx.stepHandOrder,
    });
    ctx.frame.buttons.push(button);
    ctx.frame.focusRects.set(focusKey({ kind: "handSort" }), chip);
    y += chip.height + (short ? 1 : 6);
  }
  if (ctx.glyphsFit) {
    const word = label(scene, 0, 0, t("board.hand.zones"), typeRole.label, surface.paper.hex, ink.label).setOrigin(
      0,
      0.5,
    );
    const at = { x, y: y + 8 };
    const hint = (when?: () => boolean): void =>
      ctx.hints.inline(at.x, at.y, ["zonePrevious", "zoneNext"], 14, { word, ...(when ? { when } : {}) });
    if (later)
      later.zonesHint = (box) => {
        if (box && rectsOverlap(box, { x, y: at.y - 8, width, height: 16 })) word.destroy();
        else hint();
      };
    // A phone's box for a target may be drawn over the column afterwards.
    else hint(() => !ctx.frame.promptBox);
    y += 22;
  }
  const endTurn = ctx.marks?.basics.find((basic) => basic.action === "endTurn");
  // (A short table's End turn says it, as a phone's does.)
  if (!smallScreen && !short && endTurn?.code === FORCED_ACTION_CODE && endTurn.reason) {
    scene.add.text(x, y, endTurn.reason, textStyle(typeRole.label, signal.caution.hex)).setWordWrapWidth(width, true);
  }
}

/**
 * A hand that is not this device's to read (a room game's other seat, #887): the caption says so and the cards are
 * backs with their count. Nothing here is a tap target or a hover, so the hand cannot be opened, inspected or played.
 */
function drawHiddenHand(ctx: BoardDrawContext, inner: Rect, model: BoardModel, smallScreen: boolean): void {
  const { scene } = ctx;
  const row = handRow(inner, {
    handCount: model.handLimit,
    tableTiles: 0,
    fan: false,
    piles: ctx.myPiles ? "none" : smallScreen ? "stacked" : "flank",
  });
  const key = ctx.art.request(scene, CARD_BACKS.player);
  const back = (slot: Rect): void => {
    const g = scene.add.graphics();
    fillCardShape(g.fillStyle(surface.ink.hex, 1), slot, 1);
    fillCardShape(g.fillStyle(surface.parchment.hex, 1), slot);
    drawArt(scene, key, slot, { fit: "cover" });
    strokeCardShape(g.lineStyle(1, surface.paper.hex, 0.9), slot, 0.5);
  };
  if (ctx.looseCards) {
    const cards = looseFan(row.cardArea, { count: model.handLimit, scroll: false, hang: false });
    drawFan(
      ctx,
      cards.map((card) => ({ id: null, card, draw: back })),
      0,
    );
  } else row.slots.forEach(back);
  if (!ctx.myPiles) drawMyPiles(ctx, row, model);
}

/**
 * The fades and chevrons over the small-screen hand's edges while cards continue past them: the right edge while there
 * is more to scroll to, the left while the row has been scrolled. Returns the redraw for a new scroll position.
 */
function drawHandScrollHint(
  scene: Phaser.Scene,
  area: Rect,
  rect: Rect,
  hand: HandScroll,
  scrollX: number,
): (scrollX: number) => void {
  if (!hand.canScroll) return () => undefined;
  const band = 30;
  const g = scene.add.graphics();
  const style = { ...textStyle({ ...typeRole.label, size: 22 }, surface.paper.hex), fontStyle: "bold" };
  const right = scene.add.text(area.x + area.width - 9, rect.y + rect.height / 2, "›", style).setOrigin(0.5);
  const left = scene.add.text(area.x + 9, rect.y + rect.height / 2, "‹", style).setOrigin(0.5);
  const draw = (at: number): void => {
    const more = at < hand.maxScroll - 0.5;
    const back = at > 0.5;
    g.clear();
    // A stepped ramp of bars rather than a gradient fill: the hand strip is a masked layer, and a gradient drawn
    // beside it blanked the whole board in headless GPU runs.
    const steps = 6;
    const step = band / steps;
    for (let i = 0; i < steps; i++) {
      const alpha = 0.15 + (0.8 * (i + 1)) / steps;
      g.fillStyle(surface.ink.hex, alpha);
      if (more) g.fillRect(area.x + area.width - band + i * step, rect.y, step, rect.height);
      if (back) g.fillRect(area.x + band - (i + 1) * step, rect.y, step, rect.height);
    }
    right.setVisible(more);
    left.setVisible(back);
  };
  draw(scrollX);
  return draw;
}

/**
 * The half of a payment that isn't in the hand, drawn at the head of the hand
 * row: a card in play whose ability is being paid for, then every resource
 * ability on the table (Peter Parker's Scientist, Pepper Potts), then, for an
 * alliance card, every other player's hand card that can help pay.
 *
 * Tapping the card in its own zone already spends it, but the hand is the only
 * zone every layout shows — on a phone the one resource that makes a card
 * affordable would otherwise sit on a tab you aren't looking at. Where the
 * tiles go is `view/hand-row.ts`'s decision, made together with the hand's.
 *
 * Deliberately not registered in `hitRects`: that map says where a card *is*
 * on the table, for beats and travels, and this tile is a stand-in. The focus
 * rect is registered, so keyboard focus lands here, where it's always visible.
 */
function drawPaymentTable(
  ctx: BoardDrawContext,
  row: HandRowLayout,
  subject: InstanceId | null,
  sources: readonly PaymentSourceView[],
  several: ReadonlySet<InstanceId>,
  glow: boolean,
): void {
  const { scene } = ctx;
  const game = appSession().store.state.game;
  if (!game) return;
  const tiles = [...row.tiles];

  const subjectTile = subject ? tiles.shift() : undefined;
  if (subject && subjectTile) {
    const tile = subjectTile;
    drawTableTile(ctx, tile, game, subject, "selected");
    tableTag(scene, tile, t("board.tag.payingFor"), accent.heroRed.hex, "top");
    const ring = new McSelectionRing(scene);
    ring.cardShaped = true;
    ring.show(tile, "static", true);
    ctx.frame.rings.push(ring);
  }

  sources.forEach((source, index) => {
    const tile = tiles[index];
    if (!tile) return;
    const shown = tileCardOf(source);
    drawTableTile(ctx, tile, game, shown, source.spent ? "selected" : "rest");
    if (source.spent || source.lockedReason) {
      const wash = scene.add.graphics();
      wash.fillStyle(surface.ink.hex, 0.3).fillRect(tile.x + 3, tile.y + 3, tile.width - 6, tile.height - 6);
    }
    // Both facts show, one tag over the other: where the card comes from (whose hand, the amount it takes, "overpay
    // only"), and, once picked, its place in the payment ("spent 2 · on top"). A narrow tile gets the compact words.
    const compact = isCompactTag(tile.width);
    const where = sourceTagText(source, compact);
    // A phone's check already says it is picked: the tag is for its place in the order.
    const ordered = source.spent && source.amountNote === null && !(glow && source.discardOrder === null);
    tableTag(scene, tile, where, surface.ink.hex, "top");
    if (ordered) tableTag(scene, tile, spentTagText(source, compact), surface.ink.hex, "top", 1);
    // A resource that can't pay for this card (`notFor`) has no pips to offer; the bar says what it pays for.
    if (!source.notFor) tableTag(scene, tile, poolText(source.pool), signal.cost.hex, "bottom");
    if (glow && !source.lockedReason && !source.notFor) drawGlow(ctx, tile, source.spent);
    // A `notFor` tile is never spent: a tap opens its card, whose inspect panel says why (issue #292).
    const press = (): void =>
      source.notFor
        ? ctx.inspect(source.instanceId)
        : ctx.handAsk?.hand?.payment
          ? ctx.handAsk.press(source.instanceId)
          : ctx.controller.togglePaymentOption(source.optionId);
    // One card's several ways to pay are several tiles, each its own stop: the card's stop could press only one.
    if (several.has(shown))
      addBarStop(ctx, tile, press, {
        inspect: () => ctx.inspect(shown),
        zoom: { id: shown },
        key: `payment:${payerKey(source)}`,
      });
    else ctx.frame.focusRects.set(focusKey({ kind: "card", instanceId: shown }), tile);
    // By option as well (e2e presses a mode's tile by this one).
    ctx.frame.focusRects.set(`payment:${source.optionId}`, tile);
    const onHover = onTopHover(scene, tile, shown, source.orderNote);
    // By option, not by card: a card offering two resource abilities is two tiles.
    addTapTarget(scene, tile, {
      onTap: press,
      onInspect: () => ctx.inspect(shown),
      onHover,
    });
  });

  if (row.rule) {
    const rule = scene.add.graphics();
    rule.fillStyle(surface.paper.hex, ink.meta).fillRect(row.rule.x, row.rule.y, row.rule.width, row.rule.height);
  }
}

/**
 * A helper's hand cards that can pay a "discard from hand" cost, drawn at the head of the hand row the way a payment's
 * table sources are: the hand shows only the user's own cards, and a tile says whose card it is. Tapping toggles the
 * pick like a card of the user's hand.
 */
function drawHelperDiscardTable(ctx: BoardDrawContext, row: HandRowLayout, discard: HandPick): void {
  const { scene } = ctx;
  const game = appSession().store.state.game;
  if (!game) return;
  discard.helperCards.forEach((card, index) => {
    const tile = row.tiles[index];
    if (!tile) return;
    const picked = discard.picked.has(card.instanceId);
    drawTableTile(ctx, tile, game, card.instanceId, picked ? "selected" : "rest");
    tableTag(scene, tile, picked ? `${card.heroName}: discard` : card.heroName, surface.ink.hex, "top");
    ctx.frame.focusRects.set(focusKey({ kind: "card", instanceId: card.instanceId }), tile);
    addTapTarget(scene, tile, {
      onTap: () => ctx.controller.toggleDiscardPick(card.instanceId),
      onInspect: () => ctx.inspect(card.instanceId),
    });
  });
}

/** Cards of the hand being picked: to pay a cost, or for a decision of the game's (`BoardDrawContext.handAsk`). */
interface HandPick extends Pick<DiscardChoiceView, "picked" | "candidates" | "helperCards"> {
  readonly source: InstanceId | null;
  /** A picked card wears its check alone, where picking it need not discard it. */
  readonly mark?: "check";
}

/** How far a card picked to pay stands out of a phone's hand. */
const PICKED_RISE = 12;

const isPicked = (id: InstanceId, payment: PaymentView | null, discard: HandPick | null): boolean =>
  payment
    ? payment.sources.some((source) => source.instanceId === id && source.spent)
    : (discard?.picked.has(id) ?? false);

/** A gold edge on a card that can be pressed to pay, and a check on one that has been: `inside` where its top is cut. */
function drawGlow(ctx: BoardDrawContext, at: Rect, picked: boolean, inside = false): void {
  const g = ctx.scene.add.graphics();
  strokeCardShape(g.lineStyle(3, signal.caution.hex, 1), at, 0);
  if (!picked) return;
  const x = at.x + at.width / 2;
  const y = inside ? at.y + CHECK_RADIUS + 3 : at.y;
  g.fillStyle(signal.heal.hex, 1).fillCircle(x, y, CHECK_RADIUS);
  g.lineStyle(2, surface.paper.hex, 1).strokeCircle(x, y, CHECK_RADIUS);
  g.lineStyle(3, surface.paper.hex, 1)
    .beginPath()
    .moveTo(x - 5, y)
    .lineTo(x - 1, y + 4)
    .lineTo(x + 5, y - 4)
    .strokePath();
}

const CHECK_RADIUS = 11;

/** What a card in play pays, `foot` over its lower edge, and the gold edge that says a press pays it. */
export function drawPayMark(ctx: BoardDrawContext, at: Rect, source: PaymentSourceView, foot = 0): void {
  tableTag(ctx.scene, { ...at, height: at.height - foot }, poolText(source.pool), signal.cost.hex, "bottom");
  drawGlow(ctx, at, source.spent);
}

/** Lights the cards in play that pay where they lie, each with what it adds. */
function glowOnTable(ctx: BoardDrawContext, payment: PaymentView, inRow: readonly PaymentSourceView[]): void {
  for (const source of payment.tableSources) {
    const at = ctx.frame.focusRects.get(focusKey({ kind: "card", instanceId: source.instanceId }));
    if (!at || inRow.includes(source) || ctx.frame.paysInRow.has(source.instanceId)) continue;
    drawPayMark(ctx, at, source);
  }
}

/** A table card in the payment strip: its current face, whole, in a card frame. */
function drawTableTile(
  ctx: BoardDrawContext,
  tile: Rect,
  game: GameState,
  id: InstanceId,
  state: "rest" | "selected",
): void {
  const { scene } = ctx;
  const g = scene.add.graphics();
  paintCardPanel(g, tile, state);
  const inner: Rect = { x: tile.x + 3, y: tile.y + 3, width: tile.width - 6, height: tile.height - 6 };
  const card = cardOf(game, id);
  const art = card ? artFor(card, faceOf(game, id)) : null;
  if (!drawArt(scene, ctx.art.request(scene, art), inner, { fit: "contain" })) {
    const ground = scene.add.graphics();
    ground.fillStyle(surface.parchment.hex, 1).fillRect(inner.x, inner.y, inner.width, inner.height);
    // A card's name is wrapped, never cut: the scan-less fallback has the whole tile to put it on.
    fitWrapped(
      scene.add.text(inner.x + 3, inner.y + 18, card?.name ?? "Card", textStyle(typeRole.label, surface.ink.hex)),
      inner.width - 6,
      3,
      typeRole.label.size,
    );
  }
}

/** One tag row's height, so a second tag stacks under the first without touching it. */
const TAG_ROW = 18;

/** A one-word tag inside a strip tile, the same chip the hand's cards carry. */
function tableTag(
  scene: Phaser.Scene,
  tile: Rect,
  text: string,
  ground: number,
  edge: "top" | "bottom",
  row = 0,
): void {
  const tag = scene.add
    .text(
      tile.x + tile.width - 3,
      edge === "top" ? tile.y + 4 + row * TAG_ROW : tile.y + tile.height - 4,
      caseOf(typeRole.label, text),
      textStyle(typeRole.label, surface.paper.hex),
    )
    .setOrigin(1, edge === "top" ? 0 : 1)
    .setPadding(4, 2, 4, 2)
    .setBackgroundColor(cssOf(ground));
  fitTight(tag, tile.width - 6, typeRole.label.size);
}

/** What a source adds, with the type carried by its glyph: "+1M", "+1W". */
function poolText(pool: Readonly<Record<ResourceIconType, number>>): string {
  const parts = (Object.keys(RESOURCE_LETTER) as ResourceIconType[])
    .filter((type) => pool[type] > 0)
    .map((type) => `${pool[type]}${RESOURCE_LETTER[type]}`);
  return parts.length > 0 ? `+${parts.join(" ")}` : "+0";
}

/** How a hand card reads right now, playing or paying. */
interface HandCardState {
  readonly spent: boolean;
  readonly subject: boolean;
  readonly alpha: number;
}

/**
 * Paints a hand slot's frame for its state, and rings the card being paid for.
 *
 * While paying, "available" stops meaning "playable" and starts meaning
 * "spendable": the only question in front of the player is what to spend.
 * The card being paid *for* is the subject of the mode, not a candidate in
 * it. It has to look different from a card being spent: marking both the
 * same way said "these two cards are going away", when one of them is the
 * thing you are buying.
 */
function paintHandSlot(
  ctx: BoardDrawContext,
  slot: Rect,
  card: HandCardView,
  payment: PaymentView | null,
  discard: HandPick | null = null,
  glow = false,
): HandCardState {
  if (discard) {
    const isSubject = discard.source === card.instanceId;
    const picked = discard.picked.has(card.instanceId);
    const available = (isSubject && !glow) || picked || discard.candidates.includes(card.instanceId);
    const alpha = available ? 1 : ink.illegal;
    const g = ctx.scene.add.graphics();
    paintCardPanel(g, slot, !glow && (isSubject || picked) ? "selected" : available ? "rest" : "unavailable");
    if (isSubject && !glow) {
      // The card whose cost this is gets the same static ring a payment's subject does.
      const ring = new McSelectionRing(ctx.scene);
      ring.cardShaped = true;
      ring.show(slot, "static", true);
      ctx.frame.rings.push(ring);
    }
    return { spent: picked, subject: isSubject, alpha };
  }
  // `payment.spendable`/`.spent` are keyed by option id, not instance id (payment-model.ts's own doc comment on
  // `spendable`: several options can come off one card), so the flat `sources` list is searched by instance id. A hand
  // card can offer more than one way to spend it (Organizational Support plainly or through its interrupt, issue
  // #279); it reads as spent whichever way is picked.
  const ways = payment?.sources.filter((candidate) => candidate.instanceId === card.instanceId) ?? [];
  const source = ways[0];
  const spent = ways.some((way) => way.spent);
  const subject = payment?.subject === card.instanceId;
  // A card the villain phase's open window offers right now is live, whatever the player-phase marks say.
  const answersNow = !payment && ctx.villainHandTags?.get(card.instanceId)?.kind === "now";
  const available = payment
    ? (subject && !glow) || source !== undefined
    : answersNow ||
      (ctx.marks?.playable.has(card.instanceId) ?? false) ||
      // An Action that works from the hand (Slingshot, issue #634) is a use of the card even when it cannot be played.
      (ctx.marks?.usableAbilities.has(card.instanceId) ?? false);
  const alpha = available ? 1 : ink.illegal;

  const g = ctx.scene.add.graphics();
  paintCardPanel(g, slot, subject && !glow ? "selected" : available ? "rest" : "unavailable");
  if (subject && !glow) {
    // The design's treatment for the card being paid for: the red ring.
    const ring = new McSelectionRing(ctx.scene);
    ring.cardShaped = true;
    ring.show(slot, "static", true);
    ctx.frame.rings.push(ring);
  }
  return { spent, subject, alpha };
}

/** The price chip's height and the gap under it: a tag down a card's side starts below them. */
const UNDER_PRICE = 3 + 18 + 4;
/** A tag that reads up a card needs this much of it. */
const LEAST_UPWARD = 44;

/** The part of a fanned card that shows: left of the next one, and above the screen's foot. */
interface ShownPart {
  readonly seen: number;
  readonly foot: number;
  /** The most of that width, from its left, a tag may use. */
  readonly tagStrip: number;
}

const tagStripOf = (slot: Rect, { seen, tagStrip }: ShownPart): number => Math.min(slot.width, seen, tagStrip);

/** A reason tag read bottom to top down the strip of a fanned card that shows, under its price. */
function drawSidewaysTag(
  ctx: BoardDrawContext,
  slot: Rect,
  tag: { readonly text: string; readonly ground: number },
  shown: ShownPart,
): void {
  const strip = tagStripOf(slot, shown);
  const side = Math.min(slot.y + slot.height, shown.foot) - slot.y - 4;
  const ink = tag.ground === signal.caution.hex ? surface.inkOnHue.hex : surface.paper.hex;
  if (side - UNDER_PRICE < LEAST_UPWARD) {
    // Too little of a low hand's card shows to read up it: across it, at the foot of what shows, where its words fit
    // whole. One that only says why a dimmed card waits gives way to the card's price.
    const across = ctx.scene.add
      .text(slot.x + 3, slot.y + UNDER_PRICE, caseOf(typeRole.label, tag.text), {
        ...textStyle(typeRole.label, ink),
        fontSize: `${minType.desktopBody}px`,
      })
      .setLetterSpacing(0)
      .setPadding(3, 1, 3, 1)
      .setBackgroundColor(cssOf(tag.ground));
    across.setWordWrapWidth(strip - 12);
    const y = Math.min(across.y, shown.foot - across.height - 1);
    if (across.width <= strip - 4 && (y >= across.y - 8 || tag.ground !== surface.ink.hex)) {
      ctx.frame.handTags.push(across.setY(y));
      return;
    }
    across.destroy();
    if (tag.ground === surface.ink.hex) return;
  }
  const text = ctx.scene.add
    .text(slot.x + 3, slot.y + UNDER_PRICE, caseOf(typeRole.label, tag.text), {
      ...textStyle(typeRole.label, ink),
      fontSize: `${minType.desktopBody}px`,
    })
    .setOrigin(1, 0)
    .setAngle(-90)
    .setAlign("center")
    .setPadding(4, 2, 4, 2)
    .setBackgroundColor(cssOf(tag.ground));
  if (text.width > side - UNDER_PRICE) text.setLetterSpacing(0);
  // A low card's side is too short under the price for a word like "ACTION": the tag then starts at the card's top, over
  // the price, which a card that cannot be played now needs less than its reason.
  const words = caseOf(typeRole.label, tag.text).split(/[\s/]+/);
  const longest = Math.max(...words.map((word) => text.context.measureText(word).width));
  const top = longest + 8 > side - UNDER_PRICE ? 3 : UNDER_PRICE;
  const length = side - top;
  text.setY(slot.y + top);
  // As many lines as lie side by side in the strip, the font stepping down and at last clamping to keep to them.
  const lines = Math.max(1, Math.floor((strip - 4) / (text.height - 4)));
  fitWrapped(text, length - 8, lines, minType.desktopBody);
  ctx.frame.handTags.push(text);
}

/** How much of itself a hand card keeps while the question is not about the hand. */
const HAND_ASIDE_ALPHA = 0.45;

/** What `drawn` lays down for a hand card, faded while a question about something else is up (`ctx.handAside`). */
function setBack(ctx: BoardDrawContext, id: InstanceId, drawn: () => void): void {
  const from = ctx.scene.children.list.length;
  drawn();
  if (!ctx.handAside || ctx.handAside.but === id) return;
  for (const child of ctx.scene.children.list.slice(from)) {
    const faded = child as Phaser.GameObjects.GameObject & Partial<Phaser.GameObjects.Components.Alpha>;
    faded.setAlpha?.((faded.alpha ?? 1) * HAND_ASIDE_ALPHA);
  }
}

/**
 * One card in hand, in the Long Table canvas's layout: a header strip of cost
 * chip + name + type line, an art band, the rules text, then the resource
 * pips the card generates when spent. An illegal card keeps its place at 38%
 * ink and carries the engine's own reason as a badge ("dim, don't hide").
 */
function drawHandCard(
  ctx: BoardDrawContext,
  slot: Rect,
  card: HandCardView,
  payment: PaymentView | null,
  discard: HandPick | null = null,
  clip: Rect | null = null,
  /** In a fan: the width left of the next card, and the height below which the card is off the screen. */
  shown: ShownPart | null = null,
  /** A phone's payment or discard: the cards that can be picked glow, and the one it is for lies dimmed. */
  glow = false,
): void {
  const { scene } = ctx;
  const firstDrawn = scene.children.list.length;
  const hop = ctx.hopOf?.(card.instanceId) ?? null;
  const seen = Math.min(slot.width, shown?.seen ?? slot.width);
  const { spent, subject, alpha } = paintHandSlot(ctx, slot, card, payment, discard, glow);
  const source = payment ? wayOf(payment.sources, card.instanceId) : undefined;

  // A hand slot keeps the physical card's 2.5:3.5, and a scan is that same
  // shape, so the scan *is* the card face: it fills the slot with nothing
  // cropped and nothing letterboxed, and it already prints the name, cost,
  // type and rules text better than we can redraw them at this size.
  const inner: Rect = { x: slot.x + 3, y: slot.y + 3, width: slot.width - 6, height: slot.height - 6 };
  const drawn = drawHandFace(scene, ctx.art, inner, card, alpha);
  // The card that answers the villain phase right now is outlined in caution yellow, as the D1/D2 mockups draw it
  // (the owner, 2026-10-14): over the scan, so the frame reads at a glance.
  if (!payment && !discard && ctx.villainHandTags?.get(card.instanceId)?.kind === "now") {
    const glow = scene.add.graphics();
    strokeCardShape(glow.lineStyle(8, signal.caution.hex, 0.35), slot, 2);
    strokeCardShape(glow.lineStyle(4, signal.caution.hex, 1), slot, -1);
  }

  // Chrome the scan cannot carry, because it is about this game rather than
  // this card: what the engine will not let you do with it right now, and
  // which side of a payment this card is on.
  const tag =
    glow && subject
      ? null
      : payment
        ? subject
          ? { text: t("board.tag.payingFor"), ground: accent.heroRed.hex }
          : spent
            ? {
                text: source ? spentTagText(source, isCompactTag(slot.width)) : t("board.tag.spent"),
                ground: surface.ink.hex,
              }
            : null
        : discard?.mark === "check"
          ? null
          : discard
            ? subject
              ? { text: t("board.tag.discardingFor"), ground: accent.heroRed.hex }
              : spent
                ? { text: t("board.tag.discarding"), ground: surface.ink.hex }
                : null
            : (() => {
                // The villain phase's own tag while it is up: when this card can answer it (D1/D2).
                const villain = ctx.villainHandTags?.get(card.instanceId);
                if (villain) return { text: villain.text, ground: villainTagGround(villain.kind) };
                const reason = ctx.marks?.unplayable.get(card.instanceId);
                // A card whose hand Action can be used now is not "can't afford": a tap uses that Action.
                if (reason && appSession().settings.handCardNotes && !ctx.marks?.usableAbilities.has(card.instanceId)) {
                  // "No target" because a card bars the attack (Face the Past, a guard minion): that card is named (#1241).
                  const text =
                    ctx.attackBarTags?.get(card.instanceId) ??
                    handTagOf(shortReason(reason, ctx.teamUpRoles?.get(card.instanceId) ?? null));
                  // One tag only: a Team-Up card held up by a hero's form carries the quiet TEAM-UP tag; the reason is in
                  // Inspect and in the yellow blurb on that hero.
                  if (text !== null) return { text, ground: surface.ink.hex };
                }
                // Not in your hand at all — say where it is, so an Arrow on the Quiver doesn't read as a card you hold.
                return card.from ? { text: card.from, ground: accent.heroRed.hex } : null;
              })();
  const tagsBefore = ctx.frame.handTags.length;
  // A narrow slot (a phone's) gets the compact tag, never none: the payment order is the point of it.
  // A fanned card packed tight turns its tag on its side.
  const tagRoom = seen - 6 - 8;
  const lie = shown ? tagLie(tagStripOf(slot, shown)) : "across";
  if (tag && lie === "sideways" && shown) {
    drawSidewaysTag(ctx, slot, tag, shown);
  } else if (tag && lie && (slot.width >= 70 || (payment && slot.width >= 36))) {
    // The card being paid for keeps its printed name in view: on a narrow slot its tag sits on the bottom edge.
    const atBottom = payment !== null && subject && isCompactTag(slot.width);
    // Inside the card during payment or a discard choice: that mode's own bar
    // sits directly above the hand, and a tag hung over the top edge disappears behind it.
    // Wrapped to the card's own width ("NOT AN / ACTION"), never wider than the card it names: on a crowded hand a
    // one-line tag ran under its neighbor's. A wrapped tag grows upward from the card's top edge.
    // Any open mode's bar (attacker picker, destination, targeting) hangs over the hand the same way.
    // And over the loose table's villain phase, whose piles stand just above the hand.
    const inside =
      payment ||
      discard ||
      ctx.controller.selection.kind !== "idle" ||
      (ctx.looseCards && (ctx.villainHandTags?.size ?? 0) > 0);
    const tagText = scene.add
      .text(
        slot.x + seen - 3,
        atBottom ? slot.y + slot.height - 4 : inside ? slot.y + 4 : slot.y + 6,
        caseOf(typeRole.label, tag.text),
        textStyle(typeRole.label, tag.ground === signal.caution.hex ? surface.inkOnHue.hex : surface.paper.hex),
      )
      .setOrigin(1, atBottom || !inside ? 1 : 0)
      .setAlign("right")
      .setPadding(4, 2, 4, 2)
      .setBackgroundColor(cssOf(tag.ground));
    fitHandTag(tagText, tagRoom);
    // A fanned card whose strip would cut a word of its tag short takes it on its side instead.
    const lines = tagText.getWrappedText();
    const words = caseOf(typeRole.label, tag.text)
      .split(/[\s/]+/)
      .filter((word) => word !== "");
    if (shown && !words.every((word) => lines.some((line) => line.includes(word)))) {
      tagText.destroy();
      drawSidewaysTag(ctx, slot, tag, shown);
    } else ctx.frame.handTags.push(tagText);
  }
  const priceChip = drawPriceChip(scene, inner, card, alpha);
  // Clear of the screen's edge where the card's foot runs off it.
  const onScreen = shown ? Math.min(inner.height, shown.foot - inner.y) : inner.height;
  // The part of the picture in sight; a neighbour in a fan leans over its edge by a pixel or two.
  const right = seen < slot.width ? slot.x + seen - 2 : inner.x + inner.width;
  const countChip = drawCountChip(
    scene,
    { ...inner, width: Math.min(inner.width, right - inner.x), height: onScreen },
    card,
    alpha,
  );
  if (!payment && !discard) drawTeamUpTag(ctx, slot, card, tag !== null);
  // What it is worth to spend: not on the card being paid for, nor on one that cannot pay (in payment, or not in hand).
  // A card drawn without its scan has its own pips.
  if (drawn && !subject && (source || (!payment && card.from === null))) {
    drawHandResources(
      ctx,
      card,
      source ? resourceIconList(source.pool) : null,
      inner,
      { x: inner.x, y: inner.y, width: right - inner.x, height: onScreen },
      [
        ...ctx.frame.handTags.slice(tagsBefore).map((text) => text.getBounds()),
        ...[priceChip, countChip].filter((chip) => chip !== null),
      ],
    );
  }

  if (glow) {
    const picks = payment ? !subject && source !== undefined : (discard?.candidates.includes(card.instanceId) ?? false);
    if (picks || spent) drawGlow(ctx, slot, spent, shown === null);
  } else if (ctx.looseCards && payment && !subject && source !== undefined) {
    // What can pay is lit in the hand as it is in play; its place in the payment is on its tag.
    drawGlow(ctx, slot, false);
  }
  if (!glow && spent) {
    // A spent card is on its way to the discard pile. Enough of a wash to
    // read as "gone", not so much that the hand looks broken.
    const wash = scene.add.graphics();
    wash.fillStyle(surface.ink.hex, 0.3).fillRect(slot.x + 3, slot.y + 3, slot.width - 6, slot.height - 6);
    // On a fanned card the tag stays over the wash: at its size a dimmed one does not read.
    if (shown) for (const text of ctx.frame.handTags.slice(tagsBefore)) scene.children.bringToTop(text);
  }

  const onHover = onTopHover(scene, slot, card.instanceId, source?.orderNote ?? null);
  ctx.makeTapTarget(
    slot,
    card.instanceId,
    () => ctx.controller.tapHandCard(card.instanceId),
    ctx.hand.drag,
    onHover,
    clip ?? undefined,
  );
  if (hop !== null) hopCard(scene, firstDrawn, hop);
}

/** The card the mouse is over while it carries the "on top" note, so a redraw under the mouse keeps the note open. */
let hoveredOnTop: InstanceId | null = null;
const ON_TOP_NOTE_DEPTH = 900;
const ON_TOP_NOTE_WIDTH = 260;

/**
 * The "on top" card's hover handler, or none for any other card. A card that is no longer on top lets go of a hover
 * it held when its target was rebuilt under the mouse (no `pointerout` reaches a destroyed zone).
 */
function onTopHover(
  scene: Phaser.Scene,
  anchor: Rect,
  id: InstanceId,
  note: string | null,
): ((over: boolean) => void) | undefined {
  if (note !== null) return onTopNote(scene, anchor, id, note);
  if (hoveredOnTop === id) hoveredOnTop = null;
  return undefined;
}

/**
 * The hover note over the payment's "on top" card (`onTopNote`), built hidden above the card and only shown or
 * hidden after: a hover must never redraw the board, which would rebuild the card's own tap target under the mouse
 * (the team-up ring's label does the same, `team-up-badge.ts`). Returns the card's hover handler.
 */
function onTopNote(scene: Phaser.Scene, anchor: Rect, id: InstanceId, note: string): (over: boolean) => void {
  const viewport = scene.scale.gameSize;
  const text = scene.add
    .text(0, 0, note, {
      ...textStyle({ ...typeRole.body, size: 13 }, surface.paper.hex),
      wordWrap: { width: ON_TOP_NOTE_WIDTH - 16, useAdvancedWrap: true },
    })
    .setPadding(8, 6, 8, 6)
    .setDepth(ON_TOP_NOTE_DEPTH + 1);
  const x = Math.max(4, Math.min(anchor.x + anchor.width / 2 - text.width / 2, viewport.width - text.width - 4));
  const y = Math.max(4, anchor.y - text.height - 8);
  text.setPosition(x, y);
  const plate = scene.add
    .graphics()
    .setDepth(ON_TOP_NOTE_DEPTH)
    .fillStyle(surface.ink.hex, 1)
    .fillRect(x, y, text.width, text.height)
    .lineStyle(2, surface.paper.hex, 1)
    .strokeRect(x, y, text.width, text.height);
  const show = (visible: boolean): void => {
    text.setVisible(visible);
    plate.setVisible(visible);
  };
  show(hoveredOnTop === id);
  return (over) => {
    hoveredOnTop = over ? id : null;
    show(over);
  };
}

/**
 * The TEAM-UP tag: a Team-Up card whose pair is active, or an ally that would complete one. Hung over the card's top
 * left, clear of the cost pip and the title; the engine's reason tag keeps the right. Full accent with a "▶" when
 * the engine says the card can be played now, a quieter outlined tag when the pair is active but it cannot be
 * (the shape differs as well as the weight, so the state never rests on color alone). On a slot too narrow for both
 * tags it stacks above the reason tag instead of running under it.
 */
function drawTeamUpTag(ctx: BoardDrawContext, slot: Rect, card: HandCardView, hasReasonTag: boolean): void {
  const tag = teamUpTagFor(
    ctx.teamUpRoles?.get(card.instanceId) ?? null,
    ctx.marks?.playable.has(card.instanceId) ?? false,
  );
  if (!tag || slot.width < 70) return;
  const { scene } = ctx;
  const stacked = hasReasonTag && slot.width < 150;
  const y = slot.y - 9 - (stacked ? 14 : 0);
  const text = scene.add
    .text(slot.x + 3, y, caseOf(typeRole.label, tag.text), textStyle(typeRole.label, surface.paper.hex))
    .setPadding(4, 2, 4, 2)
    .setBackgroundColor(cssOf(tag.go ? accent.heroRed.hex : surface.ink.hex));
  if (!tag.go) {
    scene.add.graphics().lineStyle(2, accent.heroRed.hex, 1).strokeRect(text.x, text.y, text.width, text.height);
  }
}

/**
 * "3→2" over the card's own cost pip, when the table is charging something other than the printed price.
 *
 * The pip in the top-left corner is the first thing a player reads off a card, and while Steve Rogers is in
 * alter-ego it is simply wrong — Living Legend takes 1 off the first ally played each round, so a Mockingbird
 * that prints 3 costs 2 and the payment bar counts to 2 with no explanation anywhere on the table. The chip
 * sits exactly where the wrong number is, covering it: the printed cost stays visible on the left of the arrow
 * so the change is legible as a change rather than as a different card.
 *
 * Green means cheaper and red means dearer, but neither is load-bearing — both numbers and the arrow are text
 * (PLAN.md Phase 4 accessibility, "never color alone"). `costSources` names the card responsible; the chip has
 * no room for it, so Inspect and the payment bar carry the name.
 */
function drawPriceChip(scene: Phaser.Scene, inner: Rect, card: HandCardView, alpha: number): Rect | null {
  const { cost, currentCost } = card;
  if (cost === null || currentCost === null || currentCost === cost) return null;

  const chip: Rect = { x: inner.x, y: inner.y, width: Math.min(40, inner.width - 4), height: 18 };
  const ground = currentCost < cost ? signal.heal.hex : accent.heroRed.hex;
  const g = scene.add.graphics();
  g.fillStyle(ground, alpha).fillRect(chip.x, chip.y, chip.width, chip.height);
  const text = scene.add
    .text(
      chip.x + chip.width / 2,
      chip.y + chip.height / 2,
      `${cost}→${currentCost}`,
      textStyle(typeRole.statSmall, surface.paper.hex, alpha),
    )
    .setOrigin(0.5);
  fitText(text, chip.width - 4, typeRole.statSmall.size);
  return chip;
}

/**
 * "GIFT CARDS: 2" along the foot of a hand card that reads a count (The Gift of Battle, Wisdom of Athena, Son of Zeus),
 * so the number the price or the effect turns on is on the card and not only in the log. Words and a number, never a
 * color alone; the full sentence ("Counts Gift cards you control: 2") is in Inspect.
 */
function drawCountChip(scene: Phaser.Scene, inner: Rect, card: HandCardView, alpha: number): Rect | null {
  if (!card.countNote || inner.width < 60) return null;
  const chip: Rect = { x: inner.x, y: inner.y + inner.height - 16, width: inner.width, height: 16 };
  scene.add
    .graphics()
    .fillStyle(surface.ink.hex, 0.88 * alpha)
    .fillRect(chip.x, chip.y, chip.width, chip.height);
  const text = scene.add
    .text(
      chip.x + chip.width / 2,
      chip.y + chip.height / 2,
      caseOf(typeRole.label, countChipText(card.countNote)),
      textStyle(typeRole.label, surface.paper.hex, alpha),
    )
    .setOrigin(0.5);
  fitText(text, chip.width - 6, typeRole.label.size);
  return chip;
}

/** A hand card's face in `inner`: its scan, or null when that is not in yet and its words are drawn instead. */
function drawHandFace(
  scene: Phaser.Scene,
  art: CardArt,
  inner: Rect,
  card: HandCardView,
  alpha: number,
): Phaser.GameObjects.Image | null {
  const drawn = drawArt(scene, art.request(scene, card.art), inner, { fit: "cover", alpha });
  if (!drawn) drawHandCardFallback(scene, inner, card, alpha);
  return drawn;
}

/** The card alone, as it is held while it is dragged out of the hand (`hand-drag.ts`): none of its tags or marks. */
export function drawPulledCard(scene: Phaser.Scene, art: CardArt, slot: Rect, card: HandCardView): void {
  fillCardShape(scene.add.graphics().fillStyle(surface.ink.hex, 1), slot);
  const inner: Rect = { x: slot.x + 3, y: slot.y + 3, width: slot.width - 6, height: slot.height - 6 };
  if (card.art === null || !scene.textures.exists(card.art.key))
    fillCardShape(scene.add.graphics().fillStyle(surface.paper.hex, 1), inner);
  drawHandFace(scene, art, inner, card, 1);
}

/**
 * The generated card face, for a card with no scan. Header strip of cost chip
 * plus name and type line, then the rules text, then the resource pips —
 * the Long Table canvas's layout, and the designed behavior for a missing
 * scan rather than an error state.
 */
function drawHandCardFallback(scene: Phaser.Scene, slot: Rect, card: HandCardView, alpha: number): void {
  const headerHeight = Math.min(30, Math.max(22, Math.round(slot.height * 0.2)));
  const header: Rect = { x: slot.x, y: slot.y, width: slot.width, height: headerHeight };
  let nameLeft = header.x + 4;
  if (card.cost !== null) {
    const chip: Rect = { x: header.x, y: header.y, width: 20, height: header.height };
    const chipG = scene.add.graphics();
    chipG.fillStyle(signal.cost.hex, alpha).fillRect(chip.x, chip.y, chip.width, chip.height);
    scene.add
      .text(
        chip.x + chip.width / 2,
        chip.y + chip.height / 2,
        String(card.cost),
        textStyle(typeRole.statSmall, surface.paper.hex, alpha),
      )
      .setOrigin(0.5);
    nameLeft = chip.x + chip.width + 4;
  }
  scene.add
    .text(nameLeft, header.y + 1, card.name, textStyle(typeRole.rowTitle, surface.ink.hex, alpha))
    .setWordWrapWidth(header.x + header.width - nameLeft)
    .setMaxLines(1);
  label(scene, nameLeft, header.y + 15, card.typeLine, typeRole.label, surface.ink.hex, ink.label * alpha);
  const headerRule = scene.add.graphics();
  headerRule.fillStyle(surface.ink.hex, alpha).fillRect(header.x, header.y + header.height, header.width, 2);

  const pipRow = card.resourceIcons.length > 0 ? 16 : 0;
  const textTop = header.y + header.height + 5;
  scene.add
    .text(slot.x + 2, textTop, card.rulesText, textStyle(typeRole.body, surface.ink.hex, ink.secondary * alpha))
    .setWordWrapWidth(slot.width - 4)
    .setMaxLines(Math.max(1, Math.floor((slot.y + slot.height - pipRow - 4 - textTop) / 15)));

  // One color for every resource, with the type carried by a glyph rather
  // than a hue: the palette has one "resource" signal, and an indicator must
  // never rely on color alone (PLAN.md Phase 4, accessibility).
  const useIcons = iconFontReady();
  card.resourceIcons.forEach((icon, iconIndex) => {
    const box: Rect = { x: slot.x + 3 + iconIndex * 15, y: slot.y + slot.height - 15, width: 12, height: 12 };
    if (box.x + box.width > slot.x + slot.width - 2) return;
    const pip = scene.add.graphics();
    pip.fillStyle(resourceFill(icon), alpha).fillRect(box.x, box.y, box.width, box.height);
    pip.lineStyle(1, surface.ink.hex, alpha).strokeRect(box.x + 0.5, box.y + 0.5, box.width - 1, box.height - 1);
    scene.add
      .text(
        box.x + box.width / 2,
        box.y + box.height / 2,
        resourceGlyph(icon, useIcons),
        textStyle(resourceGlyphSpec(typeRole.label, useIcons), resourceInk(icon), alpha),
      )
      .setFontSize(useIcons ? box.height : typeRole.label.size)
      .setOrigin(0.5);
  });
}

/** PLAY NOW in caution yellow (it is the decision), a trigger in the hero red, RESOURCE and YOUR TURN in ink. */
function villainTagGround(kind: VillainHandTagKind): number {
  switch (kind) {
    case "now":
      return signal.caution.hex;
    case "hit":
    case "treachery":
    case "threat":
    case "trigger":
      return accent.heroRed.hex;
    default:
      return surface.ink.hex;
  }
}

/**
 * The engine's reason as a tag that fits on a card corner. The full sentence
 * stays available — this only picks the short form of a code the engine gave.
 */
export function shortReason(reason: IllegalReason, role: TeamUpRole | null): HandTag | null {
  if (isDefenseBarMessage(reason.message)) return DEFENSE_LOCKOUT_TAG;
  switch (reason.code) {
    case "wrong_form":
      return "wrong form";
    case "insufficient_resources":
      return unpayableTag(reason.message);
    case "already_exhausted":
      return "exhausted";
    case "limit_reached":
      return "limit";
    case "no_valid_target":
      // A Team-Up card whose partner is not in play comes back as this code; "no target" would misname it.
      if (!/^team-up needs/i.test(reason.message)) return noTargetTag(reason.message);
      // Present but on the wrong side (an alter-ego showing): no reason tag, the TEAM-UP tag and the hero's blurb say it.
      return role?.kind === "teamUpCard" && role.present ? null : "needs partner";
    case "card_type_not_playable":
      return "not an action";
    case "already_changed_form":
      return "already flipped";
    default:
      return "illegal";
  }
}

/** A short reason in the app's language, or null for none. */
const handTagOf = (tag: HandTag | null): string | null => (tag === null ? null : handTagWord(tag));
