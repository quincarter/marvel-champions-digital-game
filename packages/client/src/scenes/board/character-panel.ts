/**
 * Character panels: the villain, a minion, your identity, an ally — every card
 * on the table that carries stats.
 *
 * `drawCharacter` picks between the two shapes a panel takes: the wide panel,
 * with the card in a column and the numbers beside it, and the card-shaped
 * panel, where the scan *is* the panel and the live numbers ride on top.
 */

import { ownArt } from "./card-lift.js";
import { drawHealthBar } from "./loose/health-bar.js";
import { drawCardMarks } from "./loose/marks.js";
import { flashStruck, shakeStruck } from "./loose/struck-card.js";
import { planAttachmentChips, type ChipInput } from "../../view/attachment-chip-plan.js";
import { t } from "../../i18n/translate.js";
import {
  EXHAUSTED_CHIP_HEIGHT,
  TAG_ROW,
  TUCKED_STRIP_HEIGHT,
  columnRowsMode,
  keptOptionalRows,
  largestFit,
  tagRowsHeight,
} from "../../view/column-budget.js";
import { cardRectInRow } from "../../view/card-hover.js";
import { footStripLayout, FOOT_STRIP_HEIGHT } from "../../view/foot-strip-layout.js";
import { consequentialMarks, retaliateBadge } from "../../view/combat-badges.js";
import { activeKeywordTag, inactiveKeywordNote, stripKeepsStats, tagCapacity } from "../../view/keyword-tags.js";
import { countTween, ownTween } from "../../ui/bound-tween.js";
import type Phaser from "phaser";
import type { InstanceId, PlayerId } from "@mc/engine";
import { drawArt, type ArtFit } from "../../art/card-art.js";
import { drawnSoFar, plateSince, tagCard, tagGlow, tagPictureOver, tagStamp, tagDark } from "./loose/card-parts.js";
import { drawTilePlate } from "./loose/tiles/tile-parts.js";
import type { ArtSource } from "../../art/art-source.js";
import {
  CHIP_THUMB_HEIGHTS,
  badgeObstacles,
  cardThumbLayout,
  chipThumbSize,
  pictureHidesWords,
  turnedRect,
  type ThumbLayout,
} from "../../view/attachment-thumbs.js";
import {
  accent,
  font,
  ink,
  signal,
  status as statusTokens,
  statusInk,
  statusTrim,
  surface,
  typeRole,
} from "../../tokens.js";
import { paintStatusBox } from "../../ui/status-paint.js";
import { textStyle } from "../../ui/theme.js";
import {
  McHpPlate,
  McStatBadge,
  fitText,
  fitTight,
  fitWrapped,
  label,
  paintPanel,
  type StatKey,
} from "../../ui/widgets.js";
import {
  attachmentChipDamage,
  attachmentChipDamageTag,
  attachmentChipText,
  counterNote,
  changedHandSizeText,
  handSizeChipText,
  pipLabel,
  threatNote,
  tuckedLine,
  type CharacterPanel,
  type PipStatus,
  type StatTile,
} from "../../view/board-model.js";
import { platesFit, withoutGuard } from "../../view/foot-plates.js";
import { hpFromValue } from "../../view/hp-motion.js";
import {
  CARD_ASPECT,
  PANEL_TEXT_INSETS,
  PANEL_TEXT_MIN_WIDTH,
  cardStatColumn,
  panelShape,
  statBlockLayout,
  type PanelShape,
  type Rect,
  type StatBlock,
  panelHasBadges,
} from "../../view/layout.js";
import { lerp } from "../../view/motion-math.js";
import { abilityLineWithLimit } from "../../view/ability-limit-note.js";
import { gameDeps } from "../../content/game-deps.js";
import type { BoardDrawContext } from "./context.js";
import { footPlates } from "./loose/foot-plates.js";
import type { DefeatFlashState, ExhaustMotionState, StatusClearFlashState, StatusStampState } from "./motion.js";
import { printedObstacles } from "../../view/printed-stats.js";
import { drawPrintedStats, printedStatsOn, statIconsHere } from "./printed-stats.js";
import { cardStrength, sharedEdge, tapAnswersFor } from "./selection.js";
import { drawTeamUpBlurb, drawTeamUpRing } from "./team-up-badge.js";
import { drawTuckedRow, openTuckedCards, type TuckedRowDrawn } from "./tucked-row.js";
import { statWords } from "../../view/stat-words.js";
import { TUCKED_HEADER_HEIGHT } from "../../view/tucked-row-layout.js";
import { panelRings, ringDiameterFor } from "../../view/team-up-layout.js";
import {
  CARD_TILE_INSET,
  fillCardFoot,
  fillCardShape,
  grown,
  paintCardPanel,
  paintLooseCard,
  strokeCardShape,
} from "../../ui/card-frame.js";

export interface DrawCharacterOptions {
  /**
   * Which shape the panel takes. `"auto"` (the default) reads the rect —
   * right for a slot from `cardRow`. The identity panel passes `"wide"`,
   * because it is the one panel whose attachments and rules text the player
   * has to be able to read whatever shape the window gives its slot
   * (`panelShape` in `view/layout.ts`).
   */
  readonly shape?: PanelShape | "auto";
  /** The seat this panel is the identity of: its Team-Up rings (`BoardDrawContext.teamUpRings`) sit in the free gap of its text column. */
  readonly playerId?: PlayerId;
  /**
   * Shows an exhausted card leaning and shaded instead of turned a quarter, where a turned card would be too small to
   * read (a short row of loose cards).
   */
  readonly exhaustTilt?: boolean;
  /** A line of words the caller lays over the card: its attached pictures leave it clear where they can. */
  readonly spare?: Rect;
  /**
   * Called with the keyword tag a card-shaped panel had no room to draw as a strip under its art (the stat badges come
   * first), so the caller can carry it somewhere else, as the minion row does on its chip above the tile.
   */
  readonly onTagDropped?: (tag: string) => void;
  /**
   * Word chips drawn first in a wide panel's text column ("ACTIVE", "ORDER 2", "VS SPIDER-MAN" on one of several
   * villains): a status is never color alone.
   */
  readonly leadChips?: readonly LeadChip[];
  /**
   * The attachments are drawn outside the panel (as card edges beside it, `attachment-edges.ts`), so the panel draws
   * none of them: no chips, pictures or strips.
   */
  readonly attachmentsElsewhere?: boolean;
  /**
   * Told where a card-shaped panel put its HP plate's top and what its stat badges cover (number, ribbon, chips), both
   * before any exhausted turn, so what lies over the card clears them.
   */
  readonly onStatBlock?: (hpTop: number | null, badges: readonly Rect[]) => void;
}

export interface LeadChip {
  readonly words: string;
  readonly fill: number;
  readonly color: number;
}

/** A row of small word chips, wrapping within `maxWidth`; returns the y under the last row. */
function drawLeadChips(
  scene: Phaser.Scene,
  chips: readonly LeadChip[],
  x: number,
  y: number,
  maxWidth: number,
  dim: number,
): number {
  let cursor = x;
  let row = y;
  for (const chip of chips) {
    const text = label(scene, 0, 0, chip.words, typeRole.label, chip.color, dim);
    text.setFontSize(10).setLetterSpacing(0.6);
    fitTight(text, maxWidth - 10, 10);
    const width = Math.min(maxWidth, Math.ceil(text.width) + 10);
    if (cursor > x && cursor + width > x + maxWidth) {
      cursor = x;
      row += 20;
    }
    const g = scene.add.graphics();
    g.fillStyle(chip.fill, dim).fillRect(cursor, row, width, 16);
    scene.children.bringToTop(text);
    text.setPosition(cursor + (width - text.width) / 2, row + (16 - text.height) / 2);
    cursor += width + 4;
  }
  return row + 20;
}

/** "1 time counter" / "2 time counters, 1 snoop counter" — every counter kind on the card itself, in one short line. */
function counterLine(counters: CharacterPanel["counters"]): string {
  return counterNote(counters) ?? "";
}

/** Which starburst each stat tile draws as. */
export const BADGE_STAT: Record<Exclude<StatTile["label"], "HP">, StatKey> = {
  THW: "thw",
  ATK: "atk",
  DEF: "def",
  SCH: "sch",
  REC: "rec",
};

/**
 * The design's entity card: an art band, then name + status, then a stat
 * triplet in 2px boxes (Components.dc.html, "Art band, then name + status,
 * then consequence, then a stat triplet"). A panel too short for a band
 * drops it rather than squeezing it — the compact variant in the same sheet.
 */
const WORDS_INSET = 48;

export function drawCharacter(
  ctx: BoardDrawContext,
  rect: Rect,
  source: CharacterPanel,
  options: DrawCharacterOptions = {},
): void {
  const from = ctx.scene.children?.list.length ?? 0;
  paintCharacter(ctx, rect, source, options);
  if (ctx.looseCards) ownArt(ctx.frame, ctx.scene, source.instanceId, from);
}

