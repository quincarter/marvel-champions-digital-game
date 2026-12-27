/**
 * The step panel of a docked villain phase (#659): the five steps with what each did, what is
 * happening now with its card, and the named buttons for whatever the phase waits on. It draws what it is handed and
 * returns the same focus stops the phase's other panels do; every answer is the caller's.
 */
import { cardOf, type GameState, type InstanceId, type PlayerId } from "@mc/engine";
import type Phaser from "phaser";
import { CARD_BACKS, artFor, type CardFace } from "../art/art-source.js";
import { cardArt, drawArt } from "../art/card-art.js";
import { gameDeps } from "../content/game-deps.js";
import { t } from "../i18n/translate.js";
import { accent, border, ink, signal, statHue, surface, typeRole } from "../tokens.js";
import type { FocusStop } from "../scenes/focus-route.js";
import { inspectModel } from "../view/inspect-model.js";
import type { Rect } from "../view/layout.js";
import { dockSteps, type StepPanelLayout, type StepPanelShape } from "../view/loose-villain-panel-layout.js";
import { stepCaptionOf, type RevealedStep } from "../view/villain-phase-reveal.js";
import { noteHoverCard } from "./card-hover-preview.js";
import { fillCardShape } from "./card-frame.js";
import { bindHoldTarget } from "./hold-target.js";
import { textStyle } from "./theme.js";
import type { ShortcutId } from "../view/input-shortcuts.js";
import { drawStrip, type RailHint } from "./villain-rail-panel.js";
import { isLandscapeCard } from "../view/civil-war-builder-art.js";
import { boostThumbsLayout } from "../view/villain-phase-boosts.js";
import { sumColumn, sumLayout, type VillainSum } from "../view/villain-sum.js";
import type { EncounterStrip } from "../view/villain-encounter-strip.js";
import { McButton, fitText, type McButtonOptions } from "./widgets.js";

/** One named button. `key` is the focus stop a press, a tap, Enter or A goes to. */
export interface StepPanelAnswer {
  readonly key: string;
  readonly label: string;
  /** What the answer costs or leaves, under the label. */
  readonly sub?: string;
  readonly onPress: () => void;
  readonly enabled?: boolean;
  /** Picked and not yet confirmed. */
  readonly selected?: boolean;
  /** The quiet one of a pair. */
  readonly quiet?: boolean;
  /** The glyph it wears; A / Enter with nothing focused by default for a loud one. */
  readonly glyph?: ShortcutId | null;
}

export interface StepPanelModel {
  readonly game: GameState;
  readonly viewerId: PlayerId;
  readonly round: number;
  readonly steps: readonly RevealedStep[];
  readonly paused: boolean;
  readonly headline: string;
  readonly headlineAlone: string;
  /** One fact to a line, the outcome first. */
  readonly lines: readonly string[];
  /** The attack's or scheme's sum: drawn in boxes, in place of its own line. */
  readonly sum: VillainSum | null;
  readonly sumNeedsLine: boolean;
  /**
   * The card beside the words; `facedown` draws its back, `turningMs` how long its turn still takes, `face` the face
   * of one that left play facedown (#291).
   */
  readonly card: {
    readonly instanceId: InstanceId;
    readonly facedown?: boolean;
    readonly turningMs?: number;
    readonly face?: CardFace;
  } | null;
  /** The boost cards turned up so far (#172), and the one a window is counting. */
  readonly boosts: readonly InstanceId[];
  readonly countedBoostId: InstanceId | null;
  /** The encounter cards dealt as far as the screen has got, while they are revealed. */
  readonly strip: EncounterStrip | null;
  readonly recent: readonly string[];
  readonly boxTitle: string;
  /** Offered side by side (who defends). */
  readonly choices: readonly StepPanelAnswer[];
  readonly primary: StepPanelAnswer | null;
  readonly second: StepPanelAnswer | null;
  /** Something waits for a press. */
  readonly waiting: boolean;
  readonly auto: { readonly on: boolean; readonly onToggle: (() => void) | null };
  readonly onSkip: () => void;
  /** Skip where the named button stands, while nothing is asked. */
  readonly onFootSkip: () => void;
  /** The choices are sentences, each on a row of its own: they wrap. */
  readonly sentences: boolean;
  readonly onHide: () => void;
  readonly hideLabel: string;
  readonly onLog: (() => void) | null;
  /** Plays the last step's motion again; null when there is none. */
  readonly onAgain: (() => void) | null;
  /**
   * "All details": a question's full sheet (`always`), or in the dock the way to read what did not fit. The side panel
   * shows it, where "Show that again" otherwise stands, only for a sheet.
   */
  readonly details?: {
    readonly key: string;
    readonly label: string;
    readonly always: boolean;
    readonly glyph: ShortcutId | null;
    readonly onPress: () => void;
  };
  /** An upright phone's dock keeps Auto, Skip, Hide and Log behind one button over its steps. */
  readonly menu: { readonly open: boolean; readonly onToggle: () => void };
  readonly onInspect: (instanceId: InstanceId) => void;
  readonly buttons: McButton[];
  readonly hint?: RailHint;
  readonly hintSecondary?: (button: McButton, stop: string) => void;
}

