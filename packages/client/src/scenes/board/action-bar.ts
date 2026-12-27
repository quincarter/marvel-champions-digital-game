/**
 * The action bar: the four basic actions, Undo, End turn, and the advisory line. A layout may give the basic actions a
 * rect of their own (`BoardLayout.basics`), drawn there as starbursts.
 */

import Phaser from "phaser";
import { appSession } from "../../session.js";
import { seatContext } from "../../view/seat-context.js";
import { t } from "../../i18n/translate.js";
import { hit, ink, signal, statHue, status, surface, typeRole } from "../../tokens.js";
import { cssOf, textStyle } from "../../ui/theme.js";
import { fitText, hatchRect, McButton } from "../../ui/widgets.js";
import { specsForShortcuts, type CustomSpecs } from "../../ui/glyph-hints.js";
import { layerTriggerGlyph } from "../../view/input-glyph-model.js";
import type { BoardModel } from "../../view/board-model.js";
import {
  basicPowersLayout,
  burstPoints,
  commitBarLayout,
  type PowerBurst,
  type PowerCell,
} from "../../view/basic-powers-layout.js";
import { changeFormButtonLabel } from "../../view/change-form-label.js";
import type { BasicAction, BasicButtonState } from "../../view/highlights.js";
import type { Rect } from "../../view/layout.js";
import type { BoardDrawContext } from "./context.js";
import { glyphsFitLayout } from "../../view/glyph-placement.js";
import type { ShortcutId } from "../../view/input-shortcuts.js";
import { FORCED_ACTION_CODE } from "../../view/forced-actions.js";
import { basicKindOf, focusKey } from "./selection.js";

const BASICS: readonly BasicAction[] = ["attack", "thwart", "recover", "changeForm"];
const BASIC_SHORTCUT: Readonly<Record<BasicAction, ShortcutId>> = {
  endTurn: "endTurn",
  attack: "attack",
  thwart: "thwart",
  recover: "recover",
  changeForm: "changeForm",
};

/**
 * The action bar, parked at the thumb.
 *
 * Phone stacks it the way the design canvas does — a 44px abilities row over
 * a 52px commit row — because five controls side by side at 375px are five
 * controls nobody can hit. Wider layouts keep them on one line with End turn
 * at the right.
 */
