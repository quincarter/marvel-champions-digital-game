/**
 * The Board's remaining table zones: enemies, the encounter piles, your play
 * area and the other heroes' seats. The game log is `log.ts`.
 */

import { t, tPlural } from "../../i18n/translate.js";
import { drawTeamUpBlurb, drawTeamUpRing } from "./team-up-badge.js";
import { ringDiameterFor, rowRings } from "../../view/team-up-layout.js";
import type Phaser from "phaser";
import type { InstanceId, PlayerId } from "@mc/engine";
import { drawArt } from "../../art/card-art.js";
import { CARD_BACKS, type ArtSource } from "../../art/art-source.js";
import { accent, ink, pileRunOut, signal, status, surface, typeRole } from "../../tokens.js";
import { cssOf, skin, textStyle } from "../../ui/theme.js";
import { appSession } from "../../session.js";
import { McButton, fitText, fitTight, fitWrapped, hatchRect, label, paintPanel } from "../../ui/widgets.js";
import type {
  BoardModel,
  CharacterPanel,
  EnvironmentPanel,
  FormCardGroup,
  ScenarioDeckPanel,
  SetAsidePanel,
  SeatRow,
  SeparateDeckPile,
  VillainPanel,
} from "../../view/board-model.js";
import { cardGrid } from "../../view/side-panel-layout.js";
import { hpFraction, hpRatio } from "../../view/hp-format.js";
import {
  bindStageWords,
  villainRowPlan,
  villainRowSlotsFor,
  villainTileLayout,
} from "../../view/villain-tile-layout.js";
import {
  CARD_ASPECT,
  PANEL_TEXT_INSETS,
  PANEL_TEXT_MIN_WIDTH,
  cardRow,
  minionSlots,
  type Rect,
} from "../../view/layout.js";
import {
  chipText,
  drawAttachmentThumb,
  measuredFootStripHeight,
  drawCharacter,
  drawFootStrip,
  drawStatusClearFlash,
  drawTileAttachments,
  hasPicture,
  isOwed,
  isUsable,
  makeAttachedTap,
  needsWords,
  openTucked,
  type DrawCharacterOptions,
  type LeadChip,
} from "./character-panel.js";
import { THUMB_MIN_WIDTH } from "../../view/attachment-thumbs.js";
import { villainPanelPlan } from "../../view/villain-panel-layout.js";
import { playAreaHeaderLayout } from "../../view/play-area-header.js";
import { drawScheme } from "./schemes.js";
import { missionSlots, neutralRow, neutralStack } from "../../view/mission-area-layout.js";
import type { ReferenceCardView } from "../../view/reference-cards.js";
import {
  attachmentChipDamageTag,
  attachmentChipText,
  compactVillainNote,
  counterNote,
  scenarioAreaTag,
  tuckedLine,
  type ScenarioPlayAreaPanel,
} from "../../view/board-model.js";
import { scenarioAreaLabel } from "../../view/scenario-area-pile.js";
import { FOOT_STRIP_HEIGHT, footStripLayout } from "../../view/foot-strip-layout.js";
import {
  CHIP_GAP,
  CHIP_MAX_LINES,
  CHIP_PAD,
  CHIP_TEXT_PAD,
  settleChipRoom,
  engagedChipRows,
} from "../../view/engaged-chips.js";
import {
  ENVIRONMENT_MIN_WIDTH,
  type CompactEnvironmentLayout,
  compactTuckedAndAttachedRooms,
  environmentAttachmentStrips,
  tuckedFanLayout,
  minionRoomBesideEnvironments,
  MINION_BESIDE_TILE_MAX,
  environmentCompactLayout,
  environmentRowWidth,
  environmentSlots,
  environmentStripRoom,
  ENVIRONMENT_GAP,
  environmentStripLayout,
  isCompactEnvironment,
} from "../../view/environment-layout.js";
import { gameDeps } from "../../content/game-deps.js";
import { otherSeatAbilityCards, type OtherSeatAbilityCard } from "../../view/other-seat-abilities.js";
import { seatActSlot, seatPeekSlot } from "../../view/seat-peek.js";
import { seatRailGlyphSpecs } from "../../view/input-glyph-model.js";
import { glyphsFitLayout, scaledGlyphHeight } from "../../view/glyph-placement.js";
import { McInputGlyph } from "../../ui/input-glyph.js";
import { inputDevice } from "../../platform/input-device.js";
import { padGlyphTextureKey } from "../../ui/pad-glyph-textures.js";
import type { InputHintsSnapshot } from "../../ui/input-hints.js";
import {
  seatChipFit,
  seatChipReserve,
  seatTextBudget,
  type GlyphSize,
  type SeatChipButton,
} from "../../view/seat-chip-fit.js";
import { glyphSetOf } from "../../view/input-mode.js";
import { seatLineOffsets, teamLayout, type TeamLayout } from "../../view/team-layout.js";
import {
  encounterPileSlots,
  pileChipsOf,
  setAsideLines,
  shortPileName,
  shownTopChipsOf,
} from "../../view/encounter-pile-layout.js";
import { bandHeightWithMinions, MINION_ROW_MIN_HEIGHT } from "../../view/enemies-band.js";
import { pileKey, type BoardDrawContext, type BoardFrame } from "./context.js";
import { drawDeckLeftGlyph, drawPile, tintRunOut } from "./piles.js";
import { drawDealtPile } from "./dealt-pile.js";
import { dealtPileParts, dealtWords } from "../../view/dealt-pile.js";
import { addTapTarget } from "./tap-target.js";
import { dimAlpha, focusKey, targetState } from "./selection.js";
import {
  formStackLayout,
  formColumnWidth,
  playAreaRow,
  separateColumnWidth,
  separatePileBoxes,
  separateRowHeight,
  sliceWithin,
  type ReadyOutOfView,
} from "../../view/play-area-row.js";
import type { HandScroll } from "../../view/hand-scroll.js";
import { setMask } from "../../ui/rex.js";
import { clipToViewport } from "../../ui/scroll-clip.js";
import { bindDragSurface } from "../../ui/hold-target.js";
import { onTap } from "../../ui/tap.js";
import { seatContext } from "../../view/seat-context.js";
import { seatsHere } from "../../view/seat-gate.js";
import {
  fillCardShape,
  fillPlate,
  plateRadius,
  strokeCardShape,
  strokePlate,
  paintCardPanel,
} from "../../ui/card-frame.js";

export function drawEnemies(
  ctx: BoardDrawContext,
  rect: Rect,
  model: BoardModel,
  /** `villainAside`: the active villain is drawn elsewhere, as a side of the table; what is attached to it lies here. */
  options: { readonly villainAside?: boolean } = {},
): void {
  const g = ctx.scene.add.graphics();
  paintPanel(g, rect, "card", "rest");
  if (options.villainAside) {
    drawEnemiesAside(ctx, rect, model);
    return;
  }

  // A single villain is every scenario before The Wrecking Crew, and keeps its own unchanged layout — the full-size
  // panel, with an environment (Risky Business's Criminal Enterprise) beside it. More than one villain switches to
  // a row of compact panels instead: four of the wide panel wouldn't fit any layout this board runs at, and before
  // this the board only ever built `model.villain` (the active one) at all — Thunderball, Piledriver and Bulldozer
  // were in play with nothing drawn for them.
  let beside: Rect | null = null;
  let villainAreaBottom: number;
  // Two or three villains are drawn as full panels, as a lone villain is, when they fit at a readable size; many
  // villains (or a short table) keep the compact tile row.
  const panels = model.villains.length > 1 ? drawVillainPanels(ctx, rect, model) : null;
  if (panels) {
    villainAreaBottom = panels.bottom;
    beside = panels.minionsBeside;
  } else if (model.villains.length > 1) villainAreaBottom = drawVillainRow(ctx, rect, model);
  else {
    const single = drawSingleVillain(ctx, rect, model);
    villainAreaBottom = single.bottom;
    beside = single.minionsBeside;
  }

  // A short zone with one villain has no room under it for a readable minion row (`view/enemies-band.ts`), so the
  // minions take the empty space beside the villain instead of shrinking to a sliver or not being drawn at all.
  // A keyword tag a tile had no room for under its art rides on the chip above it (`drawEngagedChip`).
  const dropped = new Map<InstanceId, string>();
  const minionOptions = (minion: CharacterPanel): DrawCharacterOptions => ({
    onTagDropped: (tag) => dropped.set(minion.instanceId, tag),
  });
  // Chips hang above their tiles ("held", "guard off", "vs Spider-Man"), so a row that carries any reserves the room
  // for the tallest stack: it is measured on the tile width the row would have without it, then laid out below it.
  const roughArea: Rect = {
    x: rect.x + 10,
    y: villainAreaBottom + 8,
    width: rect.width - 20,
    height: Math.max(0, rect.y + rect.height - villainAreaBottom - 18),
  };
  const tileWidthAt = (rowHeight: number): number =>
    model.minions.length > 0 && rowHeight > 40
      ? (cardRow({ ...roughArea, height: rowHeight }, model.minions.length, { gap: 8, maxHeight: rowHeight })[0]
          ?.width ?? 80)
      : 80;
  const { room: chipRoom, maxRows: chipRows } = settleChipRoom(model.minions, roughArea.height, tileWidthAt);
  const minionTop = villainAreaBottom + Math.max(8, chipRoom);
  const minionArea: Rect = {
    x: rect.x + 10,
    y: minionTop,
    width: rect.width - 20,
    height: Math.max(0, rect.y + rect.height - minionTop - 10),
  };
  if (beside) beside = { ...beside, y: beside.y + chipRoom, height: Math.max(0, beside.height - chipRoom) };
  if (beside && model.minions.length > 0) {
    // Beside the villain only when that gives bigger cards than the sliver under it (many minions crowd the narrow
    // space beside it, and the row under the villain is the full width).
    const sideSlots = cardRow(
      { ...beside, height: Math.min(beside.height, MINION_BESIDE_TILE_MAX) },
      model.minions.length,
      { gap: 8, align: "start" },
    );
    const belowSlots =
      minionArea.height > 40 ? cardRow(minionArea, model.minions.length, { gap: 8, maxHeight: minionArea.height }) : [];
    if (belowSlots.length === 0 || sideSlots[0]!.height > belowSlots[0]!.height) {
      model.minions.forEach((minion, index) => drawCharacter(ctx, sideSlots[index]!, minion, minionOptions(minion)));
      // After every tile, so a chip wider than its own tile is never covered by the next one.
      model.minions.forEach((minion, index) =>
        drawEngagedChip(ctx, sideSlots[index]!, minion, dropped.get(minion.instanceId), chipRows),
      );
      return;
    }
  }
  if (model.minions.length > 0 && minionArea.height > 40) {
    const slots = minionSlots(minionArea, model.minions.length, ctx.cardScale, 8, Math.max(0, chipRoom - 8));
    model.minions.forEach((minion, index) => drawCharacter(ctx, slots[index]!, minion, minionOptions(minion)));
    model.minions.forEach((minion, index) =>
      drawEngagedChip(ctx, slots[index]!, minion, dropped.get(minion.instanceId), chipRows),
    );
  }
}

/** How much of the zone further villains take when the active one is a side of the table. */
const ASIDE_VILLAINS_SHARE = 0.5;
/** The line over the attached cards. */
const ASIDE_CAPTION = 16;

/**
 * The enemies zone beside a villain drawn as a side: any further villains on top, then one grid of what is attached to
 * the active villain (as cards), the environments and the minions.
 */
function drawEnemiesAside(ctx: BoardDrawContext, rect: Rect, model: BoardModel): void {
  const { scene } = ctx;
  const active = model.villain;
  const others = model.villains.filter((villain) => villain.panel.instanceId !== active?.instanceId);
  let top = rect.y + 10;
  if (!active && others.length === 0) {
    const caption = textStyle(typeRole.label, surface.ink.hex, 0.7);
    scene.add.text(rect.x + 18, top, t("board.noVillain"), caption);
    top += 20;
  }
  if (others.length > 0) {
    const attached = active?.attachments.length ?? 0;
    const below = attached + model.environments.length + model.minions.length;
    const share = below > 0 ? ASIDE_VILLAINS_SHARE : 1;
    const band: Rect = { ...rect, height: Math.round(rect.height * share) };
    const rest: BoardModel = { ...model, villains: others, environments: [], minions: [] };
    const bottom = drawVillainPanels(ctx, band, rest)?.bottom ?? drawVillainRow(ctx, band, rest);
    top = bottom + 8;
  }

  const attachments = active?.attachments ?? [];
  if (attachments.length > 0 && active) {
    const caption = label(
      scene,
      rect.x + 10,
      top,
      t("board.side.attachedTo", { name: active.name }),
      typeRole.label,
      surface.ink.hex,
      ink.label,
    );
    fitText(caption, rect.width - 20, typeRole.label.size);
    top += ASIDE_CAPTION;
  }
  const count = attachments.length + model.environments.length + model.minions.length;
  if (count === 0) return;
  const rough: Rect = { x: rect.x + 10, y: top, width: rect.width - 20, height: rect.y + rect.height - top - 10 };
  // Room over the minions' tiles for their chips, measured on the tile width they would have without it.
  // Each row under the first leaves the chips' headroom too, on top of the column gap; a height short of `rough`'s is
  // the headroom being tried.
  const tileWidthAt = (height: number): number =>
    cardGrid({ ...rough, height }, count, 8, undefined, rough.height - height)[0]?.width ?? 80;
  const { room, maxRows } = settleChipRoom(model.minions, rough.height, tileWidthAt);
  const slots = cardGrid(
    { ...rough, y: rough.y + room, height: Math.max(40, rough.height - room) },
    count,
    8,
    undefined,
    Math.max(0, room - 8),
  );
  let next = 0;
  if (active)
    for (const attachment of attachments) drawAttachedCard(ctx, slots[next++]!, attachment, active.instanceId);
  for (const environment of model.environments) drawEnvironment(ctx, slots[next++]!, environment);
  const minionSlotsAt = slots.slice(next);
  const dropped = new Map<InstanceId, string>();
  model.minions.forEach((minion, index) =>
    drawCharacter(ctx, minionSlotsAt[index]!, minion, {
      onTagDropped: (tag) => dropped.set(minion.instanceId, tag),
    }),
  );
  model.minions.forEach((minion, index) =>
    drawEngagedChip(ctx, minionSlotsAt[index]!, minion, dropped.get(minion.instanceId), maxRows),
  );
}

/** A card attached to the villain, on the table in its own right: tapped, hovered and targeted like any other. */
function drawAttachedCard(
  ctx: BoardDrawContext,
  rect: Rect,
  attachment: CharacterPanel["attachments"][number],
  host: InstanceId,
): void {
  const { scene, controller } = ctx;
  const id = attachment.instanceId;
  const dim = dimAlpha(controller.selection, id) * (attachment.dormant ? ink.secondary : 1);
  ctx.frame.hitRects.set(id, rect);
  // A strip over the card's foot covers the picture's damage tag, so the strip says it and the picture goes untagged.
  const wordy = needsWords(ctx, attachment);
  const covered = wordy || attachment.tuckedCount > 0;
  const damage = attachmentChipDamageTag(attachment);
  const tagRoom = damage ? 50 : 0;
  drawAttachmentThumb(ctx, rect, attachment, dim, !covered);
  if (covered) strokeCardShape(scene.add.graphics().lineStyle(1.5, surface.paper.hex, dim), rect);
  if (!hasPicture(ctx, attachment)) {
    const name = scene.add
      .text(rect.x + 4, rect.y + 6, attachment.name, textStyle(typeRole.rowTitle, surface.ink.hex, dim))
      .setWordWrapWidth(rect.width - 8);
    fitWrapped(name, rect.width - 8, 3, typeRole.rowTitle.size);
  }
  let foot = rect.y + rect.height;
  let tucked: Rect | null = null;
  if (attachment.tuckedCount > 0) {
    foot -= FOOT_STRIP_HEIGHT;
    tucked = { x: rect.x, y: foot, width: rect.width, height: FOOT_STRIP_HEIGHT };
    drawFootStrip(scene, tucked, tuckedLine(attachment, false), "note", dim, wordy ? null : damage);
  }
  if (wordy) {
    const usable = isUsable(ctx, attachment);
    const words = `${usable ? "▶ " : ""}${chipText(ctx, attachment)}`;
    const height = Math.min(
      rect.height,
      Math.max(FOOT_STRIP_HEIGHT, measuredFootStripHeight(scene, words, rect.width, tagRoom)),
    );
    const tone = usable || isOwed(ctx, attachment) ? "ability" : "note";
    drawFootStrip(scene, { x: rect.x, y: foot - height, width: rect.width, height }, words, tone, dim, damage);
  }
  if (targetState(controller.selection, id) === "selected") {
    const ring = skin("card", "selected");
    scene.add
      .graphics()
      .lineStyle(ring.strokeWidth, ring.stroke, 1)
      .strokeRect(rect.x, rect.y, rect.width, rect.height);
  }
  drawStatusClearFlash(scene, rect, ctx.motion.statusClearFlash(id));
  makeAttachedTap(ctx, rect, id, host, () => controller.onCharacterTap(id));
  if (tucked) {
    const ids = attachment.tucked.map((card) => card.instanceId);
    openTucked(ctx, tucked, ids, id);
  }
}

/**
 * "VS SPIDER-MAN": who a minion is engaged with, hung over its top edge, drawn only when more than one seat plays
 * (`CharacterPanel.engagedName` is null otherwise). Words on ink, never a seat color alone.
 */