type ButtonLook = Pick<McButtonOptions, "kind" | "tint">;

/** The side panel is ink with cream words; the dock is caution yellow with ink ones, like the table's prompt box. */
interface PanelLook {
  readonly ground: number;
  readonly words: number;
  /** What a hint glyph beside a button stands on. */
  readonly on: "ink" | "paper";
  /** Auto, Skip, Hide and Log. */
  readonly control: ButtonLook;
  readonly choice: ButtonLook;
  readonly main: ButtonLook;
}

const lookOf = (shape: StepPanelShape): PanelLook => {
  if (shape === "side")
    return {
      ground: surface.ink.hex,
      words: surface.paper.hex,
      on: "ink",
      control: { kind: "onInk" },
      choice: { kind: "onInk" },
      main: { kind: "primary", tint: { fill: signal.caution.hex, ink: surface.ink.hex } },
    };
  const outlined = (fill: number): ButtonLook => ({ kind: "secondary", tint: { fill, ink: surface.ink.hex } });
  return {
    ground: signal.caution.hex,
    words: surface.inkOnHue.hex,
    on: "paper",
    control: outlined(signal.caution.hex),
    choice: outlined(surface.paperOnInk.hex),
    main: { kind: "primary", tint: { fill: accent.heroRed.hex, ink: surface.paper.hex } },
  };
};

/** The width "All details" takes at the end of a phone's steps. */
const DETAILS_WIDTH = 52;

export function drawStepPanel(
  scene: Phaser.Scene,
  layout: StepPanelLayout,
  model: StepPanelModel,
): Map<string, FocusStop> {
  const stops = new Map<string, FocusStop>();
  const { panel, shape } = layout;
  const look = lookOf(shape);
  const g = scene.add.graphics();
  g.fillStyle(look.ground, 1).fillRect(panel.x, panel.y, panel.width, panel.height);
  g.fillStyle(shape === "side" ? surface.paper.hex : surface.inkOnHue.hex, 1);
  // Ruled off from the table on the edge that meets it.
  if (shape === "side") g.fillRect(panel.x, panel.y, border.object, panel.height);
  else g.fillRect(panel.x, panel.y, panel.width, border.object);

  if (layout.title.width > 0) {
    const title = scene.add
      .text(
        layout.title.x,
        layout.title.y + layout.title.height / 2,
        t("villain.steps.title", { round: model.round }),
        textStyle(typeRole.screenTitle, accent.heroRed.hex),
      )
      .setOrigin(0, 0.5);
    fitText(title, layout.title.width, 30);
  }

  const small = (key: string, text: string, rect: Rect, onClick: () => void, glyph: ShortcutId | null): void => {
    const button = new McButton(scene, {
      ...look.control,
      label: text,
      type: typeRole.label,
      rect,
      onClick,
      wrap: true,
      wrapFit: true,
    });
    model.buttons.push(button);
    if (glyph) model.hint?.(button, [glyph], look.on);
    stops.set(key, { rect, activate: onClick });
  };
  // Behind one button where the steps need the row: then Skip has the foot while nothing is asked there.
  const folds = layout.menu.width > 0;
  const { open, onToggle } = model.menu;
  const idle = model.choices.length === 0 && model.primary === null && model.second === null;
  const controls = !folds || open;
  if (controls && model.auto.onToggle)
    small(
      "toggle",
      t(model.auto.on ? "villain.steps.autoOn" : "villain.steps.autoOff"),
      layout.auto,
      model.auto.onToggle,
      null,
    );
  if (controls) small("hide", model.hideLabel, layout.hide, model.onHide, "peek");
  if (folds && idle) small("skip", t("villain.steps.skip"), layout.primary, model.onFootSkip, null);
  else if (controls) small("skip", t("villain.steps.skip"), layout.skip, model.onSkip, null);
  if (controls && model.onLog) small("log", t("villain.steps.log"), layout.log, model.onLog, "log");
  if (folds) small("menu", open ? "×" : "•••", layout.menu, onToggle, null);
  const { details: full } = model;

  const cut = drawHappening(scene, layout, model, look, stops);
  // Neither shape can always hold everything: what was cut is opened from here.
  const offered = full && (cut || full.always) ? full : null;
  const active = model.steps.findIndex((step) => step.revealStatus === "active");
  const row = dockSteps(layout.stepsRow, active, folds && offered ? DETAILS_WIDTH : 0);
  if (!folds || !open) drawSteps(scene, shape === "dock" ? { ...layout, steps: row.steps } : layout, model);
  if (offered) {
    const beside = folds && !open ? row.details : layout.details;
    small(offered.key, offered.label, shape === "dock" ? beside : layout.again, offered.onPress, offered.glyph);
  }
  // The dock has a place for each, and there a question's own buttons take the whole foot. The side panel has one.
  if (model.onAgain && (shape === "dock" ? model.choices.length === 0 : !stops.has(full?.key ?? "")))
    small("again", shape === "dock" ? "↻" : t("villain.steps.again"), layout.again, model.onAgain, null);
  drawBox(scene, layout, model, look, stops);
  return stops;
}

