/** The villain's side of the table: the active villain in its own spot, the rest of its cards beside it. */

import { ownArt } from "../card-lift.js";
import { t, tPlural } from "../../../i18n/translate.js";
import { accent, signal, surface, typeRole } from "../../../tokens.js";
import { textStyle } from "../../../ui/theme.js";
import { overlaps } from "../../../view/attachment-thumbs.js";
import type { BoardModel, CharacterPanel, VillainPanel } from "../../../view/board-model.js";
import { inactiveKeywordNote } from "../../../view/keyword-tags.js";
import { CARD_ASPECT, type Rect } from "../../../view/layout.js";
import { schemesMirrored } from "../../../view/loose-schemes.js";
import { OTHER_CARD } from "../../../view/loose-enemies.js";
import { splitMissionArea } from "../../../view/mission-area-layout.js";
import { drawCharacter } from "../character-panel.js";
import { drawAttachmentEdges } from "./attachment-edges.js";
import type { BoardDrawContext } from "../context.js";
import type { VillainSpot } from "../zone-drawers.js";
import { drawCompactVillain, drawEnvironment, drawTileChip } from "../zones.js";
import { slidesAs } from "../slide-tag.js";
import { besideOwner, cardsPlace, lieOfRects } from "../../../view/card-group.js";
import { minionRects } from "../../../view/minion-layout.js";
import { villainPeek } from "../../../view/villain-peek.js";
import { hostOfGroup, villainPlaceOf, type StackGroup } from "../../../view/stack-state.js";
import {
  ATTACHED_READ,
  attachedBlock,
  MINION_READ,
  villainRow,
  type AttachedBlock,
} from "../../../view/villain-row.js";
import { drawBesideGroups, drawCardGroup, drawHeld, drawLoneCard, type GroupItem } from "./card-group.js";
import { withoutGoalTiles } from "./goal-tile.js";
import { attachmentItem, heldBy, minionItem } from "./group-items.js";
import { drawCardMarks } from "./marks.js";
import { withoutCaptivesShown } from "../../../view/loose-captives.js";
import { shownName } from "../../../view/shown-name.js";
import { appSession } from "../../../session.js";

/** The strip over the minions that says no villain is in play, on a table with no spot of his own. */
const CAPTION_ROOM = 18;
/** Where an attachment prints its bonus burst, as a share of the card's foot. */
const PRINTED_BONUS = 0.2;

