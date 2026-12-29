/**
 * Draws the villain phase recap's list view (#659) on a paper sheet: the data is `view/villain-recap-list.ts`'s, the
 * geometry `view/villain-recap-list-layout.ts`'s; this file only paints them and wires the controls to the callbacks it
 * is given. It offers what the grid offers (Hide or Expand, Full log, Auto-advance, Watch again, Start).
 */
import Phaser from "phaser";
import type { GameState, InstanceId } from "@mc/engine";
import { cardOf } from "@mc/engine";
import { artFor, isHiddenArt, type CardFace } from "../art/art-source.js";
import { cardArt } from "../art/card-art.js";
import type { FocusStop } from "../scenes/focus-route.js";
import { SCENES } from "../scenes/keys.js";
import { VILLAIN_RECAP_PAUSE_MS, type VillainAutoAdvance, type VillainRecapView } from "../settings.js";
import { accent, border, hit, ink, signal, surface, typeRole } from "../tokens.js";
import { faceOf } from "../view/board-model.js";
import type { FormFactor, Rect } from "../view/layout.js";
import type { VariableListScroll } from "../view/variable-list-scroll.js";
import type { RecapChip, RecapFigure, RecapLine, RecapList, RecapPicture } from "../view/villain-recap-list.js";
import { lineStopRect, recapListLayout, type RecapListLayout } from "../view/villain-recap-list-layout.js";
import { t } from "../i18n/translate.js";
import { glyphBesideLabel } from "../view/glyph-placement.js";
import { drawCardArtCrop } from "./card-art-crop.js";
import { hoverCardMark, noteHoverCard, scrollHoverCards } from "./card-hover-preview.js";
import { drawRecapViewSwitch } from "./recap-view-switch.js";
import { drawSeatAvatar } from "./seat-avatar.js";
import { bindHoldTarget } from "./hold-target.js";
import { McScrollRegion } from "./scroll-region.js";
import { textStyle } from "./theme.js";
import { drawRecapToggle } from "./villain-recap-panel.js";
import type { RailHint } from "./villain-rail-panel.js";
import { McButton, fitText } from "./widgets.js";

export interface RecapListArgs {
  readonly bounds: Rect;
  readonly formFactor: FormFactor;
  readonly list: RecapList;
  readonly game: GameState;
  readonly autoAdvance: VillainAutoAdvance;
  readonly scroll: VariableListScroll;
  readonly buttons: McButton[];
  /** The label of the button that starts the round: a review's "Close", a guest's "Back to table". */
  readonly ctaLabel: string;
  readonly note?: string;
  readonly followed?: true;
  readonly docked?: { readonly expandLabel: string; readonly onExpand: () => void };
  readonly onHide: () => void;
  readonly onFullLog: () => void;
  readonly onToggle: () => void;
  readonly onStart: () => void;
  readonly onAgain?: () => void;
  readonly onView: (view: VillainRecapView) => void;
  readonly hint?: RailHint;
  /** The stop Enter / A presses while nothing is focused, where its button has no room for the glyph. */
  readonly primary?: (stop: string) => void;
  readonly hintSecondary?: (button: McButton, stop: string) => void;
}

export interface RecapListResult {
  readonly layout: RecapListLayout;
  readonly stops: ReadonlyMap<string, FocusStop>;
  /** The keys of the list's lines, in order, for the focus route. */
  readonly lineStops: readonly string[];
  readonly region: McScrollRegion;
}