function paintCharacter(
  ctx: BoardDrawContext,
  rect: Rect,
  source: CharacterPanel,
  options: DrawCharacterOptions,
): void {
  const panel = options.attachmentsElsewhere ? { ...source, attachments: [] } : source;
  const { scene, controller } = ctx;
  ctx.frame.hitRects.set(panel.instanceId, rect);
  // A seat that is out of the game is greyed back, whatever the selection; its DEFEATED strip is drawn at full strength.
  const dim = cardStrength(ctx, panel.instanceId) * (panel.defeat ? 0.5 : 1);
  // Captured before the frame is painted, because on a card-shaped panel the
  // *frame* turns with the card — it is the card's border, not a box the card
  // sits in. See `turnSideways`.
  const firstDrawn = scene.children.list.length;
  const g = scene.add.graphics();
  const frameState = sharedEdge(ctx, panel.instanceId);
  // A card-shaped panel is the card, so its frame takes the card's corners; a wide panel stays a square box.
  if (panelShape(rect, options.shape) === "card")
    (ctx.looseCards ? paintLooseCard : paintCardPanel)(g, rect, frameState);
  else paintPanel(g, rect, "card", frameState);

  // A panel that is already roughly card-shaped *is* the card: the scan fills
  // it and the live numbers ride on top. A wider panel gives the card a
  // column down its left and the numbers the room beside it. Either way the
  // scan is never cropped — a card with its edges cut off reads as broken
  // rather than as art. The identity asks for the wide panel outright, since
  // a tall window can hand it a slot that *looks* card-shaped.
  if (panelShape(rect, options.shape) === "card") {
    drawCardShapedPanel(ctx, rect, panel, dim, firstDrawn, options);
    // A loose-cards table's marks on the card ("PROTECT", a countdown); nothing on any other table.
    if (ctx.tableMarks) drawCardMarks(ctx, rect, panel.instanceId);
    return;
  }

  // As tall as the panel allows, so the card is the thing you see — capped
  // only by leaving the numbers beside it a readable column. `PANEL_TEXT_INSETS`
  // is exactly the frame inset, gap and text inset spent below, so the column
  // that is left really is `PANEL_TEXT_MIN_WIDTH` wide, not 8px short of it.
  const artWidth = Math.max(
    0,
    Math.round(Math.min(rect.width - PANEL_TEXT_MIN_WIDTH - PANEL_TEXT_INSETS, (rect.height - 6) * CARD_ASPECT)),
  );
  ctx.frame.hoverSizeRects.set(panel.instanceId, cardRectInRow(rect, artWidth));
  const artColumn: Rect | null =
    artWidth > 0
      ? {
          x: rect.x + 3,
          y: rect.y + 3,
          width: artWidth,
          height: Math.min(rect.height - 6, Math.round(artWidth / CARD_ASPECT)),
        }
      : null;
  if (artColumn) {
    const column = artColumn;
    drawArtSlot(ctx, column, panel.art, dim);
    const rule = scene.add.graphics();
    rule.fillStyle(surface.ink.hex, dim).fillRect(column.x + column.width, column.y, 3, column.height);
  }

  const left = rect.x + 8 + (artWidth > 0 ? artWidth + 6 : 0);
  const textWidth = Math.max(40, rect.x + rect.width - 8 - left);
  // A short panel (a hero beside a busy villain at 560px) tightens its header gaps and keeps its status tags and the
  // exhausted tag on one small row, so the stat badges under them keep their height; a tall one gives each a full chip.
  const short = rect.height < COMPACT_PANEL_HEIGHT;
  const gap = short ? 2 : 4;
  let top = rect.y + (short ? 5 : 6);

  const rings = ctx.teamUpRings;
  const seatBadges = (options.playerId && rings?.byPlayer.get(options.playerId)) || [];

  const name = scene.add
    .text(left, top, panel.name, textStyle(typeRole.rowTitle, surface.ink.hex, dim))
    .setWordWrapWidth(textWidth)
    .setMaxLines(2);
  // Wrapped, not shrunk: "Alter-ego · Justice" losing "Justice" to an
  // ellipsis loses the aspect, which is a thing the player needs to know.
  const subtitle = label(
    scene,
    left,
    top + name.height + gap,
    panel.subtitle,
    typeRole.label,
    surface.ink.hex,
    ink.label * dim,
  )
    .setWordWrapWidth(textWidth)
    .setMaxLines(2);
  top = subtitle.y + subtitle.height + gap + 2;

  // The named tag is the design's default wherever there is room beside the
  // name; the corner pip is for the card-shaped panel that has none.
  if (panel.defeat) {
    // Words, in the hero-red strip, not a tint alone: nothing below this can act any more.
    drawFootStrip(
      scene,
      { x: left, y: top, width: textWidth, height: 22 },
      t(panel.defeat === "sittingOut" ? "board.seat.sittingOutPanel" : "board.seat.defeatedPanel"),
      "threat",
      1,
    );
    top += 26;
  }
  if (options.leadChips && options.leadChips.length > 0)
    top = drawLeadChips(scene, options.leadChips, left, top, textWidth, dim);

  // The seat's lasting effects and Gift count, the Gift count a card reads, and an ability the engine refused with the
  // part of its condition that failed (`view/ability-refusal.ts`): all notes in words.
  // A seat's hand size, in the wide panel (Iron Man's grows with his Tech upgrades; the engine's number): the stat it is
  // read against is the one the table is watching.
  // A short panel (a phone), or a full one that needs the room, leaves the hand size to the hand's own
  // "HAND n · SIZE n" header (`columnRowsMode`).
  const handNoteFor = (drawn: boolean): string[] => (panel.handSize && drawn ? [handSizeChipText(panel.handSize)] : []);
  const refusedLines = controller.refusedAbilityLines(panel.instanceId);
  const otherNotes = [...panel.effects, ...(panel.countNote ? [panel.countNote] : []), ...refusedLines];
  const noteHeight = (effect: string): number => Math.max(16, footStripLayout(effect, textWidth).height) + 3;
  const notesHeight = (notes: readonly string[]): number => notes.reduce((total, note) => total + noteHeight(note), 0);
  // What is drawn between the notes and the ability line whatever the column's shape: the keyword tags, boost,
  // counters, damage and threat notes and the Team-Up blurb (estimated, as they are laid out after this decision).
  const wrapped = (text: string): number =>
    Math.max(14, Math.min(2, Math.ceil((text.length * 6) / textWidth)) * 11 + 3);
  const keywordRows = [
    activeKeywordTag(panel.grantedKeywords, panel.inactiveKeywords, tagCapacity(textWidth)),
    inactiveKeywordNote(panel.inactiveKeywords),
  ].filter(Boolean).length;
  const steadyRowsHeight =
    keywordRows * (FOOT_STRIP_HEIGHT + 3) +
    (panel.boostCount > 0 ? 14 : 0) +
    (panel.counters.length > 0 ? wrapped(counterLine(panel.counters)) : 0) +
    (panel.damageNote ? wrapped(panel.damageNote) : 0) +
    (panel.threat > 0 ? noteHeight(threatNote(panel.threat)!) : 0) +
    (options.playerId && rings?.waiting.has(options.playerId) ? 34 : 0);
  const baseAbilityLine = controller.abilityLine(panel.instanceId);
  const abilityHeight = (line: string | null): number =>
    line ? measuredFootStripHeight(scene, line, textWidth) + 4 : 0;

  const statCount = panel.stats.filter((tile) => tile.label !== "HP").length;
  const columnBottom = rect.y + rect.height - 8;
  const blockAt = (from: number, reserved: number): StatBlock =>
    statBlockLayout(
      { x: left, y: from + reserved, width: textWidth, height: Math.max(0, columnBottom - from - reserved) },
      statCount,
      panel.hp !== null,
    );
  const badgeFloorAt = (from: number): number =>
    Math.min(STAT_BADGE_COMFORT * 0.8, blockAt(from, 0).badges[0]?.size ?? 0);
  /** The most height the rows between `from` and the stat block may take while the badges keep a readable size. */
  const roomFrom = (from: number): number => {
    const floor = badgeFloorAt(from);
    return largestFit(columnBottom - from, (room) => (blockAt(from, room).badges[0]?.size ?? floor) >= floor);
  };

  // A tall panel can still be a full one: a stunned Drax with Retaliate, exhausted, vengeance counters and four
  // upgrades filled the column with full-size rows and the stat badges and HP plate under them were squeezed past
  // readable, the plate running out of the panel (#1576). `columnRowsMode` folds the rows small, then drops the hand size
  // note, until the rows and the least the attachments take (their count row) sit above readable badges.
  const minChipRows = panel.handSize !== undefined && panel.attachments.length > 0 ? COUNT_ROW_HEIGHT : 0;
  const rowsMode = columnRowsMode(
    {
      fullTags: tagRowsHeight(statusTagCaptionWidths(ctx, panel, false), textWidth, false),
      compactTags: tagRowsHeight(statusTagCaptionWidths(ctx, panel, true), textWidth, true),
      handNote: notesHeight(handNoteFor(true)),
      exhausted: panel.exhausted,
      tucked: panel.tuckedCount > 0,
      rest: notesHeight(otherNotes) + steadyRowsHeight + abilityHeight(baseAbilityLine) + minChipRows,
    },
    roomFrom(top),
    short,
  );
  const compact = rowsMode.compact;

  top = drawStatusTags(ctx, left, top, textWidth, panel, dim, compact);
  const handNote = handNoteFor(rowsMode.handNote);
  const requiredNotes = [...handNote, ...otherNotes];

  // Attachment chips are measured first (a name that does not fit one row wraps and its chip grows, never
  // "STORM'S CRO…"), and each takes its place in the column only while the stat badges under it keep a readable
  // size: the badges are what the table is reading, so the chips that would squeeze them ride on the card column's
  // foot instead (below), where they cost no height.
  const specs = panel.attachments.slice(0, 4).map((attachment) => {
    const usable =
      controller.selection.kind === "idle" && (ctx.marks?.usableAbilities.has(attachment.instanceId) ?? false);
    return measureAttachmentChip(scene, attachment, usable, textWidth, dim, owedWords(ctx, attachment));
  });
  // The tucked row is laid out as `drawTuckedRow` does below: up to 70 px (and its gap) when the room left after the
  // notes and tags keeps the stat reserve, else the one-line strip.
  const tuckedRoom =
    rect.y +
    rect.height -
    8 -
    (top + notesHeight(requiredNotes) + keywordRows * (FOOT_STRIP_HEIGHT + 3)) -
    TUCKED_STAT_RESERVE;
  const tuckedHeight =
    panel.tuckedCount === 0
      ? 0
      : compact || tuckedRoom <= 0
        ? TUCKED_STRIP_HEIGHT
        : Math.max(TUCKED_STRIP_HEIGHT, Math.min(tuckedRoom, 70) + 4);
  const belowNotesHeight = steadyRowsHeight + tuckedHeight + (panel.exhausted && !compact ? EXHAUSTED_CHIP_HEIGHT : 0);

  // The trait note and the limit's period are the optional words: when the chips, the ability line and the stats
  // cannot all keep their room, they go (the limit suffix first, then the trait notes) before a chip is pushed onto
  // the card picture (#1135, `view/column-budget.ts`).
  const fullAbilityLine = readyAbilityLine(controller, panel.instanceId);
  const chipsNeeded = specs.reduce((total, spec) => total + spec.height + 3, 0);
  const traitNotes = panel.traitNotes ?? [];
  const keptOptional = keptOptionalRows(
    roomFrom(top),
    notesHeight(requiredNotes) + abilityHeight(baseAbilityLine) + chipsNeeded + belowNotesHeight,
    [
      ...traitNotes.map((note, index) => ({ key: `trait${index}`, height: noteHeight(note) })),
      {
        key: "limit",
        height: Math.max(0, abilityHeight(fullAbilityLine) - abilityHeight(baseAbilityLine)),
      },
    ],
  );
  const notes = [
    ...handNote,
    ...panel.effects,
    ...traitNotes.filter((_, index) => keptOptional.has(`trait${index}`)),
    ...(panel.countNote ? [panel.countNote] : []),
    ...refusedLines,
  ];
  for (const effect of notes) {
    // A counter or effect line that does not fit one row wraps and its strip grows ("2 POWER COUNT…" is never drawn).
    const height = Math.max(16, footStripLayout(effect, textWidth).height);
    drawFootStrip(scene, { x: left, y: top, width: textWidth, height }, effect, "note", dim);
    top += height + 3;
  }
  // A keyword the card does not print but has right now (Hurricane's "retaliate 1"): on the board, not only in Inspect.
  const keywordNote = activeKeywordTag(panel.grantedKeywords, panel.inactiveKeywords, tagCapacity(textWidth));
  const offNote = inactiveKeywordNote(panel.inactiveKeywords);
  for (const [text, dimmed] of [
    [keywordNote, false],
    [offNote, true],
  ] as const) {
    if (!text) continue;
    drawFootStrip(
      scene,
      { x: left, y: top, width: textWidth, height: FOOT_STRIP_HEIGHT },
      text,
      "note",
      dimmed ? dim * ink.meta : dim,
    );
    top += FOOT_STRIP_HEIGHT + 3;
  }

  // Cards tucked under this one (Silk's identity): small cards under an "UNDER n" strip, each opened by a tap; where the
  // column has no room for the row (a short panel) the strip alone says the count and a tap opens the first.
  const tuckTargets: {
    readonly rect: Rect;
    readonly ids: readonly InstanceId[];
    readonly title?: string | undefined;
  }[] = [];
  let tuckedRow: TuckedRowDrawn | null = null;
  if (panel.tuckedCount > 0) {
    const roomLeft = rect.y + rect.height - 8 - top - TUCKED_STAT_RESERVE;
    const drawn = compact
      ? null
      : drawTuckedRow(ctx, { x: left, y: top, width: textWidth, height: Math.min(roomLeft, 70) }, panel, dim);
    if (drawn && drawn.height > 0) {
      tuckedRow = drawn;
      top += drawn.height + 4;
    } else {
      const strip: Rect = { x: left, y: top, width: textWidth, height: 16 };
      drawFootStrip(scene, strip, tuckedLine(panel, false), "note", dim);
      tuckTargets.push({ rect: strip, ids: panel.tucked.map((card) => card.instanceId) });
      top += 19;
    }
  }

  if (panel.exhausted && !compact) {
    const badgeFirstDrawn = scene.children.list.length;
    top = drawExhaustedBadge(scene, left, top, textWidth, dim);
    // A fade-in right when it just landed. There's no matching fade-out for
    // the moment it clears — the badge simply isn't drawn once `panel.exhausted`
    // is false, and animating that would mean reserving its layout space for a
    // widget the fresh model no longer has one, which is a bigger change than
    // this pass calls for.
    const exhaustMotion = ctx.motion.exhaustMotion(panel.instanceId);
    if (exhaustMotion?.direction === "exhausting")
      animateAlphaFrom(scene, scene.children.list.slice(badgeFirstDrawn), exhaustMotion);
  }
  if (panel.boostCount > 0) {
    label(
      scene,
      left,
      top,
      t("board.note.boostHidden", { count: panel.boostCount }),
      typeRole.label,
      surface.ink.hex,
      ink.meta * dim,
    );
    top += 14;
  }
  if (panel.counters.length > 0) {
    // Wrapped, not cut ("2 CHARGE COUN" lost its end at the panel's edge).
    const counters = label(
      scene,
      left,
      top,
      counterLine(panel.counters),
      typeRole.label,
      surface.ink.hex,
      ink.meta * dim,
    );
    fitWrapped(counters, textWidth, 2, typeRole.label.size);
    top += Math.max(14, Math.ceil(counters.height) + 2);
  }
  if (panel.damageNote) {
    const note = label(scene, left, top, panel.damageNote, typeRole.label, accent.heroRed.hex, ink.body * dim);
    fitWrapped(note, textWidth, 2, typeRole.label.size);
    top += Math.max(14, Math.ceil(note.height) + 2);
  }
  if (panel.threat > 0) {
    const threatLine = threatNote(panel.threat)!;
    const height = Math.max(16, footStripLayout(threatLine, textWidth).height);
    drawFootStrip(scene, { x: left, y: top, width: textWidth, height }, threatLine, "threat", dim);
    top += height + 3;
  }
  const abilityLine = keptOptional.has("limit") ? fullAbilityLine : baseAbilityLine;
  if (abilityLine) {
    // An ability name that does not fit one row wraps to a second line and the strip grows (never "SKIN CONT…").
    const height = measuredFootStripHeight(scene, abilityLine, textWidth);
    drawFootStrip(scene, { x: left, y: top, width: textWidth, height }, abilityLine, "ability", dim);
    top += height + 4;
  }

  const waiting = options.playerId ? rings?.waiting.get(options.playerId) : undefined;
  if (waiting) {
    top += drawTeamUpBlurb(scene, left, top, textWidth, waiting, dim) + 4;
  }

  /**
   * Stats in a row beside the card, the HP plate under them, pinned to the foot
   * of the text column — never over the card on a wide panel. An identity's scan
   * is shown whole so its rules text can be read, and badges stacked over its
   * printed icons covered that text ("Spider-Sense — Interrupt…").
   *
   * Laid out here, against what's actually left below the header (`top`) rather
   * than the column's full height from `rect.y` — a villain's fixed, short
   * panel height gave a max-size two-stat badge row + HP plate no room to sit
   * under "Villain · Stage II" without also reaching up over it, and since this
   * used to be laid out (and drawn) before the header, the badges painted right
   * over that subtitle.
   */
  const blockFor = (reserved: number): StatBlock => blockAt(top, reserved);
  const baselineSize = blockFor(0).badges[0]?.size ?? 0;
  const badgeFloor = Math.min(STAT_BADGE_COMFORT * 0.8, baselineSize);
  const keepsBadges = (reserved: number): boolean =>
    columnBottom - top - reserved >= 0 && (blockFor(reserved).badges[0]?.size ?? badgeFloor) >= badgeFloor;
  // An identity's chips that do not all fit say how many are left in one count row, still in the column, rather than
  // laying their names over the foot of the card picture (#1135). `panel.handSize` is set on a seat's identity only
  // (`view/board-model.ts`), which is the panel kind this applies to.
  const planFor = (measured: readonly AttachmentChipSpec[], fits: (reserved: number) => boolean) =>
    planAttachmentChips({
      chips: measured.map((spec) => chipInput(ctx, spec)),
      unmeasured: panel.attachments.length - measured.length,
      unmeasuredUsable: panel.attachments
        .slice(measured.length)
        .some((a) => controller.selection.kind === "idle" && (ctx.marks?.usableAbilities.has(a.instanceId) ?? false)),
      unmeasuredOwed: panel.attachments.slice(measured.length).some((a) => ctx.marks?.owed?.has(a.instanceId) ?? false),
      identity: panel.handSize !== undefined,
      countHeight: COUNT_ROW_HEIGHT,
      fits,
    });
  let chipPlan = planFor(specs, keepsBadges);
  let chipSpecs: readonly AttachmentChipSpec[] = specs;
  // Each chip takes a small picture of its card (#1655) when that costs no chip its place and leaves the stat badges
  // comfortably readable; otherwise the chips stay words.
  const thumbFloor = Math.min(STAT_BADGE_COMFORT * 1.2, baselineSize);
  const roomyFits = (reserved: number): boolean =>
    keepsBadges(reserved) && (blockFor(reserved).badges[0]?.size ?? thumbFloor) >= thumbFloor;
  const allPictured = specs.every((spec) => hasPicture(ctx, spec.attachment));
  for (const thumbHeight of chipPlan.shown.length > 0 && allPictured ? CHIP_THUMB_HEIGHTS : []) {
    const thumb = chipThumbSize(textWidth, thumbHeight);
    if (!thumb) continue;
    const holdsWith = (plan: typeof chipPlan): boolean =>
      plan.shown.length === chipPlan.shown.length && plan.countRow === chipPlan.countRow;
    // A picture only makes a chip taller, so a size whose pictures alone do not fit needs no text built to rule it out.
    const least = specs.map((spec) => ({ ...spec, height: Math.max(spec.height, thumb.height + 4) }));
    if (!holdsWith(planFor(least, roomyFits))) continue;
    const pictured = specs.map((spec) =>
      measureAttachmentChip(
        scene,
        spec.attachment,
        spec.usable,
        textWidth,
        dim,
        owedWords(ctx, spec.attachment),
        thumb,
      ),
    );
    const plan = planFor(pictured, roomyFits);
    const holds = holdsWith(plan);
    for (const spec of holds ? chipSpecs : pictured) {
      spec.name.destroy();
      spec.icons?.destroy();
    }
    if (!holds) continue;
    chipPlan = plan;
    chipSpecs = pictured;
    break;
  }
  const shownSpecs = chipPlan.shown.map((index) => chipSpecs[index]!);
  const hiddenAttachments = panel.attachments.filter(
    (attachment) => !shownSpecs.some((spec) => spec.attachment === attachment),
  );
  const chipsFit = shownSpecs.length;
  const countRow = chipPlan.countRow;
  const chipsReserved =
    shownSpecs.reduce((total, spec) => total + spec.height + 3, 0) + (countRow ? COUNT_ROW_HEIGHT : 0);
  for (const spec of chipSpecs.filter((spec) => !shownSpecs.includes(spec))) {
    spec.name.destroy();
    spec.icons?.destroy();
  }
  const statBlock = blockFor(chipsReserved);
  /**
   * Attachments hanging off this card — an upgrade on your identity, a
   * condition on an ally, an attachment on an enemy.
   *
   * These used to be name-only labels, which was reported from play as "I
   * cannot see those cards and know when I can use those upgrades" —
   * Spider-Man's two Web-Shooters sat here as two identical words. A chip is
   * still the right shape (an upgrade lives *on* its host, and giving each
   * one a card-sized slot would push the host off the table), so the fix is
   * to make the chip do the two things the player wanted:
   *
   *  - **say when it can be used**, with the same green `▶` the board already
   *    uses for an ability you can trigger right now; and
   *  - **open the card**, because the only way to read an upgrade's wording
   *    was to already know where it was.
   *
   * It is a tap target like any other card, so it also answers a target
   * prompt or a payment tap — a Web-Shooter *is* a resource for a payment,
   * and before this there was no way to spend one from the table.
   *
   * Collected, not registered here: the panel's own tap target is added at
   * the end of this function, and a later interactive zone sits higher in the
   * display list — so a chip registered now would be swallowed by the panel
   * behind it. They go on *after* it.
   */
  const chipTargets: { readonly rect: Rect; readonly instanceId: InstanceId }[] = [];
  const chipTuckedRows: TuckedRowDrawn[] = [];
  const chipsDrawn = countRow ? panel.attachments.length : chipsFit;
  for (const spec of shownSpecs) {
    const { attachment, name, damage, icons, iconsOwnRow, height: chipHeight, usable, thumb } = spec;
    const textLeft = left + 3 + (thumb ? thumb.width + 4 : 0);
    name.setPosition(textLeft, top + 3);
    if (icons) {
      // Beside the words when they stayed on one line, else on the row under the wrapped name.
      if (iconsOwnRow) icons.setPosition(textLeft, top + 3 + Math.ceil(name.height) + 1);
      else icons.setPosition(textLeft + Math.ceil(name.width) + 4, top + 3 + (name.height - icons.height) / 2);
    }
    const chip: Rect = { x: left, y: top, width: textWidth, height: chipHeight };
    const cg = scene.add.graphics();
    cg.fillStyle(surface.parchment.hex, dim).fillRect(chip.x, chip.y, chip.width, chip.height);
    cg.lineStyle(
      2,
      usable ? signal.heal.hex : surface.ink.hex,
      dim * (attachment.exhausted || attachment.dormant ? ink.disabled : 1),
    ).strokeRect(chip.x, chip.y, chip.width, chip.height);
    if (thumb) drawAttachmentThumb(ctx, { x: left + 2, y: top + 2, ...thumb }, attachment, dim);
    // The chip's ground goes under its own text.
    scene.children.bringToTop(name);
    if (icons) scene.children.bringToTop(icons);
    // Damage on the attachment (Crossbones' Armor's "2/5 dmg") sits on a row of its own at the chip's right edge: the
    // name keeps the whole width, and the count the table is watching is never cut.
    if (damage) {
      const tagY = chip.y + chipHeight - DAMAGE_ROW - 1;
      const tag = label(scene, 0, tagY, damage, typeRole.label, accent.heroRed.hex, ink.body * dim);
      tag.setX(chip.x + chip.width - 3 - tag.width);
    }
    chipTargets.push({ rect: chip, instanceId: attachment.instanceId });
    if (attachment.tuckedCount > 0) {
      const roomTop = chip.y + chipHeight - (damage ? DAMAGE_ROW : 0) - CHIP_TUCKED_ROOM;
      chipTuckedRows.push(
        drawTuckedRow(
          ctx,
          { x: chip.x + 3, y: roomTop, width: chip.width - 6, height: CHIP_TUCKED_ROOM },
          attachment,
          dim,
        ),
      );
    }
    top += chipHeight + 3;
  }
  if (countRow) {
    const strip: Rect = { x: left, y: top, width: textWidth, height: COUNT_ROW_HEIGHT - 3 };
    drawFootStrip(
      scene,
      strip,
      attachedRowText(hiddenAttachments.length, chipsFit > 0, chipPlan.hiddenUsable, chipPlan.hiddenOwed),
      chipPlan.hiddenUsable || chipPlan.hiddenOwed ? "ability" : "note",
      dim,
    );
    // The first hidden card answers a tap only when it is alone; with several the tap opens the pile (or Inspect with
    // them as siblings during a prompt), never answering a payment or target with the first (#1135).
    if (!ctx.frame.hitRects.has(hiddenAttachments[0]!.instanceId))
      ctx.frame.hitRects.set(hiddenAttachments[0]!.instanceId, strip);
    tuckTargets.push({
      rect: strip,
      ids: hiddenAttachments.map((attachment) => attachment.instanceId),
      title: t("attached.pile"),
    });
    top += COUNT_ROW_HEIGHT;
  }

  // No room left in the text column (the villain's short panel on a phone): the attachments that did not fit ride
  // along the foot of the card column instead, as the card-shaped panel draws them. Dropping them hid Crossbones'
  // Armor, and its damage, from the table entirely. They are small pictures there (#1655) where the column holds them,
  // with a strip for any whose words a picture cannot carry.
  if (artColumn && artColumn.width >= 60) {
    const overflow = panel.attachments.slice(chipsDrawn);
    let pictured = watchedFirst(overflow.filter((attachment) => !needsWords(ctx, attachment)));
    // Each strip as tall as its wrapped name needs (the card column is narrow: "Adamantium Claws" takes two lines).
    const heightOf = (attachment: CharacterPanel["attachments"][number]): number =>
      Math.max(
        16,
        footStripLayout(chipText(ctx, attachment), artColumn.width, attachmentChipDamageTag(attachment) ? 50 : 0)
          .height,
      );
    // Two strips at most; past that, one strip and a count that opens the rest.
    const stripsOf = (list: CharacterPanel["attachments"]) => (list.length > 2 ? list.slice(0, 1) : list);
    let wordedAll = urgentFirst(
      ctx,
      overflow.filter((attachment) => !pictured.includes(attachment)),
    );
    let worded = stripsOf(wordedAll);
    const countHeight = (): number => (wordedAll.length > worded.length ? 16 : 0);
    const columnBottomY = artColumn.y + artColumn.height;
    const thumbs = cardThumbLayout({
      face: artColumn,
      top: artColumn.y + artColumn.height * 0.3,
      bottom: columnBottomY - worded.reduce((total, attachment) => total + heightOf(attachment), countHeight()) - 3,
      obstacles: [],
      // The column is theirs alone here, so they take more of it than on a card with stats to clear.
      share: 0.45,
      count: pictured.length,
    });
    if (!thumbs) {
      pictured = [];
      wordedAll = urgentFirst(ctx, overflow);
      worded = stripsOf(wordedAll);
    }
    let stripBottom = columnBottomY;
    const uncounted = wordedAll.slice(worded.length);
    if (uncounted.length > 0) {
      const strip: Rect = { x: artColumn.x, y: stripBottom - 16, width: artColumn.width, height: 16 };
      stripBottom = strip.y;
      const usable = uncounted.some((attachment) => isUsable(ctx, attachment));
      const owed = uncounted.some((attachment) => isOwed(ctx, attachment));
      const words = attachedRowText(uncounted.length, true, usable, owed);
      drawFootStrip(scene, strip, words, usable || owed ? "ability" : "note", dim);
      if (!ctx.frame.hitRects.has(uncounted[0]!.instanceId)) ctx.frame.hitRects.set(uncounted[0]!.instanceId, strip);
      tuckTargets.push({ rect: strip, ids: uncounted.map((a) => a.instanceId), title: t("attached.pile") });
    }
    for (const attachment of [...worded].reverse()) {
      const height = heightOf(attachment);
      const strip: Rect = { x: artColumn.x, y: stripBottom - height, width: artColumn.width, height };
      stripBottom = strip.y;
      drawFootStrip(scene, strip, chipText(ctx, attachment), "note", dim, attachmentChipDamageTag(attachment));
      chipTargets.push({ rect: strip, instanceId: attachment.instanceId });
    }
    thumbs?.thumbs.forEach((thumbRect, index) => {
      const attachment = pictured[index]!;
      drawAttachmentThumb(ctx, thumbRect, attachment, dim, true);
      chipTargets.push({ rect: thumbRect, instanceId: attachment.instanceId });
    });
    if (thumbs?.more) {
      const hidden = pictured.slice(thumbs.thumbs.length);
      drawMoreBox(scene, thumbs.more, hidden.length, dim);
      if (!ctx.frame.hitRects.has(hidden[0]!.instanceId)) ctx.frame.hitRects.set(hidden[0]!.instanceId, thumbs.more);
      tuckTargets.push({ rect: thumbs.more, ids: hidden.map((a) => a.instanceId), title: t("attached.pile") });
    }
  }

  // A row too short for readable badges says its numbers in words at the right, never a squeezed dot. The inset keeps
  // clear of the first player token, which sits at a short row's right end.
  if (panelHasBadges(rect.height)) {
    drawStatBlock(ctx, statBlock, panel, dim);
  } else {
    const words = statWords(panel);
    if (words !== "")
      label(
        scene,
        rect.x + rect.width - WORDS_INSET,
        rect.y + rect.height / 2,
        words,
        typeRole.label,
        surface.ink.hex,
        ink.body * dim,
      ).setOrigin(1, 0.5);
  }

  // The whole panel nudges on damage and flashes on defeat, the same as a
  // card-shaped panel (`drawCardShapedPanel`) — wrapped from `firstDrawn`, so
  // it also catches the art column, header and attachment chips above.
  hitShake(ctx, panel.instanceId, firstDrawn, rect);
  drawStatusClearFlash(scene, rect, ctx.motion.statusClearFlash(panel.instanceId));
  drawDefeatFlash(scene, rect, ctx.motion.defeatFlash(panel.instanceId));

  ctx.makeTapTarget(rect, panel.instanceId, () => controller.onCharacterTap(panel.instanceId));
  // Rings after the panel's tap target, so a click on one opens the Team-Up panel rather than the character.
  if (rings && seatBadges.length > 0) {
    const free: Rect = { x: left, y: top, width: textWidth, height: statBlock.top - 4 - top };
    const slots = panelRings(
      free,
      artColumn,
      seatBadges.map((badge) => `${badge.key}@${panel.instanceId}`),
      ringDiameterFor(rings.smallScreen),
    );
    for (const slot of slots) {
      const badge = seatBadges.find((candidate) => slot.key === `${candidate.key}@${panel.instanceId}`);
      if (badge) drawTeamUpRing(scene, slot, badge, rings);
    }
  }
  // After the panel, so an attachment chip wins the pointer over the host it
  // is drawn on top of.
  for (const target of chipTargets) {
    // Mouseover opens the card hover popover on the attachment (the card hover rule), where the printed ability states
    // the removal cost in words beside the chip's icons. A card already placed on the table keeps its own rect.
    if (!ctx.frame.hitRects.has(target.instanceId)) ctx.frame.hitRects.set(target.instanceId, target.rect);
    // A tap shows the card; its sheet offers any ability it has, so nothing is used by a stray tap.
    makeAttachedTap(ctx, target.rect, target.instanceId, panel.instanceId, () =>
      controller.onCharacterTap(target.instanceId),
    );
  }
  for (const target of tuckTargets) openTucked(ctx, target.rect, target.ids, panel.instanceId, target.title);
  tuckedRow?.addTapTargets();
  for (const row of chipTuckedRows) row.addTapTargets();
}