function drawSteps(scene: Phaser.Scene, layout: StepPanelLayout, model: StepPanelModel): void {
  model.steps.forEach((step, index) => {
    const rect = layout.steps[index];
    if (!rect) return;
    const status = step.revealStatus;
    const g = scene.add.graphics();
    const mark = status === "done" ? "✓" : String(step.number);
    if (layout.shape === "dock") {
      const onHue = surface.inkOnHue.hex;
      if (status !== "pending")
        g.fillStyle(onHue, status === "active" ? 1 : 0.18).fillRect(rect.x, rect.y, rect.width, rect.height);
      g.lineStyle(border.control, onHue, 1).strokeRect(rect.x, rect.y, rect.width, rect.height);
      const words = status === "active" ? `${mark}. ${t(`villain.steps.short.${step.kind}`)}` : mark;
      const color = status === "active" ? surface.paper.hex : onHue;
      const chip = scene.add
        .text(rect.x + rect.width / 2, rect.y + rect.height / 2, words, textStyle(typeRole.rowTitle, color))
        .setOrigin(0.5);
      fitText(chip, rect.width - 6, typeRole.rowTitle.size);
      return;
    }
    if (status === "active") g.fillStyle(signal.caution.hex, 1).fillRect(rect.x, rect.y, rect.width, rect.height);
    g.lineStyle(border.control, surface.paper.hex, status === "pending" ? 0.35 : 1);
    g.strokeRect(rect.x, rect.y, rect.width, rect.height);
    const color = status === "active" ? surface.ink.hex : surface.paper.hex;
    const alpha = status === "pending" ? ink.disabled : ink.body;
    const heading = scene.add
      .text(
        rect.x + 10,
        rect.y + rect.height / 2,
        `${mark}  ${t(`villain.steps.name.${step.kind}`)}`,
        textStyle({ ...typeRole.rowTitle, size: 14 }, color, alpha),
      )
      .setOrigin(0, 0.5);
    fitText(heading, rect.width - 20, 14);
    const result = status === "done" ? stepCaptionOf(step.beats, model.paused) : null;
    if (!result) return;
    const room = rect.width - 36 - heading.width;
    if (room < 48) return;
    const right = scene.add
      .text(rect.x + rect.width - 10, rect.y + rect.height / 2, result, textStyle(typeRole.label, color))
      .setOrigin(1, 0.5);
    fitText(right, room, typeRole.label.size);
  });
}

