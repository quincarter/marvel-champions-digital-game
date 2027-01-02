/**
 * One basic action's control: the press, its greyed reason, its spinner and its key glyph. The action bar draws it as a
 * button (`action-bar.ts`); the basic powers in a rect of their own paint a starburst over it (`basic-powers.ts`).
 */

import Phaser from "phaser";
import { appSession } from "../../session.js";
import { t } from "../../i18n/translate.js";
import { signal, status, surface, typeRole } from "../../tokens.js";
import { textStyle } from "../../ui/theme.js";
import { McButton } from "../../ui/widgets.js";
import { flipIcon } from "../../ui/action-icons.js";
import { specsForShortcuts, type CustomSpecs } from "../../ui/glyph-hints.js";
import { powerWord } from "../../view/basic-powers.js";
import { layerTriggerGlyph } from "../../view/input-glyph-model.js";
import type { BoardModel } from "../../view/board-model.js";
import { changeFormButtonLabel } from "../../view/change-form-label.js";
import type { BasicAction, BasicButtonState } from "../../view/highlights.js";
import type { Rect } from "../../view/layout.js";
import type { sideNoteRoom } from "../../view/side-panel-layout.js";
import type { BoardDrawContext } from "./context.js";
import type { ShortcutId } from "../../view/input-shortcuts.js";
import { basicKindOf, focusKey } from "./selection.js";

const BASIC_SHORTCUT: Readonly<Record<BasicAction, ShortcutId>> = {
  endTurn: "endTurn",
  attack: "attack",
  thwart: "thwart",
  recover: "recover",
  changeForm: "changeForm",
};

const GLYPH_ON_BURST = 18;

/**
 * When the bar's key and pad glyphs are drawn. Keys and base pad hints do not fit a phone's bar beside its words, but
 * the LT layer's own buttons (A on Attack, LB on Undo, ...) are pad-only and do, so a phone still gets them while a
 * trigger is held; a phone's loose cards have them all, on the buttons' corners (`GlyphHints.corner`). While
 * a direct pick is open the pad's hold layers mean picks (LT + A picks a target, `view/pick-assign.ts`), so the bar's
 * pad glyphs step aside rather than promise Attack or Undo.
 */
export function barHintOptions(ctx: BoardDrawContext): { readonly when: (set: string) => boolean } {
  const fits = ctx.glyphsFit || ctx.cornerGlyphs === true;
  return { when: (set) => (fits || set === "pad") && (set !== "pad" || ctx.controller.pickIds() === null) };
}

/** A phone or tablet held upright, whose foot is drawn for a thumb. A tall desktop window keeps the desktop's. */
export const uprightHandheld = ({ formFactor, scene }: BoardDrawContext): boolean =>
  formFactor !== "desktop" && scene.scale.gameSize.height > scene.scale.gameSize.width;

/** An upright phone or tablet of loose cards draws a mark over Flip and Undo. */
export const marksButtons = (ctx: BoardDrawContext): boolean => Boolean(ctx.looseCards) && uprightHandheld(ctx);

/** The name a why line has among the scene's objects, for the browser tests. */
export const WHY_LINE = "whyLine";

/** What a painter over a basic action's button is told. */
export interface BasicFace {
  /** The label, with its ✕ when every character that could use the power is cancelled, and how many could. */
  readonly word: string;
  readonly button: BasicButtonState | undefined;
  readonly selected: boolean;
  readonly hatch: number | null;
}

/** A line about a button stands on `foot`, between these sides (`sideNoteRoom`). */
type WhyRoom = ReturnType<typeof sideNoteRoom>;

/** The hand's own column on a phone: its size and Sort. */
const HAND_COLUMN = 56;

/**
 * On a phone's loose cards such a line stands over the hand's cards, whichever way up: above the button are health,
 * stats, a Team-Up's button or Sort. Null where the buttons have room of their own.
 */
export function phoneWhyRoom({ formFactor, looseCards, zones: { hand } }: BoardDrawContext): WhyRoom | null {
  if (!looseCards || (formFactor !== "phone" && formFactor !== "phoneLandscape")) return null;
  return { x: hand.x + HAND_COLUMN, width: hand.width - HAND_COLUMN - 4, foot: hand.y + hand.height - 4 };
}

