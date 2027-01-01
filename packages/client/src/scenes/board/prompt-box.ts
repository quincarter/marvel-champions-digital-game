/**
 * The prompt box (`BoardLayout.prompt`): where an open mode asks its question on a table that gives it a box of its own,
 * instead of the red strip over the hand. Caution yellow, ink words and ink-outlined buttons, the forward one filled.
 * Each mode's own drawer says what goes in it; `view/prompt-box-layout.ts` says where.
 */

import type Phaser from "phaser";
import { surface, typeRole } from "../../tokens.js";
import { paintYellowBox, YELLOW_TINT } from "../yellow-box.js";
import { textStyle } from "../../ui/theme.js";
import { onTap } from "../../ui/tap.js";
import { addPressShield } from "../../ui/press-shield.js";
import { fitText, fitWrapped, label, McButton, type McButtonOptions } from "../../ui/widgets.js";
import { appSession } from "../../session.js";
import { CARD_ASPECT, type PromptRect, type Rect } from "../../view/layout.js";
import {
  lineSteps,
  promptBoxLayout,
  promptWordsWidth,
  ROW_WIDTH,
  spreadBox,
  type PromptBoxLayout,
} from "../../view/prompt-box-layout.js";
import { inputDevice } from "../../platform/input-device.js";
import { askedFoot } from "../../view/asked-box-layout.js";
import { addBarButton, addBarCancel } from "./bar-stops.js";
import { focusKey } from "./selection.js";
import type { BoardDrawContext } from "./context.js";

/** How a mode bar is drawn: the red strip over the hand, or in the layout's prompt box. */
export type BarTone = "strip" | "box";

/** A button before the box has placed it and given it its look. */
export type BoxButton = Omit<McButtonOptions, "rect" | "kind" | "type"> & { readonly type?: McButtonOptions["type"] };

export interface BoxChoice {
  readonly button: BoxButton;
  /** The line under the button (what going costs). */
  readonly note?: string;
  /** Builds the button, when it is not an ordinary bar stop. */
  readonly place?: (options: McButtonOptions) => McButton;
  /** Also registers the button's rect under this name. */
  readonly focusKey?: string;
}

/** A line of the box's words; `drawn` gets the text object once it is in place. */
export interface BoxWords {
  readonly text: string;
  /** Said instead of `text` where that would wrap past `SHORT_PAST_LINES` lines in the box's width. */
  readonly short?: string;
  readonly optional?: number;
  readonly drawn?: (line: Phaser.GameObjects.Text) => void;
}

export interface BoxPrompt {
  readonly title: string;
  /** Lines of words under the title; `drawn` gets the text object once it is in place (the owed resource icons). */
  readonly lines?: readonly BoxWords[];
  /** What a box closing up says instead of `lines` (`compacts`): the ones with an `optional` rank may be left out. */
  readonly closedLines?: readonly BoxWords[];
  /**
   * A question the hand takes no part in: a long one may spread across the hand (`PromptRect.reach`). Left out, the box
   * never lies over the cards it may be answered with.
   */
  readonly coversHand?: boolean;
  /**
   * A box that keeps clear of the cards above it where it can: it closes up, leaves out what it may of
   * `closedLines`, fits the rest one to a line, and at the last stands the count beside the title, without its pips.
   */
  readonly compacts?: boolean;
  /** A press on the title (a cost's question, which reads as a button). */
  readonly onTitle?: (() => void) | undefined;
  readonly stepper?: {
    readonly value: string;
    readonly place: (less: McButtonOptions, more: McButtonOptions) => void;
    readonly less: BoxButton;
    readonly more: BoxButton;
  };
  /** A row of the mode's own under its words, `height` tall in a box whose words are `width` wide. */
  readonly strip?: {
    readonly height: (width: number) => number;
    readonly draw: (rect: Rect) => void;
    /** The width it would like, where a low box stands it beside its stepper or its one choice. */
    readonly wanted?: number;
  };
  /** Something of the mode's own at the end of the box, `width` of it, which its words then stand clear of. */
  readonly aside?: { readonly width: number; readonly draw: (rect: Rect) => void };
  readonly choices?: readonly BoxChoice[];
  /** The least width a choice may have; left out, two share a row when they fit. */
  readonly choiceWidth?: number;
  readonly progress?: { readonly text: string; readonly paid: number; readonly pips: number };
  /** The forward button (Pay, Play it, Confirm). `start: false` for one that Start does not press. */
  readonly primary?: BoxButton & { readonly start?: false; readonly width?: number };
  /**
   * The way out. `escape: false` for a Decline that does not do what Escape does; `glyph: false` for a box that lies
   * under a panel with a Cancel of its own, where a key hint would float over the dimmed button.
   */
  readonly cancel?: BoxButton & { readonly escape?: false; readonly glyph?: false; readonly width?: number };
  /** The buttons stand beside the words, for a low box across a phone. Its `progress` is pips after the title alone. */
  readonly beside?: true;
  /** Draws a small picture of the card asked about, at the left of the words. */
  readonly picture?: (rect: Rect) => void;
  /** The picture's width where it is larger than a payment's: large enough to know the card by. */
  readonly pictureWidth?: number;
  /** Told where the buttons at the foot landed. */
  readonly placed?: (rects: { readonly primary: Rect | null; readonly cancel: Rect | null }) => void;
}