function drawEngagedChip(
  ctx: BoardDrawContext,
  rect: Rect,
  minion: CharacterPanel,
  tag?: string,
  maxRows = Infinity,
): void {
  // A character a card holds (Thunderbolt Backup's minion, M.O.D.O.K.'s hostage) is engaged with nobody. Its chip says
  // "held" or "captive" and stays inside its own tile's width, so it is never mistaken for the neighbor's; the holder's
  // name is in Inspect. The caution bar the board uses for "something is under or on this" marks it, never color alone.
  // More rows when a tile has no room for them under its art: a keyword that is off while held ("guard off", dimmed),
  // and the keyword tag the stat badges left no strip for ("villainous", on a hero in play as a minion). The whole stack
  // sits above the tile (`view/engaged-chips.ts`: the row reserved the headroom), and a bounded row wraps, never cut.
  // The keyword tag is one word or two ("villainous"): it may be wider than a small tile, centered over it, rather
  // than broken or cut.
  // With the stack held to its primary chip (a short zone), the keyword tag only rides on a tile that has no chip of its
  // own: a second row would run past the headroom the row reserved.
  const own = engagedChipRows(minion, maxRows, rect.width);
  const keepsTag = maxRows === Infinity || own.length < maxRows;
  const rows = [
    ...own.map((row, index) => ({ ...row, alpha: index === 0 ? 1 : ink.meta + 0.3 })),
    ...(tag && keepsTag ? [{ words: tag, bounded: false, bar: 0, alpha: 1 }] : []),
  ];
  const { scene } = ctx;
  let bottom = rect.y - CHIP_GAP;
  for (let index = rows.length - 1; index >= 0; index -= 1) {
    const row = rows[index]!;
    const text = label(scene, 0, 0, row.words, typeRole.label, surface.paper.hex, row.alpha);
    // A small tile gets an engaged chip wider than itself (centered over it) rather than a clipped name; the rows that
    // say something about this tile never leave it.
    const room = row.bounded ? rect.width - 4 - row.bar - CHIP_TEXT_PAD : Math.max(88, rect.width - 14);
    // A bounded row stays on one line when it fits whole once the font has stepped down and the tracking is off; only
    // then does it wrap onto a second line (`chipLinesFor` reserved the same).
    const whole = text.text;
    fitTight(text, room, typeRole.label.size);
    if (row.bounded && text.text !== whole) {
      text.setText(whole).setLetterSpacing(typeRole.label.letterSpacing).setFontSize(typeRole.label.size);
      fitWrapped(text, room, CHIP_MAX_LINES, typeRole.label.size);
    }
    const height = Math.ceil(text.height) + CHIP_PAD;
    const width = row.bounded ? rect.width - 4 : Math.ceil(text.width) + 10;
    const chip: Rect = {
      x: rect.x + (row.bounded ? 2 : Math.min(2, (rect.width - width) / 2)),
      y: bottom - height,
      width,
      height,
    };
    bottom = chip.y - CHIP_GAP;
    const g = scene.add.graphics();
    g.fillStyle(surface.ink.hex, 1).fillRect(chip.x, chip.y, chip.width, chip.height);
    g.lineStyle(1, surface.paper.hex, 0.6).strokeRect(chip.x, chip.y, chip.width, chip.height);
    if (row.bar > 0) g.fillStyle(signal.caution.hex, row.alpha).fillRect(chip.x, chip.y, row.bar, chip.height);
    // The chip's own fill goes under its text: the text was created first, so it is raised above the fill.
    scene.children.bringToTop(text);
    text.setPosition(chip.x + CHIP_TEXT_PAD / 2 + row.bar, chip.y + (chip.height - text.height) / 2);
  }
}

/** The room a minion row needs under the villain band before the band is allowed to grow into it. */
const MINION_ROW_RESERVE = 8 + 118;
/** The least width beside the villain worth seating minions in: one card at the band's height. */
const MINION_BESIDE_MIN_WIDTH = 90;
/** How tall the single villain's panel may grow on a long table; past this the card stops being a panel and starts being the whole band. */
const VILLAIN_PANEL_MAX_HEIGHT = 260;
/** The same ceiling for the multi-villain compact row. */
const VILLAIN_ROW_MAX_HEIGHT = 220;

/**
 * How tall the villain band gets. The fixed 128px was drawn for a 1440×900 table; an ultrawide's 285px enemies
 * zone held it and 150px of nothing, with the villain's card a thumbnail (owner, 2026-09-21: "the villain ... could
 * be a different kind of view on desktop, especially ultrawides, so you can see their card content better"). On a
 * long table the band now takes a share of the zone's height, leaving a minion row's worth of room under it only
 * when there are minions to seat there, and never past `max`. The phone's tabbed board keeps the fixed height: its
 * enemies tab is a list, not a table.
 */
function villainBandHeight(
  ctx: BoardDrawContext,
  rect: Rect,
  model: BoardModel,
  unsqueezed: number,
  max: number,
  floor: number,
  below = 0,
  growTabbed = false,
): number {
  // A short zone gives the band's height back before the minion row loses its own (`view/enemies-band.ts`).
  const base = bandHeightWithMinions(rect.height, unsqueezed, floor, model.minions.length);
  if (ctx.tabbed && !growTabbed) return base;
  const reserve = model.minions.length > 0 ? MINION_ROW_RESERVE : 0;
  const share = Math.round(rect.height * (model.minions.length > 0 ? 0.5 : 0.75));
  return Math.max(base, Math.min(share, rect.height - 20 - reserve - below, max));
}

/** One villain in play: the full-size panel, with any environment beside it. Returns the band's bottom edge. */
function drawSingleVillain(
  ctx: BoardDrawContext,
  rect: Rect,
  model: BoardModel,
): { readonly bottom: number; readonly minionsBeside: Rect | null } {
  // The wide panel's stats and HP plate are laid out for its full height, so this band never gives any back.
  const villainHeight = villainBandHeight(ctx, rect, model, 128, VILLAIN_PANEL_MAX_HEIGHT, 128);
  // Wide enough for the card at the panel's full height *and* the text column beside it (`drawCharacter`'s own
  // "wide" shape), so a taller panel shows a bigger card rather than the same card with more paper around it.
  const villainWidth = Math.min(
    rect.width - 20,
    Math.max(280, Math.round((villainHeight - 6) * CARD_ASPECT) + PANEL_TEXT_MIN_WIDTH + PANEL_TEXT_INSETS + 60),
  );
  const villainRect: Rect = { x: rect.x + 10, y: rect.y + 10, width: villainWidth, height: villainHeight };
  // No panel when no villain is in play (Shadow Labyrinth, chosen villain gone from the game): the band stays, empty.
  if (model.villain) drawCharacter(ctx, villainRect, model.villain);
  else {
    // A short caption so the empty band reads as a state, not a board that failed to draw.
    ctx.scene.add
      .text(villainRect.x + 8, villainRect.y + 8, t("board.noVillain"), textStyle(typeRole.label, surface.ink.hex, 0.7))
      .setOrigin(0, 0);
  }

  // The environment sits beside the villain, in the space to the right of its panel. It belongs next to him
  // rather than down with the minions because in the one scenario that has one it *is* the villain's health bar:
  // Norman Osborn cannot be damaged, and the infamy counters on Criminal Enterprise are what you are actually
  // reducing when you attack him.
  const envLeft = villainRect.x + villainRect.width + 10;
  const envRoom = rect.x + rect.width - 10 - envLeft;
  // Tiles are laid out wider than a card's own 2.5:3.5, unlike every other tile on the table: at card proportions a
  // 128px-tall tile is 91px wide, and "2 MADNESS" does not fit in that. Environments that do not fit in one row wrap
  // into more rows and shrink (`view/environment-layout.ts`); none is ever left undrawn.
  if (model.environments.length > 0 && envRoom >= ENVIRONMENT_MIN_WIDTH) {
    // A phone held sideways has no readable row under the band, so its minions sit beside the environments: there the
    // tiles keep to their minimum width and leave the rest to the minions (issue #635).
    const rowUnder = rect.y + rect.height - (villainRect.y + villainRect.height + 8) - 10;
    const tileRoom =
      ctx.smallScreen && model.minions.length > 0 && rowUnder < MINION_ROW_MIN_HEIGHT
        ? Math.min(envRoom, environmentRowWidth(model.environments.length))
        : envRoom;
    const room: Rect = { x: envLeft, y: villainRect.y, width: tileRoom, height: villainRect.height };
    const slots = environmentSlots(room, model.environments.length);
    model.environments.forEach((environment, index) => drawEnvironment(ctx, slots[index]!, environment));
    // The space right of the environments is the full zone's height: minions (a held one, Thunderbolt Backup's) take it
    // when that gives bigger tiles than the row under the band (`drawEnemies` compares the two). The phone held sideways
    // too (issue #635): its Enemies tab is barely taller than the band, so the row under it was too short to draw at all.
    const free = model.minions.length > 0 ? minionRoomBesideEnvironments(rect, slots, MINION_BESIDE_MIN_WIDTH) : null;
    return { bottom: villainRect.y + villainRect.height, minionsBeside: free };
  }
  // No room beside the villain (the phone's enemies tab gives the panel the whole width): the environments sit in a
  // strip right under it, so MaGog's crowds and their ratings counters are on the table here too.
  if (model.environments.length > 0) {
    return { bottom: drawEnvironmentStrip(ctx, rect, villainRect, model), minionsBeside: null };
  }
  const bottom = villainRect.y + villainRect.height;
  const roomBelow = rect.y + rect.height - (bottom + 8) - 10;
  const besideRoom: Rect = { x: envLeft, y: villainRect.y, width: envRoom, height: villainRect.height };
  const useBeside =
    model.minions.length > 0 &&
    !ctx.tabbed &&
    roomBelow < MINION_ROW_MIN_HEIGHT &&
    besideRoom.width >= MINION_BESIDE_MIN_WIDTH;
  return { bottom, minionsBeside: useBeside ? besideRoom : null };
}

/**
 * Environments under the villain band, on the phone's Enemies tab (`environmentStripLayout`): in rows while every row
 * fits the zone at a full tile's height (and leaves seated minions a readable row, issue #635), else in one row that
 * scrolls sideways (issue #1310), the way the play area does. Returns the strip's bottom edge.
 */
function drawEnvironmentStrip(ctx: BoardDrawContext, rect: Rect, villainRect: Rect, model: BoardModel): number {
  const { scene } = ctx;
  const width = rect.width - 20;
  const top = villainRect.y + villainRect.height;
  const area: Rect = { x: rect.x + 10, y: top, width, height: 0 };
  // Made first, so the tiles drawn after it keep their own presses: a drag that starts between them still scrolls.
  const dragSurface = scene.add.zone(area.x, top, width, 0).setOrigin(0, 0);
  const strip = environmentStripLayout(
    area,
    width,
    rect.y + rect.height - top,
    model.environments.length,
    model.minions.length,
    MINION_ROW_MIN_HEIGHT,
  );
  const { slots } = strip;
  const last = slots[slots.length - 1];
  const bottom = last ? last.y + last.height : top;
  const ids = model.environments.map((environment) => environment.instanceId);
  const scroll = ctx.environmentScroll;
  const selection = ctx.controller.selection;
  const inner: Rect = { ...area, height: bottom - top + ENVIRONMENT_GAP };
  scroll.settle(
    inner,
    strip.scrolls ? ids : [],
    strip.scrolls ? slots : [],
    ctx.focusedCard,
    selection.kind === "targeting" ? selection.action.targets : null,
  );
  if (!strip.scrolls) {
    dragSurface.destroy();
    model.environments.forEach((environment, index) => drawEnvironment(ctx, slots[index]!, environment));
    return bottom;
  }
  const { row } = scroll;
  dragSurface.setSize(inner.width, inner.height).setInteractive();
  bindDragSurface(scene, dragSurface, row.drag);

  // As the play area's scrolling row (`drawPlayArea`): every tap target a tile registers scrolls the strip on a
  // sideways drag, the tiles move as one masked strip, and a tile answers a tap only while it is wholly in view.
  const drawnAt = row.scrollX;
  const registered: { readonly id: InstanceId; readonly rect: Rect }[] = [];
  const rowCtx: BoardDrawContext = {
    ...ctx,
    makeTapTarget: (target, id, onTap, _drag, onHover, _clip, modeTap, host) => {
      registered.push({ id, rect: target });
      ctx.makeTapTarget(target, id, onTap, row.drag, onHover, undefined, modeTap, host);
    },
  };
  const before = scene.children.list.length;
  const hoverSpots = rowHoverSpots(ctx.frame, ids);
  model.environments.forEach((environment, index) => {
    const slot = slots[index]!;
    drawEnvironment(rowCtx, { ...slot, x: slot.x - drawnAt }, environment);
  });
  const container = scene.add.container(0, 0);
  const drawn = scene.children.list.slice(before, -1);
  if (drawn.length > 0) container.add(drawn);
  const clip: Rect = { x: inner.x - 3, y: inner.y, width: inner.width + 6, height: inner.height };
  const mask = scene.make.graphics({}, false);
  mask.fillStyle(0xffffff).fillRect(clip.x, clip.y, clip.width, clip.height);
  ctx.frame.masks.push(mask);
  setMask(container, mask, "world");

  const moveSpots = hoverSpots(inner);
  const place = (scrollX: number): void => {
    const shift = drawnAt - scrollX;
    moveSpots(shift);
    ids.forEach((id, index) => {
      const slot = slots[index]!;
      const slice = sliceWithin({ ...slot, x: slot.x - scrollX }, inner);
      if (slice) ctx.frame.hitRects.set(id, slice);
      else ctx.frame.hitRects.delete(id);
    });
    for (const { id, rect: target } of registered) {
      const key = focusKey({ kind: "card", instanceId: id });
      const slice = sliceWithin({ ...target, x: target.x + shift }, inner);
      if (slice) ctx.frame.focusRects.set(key, slice);
      else ctx.frame.focusRects.delete(key);
    }
    clipToViewport([container], clip);
  };
  place(drawnAt);
  const hint = drawRowScrollHint(ctx, row, inner, drawnAt, "environmentChevron");
  row.attach((scrollX) => {
    container.setX(drawnAt - scrollX);
    place(scrollX);
    hint(scrollX);
    ctx.onRegionScroll();
  });
  return bottom;
}

/**
 * The hover spots a scrolling row's cards add beside their own rects (an attachment's picture or strip): found by what
 * the draw between the two calls added, then moved with the row, or dropped while scrolled out of view.
 */
function rowHoverSpots(frame: BoardFrame, own: readonly InstanceId[]): (inner: Rect) => (shift: number) => void {
  const before = new Set(frame.hitRects.keys());
  return (inner) => {
    const spots = [...frame.hitRects].filter(([id]) => !before.has(id) && !own.includes(id));
    return (shift) => {
      for (const [id, rect] of spots) {
        const slice = sliceWithin({ ...rect, x: rect.x + shift }, inner);
        if (slice) frame.hitRects.set(id, slice);
        else frame.hitRects.delete(id);
      }
    };
  };
}

/** The markers a villain among several carries as words (`drawCompactVillain` draws the same ones). */
export function villainLeadChips(villain: VillainPanel): LeadChip[] {
  const chips: LeadChip[] = [];
  if (villain.active) chips.push({ words: t("board.chip.active"), fill: signal.heal.hex, color: surface.paper.hex });
  if (villain.activationOrder !== null)
    chips.push({
      words: t("board.chip.order", { order: villain.activationOrder }),
      fill: surface.ink.hex,
      color: surface.paper.hex,
    });
  if (villain.areaLabel)
    chips.push({ words: villain.areaLabel.toUpperCase(), fill: surface.ink.hex, color: surface.paper.hex });
  return chips;
}

/**
 * Two or three villains as full panels side by side (`view/villain-panel-layout.ts`), each drawn exactly as a lone
 * villain is, with any environment as a card-sized tile beside them. Null when they would not fit at a readable size
 * (or on a small screen): the caller draws the compact tile row instead.
 */
function drawVillainPanels(
  ctx: BoardDrawContext,
  rect: Rect,
  model: BoardModel,
): { readonly bottom: number; readonly minionsBeside: Rect | null } | null {
  if (ctx.smallScreen) return null;
  const height = villainBandHeight(ctx, rect, model, 128, VILLAIN_PANEL_MAX_HEIGHT, 128);
  const envCount = model.environments.length;
  const band: Rect = { x: rect.x + 10, y: rect.y + 10, width: rect.width - 20, height };
  const reserve = envCount === 0 ? 0 : envCount === 1 ? 160 : 330;
  const plan = villainPanelPlan(band, model.villains.length, height, reserve);
  if (!plan) return null;
  const envLeft = plan.right + 10;
  const envRoom = rect.x + rect.width - 10 - envLeft;
  if (envCount > 0 && envRoom < ENVIRONMENT_MIN_WIDTH) return null;

  model.villains.forEach((villain, index) => {
    const slot = plan.slots[index]!;
    if (villain.defeated) {
      ctx.frame.hitRects.set(villain.panel.instanceId, slot);
      drawDefeatedVillainSlot(ctx.scene, slot, villain.panel.name);
      ctx.makeTapTarget(slot, villain.panel.instanceId, () => ctx.inspect(villain.panel.instanceId));
      return;
    }
    drawCharacter(ctx, slot, villain.panel, { shape: "wide", leadChips: villainLeadChips(villain) });
  });
  const bottom = band.y + plan.tileHeight;
  if (envCount > 0) {
    const slots = environmentSlots({ x: envLeft, y: band.y, width: envRoom, height: plan.tileHeight }, envCount);
    model.environments.forEach((environment, index) => drawEnvironment(ctx, slots[index]!, environment));
    const free = model.minions.length > 0 ? minionRoomBesideEnvironments(rect, slots, MINION_BESIDE_MIN_WIDTH) : null;
    return { bottom, minionsBeside: free };
  }
  const roomBelow = rect.y + rect.height - (bottom + 8) - 10;
  const besideRoom: Rect = { x: envLeft, y: band.y, width: envRoom, height: plan.tileHeight };
  const useBeside = model.minions.length > 0 && roomBelow < MINION_ROW_MIN_HEIGHT && envRoom >= MINION_BESIDE_MIN_WIDTH;
  return { bottom, minionsBeside: useBeside ? besideRoom : null };
}