/** `content` wrapped into `rect`, as many lines as it holds; `cut` when some did not fit, `bottom` where it ends. */
function paragraph(
  scene: Phaser.Scene,
  rect: Rect,
  content: string,
  style: Phaser.Types.GameObjects.Text.TextStyle,
): { readonly cut: boolean; readonly bottom: number } {
  if (!content) return { cut: false, bottom: rect.y };
  if (rect.width <= 0 || rect.height <= 0) return { cut: true, bottom: rect.y };
  const text = scene.add.text(rect.x, rect.y, content, style).setWordWrapWidth(rect.width);
  const wrapped = Math.max(1, text.getWrappedText(content).length);
  const line = text.height / wrapped;
  const room = Math.floor((rect.height + 1) / line);
  if (room < 1) {
    text.destroy();
    return { cut: true, bottom: rect.y };
  }
  text.setMaxLines(room);
  return { cut: wrapped > room, bottom: rect.y + text.height };
}

/** A card's picture in `rect`, tapped or held to read it. */
function cardPicture(
  scene: Phaser.Scene,
  rect: Rect,
  model: StepPanelModel,
  instanceId: InstanceId,
  face: CardFace | undefined,
  key: string,
): () => void {
  fillCardShape(scene.add.graphics().fillStyle(signal.spent.hex, 1), rect);
  const source = face
    ? artFor(undefined, face)
    : inspectModel(model.game, instanceId, null, model.viewerId, gameDeps()).art;
  drawArt(scene, cardArt(scene).request(scene, source), rect);
  noteHoverCard(scene, instanceId, rect);
  const open = (): void => model.onInspect(instanceId);
  const zone = scene.add
    .zone(rect.x, rect.y, rect.width, rect.height)
    .setOrigin(0, 0)
    .setInteractive({ useHandCursor: true });
  bindHoldTarget(scene, zone, { key, onTap: open, onInspect: open });
  return open;
}

/** A line of words under the boxes. */
const SUM_LINE = 20;

/** The sum in boxes at the top of `rect`; the height it took, or null when it does not fit there. */
function drawSum(scene: Phaser.Scene, rect: Rect, sum: VillainSum, side: boolean): number | null {
  const words = side ? surface.paper.hex : surface.inkOnHue.hex;
  const values = sum.boxes.map((box) =>
    scene.add
      .text(0, 0, box.value, textStyle({ ...typeRole.barTitle, size: 17 }, surface.paperOnInk.hex))
      .setOrigin(0.5),
  );
  const labels = sum.boxes.map((box) =>
    scene.add.text(0, 0, box.label, textStyle({ ...typeRole.rowTitle, size: side ? 14 : 11 }, words)),
  );
  const widths = [values, labels].map((texts) => texts.map((text) => text.width)) as [number[], number[]];
  const at = (side ? sumColumn(rect, ...widths) : null) ?? sumLayout(rect, ...widths);
  if (!at) {
    for (const text of [...values, ...labels]) text.destroy();
    return null;
  }
  const g = scene.add.graphics();
  sum.boxes.forEach((box, i) => {
    const to = at.boxes[i]!;
    g.fillStyle(box.hue === "total" ? (side ? accent.heroRed.hex : surface.inkOnHue.hex) : statHue[box.hue].hex, 1);
    g.fillRect(to.x, to.y, to.width, to.height);
    scene.children.bringToTop(values[i]!.setPosition(to.x + to.width / 2, to.y + to.height / 2));
    const label = at.labelAt[i]!;
    labels[i]!.setOrigin(at.labels === "under" ? 0.5 : 0, 0.5).setPosition(label.x, label.y);
  });
  if (at.rule) g.fillStyle(words, 1).fillRect(at.rule.x, at.rule.y, at.rule.width, border.control);
  at.ops.forEach((op, i) =>
    scene.add.text(op.x, op.y, sum.ops[i]!, textStyle({ ...typeRole.rowTitle, size: 16 }, words)).setOrigin(0.5),
  );
  return at.height;
}

