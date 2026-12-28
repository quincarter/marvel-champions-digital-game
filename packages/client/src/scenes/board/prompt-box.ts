/**
 * The prompt box (`BoardLayout.prompt`): where an open mode asks its question on a table that gives it a box of its own,
 * instead of the red strip over the hand. Caution yellow, ink words and ink-outlined buttons, the forward one filled.
 * Each mode's own drawer says what goes in it; `view/prompt-box-layout.ts` says where.
 */

import type Phaser from "phaser";
import { accent, signal, surface, typeRole } from "../../tokens.js";
import { textStyle } from "../../ui/theme.js";
import { onTap } from "../../ui/tap.js";
import { addPressShield } from "../../ui/press-shield.js";
import { fitText, fitWrapped, McButton, type McButtonOptions } from "../../ui/widgets.js";
import { appSession } from "../../session.js";
import { CARD_ASPECT, type Rect } from "../../view/layout.js";
import { promptBoxLayout, promptWordsWidth, type PromptBoxLayout } from "../../view/prompt-box-layout.js";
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

export interface BoxPrompt {
  readonly title: string;
  /** Lines of words under the title; `drawn` gets the text object once it is in place (the owed resource icons). */
  readonly lines?: readonly { readonly text: string; readonly drawn?: (line: Phaser.GameObjects.Text) => void }[];
  /** A press on the title (a cost's question, which reads as a button). */
  readonly onTitle?: (() => void) | undefined;
  readonly stepper?: {
    readonly value: string;
    readonly place: (less: McButtonOptions, more: McButtonOptions) => void;
    readonly less: BoxButton;
    readonly more: BoxButton;
  };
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
  /** Told where the buttons at the foot landed. */
  readonly placed?: (rects: { readonly primary: Rect | null; readonly cancel: Rect | null }) => void;
}

const CHOICE_WIDTH = 130;
const BUTTON_WIDTH = 96;
/** Room for a long label such as "Play without overpaying". */
const LONG_BUTTON_WIDTH = 200;
const PIP_RADIUS = 10;
const PIP_GAP = 6;
const NOTE_HEIGHT = 16;
const PICTURE_WIDTH = 32;
const PICTURE_GAP = 8;
/** In a low box a title shrinks this far to keep to one line; a longer one takes two. */
const TITLE_SHRINK = 0.8;

const outlined = (): Pick<McButtonOptions, "kind" | "type" | "tint"> => ({
  kind: "secondary",
  type: typeRole.label,
  tint: { fill: signal.caution.hex, ink: surface.ink.hex },
});

const filled = (): Pick<McButtonOptions, "kind" | "type" | "tint"> => ({
  kind: "primary",
  type: typeRole.label,
  tint: { fill: accent.heroRed.hex, ink: surface.paper.hex },
});

const buttonWidth = (button: BoxButton & { readonly width?: number }): number =>
  button.width ?? (button.label.length > 14 ? LONG_BUTTON_WIDTH : BUTTON_WIDTH);

const footButtons = (prompt: BoxPrompt): BoxButton[] =>
  [prompt.primary, prompt.cancel].filter((button) => button !== undefined);

const leadOf = (prompt: BoxPrompt): number => (prompt.picture ? PICTURE_WIDTH + PICTURE_GAP : 0);

/** The box's title and lines of words, wrapped to its width and not yet placed. */
function promptWords(ctx: BoardDrawContext, box: Rect, prompt: BoxPrompt) {
  const { scene } = ctx;
  const foot = footButtons(prompt).reduce((sum, button) => sum + buttonWidth(button), 0);
  const inner = promptWordsWidth(box.width, prompt.beside ? foot : 0, leadOf(prompt));
  const inkHex = surface.inkOnHue.hex;
  const title = scene.add.text(0, 0, prompt.title, textStyle(typeRole.barTitle, inkHex)).setLetterSpacing(1);
  if (prompt.beside && title.width * TITLE_SHRINK <= inner) fitWrapped(title, inner, 1, typeRole.barTitle.size);
  else fitWrapped(title, inner, prompt.beside ? 2 : 3, typeRole.barTitle.size);

  // The engine's last refusal, which the action bar under the box would have said (not while paying, as there).
  const error = ctx.controller.selection.kind === "paying" ? null : appSession().store.state.error;
  const asked = [...(prompt.lines ?? []), ...(error && prompt.title ? [{ text: error }] : [])];
  const lines = asked.map(({ text }) => {
    const line = scene.add.text(0, 0, text, textStyle(typeRole.emphasis, inkHex));
    line.setWordWrapWidth(inner);
    return line;
  });
  return { title, asked, lines };
}

/** How tall a box of words and a Cancel has to be, for a mode that sizes its box before drawing it. */
export function measurePromptBox(ctx: BoardDrawContext, box: Rect, prompt: BoxPrompt): number {
  const { title, lines } = promptWords(ctx, box, prompt);
  const { rect } = promptBoxLayout(
    { ...box, height: 0 },
    {
      title: title.height,
      lines: lines.map((line) => line.height),
      buttons: prompt.cancel ? [buttonWidth(prompt.cancel)] : [],
      ...(prompt.beside ? { beside: true } : {}),
    },
  );
  title.destroy();
  for (const line of lines) line.destroy();
  return rect.height;
}