/**
 * More than one villain in play (The Wrecking Crew's Breakout): a row of compact panels, wrapping into more than
 * one row rather than shrinking below `villainRowSlots`' floor. An environment (no multi-villain scenario has one
 * today) goes in its own strip under the row — there's no "beside" once the row already spans the band.
 * Returns the whole band's bottom edge, environment strip included.
 */
function drawVillainRow(ctx: BoardDrawContext, rect: Rect, model: BoardModel): number {
  // The environment strip under the row (as many rows of tiles as it takes to draw them all) is part of what the
  // band's height has to leave room for, or on a short table it runs out of the zone.
  const stripRoom =
    model.environments.length > 0
      ? environmentStripRoom({ x: rect.x + 10, y: 0 }, rect.width - 20, model.environments.length)
      : null;
  const stripHeight = stripRoom ? stripRoom.height + 8 : 0;
  // Card size grows the row with everything else on the table (the zone is already that much taller).
  const scale = Math.max(1, ctx.cardScale);
  const unsqueezed = Math.min(Math.round(128 * scale), Math.max(64, Math.round(rect.height * 0.42)));
  // A phone's Enemies tab is as tall as the table scrolls, and villains alone fill it (no blank panel to scroll into).
  const fillsTab = ctx.tabbed && scale > 1 && model.minions.length === 0;
  const bandHeight = fillsTab
    ? Math.max(56, rect.height - 20 - stripHeight)
    : villainBandHeight(
        ctx,
        rect,
        model,
        Math.max(56, Math.min(unsqueezed, rect.height - 20 - stripHeight)),
        Math.round(VILLAIN_ROW_MAX_HEIGHT * scale),
        56,
        stripHeight,
        scale > 1,
      );
  // Rows that would be shorter than a tile needs to hold its scan and its words grow into the room under the band,
  // never past what a minion row (when there is one) and the environment strip need.
  const reserve = model.minions.length > 0 ? MINION_ROW_RESERVE : 0;
  const room = Math.max(bandHeight, rect.height - 20 - reserve - stripHeight);
  const plan = villainRowPlan(rect.width - 20, model.villains.length, bandHeight, room);
  const bandRect: Rect = { x: rect.x + 10, y: rect.y + 10, width: rect.width - 20, height: plan.height };
  const slots = villainRowSlotsFor(bandRect, model.villains.length, plan);
  model.villains.forEach((villain, index) => {
    const slot = slots[index];
    if (slot) drawCompactVillain(ctx, slot, villain);
  });
  let bottom = bandRect.y + bandRect.height;

  if (model.environments.length > 0) {
    // Tiles wrap into more rows under the row of villains rather than ever being dropped (`environmentStripRoom`).
    const room: Rect = { ...stripRoom!, y: bottom + 8 };
    const slots = environmentSlots(room, model.environments.length);
    model.environments.forEach((environment, index) => drawEnvironment(ctx, slots[index]!, environment));
    bottom = room.y + room.height;
  }
  return bottom;
}

/** A small word chip (ACTIVE, ORDER 3, VS SPIDER-MAN) in `fill`; returns its width. Words, never a color alone. */
function drawTileChip(
  scene: Phaser.Scene,
  at: { readonly x: number; readonly y: number },
  words: string,
  maxWidth: number,
  fill: number,
  textColor: number,
  dim: number,
): number {
  const text = label(scene, 0, 0, words, typeRole.label, textColor, dim);
  text.setFontSize(9).setLetterSpacing(0.6);
  fitTight(text, maxWidth - 8, 9);
  const width = Math.min(maxWidth, Math.ceil(text.width) + 8);
  const g = scene.add.graphics();
  g.fillStyle(fill, dim).fillRect(at.x, at.y, width, 14);
  scene.children.bringToTop(text);
  text.setPosition(at.x + (width - text.width) / 2, at.y + (14 - text.height) / 2);
  return width;
}

/**
 * One villain's compact tile, art first (`view/villain-tile-layout.ts` decides the shape and the rects): the scan, the
 * name and stage wrapped whole, ATK/SCH as plain numbers, a thin HP bar, and — the design's rule that a status can
 * never be color alone — explicit "ACTIVE", "ORDER n" and "VS <player>" chips rather than a highlight border, and a
 * struck "DEFEATED" slot rather than just a dimmed one.
 *
 * Registered as a tap target and hit rect exactly like any other card (`ctx.makeTapTarget`/`ctx.frame.hitRects`),
 * so targeting a non-active villain with a basic attack, keyboard/gamepad focus order, and long-press Inspect all
 * just work the way they already do for the single-villain panel — nothing about *how* a card answers a tap changes
 * here, only how it's drawn.
 */
function drawCompactVillain(ctx: BoardDrawContext, rect: Rect, villain: VillainPanel): void {
  const { scene, controller } = ctx;
  const panel = villain.panel;
  ctx.frame.hitRects.set(panel.instanceId, rect);

  if (villain.defeated) {
    drawDefeatedVillainSlot(scene, rect, panel.name);
    ctx.makeTapTarget(rect, panel.instanceId, () => ctx.inspect(panel.instanceId));
    return;
  }

  const dim = dimAlpha(controller.selection, panel.instanceId);
  const g = scene.add.graphics();
  paintPanel(g, rect, "card", targetState(controller.selection, panel.instanceId));

  const tile = villainTileLayout(rect);
  if (tile.art) {
    const frame = scene.add.graphics();
    fillCardShape(frame.fillStyle(surface.parchment.hex, dim), tile.art);
    drawArt(scene, ctx.art.request(scene, panel.art), tile.art, { fit: "cover", alpha: dim });
    strokeCardShape(frame.lineStyle(1, surface.ink.hex, dim), tile.art);
  }

  const textLeft = tile.text.x;
  const textWidth = tile.text.width;
  const bottom = tile.hpLine.y - 1;
  let top = tile.text.y;
  const nameText = scene.add
    .text(textLeft, top, panel.name, textStyle(typeRole.rowTitle, surface.ink.hex, dim))
    .setWordWrapWidth(textWidth);
  // The name wraps onto a second line (stepping the font down first) rather than ending in an ellipsis.
  fitWrapped(nameText, textWidth, 2, typeRole.rowTitle.size);
  top += Math.max(14, Math.ceil(nameText.height) + 1);

  // "VILLAIN · STAGE II" is wrapped, never cut to "VILLAIN · ST…": the stage is the part the player is reading.
  if (bottom - top >= 24) {
    const subtitle = label(
      scene,
      textLeft,
      top,
      bindStageWords(panel.subtitle),
      typeRole.label,
      surface.ink.hex,
      ink.label * dim,
    );
    fitWrapped(subtitle, textWidth, 2, typeRole.label.size);
    top += Math.max(12, Math.ceil(subtitle.height) + 1);
  }

  // The markers the design calls out as text, never color alone: a pulsing ring or a tinted border reads fine for
  // sighted players but says nothing to anyone relying on shape or a screen reader. They wrap onto a second row.
  const chips: { readonly words: string; readonly fill: number; readonly color: number }[] = [];
  if (villain.active) chips.push({ words: t("board.chip.active"), fill: signal.heal.hex, color: surface.paper.hex });
  if (villain.activationOrder !== null)
    chips.push({
      words: t("board.chip.order", { order: villain.activationOrder }),
      fill: surface.ink.hex,
      color: surface.paper.hex,
    });
  if (villain.areaLabel)
    chips.push({ words: villain.areaLabel.toUpperCase(), fill: surface.ink.hex, color: surface.paper.hex });
  let chipX = textLeft;
  let chipsDrawn = 0;
  for (const chip of chips) {
    if (top + 14 > bottom) break;
    const wanted = Math.ceil(chip.words.length * 6.4) + 8;
    if (chipX > textLeft && chipX + wanted > textLeft + textWidth) {
      chipX = textLeft;
      top += 17;
      if (top + 14 > bottom) break;
    }
    const width = drawTileChip(
      scene,
      { x: chipX, y: top },
      chip.words,
      textLeft + textWidth - chipX,
      chip.fill,
      chip.color,
      dim,
    );
    chipX += width + 4;
    chipsDrawn += 1;
  }
  if (chipsDrawn > 0) top += 17;

  // A narrow column stacks the numbers ("ATK 2" over "SCH 2") instead of cutting the second one.
  const stats = panel.stats.filter((tile) => tile.label !== "HP").map((tile) => `${tile.label} ${tile.value}`);
  if (stats.length > 0 && bottom - top >= 12) {
    const stacked = textWidth < 120;
    const statText = label(
      scene,
      textLeft,
      top,
      stats.join(stacked ? "\n" : "  "),
      typeRole.label,
      surface.ink.hex,
      ink.body * dim,
    );
    fitWrapped(statText, textWidth, stacked ? stats.length : 1, typeRole.label.size);
    // The note below starts under these lines, not on top of them.
    top += Math.max(12, Math.ceil(statText.height) + 2);
  }

  // Statuses and attachments (War stunned, with a Golden Horse): the compact tile's wrapped form of what the
  // single-villain panel draws as chips, in whatever room is left above the HP line; Inspect has the rest.
  // An attachment with nothing to say is a picture on the scan instead (#1655).
  const onScan = tile.art ? drawTileAttachments(ctx, tile.art, panel, dim) : null;
  const note = compactVillainNote(panel, onScan?.worded);
  const noteRoom = bottom - top;
  if (note && noteRoom >= 11) {
    const noteText = label(scene, textLeft, top, note, typeRole.label, surface.ink.hex, ink.body * dim);
    fitWrapped(noteText, textWidth, Math.max(1, Math.min(3, Math.floor(noteRoom / 11))), typeRole.label.size);
  }

  // A thin HP bar pinned to the foot, the compact panel's stand-in for the full panel's `McHpPlate`.
  if (panel.hp) {
    const barRect = tile.bar;
    const ratio = hpRatio(panel.hp.current, panel.hp.max);
    const bar = scene.add.graphics();
    const radius = plateRadius(barRect);
    fillPlate(bar.fillStyle(surface.parchment.hex, dim), barRect, radius);
    // `signal.heal` fills proportional to *remaining* HP, matching `McHpPlate`'s own meter — the same "how much is
    // left" reading, just in a strip thin enough to fit a compact panel's foot.
    const filled = barRect.width * ratio;
    if (filled > 0)
      fillPlate(bar.fillStyle(signal.heal.hex, dim), { ...barRect, width: filled }, Math.min(radius, filled / 2));
    strokePlate(bar.lineStyle(1.5, surface.ink.hex, dim), barRect, radius);
    scene.add
      .text(
        tile.hpLine.x + tile.hpLine.width,
        tile.hpLine.y + tile.hpLine.height,
        hpFraction(panel.hp.current, panel.hp.max),
        { ...textStyle(typeRole.label, surface.ink.hex, dim), fontSize: "10px" },
      )
      .setOrigin(1, 1);
  }

  ctx.makeTapTarget(rect, panel.instanceId, () => controller.onCharacterTap(panel.instanceId));
  onScan?.register();
}

/**
 * A defeated villain's slot: an ink tile hatched in Hero Red, its name struck through, "DEFEATED" stamped across —
 * the same treatment `drawEliminatedSeat` gives a fallen hero, so the table has one visual language for "still
 * shown, no longer active" rather than two. Still tappable (Inspect), so its stage and text stay readable.
 */
function drawDefeatedVillainSlot(scene: Phaser.Scene, rect: Rect, name: string): void {
  const rg = scene.add.graphics();
  rg.fillStyle(surface.ink.hex, 1).fillRect(rect.x, rect.y, rect.width, rect.height);
  hatchRect(rg, rect, accent.heroRed.hex, 0.3, 10, 3);
  rg.lineStyle(2, accent.heroRed.hex, 1).strokeRect(rect.x, rect.y, rect.width, rect.height);

  const label_ = scene.add
    .text(rect.x + 5, rect.y + 5, name, textStyle(typeRole.rowTitle, surface.paper.hex, 0.6))
    .setWordWrapWidth(rect.width - 10)
    .setMaxLines(2);
  fitText(label_, rect.width - 10, typeRole.rowTitle.size);
  rg.lineStyle(2, surface.paper.hex, 0.8).lineBetween(
    label_.x - 1,
    label_.y + label_.height / 2,
    label_.x + label_.width + 1,
    label_.y + label_.height / 2,
  );

  const stamp = scene.add
    .text(rect.x + rect.width / 2, rect.y + rect.height - 14, t("board.chip.defeated"), {
      ...textStyle(typeRole.label, accent.heroRed.hex),
      stroke: cssOf(surface.ink.hex),
      strokeThickness: 2,
      fontSize: "10px",
    })
    .setOrigin(0.5)
    .setLetterSpacing(1);
  fitText(stamp, rect.width - 8, 10);
}

/** "0/1" for a counter its card caps, else the bare count. */
const counterFraction = (counter: { readonly count: number; readonly limit?: number }): string =>
  counter.limit === undefined ? String(counter.count) : `${counter.count}/${counter.limit}`;

type EnvironmentCounter = EnvironmentPanel["counters"][number];
/**
 * The threat line ("3/4 THREAT", Alert Level; issue 182) is the number a player watches to stay alive, so its count
 * keeps the full stat size where other "0/1" counts step down.
 */
const isThreatChip = (counter: EnvironmentCounter): boolean => counter.name === "threat";
/** A line that loses the game when reached is striped red, and wider; every other counter keeps the caution stripe. */
const chipStripe = (counter: EnvironmentCounter): number => (counter.danger ? accent.heroRed.hex : signal.caution.hex);
const chipStripeWidth = (counter: EnvironmentCounter): number => (counter.danger ? 5 : 3);

/**
 * One environment card: its scan, its name, and its counters.
 *
 * The counters are the loud part. "If there are no infamy counters here, flip Norman Osborn" makes them the
 * scenario's only visible progress, and a player attacking a villain who takes no damage needs to see the number
 * that *is* moving — otherwise the attack looks like it did nothing at all.
 */