export function drawActionBar(
  ctx: BoardDrawContext,
  rect: Rect,
  model: BoardModel,
  /** `drewBasics` is told what the powers were drawn with, when they are in a rect of their own. */
  options: {
    readonly basics?: Rect;
    readonly drewBasics?: (objects: readonly Phaser.GameObjects.GameObject[]) => void;
  } = {},
): void {
  const { basics } = options;
  const { scene, controller, marks } = ctx;
  const selection = controller.selection;
  // An open mode's prompt box, drawn before the bar, stands over the whole of it: nothing is painted under it.
  const boxed = ctx.frame.promptBox !== null;
  if (!boxed) scene.add.graphics().fillStyle(surface.ink.hex, 1).fillRect(rect.x, rect.y, rect.width, rect.height);

  // A replay is watched, not played: the transport (`scenes/replay-transport.ts`) takes this zone over.
  if (ctx.replay) {
    if (rect.height <= 0) return;
    scene.add
      .text(
        rect.x + 10,
        rect.y + rect.height / 2,
        t("replay.watching"),
        textStyle(typeRole.barTitle, signal.caution.hex),
      )
      .setOrigin(0, 0.5);
    return;
  }

  // Under the box only the basic powers are left to draw, where they have a rect of their own.
  const underBox = ctx.actionsHeld || model.meOut !== null || appSession().store.state.offTurnSeat !== null;
  if (boxed && (!basics || underBox || appSession().store.state.peekSeat !== null)) return;

  // The villain phase is still replaying: the engine is already past it, so End turn and Undo would act on a game the
  // table is not yet showing. They come back when the phase closes. A teammate's side being looked at says so instead
  // (below), so its hand is never taken for the deciding seat's (#1237).
  if (ctx.actionsHeld && appSession().store.state.peekSeat === null) {
    const line = scene.add
      .text(
        rect.x + 10,
        rect.y + rect.height / 2,
        t("board.action.villainReplaying"),
        textStyle(typeRole.barTitle, signal.caution.hex),
      )
      .setOrigin(0, 0.5)
      .setWordWrapWidth(Math.max(1, rect.width - 20))
      .setMaxLines(2);
    // A bar on one side of the table is narrower than two lines of the title size: smaller, never cut short.
    for (let size: number = typeRole.barTitle.size; size > 12 && line.getWrappedText().length > 2; size--)
      line.setFontSize(size - 1);
    return;
  }

  // Acting for a seat whose turn it is not (an Action, RRG "Player Turn" pp. 34-35): the bar says whose cards these
  // are and offers the way back; the basic powers and End turn are the active player's alone, so they are not drawn.
  if (appSession().store.state.offTurnSeat !== null) {
    const back: Rect = { x: rect.x + rect.width - 100, y: rect.y + 4, width: 90, height: hit.target - 8 };
    scene.add
      .text(
        rect.x + 10,
        rect.y + hit.target / 2,
        t("board.action.offTurn", { name: model.me.name }),
        textStyle(typeRole.barTitle, signal.caution.hex),
      )
      .setOrigin(0, 0.5)
      // A narrow bar (the powers elsewhere) wraps the words clear of Back.
      .setWordWrapWidth(basics ? Math.max(1, back.x - rect.x - 20) : null)
      .setMaxLines(basics ? 2 : 1);
    ctx.frame.buttons.push(
      new McButton(scene, {
        kind: "onInk",
        label: t("common.back"),
        type: typeRole.label,
        rect: back,
        onClick: () => appSession().store.leaveOffTurnSeat(),
      }),
    );
    return;
  }

  // Looking at a teammate's side of the table (the team rail's View, or PEEK AT TABLE's seat picker): nothing here is
  // this seat's to do, so the bar names whose side it is and offers the way back to the seat that acts (Esc / B too).
  if (appSession().store.state.peekSeat !== null) {
    const back: Rect = { x: rect.x + rect.width - 110, y: rect.y + 4, width: 100, height: hit.target - 8 };
    scene.add
      .text(
        rect.x + 10,
        rect.y + hit.target / 2,
        t("board.action.lookingAt", { name: model.me.name }),
        textStyle(typeRole.barTitle, signal.caution.hex),
      )
      .setOrigin(0, 0.5)
      .setWordWrapWidth(Math.max(1, back.x - rect.x - 20))
      .setMaxLines(1);
    const backButton = new McButton(scene, {
      kind: "primary",
      label: t("common.back"),
      type: typeRole.label,
      rect: back,
      tint: { fill: signal.caution.hex, ink: surface.ink.hex },
      onClick: () => appSession().store.endSeatPeek(),
    });
    ctx.frame.buttons.push(backButton);
    // While the villain phase is up, its Esc / B ends the look first (`VillainPhaseScene`'s cancel).
    ctx.hints.button(backButton, ["back"], "ink");
    return;
  }

  // A seat that is out has no Actions and no turn to end: say so instead of a row of greyed controls.
  if (model.meOut) {
    scene.add
      .text(
        rect.x + 10,
        rect.y + rect.height / 2,
        model.meOut === "sittingOut"
          ? `${model.me.name} is sitting out this scenario`
          : `${model.me.name} is defeated · watching`,
        textStyle(typeRole.barTitle, signal.caution.hex),
      )
      .setOrigin(0, 0.5)
      .setWordWrapWidth(basics ? Math.max(1, rect.width - 20) : null)
      .setMaxLines(basics ? 2 : 1);
    return;
  }

  const stacked = rect.height >= hit.target + hit.primary;
  // Keys and base pad hints do not fit a phone's bar, but the LT layer's own buttons (A on Attack, LB on Undo, ...) are
  // pad-only and do, so a phone still gets them while a trigger is held.
  // While a direct pick is open the pad's hold layers mean picks (LT + A picks a target, `view/pick-assign.ts`), so the
  // bar's pad glyphs step aside rather than promise Attack or Undo.
  const fits = glyphsFitLayout(ctx.smallScreen);
  const hintOptions = {
    when: (set: string) => (fits || set === "pad") && (set !== "pad" || ctx.controller.pickIds() === null),
  };
  // Spectrum's energy/density/mass forms, Ant-Man/Wasp's Giant form: more than one destination is legal, so the
  // button can no longer say *which* way the flip goes — it opens the "Which form?" picker instead
  // (`view/change-form-choice.ts`, `controller-bar.ts`'s own `drawFormBar`).
  const formSources = controller.formSourcesFor();
  const labels: Record<BasicAction, string> = {
    attack: t("board.action.attack"),
    thwart: t("board.action.thwart"),
    recover: t("board.action.recover"),
    changeForm: changeFormButtonLabel(formSources.length, model.myForm, basics ? false : stacked),
    endTurn: t("board.action.endTurn"),
  };

  // Undo (`view/undo.ts`) sits just before End turn: on the commit row's left when stacked, else between the basic
  // powers and End turn. Drawn, greyed with its reason, for as long as it is the hero's own turn.
  const undo = boxed ? null : controller.undoOffer();
  // "Ask host to undo" (a seated guest's Undo, #881) needs more room than "Undo".
  const asking = undo?.kind === "ask" && undo.own === undefined;
  const split = basics ? commitBarLayout(rect, undo ? (asking ? "asking" : "undo") : "none") : null;
  const undoWidth = undo
    ? stacked
      ? Math.min(asking ? 150 : 110, rect.width * (asking ? 0.4 : 0.3))
      : Math.min(asking ? 150 : 110, rect.width * (asking ? 0.18 : 0.14))
    : 0;
  const undoGap = undo ? 6 : 0;
  const endTurnWidth = stacked ? rect.width - 20 - undoWidth - undoGap : Math.min(180, rect.width * 0.28);
  const basicsWidth = stacked ? rect.width - 20 : rect.width - endTurnWidth - 30 - undoWidth - undoGap;
  const cellWidth = (basicsWidth - (BASICS.length - 1) * 6) / BASICS.length;

  const attackSpecs: CustomSpecs = (set, snapshot, held) => {
    const own = specsForShortcuts([BASIC_SHORTCUT.attack], snapshot, set === "pad" ? held : null);
    if (own || set !== "pad" || held !== null) return own;
    const trigger = layerTriggerGlyph("lt", snapshot.state, snapshot.settings);
    return trigger ? [trigger] : null;
  };

  // In a rect of their own, a power is shown when the identity has its number or someone could use it (an ally while
  // the identity is an alter-ego); the order there is Thwart, Attack, Recover, then DEF.
  const statOf = (key: PowerBurst) => model.me.stats.find((tile) => tile.label === STAT_OF[key]);
  const powers = basics
    ? basicPowersLayout(
        basics,
        (["thwart", "attack", "recover", "defend"] as const).filter((key) => {
          if (statOf(key)) return true;
          if (key === "defend") return false;
          const state = marks?.basics.find((basic) => basic.action === key);
          return Boolean(state?.enabled || state?.loading);
        }),
      )
    : null;

  const basicsFrom = scene.children.list.length;
  BASICS.forEach((action, index) => {
    const power = powers?.cells.find((entry) => entry.key === action) ?? null;
    if (powers && action !== "changeForm" && !power) return;
    const button = marks?.basics.find((basic) => basic.action === action);
    const targeting =
      (selection.kind === "targeting" && basicKindOf(selection.action) === action) ||
      (selection.kind === "dividingPower" && basicKindOf(selection.choice.action) === action);
    const cell: Rect = powers
      ? (power?.rect ?? powers.flip)
      : { x: rect.x + 10 + index * (cellWidth + 6), y: rect.y + 4, width: cellWidth, height: hit.target - 8 };
    // The why line is held inside whichever rect the button is in.
    const home = basics ?? rect;
    ctx.frame.focusRects.set(focusKey({ kind: "basic", action }), cell);
    // A status owns the button it cancels (Components.dc.html section 05):
    // stunned hatches Attack, confused hatches Thwart, in that status's hue.
    // Still pressable when the engine allows it — attacking while stunned is a
    // legal play that spends the stun, and sometimes the right one.
    const basic = action === "attack" || action === "thwart" ? action : null;
    const cancelledBy =
      basic && model.me.disabledActions.includes(basic) ? status[basic === "attack" ? "stunned" : "confused"] : null;
    // How many characters could go. More than one opens the "Attack with" picker, so the count is on the button;
    // and the ✕ only stays while every one of them is cancelled — a stunned hero with a ready ally can still attack.
    const cancelled = basic ? controller.powerCancelledFor(basic) : [];
    const allCancelled = cancelled.every(Boolean);
    const choosingSource = selection.kind === "choosingSource" && selection.power === action;
    const choosingForm = action === "changeForm" && selection.kind === "choosingForm";
    const choosingStat = action === "thwart" && selection.kind === "choosingThwartStat";
    // A greyed basic button says why on hover (pointer, focus) and on press (touch, Enter), as Undo does: "threat
    // cannot be removed from … (crisis icon: Team Leader on Hobgoblin)" (#1298), "Your alter-ego is exhausted …" (#1441).
    // The bar is rebuilt on every change, so which button shows its line is kept per scene (`basicWhyShown`).
    const why = button?.reason ? button.reason.charAt(0).toUpperCase() + button.reason.slice(1) : null;
    // Built only while shown (not hidden), so a greyed button's reason is never a second copy of a card's tag text.
    // Recover and Change form too (#1441): a greyed Recover that said nothing left its player guessing why.
    const canWhy = Boolean(button && !button.enabled && why);
    let whyLine: Phaser.GameObjects.Container | null =
      canWhy && why && basicWhyShown.get(scene) === action ? drawWhyLine(scene, home, cell, why, why) : null;
    const hideWhy = (): void => {
      whyLine?.destroy();
      whyLine = null;
      if (basicWhyPlate.get(scene)?.action === action) basicWhyPlate.delete(scene);
    };
    if (whyLine) basicWhyPlate.set(scene, { action, hide: hideWhy });
    // One reason on the bar at a time (#1444 review): showing this one hides whichever other button's is up, since a
    // phone tap's line outlives its touch and no hover-off comes to clear it.
    const showWhy = (shown: boolean): void => {
      if (!shown) {
        if (basicWhyShown.get(scene) === action) basicWhyShown.delete(scene);
        hideWhy();
        return;
      }
      const other = basicWhyPlate.get(scene);
      if (other && other.action !== action) other.hide();
      basicWhyShown.set(scene, action);
      if (!whyLine && why) whyLine = drawWhyLine(scene, home, cell, why, why);
      if (whyLine) basicWhyPlate.set(scene, { action, hide: hideWhy });
    };
    const chosen = targeting || choosingSource || choosingForm || choosingStat;
    const words = cancelledBy && allCancelled ? `${labels[action]} ✕` : labels[action];
    let burst: ((over: boolean) => void) | null = null;
    const basicButton = new McButton(scene, {
      kind: "onInk",
      label: words,
      ...(cancelled.length > 1 ? { value: `×${cancelled.length}` } : {}),
      ...(action === "changeForm" && formSources.length > 1 ? { value: `×${formSources.length}` } : {}),
      type: typeRole.label,
      rect: cell,
      enabled: button?.enabled ?? false,
      selected: chosen,
      ...(cancelledBy ? { hatch: cancelledBy.hex } : {}),
      ...(button?.reason ? { reason: button.reason } : {}),
      ...(canWhy
        ? {
            // A finger's lift ends its touch hover in the same input event as the tap, after it: that hover-off would
            // hide the line the tap just showed, so a phone never saw it (#1441). One from a later frame still hides it.
            onHover: (over: boolean) => {
              burst?.(over);
              const pressed = basicWhyPress.get(scene);
              if (!over && pressed?.action === action && pressed.frame === scene.game.loop.frame) return;
              showWhy(over);
            },
            onUnavailablePress: () => {
              basicWhyPress.set(scene, { action, frame: scene.game.loop.frame });
              showWhy(true);
            },
          }
        : { onHover: (over: boolean) => burst?.(over) }),
      // Still loading its targets: a press waits for them, or tries again after a failed fill (`chooseBasic`).
      ...(button?.loading ? { onUnavailablePress: () => controller.chooseBasic(action) } : {}),
      onClick: () => controller.chooseBasic(action),
    });
    ctx.frame.buttons.push(basicButton);
    if (power) {
      // The button keeps its press, hover and focus; the starburst and word are what is seen.
      for (const child of basicButton.container.list as unknown as Phaser.GameObjects.Text[]) {
        if ((child as unknown) !== basicButton.pressZone) child.setVisible(false);
      }
      const stat = statOf(power.key);
      burst = drawPowerBurst(scene, power, {
        value: stat?.value ?? "—",
        bonus: stat?.bonus ?? 0,
        word: cancelled.length > 1 ? `${words} ×${cancelled.length}` : words,
        button,
        selected: chosen,
        hatch: cancelledBy?.hex ?? null,
      });
    }
    if (button?.loading) drawLoadingSpinner(scene, cell);
    const specs = action === "attack" ? attackSpecs : null;
    if (power) {
      // In the burst's corner: there is no room beside the word.
      ctx.hints.custom(
        (set, snapshot, held) => {
          if (!hintOptions.when(set)) return null;
          if (specs) return specs(set, snapshot, held, null);
          return specsForShortcuts([BASIC_SHORTCUT[action]], snapshot, set === "pad" ? held : null);
        },
        GLYPH_ON_BURST,
        () => ({ x: cell.x, y: cell.y + GLYPH_ON_BURST / 2 }),
      );
      return;
    }
    ctx.hints.button(
      basicButton,
      [BASIC_SHORTCUT[action]],
      "ink",
      // Attack also carries the resting LT glyph, beside its word like any button glyph (the label moves over for it):
      // above the bar it covered the leftmost hand pile. One entry, so the two never fight over the label's nudge; the
      // pad's own Attack glyph only shows while LT is held, when the trigger glyph hides.
      action === "attack" ? { ...hintOptions, specs: attackSpecs } : hintOptions,
    );
  });

  if (basics) options.drewBasics?.(scene.children.list.slice(basicsFrom));

  // The one red fill in the bar: the forward action of the table.
  const endTurn = marks?.basics.find((basic) => basic.action === "endTurn");
  const owedReason = endTurn?.code === FORCED_ACTION_CODE && endTurn.reason ? endTurn.reason : null;
  const endTurnRect: Rect = split
    ? split.endTurn
    : stacked
      ? { x: rect.x + 10 + undoWidth + undoGap, y: rect.y + hit.target, width: endTurnWidth, height: hit.primary - 6 }
      : { x: rect.x + rect.width - endTurnWidth - 10, y: rect.y + 4, width: endTurnWidth, height: hit.primary - 10 };
  controller.setUndoHover(false);
  let why: Phaser.GameObjects.Container | null = null;
  if (undo) {
    const undoRect: Rect = split?.undo
      ? split.undo
      : stacked
        ? { x: rect.x + 10, y: endTurnRect.y, width: undoWidth, height: endTurnRect.height }
        : { x: endTurnRect.x - undoGap - undoWidth, y: rect.y + 4, width: undoWidth, height: hit.target - 8 };
    ctx.frame.focusRects.set(focusKey({ kind: "undo" }), undoRect);
    why = drawWhyLine(scene, rect, undoRect, undo.kind === "unavailable" ? undo.reason : null, controller.undoWhy());
    const undoButton = new McButton(scene, {
      kind: "onInk",
      // Taking the previous hero's End turn back (`view/end-turn-takeback.ts`) reads as what it is.
      label:
        undo.kind === "ask"
          ? undo.own
            ? t("board.action.undo")
            : t("ask.undo")
          : undo.kind === "available" && undo.command.type === "endTurn"
            ? t("board.action.nevermind")
            : t("board.action.undo"),
      type: typeRole.label,
      rect: undoRect,
      enabled: undo.kind === "available" || undo.kind === "ask",
      ...(undo.kind === "unavailable" ? { reason: undo.reason } : {}),
      // A greyed Undo says why on hover (pointer), on focus (keyboard) and on press (touch, Enter, Z): the label
      // below is drawn hidden when there is nothing to say and toggled here without a redraw.
      onHover: (over) => {
        controller.setUndoHover(over);
        why?.setVisible(controller.undoWhy() !== null);
      },
      onUnavailablePress: () => void controller.undo(),
      onClick: () => void controller.undo(),
    });
    ctx.frame.buttons.push(undoButton);
    ctx.hints.button(undoButton, ["undo"], "ink", hintOptions);
  }
  const defend = powers?.cells.find((entry) => entry.key === "defend");
  if (defend) {
    const stat = statOf("defend");
    drawPowerBurst(scene, defend, {
      value: stat?.value ?? "—",
      bonus: stat?.bonus ?? 0,
      word: t("board.action.defend"),
    });
  }
  // End turn and Undo are under an open prompt box, and so is the advisory line: the box says it.
  if (boxed) return;
  ctx.frame.focusRects.set(focusKey({ kind: "basic", action: "endTurn" }), endTurnRect);
  const endTurnButton = new McButton(scene, {
    kind: "primary",
    // A Forced Action still owed (a Trance, a Temptation): End turn waits for it, and says which card.
    label: (stacked || split) && owedReason ? owedReason : t("board.action.endTurn"),
    type: split ? { ...typeRole.barTitle, size: END_TURN_SIZE } : typeRole.barTitle,
    rect: endTurnRect,
    enabled: endTurn?.enabled ?? false,
    ...(endTurn?.reason ? { reason: endTurn.reason } : {}),
    onClick: () => void controller.dispatchExample("endTurn"),
  });
  ctx.frame.buttons.push(endTurnButton);
  ctx.hints.button(endTurnButton, ["endTurn"], "ink", hintOptions);

  // The advisory line: a prompt while targeting, otherwise the engine's last
  // rejection. Caution yellow, never red — red is the action, not the alarm.
  const message =
    selection.kind === "targeting"
      ? selection.prompt
      : selection.kind === "paying"
        ? "" // The payment bar above the hand is already saying it.
        : (appSession().store.state.error ?? "");
  if (message && seatContext()) {
    // A room game's refusal ("The host did not accept that move.") is a plate clear of the screen edge, on every layout.
    const width = Math.min(rect.width - 16, 460);
    const text = scene.add
      .text(0, 0, message, { ...textStyle(typeRole.body, signal.caution.hex), wordWrap: { width: width - 20 } })
      .setOrigin(0, 0)
      .setDepth(900);
    const height = text.height + 14;
    const x = rect.x + 8;
    const y = rect.y - height - 8;
    const plate = scene.add.graphics().setDepth(899);
    plate.fillStyle(surface.ink.hex, 1).fillRect(x, y, width, height);
    plate.lineStyle(2, signal.caution.hex, 1).strokeRect(x + 1, y + 1, width - 2, height - 2);
    text.setPosition(x + 10, y + 7);
  } else if (message && split) {
    // Over the buttons, where a tall enough bar has room.
    const lines = Math.floor((endTurnRect.y - rect.y - 4) / 18);
    if (lines > 0)
      scene.add
        .text(rect.x + 8, rect.y + 2, message, textStyle(typeRole.body, signal.caution.hex))
        .setWordWrapWidth(Math.max(1, rect.width - 16))
        .setMaxLines(lines);
  } else if (message && !stacked) {
    scene.add
      .text(rect.x + 10, rect.y + rect.height - 14, message, textStyle(typeRole.body, signal.caution.hex))
      .setOrigin(0, 0.5)
      .setMaxLines(1);
  }
}

