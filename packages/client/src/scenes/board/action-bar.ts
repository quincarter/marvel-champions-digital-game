/**
 * The action bar: the four basic actions, Undo, End turn, and the advisory line. A layout may give the basic actions a
 * rect of their own (`BoardLayout.basics`), drawn there by `basic-powers.ts`.
 */

import Phaser from "phaser";
import { appSession } from "../../session.js";
import { seatContext } from "../../view/seat-context.js";
import { t } from "../../i18n/translate.js";
import { hit, signal, surface, typeRole } from "../../tokens.js";
import { cssOf, textStyle } from "../../ui/theme.js";
import { fitWrapped, McButton } from "../../ui/widgets.js";
import { undoIcon } from "../../ui/action-icons.js";
import type { BoardModel } from "../../view/board-model.js";
import { commitBarLayout } from "../../view/basic-powers-layout.js";
import type { BasicAction } from "../../view/highlights.js";
import { rectsOverlap, type Rect } from "../../view/layout.js";
import type { ShortcutId } from "../../view/input-shortcuts.js";
import type { BoardDrawContext } from "./context.js";
import { FORCED_ACTION_CODE } from "../../view/forced-actions.js";
import { focusKey } from "./selection.js";
import {
  barHintOptions,
  drawBasicButton,
  drawWhyLine,
  marksButtons,
  phoneWhyRoom,
  undoWhyTakesOver,
  WHY_OVER_HINTS,
} from "./basic-button.js";

const BASICS: readonly BasicAction[] = ["attack", "thwart", "recover", "changeForm"];
const END_TURN_SIZE = 28;

/** The rows the "Looking at" line may take, and the size each starts from: the first that reads well is used. */
const NARROW_ROWS = [
  [2, typeRole.barTitle.size],
  [3, 13],
  [4, 11],
] as const;
const WIDE_ROWS = [
  [1, typeRole.barTitle.size],
  [2, 18],
] as const;
/** How far a line shrinks before it takes another row instead. */
const ROW_SHRINK = 8;