function drawEnvironment(ctx: BoardDrawContext, rect: Rect, environment: EnvironmentPanel): void {
  const { scene } = ctx;
  const g = scene.add.graphics();
  paintCardPanel(g, rect, targetState(ctx.controller.selection, environment.instanceId));
  const dim = dimAlpha(ctx.controller.selection, environment.instanceId);
  ctx.frame.hitRects.set(environment.instanceId, rect);

  const inner: Rect = { x: rect.x + 3, y: rect.y + 3, width: rect.width - 6, height: rect.height - 6 };
  const drawn = drawArt(scene, ctx.art.request(scene, environment.art), inner, { fit: "cover", alpha: dim }) !== null;
  if (isCompactEnvironment(rect)) {
    const layout = drawCompactEnvironmentText(ctx, rect, environment, drawn, dim);
    ctx.makeTapTarget(rect, environment.instanceId, () => ctx.controller.onCharacterTap(environment.instanceId));
    const top = layout.title.y + layout.title.height + 3;
    const bottom = (layout.counters[0]?.y ?? rect.y + rect.height - 3) - 3;
    const band: Rect = { x: inner.x, y: top, width: inner.width, height: bottom - top };
    // Tucked cards and attachments on a short tile: each gets its own part of the band, inside the tile, so neither
    // covers the other's taps or runs off the tile (and out of a scrolling strip's mask).
    const rooms = compactTuckedAndAttachedRooms(band, inner, environment.tuckedCount, environment.attachments.length);
    layOutEnvironmentAttachments(ctx, rooms.attachments, environment, dim).draw();
    drawTuckedFan(ctx, rooms.fan, environment, dim);
    return;
  }

  // Over the art, so the name stays readable whether or not a scan loaded. A name that does not fit one row wraps to
  // a second (stepping the font down first) and the band grows to hold it, never "SAVE THE SCH…".
  const onArt = drawn ? surface.paper.hex : surface.ink.hex;
  const nameText = scene.add
    .text(inner.x + 6, inner.y + 3, environment.name, textStyle(typeRole.rowTitle, onArt, dim))
    .setWordWrapWidth(inner.width - 12);
  fitWrapped(nameText, inner.width - 12, 2, typeRole.rowTitle.size);
  // The subtitle carries the tile's damage ("ENVIRONMENT · 1/9 DAMAGE"), so it wraps to a second line and the band grows
  // to hold it, never "1/9 DA…".
  const subtitleText = label(
    scene,
    inner.x + 6,
    inner.y + 3 + Math.ceil(nameText.height),
    environment.subtitle,
    typeRole.label,
    onArt,
    ink.label * dim,
  );
  fitWrapped(subtitleText, inner.width - 12, 2, typeRole.label.size);
  // Each counter kind as its own chip along the bottom: the number big, the kind spelled out beside it, so
  // "4 INFAMY" never has to be inferred from a color or a pip count.
  const chipHeight = 24;
  const counterCount = Math.min(environment.counters.length, 2);
  const countersTop =
    counterCount > 0
      ? inner.y + inner.height - 4 - counterCount * chipHeight - (counterCount - 1) * 3
      : inner.y + inner.height - 22;
  // A short tile with counter chips keeps the subtitle to one line rather than letting the chips paint over it.
  if (subtitleText.y + subtitleText.height > countersTop - 4) {
    fitWrapped(subtitleText, inner.width - 12, 1, typeRole.label.size);
  }
  const titleBox: Rect = {
    x: inner.x,
    y: inner.y,
    width: inner.width,
    height: Math.max(30, Math.ceil(nameText.height) + 3 + Math.max(14, Math.ceil(subtitleText.height) + 2)),
  };
  if (drawn) {
    const wash = scene.add.graphics();
    wash.fillStyle(surface.ink.hex, dim).fillRect(titleBox.x, titleBox.y, titleBox.width, titleBox.height);
    scene.children.bringToTop(nameText);
    scene.children.bringToTop(subtitleText);
  }

  // The cards attached to it (Upgraded Drones) take the band over the counter chips first: an attachment's ability is
  // only reachable through its strip, so the environment's own ability line and the tucked fan get what is left.
  const bandTop = titleBox.y + titleBox.height + 4;
  const attached = layOutEnvironmentAttachments(
    ctx,
    { x: inner.x, y: bandTop, width: inner.width, height: countersTop - 4 - bandTop },
    environment,
    dim,
  );
  const stripsTop = attached.top ?? countersTop;

  // A printed Hero/Alter-Ego Action or resource ability on the environment itself (Library Labyrinth's "This
  // way?"), the same `▶` affordance a character panel's own foot strip gives its usable ability — drawn only
  // where it fits between the title band and the counter chips.
  const abilityLine = ctx.controller.abilityLine(environment.instanceId);
  const abilityTop = bandTop;
  const wrappedHeight = abilityLine ? footStripLayout(abilityLine, inner.width).height : FOOT_STRIP_HEIGHT;
  const abilityHeight = abilityTop + wrappedHeight <= stripsTop - 4 ? wrappedHeight : FOOT_STRIP_HEIGHT;
  if (abilityLine && abilityTop + abilityHeight <= stripsTop - 4) {
    drawFootStrip(
      scene,
      { x: inner.x, y: abilityTop, width: inner.width, height: abilityHeight },
      abilityLine,
      "ability",
      dim,
    );
  }

  environment.counters.slice(0, 2).forEach((counter, index) => {
    const chip: Rect = {
      x: inner.x + 4,
      y: inner.y + inner.height - 4 - chipHeight * (index + 1) - index * 3,
      width: inner.width - 8,
      height: chipHeight,
    };
    const cg = scene.add.graphics();
    cg.fillStyle(surface.ink.hex, 0.88 * dim).fillRect(chip.x, chip.y, chip.width, chip.height);
    cg.fillStyle(chipStripe(counter), dim).fillRect(chip.x, chip.y, chipStripeWidth(counter), chip.height);
    const count = scene.add
      .text(
        chip.x + 9,
        chip.y + chip.height / 2,
        counterFraction(counter),
        textStyle(typeRole.stat, signal.caution.hex, dim),
      )
      .setOrigin(0, 0.5);
    // "0/1" is three glyphs: a step smaller keeps the kind's name beside it whole.
    if (counter.limit !== undefined && !isThreatChip(counter))
      count.setFontSize(Math.round(Number.parseFloat(String(count.style.fontSize)) * 0.7));
    fitText(
      label(
        scene,
        chip.x + 11 + count.width,
        chip.y + chip.height / 2,
        counter.name,
        typeRole.label,
        surface.paper.hex,
        ink.body * dim,
      ).setOrigin(0, 0.5),
      chip.width - 18 - count.width,
      typeRole.label.size,
    );
  });
  if (environment.counters.length === 0) {
    label(
      scene,
      inner.x + 6,
      inner.y + inner.height - 18,
      t("board.noCounters"),
      typeRole.label,
      onArt,
      ink.meta * dim,
    );
  }

  ctx.makeTapTarget(rect, environment.instanceId, () => ctx.controller.onCharacterTap(environment.instanceId));
  attached.draw();
  // Whatever is tucked under it, in the free band between the title (or its ability) and the attachment strips.
  const fanTop = (abilityLine ? abilityTop + abilityHeight : titleBox.y + titleBox.height) + 4;
  drawTuckedFan(ctx, { x: inner.x, y: fanTop, width: inner.width, height: stripsTop - 4 - fanTop }, environment, dim);
}

/**
 * The cards attached to an environment (Upgraded Drones on Ultron Drones; issue #462), one strip each in `room`
 * (`environmentAttachmentStrips`), the same chip text a character's attachments carry. A strip whose card has an
 * ability usable right now is drawn with the `▶` affordance; a tap opens the card, whose sheet offers the ability, as
 * an attachment chip on a character does. Before this an environment drew no attachments at all, so Upgraded Drones'
 * "Spend [energy] [mental] [physical] resources → discard this card" could never be used.
 *
 * `top` is the first strip's top edge (null with nothing attached), so what sits above stops there. The strips are
 * drawn and their tap targets registered by `draw`, called after the tile's counter chips and its own tap target: a
 * strip pushed past a short band then paints over the chips rather than under them, and a later target sits on top
 * where a strip registered first would be swallowed by the tile behind it.
 */
function layOutEnvironmentAttachments(
  ctx: BoardDrawContext,
  room: Rect,
  environment: EnvironmentPanel,
  dim: number,
): { readonly top: number | null; readonly draw: () => void } {
  const { attachments } = environment;
  const strips = environmentAttachmentStrips(room, attachments.length);
  if (strips.length === 0) return { top: null, draw: () => {} };
  return { top: strips[0]!.y, draw: () => drawEnvironmentAttachments(ctx, strips, attachments, dim) };
}

function drawEnvironmentAttachments(
  ctx: BoardDrawContext,
  strips: readonly Rect[],
  attachments: EnvironmentPanel["attachments"],
  dim: number,
): void {
  const usable = (id: InstanceId): boolean =>
    ctx.controller.selection.kind === "idle" && (ctx.marks?.usableAbilities.has(id) ?? false);
  strips.forEach((strip, index) => {
    const summary = index === strips.length - 1 && attachments.length > strips.length;
    const attachment = attachments[index]!;
    if (summary) {
      const rest = attachments.slice(index);
      drawFootStrip(
        ctx.scene,
        strip,
        t(index === 0 ? "attached.count" : "attached.more", { count: rest.length }),
        "note",
        dim,
      );
    } else {
      const ready = usable(attachment.instanceId);
      drawFootStrip(
        ctx.scene,
        strip,
        `${ready ? "▶ " : ""}${attachmentChipText(attachment)}`,
        ready ? "ability" : "note",
        dim,
        attachmentChipDamageTag(attachment),
      );
    }
    // The "+N attached" strip opens the first of them, stepping through the rest (as the tucked fan does).
    const rest = attachments.slice(index).map((chip) => chip.instanceId);
    ctx.makeTapTarget(strip, attachment.instanceId, () =>
      summary ? ctx.inspect(attachment.instanceId, rest) : ctx.controller.onCharacterTap(attachment.instanceId),
    );
  });
}

/**
 * The cards tucked under an environment (Routed's defeated villains; RRG "Tuck", p. 45): a small faceup fan with an
 * "UNDER n" badge. Each card is its own tap target that opens Inspect, stepping through the tucked cards; on a band
 * too small for a card, the badge alone is that target. A card tucked facedown is a card back, never named.
 */
function drawTuckedFan(ctx: BoardDrawContext, room: Rect, environment: EnvironmentPanel, dim: number): void {
  const fan = tuckedFanLayout(room, environment.tuckedCount, CARD_ASPECT);
  if (!fan) return;
  const { scene } = ctx;
  const siblings = environment.tucked.map((card) => card.instanceId);
  const g = scene.add.graphics();
  g.fillStyle(surface.ink.hex, 0.9 * dim).fillRect(fan.badge.x, fan.badge.y, fan.badge.width, fan.badge.height);
  g.fillStyle(signal.caution.hex, dim).fillRect(fan.badge.x, fan.badge.y, 3, fan.badge.height);
  const text = scene.add
    .text(
      fan.badge.x + 8,
      fan.badge.y + fan.badge.height / 2,
      t("board.under", { count: environment.tuckedCount }),
      textStyle(typeRole.label, surface.paper.hex, dim),
    )
    .setOrigin(0, 0.5);
  fitText(text, fan.badge.width - 10, typeRole.label.size);
  // No room to read a card (a compact tile, issue #1310): the badge alone opens Inspect on the tucked cards.
  const first = environment.tucked[0];
  if (fan.cards.length === 0 && first) {
    ctx.makeTapTarget(fan.badge, first.instanceId, () => ctx.inspect(first.instanceId, siblings));
    return;
  }
  environment.tucked.forEach((card, index) => {
    const rect = fan.cards[index]!;
    const back = scene.add.graphics();
    fillCardShape(back.fillStyle(surface.ink.hex, dim), rect, 1);
    fillCardShape(back.fillStyle(surface.paper.hex, dim), rect);
    const art = card.faceup ? card.art : null;
    const drawn = drawArt(scene, ctx.art.request(scene, art), rect, { fit: "cover", alpha: dim }) !== null;
    if (!drawn) {
      const initial = scene.add
        .text(rect.x + rect.width / 2, rect.y + rect.height / 2, card.faceup ? card.name.charAt(0) : "?", {
          ...textStyle(typeRole.label, surface.ink.hex, dim),
        })
        .setOrigin(0.5);
      scene.children.bringToTop(initial);
    }
    ctx.makeTapTarget(rect, card.instanceId, () => ctx.inspect(card.instanceId, siblings));
  });
}

/**
 * A short tile's text (`environmentCompactLayout`): the name on an ink band over the art and the counters as chips
 * under it, each on its own backing. The subtitle is left out; a usable ability shows as a `▶` tag by the name.
 */
function drawCompactEnvironmentText(
  ctx: BoardDrawContext,
  rect: Rect,
  environment: EnvironmentPanel,
  drawn: boolean,
  dim: number,
): CompactEnvironmentLayout {
  const { scene } = ctx;
  const hasAbility = ctx.controller.abilityLine(environment.instanceId) !== null;
  const counterNames = environment.counters.map((counter) => counter.name);
  let layout = environmentCompactLayout(rect, counterNames, hasAbility);
  const onArt = drawn ? surface.paper.hex : surface.ink.hex;
  // The name wraps onto a second line (the font stepping down first) and the band grows to hold it, never "Chief
  // Surveillance Of…"; only what the counters leave is available to it.
  const name = scene.add
    .text(layout.title.x + 6, layout.title.y, environment.name, textStyle(typeRole.rowTitle, onArt, dim))
    .setOrigin(0, 0);
  fitWrapped(name, layout.title.width - 12, 2, typeRole.rowTitle.size);
  const wanted = Math.ceil(name.height) + 4;
  if (wanted > layout.title.height) layout = environmentCompactLayout(rect, counterNames, hasAbility, wanted);
  if (name.height + 4 > layout.title.height) fitWrapped(name, layout.title.width - 12, 1, typeRole.rowTitle.size);
  name.setPosition(layout.title.x + 6, layout.title.y + Math.max(0, (layout.title.height - name.height) / 2));
  const bg = scene.add.graphics();
  if (drawn)
    bg.fillStyle(surface.ink.hex, dim).fillRect(
      layout.title.x,
      layout.title.y,
      layout.title.width,
      layout.title.height,
    );
  scene.children.bringToTop(name);
  if (layout.ability) {
    bg.fillStyle(surface.ink.hex, 0.92 * dim).fillRect(
      layout.ability.x,
      layout.ability.y,
      layout.ability.width,
      layout.ability.height,
    );
    bg.fillStyle(signal.heal.hex, dim).fillRect(layout.ability.x, layout.ability.y, 3, layout.ability.height);
    scene.add
      .text(
        layout.ability.x + layout.ability.width / 2 + 1,
        layout.ability.y + layout.ability.height / 2,
        "\u25B6",
        textStyle(typeRole.label, surface.paper.hex, dim),
      )
      .setOrigin(0.5);
  }
  environment.counters.slice(0, layout.counters.length).forEach((counter, index) => {
    const chip = layout.counters[index]!;
    bg.fillStyle(surface.ink.hex, 0.9 * dim).fillRect(chip.x, chip.y, chip.width, chip.height);
    bg.fillStyle(chipStripe(counter), dim).fillRect(chip.x, chip.y, chipStripeWidth(counter), chip.height);
    const count = scene.add
      .text(
        chip.x + 8,
        chip.y + chip.height / 2,
        counterFraction(counter),
        textStyle(typeRole.statSmall, signal.caution.hex, dim),
      )
      .setOrigin(0, 0.5);
    // "0/1" is three glyphs: a step smaller keeps the kind's name beside it whole on a short tile.
    if (counter.limit !== undefined && !isThreatChip(counter))
      count.setFontSize(Math.round(Number.parseFloat(String(count.style.fontSize)) * 0.7));
    fitText(
      label(
        scene,
        chip.x + 10 + count.width,
        chip.y + chip.height / 2,
        counter.name,
        typeRole.label,
        surface.paper.hex,
        ink.body * dim,
      ).setOrigin(0, 0.5),
      chip.width - 14 - count.width,
      typeRole.label.size,
    );
  });
  return layout;
}

/**
 * The encounter piles, plus one more tile per scenario area in play (The Collection, docs/phase7-wave3.md §3.14)
 * and a deck-and-discard pair per named scenario deck (the Infinity Stone deck, `GameState.scenarioDecks`,
 * docs/phase7-wave4.md §3.6) — a scenario with none of either draws exactly the two-pile column this was before.
 * The deck (encounter or scenario) is a facedown stack, so it shows the encounter back — the same back every
 * facedown encounter card shows, which is what makes a stack read as a stack rather than as a number in a box.
 * The discard, and a scenario area, are faceup at the table, so each shows its top card; a scenario area's whole
 * contents (not just the top) are then a tap away, the same "◂ ▸ through the rest of the pile" Inspect already
 * gives the discard (`piles.ts`'s own docblock).
 */