/**
 * A tap target over a tucked-cards strip. With several cards under the host it runs `openTuckedCards` (the pile
 * chooser at rest, Inspect with the cards as siblings during a payment or target prompt, #1135), so the player picks
 * which one (Inspect offers a tucked card's spend, #927) instead of the tap answering with the first (#943). A lone
 * card still answers, for its host where only the host can.
 */
export function openTucked(
  ctx: BoardDrawContext,
  rect: Rect,
  ids: readonly InstanceId[],
  host: InstanceId,
  title?: string,
): void {
  const first = ids[0];
  if (!first) return;
  const open = (): void => {
    // A target or a payment only the host can answer is its own, as it is for each picture beside the box.
    const { controller } = ctx;
    const forHost =
      controller.selection.kind === "choosingController"
        ? controller.offeredSeatAt(host) !== null
        : ids.every((id) => tapAnswersFor(controller.selection, id, host) === host);
    if (!forHost || !controller.tapInMode(host)) openTuckedCards(ctx, ids, title);
  };
  if (ids.length > 1) ctx.makeTapTarget(rect, first, open, undefined, undefined, undefined, "own", host);
  else makeAttachedTap(ctx, rect, first, host, open);
}

/** The tap target of a card drawn over its `host` (`BoardDrawContext.makeTapTarget`). */
export function makeAttachedTap(
  ctx: BoardDrawContext,
  rect: Rect,
  id: InstanceId,
  host: InstanceId,
  onTap: () => void,
): void {
  ctx.makeTapTarget(rect, id, onTap, undefined, undefined, undefined, "answer", host);
}