export function drawVillainRecapListPanel(scene: Phaser.Scene, args: RecapListArgs): RecapListResult {
  const { list } = args;
  const phone = args.formFactor === "phone" || args.formFactor === "phoneLandscape";
  const stops = new Map<string, FocusStop>();
  const factText = list.facts.join("  ·  ");
  const measure = (text: string, width: number): number => {
    if (!text) return 0;
    const probe = scene.add
      .text(0, 0, text, textStyle({ ...typeRole.body, size: 11 }, surface.ink.hex))
      .setWordWrapWidth(width);
    const height = probe.height;
    probe.destroy();
    return height;
  };
  // Room for the key or pad glyph inside the button, off a phone.
  const closeWidth = args.docked ? 132 : phone ? 44 : 96;
  const hintText =
    args.autoAdvance === "off"
      ? t("villainRecap.staysOpen")
      : t("villainRecap.closesItself", { seconds: Math.round(VILLAIN_RECAP_PAUSE_MS / 1000) });
  const input = {
    bounds: args.bounds,
    formFactor: args.formFactor,
    docked: !!args.docked,
    figureCount: list.figures.length,
    factsHeight: 0,
    withAgain: !!args.onAgain,
    followed: !!args.followed,
    noteHeight: 0,
    closeWidth,
  };
  // The words wrap to the column the sheet gives them, so the sheet is laid out once to learn its width.
  const first = recapListLayout(input);
  const layout = recapListLayout({
    ...input,
    factsHeight: measure(factText, first.facts.width),
    noteHeight: measure(args.note ?? "", first.note.width),
  });

  const { sheet } = layout;
  const g = scene.add.graphics();
  // In two halves. A fill is two triangles, and on a multisampled canvas (under 2x) a sheet as big as the dark scrim
  // below it showed a faint dashed diagonal where the two met; neither half shares that diagonal.
  const half = Math.round(sheet.height / 2);
  g.fillStyle(surface.paper.hex, 1)
    .fillRect(sheet.x, sheet.y, sheet.width, half)
    .fillRect(sheet.x, sheet.y + half, sheet.width, sheet.height - half);
  g.lineStyle(border.object, surface.ink.hex, 1).strokeRect(sheet.x, sheet.y, sheet.width, sheet.height);

  const title = scene.add
    .text(
      layout.title.x,
      layout.title.y + layout.title.height / 2,
      list.title.toUpperCase(),
      textStyle({ ...typeRole.screenTitle, size: phone ? 28 : 32 }, surface.ink.hex),
    )
    .setOrigin(0, 0.5);
  fitText(title, layout.title.width, phone ? 28 : 32);

  const button = (
    key: string,
    text: string,
    rect: Rect,
    kind: "secondary" | "primary",
    onClick: () => void,
  ): McButton => {
    const made = new McButton(scene, {
      kind,
      label: text,
      type: kind === "primary" ? typeRole.barTitle : typeRole.label,
      rect,
      onClick,
    });
    args.buttons.push(made);
    stops.set(key, { rect, activate: onClick });
    return made;
  };
  if (args.docked) {
    const expand = button("expand", args.docked.expandLabel, layout.close, "secondary", args.docked.onExpand);
    args.hint?.(expand, ["expand"], "paper");
  } else {
    const close = button("skip", "✕", layout.close, "secondary", args.onHide);
    args.hint?.(close, ["cancel"], "paper");
  }
  drawRecapViewSwitch(scene, layout.viewSwitch, "list", "paper", args.onView);
  stops.set("recap-view", { rect: layout.viewSwitch, activate: () => args.onView("grid") });
  args.hintSecondary?.(
    button("full-log", t("villainRecap.fullLog"), layout.fullLog, "secondary", args.onFullLog),
    "full-log",
  );

  list.figures.forEach((figure, i) => drawFigure(scene, layout.figures[i]!, figure));
  if (factText) {
    scene.add
      .text(
        layout.facts.x,
        layout.facts.y,
        factText,
        textStyle({ ...typeRole.body, size: 11 }, surface.ink.hex, ink.secondary),
      )
      .setWordWrapWidth(layout.facts.width);
  }
  g.fillStyle(surface.ink.hex, 1).fillRect(layout.rule.x, layout.rule.y, layout.rule.width, layout.rule.height);

  const { region, lineStops } = drawLines(scene, layout.list, args, phone, stops);

  if (args.note) {
    scene.add
      .text(
        layout.note.x,
        layout.note.y,
        args.note,
        textStyle({ ...typeRole.body, size: 11 }, surface.ink.hex, ink.secondary),
      )
      .setWordWrapWidth(layout.note.width);
  }
  if (!args.followed) {
    drawRecapToggle(scene, layout.toggle, args.autoAdvance, args.onToggle, phone, "paper");
    stops.set("toggle", { rect: layout.toggle, activate: args.onToggle });
  }
  if (layout.hint.width > 0 && !args.note) {
    scene.add
      .text(
        layout.hint.x,
        layout.hint.y + layout.hint.height / 2,
        hintText,
        textStyle({ ...typeRole.body, size: 11 }, surface.ink.hex, ink.secondary),
      )
      .setOrigin(0, 0.5)
      .setWordWrapWidth(layout.hint.width)
      .setMaxLines(2);
  }
  if (layout.again && args.onAgain) {
    button("watch-again", t("villainRecap.watchAgain"), layout.again, "secondary", args.onAgain);
  }
  const start = button("continue", args.ctaLabel, layout.cta, "primary", args.onStart);
  // Its key's glyph sits inside the button or not at all: hung outside, it floated over the sheet.
  if (glyphBesideLabel(layout.cta, start.labelBox, START_GLYPH, START_GLYPH, 1)) {
    args.hint?.(start, ["activate"], "paper", "continue");
  } else args.primary?.("continue");

  return { layout, stops, lineStops, region };
}