export function drawEncounter(
  ctx: BoardDrawContext,
  rect: Rect,
  model: BoardModel,
  setAsideBox: Rect | null = null,
): void {
  const { scene } = ctx;
  type Pile = {
    readonly kind:
      | "encounterDeck"
      | "encounterDiscard"
      | "scenarioArea"
      | "scenarioDeck"
      | "scenarioDiscard"
      | "victoryDisplay";
    readonly name: string;
    readonly count: number;
    /** What the count chip reads when it is not the bare count: a scenario area's "3/5" against its limit. */
    readonly countLabel?: string;
    readonly art: ArtSource | null;
    readonly instanceId: InstanceId | null;
    /** Every card in the pile, for a tap to open browsable through — only a scenario area needs more than one. */
    readonly siblings: readonly InstanceId[];
    /** A pile that fans out on a tap (`ctx.openPile`) names itself here; absent, the tap opens the top card. */
    readonly pileTitle?: string;
    /** A scenario area's name in the engine's state (`ctx.openScenarioArea`). */
    readonly areaName?: string;
  };
  // The pile column is narrow (the same width "ENC DECK"/"DISCARD" are tuned for), so a scenario deck's own
  // printed name ("Infinity Stone") is abbreviated to its last word rather than shown in full — "STONE DECK", not
  // "INFINITY STONE DECK" overlapping the count chip.
  const scenarioDeckPiles = (deck: ScenarioDeckPanel): readonly Pile[] => {
    const short = deck.name.trim().split(/\s+/).at(-1) ?? deck.name;
    return [
      {
        kind: "scenarioDeck",
        name: t("board.pile.scenarioDeck", { name: short.toUpperCase() }),
        count: deck.deckCount,
        art: CARD_BACKS.encounter,
        instanceId: null,
        siblings: [],
      },
      // The show deck has no discard pile: no slot for one, so nothing on the table suggests a card can go there.
      ...(deck.hasDiscard
        ? [
            {
              kind: "scenarioDiscard" as const,
              name: t("board.pile.scenarioDiscard", { name: short.toUpperCase() }),
              count: deck.discardCount,
              art: deck.discardTopArt,
              instanceId: deck.discardTopInstanceId,
              siblings: deck.discard,
              pileTitle: t("board.pile.scenarioDiscardTitle", {
                name: `${short.charAt(0).toUpperCase()}${short.slice(1)}`,
              }),
            },
          ]
        : []),
    ];
  };
  const piles: readonly Pile[] = [
    {
      kind: "encounterDeck",
      name: t("board.pile.encounterDeck"),
      count: model.encounterPiles.deck,
      art: model.encounterDeckTopArt ?? CARD_BACKS.encounter,
      instanceId: model.encounterDeckTopInstanceId,
      siblings: [],
    },
    {
      kind: "encounterDiscard",
      name: t("board.pile.encounterDiscard"),
      count: model.encounterPiles.discard,
      art: model.encounterDiscardTop,
      instanceId: model.encounterDiscardTopInstanceId,
      siblings: model.encounterDiscard,
    },
    ...model.scenarioDecks.flatMap(scenarioDeckPiles),
    ...model.scenarioAreas.map((area): Pile => ({
      kind: "scenarioArea",
      name: scenarioAreaLabel(area.name).toUpperCase(),
      count: area.count,
      countLabel: scenarioAreaTag(area),
      art: area.topArt,
      instanceId: area.instanceIds.at(-1) ?? null,
      siblings: [...area.instanceIds].reverse(),
      areaName: area.name,
    })),
    // Most games never send a card here, so the pile only takes a slot from the column once one has.
    ...(model.victoryDisplay.length > 0
      ? [
          {
            kind: "victoryDisplay" as const,
            name: t("board.pile.victory"),
            count: model.victoryDisplay.length,
            art: model.victoryDisplayTop,
            instanceId: model.victoryDisplay[0]!,
            siblings: model.victoryDisplay,
            pileTitle: t("board.pile.victoryDisplay"),
          },
        ]
      : []),
  ];
  // The set-aside footer (MojoMania's genre sets) is one line the board placed beside the column (`splitSetAside`);
  // the piles keep the column whole.
  const slots = encounterPileSlots(rect, piles.length);
  if (model.setAside && setAsideBox) drawSetAside(scene, setAsideBox, model.setAside);
  piles.forEach(({ kind, name, count, countLabel, art, instanceId, siblings, pileTitle, areaName }, index) => {
    const box: Rect = slots[index]!;
    // A card revealed from the deck or discarded to the pile travels from or to this box itself, not the whole
    // column. A scenario area or scenario deck is not a travel-animation anchor yet — no printed effect moves a
    // card there with a motion this app plays — so only the two encounter piles and the victory display register one.
    if (kind === "encounterDeck" || kind === "encounterDiscard" || kind === "victoryDisplay")
      ctx.frame.pileRects.set(pileKey(kind), box);
    if (kind === "victoryDisplay") ctx.frame.focusRects.set(focusKey({ kind: "victoryDisplay" }), box);
    const g = scene.add.graphics();
    if (count > 0) paintCardPanel(g, box, "rest");
    else paintPanel(g, box, "quiet", "unavailable");

    const inner: Rect = { x: box.x + 3, y: box.y + 3, width: box.width - 6, height: box.height - 6 };
    const drawn = count > 0 && drawArt(scene, ctx.art.request(scene, art), inner, { fit: "cover" }) !== null;
    const runsOut = model.encounterRunsOut && (kind === "encounterDeck" || kind === "encounterDiscard");
    if (runsOut) tintRunOut(scene.add.graphics(), box);

    // A faceup top card (Falcon's hero form) puts its name and boost on the tile: the art alone is a crop too small to read.
    const shown = kind === "encounterDeck" && drawn ? model.encounterDeckTop : null;
    const shownChips = shown ? shownTopChipsOf(box) : null;
    const chips = shownChips ?? pileChipsOf(box);
    // Name and count ride on ink chips over the art, so they stay readable and never overprint each other.
    if (drawn) {
      const chipG = scene.add.graphics();
      chipG.fillStyle(surface.ink.hex, 0.78).fillRect(chips.name.x, chips.name.y, chips.name.width, chips.name.height);
      chipG.fillRect(chips.count.x, chips.count.y, chips.count.width, chips.count.height);
      if (shownChips) {
        chipG
          .fillStyle(surface.ink.hex, 0.9)
          .fillRect(shownChips.card.x, shownChips.card.y, shownChips.card.width, shownChips.card.height);
        chipG
          .fillStyle(signal.caution.hex, 1)
          .fillRect(shownChips.card.x, shownChips.card.y, 3, shownChips.card.height);
      }
    }
    // Roomy chips get a bigger name and count: at 9px the name was the smallest text on the table.
    const roomy = chips.name.height >= 18;
    const nameRole = roomy ? { ...typeRole.label, size: 11 } : typeRole.label;
    const countRole = shownChips
      ? typeRole.statSmall
      : chips.mode === "row"
        ? roomy
          ? typeRole.statSmall
          : typeRole.label
        : typeRole.stat;
    // A short tile has one strip, so the faceup card's boost rides in the name there.
    const shownInRow = shown && !shownChips ? ` \u00b7 ${shown.boostLine}` : "";
    const nameText = label(
      scene,
      chips.name.x + 5,
      chips.name.y + chips.name.height / 2,
      `${name}${runsOut ? ` · ${pileRunOut.name}` : ""}${shownInRow}`,
      nameRole,
      drawn ? surface.paper.hex : surface.ink.hex,
      drawn ? ink.body : ink.label,
    ).setOrigin(0, 0.5);
    fitText(nameText, chips.name.width - 10, nameRole.size);
    const countText = scene.add
      .text(
        chips.count.x + chips.count.width / 2,
        chips.count.y + chips.count.height / 2,
        countLabel ?? String(count),
        textStyle(countRole, drawn ? surface.paper.hex : surface.ink.hex),
      )
      .setOrigin(0.5);
    fitText(countText, chips.count.width - 4, countRole.size);
    if (shown && shownChips) {
      const { card } = shownChips;
      // One line for the name and one for the boost, so neither runs into the header chips or the other: the strip
      // is only 40px tall. The font steps down first, then a leading article goes ("The Trickster Tango" reads fine
      // as "Trickster Tango"); the full card is one tap away in Inspect.
      const cardName = label(
        scene,
        card.x + 8,
        card.y + 4,
        shown.name,
        { ...typeRole.label, size: 9 },
        surface.paper.hex,
        1,
      );
      fitWrapped(cardName, card.width - 12, 1, 9);
      if (cardName.text !== shown.name) {
        cardName.setText(shortPileName(shown.name)).setFontSize(9);
        fitWrapped(cardName, card.width - 12, 1, 9);
      }
      const boost = label(
        scene,
        card.x + 8,
        card.y + card.height - 3,
        shown.boostLine,
        { ...typeRole.label, size: 12 },
        signal.caution.hex,
        1,
      ).setOrigin(0, 1);
      fitText(boost, card.width - 12, 12);
    }

    // Every pile with a card in it is readable, the deck's own facedown top included (D08's own subtitle: "any
    // card, anywhere, including facedown counts") — Inspect already draws the honest "facedown" face for it via
    // `faceVisible`; this box only had no tap target to reach that with. A scenario area opens every card it
    // holds, not only the top one — it's a shared, faceup zone, closer to the discard than to a deck.
    const listsLeft = kind === "encounterDeck" && ctx.deckLeftTabs().includes("encounter");
    if (listsLeft && ctx.deckLeftTabs()[0] === "encounter") drawDeckLeftGlyph(ctx, box);
    if (count > 0 && instanceId) {
      ctx.frame.hitRects.set(instanceId, box);
      if (areaName) ctx.frame.focusRects.set(focusKey({ kind: "scenarioArea", name: areaName }), box);
      const open = (): void => ctx.inspect(instanceId, siblings.length > 0 ? siblings : undefined);
      // A discard pile, the victory display or a scenario area fans out; a hold still reads the top card.
      addTapTarget(scene, box, {
        onTap:
          kind === "encounterDiscard"
            ? () => ctx.openPile(t("board.pile.encounterDiscardPile"), siblings)
            : kind === "scenarioArea"
              ? () => ctx.openScenarioArea(areaName!)
              : pileTitle
                ? () => ctx.openPile(pileTitle, siblings)
                : listsLeft
                  ? () => ctx.openDeckLeft("encounter")
                  : open,
        onInspect: open,
      });
    } else if (listsLeft) {
      // An empty deck can still have cards dealt facedown out of it.
      const left = (): void => ctx.openDeckLeft("encounter");
      addTapTarget(scene, box, { onTap: left, onInspect: left });
    }
  });
}

/**
 * "SET ASIDE 2" over the set names, wrapped onto as many lines as the panel's width needs (`setAsideLines`): the
 * count is the first line, the names never cut. The board sizes the box to those lines (`setAsideFooterHeight`).
 */
function drawSetAside(scene: Phaser.Scene, box: Rect, setAside: SetAsidePanel): void {
  const g = scene.add.graphics();
  paintPanel(g, box, "quiet", "rest");
  const empty = setAside.count === 0;
  const color = empty ? accent.heroRed.hex : surface.ink.hex;
  const maxWidth = box.width - 12;
  const lines = setAsideLines(setAside.count, setAside.names, box.width);
  const text = label(scene, box.x + 6, box.y + 4, lines.join("\n"), typeRole.label, color, empty ? 1 : ink.body);
  text.setWordWrapWidth(maxWidth, true);
  // A width the estimate got wrong: drop one size step before the text leaves the panel.
  if (text.height > box.height - 6) text.setFontSize(typeRole.label.size - 1);
  text.y = box.y + Math.max(3, (box.height - text.height) / 2);
}

/**
 * A printed rules card (Shatter the Illusion) as a tile: its scan's thumbnail beside its title. Tap or hold opens its
 * Inspect sheet, where the scan and the printed text are read in full.
 */
function drawReferenceTile(ctx: BoardDrawContext, rect: Rect, reference: ReferenceCardView): void {
  if (rect.height <= 0 || rect.width <= 0) return;
  const { scene } = ctx;
  const g = scene.add.graphics();
  paintPanel(g, rect, "quiet", "rest");
  const thumb: Rect = {
    x: rect.x + 4,
    y: rect.y + 3,
    width: Math.round((rect.height - 6) * 0.69),
    height: rect.height - 6,
  };
  drawArt(scene, ctx.art.request(scene, reference.art), thumb, { fit: "cover" });
  const text = label(
    scene,
    thumb.x + thumb.width + 6,
    rect.y + rect.height / 2,
    reference.title,
    typeRole.label,
    surface.ink.hex,
    ink.label,
  );
  text.setOrigin(0, 0.5).setWordWrapWidth(rect.x + rect.width - text.x - 4, true);
  fitWrapped(text, rect.x + rect.width - text.x - 4, 2, typeRole.label.size);
  const open = (): void => ctx.inspectReference(reference);
  addTapTarget(scene, rect, { onTap: open, onInspect: open });
}

/** The room under a scheme's panel for its counters and attachments, which the scheme panel has no line for. */
const AREA_NOTE_HEIGHT = 22;

/**
 * The scenario play areas in play (the mission area, MC45 p. 5): cards that are in play but that no player controls,
 * drawn as the table draws their kind elsewhere (a scheme as a scheme with its threat meter, an ally or enemy as a
 * character with its hit points, exhausted state, keywords and attachments). The header says whose they are: nobody's.
 * Every card is tappable for Inspect, which words what the area means for it (`view/inspect-notes.ts`).
 */
export function drawScenarioPlayAreas(
  ctx: BoardDrawContext,
  rect: Rect,
  areas: readonly ScenarioPlayAreaPanel[],
  /** The scenario's printed rules cards, drawn as tiles in a neutral area (Inspect opens each). */
  references: readonly ReferenceCardView[] = [],
  /** `"stack"`: the neutral cards one above the other (a phone's tab), else side by side. */
  layout: "row" | "stack" = "row",
): void {
  const { scene } = ctx;
  const g = scene.add.graphics();
  paintPanel(g, rect, "rail", "rest");
  const share = rect.width / Math.max(1, areas.length);
  areas.forEach((area, index) => {
    const box: Rect = { x: rect.x + index * share, y: rect.y, width: share, height: rect.height };
    label(
      scene,
      box.x + 8,
      box.y + 6,
      area.neutral ? `${area.name} area · shared by the pod` : `${area.name} area · no player controls it`,
      typeRole.label,
      surface.ink.hex,
      ink.label,
    );
    const inner: Rect = { x: box.x + 8, y: box.y + 22, width: box.width - 16, height: box.height - 30 };
    if (area.cards.length === 0) {
      const empty = scene.add.graphics();
      paintPanel(empty, inner, "quiet", "unavailable");
      scene.add
        .text(
          inner.x + inner.width / 2,
          inner.y + inner.height / 2,
          "Nothing here",
          textStyle(typeRole.body, surface.ink.hex, ink.meta),
        )
        .setOrigin(0.5);
      return;
    }
    // A neutral card says what its shared number does in a line under it, whichever kind of card it is. Its cards
    // are drawn wide (art column, name and numbers beside it), the way the villain's own panel is, so Loki's hit
    // points and Worlds Collide's threat read at the same size as the Avatar's; the rules cards sit beside them.
    const neutralLayout = area.neutral
      ? (layout === "stack" ? neutralStack : neutralRow)(inner, area.cards.length, references.length)
      : null;
    if (neutralLayout) {
      area.cards.forEach((card, at) => {
        const slot = neutralLayout.slots[at]!;
        if (slot.height <= 0) return;
        if (card.scheme) drawScheme(ctx, slot, card.scheme);
        else drawCharacter(ctx, slot, card.panel, { shape: "wide" });
        if (card.note) {
          const note = label(
            scene,
            slot.x + 2,
            slot.y + slot.height + 5,
            card.note,
            typeRole.label,
            surface.ink.hex,
            ink.label,
          );
          fitText(note, slot.width - 4, typeRole.label.size);
        }
      });
      references.forEach((reference, at) => drawReferenceTile(ctx, neutralLayout.refs[at]!, reference));
      return;
    }
    const slots = missionSlots(
      inner,
      area.cards.map((card) => (card.scheme ? "scheme" : "card")),
    );
    area.cards.forEach((card, at) => {
      const slot = slots[at]!;
      if (!card.scheme) {
        drawCharacter(ctx, slot, card.panel, { shape: "card" });
        return;
      }
      const room = slot.height > 90 ? AREA_NOTE_HEIGHT : 0;
      drawScheme(ctx, { ...slot, height: slot.height - room }, card.scheme);
      const attached = card.panel.attachments.map((chip) => chip.name);
      const words = [counterNote(card.panel.counters), attached.length > 0 ? `with ${attached.join(", ")}` : null]
        .filter((part): part is string => part !== null)
        .join(" · ");
      if (room > 0 && words) {
        const note = label(
          scene,
          slot.x + 2,
          slot.y + slot.height - room + 5,
          words,
          typeRole.label,
          surface.ink.hex,
          ink.label,
        );
        fitText(note, slot.width - 4, typeRole.label.size);
      }
    });
  });
}

/** The width a compact play area's own caption takes, left of its thumbnails. */
const COMPACT_PLAY_CAPTION = 84;