const STAT_OF = { thwart: "THW", attack: "ATK", recover: "REC", defend: "DEF" } as const;
const BURST_HUE = { thwart: statHue.thw, attack: statHue.atk, recover: statHue.rec, defend: statHue.def } as const;
const END_TURN_SIZE = 28;
const GLYPH_ON_BURST = 18;

/**
 * A basic power in its own rect: the starburst with the stat in it and the word under it. With no `button` it is a
 * number only (DEF), faded like a greyed one. Returns the redraw for the pointer arriving or leaving.
 */
function drawPowerBurst(
  scene: Phaser.Scene,
  cell: PowerCell,
  shown: {
    readonly value: string;
    readonly bonus: number;
    readonly word: string;
    readonly button?: BasicButtonState | undefined;
    readonly selected?: boolean;
    readonly hatch?: number | null;
  },
): (over: boolean) => void {
  const { cx, cy, radius } = cell.burst;
  const enabled = shown.button?.enabled ?? false;
  const alpha = enabled || shown.selected ? 1 : ink.disabled;
  const points = burstPoints(cx, cy, radius).map((point) => new Phaser.Math.Vector2(point.x, point.y));
  const g = scene.add.graphics();
  const paint = (over: boolean): void => {
    g.clear();
    g.fillStyle(BURST_HUE[cell.key].hex, alpha).fillPoints(points, true);
    g.lineStyle(2, surface.ink.hex, alpha).strokePoints(points, true, true);
    // A paper edge says "chosen" or "under the pointer" without leaning on a color.
    if (shown.selected || (over && enabled)) {
      g.lineStyle(shown.selected ? 4 : 2, surface.paperOnInk.hex, 1).strokePoints(points, true, true);
    }
  };
  paint(false);
  const outline = cssOf(surface.inkOnHue.hex, 1);
  if (shown.hatch !== null && shown.hatch !== undefined) {
    const { rect } = cell;
    const hatched = scene.add.graphics();
    hatchRect(hatched, rect, shown.hatch, 0.55, 10, 4);
    hatched.lineStyle(3, shown.hatch, 1).strokeRect(rect.x + 1.5, rect.y + 1.5, rect.width - 3, rect.height - 3);
  }
  scene.add
    .text(cx, cy, shown.value, textStyle(typeRole.stat, surface.paperOnInk.hex, alpha))
    .setOrigin(0.5)
    .setFontSize(Math.round(radius))
    .setStroke(outline, 3);
  if (shown.bonus !== 0) {
    scene.add
      .text(
        cx + radius,
        cy - radius * 0.7,
        `${shown.bonus > 0 ? "+" : "−"}${Math.abs(shown.bonus)}`,
        textStyle(typeRole.label, surface.paperOnInk.hex),
      )
      .setOrigin(0.5)
      .setStroke(outline, 3);
  }
  const word = scene.add
    .text(cell.word.x, cell.word.y, shown.word, textStyle(typeRole.label, surface.paperOnInk.hex, alpha))
    .setOrigin(0.5)
    .setStroke(outline, 3);
  fitText(word, cell.word.width, typeRole.label.size);
  return paint;
}