export interface BasicButtonOptions {
  readonly cell: Rect;
  /** The rect the why line is held inside. */
  readonly home: Rect;
  /** Where the why line stands when just above the button would cover something. */
  readonly whyRoom?: WhyRoom | undefined;
  /** Change form's label is shorter on a stacked bar. */
  readonly stacked: boolean;
  /** The button stands in an ally's block: its statuses and its own refusal, not the identity's (#1827). */
  readonly ally?: { readonly disabledActions: readonly ("attack" | "thwart")[]; readonly reason: string | null };
  /** A square cell on a phone: Change form says "Flip" and no more. */
  readonly brief?: boolean;
  /** The control is painted by the caller, over a button that draws nothing. Returns the redraw for hover. */
  readonly paint?: (face: BasicFace) => (over: boolean) => void;
}

export function drawBasicButton(
  ctx: BoardDrawContext,
  model: BoardModel,
  action: BasicAction,
  { cell, home, whyRoom: ownRoom, stacked, brief = false, paint, ally }: BasicButtonOptions,
): void {
  const whyRoom = phoneWhyRoom(ctx) ?? ownRoom;
  const { scene, controller, marks } = ctx;
  const selection = controller.selection;
  // Spectrum's energy/density/mass forms, Ant-Man/Wasp's Giant form: more than one destination is legal, so the
  // button can no longer say *which* way the flip goes — it opens the "Which form?" picker instead
  // (`view/change-form-choice.ts`, `controller-bar.ts`'s own `drawFormBar`).
  const formSources = controller.formSourcesFor();
  const labels: Record<BasicAction, string> = {
    attack: t("board.action.attack"),
    thwart: t("board.action.thwart"),
    recover: t("board.action.recover"),
    changeForm: brief
      ? `${t("board.form.flip")}${formSources.length > 1 ? `\n×${formSources.length}` : ""}`
      : changeFormButtonLabel(formSources.length, model.myForm, stacked),
    endTurn: t("board.action.endTurn"),
  };
  const hintOptions = barHintOptions(ctx);
  const attackSpecs: CustomSpecs = (set, snapshot, held) => {
    const own = specsForShortcuts([BASIC_SHORTCUT.attack], snapshot, set === "pad" ? held : null);
    if (own || set !== "pad" || held !== null) return own;
    const trigger = layerTriggerGlyph("lt", snapshot.state, snapshot.settings);
    return trigger ? [trigger] : null;
  };
  const button = marks?.basics.find((basic) => basic.action === action);
  const targeting =
    (selection.kind === "targeting" && basicKindOf(selection.action) === action) ||
    (selection.kind === "dividingPower" && basicKindOf(selection.choice.action) === action);
  ctx.frame.focusRects.set(focusKey({ kind: "basic", action }), cell);
  // A status owns the button it cancels (Components.dc.html section 05):
  // stunned hatches Attack, confused hatches Thwart, in that status's hue.
  // Still pressable when the engine allows it — attacking while stunned is a
  // legal play that spends the stun, and sometimes the right one.
  const basic = action === "attack" || action === "thwart" ? action : null;
  const cancelledBy =
    basic && (ally ?? model.me).disabledActions.includes(basic)
      ? status[basic === "attack" ? "stunned" : "confused"]
      : null;
  // How many characters could go. More than one opens the "Attack with" picker, so the count is on the button;
  // and the ✕ only stays while every one of them is cancelled — a stunned hero with a ready ally can still attack.
  const cancelled = basic ? controller.powerCancelledFor(basic) : [];
  // (In an ally's block too: the hatch is the named ally's status, the ✕ says nobody can use the power.)
  const allCancelled = cancelled.every(Boolean);
  const choosingSource = selection.kind === "choosingSource" && selection.power === action;
  const choosingForm = action === "changeForm" && selection.kind === "choosingForm";
  const choosingStat = action === "thwart" && selection.kind === "choosingThwartStat";
  // A greyed basic button says why on hover (pointer, focus) and on press (touch, Enter), as Undo does: "threat
  // cannot be removed from … (crisis icon: Team Leader on Hobgoblin)" (#1298), "Your alter-ego is exhausted …" (#1441).
  // The bar is rebuilt on every change, so which button shows its line is kept per scene (`basicWhyShown`).
  const said = ally?.reason ?? button?.reason;
  const why = said ? said.charAt(0).toUpperCase() + said.slice(1) : null;
  // Built only while shown (not hidden), so a greyed button's reason is never a second copy of a card's tag text.
  // Recover and Change form too (#1441): a greyed Recover that said nothing left its player guessing why.
  const canWhy = Boolean(button && !button.enabled && why);
  const drawReason = (words: string): Phaser.GameObjects.Container => {
    const line = drawWhyLine(scene, home, cell, words, words, whyRoom);
    // On loose cards the reason stands where the power's badge does: it is read over it.
    if (ctx.looseCards) line.setDepth(WHY_OVER_HINTS);
    return line;
  };
  // Keyboard and pad focus on a greyed button shows it too, on the layouts with loose cards; the pointer's comes first.
  const focused =
    canWhy &&
    ctx.looseCards &&
    ctx.focusedGreyed(action) &&
    controller.focusOrder().some((stop) => stop.kind === "basic" && stop.action === action);
  // Taken back once the button has nothing to say.
  if (basicWhyShown.get(scene) === action && !canWhy && !button?.loading) basicWhyShown.delete(scene);
  const whyOf = basicWhyShown.get(scene) ?? (focused ? action : undefined);
  let whyLine: Phaser.GameObjects.Container | null = canWhy && why && whyOf === action ? drawReason(why) : null;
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
      // The ring is still here: so is its reason.
      if (focused) return;
      hideWhy();
      // The ring is on another greyed power, whose reason made way for this one.
      if ([...ctx.frame.greyedWhy].some(ctx.focusedGreyed)) ctx.requestDraw();
      return;
    }
    const other = basicWhyPlate.get(scene);
    if (other && other.action !== action) other.hide();
    basicWhyShown.set(scene, action);
    if (!whyLine && why) whyLine = drawReason(why);
    if (whyLine) basicWhyPlate.set(scene, { action, hide: hideWhy });
  };
  const chosen = targeting || choosingSource || choosingForm || choosingStat;
  const words = cancelledBy && allCancelled ? `${labels[action]} ✕` : labels[action];
  let painted: ((over: boolean) => void) | null = null;
  const basicButton = new McButton(scene, {
    kind: "onInk",
    label: words,
    ...(action === "changeForm" && marksButtons(ctx) ? { icon: flipIcon } : {}),
    ...(cancelled.length > 1 ? { value: `×${cancelled.length}` } : {}),
    // A brief label has the count on its own second line already.
    ...(action === "changeForm" && !brief && formSources.length > 1 ? { value: `×${formSources.length}` } : {}),
    type: typeRole.label,
    rect: cell,
    ...(paint ? { bare: true } : ctx.looseCards ? { look: "leaning" as const, wrap: true, wrapFit: true } : {}),
    enabled: button?.enabled ?? false,
    selected: chosen,
    ...(cancelledBy ? { hatch: cancelledBy.hex } : {}),
    ...(said ? { reason: said } : {}),
    ...(canWhy
      ? {
          // A finger's lift ends its touch hover in the same input event as the tap, after it: that hover-off would
          // hide the line the tap just showed, so a phone never saw it (#1441). One from a later frame still hides it.
          onHover: (over: boolean) => {
            painted?.(over);
            const pressed = basicWhyPress.get(scene);
            if (!over && pressed?.action === action && pressed.frame === scene.game.loop.frame) return;
            showWhy(over);
          },
          onUnavailablePress: () => {
            basicWhyPress.set(scene, { action, frame: scene.game.loop.frame });
            showWhy(true);
          },
        }
      : { onHover: (over: boolean) => painted?.(over) }),
    // Still loading its targets: a press waits for them, or tries again after a failed fill (`chooseBasic`).
    ...(button?.loading ? { onUnavailablePress: () => controller.chooseBasic(action) } : {}),
    onClick: () => controller.chooseBasic(action),
  });
  ctx.frame.buttons.push(basicButton);
  painted =
    paint?.({ word: powerWord(words, cancelled.length), button, selected: chosen, hatch: cancelledBy?.hex ?? null }) ??
    null;
  if (button?.loading) drawLoadingSpinner(scene, cell);
  const specs = action === "attack" ? attackSpecs : null;
  if (ctx.cornerGlyphs) {
    ctx.hints.corner(cell, [BASIC_SHORTCUT[action]], {
      ...hintOptions,
      ...(specs ? { specs } : {}),
      ...(paint ? {} : { wordsTop: basicButton.labelBox.top }),
    });
    return;
  }
  if (paint) {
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
}