export function drawPlayArea(
  ctx: BoardDrawContext,
  rect: Rect,
  model: BoardModel,
  options: { readonly compact?: boolean } = {},
): void {
  const { scene } = ctx;
  const compact = options.compact === true;
  const g = scene.add.graphics();
  paintPanel(g, rect, "rail", "rest");
  // The whole zone takes a sideways drag once the row scrolls: a finger that starts between cards, above or below them
  // or on the caption still scrolls the row. Made first, so every card, arrow and form card drawn after it sits on top
  // and keeps its own press; switched on below once the row is measured.
  const dragSurface = scene.add.zone(rect.x, rect.y, rect.width, rect.height).setOrigin(0, 0);
  if (compact) {
    // The tall villain band's strip (TB1): the caption beside the thumbnails, not above them.
    const caption = label(
      scene,
      rect.x + 10,
      rect.y + rect.height / 2,
      t("board.playArea.short"),
      typeRole.label,
      surface.ink.hex,
      ink.label,
    );
    caption.setOrigin(0, 0.5);
    fitText(caption, COMPACT_PLAY_CAPTION - 10, typeRole.label.size);
  }
  // Fitted to the row once its width is known (a fanned-out form column leaves a phone's row narrow).
  const wideCaption = compact
    ? null
    : label(
        scene,
        rect.x + 8,
        rect.y + 6,
        // A looked-at teammate's side is not yours (`SessionState.peekSeat`); the bar names whose it is. The caption keeps
        // its width: the RT layer marker sits right after it (`view/layer-marker.ts`).
        t(appSession().store.state.peekSeat !== null ? "board.playArea.theirs" : "board.playArea.yours"),
        typeRole.label,
        surface.ink.hex,
        ink.label,
      );

  // A second deck the identity brings (Doctor Strange's Invocation deck) gets
  // its own column beside the play area, the way the encounter piles sit
  // beside the enemies — present only for the one identity that has one, so
  // every other hero's play area is unchanged (PLAN.md Phase 7: "the board
  // has no Invocation deck; the client never mentions `separateDeck`").
  // A set of form cards (Spectrum's energy forms, issue #308) shares that column, above any second deck.
  const hasSeparateDecks = model.separateDecks.length > 0;
  const formGroups = model.formCards;
  const sideRows = model.separateDecks.length + formGroups.length;
  const sideHeight = compact ? rect.height - 12 : rect.height - 30;
  const widestForms = Math.max(0, ...formGroups.map((group) => group.cards.length));
  const separateWidth =
    formGroups.length > 0
      ? formColumnWidth(rect.width, sideHeight, widestForms, sideRows, ctx.cardScale, ctx.formFan.t)
      : hasSeparateDecks
        ? separateColumnWidth(rect.width, sideHeight, ctx.cardScale)
        : 0;
  const gap = sideRows > 0 ? 8 : 0;
  const inner: Rect = compact
    ? {
        x: rect.x + COMPACT_PLAY_CAPTION,
        y: rect.y + 6,
        width: rect.width - COMPACT_PLAY_CAPTION - 8 - separateWidth - gap,
        height: rect.height - 12,
      }
    : {
        x: rect.x + 8,
        y: rect.y + 22,
        width: rect.width - 16 - separateWidth - gap,
        height: rect.height - 30,
      };
  if (sideRows > 0) {
    const sideRect: Rect = {
      x: inner.x + inner.width + gap,
      y: inner.y,
      width: separateWidth,
      height: inner.height,
    };
    // Each form group takes an even share of the column's height; the second decks lay out in what is left. The form
    // column starts at the zone's own caption line, so its heading reads on one line with "your play area".
    const formRect: Rect = compact
      ? sideRect
      : { ...sideRect, y: rect.y + 6, height: sideRect.height + (inner.y - rect.y - 6) };
    const formRowHeight = (formRect.height - (sideRows - 1) * 8) / sideRows;
    formGroups.forEach((group, index) => {
      drawFormCards(ctx, { ...formRect, y: formRect.y + index * (formRowHeight + 8), height: formRowHeight }, group);
    });
    if (hasSeparateDecks) {
      const used = formRect.y - sideRect.y + formGroups.length * (formRowHeight + 8);
      const separateRect: Rect = { ...sideRect, y: sideRect.y + used, height: sideRect.height - used };
      drawSeparateDecks(ctx, separateRect, model.separateDecks, model.perspectiveId);
    }
  }

  if (wideCaption) fitText(wideCaption, inner.width, typeRole.label.size);
  // The header's right end as far as the layer marker is concerned (`view/play-area-header.ts`): with no cards, the card
  // row's own edge (a side column's heading sits past it).
  ctx.frame.playAreaHeader.right = inner.x + inner.width;

  if (model.myPlayArea.length === 0) {
    ctx.playAreaShuffle.reset();
    // A dashed slot: present, not yet filled.
    const empty = scene.add.graphics();
    paintPanel(empty, inner, "quiet", "unavailable");
    const hint = scene.add
      .text(inner.x + inner.width / 2, inner.y + inner.height / 2, t("board.playArea.empty"), {
        ...textStyle(typeRole.body, surface.ink.hex, ink.meta),
        align: "center",
      })
      .setOrigin(0.5);
    // Narrow beside fanned-out form cards on a phone: wrap rather than run past the slot.
    fitWrapped(hint, inner.width - 12, 3, typeRole.body.size);
    // (a compact strip shows the same line, shortened by its caption)
    return;
  }
  // A step of the order slides each card from where it was drawn to its new slot (#1584), in the row's own x before its
  // scroll. Each draw of the slide puts the card, its tap areas, focus rect and hit rect where the card is drawn.
  const shuffle = ctx.playAreaShuffle;
  const now = scene.time.now;
  // Past a readable floor the cards stop shrinking and the row scrolls sideways (issue #119, `view/play-area-row.ts`).
  const { slots } = playAreaRow(inner, model.myPlayArea.length, ctx.cardScale);
  const ids = model.myPlayArea.map((panel) => panel.instanceId);
  const selection = ctx.controller.selection;
  const { row } = ctx.playAreaScroll;
  ctx.playAreaScroll.settle(
    inner,
    ids,
    slots,
    ctx.focusedCard,
    selection.kind === "targeting" ? selection.action.targets : null,
  );
  // Ready cards scrolled out of view are counted on their edge's chevron (issue #1519); exhausted ones are not.
  ctx.playAreaScroll.setReady(model.myPlayArea.map((panel) => !panel.exhausted));
  // The header's right end (`view/play-area-header.ts`): the Sort button (#1584), and the count left of it on a row
  // that scrolls.
  const sortWords = t("board.playArea.sort", {
    order: t(`board.playArea.sort.${appSession().settings.playAreaOrder}`),
  });
  const count = row.canScroll
    ? label(
        scene,
        0,
        compact ? rect.y + 4 : rect.y + 6,
        tPlural("board.playArea.cards", ids.length, { count: ids.length }),
        typeRole.label,
        surface.ink.hex,
        ink.label,
      )
    : null;
  const header = playAreaHeaderLayout({
    rect,
    inner,
    compact,
    cards: ids.length,
    sortWords: measureLabel(scene, sortWords),
    countWords: count?.width ?? null,
    captionRight: wideCaption ? wideCaption.x + wideCaption.width : null,
  });
  ctx.frame.playAreaHeader.right = header.right;
  if (header.sort) drawPlayAreaSort(ctx, rect, inner, header.sort, sortWords, row.canScroll ? row.drag : null);
  if (count && header.countX === null) count.destroy();
  else count?.setX(header.countX!);
  if (!row.canScroll) {
    ctx.playAreaScroll.trackReady(0);
    const places = new Map<string, number>();
    model.myPlayArea.forEach((panel, index) => {
      const slot = slots[index]!;
      const x = shuffle.xFor(panel.instanceId, slot.x, now);
      places.set(panel.instanceId, x);
      drawCharacter(ctx, { ...slot, x }, panel);
    });
    shuffle.drawn(places, now);
    if (compact) drawCompactPlayNote(scene, inner, slots, model);
    return;
  }
  dragSurface.setInteractive();
  bindDragSurface(scene, dragSurface, row.drag);

  // Every tap target the cards register (the card, and each attachment strip on it), where it was drawn, so its focus
  // rect can follow the scroll. A sideways drag that starts on any of them scrolls the row.
  const drawnAt = row.scrollX;
  const registered: { readonly id: InstanceId; readonly rect: Rect }[] = [];
  const rowCtx: BoardDrawContext = {
    ...ctx,
    makeTapTarget: (target, id, onTap, _drag, onHover, _clip, modeTap, host) => {
      registered.push({ id, rect: target });
      ctx.makeTapTarget(target, id, onTap, row.drag, onHover, undefined, modeTap, host);
    },
  };
  const before = scene.children.list.length;
  const hoverSpots = rowHoverSpots(ctx.frame, ids);
  const places = new Map<string, number>();
  model.myPlayArea.forEach((panel, index) => {
    const slot = slots[index]!;
    const x = shuffle.xFor(panel.instanceId, slot.x, now);
    places.set(panel.instanceId, x);
    drawCharacter(rowCtx, { ...slot, x: x - drawnAt }, panel);
  });
  shuffle.drawn(places, now, drawnAt);
  // Everything the cards just added, in one strip clipped to the zone: a scroll moves the strip, not the board
  // (`drawHand` does the same for the phone's hand).
  const strip = scene.add.container(0, 0);
  const drawn = scene.children.list.slice(before, -1);
  if (drawn.length > 0) strip.add(drawn);
  const clip: Rect = { x: inner.x - 3, y: rect.y, width: inner.width + 6, height: rect.height };
  const mask = scene.make.graphics({}, false);
  mask.fillStyle(0xffffff).fillRect(clip.x, clip.y, clip.width, clip.height);
  ctx.frame.masks.push(mask);
  setMask(strip, mask, "world");

  // Where each card is now. Its rect is cut to the zone, and a card scrolled off has none, so a ring, a beat or the
  // focus ring is never drawn over the identity or the other heroes. A mask hides pixels, not hit areas, so a card
  // answers a tap only while it is wholly inside the zone (`ui/scroll-clip.ts`).
  const moveSpots = hoverSpots(inner);
  const place = (scrollX: number): void => {
    const shift = drawnAt - scrollX;
    moveSpots(shift);
    ids.forEach((id, index) => {
      const slot = slots[index]!;
      const slice = sliceWithin({ ...slot, x: (places.get(id) ?? slot.x) - scrollX }, inner);
      if (slice) ctx.frame.hitRects.set(id, slice);
      else ctx.frame.hitRects.delete(id);
    });
    for (const { id, rect: target } of registered) {
      const key = focusKey({ kind: "card", instanceId: id });
      const slice = sliceWithin({ ...target, x: target.x + shift }, inner);
      if (slice) ctx.frame.focusRects.set(key, slice);
      else ctx.frame.focusRects.delete(key);
    }
    clipToViewport([strip], clip);
  };
  place(drawnAt);
  const hint = drawRowScrollHint(ctx, row, inner, drawnAt, "playAreaChevron", {
    at: (scrollX) => ctx.playAreaScroll.trackReady(scrollX),
    drawn: (side, text) => ctx.frame.readyTabs.set(side, text),
  });
  row.attach((scrollX) => {
    strip.setX(drawnAt - scrollX);
    place(scrollX);
    hint(scrollX);
    ctx.onRegionScroll();
  });
}

/** A label's width at the label size ("SORT: AS PLAYED" is drawn upper case), measured and thrown away. */
function measureLabel(scene: Phaser.Scene, words: string): number {
  const measure = label(scene, 0, 0, words, typeRole.label, surface.ink.hex);
  const width = measure.width;
  measure.destroy();
  return width;
}

/**
 * The play area's Sort button (#1584) at `chip`: the order it shows (`Settings.playAreaOrder`), and a tap steps to the
 * next one. The setting is only how this device lays out the table, so it changes nothing in the game, the log or undo.
 */
function drawPlayAreaSort(
  ctx: BoardDrawContext,
  rect: Rect,
  inner: Rect,
  chip: Rect,
  words: string,
  drag: HandScroll["drag"] | null,
): void {
  const button = new McButton(ctx.scene, {
    kind: "secondary",
    label: words,
    type: typeRole.label,
    rect: chip,
    // The header's full height to press (22px), short of the 44px touch target on purpose: below it are the cards, each
    // a tap target of its own, and above it the gutter to the zone above is only a few pixels on an iPhone SE, so a
    // taller press area would take taps meant for those. It spans its whole label's width, it is a stop on the keyboard
    // and pad route, and the same order is in Settings. A taller header would give it the room, at the cards' cost.
    hit: { ...chip, y: rect.y, height: inner.y - rect.y },
    onClick: ctx.stepPlayAreaOrder,
    // A press that scrolled the row is the drag's, even when it comes back and lifts on the button.
    suppressClick: () => dragged,
  });
  ctx.frame.buttons.push(button);
  // It sits on the zone's drag surface: a swipe that starts on it still scrolls the row, as one on a chevron does. Only
  // a press and release both on it, with no scroll between, is a tap (#227).
  let dragged = false;
  if (drag) {
    button.pressZone.on("pointerdown", () => (dragged = false));
    bindDragSurface(ctx.scene, button.pressZone, {
      onDrag: (deltaX) => {
        dragged = true;
        drag.onDrag(deltaX);
      },
      onDragEnd: (velocity) => drag.onDragEnd(velocity),
    });
  }
  // A stop on the keyboard and pad route too, where Enter or A steps it (`BoardController#activate`).
  ctx.frame.focusRects.set(focusKey({ kind: "playAreaSort" }), chip);
}

/** The compact strip's one-line note, in the room right of its last thumbnail: how many cards are out, and how many are tapped. */
function drawCompactPlayNote(scene: Phaser.Scene, inner: Rect, slots: readonly Rect[], model: BoardModel): void {
  const last = slots[slots.length - 1];
  if (!last) return;
  const left = last.x + last.width + 10;
  const room = inner.x + inner.width - left;
  if (room < 60) return;
  const exhausted = model.myPlayArea.filter((panel) => panel.exhausted).length;
  const text = `${model.myPlayArea.length} in play${exhausted > 0 ? ` · ${exhausted} exhausted` : ""}`;
  const note = scene.add
    .text(left, inner.y + inner.height / 2, text, textStyle(typeRole.body, surface.ink.hex, ink.meta))
    .setOrigin(0, 0.5);
  fitText(note, room, typeRole.body.size);
}

/**
 * A fade and a chevron on whichever edge of a scrolling row (the play area, the phone's environment strip) has more
 * cards past it. The chevron is a button: a tap
 * moves the row most of a zone's width that way, for a mouse with no wheel to hand. Only a real tap (`onTap`): a
 * swipe that lifts over a chevron is the swipe's, and a drag that starts on one scrolls the row like anywhere else in
 * the zone. Returns the redraw for a new scroll position.
 *
 * `ready`, for the play area, counts the ready cards out of view past each edge (issue #1519): the count sits on that
 * edge's chevron, the number over it and the word under it, read across the narrow band from bottom to top. It is part
 * of the chevron, so it is no new focus stop and takes the chevron's tap; exhausted cards are not counted.
 */
function drawRowScrollHint(
  ctx: BoardDrawContext,
  row: HandScroll,
  area: Rect,
  scrollX: number,
  tapKey: string,
  ready?: {
    readonly at: (scrollX: number) => ReadyOutOfView;
    /** What the edge's tab now reads ("4 ready", or "4" with no room for the word), or null when it shows none. */
    readonly drawn: (side: "left" | "right", text: string | null) => void;
  },
): (scrollX: number) => void {
  const readyAt = ready?.at;
  const { scene } = ctx;
  const band = 28;
  const g = scene.add.graphics();
  const ground = skin("rail", "rest").fill;
  const style = { ...textStyle({ ...typeRole.label, size: 26 }, surface.ink.hex), fontStyle: "bold" };
  const middle = area.y + area.height / 2;
  // A counted edge turns its chevron into a dark tab: the number over the chevron and the word running up the band
  // under it, when there is room for the word. Paper on ink, so it reads over any card art the fade lies on. A row too
  // short to stack them (the compact strip under a tall villain band) puts the number beside the arrow instead ("4›").
  const countSize = 16;
  const stacked = middle - 13 - countSize - 2 >= area.y + 4;
  const countY = stacked ? middle - 13 - countSize / 2 - 2 : middle;
  const wordTop = middle + 15;
  const wordRoom = area.y + area.height - 4 - wordTop - 4;
  const onTab = (size: number): Phaser.Types.GameObjects.Text.TextStyle => ({
    ...textStyle({ ...typeRole.label, size }, surface.paper.hex),
    fontStyle: "bold",
  });
  const edges = ([-1, 1] as const).map((direction) => {
    const x = direction < 0 ? area.x : area.x + area.width - band;
    const chevron = scene.add.text(x + band / 2, middle, direction < 0 ? "‹" : "›", style).setOrigin(0.5);
    const count =
      readyAt === undefined
        ? null
        : scene.add.text(x + band / 2, countY, "", onTab(stacked ? countSize : 14)).setOrigin(0.5);
    const word =
      count && stacked && wordRoom >= 24
        ? scene.add
            .text(x + band / 2, wordTop, "", onTab(typeRole.label.size))
            .setOrigin(1, 0.5)
            .setAngle(-90)
        : null;
    const zone = scene.add.zone(x, area.y, band, area.height).setOrigin(0, 0).setInteractive({ useHandCursor: true });
    bindDragSurface(scene, zone, row.drag);
    onTap(zone, () => row.scrollBy(direction * area.width * 0.8), `${tapKey}:${direction}`);
    return { direction, x, chevron, zone, count, word };
  });
  const shownCounts = { left: -1, right: -1 };
  const wordFits = { left: false, right: false };
  const draw = (at: number): void => {
    g.clear();
    // Stepped bars, not a gradient fill: a gradient beside a masked layer blanked the board in headless GPU runs
    // (`drawHandScrollHint`).
    const steps = 6;
    const step = band / steps;
    const counts = readyAt?.(at) ?? null;
    for (const { direction, x, chevron, zone, count, word } of edges) {
      const shown = direction < 0 ? at > 0.5 : at < row.maxScroll - 0.5;
      // Beside the arrow, the number's text carries the arrow itself.
      chevron.setVisible(shown && (stacked || !(counts && counts[direction < 0 ? "left" : "right"] > 0)));
      if (zone.input) zone.input.enabled = shown;
      const side = direction < 0 ? "left" : "right";
      const n = shown && count && counts ? counts[side] : 0;
      count?.setVisible(n > 0);
      if (n !== shownCounts[side]) {
        chevron.setColor(cssOf(n > 0 ? surface.paper.hex : surface.ink.hex));
        if (n > 0) {
          count?.setText(stacked ? String(n) : direction < 0 ? `‹${n}` : `${n}›`);
          if (count && !stacked) fitText(count, band - 4, 14);
          if (word) {
            // Rotated, the word's width runs down the band. Whole or not at all: where the word is longer than the
            // room under the chevron ("preparadas" on a phone), the number says it alone rather than "3 prepar…".
            word.setText(tPlural("board.playArea.ready", n)).setFontSize(typeRole.label.size);
            wordFits[side] = word.width <= wordRoom;
          }
        }
      }
      shownCounts[side] = n;
      const wordShown = word !== null && n > 0 && wordFits[side];
      word?.setVisible(wordShown);
      ready?.drawn(side, n > 0 ? (wordShown ? `${n} ${word.text}` : String(n)) : null);
      if (!shown) continue;
      for (let i = 0; i < steps; i++) {
        g.fillStyle(ground, 0.2 + (0.75 * (i + 1)) / steps);
        if (direction > 0) g.fillRect(area.x + area.width - band + i * step, area.y, step, area.height);
        else g.fillRect(area.x + band - (i + 1) * step, area.y, step, area.height);
      }
      if (n > 0 && count) {
        const top = stacked ? count.y - countSize / 2 - 4 : middle - 11;
        const bottom = wordShown ? wordTop + word.width + 4 : stacked ? middle + 15 : middle + 11;
        g.fillStyle(surface.ink.hex, 0.92).fillRoundedRect(x + 3, top, band - 6, bottom - top, 5);
      }
    }
  };
  draw(scrollX);
  return draw;
}

/**
 * A hero's form cards under their heading (issue #308). Folded, they stack so they take one card's room beside a busy
 * play area: the front card whole and an edge of each card behind it, "Tap to see all 3" under them, and a tap on the
 * stack fans them out. Fanned out, the column widens and pushes the play row over (it scrolls if it must), every card
 * sits side by side as its own card (hover popover, a tap reads it), and Collapse under them folds the stack back. The
 * board animates between the two (`formFan.t`). Spectrum's energy forms put the active one in front, ringed and marked
 * ACTIVE (in alter-ego form none is), every face shown since their owner knows them. One double-sided form card (Vision,
 * Shadowcat, Nick Fury) is a stack of one, marked with the form a flip changes to, and a tap reads it.
 */