/**
 * A small spinner at the right end of a basic power still waiting on its targets (`BasicButtonState.loading`, #1365):
 * the greyed button reads as loading rather than unavailable for the moment the targets take. Held still under reduced
 * motion. The bar is rebuilt when the targets land, which takes the spinner (and its tween) away with it.
 */
/** Below this cell width the label fills the button, so the loading spinner moves to its corner. */
const SPINNER_BESIDE_LABEL_MIN_WIDTH = 120;

function drawLoadingSpinner(scene: Phaser.Scene, cell: Rect): void {
  // A phone's narrow cell has no room beside its label: the spinner sits small in the top-right corner instead.
  const narrow = cell.width < SPINNER_BESIDE_LABEL_MIN_WIDTH;
  const radius = narrow ? 4 : Math.max(4, Math.min(7, cell.height / 2 - 8));
  const x = cell.x + cell.width - radius - (narrow ? 5 : 7);
  const y = narrow ? cell.y + radius + 5 : cell.y + cell.height / 2;
  const spinner = scene.add.graphics({ x, y }).setDepth(5);
  spinner.lineStyle(2.5, surface.paper.hex, 0.25).strokeCircle(0, 0, radius);
  spinner.lineStyle(2.5, surface.paper.hex, 1);
  spinner.beginPath();
  spinner.arc(0, 0, radius, 0, Math.PI * 0.6);
  spinner.strokePath();
  if (appSession().settings.reducedMotion) return;
  const spin = scene.tweens.add({ targets: spinner, angle: 360, duration: 900, repeat: -1 });
  spinner.once("destroy", () => spin.remove());
}