export function drawLooseEnemies(
  ctx: BoardDrawContext,
  zone: Rect,
  all: BoardModel,
  { villain, villainAside }: VillainSpot,
): void {
  // A captive ally lies under the scheme that holds it where that scheme is drawn with its lines, else here.
  const model = withoutGoalTiles(withoutCaptivesShown(all, ctx.frame.captivesShown), ctx.frame.goalTiled);
  const active = villainAside ? null : model.villain;
  const own = villainAside ? null : villain;
  // Several villains: the active one is the card, the rest are tiles in the order they act.
  const others = model.villains
    .filter((one) => one.panel.instanceId !== model.villain?.instanceId)
    .sort((a, b) => (a.activationOrder ?? 0) - (b.activationOrder ?? 0));
  const otherCards = others.some((other) => !other.defeated && pressesMore(ctx, other.panel));
  // A villain with a side of his own shows no cards on it: what is attached to him lies at the head of his row.
  const attached = villainAside ? (model.villain?.attachments ?? []) : [];
  const usual = ctx.cardScale > 1 ? roomIn(ctx.standardZones, ctx, model, villain !== null && !villainAside) : null;
  const row = {
    otherVillains: others.length,
    otherCards,
    minions: model.minions.length,
    environments: model.environments.length,
    ...(ctx.minions ? { minionChoice: ctx.minions.choice } : {}),
  };
  const usualRest = usual && attachedBlock(attached.length, { ...row, rect: usual.rect })?.rest;
  const standard = usual && { ...usual, rect: usualRest ?? usual.rect };
  // A row on its way to another size keeps the way its cards will lie there, or they would change size back and forth.
  const settled =
    standard || attached.length === 0 ? null : (roomIn(ctx.settledZones, ctx, model, false)?.rect ?? null);
  const block = settled
    ? attachedBlock(attached.length, { ...row, rect: settled }, zone)
    : attachedBlock(attached.length, { ...row, rect: zone, ...(standard ? { standard } : {}) });
  // What is attached to him is a group too: opened, it takes the larger part of the row.
  const theirs = attached.length > 0 ? model.villain : null;
  // Where his row can spare it, his attachments peek out beside him as card edges instead.
  const peek =
    own && active
      ? villainPeek({
          spot: own,
          zone,
          attached: active.attachments.length,
          minions: model.minions.length,
          otherVillains: others.length,
          environments: model.environments.length,
        })
      : null;
  // Nobody to say anything about: neither a villain of his own side nor another one here.
  const noVillain = villainAside ? !model.villain && others.length === 0 : active === null;
  // His attachments fan out beside him, in the part of his spot his card leaves.
  const attachedOut = ctx.stacks.opened === "attached" && own !== null && !peek;
  const spot = attachedOut
    ? { ...own, width: Math.min(own.height * CARD_ASPECT, own.width * 0.42) }
    : (peek?.spot ?? own);
  const {
    layout,
    theirs: theirArea,
    folded,
    rect,
  } = villainRow(
    {
      zone: peek?.zone ?? zone,
      block,
      attached: attached.length,
      out: villainPlaceOf(ctx.stacks.opened),
      foldsForSchemes: ctx.cardGroups?.foldsForSchemes === true,
    },
    {
      villain: spot,
      hasVillain: active !== null,
      otherVillains: others.length,
      otherCards,
      minions: model.minions.length,
      environments: model.environments.length,
      captionRoom: noVillain && own === null ? CAPTION_ROOM : 0,
      ...(standard ? { standard } : {}),
      mirrored: schemesMirrored(ctx.standardZones),
    },
  );
  if (active && layout.villain) {
    drawGroupedVillain(ctx, layout.villain, active, model, peek?.room ?? null);
    if (attachedOut) {
      const x = layout.villain.x + layout.villain.width + 12;
      drawAttachedFan(ctx, { ...own, x, width: own.x + own.width - x }, active);
    }
  } else if (noVillain) {
    const spot = own ?? rect;
    ctx.scene.add.text(spot.x + 8, spot.y + 2, t("board.noVillain"), textStyle(typeRole.label, surface.paper.hex, 0.8));
  }
  if (theirArea && theirs) drawAttachedFan(ctx, theirArea, theirs);
  else if (folded?.attached && theirs) drawAttachedFan(ctx, folded.attached, theirs, folded.attached, "attached", true);
  else if (block && theirs) {
    const area = blockArea(block);
    drawAttachedFan(ctx, area, theirs, area, "attached");
  }
  others.forEach((other, index) => drawOtherVillain(ctx, layout.others[index]!, other));
  model.environments.forEach((environment, index) => {
    const slot = folded?.environments[index] ?? layout.environments[index]!;
    drawEnvironment(ctx, slot, environment);
    drawCardMarks(ctx, slot, environment.instanceId);
  });
  drawGroupedMinions(ctx, layout.minionArea, model);
}

/** The villain as his card with his numbers, and what is attached to him as edges beside it, else on its badge. */
function drawGroupedVillain(
  ctx: BoardDrawContext,
  card: Rect,
  active: CharacterPanel,
  model: BoardModel,
  edgeRoom: Rect | null,
): void {
  const from = ctx.scene.children?.list.length ?? 0;
  const id = active.instanceId;
  drawBesideGroups(ctx, id, {
    look: "whole",
    rect: card,
    draw: (at) => {
      // Behind him, so they are drawn first.
      if (edgeRoom) drawAttachmentEdges(at, card, active.attachments, edgeRoom, id, PRINTED_BONUS);
      drawActiveVillain(at, card, { ...active, attachments: [] }, model);
    },
  });
  const held = edgeRoom || ctx.stacks.opened === "attached" ? undefined : heldBy(ctx, active);
  if (held) drawHeld(ctx, { id, held }, card, card, "whole");
  slidesAs(ctx.scene, from, id);
  ownArt(ctx.frame, ctx.scene, id, from);
}

/** The place `attachedBlock` gave the attached cards, its caption included. */
function blockArea({ caption, cards }: AttachedBlock): Rect {
  const last = cards.at(-1)!;
  return {
    x: caption.x,
    y: caption.y,
    width: caption.width,
    height: last.y + last.height - caption.y,
  };
}