/** A line with a `short` form that wraps past this many lines says that instead (a phone's or a low box's column). */
const SHORT_PAST_LINES = 4;
const CHOICE_WIDTH = 130;
const BUTTON_WIDTH = 96;
/** Room for a word such as "Cancelar" with its key glyph beside it, which otherwise hangs over the box's words. */
const WORD_BUTTON_WIDTH = 132;
/** Room for a long label such as "Play without overpaying". */
const LONG_BUTTON_WIDTH = 200;
const PIP_RADIUS = 10;
const PIP_GAP = 6;
/** The pips of a box too narrow for the others beside its buttons. */
const SMALL_PIP_RADIUS = 5;
const SMALL_PIP_GAP = 3;
/** Beside a button's word, the room its key badge and the button's edges take. */
const KEY_ROOM = 48;
const LEAST_BUTTON_WIDTH = 80;
const LEAST_WORD_BUTTON_WIDTH = 104;
/** A compact box's choices share a row from this width. */
const COMPACT_CHOICE_WIDTH = 96;
const NOTE_HEIGHT = 16;
const PICTURE_WIDTH = 32;
const PICTURE_GAP = 8;
/** In a low box a title shrinks this far to keep to one line; a longer one takes two. */
const TITLE_SHRINK = 0.8;

const outlined = (): Pick<McButtonOptions, "kind" | "type" | "tint"> => ({
  kind: "secondary",
  type: typeRole.label,
  tint: YELLOW_TINT.outlined,
});

const filled = (): Pick<McButtonOptions, "kind" | "type" | "tint"> => ({
  kind: "primary",
  type: typeRole.label,
  tint: YELLOW_TINT.filled,
});

const buttonWidth = (button: BoxButton & { readonly width?: number }): number =>
  button.width ??
  (button.label.length > 14 ? LONG_BUTTON_WIDTH : button.label.length > 6 ? WORD_BUTTON_WIDTH : BUTTON_WIDTH);

/** The widths the buttons at the box's foot want. */
const footWidths = (prompt: BoxPrompt): number[] =>
  [prompt.primary, prompt.cancel].filter((button) => button !== undefined).map(buttonWidth);

/**
 * What a button can do with. A long label keeps its width, and while a keyboard or a pad is in use the way out keeps
 * the room for its word and its key badge side by side.
 */
function leastWidth(scene: Phaser.Scene, button: BoxButton & { readonly width?: number }, wayOut: boolean): number {
  const wanted = buttonWidth(button);
  if (wanted >= LONG_BUTTON_WIDTH) return wanted;
  if (wayOut && inputDevice().mode !== "touch") {
    const word = label(scene, 0, 0, button.label, typeRole.label, surface.ink.hex);
    const room = Math.ceil(word.width) + KEY_ROOM;
    word.destroy();
    return Math.min(wanted, Math.max(LEAST_BUTTON_WIDTH, room));
  }
  return Math.min(wanted, button.label.length > 6 ? LEAST_WORD_BUTTON_WIDTH : LEAST_BUTTON_WIDTH);
}

/** How a box closes up: what it says, whether each line is fitted to one, and whether the count stands by the title. */
interface Compact {
  readonly lines: readonly BoxWords[];
  readonly oneLine: boolean;
  readonly title: boolean;
}

const pictureWidthOf = (prompt: BoxPrompt): number => prompt.pictureWidth ?? PICTURE_WIDTH;
const leadOf = (prompt: BoxPrompt): number => (prompt.picture ? pictureWidthOf(prompt) + PICTURE_GAP : 0);