function drawFigure(scene: Phaser.Scene, rect: Rect, figure: RecapFigure): void {
  const stripe =
    figure.kind === "hp" ? signal.heal.hex : figure.kind === "threat" ? signal.caution.hex : accent.heroRed.hex;
  const g = scene.add.graphics();
  g.fillStyle(surface.ink.hex, 1).fillRect(rect.x, rect.y, rect.width, rect.height);
  g.fillStyle(stripe, 1).fillRect(rect.x, rect.y + rect.height - 5, rect.width, 5);
  const inner = rect.width - 12;
  const name = scene.add.text(
    rect.x + 7,
    rect.y + 5,
    figure.label,
    textStyle({ ...typeRole.rowTitle, size: 11 }, surface.paper.hex),
  );
  fitText(name, inner, 11);
  // A short figure (two rows of them beside the footer) takes a smaller number.
  const short = rect.height < 52;
  const size = short ? 18 : 22;
  const number = scene.add.text(
    rect.x + 7,
    rect.y + (short ? 17 : 18),
    figure.max === null ? `${figure.value}` : `${figure.value} / ${figure.max}`,
    textStyle({ ...typeRole.stat, size }, surface.paper.hex),
  );
  fitText(number, inner, size);
  if (!figure.note) return;
  const note = scene.add.text(
    rect.x + 7,
    rect.y + rect.height - 19,
    figure.note,
    textStyle({ ...typeRole.body, size: 9 }, surface.paper.hex, ink.secondary),
  );
  fitText(note, inner, 9);
  // No room under the number for it.
  if (note.y < number.y + number.height - 3) note.setVisible(false);
}

const CHIP_WIDTH = 34;
/** The widest key cap the Start button's glyph draws ("Space"). */
const START_GLYPH = 64;

function drawChip(scene: Phaser.Scene, right: number, middle: number, chip: RecapChip): void {
  const fill =
    chip.tone === "damage"
      ? accent.heroRed.hex
      : chip.tone === "heal"
        ? signal.heal.hex
        : chip.tone === "threat"
          ? signal.caution.hex
          : surface.parchment.hex;
  const color = chip.tone === "damage" || chip.tone === "heal" ? surface.paper.hex : surface.ink.hex;
  const x = right - CHIP_WIDTH;
  const points = [
    new Phaser.Math.Vector2(x + 4, middle - 12),
    new Phaser.Math.Vector2(x + CHIP_WIDTH, middle - 12),
    new Phaser.Math.Vector2(x + CHIP_WIDTH - 4, middle + 12),
    new Phaser.Math.Vector2(x, middle + 12),
  ];
  const g = scene.add.graphics();
  g.fillStyle(fill, 1).fillPoints(points, true);
  g.lineStyle(border.control, surface.ink.hex, 1).strokePoints(points, true, true);
  scene.add
    .text(x + CHIP_WIDTH / 2, middle, chip.text, textStyle({ ...typeRole.stat, size: 17 }, color))
    .setOrigin(0.5);
}

/** A square of a card's art, or its whole back when there is nothing to crop. */
function drawArtSquare(
  scene: Phaser.Scene,
  rect: Rect,
  instanceId: InstanceId,
  game: GameState,
  face?: CardFace,
): void {
  const g = scene.add.graphics();
  g.fillStyle(surface.parchment.hex, 1).fillRect(rect.x, rect.y, rect.width, rect.height);
  const card = cardOf(game, instanceId);
  const source = artFor(card, face ?? faceOf(game, instanceId));
  if (!drawCardArtCrop(scene, cardArt(scene), rect, source, card?.type)) {
    scene.add
      .text(
        rect.x + rect.width / 2,
        rect.y + rect.height / 2,
        isHiddenArt(source) ? "" : (card?.name ?? "").slice(0, 2).toUpperCase(),
        textStyle(typeRole.rowTitle, surface.ink.hex, ink.meta),
      )
      .setOrigin(0.5);
  }
  scene.add
    .graphics()
    .lineStyle(border.control, surface.ink.hex, 1)
    .strokeRect(rect.x, rect.y, rect.width, rect.height);
}