/** What is attached to `host`, fanned out in `area`. */
export function drawAttachedFan(
  ctx: BoardDrawContext,
  area: Rect,
  host: CharacterPanel,
  over: Rect = area,
  group: StackGroup = ctx.stacks.opened!,
  beside = false,
  /** How one is drawn as a tile, in a row too low for whole cards. */
  tileOf?: (chip: CharacterPanel["attachments"][number]) => GroupItem["tile"],
): void {
  const words = t("board.side.attachedTo", {
    name: shownName(appSession().store.state.game, host.instanceId, host.name),
  });
  const items = host.attachments.map((each) => ({
    ...attachmentItem(each, host.instanceId),
    ...(tileOf ? { tile: tileOf(each) } : {}),
  }));
  drawCardGroup(ctx, items, {
    group,
    area,
    aspect: CARD_ASPECT,
    numbered: false,
    readable: ATTACHED_READ,
    rowShare: 0.5,
    heading: { words, over, beside },
    sheet: () =>
      ctx.openPile(
        words,
        host.attachments.map((each) => each.instanceId),
      ),
  });
}

/**
 * The minions as one group. The one whose attachments are out stands beside them with those fanned out, and the others
 * keep together.
 */
function drawGroupedMinions(ctx: BoardDrawContext, area: Rect, model: BoardModel): void {
  const { minions } = model;
  const host = minions.find((minion) => minion.instanceId === hostOfGroup(ctx.stacks.opened));
  const others = minions.filter((minion) => minion !== host);
  const place = host ? besideOwner(area, host.attachments.length, others.length) : { own: area, rest: area };
  if (host) {
    const { own } = place;
    const cards = cardsPlace(own);
    const height = cards.height - 12;
    const width = Math.min(height * CARD_ASPECT, own.width * 0.48);
    const card = { x: own.x, y: cards.y + 6, width, height: width / CARD_ASPECT };
    const x = card.x + card.width + 10;
    drawAttachedFan(ctx, { ...own, x, width: own.x + own.width - x }, host, own);
    drawLoneCard(ctx, minionItem(ctx, host, { bare: true }), card);
  }
  if (!place.rest || others.length === 0) return;
  const count = others.length;
  // Minions on different heroes never strike the same one, so a sum of theirs says nothing.
  const together = new Set(others.map((minion) => minion.engagedWith)).size === 1;
  const attack = others.reduce((total, minion) => total + attackOf(minion), 0);
  const choice = ctx.minions?.choice ?? "auto";
  const words = tPlural("board.group.minions", count);
  drawCardGroup(
    ctx,
    others.map((minion) => minionItem(ctx, minion)),
    {
      group: "enemies",
      area: place.rest,
      aspect: CARD_ASPECT,
      numbered: true,
      readable: MINION_READ,
      heading: { words, ...(together && attack > 0 ? { note: t("board.group.attack", { count: attack }) } : {}) },
      sheet: () =>
        ctx.openPile(
          words,
          others.map((minion) => minion.instanceId),
        ),
      stacked: choice === "stack",
      ...((choice === "row" || choice === "grid") && !host
        ? { lie: (at: Rect) => lieOfRects(minionRects(choice, at, count, { compact: false })) }
        : {}),
    },
  );
}

/** What `minion` hits for; a dash or an X counts for nothing. */
export const attackOf = (minion: CharacterPanel): number =>
  Number(minion.stats.find((stat) => stat.label === "ATK")?.value) || 0;

/** This drawer's rects in other zones than those being drawn (the Standard card size's, or a panel's arrival), the scenario's areas taken off the foot as the board takes them. */
function roomIn(
  zones: BoardDrawContext["standardZones"],
  ctx: BoardDrawContext,
  model: BoardModel,
  ownSpot: boolean,
): { readonly rect: Rect; readonly villain: Rect | null } | null {
  const { enemies, villain } = zones;
  if (!enemies) return null;
  // On a tabbed board a neutral area sits with the schemes, not under the enemies (`board.ts`).
  const areas = model.scenarioPlayAreas.filter((area) => !(ctx.tabbed && area.neutral));
  const rect = splitMissionArea(enemies, areas.length > 0, { neutral: areas.some((area) => area.neutral) }).enemies;
  return rect && { rect, villain: ownSpot ? villain : null };
}