/** The height a wide panel keeps for its stat badges and HP plate before the tucked-cards row may take any. */
const TUCKED_STAT_RESERVE = 90;

/** A wide panel shorter than this draws its status tags small and on one row (`drawStatusTags`). */
const COMPACT_PANEL_HEIGHT = 150;

/** The stat badges on a wide panel stay at least this big (when the panel can hold them at all): a name chip never squeezes them smaller. */
const STAT_BADGE_COMFORT = 30;

/** " · must use" on a chip whose Forced Action is owed (words, never the ▶ and its green alone). */
function owedWords(ctx: BoardDrawContext, attachment: CharacterPanel["attachments"][number]): string {
  return ctx.marks?.owed?.has(attachment.instanceId) ? ` · ${t("attached.owed")}` : "";
}

/** The chip's text with its owed words, for the strips that draw a chip without measuring it. */
export function chipText(ctx: BoardDrawContext, attachment: CharacterPanel["attachments"][number]): string {
  return attachmentChipText(attachment, owedWords(ctx, attachment));
}

/**
 * The count row's words: "N attached" / "+N attached", with the ability tone's cue when it hides a usable or owed chip
 * ("must use · N attached").
 */
function attachedRowText(count: number, someShown: boolean, usable: boolean, owed: boolean): string {
  const words = t(someShown ? "attached.more" : "attached.count", { count });
  // "must use" leads: the row is narrow, and a clipped row must lose the count's noun before it loses the owed words.
  return `${usable ? "▶ " : ""}${owed ? `${t("attached.owed")} · ` : ""}${words}`;
}

/** What the chip plan needs to know about a measured chip. */
function chipInput(ctx: BoardDrawContext, spec: AttachmentChipSpec): ChipInput {
  return {
    height: spec.height + 3,
    usable: spec.usable,
    owed: ctx.marks?.owed?.has(spec.attachment.instanceId) ?? false,
    numbered: spec.damage !== null || spec.icons !== null,
  };
}

/** The "N attached" row that stands for the chips a short column has no room for, gap included. */
const COUNT_ROW_HEIGHT = 20;

/** The row under a chip's name that carries the count of damage on the attachment. */
const DAMAGE_ROW = 14;
/** The row under a wrapped chip name that carries the removal cost's icons. */
const ICON_ROW = 17;
/** The icons draw larger than the 9 px label beside them: a glyph at label size is a smudge. */
const ICON_SIZE = 14;
/** A header strip, a gap and a row of small cards: what a chip with cards tucked under it grows by. */
const CHIP_TUCKED_ROOM = TUCKED_HEADER_HEIGHT + 3 + 36;

interface AttachmentChipSpec {
  readonly attachment: CharacterPanel["attachments"][number];
  readonly usable: boolean;
  /** The chip's name, already fitted (stepped down, then wrapped onto up to three lines) and not yet placed. */
  readonly name: Phaser.GameObjects.Text;
  readonly damage: string | null;
  /** The removal cost's icons ("ppg") in the icon font, drawn after the words; null when it has none or the words say it. */
  readonly icons: Phaser.GameObjects.Text | null;
  /** The icons ride on a row of their own under the name (the name wrapped, or no room beside it). */
  readonly iconsOwnRow: boolean;
  /** One row, or as tall as the wrapped name needs. */
  readonly height: number;
  /** The small picture of the card at the chip's left, or null for a chip of words alone. */
  readonly thumb: { readonly width: number; readonly height: number } | null;
}

/**
 * One attachment chip's text, fitted before the chip is placed so the column can reserve the height a wrapped name
 * needs (and the row under it for a count of damage).
 */
function measureAttachmentChip(
  scene: Phaser.Scene,
  attachment: CharacterPanel["attachments"][number],
  usable: boolean,
  chipWidth: number,
  dim: number,
  owed = "",
  thumb: AttachmentChipSpec["thumb"] = null,
): AttachmentChipSpec {
  const damage = attachmentChipDamageTag(attachment);
  const iconCost = attachment.removalCost?.icons ?? null;
  const text = attachmentChipText(attachment, owed, iconCost !== null);
  const shown = usable ? `▶ ${text}` : text;
  // The icons are their own text object (a Phaser Text holds one font), drawn after the words at the label's size.
  const icons = iconCost
    ? label(
        scene,
        0,
        0,
        iconCost,
        { ...typeRole.label, family: font.icons, weight: 400, uppercase: false, size: ICON_SIZE },
        surface.ink.hex,
        ink.label * dim,
      )
    : null;
  const iconRoom = icons ? Math.ceil(icons.width) + 4 : 0;
  // The damage count rides on its own row under the name ("0/3 dmg"), so a name keeps the whole width and wraps on
  // words, never mid-word around the count.
  const nameWidth = chipWidth - 6 - (thumb ? thumb.width + 4 : 0);
  const name = label(
    scene,
    0,
    0,
    shown,
    typeRole.label,
    usable ? signal.heal.hex : surface.ink.hex,
    (attachment.dormant ? ink.secondary : usable ? ink.body : ink.label) * dim,
  );
  fitText(name, nameWidth - iconRoom, typeRole.label.size);
  let height = 16;
  let iconsOwnRow = false;
  if (name.text !== shown) {
    name.setText(shown);
    fitWrapped(name, nameWidth, 3, typeRole.label.size);
    height = Math.max(16, Math.ceil(name.height) + 6);
    // A wrapped name leaves no known gap at its last line, so the icons take a row under it.
    if (icons) {
      iconsOwnRow = true;
      height += ICON_ROW;
    }
  }
  if (damage) height += DAMAGE_ROW;
  // The picture runs down the chip's left side; cards tucked under it keep their own row below.
  if (thumb) height = Math.max(height, thumb.height + 4 + (damage && attachment.tuckedCount > 0 ? DAMAGE_ROW : 0));
  // Cards tucked under the attachment (Ionic Physiology's events) ride in a row of their own under its name.
  if (attachment.tuckedCount > 0) height += CHIP_TUCKED_ROOM;
  return { attachment, usable, name, damage, icons, iconsOwnRow, height, thumb };
}

/** A card-shaped panel has its strips of words on it, the one that says it can be used among them, from this height. */
export const STRIPS_FROM = 40;
/** A card-shaped panel has its stats and health on it only above this height. */
export const STATS_ABOVE = 60;
/** A card-shaped panel lower than this shows nothing of what is attached to it. */
export const ATTACHMENTS_FROM = 80;

/**
 * A card-shaped panel — a minion in a row, an ally in the play area.
 *
 * The scan fills it, because the slot and the scan are the same shape and the
 * card already prints its own name and printed stats. Only what the *game*
 * knows goes on top: the statuses, and a strip carrying the numbers that
 * change (current HP, modified ATK) which the printed card cannot show.
 */