export function drawPromptBox(ctx: BoardDrawContext, box: Rect, prompt: BoxPrompt): PromptBoxLayout {
  const { scene } = ctx;
  // Under everything the box holds, and painted once its height is known.
  const ground = scene.add.graphics();
  // Takes the presses and hovers of whatever the box lies over, from the moment it is made.
  const shield = addPressShield(scene, box);

  const inkHex = surface.inkOnHue.hex;
  const { title, asked, lines } = promptWords(ctx, box, prompt);

  const choices = prompt.choices ?? [];
  const progressText =
    prompt.progress && !prompt.beside
      ? scene.add.text(0, 0, prompt.progress.text, textStyle(typeRole.barTitle, inkHex)).setOrigin(0, 0.5)
      : null;
  const pips = prompt.progress?.pips ?? 0;
  const progressWidth = progressText ? progressText.width + (pips > 0 ? 10 + pips * (PIP_RADIUS * 2 + PIP_GAP) : 0) : 0;

  const foot = footButtons(prompt);
  const layout = promptBoxLayout(box, {
    title: title.height,
    lines: lines.map((line) => line.height),
    ...(prompt.stepper ? { stepper: true } : {}),
    ...(choices.length > 0
      ? {
          options: {
            count: choices.length,
            minWidth: prompt.choiceWidth ?? CHOICE_WIDTH,
            note: choices.some((choice) => choice.note !== undefined) ? NOTE_HEIGHT : 0,
          },
        }
      : {}),
    progress: progressWidth,
    buttons: foot.map(buttonWidth),
    lead: leadOf(prompt),
    ...(prompt.beside ? { beside: true } : {}),
  });

  const { rect } = layout;
  ground.fillStyle(signal.caution.hex, 1).fillRect(rect.x, rect.y, rect.width, rect.height);
  ground.lineStyle(2, inkHex, 1).strokeRect(rect.x + 1, rect.y + 1, rect.width - 2, rect.height - 2);
  shield.setPosition(rect.x, rect.y).setSize(rect.width, rect.height);
  shield.input?.hitArea.setSize(rect.width, rect.height);
  ctx.frame.promptBox = rect;

  title.setPosition(layout.title.x, layout.title.y);
  const drawPips = (from: number, y: number): void => {
    const g = scene.add.graphics();
    for (let index = 0; index < pips; index += 1) {
      const x = from + PIP_RADIUS + index * (PIP_RADIUS * 2 + PIP_GAP);
      if (index < prompt.progress!.paid) g.fillStyle(inkHex, 1).fillCircle(x, y, PIP_RADIUS);
      else g.lineStyle(2.5, inkHex, 1).strokeCircle(x, y, PIP_RADIUS - 1);
    }
  };
  const pipsWidth = pips * (PIP_RADIUS * 2 + PIP_GAP) - PIP_GAP;
  if (prompt.beside && pips > 0 && title.displayWidth + 10 + pipsWidth <= layout.title.width)
    drawPips(title.x + title.displayWidth + 10, title.y + title.displayHeight / 2);
  prompt.picture?.({
    x: layout.title.x - leadOf(prompt),
    y: layout.title.y,
    width: PICTURE_WIDTH,
    height: PICTURE_WIDTH / CARD_ASPECT,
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
    progressText.setPosition(at.x, at.y + at.height / 2);
    fitText(progressText, at.width, typeRole.barTitle.size);
    drawPips(at.x + progressText.width + 10, at.y + at.height / 2);
  }

  let primaryRect: Rect | null = null;
  let cancelRect: Rect | null = null;
  if (prompt.primary) {
    primaryRect = layout.buttons[0]!;
    // A forward button that cannot be pressed yet is an outlined one, greyed: faded red on yellow reads as neither.
    const look = prompt.primary.enabled === false ? outlined() : filled();
    const { start, width: _wanted, ...button } = prompt.primary;
    addBarButton(ctx, { ...look, ...button, rect: primaryRect }, { primary: start !== false });
  }
  if (prompt.cancel) {
    cancelRect = layout.buttons[prompt.primary ? 1 : 0]!;
    const { escape, glyph, width: _wanted, ...button } = prompt.cancel;
    const options = { ...outlined(), ...button, rect: cancelRect };
    if (escape === false) addBarButton(ctx, options);
    else if (glyph !== false) addBarCancel(ctx, options);
    else {
      ctx.frame.buttons.push(new McButton(scene, options));
      ctx.frame.focusRects.set(focusKey({ kind: "cancel" }), cancelRect);
    }
  }
  prompt.placed?.({ primary: primaryRect, cancel: cancelRect });
  return layout;
}

/**
 * The question alone, under the targeting panel (`targeting-panel.ts`), which is drawn over it with a title bar and a
 * Cancel of its own.
 */
export function drawTargetPrompt(ctx: BoardDrawContext, box: Rect, question: string): void {
  drawPromptBox(ctx, box, { title: question });
}