function drawFormCards(ctx: BoardDrawContext, row: Rect, group: FormCardGroup): void {
  const { scene } = ctx;
  // The form in use in front, the rest behind it in printed order.
  const cards = [...group.cards].sort((a, b) => Number(b.active) - Number(a.active));
  const isSet = cards.length > 1;
  const fan = isSet ? ctx.formFan : { ...ctx.formFan, open: false, t: 0 };
  const layout = formStackLayout(row, cards.length, fan.t);
  if (!layout || layout.cards[0]!.height < 24) return;
  const heading = label(scene, row.x, row.y, group.title, typeRole.label, surface.ink.hex, ink.label);
  fitText(heading, row.width, typeRole.label.size);
  // Back to front, so the front card is drawn last, over the edges of the rest.
  for (let index = cards.length - 1; index >= 0; index--) {
    const card = cards[index]!;
    const rect = layout.cards[index]!;
    const front = index === 0;
    // Folded, the cards behind are dimmed edges; they brighten as they fan out.
    const dim = front ? 1 : ink.secondary + (1 - ink.secondary) * fan.t;
    const frame = scene.add.graphics();
    fillCardShape(frame.fillStyle(surface.ink.hex, 1), rect, 1);
    fillCardShape(frame.fillStyle(surface.paper.hex, 1), rect);
    const drawn = drawArt(scene, ctx.art.request(scene, card.art), rect, { fit: "cover", alpha: dim }) !== null;
    if (!drawn && (front || fan.open)) {
      const name = scene.add
        .text(
          rect.x + rect.width / 2,
          rect.y + rect.height / 2,
          card.name,
          textStyle(typeRole.label, surface.ink.hex, 1),
        )
        .setOrigin(0.5);
      fitText(name, rect.width - 4, typeRole.label.size);
    }
    if (!front && !fan.open) continue;
    const foot = { x: rect.x, y: rect.y + rect.height - 16, width: rect.width, height: 16 };
    if (isSet && card.active) {
      const ring = scene.add.graphics();
      ring.lineStyle(3, signal.heal.hex, 1).strokeRect(rect.x - 2, rect.y - 2, rect.width + 4, rect.height + 4);
      if (rect.height >= 60) drawFootStrip(scene, foot, "ACTIVE", "ability", 1);
    } else if (!isSet && card.otherFace && rect.height >= 60) {
      drawFootStrip(scene, foot, `FLIPS TO ${card.otherFace.toUpperCase()}`, "ability", 1);
    }
    // Threat and counters the card holds (Nick Fury's suit form), over the top of the card.
    if (card.tokens && rect.height >= 60) {
      drawFootStrip(scene, { x: rect.x, y: rect.y, width: rect.width, height: 16 }, card.tokens, "threat", 1);
    }
  }
  const ids = cards.map((card) => card.instanceId);
  if (fan.open) {
    // Fanned out: each card is a card on the table, and Collapse folds them back.
    cards.forEach((card, index) => {
      const rect = layout.cards[index]!;
      ctx.frame.hitRects.set(card.instanceId, rect);
      ctx.makeTapTarget(
        rect,
        card.instanceId,
        () => ctx.controller.onCharacterTap(card.instanceId),
        ctx.playAreaScroll.row.drag,
      );
    });
    if (layout.footer) {
      const width = Math.min(layout.footer.width, 140);
      ctx.frame.buttons.push(
        new McButton(scene, {
          kind: "secondary",
          label: "Collapse",
          type: typeRole.label,
          rect: { ...layout.footer, x: layout.footer.x + (layout.footer.width - width) / 2, width },
          onClick: () => fan.setOpen(false),
        }),
      );
    }
    return;
  }
  if (layout.footer) {
    const hint = label(
      scene,
      layout.footer.x + layout.footer.width / 2,
      layout.footer.y + layout.footer.height / 2,
      `Tap to see all ${cards.length}`,
      typeRole.label,
      surface.ink.hex,
      ink.label,
    ).setOrigin(0.5, 0.5);
    fitText(hint, layout.footer.width, typeRole.label.size);
  }
  const top = ids[0]!;
  ctx.frame.hitRects.set(top, layout.cards[0]!);
  // While a target prompt is open the stack answers it as the front card; otherwise a set fans out and a lone card reads.
  const onTap = (): void => {
    if (!isSet || ctx.controller.selection.kind === "targeting") ctx.controller.onCharacterTap(top);
    else fan.setOpen(true);
  };
  // A sideways swipe from the stack scrolls the play row beside it, like a drag anywhere else in the zone, and is never
  // a tap on the stack.
  ctx.makeTapTarget(layout.stack, top, onTap, ctx.playAreaScroll.row.drag);
}

/**
 * A second deck the identity brings besides its player deck — Doctor
 * Strange's Invocation deck, one column per deck (today, always exactly
 * one). Two boxes stacked: the deck itself, faceup on top the way its own
 * printed rule keeps it (`topCardFaceup`) and readable by the same tap-hold/
 * right-click Inspect every other card answers to; and the deck's *own*
 * discard pile, apart from the player's — open information, like every
 * discard pile, so it shows its own top card too.
 */
function drawSeparateDecks(
  ctx: BoardDrawContext,
  rect: Rect,
  decks: readonly SeparateDeckPile[],
  perspectiveId: PlayerId,
): void {
  const { scene } = ctx;
  // A sideways swipe from a pile scrolls the play row beside it, like a drag anywhere else in the zone.
  const { onDrag, onDragEnd } = ctx.playAreaScroll.row.drag;
  const rowDrag = { onDrag, onDragEnd };
  const rowHeight = separateRowHeight(
    rect.height,
    decks.length,
    rect.width,
    decks.some((deck) => deck.hasDiscard),
  );
  decks.forEach((deck, index) => {
    const row: Rect = { x: rect.x, y: rect.y + index * (rowHeight + 8), width: rect.width, height: rowHeight };
    if (row.y + row.height > rect.y + rect.height) return;
    label(scene, row.x, row.y, deck.name, typeRole.label, surface.ink.hex, ink.label);
    const boxTop = row.y + 14;
    // Cards of an encounter-card deck that are out of it (a Labor card being revealed, in play, in the victory display):
    // one line each under the boxes, a tap on it reads the card. Only as many as the row has room for.
    const lineCount = Math.min(deck.outside.length, Math.max(0, Math.floor((row.height - 14 - 30) / 12)), 3);
    const boxHeight = row.height - 14 - lineCount * 12;
    if (boxHeight < 30) return;
    // Portrait card-shaped piles (`separatePileBoxes`), never a landscape box that crops a portrait top card.
    const { deck: deckBox, discard: discardBox } = separatePileBoxes(
      { x: row.x, y: boxTop, width: row.width },
      boxHeight,
      deck.hasDiscard,
    );

    drawPile(ctx, deckBox, "deck", deck.deckCount, deck.topArt, "foot");
    ctx.frame.pileRects.set(pileKey("separateDeck", perspectiveId, deck.name), deckBox);
    // A deck whose cards never reach a discard pile (Weather, Labor, Gift) has no discard box and no count to draw.
    if (deck.hasDiscard) {
      drawPile(ctx, discardBox, "disc.", deck.discardCount, deck.discardTopArt, "foot");
      ctx.frame.pileRects.set(pileKey("separateDiscard", perspectiveId, deck.name), discardBox);
    }
    deck.outside.slice(0, lineCount).forEach((card, at) => {
      const line = label(
        scene,
        row.x,
        boxTop + boxHeight + 2 + at * 12,
        card.line,
        typeRole.label,
        surface.ink.hex,
        ink.label,
      );
      fitText(line, row.width, typeRole.label.size);
      ctx.makeTapTarget(
        { x: row.x, y: boxTop + boxHeight + 2 + at * 12, width: row.width, height: 12 },
        card.instanceId,
        () => ctx.inspect(card.instanceId),
        rowDrag,
      );
    });

    // The deck's top card is the point of it — Master of the Mystic Arts
    // (`09005`) and Spell Mastery (`09001a`) both read it directly — so it is
    // both a target the board highlights during that ability and a card the
    // player can always stop to read, the same as any other faceup card.
    if (deck.topInstanceId) {
      const top = deck.topInstanceId;
      ctx.frame.hitRects.set(top, deckBox);
      addTapTarget(scene, deckBox, { onTap: () => ctx.inspect(top), onInspect: () => ctx.inspect(top), ...rowDrag });
    }
    if (deck.discardTopInstanceId) {
      const top = deck.discardTopInstanceId;
      // Also a beat anchor (`view/beats.ts`'s `abilityResolved` case): an Invocation card that just resolved its
      // Special and moved to this deck's own discard (Spell Mastery, Natural Talent) needs a rect here to land its
      // beat on — without it, "resolve → discard" was a state change with nowhere on screen to point at.
      ctx.frame.hitRects.set(top, discardBox);
      addTapTarget(scene, discardBox, { onTap: () => ctx.inspect(top), onInspect: () => ctx.inspect(top), ...rowDrag });
    }
  });
}

export function drawTeam(ctx: BoardDrawContext, rect: Rect, model: BoardModel): void {
  const { scene } = ctx;
  const g = scene.add.graphics();
  paintPanel(g, rect, "rail", "rest");
  // Cards another seat controls that this player may use now ("any player" Actions), as chips under that seat's row.
  const { game, legal } = appSession().store.state;
  const usable = game
    ? otherSeatAbilityCards(game, legal?.actions ?? null, model.perspectiveId, gameDeps()).filter(
        (card) => ctx.controller.abilityLine(card.instanceId) !== null,
      )
    : [];
  const layout = teamLayout(
    rect,
    model.team.length,
    model.team.map((seat) => !seat.eliminated && usable.some((card) => card.seatId === seat.playerId)),
  );
  if (layout.header) label(scene, rect.x + 8, rect.y + 6, "other heroes", typeRole.label, surface.ink.hex, ink.label);

  // The seat chips' glyphs differ in width by input, pad family and hint size: the rail is laid out for what the hints
  // last drew, measured from the glyphs themselves, and drawn again when that changes.
  const measure = glyphsFitLayout(ctx.smallScreen) ? seatGlyphMeasure(ctx) : null;
  model.team.forEach((seat, index) => {
    const row = layout.rows[index]!;
    // Registered like any card on the table: a beat on this hero ("−4")
    // floats off the row, a heal aimed at them rings it, and a tap reads them.
    // A seat providing a Team-Up character gets its ring beside the row, which gives up the width.
    const rings = ctx.teamUpRings;
    const badges = (!seat.eliminated && rings?.byPlayer.get(seat.playerId)) || [];
    const beside = rowRings(
      row,
      badges.map((badge) => `${badge.key}@${seat.identityInstanceId}`),
      ringDiameterFor(rings?.smallScreen ?? false),
    );
    const drawn = beside.row;
    ctx.frame.hitRects.set(seat.identityInstanceId, drawn);
    // A seat holding an Action for this turn (RRG "Player Turn", pp. 34-35): a button takes the board to that seat.
    const room = seatContext();
    const acts =
      !seat.eliminated &&
      seatsHere(appSession().store.state.offTurnSeats, room?.room ?? null, room?.seatGame ?? false).includes(
        seat.playerId,
      );
    // View: only from an idle table the board's own seat is on (a selection in progress, or acting off turn, keeps it).
    // The villain phase replaying on the docked table offers it too (#1237): a decision there (threat or damage, who
    // defends) is the time to read the team's hands. Peril keeps the hands face down (`view/seat-peek.ts`).
    const views =
      !seat.eliminated && ctx.controller.selection.kind === "idle" && appSession().store.state.offTurnSeat === null;
    // The row's text keeps clear of the chips at its right end, and of each one's shortcut glyph left of it (#1079).
    // A narrow rail (a tablet's) narrows the chips and the glyphs before it gives up a glyph (`view/seat-chip-fit.ts`).
    const seatIndex = appSession().store.state.game?.players.findIndex((p) => p.playerId === seat.playerId) ?? -1;
    const chipHeight = layout.rowStyle === "one-line" ? drawn.height - 2 : 24;
    const fit = seatChipFit({
      rowWidth: drawn.width,
      chipHeight,
      textBudget: seatTextBudget(layout.rowStyle, drawn.height),
      views,
      acts,
      measure: measure ? (button, base) => measure(button, seatIndex, base) : null,
    });
    const reserve = seatChipReserve(fit, views, acts);
    const chips = reserve.chips;
    const chipReserve = reserve.all;
    if (seat.eliminated) drawEliminatedSeat(scene, drawn, seat, layout.rowStyle);
    const pictures = seat.eliminated ? [] : drawLiveSeat(ctx, drawn, seat, layout.rowStyle, chipReserve, chips);
    ctx.makeTapTarget(drawn, seat.identityInstanceId, () => ctx.inspect(seat.identityInstanceId));
    // After the row, so a card pictured on it wins the pointer: hover and tap read the card, not the hero.
    for (const { rect: at, id } of pictures) {
      if (!ctx.frame.hitRects.has(id)) ctx.frame.hitRects.set(id, at);
      makeAttachedTap(ctx, at, id, seat.identityInstanceId, () => ctx.inspect(id));
    }
    if (!seat.eliminated)
      drawDealtPile(ctx, drawn, "seat", seat.playerId, seat.dealtFacedown, layout.rowStyle === "one-line");
    const oneLine = layout.rowStyle === "one-line";
    const chipAt = (fromRight: number): Rect =>
      oneLine
        ? {
            x: drawn.x + drawn.width - fit.chip - fit.gap - fromRight,
            y: drawn.y + 1,
            width: fit.chip,
            height: drawn.height - 2,
          }
        : {
            x: drawn.x + drawn.width - fit.chip - fit.gap - fromRight,
            y: drawn.y + drawn.height - 28,
            width: fit.chip,
            height: 24,
          };
    // One person plays every seat: View shows this seat's side of the table, hand and all, to read (`view/seat-peek.ts`).
    if (views)
      drawSeatView(
        ctx,
        chipAt(acts ? fit.chip + fit.gap + fit.actGap : 0),
        seat.playerId,
        fit.viewGlyph && fit.glyph !== null ? { height: fit.glyph, room: fit.leadGap - 3 } : null,
      );
    if (acts)
      drawSeatAct(
        ctx,
        chipAt(0),
        seat.playerId,
        fit.actGlyph && fit.glyph !== null
          ? { height: fit.glyph, room: views ? fit.actGap + fit.gap - 3 : fit.leadGap - 3 }
          : null,
      );
    const strip = layout.chips[index];
    if (strip)
      drawSeatChips(
        ctx,
        strip,
        usable.filter((card) => card.seatId === seat.playerId),
      );
    if (rings) {
      for (const slot of beside.slots) {
        const badge = badges.find((candidate) => slot.key === `${candidate.key}@${seat.identityInstanceId}`);
        if (badge) drawTeamUpRing(scene, slot, badge, rings);
      }
    }
  });
}

/**
 * The team rail's View (or Back, on the row of the seat a peek left): it shows that seat's side of the table to read,
 * and wears the seat's combo, LB + a face button by seat order, which presses it from the pad.
 */
function drawSeatView(ctx: BoardDrawContext, chip: Rect, playerId: PlayerId, glyph: RailGlyph | null): void {
  const { store } = appSession();
  const game = store.state.game;
  if (!game) return;
  const home = store.state.peekSeat !== null && store.state.perspectiveId === playerId;
  const look = (): void => {
    if (home) store.endSeatPeek();
    else store.peekAtSeat(playerId);
  };
  const button = new McButton(ctx.scene, {
    kind: home ? "primary" : "secondary",
    label: home ? "Back" : "View",
    type: typeRole.label,
    rect: chip,
    onClick: look,
  });
  ctx.frame.buttons.push(button);
  ctx.frame.seatViewRects.set(playerId, chip);
  // While the villain phase is up it owns the keys and the pad, and hands these combos on (`BoardScene.pressSeatView`).
  const seatIndex = game.players.findIndex((player) => player.playerId === playerId);
  const slot = seatPeekSlot(seatIndex);
  if (slot === null) return;
  ctx.frame.seatViews.set(slot, look);
  if (glyph !== null) drawSeatRailGlyph(ctx, chip, "view", seatIndex, glyph);
}

/** A seat chip's glyph as laid out: its base height, and the width left of the chip it must fit in. */
interface RailGlyph {
  readonly height: number;
  readonly room: number;
}

/** What the team rail is laid out for, per Board scene (#1079): the hints' last input, and the glyphs measured for it. */
interface RailLook {
  readonly key: string;
  readonly snapshot: InputHintsSnapshot;
  /** Measured glyph sizes, kept across redraws until the look changes, a texture lands or a glyph outgrew its room. */
  readonly sizes: Map<string, GlyphSize | null>;
  /** Whether a glyph outgrowing its room already asked for a measure again: once per look, so it never loops. */
  remeasured: boolean;
}
const railLooks = new WeakMap<Phaser.Scene, RailLook>();
const railTextureWatch = new WeakSet<Phaser.Scene>();
/** Every pad glyph picture's texture key starts with this (`ui/pad-glyph-textures.ts`). */
const PAD_GLYPH_TEXTURE_PREFIX = padGlyphTextureKey("" as never, "ink").split(":")[0]! + ":";

/**
 * The look the rail is laid out for: the hints' own input, or with no glyphs showing (a mouse, a touch, hints off) the
 * keyboard's, so the chips keep the same places whichever of those is in use and never move under a press.
 */
function railLookOf(snapshot: InputHintsSnapshot): { readonly key: string; readonly snapshot: InputHintsSnapshot } {
  const set = glyphSetOf(snapshot.state, snapshot.settings.inputGlyphs, snapshot.settings.glyphSource);
  const used: InputHintsSnapshot =
    set === null
      ? { ...snapshot, settings: { ...snapshot.settings, inputGlyphs: true, glyphSource: "keyboard" } }
      : snapshot;
  const specs = (["view", "act"] as const).map((button) =>
    (seatRailGlyphSpecs(button, 0, used.state, used.settings, null) ?? [])
      .map((spec) => `${spec.label}:${spec.kind === "pad" ? (spec.art ?? spec.shape) : "key"}`)
      .join("+"),
  );
  return { key: [used.settings.glyphSize, ...specs].join("|"), snapshot: used };
}