/** Draws the card and its words; true when something did not fit. */
function drawHappening(
  scene: Phaser.Scene,
  layout: StepPanelLayout,
  model: StepPanelModel,
  look: PanelLook,
  stops: Map<string, FocusStop>,
): boolean {
  const dock = layout.shape === "dock";
  if (layout.nowLabel.width > 0)
    scene.add.text(
      layout.nowLabel.x,
      layout.nowLabel.y,
      t("villain.steps.now").toUpperCase(),
      textStyle(typeRole.label, surface.paper.hex, ink.label),
    );
  const card = model.card;
  if (card && layout.card.width > 0) {
    const rect = layout.card;
    if (card.facedown) {
      // Its back, and no hover or inspect until it is turned: they would show the face.
      fillCardShape(scene.add.graphics().fillStyle(signal.spent.hex, 1), rect);
      drawArt(scene, cardArt(scene).request(scene, CARD_BACKS.encounter), rect);
    } else {
      const open = cardPicture(scene, rect, model, card.instanceId, card.face, `step-card:${card.instanceId}`);
      stops.set("card", { rect, activate: open });
      if (card.turningMs !== undefined && card.turningMs > 0) {
        // Turning over: the back draws away from the face.
        const cover = scene.add
          .rectangle(rect.x + rect.width / 2, rect.y + rect.height / 2, rect.width, rect.height, signal.spent.hex)
          .setStrokeStyle(border.control, surface.paper.hex);
        scene.tweens.add({ targets: cover, scaleX: 0, duration: card.turningMs, ease: "Sine.easeIn" });
      }
    }
  }
  // With no card the words start at the panel's edge.
  const shift = card && (dock || layout.card.width > 0) ? 0 : layout.headline.x - layout.card.x;
  // Too little room for even a line: the headline is left out, and counts as cut.
  const headless = !dock && layout.headline.height === 0;
  const widen = (rect: Rect): Rect => ({ ...rect, x: rect.x - shift, width: rect.width + shift });
  const headline = widen(layout.headline);
  // Sideways a line just fits, beside a narrower headline.
  const alone = dock && layout.text.height < 16;
  const title = scene.add
    .text(
      headline.x,
      headline.y,
      alone ? model.headlineAlone : model.headline,
      textStyle({ ...typeRole.barTitle, size: 22 }, look.words),
    )
    .setWordWrapWidth(headline.width);
  const oneLine = dock || headline.height < 50;
  title.setMaxLines(oneLine ? 1 : 2);
  if (oneLine) fitText(title.setWordWrapWidth(0), headline.width, headline.height < 24 ? 17 : 22);
  if (headless) title.destroy();

  // Where the words and what follows them must end: the box of buttons, or the panel's own foot.
  const boxed = model.choices.length > 0 || model.primary !== null || model.second !== null;
  const textRect = widen(layout.text);
  const limit = dock ? textRect.y + textRect.height : (boxed ? layout.box.y : layout.skip.y) - 10;
  const top = dock ? textRect.y : headline.y + (headless ? 0 : title.height + 6);
  const { sum } = model;
  // In a short dock the words win where the boxes would push out the line that must be read with them.
  const under = dock && model.sumNeedsLine ? SUM_LINE : 0;
  let summed =
    sum && !headless ? drawSum(scene, { ...textRect, y: top, height: limit - top - under }, sum, !dock) : null;
  let from = top;
  if (dock && sum && summed === null && !model.sumNeedsLine) {
    // A phone held sideways has one line for the words: the sum takes the headline's too, and the card says who.
    const both: Rect = { ...textRect, y: headline.y, height: textRect.y + textRect.height - headline.y };
    summed = drawSum(scene, both, sum, false);
    if (summed !== null) {
      from = headline.y;
      title.destroy();
    }
  }
  const below = summed === null ? top : from + summed + 2;
  const lines =
    summed === null ? model.lines : model.lines.flatMap((line) => (line !== sum!.words ? [line] : (sum!.note ?? [])));
  // The dock's two lines run the facts along them; with room for more, each has its own.
  const separator = limit - below < 80 ? "  ·  " : "\n";
  const words = paragraph(
    scene,
    { ...textRect, y: below, height: limit - below },
    lines.join(separator),
    textStyle({ ...typeRole.body, size: 15 }, look.words, dock ? 1 : ink.secondary),
  );
  let cut = words.cut || headless;

  // Under the card and the words, full width: boost cards turned up, the cards dealt this round, then the log.
  const x = layout.card.x;
  const width = headline.x + headline.width - x;
  let y = Math.max(words.bottom, card ? layout.card.y + layout.card.height : words.bottom) + 10;
  const end = dock ? textRect.y + textRect.height : limit;
  if (model.boosts.length > 0) {
    const landscape = (id: InstanceId): boolean => {
      const found = cardOf(model.game, id);
      return found ? isLandscapeCard(found) : false;
    };
    const thumbs = end - y >= 48 ? boostThumbsLayout(x, y, width, end - y, model.boosts, landscape) : null;
    if (thumbs) {
      for (const thumb of thumbs.cards) {
        cardPicture(scene, thumb.rect, model, thumb.instanceId, undefined, `boost:${thumb.instanceId}`);
        if (thumb.instanceId === model.countedBoostId)
          scene.add
            .graphics()
            .lineStyle(border.object, dock ? accent.heroRed.hex : signal.caution.hex, 1)
            .strokeRect(thumb.rect.x, thumb.rect.y, thumb.rect.width, thumb.rect.height);
      }
      y += thumbs.height + 10;
    } else cut = true;
  }
  if (model.strip && model.strip.tiles.length > 0) {
    if (end - y >= 26 + 44) {
      const height = Math.min(end - y - 26, model.strip.tiles.length * 56 - 8);
      drawStrip(
        scene,
        { x, y, width, height: 22 },
        { x, y: y + 26, width, height: Math.max(48, height) },
        model.strip,
        model.game,
        look.words,
      );
      y += 26 + Math.max(48, height) + 10;
    } else if (model.strip.tiles.length > 1) cut = true;
  }
  if (!dock && end - y >= 18)
    paragraph(
      scene,
      { x, y, width, height: end - y },
      model.recent.join("\n"),
      textStyle({ ...typeRole.body, size: 12 }, surface.paper.hex, ink.label),
    );
  return cut;
}

