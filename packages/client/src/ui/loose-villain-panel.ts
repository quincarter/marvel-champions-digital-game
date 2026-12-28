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
import { cardName } from "../view/names.js";
import type { Rect } from "../view/layout.js";
import type { StepAttack, StepTile } from "../view/loose-villain-panel-model.js";
import { drawStepAttack, drawStepTile } from "./loose-villain-tiles.js";
import { stepResultsOf, type LogGroup } from "../view/loose-villain-log.js";
import { dockSteps, type StepPanelLayout, type StepPanelShape } from "../view/loose-villain-panel-layout.js";
import type { RevealedStep } from "../view/villain-phase-reveal.js";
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
  /** What the press comes to, under a label that keeps its size: the first of these wordings that fits. */
  readonly note?: readonly string[];
  /** Drawn as its card and what it does. */
  readonly tile?: StepTile;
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
  readonly headline: string;
  /** One fact to a line, the outcome first. */
  readonly lines: readonly string[];
  /** The attack's or scheme's sum: drawn in boxes, in place of its own line. */
  readonly sum: VillainSum | null;
  readonly sumNeedsLine: boolean;
  /** Said after `lines` where there is room; what is left out is behind "All details". */
  readonly more: readonly string[];
  /** Pictured in place of `card`. */
  readonly attack: StepAttack | null;
  /** The card the named button would use, shown as a choice is. */
  readonly offer: StepTile | null;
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
  /** Each of `boosts` by name, with its icons. */
  readonly boostNotes: readonly string[];
  /** The line among `lines` that names them: the side panel says it beside their pictures instead. */
  readonly boostLine: string | null;
  /** The encounter cards dealt as far as the screen has got, while they are revealed. */
  readonly strip: EncounterStrip | null;
  /** The phase so far, under the words in the side panel; newest first. */
  readonly log: readonly LogGroup[];
  /** Whose question it is, said before a dock's headline. */
  readonly seat: string | null;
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
  /** A narrow or low dock keeps Auto, Skip, Hide and Log behind one button. */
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
  /** An answer's words and its number, and both once it is picked. */
  readonly tile: { readonly words: number; readonly accent: number; readonly picked: number };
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
      tile: { words: surface.paper.hex, accent: signal.caution.hex, picked: surface.ink.hex },
    };
  const outlined = (fill: number): ButtonLook => ({ kind: "secondary", tint: { fill, ink: surface.ink.hex } });
  return {
    ground: signal.caution.hex,
    words: surface.inkOnHue.hex,
    on: "paper",
    control: outlined(signal.caution.hex),
    choice: outlined(surface.paperOnInk.hex),
    main: { kind: "primary", tint: { fill: accent.heroRed.hex, ink: surface.paper.hex } },
    tile: { words: surface.inkOnHue.hex, accent: accent.heroRed.hex, picked: surface.paper.hex },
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
      // One word has nowhere to wrap: on a phone's narrow button it closes up its letters to stay inside the frame.
      type: rect.width < 60 && !text.includes(" ") ? { ...typeRole.label, letterSpacing: 0 } : typeRole.label,
      rect,
      onClick,
      wrap: true,
      wrapFit: true,
    });
    model.buttons.push(button);
    if (glyph) model.hint?.(button, [glyph], look.on);
    stops.set(key, { rect, activate: onClick });
  };
  // Behind one button where the steps, or a low dock's cards, need the room: Skip then has the foot while nothing is
  // asked there.
  const folds = layout.menu.width > 0;
  const { open, onToggle } = model.menu;
  const idle = model.choices.length === 0 && model.primary === null && model.second === null;
  const controls = !folds || open;
  // With no steps to lie over, the open controls take the place of everything else.
  const covered = folds && open && layout.steps.length === 0;
  if (controls && model.auto.onToggle)
    small(
      "toggle",
      t(model.auto.on ? "villain.steps.autoOn" : "villain.steps.autoOff"),
      layout.auto,
      model.auto.onToggle,
      null,
    );
  if (controls || layout.steps.length === 0) small("hide", model.hideLabel, layout.hide, model.onHide, "peek");
  if (folds && idle && !covered) small("skip", t("villain.steps.skip"), layout.primary, model.onFootSkip, null);
  else if (controls) small("skip", t("villain.steps.skip"), layout.skip, model.onSkip, null);
  if (controls && model.onLog) {
    // In a dock its two keys are wider than the button, and would lie over the one that Hide shows beside it.
    small("log", t("villain.steps.log"), layout.log, model.onLog, shape === "dock" ? null : "log");
  }
  // While the dock asks, it is one of the controls (`StepPanelLayout.again`).
  const asks = shape === "dock" && layout.choices.length > 0;
  const again = (): void => {
    if (!model.onAgain || layout.again.width === 0) return;
    small("again", shape === "dock" ? "↻" : t("villain.steps.again"), layout.again, model.onAgain, null);
  };
  if (asks && controls) again();
  if (folds) small("menu", open ? "×" : "•••", layout.menu, onToggle, null);
  const { details: full } = model;
  if (covered) {
    if (full) small(full.key, full.label, layout.details, full.onPress, full.glyph);
    return stops;
  }

  const told = drawHappening(scene, layout, model, look, stops);
  const answered = drawBox(scene, layout, model, look, stops);
  // Neither shape can always hold everything: what was cut is opened from here.
  const offered = full && (told || answered || full.always) ? full : null;
  const active = model.steps.findIndex((step) => step.revealStatus === "active");
  if (layout.stepRows) drawStepRows(scene, layout, model);
  else if (shape === "side") drawSideSteps(scene, layout, model);
  else if (layout.steps.length > 0) {
    const row = dockSteps(layout.stepsRow, active, folds && offered ? DETAILS_WIDTH : 0);
    if (!folds || !open) drawSteps(scene, row.steps, model);
    if (offered)
      small(offered.key, offered.label, folds && !open ? row.details : layout.details, offered.onPress, offered.glyph);
  }
  if (shape === "side" && offered) small(offered.key, offered.label, layout.again, offered.onPress, offered.glyph);
  // The dock has a place for each while it only tells. The side panel has one.
  if (!asks && (shape === "dock" || !stops.has(full?.key ?? ""))) again();
  return stops;
}