/**
 * The drawn size of a seat chip's glyph (`seatRailGlyphSpecs`) at a base height, measured from an `McInputGlyph` built
 * the way the hints build it, for the input the hints last drew; null until the hints have drawn with a keyboard or a
 * pad. The rail takes up a change (input, labels, swap, hint size, a pad picture that finished loading) at its next
 * draw, and never draws itself for it: a draw between a press and its release would rebuild the chip and lose the
 * press. Until then a glyph that no longer fits its room is simply not drawn.
 */
function seatGlyphMeasure(
  ctx: BoardDrawContext,
): ((button: SeatChipButton, seatIndex: number, base: number) => GlyphSize | null) | null {
  const { scene } = ctx;
  ctx.hints.onSnapshot((snapshot) => {
    const { key, snapshot: used } = railLookOf(snapshot);
    const was = railLooks.get(scene);
    if (was?.key === key) return;
    // Taken up at the rail's next draw, never by a draw of its own: a redraw now could land between a press and its
    // release (a mouse press is what switches the hints' input) and rebuild the chip under it, losing the press.
    railLooks.set(scene, { key, snapshot: used, sizes: new Map(), remeasured: false });
  });
  // Before the hints have delivered anything, the input as it stands now: the first layout is then already the one
  // the glyphs need, so it does not change under the first press.
  if (!railLooks.has(scene)) {
    const look = railLookOf({ state: inputDevice(), settings: appSession().settings, openness: 1 });
    railLooks.set(scene, { ...look, sizes: new Map(), remeasured: false });
  }
  const look = railLooks.get(scene);
  if (!look) return null;
  if (!railTextureWatch.has(scene)) {
    railTextureWatch.add(scene);
    // A pad picture decoding changes a glyph's width: forget the sizes measured before it. Only the pad glyph
    // pictures count, and the sizes are measured again at the next draw.
    const onTexture = (key: string): void => {
      if (!key.startsWith(PAD_GLYPH_TEXTURE_PREFIX)) return;
      const now = railLooks.get(scene);
      if (!now || now.sizes.size === 0) return;
      now.sizes.clear();
    };
    scene.textures.on("addtexture", onTexture);
    scene.events.once("shutdown", () => {
      scene.textures.off("addtexture", onTexture);
      railTextureWatch.delete(scene);
    });
  }
  const { state, settings } = look.snapshot;
  return (button, seatIndex, base) => {
    const at = `${button}|${seatIndex}|${base}`;
    if (look.sizes.has(at)) return look.sizes.get(at)!;
    const specs = seatRailGlyphSpecs(button, Math.max(0, seatIndex), state, settings, null);
    let size: GlyphSize | null = null;
    if (specs) {
      const height = scaledGlyphHeight(base, settings.glyphSize);
      const glyph = new McInputGlyph(scene, 0, 0, specs, { height });
      size = { width: glyph.fullWidth, height };
      glyph.destroy();
    }
    look.sizes.set(at, size);
    return size;
  };
}

/**
 * A glyph drew wider than the room measured for it (a font still loading when it was measured): it stays off the
 * table, and the sizes are measured again at the rail's next draw. Never a redraw of its own: this runs as the hints
 * re-place on a mouse move, a frame before a press may land, and a redraw then would rebuild the chip under the press.
 */
function remeasureRail(scene: Phaser.Scene): void {
  const look = railLooks.get(scene);
  if (!look || look.remeasured) return;
  look.remeasured = true;
  look.sizes.clear();
}

/**
 * The team rail's Act, on a seat holding an Action for this turn (RRG "Player Turn", pp. 34-35): it takes the board to
 * that seat. It wears RB + the seat's face button on a pad and Shift + the seat's F key on the keyboard (#1079).
 */
function drawSeatAct(ctx: BoardDrawContext, chip: Rect, playerId: PlayerId, glyph: RailGlyph | null): void {
  const act = (): void => void appSession().store.takeOffTurnSeat(playerId);
  ctx.frame.buttons.push(
    new McButton(ctx.scene, { kind: "secondary", label: "Act", type: typeRole.label, rect: chip, onClick: act }),
  );
  const game = appSession().store.state.game;
  if (!game) return;
  const seatIndex = game.players.findIndex((player) => player.playerId === playerId);
  const slot = seatActSlot(seatIndex);
  if (slot === null) return;
  ctx.frame.seatActs.set(slot, act);
  if (glyph !== null) drawSeatRailGlyph(ctx, chip, "act", seatIndex, glyph);
}

/** A seat chip's shortcut glyph, left of the chip: its combo on a pad, its chord on the keyboard. */
function drawSeatRailGlyph(
  ctx: BoardDrawContext,
  chip: Rect,
  button: "view" | "act",
  seatIndex: number,
  glyph: RailGlyph,
): void {
  ctx.hints.custom(
    // Under a hold layer the triggers mean other things, and a direct pick owns the combos while it is open.
    (_set, snapshot, layer, held) =>
      layer === null && ctx.controller.pickIds() === null
        ? seatRailGlyphSpecs(button, seatIndex, snapshot.state, snapshot.settings, held)
        : null,
    glyph.height,
    // Never on the chip before it or the hero's text: a glyph wider than its room is not drawn, and the rail measures
    // again (a font or a picture that was still loading when it was measured).
    ({ width, full, height }) => {
      if (chip.height < height) return null;
      if (full > glyph.room) {
        remeasureRail(ctx.scene);
        return null;
      }
      return { x: chip.x - width - 3, y: chip.y + chip.height / 2 };
    },
    { ground: "ink" },
  );
}

/** One chip per usable card, side by side under the seat's row: "▶ Plot Convenience". A tap opens it in Inspect. */
function drawSeatChips(ctx: BoardDrawContext, strip: Rect, cards: readonly OtherSeatAbilityCard[]): void {
  const { scene } = ctx;
  const gap = 4;
  const width = (strip.width - gap * (cards.length - 1)) / cards.length;
  cards.forEach((card, index) => {
    const chip: Rect = { x: strip.x + index * (width + gap), y: strip.y, width, height: strip.height };
    const g = scene.add.graphics();
    paintPanel(g, chip, "card", targetState(ctx.controller.selection, card.instanceId));
    fitText(
      scene.add
        .text(
          chip.x + 6,
          chip.y + chip.height / 2,
          `\u25b6 ${card.name}`,
          textStyle(typeRole.label, signal.heal.hex, 1),
        )
        .setOrigin(0, 0.5),
      width - 12,
      typeRole.label.size,
    );
    ctx.frame.hitRects.set(card.instanceId, chip);
    ctx.makeTapTarget(chip, card.instanceId, () => ctx.inspect(card.instanceId));
  });
}

function drawLiveSeat(
  ctx: BoardDrawContext,
  row: Rect,
  seat: SeatRow,
  rowStyle: TeamLayout["rowStyle"],
  /** Width the Act and View chips take at the row's right end, and View's combo glyph, which text on their lines keeps clear of. */
  chipReserve = 0,
  /**
   * The chips alone: the yellow Team-Up blurb wraps to two short lines and keeps clear of only these, since View's
   * glyph (shown only with a pad in hand) would leave it too narrow to read.
   */
  chipsOnly = chipReserve,
): readonly { readonly rect: Rect; readonly id: InstanceId }[] {
  const { scene } = ctx;
  const attached = seat.attachments.map((attachment) => attachment.name);
  const rg = scene.add.graphics();
  paintPanel(rg, row, "card", targetState(ctx.controller.selection, seat.identityInstanceId));
  const dim = dimAlpha(ctx.controller.selection, seat.identityInstanceId);
  // A status card leaving this seat's hero flashes the whole row, even when the row is too short for its pips.
  drawStatusClearFlash(scene, row, ctx.motion.statusClearFlash(seat.identityInstanceId));
  const rightColumn = 58;
  const offsets = seatLineOffsets(row.height);
  const hp = seat.hp ? `${seat.hp.current}/${seat.hp.max} HP` : "\u2014";
  const form = seat.form === "hero" ? "Hero" : "Alter-ego";
  if (rowStyle === "one-line") {
    // No room for a second line: the name left, and what matters most (turn marker, HP) on the right. An encounter card
    // on the hero (the Power Stone) is named too, where the hero's own name keeps its room.
    const words = [
      seat.dealtFacedown.length > 0 ? dealtWords(seat.dealtFacedown.length) : "",
      seat.isFirstPlayer ? "1st" : "",
      seat.done ? "done" : "",
      hp,
    ].filter(Boolean);
    const right = label(
      scene,
      row.x + row.width - 6 - chipReserve,
      row.y + row.height / 2,
      [...attached, ...words].join(" · ").toUpperCase(),
      typeRole.label,
      surface.ink.hex,
      ink.label * dim,
    ).setOrigin(1, 0.5);
    if (attached.length > 0 && row.width - 18 - right.width - chipReserve < 60)
      right.setText(words.join(" · ").toUpperCase());
    fitText(
      scene.add
        .text(row.x + 6, row.y + row.height / 2, seat.name, textStyle(typeRole.rowTitle, surface.ink.hex, dim))
        .setOrigin(0, 0.5),
      row.width - 18 - right.width - chipReserve,
      typeRole.rowTitle.size,
    );
    return [];
  }
  // Facedown cards dealt to this hero ride on the name line (`dealt-pile.ts`): the name gives up the width they take.
  const pile = seat.dealtFacedown.length > 0 ? dealtPileParts(row, "seat") : null;
  fitText(
    scene.add.text(row.x + 6, row.y + offsets.name, seat.name, textStyle(typeRole.rowTitle, surface.ink.hex, dim)),
    pile ? Math.max(40, pile.rect.x - 6 - (row.x + 6)) : row.width - 12 - rightColumn,
    typeRole.rowTitle.size,
  );
  // "turn done" sits at the right of this line, and a Team-Up ring takes the row's right edge: when the line does not
  // fit, it drops its least important part first (the hand count, then the form) rather than shrink to nothing.
  // The first player token takes the row's top right corner (`board/first-player-token.ts`), so "turn done" sits left of it.
  const tokenReserve = seat.isFirstPlayer ? 40 : 0;
  // A two-line row's chips sit on its detail line.
  const lineReserve = row.height < 52 ? chipReserve : 0;
  const room = row.width - 12 - (seat.done ? 84 : 0) - tokenReserve - lineReserve;
  const detail = label(scene, row.x + 6, row.y + offsets.detail, "", typeRole.label, surface.ink.hex, ink.label * dim);
  // A row too short for the status pips below spells its statuses out on this line instead, so "stunned" is never lost,
  // and names the encounter cards on the hero.
  // Where both do not fit, the statuses win: they change what the hero can do next.
  const statuses = seat.statuses.map((entry): string => entry.status);
  const flags = row.height < 52 ? [[...attached, ...statuses], statuses].filter((words) => words.length > 0) : [];
  const candidates = [`${form} \u00b7 ${hp} \u00b7 ${seat.handCount} cards`, `${form} \u00b7 ${hp}`, hp];
  const withFlags = flags.flatMap((words) => candidates.map((candidate) => [...words, candidate].join(" \u00b7 ")));
  for (const candidate of [...withFlags, ...candidates]) {
    detail.setText(candidate.toUpperCase());
    if (detail.width <= room) break;
  }
  fitText(detail, room, typeRole.label.size);
  // The first player token itself sits at the right of the name line (`board/first-player-token.ts`).
  if (seat.done) {
    label(
      scene,
      row.x + row.width - 6 - tokenReserve - lineReserve,
      row.y + offsets.detail,
      "turn done",
      typeRole.label,
      signal.heal.hex,
      ink.body,
    ).setOrigin(1, 0);
  }

  // Third line: statuses as the design's pips, then anything aimed at or lent
  // to this seat — the things that change what this hero can do next.
  if (row.height < 52) return [];
  const lineY = row.y + 37;
  let cursor = row.x + 6;
  // The encounter cards on this hero (the Power Stone) as small pictures down the row's left, where it is tall enough
  // for a readable one; the caution line beside them names them either way.
  const pictures: { rect: Rect; id: InstanceId }[] = [];
  const thumbHeight = row.y + row.height - 4 - lineY;
  const thumbWidth = Math.round(thumbHeight * CARD_ASPECT);
  if (thumbWidth >= THUMB_MIN_WIDTH) {
    for (const attachment of seat.attachments) {
      if (cursor + thumbWidth > row.x + row.width * 0.5 - chipReserve / 2) break;
      if (!hasPicture(ctx, attachment)) continue;
      const rect: Rect = { x: cursor, y: lineY, width: thumbWidth, height: thumbHeight };
      drawAttachmentThumb(ctx, rect, attachment, dim, true);
      pictures.push({ rect, id: attachment.instanceId });
      cursor += thumbWidth + 4;
    }
  }
  const textLeft = cursor;
  for (const { status: name } of seat.statuses) {
    const pip = scene.add.graphics();
    pip.fillStyle(status[name].hex, dim).fillRect(cursor, lineY, 16, 16);
    pip.lineStyle(2, surface.inkOnHue.hex, dim).strokeRect(cursor, lineY, 16, 16);
    scene.add
      .text(cursor + 8, lineY + 8, name.charAt(0).toUpperCase(), {
        ...textStyle(typeRole.statSmall, name === "confused" ? surface.paper.hex : surface.inkOnHue.hex, dim),
        fontSize: "11px",
      })
      .setOrigin(0.5);
    cursor += 20;
  }
  // A faceup top card (Magik's) is public: other seats read it to plan around her upgrades and spells.
  const notes = [
    ...attached,
    ...seat.effects,
    ...seat.borrowed,
    ...(seat.shownTop ? [`top: ${seat.shownTop.name}`] : []),
  ];
  // The yellow Team-Up blurb, under the name and HP lines (and under any status or note chips): this hero's alter-ego
  // is what keeps a present pair from being playable. Skipped when the row has no room for it.
  const blurbTop = lineY + (seat.statuses.length > 0 || notes.length > 0 ? 20 : 0);
  const blurb = ctx.teamUpRings?.waiting.has(seat.playerId) === true && blurbTop + 14 <= row.y + row.height;
  if (blurb) {
    // Clear of the Act button that sits at the row's bottom right while this seat holds an Action for the turn.
    // And clear of View beside it (`drawSeatView`).
    drawTeamUpBlurb(scene, textLeft, blurbTop, row.x + row.width - 6 - textLeft - chipsOnly, dim);
  }
  if (notes.length > 0) {
    const room = Math.max(0, row.x + row.width - 6 - cursor - chipReserve);
    const cg = scene.add.graphics();
    const words = label(scene, cursor + 7, lineY + 8, notes.join(" · "), typeRole.label, signal.caution.hex, dim);
    // Beside a pictured card there is room for a second line (unless the blurb has it), so a narrow row does not cut
    // the card's name.
    const oneLine = words.height;
    let height = 16;
    if (pictures.length > 0 && !blurb && words.width > room - 10) {
      words.setWordWrapWidth(room - 10);
      if (words.height <= oneLine * 2 && words.height + 4 <= thumbHeight) height = words.height + 4;
      else words.setWordWrapWidth(null);
    }
    words.setOrigin(0, 0.5).setY(lineY + height / 2);
    cg.fillStyle(surface.ink.hex, dim).fillRect(cursor, lineY, room, height);
    cg.fillStyle(signal.caution.hex, dim).fillRect(cursor, lineY, 3, height);
    fitText(words, room - 10, typeRole.label.size);
  }
  return pictures;
}

/**
 * A defeated hero stays at the table, visibly out of it: an ink tile hatched
 * in Hero Red with the name struck through and ELIMINATED stamped across.
 * Graying the row was all this used to do, and next to a stale "done" it read
 * as a hero sitting out a turn — three seats died over two rounds unnoticed.
 */
function drawEliminatedSeat(scene: Phaser.Scene, row: Rect, seat: SeatRow, rowStyle: TeamLayout["rowStyle"]): void {
  const offsets = seatLineOffsets(row.height);
  const rg = scene.add.graphics();
  rg.fillStyle(surface.ink.hex, 1).fillRect(row.x, row.y, row.width, row.height);
  hatchRect(rg, row, accent.heroRed.hex, 0.3, 12, 3);
  rg.lineStyle(2, accent.heroRed.hex, 1).strokeRect(row.x, row.y, row.width, row.height);

  const name = scene.add.text(
    row.x + 6,
    row.y + (rowStyle === "one-line" ? Math.max(1, (row.height - 14) / 2) : offsets.name),
    seat.name,
    textStyle(typeRole.rowTitle, surface.paper.hex, 0.6),
  );
  fitText(name, row.width * 0.5, typeRole.rowTitle.size);
  rg.lineStyle(2, surface.paper.hex, 0.8).lineBetween(
    name.x - 2,
    name.y + name.height / 2,
    name.x + name.width + 2,
    name.y + name.height / 2,
  );
  if (rowStyle === "two-line") {
    label(
      scene,
      row.x + 6,
      row.y + offsets.detail,
      t(seat.sittingOut ? "board.seat.sittingOutLine" : "board.seat.defeatedLine"),
      typeRole.label,
      surface.paper.hex,
      ink.meta,
    );
  }

  const stamp = scene.add
    .text(
      row.x + row.width - 8,
      row.y + row.height / 2,
      t(seat.sittingOut ? "board.seat.sittingOut" : "board.seat.eliminated"),
      {
        ...textStyle(typeRole.barTitle, accent.heroRed.hex),
        stroke: cssOf(surface.ink.hex),
        strokeThickness: 3,
      },
    )
    .setOrigin(1, 0.5)
    .setAngle(-6)
    .setLetterSpacing(1);
  fitText(stamp, row.width * 0.48, typeRole.barTitle.size);
}