/** The box's title and lines of words, wrapped to its width and not yet placed. */
function promptWords(
  ctx: BoardDrawContext,
  box: Rect,
  prompt: BoxPrompt,
  progress: number,
  compact: Compact | null = null,
) {
  const { scene } = ctx;
  const inner = promptWordsWidth(box.width, compact?.title ? 0 : progress, footWidths(prompt), {
    beside: prompt.beside === true,
    lead: leadOf(prompt),
  });
  const inkHex = surface.inkOnHue.hex;
  const title = scene.add.text(0, 0, prompt.title, textStyle(typeRole.barTitle, inkHex)).setLetterSpacing(1);
  const titleWidth = compact?.title ? inner - progress - PIP_GAP : inner;
  const oneLine = compact !== null || (prompt.beside && title.width * TITLE_SHRINK <= inner);
  fitWrapped(title, titleWidth, oneLine ? 1 : prompt.beside ? 2 : 3, typeRole.barTitle.size);

  // The engine's last refusal, which the action bar under the box would have said (not while paying, as there).
  const error = ctx.controller.selection.kind === "paying" ? null : appSession().store.state.error;
  const said: readonly BoxWords[] = compact ? compact.lines : (prompt.lines ?? []);
  const asked = [...said, ...(error && prompt.title ? [{ text: error }] : [])];
  const lines = asked.map(({ text, short }) => {
    const line = scene.add.text(0, 0, text, textStyle(typeRole.emphasis, inkHex));
    if (compact?.oneLine) fitWrapped(line, inner, 1, typeRole.emphasis.size);
    else line.setWordWrapWidth(inner);
    if (short !== undefined && line.getWrappedText().length > SHORT_PAST_LINES) line.setText(short);
    return line;
  });
  // Too long for its one line even at the smallest size: the words were cut.
  const cut = lines.some((line, index) => line.text !== asked[index]!.text && line.text !== asked[index]!.short);
  return { title, asked, lines, cut };
}

/** How tall a box of words and a Cancel has to be, for a mode that sizes its box before drawing it. */
export function measurePromptBox(ctx: BoardDrawContext, box: Rect, prompt: BoxPrompt): number {
  const { title, lines } = promptWords(ctx, box, prompt, 0);
  const { rect } = promptBoxLayout(
    { ...box, height: 0 },
    {
      title: title.height,
      lines: lines.map((line) => line.height),
      buttons: footWidths(prompt),
      lead: leadOf(prompt),
      ...(prompt.beside ? { beside: true } : {}),
    },
  );
  title.destroy();
  for (const line of lines) line.destroy();
  return rect.height;
}