/** The five steps in a row, colored as the phase's other panels color them; gold is kept for what can be pressed. */
function drawSideSteps(scene: Phaser.Scene, layout: StepPanelLayout, model: StepPanelModel): void {
  model.steps.forEach((step, index) => {
    const rect = layout.steps[index];
    if (!rect) return;
    const pending = step.revealStatus === "pending";
    const g = scene.add.graphics();
    if (pending)
      g.lineStyle(border.control, surface.paper.hex, 0.35).strokeRect(rect.x, rect.y, rect.width, rect.height);
    else
      g.fillStyle(step.revealStatus === "active" ? accent.heroRed.hex : signal.heal.hex, 1).fillRect(
        rect.x,
        rect.y,
        rect.width,
        rect.height,
      );
    const mark = step.revealStatus === "done" ? "✓" : String(step.number);
    const chip = scene.add
      .text(
        rect.x + rect.width / 2,
        rect.y + rect.height / 2,
        !pending && rect.width >= 64 ? `${mark} ${t(`villain.steps.short.${step.kind}`)}` : mark,
        textStyle(typeRole.label, surface.paper.hex, pending ? ink.disabled : 1),
      )
      .setOrigin(0.5);
    fitText(chip, rect.width - 6, typeRole.label.size);
  });
}

/** The five steps one to a row, each finished one with what it did. */
function drawStepRows(scene: Phaser.Scene, layout: StepPanelLayout, model: StepPanelModel): void {
  model.steps.forEach((step, index) => {
    const rect = layout.steps[index];
    if (!rect) return;
    const status = step.revealStatus;
    const pending = status === "pending";
    const g = scene.add.graphics();
    if (pending)
      g.lineStyle(border.control, surface.paper.hex, 0.35).strokeRect(rect.x, rect.y, rect.width, rect.height);
    else
      g.fillStyle(status === "active" ? accent.heroRed.hex : signal.heal.hex, 1).fillRect(
        rect.x,
        rect.y,
        rect.width,
        rect.height,
      );
    const alpha = pending ? ink.disabled : 1;
    const mark = status === "done" ? "✓" : String(step.number);
    const name = scene.add
      .text(
        rect.x + 8,
        rect.y + rect.height / 2,
        `${mark}  ${t(`villain.steps.name.${step.kind}`)}`,
        textStyle({ ...typeRole.rowTitle, size: 13 }, surface.paper.hex, alpha),
      )
      .setOrigin(0, 0.5);
    const results = stepResultsOf(step, (id) => cardName(model.game, id));
    fitText(name, results.length > 0 ? rect.width * 0.5 : rect.width - 16, 13);
    if (results.length === 0) return;
    const width = rect.x + rect.width - 8 - (name.x + name.displayWidth + 10);
    const style = textStyle({ ...typeRole.body, size: 12 }, surface.paper.hex, 1);
    const words = scene.add
      .text(rect.x + rect.width - 8, rect.y + rect.height / 2, "", style)
      .setOrigin(1, 0.5)
      .setAlign("right");
    // As many whole results as the row holds, and how many more the log has.
    let kept = results.length;
    const shown = (): string =>
      results.slice(0, kept).join(" ") + (kept < results.length ? `  +${results.length - kept}` : "");
    while (words.setText(shown()).width > width && kept > 1) kept--;
    fitText(words, width, 12);
  });
}