function drawCardShapedPanel(
  ctx: BoardDrawContext,
  rect: Rect,
  panel: CharacterPanel,
  dim: number,
  firstDrawn: number,
  options: DrawCharacterOptions,
): void {
  const { onTagDropped, onStatBlock, exhaustTilt: tilt = false } = options;
  const { scene, controller } = ctx;
  // `firstDrawn` is the caller's index, taken *before* the panel frame, so an
  // exhausted card turns frame and all. The tap target is added after the
  // rotation and stays square to the slot — see `turnSideways`.
  const inner: Rect = { x: rect.x + 3, y: rect.y + 3, width: rect.width - 6, height: rect.height - 6 };
  const key = ctx.art.request(scene, panel.art);
  const scan = drawArt(scene, key, inner, { fit: "cover", alpha: dim });
  const paper = scan ? null : scene.add.graphics();
  const layPaper = (g: Phaser.GameObjects.Graphics, at: Rect): void =>
    void g.fillStyle(surface.parchment.hex, dim).fillRect(at.x, at.y, at.width, at.height);
  if (ctx.looseCards) {
    const edge = sharedEdge(ctx, panel.instanceId);
    const under = (g: Phaser.GameObjects.Graphics, at: Rect): void => {
      paintLooseCard(g, grown(at, CARD_TILE_INSET), edge);
      if (paper) layPaper(g, at);
    };
    tagCard(scan, inner, under, scene.children.list[firstDrawn]!, ...(paper ? [paper] : []));
  }
  if (paper) {
    layPaper(paper, inner);
    scene.add
      .text(inner.x + inner.width / 2, inner.y + 14, panel.name, textStyle(typeRole.rowTitle, surface.ink.hex, dim))
      .setOrigin(0.5, 0)
      .setWordWrapWidth(inner.width - 8)
      .setMaxLines(2);
  }

  const marksBottom = drawStatusPips(ctx, rect, panel, dim);

  /**
   * Strips along the foot: whose card this is when another player lent it
   * ("play under any player's control"), and what tapping it does.
   *
   * The ability line used to be bare green label text laid over the top of the
   * scan, where it fought the card's own name and cost for the same pixels and
   * lost ("▶ EXHAUST, REMOVE 1 SNOOP…" over Surveillance Team's title). A solid
   * ink strip is readable over any art, and the foot of a printed card is its
   * set line and copyright — the one band a player never reads. The stat column
   * lifts to clear them rather than share that space.
   */
  const ready = readyAbilityLine(controller, panel.instanceId, false);
  // Small in front of a stack, where its words would cover the card its player asked for: a gold edge says it, as on a tile.
  const wordless = ctx.stackFront === "card" && rect.height < ATTACHMENTS_FROM;
  const abilityLine = rect.height >= STRIPS_FROM && !wordless ? ready : null;
  type Strip = {
    readonly text: string;
    readonly tone: FootTone;
    readonly tag?: string | null;
    readonly instanceId?: InstanceId;
    /** Taller than the usual strip: a wrapped ability name. */
    readonly height?: number;
    /** Never wrapped: the strip stays one row high (the keyword tag, `keyword-tags.ts`). */
    readonly oneRow?: boolean;
    /** A strip about cards tucked here: a tap opens the first in Inspect and steps through these. */
    readonly inspectIds?: readonly InstanceId[];
    /** The pile's title when the strip stands for attachments, and the card a desktop hover over it reads. */
    readonly inspectTitle?: string;
    readonly hoverId?: InstanceId;
    /** A conditional constant that is off now (Ronin with an ally in play): drawn dimmed. */
    readonly dormant?: boolean;
  };
  // The attachments are pictures (#1655) where the card has room, else strips like the others; those whose words a
  // picture cannot carry (`needsWords`) always keep their strip.
  const planStrips = (listed: CharacterPanel["attachments"]) => {
    const strips: Strip[] = [];
    let droppedTag: string | null = null;
    if (panel.ownerName && rect.height >= STRIPS_FROM)
      strips.push({ text: t("board.note.from", { name: panel.ownerName }), tone: "note" });
    // A Labor card: an encounter card a player owns, so the table says whose deck it came from.
    if (panel.ownedBy && rect.height >= STRIPS_FROM) strips.push({ text: panel.ownedBy, tone: "note" });
    if (panel.countNote && rect.height >= STRIPS_FROM) strips.push({ text: panel.countNote, tone: "note" });
    // A card-shaped identity has little room: its hand size shows only when it is not the printed one.
    const handSize = changedHandSizeText(panel.handSize);
    if (handSize && rect.height >= 80) strips.push({ text: handSize, tone: "note" });
    if (rect.height >= STRIPS_FROM && !wordless) {
      for (const line of controller.refusedAbilityLines(panel.instanceId)) strips.push({ text: line, tone: "note" });
    }
    // What is tucked under this card (a minion with Energy Shield under it, an ally): the count, and a tap opens them.
    if (panel.tuckedCount > 0 && rect.height >= STRIPS_FROM) {
      strips.push({
        text: tuckedLine(panel, false),
        tone: "note",
        inspectIds: panel.tucked.map((card) => card.instanceId),
      });
    }
    // The keyword tag comes after the attachments (below), where it can be left off when the strips would squeeze the
    // stat badges. A keyword that is off (a held minion's Guard) is not a strip: the tile's chip says so
    // (`drawEngagedChip`).
    // Counters the card itself holds — Quinjet's time counters (`03019`), the
    // reason it has a support-shaped slot in the play area at all: "put an
    // Avenger ally into play with cost <= the number of time counters on
    // Quinjet" reads as broken when nothing on the table ever says how many
    // there are (PLAN.md Phase 7, "the board has to show counters on a support").
    if (panel.counters.length > 0 && rect.height >= STRIPS_FROM)
      strips.push({ text: counterLine(panel.counters), tone: "note" });
    // Damage on a card with no hit points (Ice Wall, Magnetic Bubble): "3/8 damage" against the point it breaks at.
    if (panel.damageNote && rect.height >= STRIPS_FROM) strips.push({ text: panel.damageNote, tone: "damage" });
    // Threat on a card that is not a scheme (Curtain Call on Peter Parker, Hinder on Paparazzi): the meter's own red.
    if (panel.threat > 0 && rect.height >= STRIPS_FROM)
      strips.push({ text: threatNote(panel.threat)!, tone: "threat" });
    // Attachments: the wide panel lists them as chips, and a card-shaped one (the villain in a narrow slot) used to
    // draw none at all, so Crossbones' Armor was invisible there with its damage. One strip each, damage at the
    // right edge where clipping never reaches it, and a tap opens the attachment like a chip does.
    const stripHeight = Math.min(20, Math.max(14, Math.round(inner.height * 0.1)));
    // The ability strip is pushed last and always drawn, so its room is held back before the optional strips ask.
    const abilityReserve = abilityLine ? Math.max(stripHeight, footStripLayout(abilityLine, inner.width).height) : 0;
    if (rect.height >= ATTACHMENTS_FROM && listed.length > 0) {
      // Each attachment takes a strip only while the stat badges keep a readable size (Fixer with three Tech
      // attachments would otherwise be all strips); the rest are counted on one row, and Inspect lists every one.
      const statCount = panel.stats.filter((tile) => tile.label !== "HP").length;
      // The chips the player must act on (usable, owed) or whose number is watched (damage, a removal cost) are placed
      // before the plain ones, so it is a plain chip that collapses into the count row (#1135).
      const ordered = urgentFirst(ctx, listed);
      const shownIds = new Set<InstanceId>();
      for (const attachment of ordered.slice(0, 2)) {
        const reservedSoFar =
          abilityReserve + strips.reduce((total, strip) => total + Math.max(stripHeight, strip.height ?? 0), 0);
        if (!stripKeepsStats(inner.height, inner.width, reservedSoFar, stripHeight, statCount, panel.hp !== null))
          break;
        strips.push({
          text: chipText(ctx, attachment),
          tone: "note",
          tag: attachmentChipDamageTag(attachment),
          instanceId: attachment.instanceId,
          ...(attachment.dormant ? { dormant: true } : {}),
        });
        shownIds.add(attachment.instanceId);
      }
      const hidden = listed.filter((attachment) => !shownIds.has(attachment.instanceId));
      if (hidden.length > 0) {
        const hiddenUsable = hidden.some((attachment) => isUsable(ctx, attachment));
        const hiddenOwed = hidden.some((attachment) => isOwed(ctx, attachment));
        strips.push({
          text: attachedRowText(hidden.length, shownIds.size > 0, hiddenUsable, hiddenOwed),
          tone: hiddenUsable || hiddenOwed ? "ability" : "note",
          // Several hidden cards open the pile (or Inspect with them as siblings during a prompt), never answering a
          // payment or target with the first.
          inspectIds: hidden.map((attachment) => attachment.instanceId),
          inspectTitle: t("attached.pile"),
          hoverId: hidden[0]!.instanceId,
        });
      }
    }
    // The active keyword tag is the least of the strips: it takes its row only while the stat badges keep a readable
    // size.
    const keywordNote =
      rect.height >= STRIPS_FROM
        ? activeKeywordTag(
            // Guard has its own plate at the foot of a loose card with health.
            ctx.looseCards && platesFit(panel, rect) ? withoutGuard(panel.grantedKeywords) : panel.grantedKeywords,
            panel.inactiveKeywords,
            tagCapacity(inner.width),
          )
        : null;
    if (keywordNote) {
      const reservedSoFar =
        abilityReserve + strips.reduce((total, strip) => total + Math.max(stripHeight, strip.height ?? 0), 0);
      const statCount = panel.stats.filter((tile) => tile.label !== "HP").length;
      if (stripKeepsStats(inner.height, inner.width, reservedSoFar, FOOT_STRIP_HEIGHT, statCount, panel.hp !== null))
        strips.push({ text: keywordNote, tone: "note", height: FOOT_STRIP_HEIGHT, oneRow: true });
      else droppedTag = keywordNote;
    }
    // A bonus the card gets from a trait it has (Captain Marvel's Aerial): a one-row strip while the stats keep their
    // size.
    if (rect.height >= 80) {
      for (const note of panel.traitNotes ?? []) {
        const reservedSoFar =
          abilityReserve + strips.reduce((total, strip) => total + Math.max(stripHeight, strip.height ?? 0), 0);
        const statCount = panel.stats.filter((tile) => tile.label !== "HP").length;
        if (!stripKeepsStats(inner.height, inner.width, reservedSoFar, FOOT_STRIP_HEIGHT, statCount, panel.hp !== null))
          break;
        strips.push({ text: note, tone: "note", height: FOOT_STRIP_HEIGHT, oneRow: true });
      }
    }
    if (abilityLine) strips.push({ text: abilityLine, tone: "ability" });
    // A name that does not fit one row wraps and its strip grows (never "ADAMANTIU…" for Adamantium Claws), the damage
    // tag at the right keeping its own room first.
    const sized = strips.map((strip) => ({
      ...strip,
      height: Math.max(
        stripHeight,
        strip.height ?? 0,
        strip.oneRow
          ? FOOT_STRIP_HEIGHT
          : footStripLayout(strip.text, inner.width, strip.tag ? strip.tag.length * 7 + 8 : 0).height,
      ),
    }));
    const reserved = sized.reduce((total, strip) => total + strip.height, 0);
    return { strips: sized, reserved, droppedTag };
  };

  const statCount = panel.stats.filter((tile) => tile.label !== "HP").length;
  const hasStats = panel.stats.length > 0 && rect.height > STATS_ABOVE;
  // Live stats over the printed icons, where the eye already looks for them on this card (issue #935).
  const columnFor = (reserved: number): StatBlock =>
    cardStatColumn(
      { ...inner, height: inner.height - reserved },
      statCount,
      panel.hp !== null,
      scan
        ? {
            labels: panel.stats.filter((tile) => tile.label !== "HP").map((tile) => tile.label),
            card: scannedCard(scan),
            face: inner,
          }
        : undefined,
    );
  // On the loose tables a card that prints its stats keeps them, with only a changed number drawn into its burst (#659).
  const printedFor = (reserved: number, foot: number | undefined) =>
    scan && hasStats
      ? printedStatsOn(ctx, scan, scannedCard(scan), panel, {
          // The status marks lie to the right of the printed column, never over it.
          top: inner.y,
          bottom: foot ?? inner.y + inner.height - reserved,
        })
      : null;
  const pictured =
    rect.height >= ATTACHMENTS_FROM
      ? watchedFirst(panel.attachments.filter((attachment) => !needsWords(ctx, attachment)))
      : [];
  let plan = planStrips(panel.attachments.filter((attachment) => !pictured.includes(attachment)));
  let thumbs: ThumbLayout | null = null;
  if (pictured.length > 0) {
    const column = hasStats ? columnFor(plan.reserved) : null;
    const printed = printedFor(plan.reserved, column?.hp?.y);
    const obstacles = printed
      ? printedObstacles(printed, panel)
      : badgeObstacles(column?.badges ?? [], badgeFacesOf(panel));
    const foot = column?.hp?.y ?? inner.y + inner.height - plan.reserved;
    thumbs = cardThumbLayout({
      face: inner,
      // Under the status marks, and under the card's printed name.
      top: Math.max(marksBottom + 3, inner.y + inner.height * 0.14),
      bottom: (ctx.looseCards ? footPlates(ctx, panel, inner, foot, obstacles).top : foot) - 3,
      obstacles,
      count: pictured.length,
      ...(options.spare ? { spare: options.spare } : {}),
    });
    if (!thumbs) plan = planStrips(panel.attachments);
  }
  const { strips, reserved } = plan;
  if (plan.droppedTag !== null) onTagDropped?.(plan.droppedTag);

  // Hit points along the foot, the same widgets as the wide panel.
  if (hasStats) {
    const block = columnFor(reserved);
    const printed = printedFor(reserved, block.hp?.y);
    if (printed) drawPrintedStats(ctx, printed, panel, dim);
    drawStatBlock(ctx, printed ? { ...block, badges: [] } : block, panel, dim);
    const obstacles = printed ? printedObstacles(printed, panel) : badgeObstacles(block.badges, badgeFacesOf(panel));
    const plates = ctx.looseCards && block.hp ? footPlates(ctx, panel, inner, block.hp.y, obstacles) : null;
    plates?.draw(dim);
    onStatBlock?.(plates?.top ?? block.hp?.y ?? null, obstacles);
  }
  const stripTargets: { readonly rect: Rect; readonly instanceId: InstanceId }[] = [];
  const tuckTargets: {
    readonly rect: Rect;
    readonly ids: readonly InstanceId[];
    readonly title?: string | undefined;
  }[] = [];
  // An exhausted card is turned below, strips and pictures with it: their hover and tap rects turn too.
  const placed = (at: Rect): Rect => (panel.exhausted && !tilt ? turnedRect(at, rect) : at);
  let stripY = inner.y + inner.height - reserved;
  strips.forEach((strip) => {
    const y = stripY;
    const stripRect = { x: inner.x, y, width: inner.width, height: strip.height };
    stripY += stripRect.height;
    drawFootStrip(
      scene,
      stripRect,
      strip.text,
      strip.tone,
      // An inactive card's strip reads at the secondary level (its own words say "inactive"): at the disabled level the
      // line was too pale to read (#1424).
      dim * (strip.dormant ? ink.secondary : 1),
      strip.tag ?? null,
    );
    if (strip.instanceId) stripTargets.push({ rect: placed(stripRect), instanceId: strip.instanceId });
    if (strip.hoverId && !ctx.frame.hitRects.has(strip.hoverId))
      ctx.frame.hitRects.set(strip.hoverId, placed(stripRect));
    if (strip.inspectIds)
      tuckTargets.push({ rect: placed(stripRect), ids: strip.inspectIds, title: strip.inspectTitle });
  });

  if (thumbs) {
    thumbs.thumbs.forEach((thumbRect, index) => {
      const attachment = pictured[index]!;
      drawAttachmentThumb(ctx, thumbRect, attachment, dim, true);
      stripTargets.push({ rect: placed(thumbRect), instanceId: attachment.instanceId });
    });
    if (thumbs.more) {
      const hidden = pictured.slice(thumbs.thumbs.length);
      drawMoreBox(scene, thumbs.more, hidden.length, dim);
      const at = placed(thumbs.more);
      if (!ctx.frame.hitRects.has(hidden[0]!.instanceId)) ctx.frame.hitRects.set(hidden[0]!.instanceId, at);
      tuckTargets.push({ rect: at, ids: hidden.map((a) => a.instanceId), title: t("attached.pile") });
    }
  }

  if (wordless && ready !== null && controller.selection.kind === "idle") {
    const edge = (g: Phaser.GameObjects.Graphics, face: Rect): void =>
      void strokeCardShape(g.lineStyle(2.5, signal.caution.hex, 1), face, 1);
    const over = scene.add.graphics();
    edge(over, inner);
    tagPictureOver(scene, firstDrawn, edge, over);
    // Not by its color alone: the sign its tile has too, over its health.
    const foot = rect.y + rect.height - (panel.hp === null ? 4 : 24);
    drawTilePlate(scene, { x: rect.x + rect.width - 21, y: foot - 15, width: 18, height: 15 }, "▶", "ability");
  }

  // A brief ±4px shake on damage, wrapping everything drawn so far — the
  // exhaust turn below re-parents this same span again if both land in the
  // same command, so a hit that also exhausts its target nudges, then turns,
  // as one container inside another.
  hitShake(ctx, panel.instanceId, firstDrawn, rect);

  // Before the turn, so a card that exhausts and loses a status in one command flashes over its turned footprint.
  drawStatusClearFlash(scene, rect, ctx.motion.statusClearFlash(panel.instanceId));

  // The card itself turns, the way it does on the table. No word needed.
  const exhaustMotion = ctx.motion.exhaustMotion(panel.instanceId);
  if (tilt && panel.exhausted) {
    const shade = scene.add.graphics().fillStyle(surface.ink.hex, TILT_SHADE);
    shade.fillRoundedRect(rect.x, rect.y, rect.width, rect.height, 8);
    tagDark(scene, firstDrawn, { alpha: TILT_SHADE, grow: 3, all: true }, shade);
  }
  if (panel.exhausted || exhaustMotion)
    turnSideways(scene, rect, scene.children.list.slice(firstDrawn), panel.exhausted, exhaustMotion, tilt);

  drawDefeatFlash(scene, rect, ctx.motion.defeatFlash(panel.instanceId));

  ctx.makeTapTarget(rect, panel.instanceId, () => controller.onCharacterTap(panel.instanceId));
  // After the panel, so an attachment's strip wins the pointer over its host, as a wide panel's chip does.
  for (const target of stripTargets) {
    // Mouseover opens the card hover popover on the attachment (the card hover rule), as on a wide panel's chip.
    if (!ctx.frame.hitRects.has(target.instanceId)) ctx.frame.hitRects.set(target.instanceId, target.rect);
    makeAttachedTap(ctx, target.rect, target.instanceId, panel.instanceId, () =>
      controller.onCharacterTap(target.instanceId),
    );
  }
  for (const target of tuckTargets) openTucked(ctx, target.rect, target.ids, panel.instanceId, target.title);
}

