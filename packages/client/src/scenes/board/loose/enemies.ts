/** The villain's side of the table: the active villain in its own spot, the rest of its cards beside it. */

import type { InstanceId } from "@mc/engine";
import { ownArt } from "../card-lift.js";
import { shakeStruck } from "./struck-card.js";
import { t, tPlural } from "../../../i18n/translate.js";
import { accent, signal, surface, typeRole } from "../../../tokens.js";
import { textStyle } from "../../../ui/theme.js";
import { overlaps } from "../../../view/attachment-thumbs.js";
import type { BoardModel, CharacterPanel, VillainPanel } from "../../../view/board-model.js";
import { inactiveKeywordNote } from "../../../view/keyword-tags.js";
import { CARD_ASPECT, type Rect } from "../../../view/layout.js";
import { schemesMirrored } from "../../../view/loose-schemes.js";
import { splitMissionArea } from "../../../view/mission-area-layout.js";
import { drawCharacter, nudge } from "../character-panel.js";
import { drawAttachmentEdges } from "./attachment-edges.js";
import type { BoardDrawContext } from "../context.js";
import type { VillainSpot } from "../zone-drawers.js";
import { drawDefeatedVillain, drawEnvironment, drawTileChip } from "../zones.js";
import { slidesAs } from "../slide-tag.js";
import {
  besideOwner,
  cardsPlace,
  groupAtEnd,
  groupSpan,
  hostBeside,
  layGroup,
  lieOfRects,
} from "../../../view/card-group.js";
import { villainAtEnd } from "../../../view/loose-enemies.js";
import { minionRects } from "../../../view/minion-layout.js";
import { ATTACHED_SHAPE, MINION_READ } from "../../../view/minions-lie.js";
import { mirrored } from "../../../view/mirror.js";
import { villainPeek } from "../../../view/villain-peek.js";
import { hostOfGroup, villainPlaceOf, type StackGroup } from "../../../view/stack-state.js";
import { attachedBlock, villainRow, type AttachedBlock } from "../../../view/villain-row.js";
import { drawBesideGroups, drawCardGroup, drawHeld, drawLoneCard, heldBadge, type GroupItem } from "./card-group.js";
import { withoutSchemesOwn } from "./beside-schemes.js";
import { attachmentItem, heldBy, minionItem } from "./group-items.js";
import { drawCardMarks } from "./marks.js";
import { isWideTable } from "../../../view/wide-table.js";
import { shownName } from "../../../view/shown-name.js";
import { villainLead } from "../../../view/tile-plates.js";
import { labelledCard } from "../../../view/villain-labels.js";
import { drawPictureTile } from "./tiles/picture-tile.js";
import { appSession } from "../../../session.js";