/** The dock's: the active one in ink, wide enough for its name. */
function drawSteps(scene: Phaser.Scene, steps: readonly Rect[], model: StepPanelModel): void {
  model.steps.forEach((step, index) => {
    const rect = steps[index];
    if (!rect) return;
    const status = step.revealStatus;
    const g = scene.add.graphics();
    const mark = status === "done" ? "✓" : String(step.number);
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

/** `parts` as one paragraph, the last of them left out whole rather than cut short; the first always stands. */
function sentences(
  scene: Phaser.Scene,
  rect: Rect,
  parts: readonly string[],
  separator: string,
  style: Phaser.Types.GameObjects.Text.TextStyle,
): { readonly cut: boolean; readonly bottom: number } {
  const probe = scene.add.text(rect.x, rect.y, "", style).setWordWrapWidth(rect.width);
  let kept = parts.length;
  while (kept > 1 && probe.setText(parts.slice(0, kept).join(separator)).height > rect.height + 1) kept--;
  probe.destroy();
  const drawn = paragraph(scene, rect, parts.slice(0, kept).join(separator), style);
  return { ...drawn, cut: drawn.cut || kept < parts.length };
}

/** A card's picture in `rect`, tapped or held to read it. */
function cardPicture(
  scene: Phaser.Scene,
  rect: Rect,
  model: StepPanelModel,
  instanceId: InstanceId,
  face: CardFace | undefined,
  key: string,
  tap?: () => void,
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
  bindHoldTarget(scene, zone, { key, onTap: tap ?? open, onInspect: open });
  return open;
}

/** A line of words under the boxes. */
const SUM_LINE = 20;

/** What the side panel keeps under the sum for a turned up boost card and its name. */
const BOOST_ROOM = 62;

/**
 * The sum in boxes at the top of `rect`; the height it took, or null when it does not fit there. In the side panel it is
 * added up in a column where that leaves `keep` under it, else in one row.
 */
function drawSum(scene: Phaser.Scene, rect: Rect, sum: VillainSum, side: boolean, keep = 0): number | null {
  const words = side ? surface.paper.hex : surface.inkOnHue.hex;
  const values = sum.boxes.map((box) =>
    scene.add
      .text(0, 0, box.value, textStyle({ ...typeRole.barTitle, size: 17 }, surface.paperOnInk.hex))
      .setOrigin(0.5),
  );
  const labels = sum.boxes.map((box) =>
    scene.add.text(0, 0, box.label, textStyle({ ...typeRole.rowTitle, size: side ? 14 : 11 }, words)),
  );
  const widthsOf = (texts: readonly Phaser.GameObjects.Text[]): number[] => texts.map((text) => text.width);
  const column = side ? sumColumn({ ...rect, height: rect.height - keep }, widthsOf(values), widthsOf(labels)) : null;
  if (side && !column) for (const label of labels) label.setFontSize(12);
  const at = column ?? sumLayout(rect, widthsOf(values), widthsOf(labels));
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

const LOG_HEAD = 18;

/**
 * The phase's log in `rect`: its heading, then each step's lines under the step's name, newest first and wrapped. What
 * does not fit is left to the full log, which the last line names.
 */
function drawPhaseLog(scene: Phaser.Scene, rect: Rect, groups: readonly LogGroup[]): void {
  if (groups.length === 0 || rect.height < LOG_HEAD + 36) return;
  const paper = surface.paper.hex;
  const heading = scene.add.text(rect.x, rect.y, t("villainPhase.phaseLog"), textStyle(typeRole.label, paper));
  scene.add
    .graphics()
    .fillStyle(paper, 0.35)
    .fillRect(rect.x, heading.y + heading.height + 2, rect.width, 1);
  const bottom = rect.y + rect.height;
  let y = heading.y + heading.height + 8;
  const lineOf = (content: string, x: number, style: Phaser.Types.GameObjects.Text.TextStyle) =>
    scene.add.text(x, y, content, style).setWordWrapWidth(rect.x + rect.width - x);
  // Room for the line that says where the rest is, kept while anything is left to draw.
  const MORE = 18;
  const rows = groups.flatMap((group) => [
    {
      head: true,
      text:
        group.kind === null ? t("villainPhase.drawTag") : `${group.number} · ${t(`villain.steps.name.${group.kind}`)}`,
    },
    ...group.lines.map((text) => ({ head: false, text })),
  ]);
  for (const [index, row] of rows.entries()) {
    const text = row.head
      ? lineOf(row.text, rect.x, textStyle(typeRole.label, signal.caution.hex))
      : lineOf(row.text, rect.x + 10, textStyle({ ...typeRole.body, size: 13 }, paper, ink.body));
    const room = bottom - (index < rows.length - 1 ? MORE : 0);
    // A step's name never stands without a line under it.
    if (y + text.height + (row.head ? MORE : 0) > room) {
      text.destroy();
      lineOf(t("villain.steps.logMore"), rect.x, textStyle(typeRole.label, paper, ink.label));
      return;
    }
    if (!row.head)
      scene.add
        .graphics()
        .fillStyle(paper, 0.6)
        .fillRect(rect.x + 2, y + 7, 3, 3);
    y += text.height + (rows[index + 1]?.head ? 10 : 4);
  }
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
  // The attack stands in the card's place, and its attacker is what a press on "the card" reads.
  const pictured = model.attack !== null && layout.attack.height > 0;
  const card = pictured ? null : model.card;
  if (model.attack && pictured) {
    const { attacker } = model.attack;
    drawStepAttack(scene, layout.attack, model.attack, look.words, (id, rect, key) =>
      cardPicture(scene, rect, model, id, id === model.card?.instanceId ? model.card.face : undefined, key),
    );
    stops.set("card", { rect: layout.attack, activate: () => model.onInspect(attacker.instanceId) });
  }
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
  const shift = pictured || !layout.card.width || card ? 0 : layout.headline.x - layout.card.x;
  // Too little room for even a line: the headline is left out, and counts as cut.
  const headless = layout.headline.height === 0;
  const widen = (rect: Rect): Rect => ({ ...rect, x: rect.x - shift, width: rect.width + shift });
  const headline = widen(layout.headline);
  const oneLine = headline.height < (dock ? 36 : 50);
  const size = dock && !oneLine ? 16 : 22;
  const title = scene.add
    .text(
      headline.x,
      headline.y,
      dock && model.seat ? `${model.seat}: ${model.headline}` : model.headline,
      textStyle({ ...typeRole.barTitle, size }, look.words),
    )
    .setWordWrapWidth(headline.width);
  title.setMaxLines(oneLine ? 1 : 2);
  if (oneLine) fitText(title.setWordWrapWidth(0), headline.width, headline.height < 24 ? 17 : 22);
  const shortened = !headless && title.text.endsWith("…") && !model.headline.endsWith("…");
  if (headless) title.destroy();

  // Where the words and what follows them must end: the box of buttons, or the panel's own foot.
  const boxed = model.choices.length > 0 || model.primary !== null || model.second !== null;
  const textRect = widen(layout.text);
  const limit = dock ? textRect.y + textRect.height : (boxed ? layout.box.y : layout.skip.y) - 10;
  const top = dock || pictured ? textRect.y : headline.y + (headless ? 0 : title.height + 6);
  const { sum } = model;
  // In a short dock the words win where the boxes would push out the line that must be read with them.
  const under = dock && model.sumNeedsLine ? SUM_LINE : 0;
  // The side panel's column gives way to the health at stake and the boost card.
  const keep = (model.sumNeedsLine ? SUM_LINE * 2 : 0) + (model.boosts.length > 0 ? BOOST_ROOM : 0);
  let summed =
    sum && !headless ? drawSum(scene, { ...textRect, y: top, height: limit - top - under }, sum, !dock, keep) : null;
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
  const lines = [
    ...(summed === null
      ? model.lines
      : model.lines.flatMap((line) => (line !== sum!.words ? [line] : (sum!.note ?? [])))),
    ...model.more,
  ].filter((line) => dock || model.boosts.length === 0 || line !== model.boostLine);
  // The dock's two lines run the facts along them; with room for more, each has its own.
  const separator = limit - below < 80 ? "  ·  " : "\n";
  const words = sentences(
    scene,
    { ...textRect, y: below, height: limit - below },
    lines,
    separator,
    textStyle({ ...typeRole.body, size: 15 }, look.words, dock ? 1 : ink.secondary),
  );
  let cut = words.cut || shortened || (headless && !pictured);

  // Under the card and the words, full width: boost cards turned up, the cards dealt this round, then the log.
  const x = pictured ? layout.attack.x : layout.card.width > 0 ? layout.card.x : headline.x;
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
      // Named beside a lone card, and under them when there are several.
      const notes = model.boostNotes.join(" · ");
      const [first] = thumbs.cards;
      const style = textStyle({ ...typeRole.rowTitle, size: 13 }, look.words);
      if (notes && thumbs.cards.length === 1 && first && !dock) {
        const left = first.rect.x + first.rect.width + 10;
        scene.add
          .text(left, first.rect.y + first.rect.height / 2, notes, style)
          .setOrigin(0, 0.5)
          .setWordWrapWidth(x + width - left)
          .setMaxLines(3);
        y += thumbs.height + 10;
      } else {
        y += thumbs.height + 4;
        if (notes && end - y >= 16) {
          const under = paragraph(scene, { x, y, width, height: end - y }, notes, style);
          y = under.bottom + 8;
        } else y += 6;
      }
    } else {
      cut = true;
      // No room for the pictures: their names still stand.
      if (!dock && model.boostLine)
        y =
          paragraph(
            scene,
            { x, y: y - 8, width, height: end - y + 8 },
            model.boostLine,
            textStyle({ ...typeRole.body, size: 15 }, look.words, ink.secondary),
          ).bottom + 8;
    }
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
  if (!dock) drawPhaseLog(scene, { x, y: y + 4, width, height: end - y - 4 }, model.log);
  return cut;
}

function drawBox(
  scene: Phaser.Scene,
  layout: StepPanelLayout,
  model: StepPanelModel,
  look: PanelLook,
  stops: Map<string, FocusStop>,
): boolean {
  const answers = [...model.choices, model.primary, model.second].filter((entry) => entry !== null);
  if (answers.length === 0) return false;
  let cut = false;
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
  const tile = (rect: Rect, shown: StepTile, label: string, picked: boolean, key: string, tap?: () => void): void => {
    const left = drawStepTile(
      scene,
      rect,
      shown,
      { label, ...look.tile, ...(picked ? { words: look.tile.picked, accent: look.tile.picked } : {}) },
      (id, at, pressKey) => cardPicture(scene, at, model, id, undefined, pressKey, tap),
      key,
    );
    cut ||= left;
  };
  const make = (answer: StepPanelAnswer, rect: Rect, main: boolean): void => {
    const enabled = answer.enabled ?? true;
    const loud = !answer.quiet && (main || answer.selected === true);
    const noted = !answer.tile && answer.note !== undefined && rect.height >= 34;
    const button = new McButton(scene, {
      ...(loud ? look.main : look.choice),
      label: answer.tile ? "" : answer.sub && !noted ? `${answer.label}\n${answer.sub}` : answer.label,
      ...(noted ? { note: answer.note!, noteSize: 13 } : {}),
      type: answer.sub ? { ...typeRole.label, size: 12 } : { ...typeRole.barTitle, size: side ? 22 : 17 },
      rect,
      enabled,
      // A long name is never cut: it wraps, and steps down a size until all of it is inside. In a low dock an answer
      // keeps its two lines and shrinks to the button's width.
      wrap: (!noted || rect.height >= 56) && (side || model.sentences || !answer.sub),
      wrapFit: true,
      onClick: answer.onPress,
    });
    model.buttons.push(button);
    if (answer.tile)
      tile(rect, answer.tile, answer.label, answer.selected === true, `step-answer:${answer.key}`, answer.onPress);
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
  const [offered] = layout.choices;
  if (model.offer && offered) {
    // Only read here: the named button is what uses it.
    const g = scene.add.graphics();
    if (!side) g.fillStyle(surface.paperOnInk.hex, 1).fillRect(offered.x, offered.y, offered.width, offered.height);
    g.lineStyle(border.control, side ? signal.caution.hex : surface.inkOnHue.hex, 1);
    g.strokeRect(offered.x, offered.y, offered.width, offered.height);
    const { name } = inspectModel(model.game, model.offer.card, null, model.viewerId, gameDeps());
    tile(offered, model.offer, model.offer.title ?? name, false, `step-offer:${model.offer.card}`);
    const { card } = model.offer;
    stops.set("offer", { rect: offered, activate: () => model.onInspect(card) });
  }
  if (model.primary) make(model.primary, layout.primary, true);
  if (model.second) make(model.second, layout.second, false);
  return cut;
}