function drawBox(
  scene: Phaser.Scene,
  layout: StepPanelLayout,
  model: StepPanelModel,
  look: PanelLook,
  stops: Map<string, FocusStop>,
): void {
  const answers = [...model.choices, model.primary, model.second].filter((entry) => entry !== null);
  if (answers.length === 0) return;
  const side = layout.shape === "side";
  if (side) {
    const { box } = layout;
    scene.add
      .graphics()
      .lineStyle(border.object, signal.caution.hex, 1)
      .strokeRect(box.x, box.y, box.width, box.height);
    const title = scene.add.text(
      layout.boxTitle.x,
      layout.boxTitle.y,
      model.boxTitle,
      textStyle(typeRole.label, signal.caution.hex),
    );
    fitText(title, layout.boxTitle.width, typeRole.label.size);
    if (model.waiting && layout.footnote.height > 0)
      scene.add.text(
        layout.footnote.x,
        layout.footnote.y,
        t("villain.steps.nothingMoves"),
        textStyle(typeRole.label, surface.paper.hex, ink.label),
      );
  }
  const make = (answer: StepPanelAnswer, rect: Rect, main: boolean): void => {
    const enabled = answer.enabled ?? true;
    const loud = !answer.quiet && (main || answer.selected === true);
    const button = new McButton(scene, {
      ...(loud ? look.main : look.choice),
      label: answer.sub ? `${answer.label}\n${answer.sub}` : answer.label,
      type: answer.sub ? { ...typeRole.label, size: 12 } : { ...typeRole.barTitle, size: side ? 22 : 18 },
      rect,
      enabled,
      // A long name is never cut: it wraps, and steps down a size until all of it is inside. In a low dock an answer
      // keeps its two lines and shrinks to the button's width.
      wrap: side || model.sentences || !answer.sub,
      wrapFit: true,
      onClick: answer.onPress,
    });
    model.buttons.push(button);
    // A dimmed Confirm has no focus stop: Enter on it with nothing picked would decline the window.
    if (answer.glyph === undefined) {
      if (main && enabled) model.hint?.(button, ["activate"], look.on, answer.key);
    } else if (answer.glyph) model.hint?.(button, [answer.glyph], look.on);
    if (enabled) stops.set(answer.key, { rect, activate: answer.onPress });
    if (answer === model.second && !answer.glyph) model.hintSecondary?.(button, answer.key);
  };
  model.choices.forEach((answer, index) => {
    const rect = layout.choices[index];
    if (rect) make(answer, rect, false);
  });
  // In the dock the named button shares the foot with the choices only once one of them is picked.
  if (model.primary) {
    const rect = !side && model.choices.length > 0 ? layout.again : layout.primary;
    make(model.primary, rect, true);
  }
  if (model.second) make(model.second, layout.second, false);
}