/** The greyed Attack or Thwart whose why line is showing, per board scene: hover or a press shows it, leaving hides it. */
const basicWhyShown = new WeakMap<Phaser.Scene, string>();
/** The greyed basic button last pressed and the frame it was in, so that same tap's touch hover-off leaves its line up. */
const basicWhyPress = new WeakMap<Phaser.Scene, { readonly action: string; readonly frame: number }>();
/** The one reason plate drawn on the bar right now and how to take it down (`showWhy`). */
const basicWhyPlate = new WeakMap<Phaser.Scene, { readonly action: string; readonly hide: () => void }>();

/**
 * The line that says why a button is greyed (Undo, Attack, Thwart; or what Undo just did), as a small caution-ruled plate
 * just above the button, clamped inside the bar's width. Always built when there is something to say, hidden until the
 * pointer or focus is on the button; a notice (a press, Z, an undo) shows at once. Returns the container so hover can
 * toggle it.
 */
function drawWhyLine(
  scene: Phaser.Scene,
  bar: Rect,
  button: Rect,
  reason: string | null,
  shown: string | null,
): Phaser.GameObjects.Container {
  const container = scene.add.container(0, 0).setDepth(900);
  const line = shown ?? reason;
  if (!line) return container;
  const maxWidth = Math.min(bar.width - 16, 320);
  const text = scene.add
    .text(0, 0, line, { ...textStyle(typeRole.label, signal.caution.hex), wordWrap: { width: maxWidth - 16 } })
    .setOrigin(0, 0);
  const width = Math.min(maxWidth, text.width + 16);
  const height = text.height + 10;
  const x = Math.max(bar.x + 8, Math.min(button.x + button.width - width, bar.x + bar.width - width - 8));
  const y = button.y - height - 4;
  const plate = scene.add.graphics();
  plate.fillStyle(surface.ink.hex, 1).fillRect(x, y, width, height);
  plate.lineStyle(2, signal.caution.hex, 1).strokeRect(x + 1, y + 1, width - 2, height - 2);
  text.setPosition(x + 8, y + 5);
  container.add([plate, text]);
  container.setVisible(shown !== null);
  return container;
}