export function drawPromptBox(ctx: BoardDrawContext, whole: PromptRect, prompt: BoxPrompt): PromptBoxLayout {
  const { scene } = ctx;
  const besideWords = prompt.aside?.width ?? 0;
  const corner: PromptRect = besideWords > 0 ? { ...whole, width: whole.width - besideWords } : whole;
  // Under everything the box holds, and painted once its height is known.
  const ground = scene.add.graphics();
  // Takes the presses and hovers of whatever the box lies over, from the moment it is made.
  const shield = addPressShield(scene, corner);

  const inkHex = surface.inkOnHue.hex;
  const choices = prompt.choices ?? [];
  const progressText =
    prompt.progress && !prompt.beside
      ? scene.add.text(0, 0, prompt.progress.text, textStyle(typeRole.barTitle, inkHex)).setOrigin(0, 0.5)
      : null;
  const pips = prompt.progress?.pips ?? 0;
  const countWidth = (radius: number, gap: number): number =>
    progressText ? progressText.width + (pips > 0 ? 10 + pips * (radius * 2 + gap) : 0) : 0;

  const laidOut = (box: Rect, compact: Compact | null = null) => {
    // Beside the title the count is its words alone.
    const progressWidth = compact?.title ? (progressText?.width ?? 0) : countWidth(PIP_RADIUS, PIP_GAP);
    const words = promptWords(ctx, box, prompt, progressWidth, compact);
    const { title, lines } = words;
    return {
      ...words,
      compact,
      layout: promptBoxLayout(box, {
        ...(compact ? { compact: { title: compact.title } } : {}),
        // A box that has had to close up gives the count its own row before it squeezes a key glyph off a button.
        ...(compact
          ? {}
          : {
              least: {
                progress: countWidth(SMALL_PIP_RADIUS, SMALL_PIP_GAP),
                buttons: [prompt.primary, prompt.cancel].flatMap((button) =>
                  button === undefined ? [] : [leastWidth(scene, button, button === prompt.cancel)],
                ),
              },
            }),
        title: title.height,
        lines: lines.map((line) => line.height),
        ...(prompt.stepper ? { stepper: true } : {}),
        ...(prompt.strip ? { strip: prompt.strip.height } : {}),
        ...(prompt.strip?.wanted === undefined ? {} : { stripWanted: prompt.strip.wanted }),
        ...(choices.length > 0
          ? {
              options: {
                count: choices.length,
                minWidth: compact ? COMPACT_CHOICE_WIDTH : (prompt.choiceWidth ?? CHOICE_WIDTH),
                note: choices.some((choice) => choice.note !== undefined) ? NOTE_HEIGHT : 0,
              },
            }
          : {}),
        progress: progressWidth,
        buttons: footWidths(prompt),
        lead: leadOf(prompt),
        ...(prompt.pictureWidth ? { leadHeight: prompt.pictureWidth / CARD_ASPECT } : {}),
        ...(prompt.beside ? { beside: true } : {}),
      }),
    };
  };
  let placed = laidOut(corner);
  const again = (box: Rect, compact: Compact | null = null): void => {
    placed.title.destroy();
    for (const line of placed.lines) line.destroy();
    placed = laidOut(box, compact);
  };
  const spread = prompt.coversHand && choices.length > 0 ? spreadBox(corner, placed.layout.rect.height) : null;
  if (spread) again(spread);
  const limit = prompt.compacts ? roomAbove(ctx, corner) : 0;
  if (prompt.compacts && placed.layout.rect.height > limit) {
    const said = lineSteps(prompt.closedLines ?? prompt.lines ?? []);
    const needed = said[said.length - 1]!;
    const steps: Compact[] = [
      ...said.map((lines) => ({ lines, oneLine: false, title: false })),
      { lines: needed, oneLine: true, title: false },
      ...(progressText
        ? [
            { lines: needed, oneLine: false, title: true },
            { lines: needed, oneLine: true, title: true },
          ]
        : []),
    ];
    const fits = steps.some((step) => {
      again(corner, step);
      return !placed.cut && placed.layout.rect.height <= limit;
    });
    // Over the cards whatever is left out: then every needed word, with the count's pips.
    if (!fits) again(corner, steps[said.length - 1]);
  }
  const { title, asked, lines, layout } = placed;

  const rect: Rect = { ...layout.rect, width: layout.rect.width + besideWords };
  // A question under its asker's picture stands its buttons as the yellow box beside a card does (`askedFoot`), but for
  // a box as wide as a row, whose buttons stand beside its words.
  const across =
    prompt.pictureWidth && !prompt.beside && layout.rect.width < ROW_WIDTH && layout.buttons.length > 0
      ? askedFoot(rect.x, rect.width, layout.buttons.length).rects.map((at) => ({ ...at, y: layout.buttons[0]!.y }))
      : layout.buttons;
  paintYellowBox(ground, rect);
  shield.setPosition(rect.x, rect.y).setSize(rect.width, rect.height);
  shield.input?.hitArea.setSize(rect.width, rect.height);
  ctx.frame.promptBox = rect;
  ctx.frame.promptBoxes.push(rect);
  ctx.frame.promptOverHand = prompt.coversHand === true;

  title.setPosition(layout.title.x, layout.title.y);
  const drawPips = (from: number, y: number, radius: number, gap: number): void => {
    const g = scene.add.graphics();
    for (let index = 0; index < pips; index += 1) {
      const x = from + radius + index * (radius * 2 + gap);
      if (index < prompt.progress!.paid) g.fillStyle(inkHex, 1).fillCircle(x, y, radius);
      else g.lineStyle(2.5, inkHex, 1).strokeCircle(x, y, radius - 1);
    }
  };
  const pipsWidth = pips * (PIP_RADIUS * 2 + PIP_GAP) - PIP_GAP;
  if (prompt.beside && pips > 0 && title.displayWidth + 10 + pipsWidth <= layout.title.width)
    drawPips(title.x + title.displayWidth + 10, title.y + title.displayHeight / 2, PIP_RADIUS, PIP_GAP);
  prompt.picture?.({
    x: layout.title.x - leadOf(prompt),
    y: layout.title.y,
    width: pictureWidthOf(prompt),
    height: pictureWidthOf(prompt) / CARD_ASPECT,
  });
  if (prompt.onTitle) {
    const zone = scene.add
      .zone(layout.title.x, rect.y, layout.title.width, layout.title.y + layout.title.height - rect.y)
      .setOrigin(0, 0)
      .setInteractive();
    onTap(zone, prompt.onTitle, "prompt-box:title");
  }
  lines.forEach((line, index) => {
    const at = layout.lines[index]!;
    line.setPosition(at.x, at.y);
    asked[index]?.drawn?.(line);
  });

  const stepper = prompt.stepper;
  if (stepper && layout.stepper) {
    stepper.place(
      { ...outlined(), ...stepper.less, rect: layout.stepper.less },
      { ...outlined(), ...stepper.more, rect: layout.stepper.more },
    );
    const { value } = layout.stepper;
    const shown = scene.add
      .text(value.x + value.width / 2, value.y + value.height / 2, stepper.value, textStyle(typeRole.barTitle, inkHex))
      .setOrigin(0.5);
    fitText(shown, value.width - 4, typeRole.barTitle.size);
  }

  choices.forEach((choice, index) => {
    const rect = layout.options[index]!;
    const options: McButtonOptions = { ...outlined(), wrap: true, wrapFit: true, ...choice.button, rect };
    if (choice.place) choice.place(options);
    else addBarButton(ctx, options);
    if (choice.focusKey) ctx.frame.focusRects.set(choice.focusKey, options.rect);
    const note = layout.notes[index];
    if (choice.note !== undefined && note) {
      const text = scene.add.text(note.x + 2, note.y, choice.note, textStyle(typeRole.body, inkHex));
      fitText(text, note.width - 4, typeRole.body.size);
    }
  });

  if (progressText && layout.progress) {
    const at = layout.progress;
    const [radius, gap] = layout.tight ? [SMALL_PIP_RADIUS, SMALL_PIP_GAP] : [PIP_RADIUS, PIP_GAP];
    progressText.setPosition(at.x, at.y + at.height / 2);
    fitText(progressText, at.width, typeRole.barTitle.size);
    if (!placed.compact?.title) drawPips(at.x + progressText.width + 10, at.y + at.height / 2, radius, gap);
  }

  let primaryRect: Rect | null = null;
  let cancelRect: Rect | null = null;
  if (prompt.primary) {
    primaryRect = across[0]!;
    // A forward button that cannot be pressed yet is an outlined one, greyed: faded red on yellow reads as neither.
    const look = prompt.primary.enabled === false ? outlined() : filled();
    const long = prompt.primary.label.length > 14 ? { wrap: true, wrapFit: true } : {};
    const { start, width: _wanted, ...button } = prompt.primary;
    addBarButton(ctx, { ...look, ...long, ...button, rect: primaryRect }, { primary: start !== false });
  }
  if (prompt.cancel) {
    cancelRect = across[prompt.primary ? 1 : 0]!;
    const { escape, glyph, width: _wanted, ...button } = prompt.cancel;
    const options = { ...outlined(), ...button, rect: cancelRect };
    if (escape === false) addBarButton(ctx, options);
    else if (glyph !== false) addBarCancel(ctx, options);
    else {
      ctx.frame.buttons.push(new McButton(scene, options));
      ctx.frame.focusRects.set(focusKey({ kind: "cancel" }), cancelRect);
    }
  }
  // After the buttons, so the forward one keeps its place as a keyboard's and a pad's first stop.
  if (prompt.strip && layout.strip) prompt.strip.draw(layout.strip);
  prompt.aside?.draw({ ...rect, x: rect.x + layout.rect.width, width: besideWords });
  prompt.placed?.({ primary: primaryRect, cancel: cancelRect });
  return layout;
}

/**
 * How tall a box on `corner`'s bottom edge can be before it reaches a card or a pile above it: never less than the corner, which
 * is the layout's own.
 */
function roomAbove(ctx: BoardDrawContext, corner: Rect): number {
  const above = [...ctx.frame.hitRects.values(), ...ctx.frame.pileRects.values()].filter(
    (card) => card.y < corner.y && card.x < corner.x + corner.width && card.x + card.width > corner.x,
  );
  if (above.length === 0) return corner.height;
  const foot = Math.max(...above.map((card) => card.y + card.height));
  return Math.max(corner.height, corner.y + corner.height - foot);
}

/**
 * The question alone, under the targeting panel (`targeting-panel.ts`), which is drawn over it with a title bar and a
 * Cancel of its own.
 */
export function drawTargetPrompt(ctx: BoardDrawContext, box: Rect, question: string): void {
  drawPromptBox(ctx, box, { title: question });
}