/** What each stat badge of a panel carries, for the room it takes up (`badgeObstacles`). */
function badgeFacesOf(panel: CharacterPanel) {
  const marked = consequentialMarks(panel);
  return panel.stats
    .filter((tile) => tile.label !== "HP")
    .map((tile) => ({
      stat: tile.label,
      bonus: tile.bonus,
      star: tile.star ?? false,
      consequential: marked.some((mark) => mark.stat === tile.label),
      free: marked.some((mark) => mark.stat === tile.label && mark.value === 0),
    }));
}

/**
 * A panel's stats, drawn into a laid-out block: a starburst per stat and the
 * hit-point plate. The wide panel and the card-shaped one share this, so a
 * hero, an ally, a minion and the villain all read their numbers one way.
 *
 * The HP plate's number counts from its old value when a fresh
 * `damageDealt`/`damagePlaced`/`damageHealed` landed on this card: a tween on
 * a plain driver object calls `McHpPlate.update()` every step, which also
 * slides the plate's own meter since `update()` re-runs its whole `redraw()`.
 * `hitPointsSet` is excluded — it carries no delta to count from, so it just
 * shows its new value, same as always.
 */
function drawStatBlock(ctx: BoardDrawContext, block: StatBlock, panel: CharacterPanel, dim: number): void {
  const { scene } = ctx;
  const marks = consequentialMarks(panel);
  const badges: McStatBadge[] = [];
  panel.stats
    .filter((tile) => tile.label !== "HP")
    .forEach((tile, index) => {
      const slot = block.badges[index];
      if (!slot || tile.label === "HP") return;
      ctx.frame.statRects.set(`${panel.instanceId}:${tile.label}`, {
        x: slot.cx - slot.size / 2,
        y: slot.cy - slot.size / 2,
        width: slot.size,
        height: slot.size,
      });
      badges.push(
        new McStatBadge(scene, {
          cx: slot.cx,
          cy: slot.cy,
          size: slot.size,
          stat: BADGE_STAT[tile.label],
          value: tile.value,
          bonus: tile.bonus,
          ...(tile.star ? { star: true } : {}),
          consequential: marks.find((mark) => mark.stat === tile.label)?.value ?? null,
          pictured: statIconsHere(ctx),
          alpha: dim,
        }),
      );
    });
  // An ally's badges are stacked, and each one's consequential damage plate keeps clear of the others' bonus chips.
  const stackChip = badges
    .map((badge) => badge.chipReach)
    .reduce((widest, chip) => (chip && (!widest || chip.right > widest.right) ? chip : widest), null);
  if (marks.length > 0 && stackChip) for (const badge of badges) badge.update({ stackChip });
  if (block.hp && panel.hp && ctx.looseCards) return drawHealthBar(ctx, block.hp, panel, dim);
  if (block.hp && panel.hp) {
    const plate = new McHpPlate(scene, {
      rect: block.hp,
      current: panel.hp.current,
      max: panel.hp.max,
      bonus: panel.stats.find((tile) => tile.label === "HP")?.bonus ?? 0,
      alpha: dim,
      tough: panel.statuses.some(({ status }) => status === "tough"),
    });

    const tick = ctx.motion.hpTick(panel.instanceId);
    if (tick && tick.tick.kind !== "set") {
      // Tied to the plate: the next redraw destroys it, and a counter still writing into it would throw inside
      // Phaser's frame and stop the game (`ui/bound-tween.ts`).
      countTween(scene, plate.container, {
        from: hpFromValue(panel.hp.current, tick.tick),
        to: panel.hp.current,
        durationMs: tick.remainingMs,
        onStep: (value) => plate.update({ current: Math.round(value) }),
      });
    }
  }
}

/** How a leaning exhausted card stands (`exhaustTilt`): its angle, its scale and the shade over it. */
export const TILT_ANGLE = 0.11;
export const TILT_FIT = 0.95;
export const TILT_SHADE = 0.42;

/**
 * Turns a card-shaped panel a quarter turn, the table's own sign for
 * exhausted (RRG "Exhaust": the card is turned sideways).
 *
 * A word in the corner was what this used to be, and it was missed in play —
 * it sat over the card's own cost and name at label size. Rotation is the
 * signal the physical game already uses, it reads at a glance from across the
 * board, and it is a *shape* cue rather than a color one, so it satisfies
 * the design's colorblind rule without needing a second treatment.
 *
 * **The frame turns too.** A first version rotated only the contents and left
 * the panel border upright, which read as a small card adrift in a big empty
 * box — the border is the *card's* border, not a box the card sits in. The
 * whole panel is therefore in the rotated group.
 *
 * It is scaled so the turned card spans the slot's width, which keeps it from
 * reaching into its neighbors, and it stays centered on the slot so nothing
 * reflows and the tap target stays where the pointer expects it. The board
 * shows through above and below, the way a turned card leaves table visible
 * around it.
 *
 * Objects are re-parented into a container rather than each being rotated,
 * so the whole face — scan, status pips, the ink stat strip — turns as one
 * piece, and rotation/scale are a single tween on that container.
 *
 * `active` is the in-progress turn a fresh `cardExhausted`/`cardReadied`
 * carries (`BoardMotion#exhaustMotion`): rotation runs 0 -> π/2 while scale
 * runs 1 -> `fit` turning in, and the reverse turning out, both recomputed
 * from `active.progress` so a redraw mid-turn resumes rather than restarts.
 * With no `active` motion — a redraw this event didn't cause, or the card was
 * already exhausted at the start of this session — it lands directly at its
 * steady state, exactly as this function used to always do.
 */
export function turnSideways(
  scene: Phaser.Scene,
  rect: Rect,
  drawn: readonly Phaser.GameObjects.GameObject[],
  exhausted: boolean,
  active: ExhaustMotionState | null,
  /** The card only leans (`DrawCharacterOptions.exhaustTilt`). */
  tilt = false,
): void {
  if (drawn.length === 0) return;
  const cx = rect.x + rect.width / 2;
  const cy = rect.y + rect.height / 2;
  const fit = tilt ? TILT_FIT : Math.min(rect.width / rect.height, rect.height / rect.width);
  const turned = tilt ? TILT_ANGLE : Math.PI / 2;
  // The pivot is an inner container offset by the center, not a shift of each object's own x/y: one of those
  // objects is `nudge`'s container, whose running tween drives its x back to 0 — so an ally that took
  // consequential damage and exhausted in one attack lost the shift, and the quarter turn carried that into a drop
  // of half the board's width, off the bottom of the play area (reported from play, Daredevil on a phone).
  const pivot = scene.add.container(-cx, -cy, [...drawn]);
  const container = scene.add.container(cx, cy, [pivot]);

  if (!active) {
    container.setRotation(exhausted ? turned : 0).setScale(exhausted ? fit : 1);
    return;
  }

  const turningIn = active.direction === "exhausting";
  const fromRotation = turningIn ? 0 : turned;
  const toRotation = turningIn ? turned : 0;
  const fromScale = turningIn ? 1 : fit;
  const toScale = turningIn ? fit : 1;
  container
    .setRotation(lerp(fromRotation, toRotation, active.progress))
    .setScale(lerp(fromScale, toScale, active.progress));
  scene.tweens.add({
    targets: container,
    rotation: toRotation,
    scale: toScale,
    duration: active.remainingMs,
    ease: "Quad.easeInOut",
  });
}

/**
 * A brief ±4px horizontal shake — everything drawn for this panel since
 * `firstDrawn`, re-parented into a container the same way `turnSideways`
 * re-parents the whole face — right after a fresh `damageDealt`/`damagePlaced`
 * landed on this card, or the card refused to be dragged. A heal or a dial-set (`hitPointsSet`) doesn't nudge.
 * `ms` is what is left of it (`BoardMotion.nudgeMs`).
 */
export function nudge(scene: Phaser.Scene, firstDrawn: number, ms: number | null): void {
  if (ms === null) return;
  const drawn = scene.children.list.slice(firstDrawn);
  if (drawn.length === 0) return;
  const container = scene.add.container(0, 0, [...drawn]);
  scene.tweens.add({ targets: container, x: { from: -4, to: 0 }, duration: ms, ease: "Sine.easeOut" });
}

/** A panel's card takes a hit: as drawn on a table of loose cards (`loose/struck-card.ts`), else the small nudge. */
export function hitShake(ctx: BoardDrawContext, id: InstanceId, firstDrawn: number, rect: Rect): void {
  if (!shakeStruck(ctx, id, firstDrawn)) return nudge(ctx.scene, firstDrawn, ctx.motion.nudgeMs(id));
  flashStruck(ctx, id, rect);
}

/**
 * A Hero Red stroke around the panel, fading out, for a character just
 * defeated. Drawn as its own overlay rather than folded into the nudge/turn
 * containers above, since a defeated card is usually about to leave play —
 * the flash has nothing to travel with.
 */
export function drawDefeatFlash(scene: Phaser.Scene, rect: Rect, flash: DefeatFlashState | null): void {
  if (!flash) return;
  const g = scene.add.graphics();
  g.lineStyle(4, accent.heroRed.hex, 1).strokeRect(rect.x + 1, rect.y + 1, rect.width - 2, rect.height - 2);
  g.setAlpha(1 - flash.progress);
  tagGlow(g);
  scene.tweens.add({
    targets: g,
    alpha: 0,
    duration: flash.remainingMs,
    ease: "Quad.easeOut",
    onComplete: () => g.destroy(),
  });
}

/**
 * The card lighting up in a status's hue as that status card leaves it (#1589 follow-up): a wash over the card and a
 * thick border in the hue, pulsing twice and fading, so a spent stun, confuse or tough is seen on the card that lost it
 * — hero, villain, minion or ally alike — not only as a pip quietly gone.
 */
export function drawStatusClearFlash(scene: Phaser.Scene, rect: Rect, flash: StatusClearFlashState | null): void {
  if (!flash) return;
  const hue = statusTokens[flash.status].hex;
  const trim = statusTrim[flash.status];
  const g = scene.add.graphics();
  tagGlow(g);
  const paint = (strength: number): void => {
    g.clear();
    g.fillStyle(hue, 0.28 * strength).fillRect(rect.x, rect.y, rect.width, rect.height);
    // A two-color card (Weakened, Empowered) flashes both, so the border shows on a light table and on a dark one.
    g.lineStyle(trim ? 7 : 5, hue, strength).strokeRect(rect.x + 2, rect.y + 2, rect.width - 4, rect.height - 4);
    if (trim)
      g.lineStyle(2.5, trim.color, strength).strokeRect(rect.x + 2, rect.y + 2, rect.width - 4, rect.height - 4);
  };
  // Two pulses that fade: |cos| over two half-turns, scaled down as the flash runs out.
  const strengthAt = (progress: number): number => Math.abs(Math.cos(progress * Math.PI * 2)) * (1 - progress);
  const state = { progress: flash.progress };
  paint(strengthAt(state.progress));
  const tween = scene.tweens.add({
    targets: state,
    progress: 1,
    duration: flash.remainingMs,
    onUpdate: () => paint(strengthAt(state.progress)),
    onComplete: () => g.destroy(),
  });
  ownTween(tween, g);
  // The board redraws often and destroys `g` each time: stop this tween with it, so redraws never pile tweens up.
  g.once("destroy", () => tween.remove());
}

/** A plain 0 -> 1 alpha fade-in for objects drawn since `firstDrawn` are already `drawn`, resuming from `state.progress`. */
export function animateAlphaFrom(
  scene: Phaser.Scene,
  drawn: readonly Phaser.GameObjects.GameObject[],
  state: { readonly progress: number; readonly remainingMs: number },
): void {
  if (drawn.length === 0) return;
  const container = scene.add.container(0, 0, [...drawn]);
  container.setAlpha(lerp(0, 1, state.progress));
  scene.tweens.add({ targets: container, alpha: 1, duration: state.remainingMs, ease: "Quad.easeOut" });
}

/**
 * A status pip/tag settling onto the table (`"in"`, `statusGiven` — scale 1.6
 * -> 1 with a slight rotation settle) or fading off it (`"out"`,
 * `statusRemoved` — a plain alpha fade). The same re-parenting trick
 * `turnSideways` uses, pinned to the pip/tag's own center rather than the
 * whole card's, so more than one status on the same card each settle on
 * their own clock without disturbing the others.
 */
export function stampFade(
  scene: Phaser.Scene,
  firstDrawn: number,
  pinRect: Rect,
  state: StatusStampState,
  kind: "in" | "out",
): void {
  const drawn = scene.children.list.slice(firstDrawn);
  if (drawn.length === 0) return;
  const cx = pinRect.x + pinRect.width / 2;
  const cy = pinRect.y + pinRect.height / 2;
  for (const object of drawn) {
    const placed = object as Phaser.GameObjects.GameObject & { x?: number; y?: number };
    if (typeof placed.x === "number") placed.x -= cx;
    if (typeof placed.y === "number") placed.y -= cy;
  }
  const container = scene.add.container(cx, cy, [...drawn]);
  // A card on the move moves the outer one, and the tween keeps the inner one to itself.
  const held = scene.add.container(0, 0, [container]);
  tagStamp(held, drawn);

  if (kind === "in") {
    container
      .setScale(lerp(1.6, 1, state.progress))
      .setRotation(lerp(-0.2, 0, state.progress))
      .setAlpha(lerp(0, 1, state.progress));
    scene.tweens.add({
      targets: container,
      scale: 1,
      rotation: 0,
      alpha: 1,
      duration: state.remainingMs,
      ease: "Back.easeOut",
    });
    return;
  }

  // Off: the pip/tag pops up and out, tipping and fading, rather than just going faint (#1589 follow-up).
  const rise = Math.max(12, pinRect.height);
  container
    .setScale(lerp(1, 1.7, state.progress))
    .setRotation(lerp(0, 0.35, state.progress))
    .setY(cy - lerp(0, rise, state.progress))
    .setAlpha(1 - state.progress);
  scene.tweens.add({
    targets: container,
    scale: 1.7,
    rotation: 0.35,
    y: cy - rise,
    alpha: 0,
    duration: state.remainingMs,
    // Linear, so a redraw mid-pop resumes from the same pose its `lerp` start pose assumes.
    onComplete: () => held.destroy(),
  });
}