/** A villain's card narrower than this has little room beside its printed numbers. */
const SMALL_CARD = 110;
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
  const model = withoutSchemesOwn(all, ctx.frame.drawnBySchemes);
  const active = villainAside ? null : model.villain;
  const own = villainAside ? null : villain;
  // Several villains: the active one is the card, the rest are tiles in the order they act.
  const others = model.villains
    .filter((one) => one.panel.instanceId !== model.villain?.instanceId)
    .sort((a, b) => (a.activationOrder ?? 0) - (b.activationOrder ?? 0));
  // A villain with a side of his own shows no cards on it: what is attached to him lies at the head of his row.
  const attached = villainAside ? (model.villain?.attachments ?? []) : [];
  // He stands at the right of his row, so that is where his cards begin.
  const atEnd = villainAtEnd(ctx.standardZones, villainAside);
  const wide = isWideTable(ctx.scene.scale.gameSize);
  const usual = ctx.tableScale > 1 ? roomIn(ctx.standardZones, ctx, model, villain !== null && !villainAside) : null;
  const row = {
    otherVillains: others.length,
    minions: model.minions.length,
    environments: model.environments.length,
    ...(ctx.minions ? { minionChoice: ctx.minions.choice } : {}),
  };
  const usualRest = usual && attachedBlock(attached.length, { ...row, rect: usual.rect })?.rest;
  const standard = usual && { ...usual, rect: usualRest ?? usual.rect };
  // A row on its way to another size keeps the way its cards will lie there, or they would change size back and forth.
  const settled =
    standard || attached.length === 0 ? null : (roomIn(ctx.settledZones, ctx, model, false)?.rect ?? null);
  const sized = settled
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
  const host = model.minions.find((minion) => minion.instanceId === hostOfGroup(ctx.stacks.opened));
  const {
    block,
    layout,
    theirs: theirArea,
    folded,
    rect,
  } = villainRow(
    {
      zone: peek?.zone ?? zone,
      block: sized,
      attached: attached.length,
      out: villainPlaceOf(ctx.stacks.opened),
      foldsForSchemes: ctx.cardGroups?.foldsForSchemes === true,
      ...(ctx.minions ? { minionChoice: ctx.minions.choice } : {}),
      host: host?.attachments.length,
      atEnd,
    },
    {
      villain: spot,
      hasVillain: active !== null,
      otherVillains: others.length,
      minions: model.minions.length,
      environments: model.environments.length,
      captionRoom: noVillain && own === null ? CAPTION_ROOM : 0,
      ...(standard ? { standard } : {}),
      mirrored: schemesMirrored(ctx.standardZones),
      wide,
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
  if (theirArea && theirs) drawAttachedFan(ctx, theirArea, theirs, { atEnd });
  else if (folded?.attached && theirs)
    drawAttachedFan(ctx, folded.attached, theirs, { group: "attached", beside: true });
  else if (block && theirs) drawAttachedFan(ctx, blockArea(block), theirs, { group: "attached", atEnd });
  others.forEach((other, index) => drawOtherVillain(ctx, layout.others[index]!, other));
  model.environments.forEach((environment, index) => {
    const slot = folded?.environments[index] ?? layout.environments[index]!;
    drawEnvironment(ctx, slot, environment);
    drawCardMarks(ctx, slot, environment.instanceId);
  });
  drawGroupedMinions(ctx, layout.minionArea, model, atEnd);
}

/** The villain as his card with his numbers, and what is attached to him as edges beside it, else on its badge. */
function drawGroupedVillain(
  ctx: BoardDrawContext,
  room: Rect,
  active: CharacterPanel,
  model: BoardModel,
  edgeRoom: Rect | null,
): void {
  const from = ctx.scene.children?.list.length ?? 0;
  const id = active.instanceId;
  const { card, labels } = placeLabels(ctx, room, active, model, {
    shape: "card",
    // His card stays against the edges that peek out beside it.
    ...(edgeRoom ? { towards: edgeRoom.x < room.x ? ("left" as const) : ("right" as const) } : {}),
  });
  const held = edgeRoom || ctx.stacks.opened === "attached" ? undefined : heldBy(ctx, active);
  drawBesideGroups(ctx, id, {
    look: "whole",
    rect: card,
    draw: (at) => {
      // Behind him, so they are drawn first.
      if (edgeRoom) drawAttachmentEdges(at, card, active.attachments, edgeRoom, id, PRINTED_BONUS);
      const badge = held ? [heldBadge(card, card, "whole").at] : [];
      drawActiveVillain(at, card, { ...active, attachments: [] }, model, labels, badge);
    },
  });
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

interface AttachedFan {
  /** What the heading stands over; left out, their own place. */
  readonly over?: Rect;
  /** Where in `over` what it stands over starts, at the end of it. */
  readonly from?: number;
  /** Left out, the group that is out. */
  readonly group?: StackGroup;
  /** The heading is read upward beside them. */
  readonly beside?: boolean;
  /** `GroupPlace.atEnd`. */
  readonly atEnd?: boolean;
  /** How one is drawn as a tile, in a row too low for whole cards. */
  readonly tileOf?: (chip: CharacterPanel["attachments"][number]) => GroupItem["tile"];
}

/** How far from the left of `area` the fan of `count` attached cards starts when it lies at the right end. */
export function fanAtEndBy(area: Rect, count: number): number {
  const fan = cardsPlace(area);
  const lie = layGroup(fan, { ...ATTACHED_SHAPE, count, front: 0, opened: true });
  return Math.max(0, groupSpan(groupAtEnd(lie, fan)).left - area.x);
}

/** What is attached to `host`, fanned out in `area`. */
export function drawAttachedFan(
  ctx: BoardDrawContext,
  area: Rect,
  host: CharacterPanel,
  { over, from, group = ctx.stacks.opened!, beside = false, atEnd = false, tileOf }: AttachedFan = {},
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
    ...ATTACHED_SHAPE,
    heading: { words, beside, ...(over ? { over } : {}), ...(from === undefined ? {} : { from }) },
    atEnd,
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
function drawGroupedMinions(ctx: BoardDrawContext, area: Rect, model: BoardModel, atEnd: boolean): void {
  const { minions } = model;
  const host = minions.find((minion) => minion.instanceId === hostOfGroup(ctx.stacks.opened));
  const others = minions.filter((minion) => minion !== host);
  const place = host ? besideOwner(area, host.attachments.length, others.length) : { own: area, rest: area };
  const turned = (part: Rect): Rect => (atEnd ? mirrored([part], area)[0]! : part);
  if (host) {
    const own = turned(place.own);
    const { card, fan } = hostBeside(own);
    const x = card.x + (atEnd ? fanAtEndBy(fan, host.attachments.length) : 0);
    drawAttachedFan(ctx, fan, host, { over: own, from: x, atEnd });
    drawLoneCard(ctx, minionItem(ctx, host, { bare: true }), { ...card, x });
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
      area: turned(place.rest),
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
      atEnd,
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

/** One of the villain's labels. */
interface VillainLabel {
  readonly words: string;
  readonly fill: number;
  /** His health bar says it wherever it stands on his card. */
  readonly onHealth?: true;
}

/** A label with its place off his card, null while it stands on it. */
interface PlacedLabel extends VillainLabel {
  readonly spot: Rect | null;
}

const seatOf = (model: BoardModel, { instanceId }: CharacterPanel): VillainPanel | undefined =>
  model.villains.length > 1 ? model.villains.find((one) => one.panel.instanceId === instanceId) : undefined;

/**
 * What a bare card does not say: that nothing can hurt him, which of several villains he is (active, turn order, area),
 * facedown boost cards, any lasting effect and a switched-off keyword.
 */
function labelsOf(panel: CharacterPanel, seat: VillainPanel | undefined): readonly VillainLabel[] {
  const labels: VillainLabel[] = [];
  const plain = (words: string | null): void => {
    if (words) labels.push({ words, fill: surface.ink.hex });
  };
  if (panel.unhurtable)
    labels.push({
      words: t("board.tag.unhurtable"),
      fill: accent.heroRed.hex,
      ...(panel.hp ? { onHealth: true as const } : {}),
    });
  if (seat?.active) labels.push({ words: t("board.chip.active"), fill: signal.heal.hex });
  if (seat && seat.activationOrder !== null) plain(t("board.chip.order", { order: seat.activationOrder }));
  plain(seat?.areaLabel?.toUpperCase() ?? null);
  if (panel.boostCount > 0) plain(t("board.note.boostHidden", { count: panel.boostCount }));
  panel.effects.forEach(plain);
  plain(inactiveKeywordNote(panel.inactiveKeywords));
  return labels;
}

/** His labels and his card in `room`, where the Villain's labels setting has them. */
export function placeLabels(
  ctx: BoardDrawContext,
  room: Rect,
  active: CharacterPanel,
  model: BoardModel,
  how: Parameters<typeof labelledCard>[3],
): { readonly card: Rect; readonly labels: readonly PlacedLabel[] } {
  const labels = labelsOf(active, seatOf(model, active));
  if (ctx.villainLabels === "health") return { card: room, labels: labels.map((label) => ({ ...label, spot: null })) };
  const { card, spots } = labelledCard(
    room,
    ctx.villainLabels,
    labels.map(({ words }) => words),
    how,
  );
  return { card, labels: labels.map((label, index) => ({ ...label, spot: spots[index]! })) };
}

/** The labels that stand off his card. */
function drawPlacedLabels(ctx: BoardDrawContext, labels: readonly PlacedLabel[]): void {
  for (const { spot, words, fill } of labels)
    if (spot) drawTileChip(ctx.scene, spot, words, spot.width, fill, surface.paper.hex, 1);
}

/** The active villain as a tile of his picture, which says itself whatever does not stand off it. */
export function drawActiveVillainTile(
  ctx: BoardDrawContext,
  room: Rect,
  active: CharacterPanel,
  model: BoardModel,
): void {
  const seat = seatOf(model, active);
  const { card, labels } = placeLabels(ctx, room, active, model, { shape: "tile" });
  const off = new Set(labels.flatMap(({ spot, words }) => (spot ? [words] : [])));
  const lead = seat ? villainLead(seat).filter(({ words }) => !off.has(words)) : [];
  drawPictureTile(
    ctx,
    card,
    {
      ...active,
      unhurtable: active.unhurtable === true && !off.has(t("board.tag.unhurtable")),
      boostCount: off.has(t("board.note.boostHidden", { count: active.boostCount })) ? 0 : active.boostCount,
      effects: active.effects.filter((words) => !off.has(words)),
    },
    lead.length > 0 ? { lead } : {},
  );
  const from = ctx.scene.children?.list.length ?? 0;
  drawPlacedLabels(ctx, labels);
  shakeLabels(ctx, active.instanceId, from);
  // They go with him when he attacks, as the plates on his tile do.
  ownArt(ctx.frame, ctx.scene, active.instanceId, from);
}

/** What was drawn on or by his card since `from` shakes as the card, drawn before it, does when he is struck. */
function shakeLabels(ctx: BoardDrawContext, id: InstanceId, from: number): void {
  if (!shakeStruck(ctx, id, from)) nudge(ctx.scene, from, ctx.motion.nudgeMs(id));
}

/**
 * The active villain: a bare card at the right of its spot, and his `labels` (`placeLabels`). Returns the places of
 * those that lie on his card.
 */
export function drawActiveVillain(
  ctx: BoardDrawContext,
  card: Rect,
  active: CharacterPanel,
  model: BoardModel,
  labels: readonly PlacedLabel[],
  /** What is drawn on his card after this, which no label may lie under. */
  covered: readonly Rect[] = [],
): readonly Rect[] {
  const dropped: string[] = [];
  let badges: readonly Rect[] = [];
  let foot = card.y + card.height * 0.86;
  const saidOff = labels.some(({ onHealth, spot }) => onHealth && spot);
  drawCharacter(ctx, card, saidOff ? { ...active, unhurtable: false } : active, {
    shape: "card",
    // What is attached to him is drawn by `drawGroupedVillain`, never as chips on the card.
    attachmentsElsewhere: true,
    onTagDropped: (tag) => dropped.push(tag),
    onStatBlock: (top, covered) => {
      badges = covered;
      foot = Math.min(foot, top ?? foot);
    },
  });
  const from = ctx.scene.children?.list.length ?? 0;
  drawPlacedLabels(ctx, labels);
  const onCard = labels.filter(({ onHealth, spot }) => !onHealth && !spot);
  const places = drawVillainTags(
    ctx,
    card,
    active,
    [...onCard, ...dropped.map((words) => ({ words, fill: surface.ink.hex }))],
    {
      badges: [...badges, ...covered],
      foot,
    },
  );
  shakeLabels(ctx, active.instanceId, from);
  return places;
}

/** Another villain: a tile of his picture, with each card attached to him to press; a defeated one is a line of words. */
function drawOtherVillain(ctx: BoardDrawContext, slot: Rect, other: VillainPanel): void {
  if (other.defeated) drawDefeatedVillain(ctx, slot, other.panel);
  else drawPictureTile(ctx, slot, other.panel, { lead: villainLead(other) });
}

/**
 * `tags`: the labels on his card, and a granted keyword its strips had no room for, on small plates clear of the rest.
 * Returns their places.
 */
function drawVillainTags(
  ctx: BoardDrawContext,
  card: Rect,
  panel: CharacterPanel,
  tags: readonly VillainLabel[],
  /** `badges`: what his numbers, bonuses and "+N" cover. `foot`: where his health, or the plates over it, start. */
  { badges, foot }: { readonly badges: readonly Rect[]; readonly foot: number },
): readonly Rect[] {
  const taken: Rect[] = [
    ...badges,
    ...panel.attachments.flatMap((attachment) => ctx.frame.hitRects.get(attachment.instanceId) ?? []),
    ...[...ctx.frame.statRects].flatMap(([key, rect]) => (key.startsWith(`${panel.instanceId}:`) ? [rect] : [])),
  ];
  // From his health up, over his text and off his picture: the right of each row, then its left, never as high as the
  // printed name and the status marks.
  const top = card.y + Math.max(34, card.height * 0.16);
  const rows = Math.max(1, Math.floor((foot - top) / 17));
  // A small card gives them more of itself, or "BOOST ?? ×1" would be cut off.
  const share = card.width < SMALL_CARD ? 0.65 : 0.55;
  const spots: Rect[] = Array.from({ length: rows }, (_unused, at) => foot - (at + 1) * 17).flatMap((y) =>
    [card.x + card.width * (0.97 - share), card.x + 4].map((x) => ({ x, y, width: card.width * share, height: 14 })),
  );
  return tags.map((tag) => {
    const spot = spots.find((candidate) => !taken.some((other) => overlaps(candidate, other))) ?? spots[0]!;
    drawTileChip(ctx.scene, spot, tag.words, spot.width, tag.fill, surface.paper.hex, 1);
    taken.push(spot);
    return spot;
  });
}