function drawPicture(scene: Phaser.Scene, rect: Rect, picture: RecapPicture, game: GameState): void {
  if (picture.kind === "card") {
    noteHoverCard(scene, picture.instanceId, rect);
    drawArtSquare(scene, rect, picture.instanceId, game, picture.face);
  } else if (picture.kind === "dealt") {
    // Facedown: whom each went to is all there is to show.
    const size = Math.min(rect.width, picture.playerIds.length > 1 ? (rect.width + 4) / 2 : rect.width);
    const cell = (i: number): Rect => ({
      x: rect.x + (i % 2) * (size - 4),
      y: rect.y + Math.floor(i / 2) * (size - 4),
      width: size,
      height: size,
    });
    // Four faces at most: past that the last cell counts the rest.
    const shown = picture.playerIds.length > 4 ? 3 : picture.playerIds.length;
    picture.playerIds.slice(0, shown).forEach((playerId, i) => {
      drawSeatAvatar(scene, cell(i), game, playerId, surface.ink.hex);
    });
    if (shown < picture.playerIds.length) {
      const last = cell(shown);
      scene.add
        .text(
          last.x + size / 2,
          last.y + size / 2,
          `+${picture.playerIds.length - shown}`,
          textStyle({ ...typeRole.rowTitle, size: 12 }, surface.ink.hex),
        )
        .setOrigin(0.5);
    }
  } else if (picture.kind === "token") {
    scene.add
      .graphics()
      .fillStyle(signal.caution.hex, 1)
      .fillCircle(rect.x + rect.width / 2, rect.y + rect.height / 2, rect.width / 2 - 4);
    scene.add
      .text(
        rect.x + rect.width / 2,
        rect.y + rect.height / 2,
        t("villainRecap.list.firstBadge"),
        textStyle({ ...typeRole.rowTitle, size: 12 }, surface.ink.hex),
      )
      .setOrigin(0.5);
  }
}

function drawLines(
  scene: Phaser.Scene,
  rect: Rect,
  args: RecapListArgs,
  phone: boolean,
  stops: Map<string, FocusStop>,
): { readonly region: McScrollRegion; readonly lineStops: readonly string[] } {
  const from = scene.children.list.length;
  const hoverMark = hoverCardMark(scene);
  const heights: number[] = [];
  const lineStops: string[] = [];
  const rows: ({ readonly line: RecapLine; readonly top: number } & DrawnLine)[] = [];
  let y = rect.y;
  // The scrollbar's own column is left clear.
  const width = rect.width - 8;
  for (const line of args.list.lines) {
    const drawn = drawLine(scene, { x: rect.x, y, width, height: 0 }, line, args.game, phone);
    rows.push({ line, top: y, ...drawn });
    heights.push(drawn.height);
    y += drawn.height;
  }
  if (rows.length === 0) {
    scene.add.text(rect.x, rect.y + 8, t("villainRecap.nothing"), textStyle(typeRole.body, surface.ink.hex, ink.meta));
  }
  const objects = scene.children.list.slice(from);
  const region = new McScrollRegion(scene, { rect, heights, scroll: args.scroll, clipInteractive: true });
  region.content.add(objects);
  region.syncInteractivity();
  scrollHoverCards(scene, hoverMark, region.content, rect);
  rows.forEach(({ line, top, height, boosts }, i) => {
    const key = `recap-line:${line.key}`;
    lineStops.push(key);
    const picture = line.picture;
    const open = (): void => {
      if (picture.kind === "card") scene.scene.launch(SCENES.inspect, { instanceId: picture.instanceId });
    };
    const boostsNow = () =>
      boosts.map((boost) => ({ rect: { ...boost.rect, y: boost.rect.y - args.scroll.offsetPx } }));
    stops.set(key, {
      rect: () => lineStopRect({ x: rect.x, y: top - args.scroll.offsetPx, width, height }, boostsNow()),
      view: rect,
      ensureVisible: () => region.scrollIntoView(i),
      activate: open,
      inspect: open,
    });
    // A boost card is opened on its own: Down from its line reaches them, Left and Right go across.
    boosts.forEach((boost, b) => {
      const boostKey = `${key}:boost:${b}`;
      const read = (): void => {
        scene.scene.launch(SCENES.inspect, { instanceId: boost.instanceId });
      };
      lineStops.push(boostKey);
      stops.set(boostKey, {
        rect: () => ({ ...boost.rect, y: boost.rect.y - args.scroll.offsetPx }),
        view: rect,
        ensureVisible: () => region.scrollIntoView(i),
        activate: read,
        inspect: read,
      });
    });
  });
  return { region, lineStops };
}