/**
 * The exhausted badge, for a panel too wide to turn.
 *
 * An identity sits in a wide panel with its card in a column and its numbers
 * beside it, so turning it would turn the numbers too. It gets a filled chip
 * in the design's "spent" ink instead. Returns the next free `y`.
 */
function drawExhaustedBadge(scene: Phaser.Scene, x: number, y: number, maxWidth: number, dim: number): number {
  const caption = label(scene, 0, 0, "exhausted", typeRole.label, surface.paper.hex, dim);
  const width = Math.min(maxWidth, Math.ceil(caption.width) + 14);
  const height = Math.ceil(caption.height) + 6;
  const chip = scene.add.graphics();
  chip.fillStyle(signal.spent.hex, dim).fillRect(x, y, width, height);
  caption.setPosition(x + 7, y + 3);
  scene.children.bringToTop(caption);
  return y + height + 5;
}

/** Lettering on each status hue (`statusInk`): the choice sheet's tiles letter them the same way. */
const STATUS_TEXT: Record<CharacterPanel["statuses"][number]["status"], number> = statusInk;

/** A real status pip/tag, plus the ghosts of any just-removed ones not already among the real ones — the shared list both `drawStatusPips` and `drawStatusTags` lay out. */
export function statusEntries(
  ctx: BoardDrawContext,
  panel: CharacterPanel,
): readonly { readonly status: PipStatus; readonly count: number; readonly ghost: StatusStampState | null }[] {
  const ghosts = ctx.motion
    .statusGhosts(panel.instanceId)
    .filter((ghost) => !panel.statuses.some((pip) => pip.status === ghost.status));
  return [
    ...panel.statuses.map((pip) => ({ status: pip.status, count: pip.count, ghost: null })),
    ...ghosts.map((ghost) => ({
      status: ghost.status,
      count: 1,
      ghost: { progress: ghost.progress, remainingMs: ghost.remainingMs },
    })),
  ];
}

/**
 * Status pips: initial only, in the hue that exists nowhere else. The design's
 * 26px pip, scaled down only for a card too small to carry one.
 *
 * A freshly given status stamps on (scale 1.6 -> 1 with a rotation settle); a
 * freshly removed one draws a ghost pip here — it is already gone from
 * `panel.statuses` by the time this runs — fading out over the same window.
 */
function drawStatusPips(ctx: BoardDrawContext, rect: Rect, panel: CharacterPanel, dim: number): number {
  const { scene } = ctx;
  // A small card (a phone's minion, about 50px wide) has the stat badges down its left side: its marks are 13px squares in
  // the right half, in rows from the top, Retaliate first (the keyword the table must see before it attacks), then the
  // statuses in their order. Nothing leaves the card: a row that is full starts the next one under it.
  const small = rect.width < 84;
  const size = small ? 13 : Math.max(16, Math.min(26, Math.round(rect.width * 0.2)));
  const gap = small ? 2 : 4;
  const right = rect.x + rect.width - (small ? 5 : 6);
  const leftLimit = small ? rect.x + rect.width * 0.3 : rect.x;
  // Pips lay out right to left; a longer label ("E12") widens its pip instead of overflowing it.
  let cursor = right;
  let rowY = rect.y + (small ? 5 : 6);
  let bottom = rect.y;
  const place = (width: number): Rect => {
    if (small && cursor < right && cursor - width < leftLimit) {
      cursor = right;
      rowY += size + gap;
    }
    cursor -= width;
    const at: Rect = { x: cursor, y: rowY, width, height: size };
    cursor -= gap;
    bottom = Math.max(bottom, at.y + at.height);
    return at;
  };
  const retaliate = retaliateBadge(panel, true);
  const retaliateFont = Math.max(8, Math.round(size * 0.5));
  const retaliateWidth = retaliate
    ? Math.max(size, Math.ceil(retaliate.length * retaliateFont * 0.62) + (small ? 4 : 6))
    : 0;
  const smallChip = small && retaliate ? place(retaliateWidth) : null;
  statusEntries(ctx, panel).forEach(({ status, count, ghost }) => {
    // On a loose card Tough is a plate over the health (`loose/foot-plates.ts`).
    if (ctx.looseCards && status === "tough" && platesFit(panel, rect)) return;
    const label = pipLabel({ status, count });
    const fontPx = Math.max(small ? 8 : 9, Math.round(size * (label.length > 1 ? 0.46 : 0.62)));
    // A triangle is a wider letter than an initial, and a two-color pip has its own line to clear.
    const letters = statusTrim[status] ? label.length + 1 : label.length;
    const width = label.length > 1 ? Math.max(size, Math.ceil(letters * fontPx * 0.62) + 6) : size;
    const pip = place(width);
    const firstDrawn = scene.children.list.length;
    const pg = scene.add.graphics();
    paintStatusBox(pg, pip, status, { edge: surface.inkOnHue.hex, width: small ? 2 : 2.5, alpha: dim });
    scene.add
      .text(pip.x + pip.width / 2, pip.y + pip.height / 2, label, {
        ...textStyle(typeRole.statSmall, STATUS_TEXT[status], dim),
        fontSize: `${fontPx}px`,
      })
      .setOrigin(0.5);
    // The same mark a strip has under its attack (`loose/group-items.ts`).
    plateSince(scene, firstDrawn, status, pip);

    if (ghost) {
      stampFade(scene, firstDrawn, pip, ghost, "out");
    } else {
      const stamp = status === "exposed" ? null : ctx.motion.statusStamp(panel.instanceId, status);
      if (stamp) stampFade(scene, firstDrawn, pip, stamp, "in");
    }
  });
  // Retaliate right now ("R1"), printed or gained: a keyword the table must see before it attacks this character.
  if (retaliate) {
    // A card with room draws the chip beside the pips; where there is not, under them, right-aligned.
    const chip: Rect =
      smallChip ??
      (cursor - retaliateWidth >= rect.x + rect.width * 0.4
        ? { x: cursor - retaliateWidth, y: rect.y + 6, width: retaliateWidth, height: size }
        : {
            x: rect.x + rect.width - 6 - retaliateWidth,
            y: rect.y + 6 + size + 4,
            width: retaliateWidth,
            height: size,
          });
    drawRetaliateChip(scene, chip, retaliate, retaliateFont, dim);
    bottom = Math.max(bottom, chip.y + chip.height);
  }
  return bottom;
}

/**
 * Whether an attachment's picture is on hand. While it loads, or in an install without card pictures, the attachment
 * keeps its name (the board draws again when art arrives).
 */
export function hasPicture(ctx: BoardDrawContext, attachment: CharacterPanel["attachments"][number]): boolean {
  return ctx.art.request(ctx.scene, attachment.art) !== null;
}

export const isUsable = (ctx: BoardDrawContext, attachment: CharacterPanel["attachments"][number]): boolean =>
  ctx.controller.selection.kind === "idle" && (ctx.marks?.usableAbilities.has(attachment.instanceId) ?? false);
export const isOwed = (ctx: BoardDrawContext, attachment: CharacterPanel["attachments"][number]): boolean =>
  ctx.marks?.owed?.has(attachment.instanceId) ?? false;

/** Owed, then usable, then watched: the order in which a strip that must fold some keeps the words of the others. */
export const urgentFirst = (
  ctx: BoardDrawContext,
  attachments: CharacterPanel["attachments"],
): CharacterPanel["attachments"] => {
  const rank = (attachment: CharacterPanel["attachments"][number]): number =>
    isOwed(ctx, attachment) ? 0 : isUsable(ctx, attachment) ? 1 : isWatched(attachment) ? 2 : 3;
  return [...attachments].sort((first, second) => rank(first) - rank(second));
};

/**
 * Whether an attachment has something to say that a small picture cannot: a ready or owed ability, or any of
 * `pictureHidesWords`. One without a picture (`hasPicture`) can only be named.
 */
export function needsWords(ctx: BoardDrawContext, attachment: CharacterPanel["attachments"][number]): boolean {
  return (
    // Whatever the player is doing just now, so a strip never turns into a picture while a target is being picked.
    (ctx.marks?.usableAbilities.has(attachment.instanceId) ?? false) ||
    isOwed(ctx, attachment) ||
    pictureHidesWords(attachment) ||
    !hasPicture(ctx, attachment)
  );
}

/** Whether the table watches a number on it: its damage, or what discarding it costs. */
const isWatched = (attachment: CharacterPanel["attachments"][number]): boolean =>
  attachmentChipDamageTag(attachment) !== null || (attachment.removalCost ?? null) !== null;

/** The watched attachments ahead of the plain ones, so it is a plain one that folds into "+N" (#1135). */
export const watchedFirst = (attachments: CharacterPanel["attachments"]): CharacterPanel["attachments"] =>
  [...attachments].sort((first, second) => Number(isWatched(second)) - Number(isWatched(first)));

/**
 * The attachments of a compact villain tile as small cards on its scan (#1655). `worded` are the ones the tile still has
 * to name: those with something to say, or all of them where no picture fits. `register` adds the pictures' hover and tap
 * targets, once the tile has its own.
 */
export function drawTileAttachments(
  ctx: BoardDrawContext,
  art: Rect,
  panel: CharacterPanel,
  dim: number,
): { readonly worded: CharacterPanel["attachments"]; readonly register: () => void } {
  const pictured = watchedFirst(panel.attachments.filter((attachment) => !needsWords(ctx, attachment)));
  const layout = cardThumbLayout({
    face: art,
    top: art.y + art.height * 0.3,
    bottom: art.y + art.height - 3,
    obstacles: [],
    count: pictured.length,
  });
  if (!layout) return { worded: panel.attachments, register: () => {} };
  const shown = layout.thumbs.map((rect, index) => ({ rect, id: pictured[index]!.instanceId }));
  shown.forEach(({ rect }, index) => drawAttachmentThumb(ctx, rect, pictured[index]!, dim, true));
  const hidden = pictured.slice(shown.length).map((attachment) => attachment.instanceId);
  const { more } = layout;
  if (more) drawMoreBox(ctx.scene, more, hidden.length, dim);
  return {
    worded: panel.attachments.filter((attachment) => !pictured.includes(attachment)),
    register: () => {
      for (const { rect, id } of shown) {
        // A card with a place of its own on the table keeps it.
        if (!ctx.frame.hitRects.has(id)) ctx.frame.hitRects.set(id, rect);
        makeAttachedTap(ctx, rect, id, panel.instanceId, () => ctx.controller.onCharacterTap(id));
      }
      if (more) {
        if (!ctx.frame.hitRects.has(hidden[0]!)) ctx.frame.hitRects.set(hidden[0]!, more);
        openTucked(ctx, more, hidden, panel.instanceId, t("attached.pile"));
      }
    },
  };
}

/**
 * One attachment as a small card (#1655). `tagged` (a picture standing alone, with no chip around it) writes its damage
 * count, or the icons that discard it, along its foot.
 */
export function drawAttachmentThumb(
  ctx: BoardDrawContext,
  rect: Rect,
  attachment: CharacterPanel["attachments"][number],
  dim: number,
  tagged = false,
  /** It is a card on the table in its own right, not one lying on another. */
  itself = false,
): void {
  const { scene } = ctx;
  const under = (g: Phaser.GameObjects.Graphics, at: Rect): void => {
    fillCardShape(g.fillStyle(surface.ink.hex, dim), at, 2);
    fillCardShape(g.fillStyle(surface.paper.hex, dim), at, 1);
  };
  const from = scene.children.list.length;
  const frame = scene.add.graphics();
  under(frame, rect);
  const key = ctx.art.request(scene, attachment.art);
  const scan = drawArt(scene, key, rect, { fit: "cover", alpha: dim });
  if (itself) tagCard(scan, rect, under, frame);
  if (!tagged) return;
  drawPaperEdge(scene, from, rect, dim);
  const damage = attachmentChipDamage(attachment);
  const words = damage ?? attachment.removalCost?.icons ?? null;
  if (!words) return;
  const height = 13;
  const ground = scene.add.graphics();
  ground.fillStyle(damage ? accent.heroRed.hex : surface.ink.hex, dim);
  fillCardFoot(ground, { x: rect.x, y: rect.y + rect.height - height, width: rect.width, height }, rect);
  const caption = label(
    scene,
    rect.x + rect.width / 2,
    rect.y + rect.height - height / 2,
    words,
    damage ? typeRole.label : { ...typeRole.label, family: font.icons, weight: 400, uppercase: false, size: 11 },
    surface.paper.hex,
    dim,
  ).setOrigin(0.5);
  fitTight(caption, rect.width - 2, damage ? typeRole.label.size : 11);
}

/** The paper edge of an attached card, which stays on its picture (drawn since `from`) as that changes size. */
export function drawPaperEdge(scene: Phaser.Scene, from: number, rect: Rect, dim: number): void {
  const edge = (g: Phaser.GameObjects.Graphics, at: Rect): void =>
    void strokeCardShape(g.lineStyle(1.5, surface.paper.hex, dim), at);
  const over = scene.add.graphics();
  edge(over, rect);
  tagPictureOver(scene, from, edge, over);
}