/** Whether a villain has targets of its own to press: an attachment, or a usable ability. */
const pressesMore = (ctx: BoardDrawContext, panel: CharacterPanel): boolean =>
  panel.attachments.length > 0 || ctx.controller.abilityLine(panel.instanceId) !== null;

/** The active villain: a bare card at the right of its spot. */
function drawActiveVillain(ctx: BoardDrawContext, card: Rect, active: CharacterPanel, model: BoardModel): void {
  const dropped: string[] = [];
  drawCharacter(ctx, card, active, {
    shape: "card",
    // What is attached to him is drawn by `drawGroupedVillain`, never as chips on the card.
    attachmentsElsewhere: true,
    onTagDropped: (tag) => dropped.push(tag),
  });
  const seat =
    model.villains.length > 1 ? model.villains.find((one) => one.panel.instanceId === active.instanceId) : undefined;
  drawVillainTags(ctx, card, active, seat, dropped);
}

/**
 * Another villain: a small tile with its health and turn order. A tile answers for the villain alone, so one with an
 * attachment or a usable ability is drawn as a card where the slot holds one, which keeps a target for each.
 */
function drawOtherVillain(ctx: BoardDrawContext, slot: Rect, other: VillainPanel): void {
  const { panel } = other;
  const holdsCard = slot.width >= OTHER_CARD.width && slot.height >= OTHER_CARD.height;
  if (other.defeated || !holdsCard || !pressesMore(ctx, panel)) {
    drawCompactVillain(ctx, slot, other);
    return;
  }
  const height = Math.min(slot.height, slot.width / CARD_ASPECT);
  const card: Rect = { x: slot.x, y: slot.y, width: Math.floor(height * CARD_ASPECT), height: Math.floor(height) };
  const dropped: string[] = [];
  drawCharacter(ctx, card, panel, { shape: "card", onTagDropped: (tag) => dropped.push(tag) });
  drawVillainTags(ctx, card, panel, other, dropped);
}

/**
 * What a bare card does not say: which of several villains it is (active, turn order, area), facedown boost cards, a
 * granted keyword its strips had no room for, and any lasting effect or switched-off keyword. Words on small plates,
 * clear of the stat badges and any attachment the card pictures.
 */
function drawVillainTags(
  ctx: BoardDrawContext,
  card: Rect,
  panel: CharacterPanel,
  seat: VillainPanel | undefined,
  dropped: readonly string[],
): void {
  const tags: { readonly words: string; readonly fill: number }[] = [];
  const plain = (words: string | null): void => {
    if (words) tags.push({ words, fill: surface.ink.hex });
  };
  if (panel.unhurtable) tags.push({ words: t("board.tag.unhurtable"), fill: accent.heroRed.hex });
  if (seat?.active) tags.push({ words: t("board.chip.active"), fill: signal.heal.hex });
  if (seat && seat.activationOrder !== null) plain(t("board.chip.order", { order: seat.activationOrder }));
  plain(seat?.areaLabel?.toUpperCase() ?? null);
  if (panel.boostCount > 0) plain(t("board.note.boostHidden", { count: panel.boostCount }));
  dropped.forEach(plain);
  panel.effects.forEach(plain);
  plain(inactiveKeywordNote(panel.inactiveKeywords));

  const taken: Rect[] = [
    ...panel.attachments.flatMap((attachment) => ctx.frame.hitRects.get(attachment.instanceId) ?? []),
    ...[...ctx.frame.statRects].flatMap(([key, rect]) => (key.startsWith(`${panel.instanceId}:`) ? [rect] : [])),
  ];
  // Under the printed name and the status marks: down the right side, then the left.
  const top = card.y + Math.max(34, card.height * 0.16);
  const rows = Math.max(1, Math.floor((card.y + card.height * 0.86 - top) / 17));
  const spots: Rect[] = [card.x + card.width * 0.42, card.x + 4].flatMap((x) =>
    Array.from({ length: rows }, (_unused, at) => ({ x, y: top + at * 17, width: card.width * 0.55, height: 14 })),
  );
  for (const tag of tags) {
    const spot = spots.find((candidate) => !taken.some((other) => overlaps(candidate, other))) ?? spots[0]!;
    drawTileChip(ctx.scene, spot, tag.words, spot.width, tag.fill, surface.paper.hex, 1);
    taken.push(spot);
  }
}