interface DrawnLine {
  readonly height: number;
  /** Where each boost card's press target is, before any scrolling. */
  readonly boosts: readonly { readonly instanceId: InstanceId; readonly rect: Rect }[];
}

/** One line. */
function drawLine(scene: Phaser.Scene, slot: Rect, line: RecapLine, game: GameState, phone: boolean): DrawnLine {
  const indent = line.under ? 14 : 0;
  const pad = line.under ? 4 : 7;
  const thumb = line.under ? 30 : phone ? 42 : 46;
  const bg = scene.add.graphics();
  const textX = slot.x + indent + thumb + 10;
  const chipRoom = line.chip ? CHIP_WIDTH + 8 : 0;
  const textWidth = slot.width - indent - thumb - 10 - chipRoom;
  let textY = 0;
  const texts: Phaser.GameObjects.Text[] = [];
  const add = (text: string, size: number, weight: 400 | 700 | 800, alpha: number): void => {
    const made = scene.add
      .text(textX, textY, text, textStyle({ ...typeRole.body, size, weight, lineHeight: 1.3 }, surface.ink.hex, alpha))
      .setWordWrapWidth(textWidth);
    texts.push(made);
    textY += made.height + 2;
  };
  if (line.seat) add(line.seat.name.toUpperCase(), 9, 800, line.seat.isViewer ? 1 : ink.secondary);
  add(line.text, line.under ? 12 : phone ? 13 : 14, line.under ? 400 : 700, 1);
  for (const detail of line.detail) add(detail, 11, 400, ink.secondary);
  const boostWidth = 22;
  const boostHeight = 31;
  // Each card's press target, wider and taller than its picture, side by side.
  const boostStep = hit.target;
  const boostTop = textY;
  if (line.boostInstanceIds.length > 0) textY += hit.target;
  const textHeight = Math.max(0, textY - 2);
  const height = Math.max(line.under ? 36 : 56, textHeight + pad * 2, thumb + pad * 2);
  const top = slot.y + (height - textHeight) / 2;
  for (const text of texts) text.y += top;

  const boosts: { instanceId: InstanceId; rect: Rect }[] = [];
  if (line.boostInstanceIds.length > 0) {
    const boostMiddle = top + boostTop + hit.target / 2;
    const word = scene.add.text(
      textX,
      boostMiddle,
      t("villainRecap.list.boost"),
      textStyle({ ...typeRole.body, size: 11 }, surface.ink.hex, ink.secondary),
    );
    word.setOrigin(0, 0.5);
    line.boostInstanceIds.forEach((id, i) => {
      const target = {
        x: textX + word.width + 6 + i * boostStep,
        y: top + boostTop,
        width: boostStep,
        height: hit.target,
      };
      const card = {
        x: target.x + (boostStep - boostWidth) / 2,
        y: boostMiddle - boostHeight / 2,
        width: boostWidth,
        height: boostHeight,
      };
      noteHoverCard(scene, id, card);
      drawArtSquare(scene, { ...card, y: boostMiddle - boostWidth / 2, height: boostWidth }, id, game);
      boosts.push({ instanceId: id, rect: target });
    });
  }

  const picture: Rect = { x: slot.x + indent, y: slot.y + (height - thumb) / 2, width: thumb, height: thumb };
  drawPicture(scene, picture, line.picture, game);
  if (line.chip) drawChip(scene, slot.x + slot.width, slot.y + height / 2, line.chip);
  bg.fillStyle(surface.ink.hex, 0.14).fillRect(slot.x, slot.y + height - 1, slot.width, 1);

  if (line.picture.kind === "card") {
    const id = line.picture.instanceId;
    const zone = scene.add
      .zone(slot.x, slot.y, slot.width, height)
      .setOrigin(0, 0)
      .setInteractive({ useHandCursor: true });
    const open = (): void => {
      scene.scene.launch(SCENES.inspect, { instanceId: id });
    };
    bindHoldTarget(scene, zone, { key: `recap-line:${line.key}`, onTap: open, onInspect: open });
  }
  // Over the line's own target, so a press on a boost card reads that card and not the line's.
  boosts.forEach(({ instanceId, rect }, i) => {
    const zone = scene.add
      .zone(rect.x, rect.y, rect.width, rect.height)
      .setOrigin(0, 0)
      .setInteractive({ useHandCursor: true });
    const read = (): void => {
      scene.scene.launch(SCENES.inspect, { instanceId });
    };
    bindHoldTarget(scene, zone, { key: `recap-line:${line.key}:boost:${i}`, onTap: read, onInspect: read });
  });
  return { height, boosts };
}