/**
 * "+2": the attachments the card has no room to picture; a tap opens them. `ready`: something ready to use is among
 * them, which its gold and arrow say.
 */
export function drawMoreBox(scene: Phaser.Scene, rect: Rect, count: number, dim: number, ready = false): void {
  const g = scene.add.graphics();
  if (ready) g.fillStyle(signal.caution.hex, dim).fillRect(rect.x, rect.y, rect.width, rect.height);
  else g.fillStyle(surface.ink.hex, 0.92 * dim).fillRect(rect.x, rect.y, rect.width, rect.height);
  g.lineStyle(1.5, signal.caution.hex, dim).strokeRect(rect.x, rect.y, rect.width, rect.height);
  label(
    scene,
    rect.x + rect.width / 2,
    rect.y + rect.height / 2,
    `${ready ? "▶" : ""}+${count}`,
    typeRole.label,
    ready ? surface.inkOnHue.hex : surface.paper.hex,
    dim,
  ).setOrigin(0.5);
}

/** The Retaliate badge: a hero-red plate with an ink edge and the word's initial and number in the stat face. */
function drawRetaliateChip(scene: Phaser.Scene, chip: Rect, words: string, fontPx: number, dim: number): void {
  const from = drawnSoFar(scene);
  const g = scene.add.graphics();
  g.fillStyle(accent.heroRed.hex, dim).fillRect(chip.x, chip.y, chip.width, chip.height);
  g.lineStyle(2.5, surface.paper.hex, dim).strokeRect(chip.x, chip.y, chip.width, chip.height);
  scene.add
    .text(chip.x + chip.width / 2, chip.y + chip.height / 2, words, {
      ...textStyle(typeRole.statSmall, surface.paper.hex, dim),
      fontSize: `${fontPx}px`,
    })
    .setOrigin(0.5)
    .setName("combat-retaliate-chip");
  plateSince(scene, from, "retaliate", chip);
}

/**
 * The design's named status tag — "STUNNED" stamped in its hue with an ink
 * border — for a panel with room beside the name. Wraps to a second row
 * rather than clipping a status off. Returns the next free `y`.
 *
 * Stamps in and ghosts out the same way `drawStatusPips` does, for the wide
 * panel's tag row.
 */
function drawStatusTags(
  ctx: BoardDrawContext,
  x: number,
  y: number,
  maxWidth: number,
  panel: CharacterPanel,
  dim: number,
  compact = false,
): number {
  const { scene } = ctx;
  const entries = statusEntries(ctx, panel);
  // Compact: "EXHAUSTED" is one more tag on the row (in the design's "spent" ink) instead of a chip of its own.
  const exhaustedTag = compact && panel.exhausted;
  const retaliate = retaliateBadge(panel, false);
  if (entries.length === 0 && !exhaustedTag && !retaliate) return y;
  const size = compact ? TAG_ROW.compact : TAG_ROW.full;
  const { height, pad } = size;
  const fontSize = tagFontSize(compact);
  let cursor = x;
  let row = y;
  const place = (width: number): void => {
    if (cursor > x && cursor + width > x + maxWidth) {
      cursor = x;
      row += height + size.rowGap;
    }
  };
  for (const { status, count, ghost } of entries) {
    const firstDrawn = scene.children.list.length;
    const caption = scene.add
      .text(0, 0, statusTagWords(status, count), {
        ...textStyle(typeRole.barTitle, STATUS_TEXT[status], dim),
        fontSize,
      })
      .setOrigin(0, 0.5)
      .setLetterSpacing(compact ? 0.3 : 0.6);
    const width = Math.ceil(caption.width) + pad * 2;
    place(width);
    const tag = scene.add.graphics();
    paintStatusBox(tag, { x: cursor, y: row, width, height }, status, {
      edge: surface.ink.hex,
      width: 2,
      alpha: dim,
    });
    caption.setPosition(cursor + pad, row + height / 2 + 1);
    scene.children.bringToTop(caption);

    const tagRect: Rect = { x: cursor, y: row, width, height };
    if (ghost) {
      stampFade(scene, firstDrawn, tagRect, ghost, "out");
    } else {
      const stamp = status === "exposed" ? null : ctx.motion.statusStamp(panel.instanceId, status);
      if (stamp) stampFade(scene, firstDrawn, tagRect, stamp, "in");
    }

    cursor += width + size.gap;
  }
  if (retaliate) {
    const caption = scene.add
      .text(0, 0, retaliate.toUpperCase(), { ...textStyle(typeRole.barTitle, surface.paper.hex, dim), fontSize })
      .setOrigin(0, 0.5)
      .setLetterSpacing(compact ? 0.3 : 0.6)
      .setName("combat-retaliate-tag");
    const width = Math.ceil(caption.width) + pad * 2;
    place(width);
    const tag = scene.add.graphics();
    tag.fillStyle(accent.heroRed.hex, dim).fillRect(cursor, row, width, height);
    tag.lineStyle(2, surface.ink.hex, dim).strokeRect(cursor, row, width, height);
    caption.setPosition(cursor + pad, row + height / 2 + 1);
    scene.children.bringToTop(caption);
    cursor += width + size.gap;
  }
  if (exhaustedTag) {
    const firstDrawn = scene.children.list.length;
    const caption = scene.add
      .text(0, 0, t("board.chip.exhausted"), { ...textStyle(typeRole.barTitle, surface.paper.hex, dim), fontSize })
      .setOrigin(0, 0.5)
      .setLetterSpacing(0.3);
    const width = Math.ceil(caption.width) + pad * 2;
    place(width);
    const tag = scene.add.graphics();
    tag.fillStyle(signal.spent.hex, dim).fillRect(cursor, row, width, height);
    caption.setPosition(cursor + pad, row + height / 2 + 1);
    scene.children.bringToTop(caption);
    const exhaustMotion = ctx.motion.exhaustMotion(panel.instanceId);
    if (exhaustMotion?.direction === "exhausting")
      animateAlphaFrom(scene, scene.children.list.slice(firstDrawn), exhaustMotion);
  }
  return row + height + size.after;
}

/** A status tag's words: "STUNNED", "TOUGH ×2". */
export const statusTagWords = (status: PipStatus, count: number): string =>
  `${t(`choice.status.${status}`).toUpperCase()}${count > 1 ? ` ×${count}` : ""}`;

const tagFontSize = (compact: boolean): string => (compact ? "11px" : "13px");

/**
 * The widths of the words `drawStatusTags` would stamp, measured with the same font and spacing and then let go, so
 * the column can tell how tall the tag rows are before it draws them.
 */
function statusTagCaptionWidths(ctx: BoardDrawContext, panel: CharacterPanel, compact: boolean): number[] {
  const { scene } = ctx;
  const retaliate = retaliateBadge(panel, false);
  const words = [
    // The live statuses only: a fading ghost is not counted, so the column does not re-lay out twice as it fades.
    ...panel.statuses.map(({ status, count }) => ({ text: statusTagWords(status, count), spacing: 0 })),
    ...(retaliate ? [{ text: retaliate.toUpperCase(), spacing: 0 }] : []),
    ...(compact && panel.exhausted ? [{ text: t("board.chip.exhausted"), spacing: 0.3 }] : []),
  ];
  return words.map(({ text, spacing }) => {
    const caption = scene.add
      .text(0, 0, text, { ...textStyle(typeRole.barTitle, surface.paper.hex, 1), fontSize: tagFontSize(compact) })
      .setLetterSpacing(spacing || (compact ? 0.3 : 0.6));
    const width = caption.width;
    caption.destroy();
    return width;
  });
}

type FootTone = "ability" | "note" | "damage" | "threat";

/** The narrowest a wrapped foot strip's caption is laid out at: about one caption letter. */
const FOOT_CAPTION_MIN_ROOM = 12;

/**
 * The height a strip needs for `text`, measured with the real font rather than `footStripLayout`'s estimate: the estimate
 * reserved two lines for "▶ EXHAUST YOUR IDENTITY" in Maria Hill's 103px column, the words did not fit two at the caption
 * floor, and the strip ended in "EXHAUST YOUR…". Starts at the estimate and adds a line (up to three) until the wrapped
 * text is whole.
 */
export function measuredFootStripHeight(scene: Phaser.Scene, text: string, width: number, tagWidth = 0): number {
  const estimate = footStripLayout(text, width, tagWidth);
  // A column squeezed mid-resize (#1205) has no room to measure in: the estimate stands until it is back.
  if (estimate.lines === 1 || width - 10 - tagWidth < FOOT_CAPTION_MIN_ROOM) return estimate.height;
  for (let lines = estimate.lines; lines <= 3; lines += 1) {
    const probe = label(scene, -2000, -2000, text, typeRole.label, surface.paper.hex, 1);
    fitWrapped(probe, width - 10 - tagWidth, lines, typeRole.label.size);
    const whole = !probe.text.includes("\u2026");
    probe.destroy();
    if (whole) return FOOT_STRIP_HEIGHT + 12 * (lines - 1);
  }
  return FOOT_STRIP_HEIGHT + 12 * 2;
}

/**
 * One solid ink strip carrying a line the table needs read over card art: the
 * `▶` ability affordance (an accent bar in the "legal" green) or a note — who
 * lent this card, a lasting effect aimed at this seat (caution yellow).
 */
export function drawFootStrip(
  scene: Phaser.Scene,
  rect: Rect,
  text: string,
  tone: FootTone,
  dim: number,
  tag: string | null = null,
): void {
  const toneHex =
    tone === "ability"
      ? signal.heal.hex
      : tone === "damage" || tone === "threat"
        ? accent.heroRed.hex
        : signal.caution.hex;
  const g = scene.add.graphics();
  g.fillStyle(surface.ink.hex, 0.92 * dim).fillRect(rect.x, rect.y, rect.width, rect.height);
  g.fillStyle(toneHex, dim).fillRect(rect.x, rect.y, 4, rect.height);
  // A right-edge tag (an attachment's "3/5" damage) is placed first, so the caption is clipped instead of it.
  let tagWidth = 0;
  if (tag) {
    const tagText = label(scene, 0, rect.y + rect.height / 2, tag, typeRole.label, surface.paper.hex, dim).setOrigin(
      1,
      0.5,
    );
    tagText.setX(rect.x + rect.width - 6);
    tagWidth = tagText.width + 8;
  }
  const caption = label(
    scene,
    rect.x + 8,
    rect.y + rect.height / 2,
    text,
    typeRole.label,
    tone === "note" ? signal.caution.hex : surface.paper.hex,
    dim,
  ).setOrigin(0, 0.5);
  if (rect.height >= FOOT_STRIP_HEIGHT + 8) {
    // A taller strip is a wrapped one (`footStripLayout`): two or three lines, stepping the font down so no word is
    // broken ("THIEF / EXTRAORDINARY"), and cut only past the caption floor. The first line is vertically centered by
    // the origin; the rest hang below it.
    const lines = Math.max(2, 1 + Math.round((rect.height - FOOT_STRIP_HEIGHT) / 12));
    // Two pixels tighter at the edges than a one-row strip: the narrow card column is where a long word has to fit.
    caption.setX(rect.x + 7);
    const room = rect.width - 10 - tagWidth;
    // A card column squeezed for a moment while the villain dock resizes (#1205) has no room for even a letter: draw
    // the strip without its caption until the column is back.
    if (room < FOOT_CAPTION_MIN_ROOM) {
      caption.setVisible(false);
      return;
    }
    fitWrapped(caption, room, lines, typeRole.label.size);
    caption.setOrigin(0, 0).setY(rect.y + Math.max(2, (rect.height - caption.height) / 2));
    return;
  }
  // A word as wide as the tile ("HANDSPRING" in an 80px minion tile) takes the two pixels between the bar and the text.
  fitTight(caption, rect.width - 12 - tagWidth, typeRole.label.size);
  if (caption.text.endsWith("\u2026")) {
    caption.setText(text.toUpperCase()).setX(rect.x + 6);
    fitTight(caption, rect.width - 8 - tagWidth, typeRole.label.size);
  }
}

/**
 * One card slot: the whole scan when it has arrived, and the designed
 * fallback frame when it hasn't. The frame is drawn either way as the
 * ground, so a scan that loads mid-game paints over its own placeholder and
 * there is never a hole where a picture is about to be.
 */
function drawArtSlot(
  ctx: BoardDrawContext,
  slot: Rect,
  source: ArtSource | null,
  dim: number,
  fit: ArtFit = "contain",
): void {
  const { scene } = ctx;
  const frame = scene.add.graphics();
  fillCardShape(frame.fillStyle(surface.parchment.hex, dim), slot);

  const key = ctx.art.request(scene, source);
  if (!drawArt(scene, key, slot, { fit, alpha: dim }) && slot.height >= 26) {
    // The design's empty art slot: present, not filled yet.
    label(
      scene,
      slot.x + slot.width / 2,
      slot.y + slot.height / 2,
      "art",
      typeRole.label,
      surface.ink.hex,
      ink.meta * dim,
    ).setOrigin(0.5);
  }
}

/** The whole printed card as `drawArt` placed it, overhang included: a cropped image keeps its full frame's origin. */
function scannedCard(image: Phaser.GameObjects.Image): Rect {
  const source = image.texture.getSourceImage();
  return { x: image.x, y: image.y, width: source.width * image.scaleX, height: source.height * image.scaleY };
}

/** The board's "▶" line for a ready ability, with its limit's period when it has one (`view/ability-limit-note.ts`). */
export function readyAbilityLine(
  controller: BoardDrawContext["controller"],
  instanceId: InstanceId,
  withLimit = true,
): string | null {
  const line = controller.abilityLine(instanceId);
  if (!line || !withLimit) return line;
  return abilityLineWithLimit(
    line,
    gameDeps(),
    controller.usableAbilitiesFor(instanceId).map((entry) => entry.action.abilityId),
  );
}