/** Below this cell width the label fills the button, so the loading spinner moves to its corner. */
const SPINNER_BESIDE_LABEL_MIN_WIDTH = 120;

/**
 * A small spinner at the right end of a basic power still waiting on its targets (`BasicButtonState.loading`, #1365):
 * the greyed button reads as loading rather than unavailable for the moment the targets take. Held still under reduced
 * motion. The bar is rebuilt when the targets land, which takes the spinner (and its tween) away with it.
 */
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

/** Above the key and pad glyphs (`ui/glyph-hints.ts`). */
export const WHY_OVER_HINTS = 960;

/** The greyed Attack or Thwart whose why line is showing, per board scene: hover or a press shows it, leaving hides it. */
const basicWhyShown = new WeakMap<Phaser.Scene, string>();
/** The greyed basic button last pressed and the frame it was in, so that same tap's touch hover-off leaves its line up. */
const basicWhyPress = new WeakMap<Phaser.Scene, { readonly action: string; readonly frame: number }>();
/** The one reason plate drawn on the bar right now and how to take it down (`showWhy`). */
const basicWhyPlate = new WeakMap<Phaser.Scene, { readonly action: string; readonly hide: () => void }>();

/** Undo's own line is up: a button's gives way to it, and goes back over it when that button is pressed again. */
export function undoWhyTakesOver(scene: Phaser.Scene, line: Phaser.GameObjects.Container): void {
  basicWhyPlate.get(scene)?.hide();
  basicWhyShown.delete(scene);
  basicWhyPlate.set(scene, { action: "undo", hide: () => line.setVisible(false) });
}