/** Whose side of the table it is while a teammate's is looked at, and the way back to the seat that acts. */
function drawLookingAt(
  ctx: BoardDrawContext,
  model: BoardModel,
  rect: Rect,
  plated: boolean,
  stacked: {
    readonly back: Rect;
    readonly place: (line: Phaser.GameObjects.Text, back: Rect) => void;
  } | null = null,
): void {
  // Beside a sideways phone's hand the bar holds the line on two rows, and a smaller button.
  const narrow = rect.width < 260;
  const width = narrow ? 64 : 100;
  const back: Rect = stacked?.back ?? {
    x: rect.x + rect.width - width - 10,
    y: rect.y + 4,
    width,
    height: hit.target - 8,
  };
  const words = t("board.action.lookingAt", { name: model.me.name });
  const line = ctx.scene.add
    .text(rect.x + 10, rect.y + hit.target / 2, words, textStyle(typeRole.barTitle, signal.caution.hex))
    .setOrigin(0, 0.5)
    // Phaser adds a plate's padding outside the wrap width.
    .setWordWrapWidth(Math.max(1, back.x - rect.x - 20 - (plated ? 12 : 0)))
    .setMaxLines(narrow ? 2 : 1);
  if (!stacked) {
    const room = back.x - rect.x - (narrow ? 28 : 20) - (plated && !narrow ? 12 : 0);
    // A longer name takes another row of smaller letters before anything is cut.
    for (const [rows, size] of narrow ? NARROW_ROWS : WIDE_ROWS) {
      line.setText(words).setMaxLines(rows);
      fitWrapped(line, room, rows, size);
      if (!line.text.endsWith("…") && Number.parseFloat(String(line.style.fontSize)) >= size - ROW_SHRINK) break;
    }
  }
  if (plated) line.setPadding(6, 3, 6, 3).setBackgroundColor(cssOf(surface.ink.hex));
  line.setY(Math.max(rect.y + hit.target / 2, rect.y + line.height / 2 + 2));
  // Four rows are taller than the bar: they rise over it rather than run off the screen.
  line.setY(Math.min(line.y, Math.max(rect.y + rect.height, back.y + back.height) - line.height / 2));
  stacked?.place(line, back);
  const button = new McButton(ctx.scene, {
    kind: "primary",
    label: t("common.back"),
    type: typeRole.label,
    rect: back,
    tint: { fill: signal.caution.hex, ink: surface.ink.hex },
    onClick: () => appSession().store.endSeatPeek(),
  });
  ctx.frame.buttons.push(button);
  // While the villain phase is up, its Esc / B ends the look first (`VillainPhaseScene`'s cancel).
  ctx.hints.button(button, ["back"], "ink");
}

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
  /** `powersElsewhere`: the basic powers have a rect of their own, so the bar holds only Undo and End turn. */
  { powersElsewhere = false }: { readonly powersElsewhere?: boolean } = {},
): void {
  const { scene, controller, marks } = ctx;
  const selection = controller.selection;
  // An open mode's prompt box, drawn before the bar, stands over the whole of it: nothing is painted under it. One that
  // keeps clear of the bar's end leaves End turn in view, greyed until its question is answered.
  const { promptBox } = ctx.frame;
  const aside =
    ctx.looseCards === true &&
    selection.kind === "targeting" &&
    promptBox !== null &&
    promptBox.x + promptBox.width < rect.x + rect.width;
  const boxed = promptBox !== null && !aside;
  // Loose cards lie on the layout's own ground, which the bar leaves showing: only its words get ink behind them.
  if (!boxed && !ctx.looseCards)
    scene.add.graphics().fillStyle(surface.ink.hex, 1).fillRect(rect.x, rect.y, rect.width, rect.height);
  const plated = (text: Phaser.GameObjects.Text): Phaser.GameObjects.Text =>
    ctx.looseCards ? text.setPadding(6, 3, 6, 3).setBackgroundColor(cssOf(surface.ink.hex)) : text;
  // Phaser adds a plate's padding outside the wrap width, so the words wrap that much narrower.
  const wrap = (width: number): number => Math.max(1, width - (ctx.looseCards ? 12 : 0));
  // A line centred on the first row of controls, kept inside the bar when it wraps.
  const onFirstRow = (line: Phaser.GameObjects.Text): void => {
    line.setY(Math.max(rect.y + hit.target / 2, rect.y + line.height / 2 + 2));
  };

  // The villain phase's dock has taken its room.
  if (rect.height < hit.target && !ctx.replay) {
    // Whose side it is, and the way back, are never left out: they stand over the foot of that seat's hand.
    if (appSession().store.state.peekSeat !== null) {
      const { hand } = ctx.zones;
      drawLookingAt(ctx, model, { ...hand, y: hand.y + hand.height - hit.target, height: hit.target }, true);
      return;
    }
    const refused = appSession().store.state.error;
    if (refused && seatContext()) drawRefusal(scene, rect, refused);
    return;
  }

  // A replay is watched, not played: the transport (`scenes/replay-transport.ts`) takes this zone over.
  if (ctx.replay) {
    if (rect.height <= 0) return;
    plated(
      scene.add.text(
        rect.x + 10,
        rect.y + rect.height / 2,
        t("replay.watching"),
        textStyle(typeRole.barTitle, signal.caution.hex),
      ),
    ).setOrigin(0, 0.5);
    return;
  }

  // Beside the box the bar holds End turn alone, so a seat with none to end gets nothing there: the box has its way out.
  const { offTurnSeat, peekSeat } = appSession().store.state;
  if (boxed || (aside && (ctx.actionsHeld || offTurnSeat !== null || peekSeat !== null || model.meOut))) return;

  // The villain phase is still replaying: the engine is already past it, so End turn and Undo would act on a game the
  // table is not yet showing. They come back when the phase closes. A teammate's side being looked at says so instead
  // (below), so its hand is never taken for the deciding seat's (#1237).
  if (ctx.actionsHeld && appSession().store.state.peekSeat === null) {
    const line = plated(
      scene.add.text(
        rect.x + 10,
        rect.y + rect.height / 2,
        t("board.action.villainReplaying"),
        textStyle(typeRole.barTitle, signal.caution.hex),
      ),
    )
      .setOrigin(0, 0.5)
      .setWordWrapWidth(wrap(rect.width - 20));
    // A bar on one side of the table is narrower than two lines of the title size: smaller, never cut short.
    // `getWrappedText` gives every line whatever the line limit, which is set once the size is chosen.
    if (powersElsewhere) {
      for (let size: number = typeRole.barTitle.size; size > 12 && line.getWrappedText().length > 2; size--)
        line.setFontSize(size - 1);
      // Narrower still (a couch-mode window of 500), the whole sentence takes the lines it needs.
      line.setMaxLines(4);
    } else line.setMaxLines(2);
    return;
  }

  // Too narrow for the words and Back side by side (a side of the table beside a docked villain phase): Back takes the
  // bar's foot and the words the whole width over it.
  const stackBack = powersElsewhere && rect.width < 230 && rect.height >= 80;
  const backAt = (width: number): Rect =>
    stackBack
      ? {
          x: rect.x + 6,
          y: rect.y + rect.height - (hit.target - 8) - 4,
          width: rect.width - 12,
          height: hit.target - 8,
        }
      : { x: rect.x + rect.width - width - 10, y: rect.y + 4, width, height: hit.target - 8 };
  const whose = (line: Phaser.GameObjects.Text, back: Rect): void => {
    if (!stackBack) return;
    line.setPosition(rect.x + 8, rect.y + (back.y - rect.y) / 2).setWordWrapWidth(wrap(rect.width - 16));
    for (let size: number = typeRole.barTitle.size; size > 12 && line.getWrappedText().length > 2; size--)
      line.setFontSize(size - 1);
    line.setMaxLines(3);
  };

  // Acting for a seat whose turn it is not (an Action, RRG "Player Turn" pp. 34-35): the bar says whose cards these
  // are and offers the way back; the basic powers and End turn are the active player's alone, so they are not drawn.
  if (appSession().store.state.offTurnSeat !== null) {
    const back = backAt(90);
    const offTurn = plated(
      scene.add.text(
        rect.x + 10,
        rect.y + hit.target / 2,
        t("board.action.offTurn", { name: model.me.name }),
        textStyle(typeRole.barTitle, signal.caution.hex),
      ),
    )
      .setOrigin(0, 0.5)
      // A narrow bar (the powers elsewhere) wraps the words clear of Back.
      .setWordWrapWidth(powersElsewhere ? wrap(back.x - rect.x - 20) : null)
      .setMaxLines(powersElsewhere ? 2 : 1);
    onFirstRow(offTurn);
    whose(offTurn, back);
    ctx.frame.buttons.push(
      new McButton(scene, {
        kind: "onInk",
        ...(ctx.looseCards ? { look: "leaning" as const } : {}),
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
    drawLookingAt(ctx, model, rect, ctx.looseCards === true, stackBack ? { back: backAt(100), place: whose } : null);
    return;
  }

  // A seat that is out has no Actions and no turn to end: say so instead of a row of greyed controls.
  if (model.meOut) {
    plated(
      scene.add.text(
        rect.x + 10,
        rect.y + rect.height / 2,
        model.meOut === "sittingOut"
          ? `${model.me.name} is sitting out this scenario`
          : `${model.me.name} is defeated · watching`,
        textStyle(typeRole.barTitle, signal.caution.hex),
      ),
    )
      .setOrigin(0, 0.5)
      .setWordWrapWidth(powersElsewhere ? wrap(rect.width - 20) : null)
      .setMaxLines(powersElsewhere ? 2 : 1);
    return;
  }

  const stacked = rect.height >= hit.target + hit.primary;
  const hintOptions = barHintOptions(ctx);
  const hint = (button: McButton, id: ShortcutId): void =>
    ctx.cornerGlyphs
      ? ctx.hints.corner(button.rect, [id], { ...hintOptions, wordsTop: button.labelBox.top })
      : ctx.hints.button(button, [id], "ink", hintOptions);

  // Undo (`view/undo.ts`) sits just before End turn: on the commit row's left when stacked, else between the basic
  // powers and End turn. Drawn, greyed with its reason, for as long as it is the hero's own turn.
  const undo = aside ? null : controller.undoOffer();
  // "Ask host to undo" (a seated guest's Undo, #881) needs more room than "Undo".
  const asking = undo?.kind === "ask" && undo.own === undefined;
  const split = powersElsewhere ? commitBarLayout(rect, undo ? (asking ? "asking" : "undo") : "none") : null;
  const undoWidth = undo
    ? stacked
      ? Math.min(asking ? 150 : 110, rect.width * (asking ? 0.4 : 0.3))
      : Math.min(asking ? 150 : 110, rect.width * (asking ? 0.18 : 0.14))
    : 0;
  const undoGap = undo ? 6 : 0;
  const endTurnWidth = stacked ? rect.width - 20 - undoWidth - undoGap : Math.min(180, rect.width * 0.28);
  const basicsWidth = stacked ? rect.width - 20 : rect.width - endTurnWidth - 30 - undoWidth - undoGap;
  const cellWidth = (basicsWidth - (BASICS.length - 1) * 6) / BASICS.length;

  // In a rect of their own the powers are drawn there instead (`basic-powers.ts`).
  if (!powersElsewhere) {
    BASICS.forEach((action, index) => {
      const cell: Rect = {
        x: rect.x + 10 + index * (cellWidth + 6),
        y: rect.y + 4,
        width: cellWidth,
        height: hit.target - 8,
      };
      drawBasicButton(ctx, model, action, { cell, home: rect, stacked });
    });
  }

  // The one red fill in the bar: the forward action of the table.
  const endTurn = marks?.basics.find((basic) => basic.action === "endTurn");
  const owedReason = endTurn?.code === FORCED_ACTION_CODE && endTurn.reason ? endTurn.reason : null;
  const endTurnRect: Rect = split
    ? split.endTurn
    : stacked
      ? { x: rect.x + 10 + undoWidth + undoGap, y: rect.y + hit.target, width: endTurnWidth, height: hit.primary - 6 }
      : { x: rect.x + rect.width - endTurnWidth - 10, y: rect.y + 4, width: endTurnWidth, height: hit.primary - 10 };
  if (aside && rectsOverlap(promptBox, endTurnRect)) return;
  controller.setUndoHover(false);
  let why: Phaser.GameObjects.Container | null = null;
  if (undo) {
    const undoRect: Rect = split?.undo
      ? split.undo
      : stacked
        ? { x: rect.x + 10, y: endTurnRect.y, width: undoWidth, height: endTurnRect.height }
        : { x: endTurnRect.x - undoGap - undoWidth, y: rect.y + 4, width: undoWidth, height: hit.target - 8 };
    ctx.frame.focusRects.set(focusKey({ kind: "undo" }), undoRect);
    const reason = undo.kind === "unavailable" ? t(undo.reason) : null;
    why = drawWhyLine(scene, rect, undoRect, reason, controller.undoWhy(), phoneWhyRoom(ctx) ?? undefined);
    // The reason stands where End turn's and Undo's badges do on loose cards: it is read over them.
    if (ctx.looseCards) why.setDepth(WHY_OVER_HINTS);
    // The panel table's bar keeps both, each over its own button.
    const line = why;
    const showsAlone = (): void => {
      if (ctx.looseCards && controller.undoWhy() !== null) undoWhyTakesOver(scene, line);
    };
    showsAlone();
    const undoButton = new McButton(scene, {
      kind: "onInk",
      ...(ctx.looseCards ? { look: "leaning" as const } : {}),
      // Taking the previous hero's End turn back (`view/end-turn-takeback.ts`) reads as what it is.
      label:
        undo.kind === "ask"
          ? undo.own
            ? t("board.action.undo")
            : t("ask.undo")
          : undo.kind === "available" && undo.command.type === "endTurn" && undoRect.width >= 80
            ? t("board.action.nevermind")
            : t("board.action.undo"),
      type: typeRole.label,
      rect: undoRect,
      ...(marksButtons(ctx) ? { icon: undoIcon } : {}),
      enabled: undo.kind === "available" || undo.kind === "ask",
      ...(undo.kind === "unavailable" ? { reason: t(undo.reason) } : {}),
      // A greyed Undo says why on hover (pointer), on focus (keyboard) and on press (touch, Enter, Z): the label
      // below is drawn hidden when there is nothing to say and toggled here without a redraw.
      onHover: (over) => {
        controller.setUndoHover(over);
        why?.setVisible(controller.undoWhy() !== null);
        showsAlone();
      },
      onUnavailablePress: () => void controller.undo(),
      onClick: () => void controller.undo(),
    });
    ctx.frame.buttons.push(undoButton);
    hint(undoButton, "undo");
  }
  if (!aside) ctx.frame.focusRects.set(focusKey({ kind: "basic", action: "endTurn" }), endTurnRect);
  const waiting = ctx.waitingOnTurn === true;
  const endTurnButton = new McButton(scene, {
    kind: waiting ? "onInk" : "primary",
    ...(ctx.looseCards ? { look: "leaning" as const } : {}),
    // A Forced Action still owed (a Trance, a Temptation): End turn waits for it, and says which card.
    label: waiting
      ? t("board.action.waiting")
      : (stacked || split) && owedReason
        ? owedReason
        : t("board.action.endTurn"),
    type: split ? { ...typeRole.barTitle, size: END_TURN_SIZE } : typeRole.barTitle,
    rect: endTurnRect,
    ...(split && !waiting && !owedReason && endTurn?.enabled && model.coming ? { note: model.coming } : {}),
    ...(split && endTurnRect.width < 100 ? { wrap: true, wrapFit: true } : {}),
    enabled: !waiting && !aside && (endTurn?.enabled ?? false),
    ...(endTurn?.reason && !waiting && !aside ? { reason: endTurn.reason } : {}),
    onClick: () => void controller.dispatchExample("endTurn"),
  });
  ctx.frame.buttons.push(endTurnButton);
  if (aside) return;
  hint(endTurnButton, "endTurn");

  // The advisory line: a prompt while targeting, otherwise the engine's last
  // rejection. Caution yellow, never red — red is the action, not the alarm.
  const message =
    selection.kind === "targeting"
      ? selection.prompt
      : selection.kind === "paying"
        ? "" // The payment bar above the hand is already saying it.
        : (appSession().store.state.error ?? "");
  if (message && seatContext()) {
    drawRefusal(scene, rect, message);
  } else if (message && split) {
    // Over the buttons, where a tall enough bar has room.
    const lines = Math.floor((endTurnRect.y - rect.y - (ctx.looseCards ? 10 : 4)) / 18);
    if (lines > 0)
      plated(scene.add.text(rect.x + 8, rect.y + 2, message, textStyle(typeRole.body, signal.caution.hex)))
        .setWordWrapWidth(wrap(rect.width - 16))
        .setMaxLines(lines);
  } else if (message && !stacked) {
    plated(
      scene.add.text(rect.x + 10, rect.y + rect.height - 14, message, textStyle(typeRole.body, signal.caution.hex)),
    )
      .setOrigin(0, 0.5)
      .setMaxLines(1);
  }
}

/** A room game's refusal ("The host did not accept that move.") is a plate clear of the screen edge, on every layout. */
function drawRefusal(scene: Phaser.Scene, rect: Rect, message: string): void {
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
}