/**
 * The line that says why a button is greyed (Undo, Attack, Thwart; or what Undo just did), as a small caution-ruled plate
 * just above the button, clamped inside the bar's width, or on the foot of `room` where it is given one. Always built
 * when there is something to say, hidden until the pointer or focus is on the button; a notice (a press, Z, an undo)
 * shows at once. Returns the container so hover can toggle it.
 */
export function drawWhyLine(
  scene: Phaser.Scene,
  bar: Rect,
  button: Rect,
  reason: string | null,
  shown: string | null,
  room?: WhyRoom,
): Phaser.GameObjects.Container {
  // Over a lesson's dimmed table (950, `scenes/board.ts`), under the lesson's own words.
  const container = scene.add.container(0, 0).setDepth(960).setName(WHY_LINE);
  const line = shown ?? reason;
  if (!line) return container;
  const maxWidth = Math.min(room ? room.width : bar.width - 16, 320);
  const text = scene.add
    .text(0, 0, line, { ...textStyle(typeRole.label, signal.caution.hex), wordWrap: { width: maxWidth - 16 } })
    .setOrigin(0, 0);
  const width = Math.min(maxWidth, text.width + 16);
  const height = text.height + 10;
  const x = room
    ? Math.max(room.x, Math.min(button.x + (button.width - width) / 2, room.x + room.width - width))
    : Math.max(bar.x + 8, Math.min(button.x + button.width - width, bar.x + bar.width - width - 8));
  const y = room ? room.foot - height : button.y - height - 4;
  const plate = scene.add.graphics();
  plate.fillStyle(surface.ink.hex, 1).fillRect(x, y, width, height);
  plate.lineStyle(2, signal.caution.hex, 1).strokeRect(x + 1, y + 1, width - 2, height - 2);
  text.setPosition(x + 8, y + 5);
  container.add([plate, text]);
  container.setVisible(shown !== null);
  return container;
}

/** Keyboard or pad focus has moved: the pointer's reason makes way for whatever is focused now. */
export function yieldWhy(scene: Phaser.Scene): void {
  if (!basicWhyShown.delete(scene)) return;
  basicWhyPlate.get(scene)?.hide();
}
