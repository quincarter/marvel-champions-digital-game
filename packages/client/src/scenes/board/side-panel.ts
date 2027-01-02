/**
 * A character drawn as a whole side of the table (`BoardLayout.sides`): its picture in the slanted shape, and over the
 * foot its name, health, stats, statuses and everything else the wide panel says (`character-panel.ts`). What goes
 * where, and what folds away, is `view/side-panel-layout.ts`.
 */

import type Phaser from "phaser";
import { countedOf } from "./loose/counted.js";
import { urgentMarks } from "./loose/marks.js";
import { identityFace, type GameState, type InstanceId, type PlayerId } from "@mc/engine";
import { ensurePictureLoaded, type Picture } from "../../art/pictures.js";
import { HERO_ART, heroArtForIdentity } from "../../art/hero-art.js";
import { packPictureFor } from "../../art/pack-art.js";
import { CARDS_BY_ID, POOL_CARDS } from "../../content/pool.js";
import { t } from "../../i18n/translate.js";
import { appSession } from "../../session.js";
import {
  accent,
  ink,
  looseStatHue,
  signal,
  status as statusHue,
  statHue,
  statusInk,
  surface,
  typeRole,
} from "../../tokens.js";
import { countTween } from "../../ui/bound-tween.js";
import { villainPicture } from "../../ui/campaign-chrome.js";
import { badgeOverhang } from "../../ui/stat-badge-geometry.js";
import { cssOf, skin } from "../../ui/theme.js";
import { statusTrimOf } from "../../ui/status-paint.js";
import { McStatBadge, fitText, fitWrapped, hatchRect, label } from "../../ui/widgets.js";
import { CHIP_THUMB_HEIGHTS, turnedRect } from "../../view/attachment-thumbs.js";
import {
  attachmentChipDamageTag,
  counterNote,
  changedHandSizeText,
  threatNote,
  tuckedLine,
  type BoardModel,
  type CharacterPanel,
  type PipStatus,
} from "../../view/board-model.js";
import type { VillainSides } from "../../view/shared-side.js";
import { retaliateBadge } from "../../view/combat-badges.js";
import { sideHeadroom } from "../../view/story-bubble-model.js";
import { FOOT_STRIP_HEIGHT } from "../../view/foot-strip-layout.js";
import { shieldWordsScale } from "../../view/comic-bar.js";
import { hpFromValue } from "../../view/hp-motion.js";
import { hpNumber, hpRatio } from "../../view/hp-format.js";
import { activeKeywordTag, inactiveKeywordNote, tagCapacity } from "../../view/keyword-tags.js";
import { CARD_ASPECT, type Rect, type TableSide } from "../../view/layout.js";
import {
  BURST_GAP,
  CHIP_ROW,
  PILL_HEIGHT,
  PILL_SIZE,
  SCAN_FACE,
  SCAN_PICTURE_WINDOW,
  SMALL_PILL,
  STACK_GAP,
  aimCrop,
  besidePile,
  chipRow,
  clearOfFoot,
  faceTargetY,
  flowPills,
  innerEdgeAt,
  isLowSide,
  lowCeiling,
  paintingShowsSide,
  pictureStrips,
  planSideStack,
  scanCrop,
  scanRegionHeight,
  sideBand,
  paintedSide,
  sidePolygon,
  sideRingShape,
  sideSizes,
  TAG_DROP,
  TAG_ROOM,
  NAME_TAG_GAP,
  heroTagPlace,
  lowRingRoom,
  morePress,
  nameInRow,
  sideTagOf,
  sideTagRoom,
  twoLineTag,
  visibleSideRect,
  type Crop,
  type Point,
  type SideBlock,
} from "../../view/side-panel-layout.js";
import { isPhoneBar } from "../../view/loose-online.js";
import { sidePileParts } from "../../view/dealt-pile.js";
import { chipWidth, schemeFirst, statMarks } from "../../view/stat-chip.js";
import { MIN_RING, panelRings, ringDiameterFor } from "../../view/team-up-layout.js";
import { TUCKED_HEADER_HEIGHT, tuckedRowLayout } from "../../view/tucked-row-layout.js";
import {
  BADGE_STAT,
  animateAlphaFrom,
  chipText,
  drawAttachmentThumb,
  drawDefeatFlash,
  drawFootStrip,
  drawMoreBox,
  drawStatusClearFlash,
  isOwed,
  isUsable,
  makeAttachedTap,
  measuredFootStripHeight,
  needsWords,
  nudge,
  openTucked,
  readyAbilityLine,
  stampFade,
  statusEntries,
  urgentFirst,
  watchedFirst,
  type LeadChip,
} from "./character-panel.js";
import { ownArt } from "./card-lift.js";
import { drawShield } from "./loose/comic-bar.js";
import { heroAsideOf } from "./loose/hero-aside.js";
import type { HeroSideCards } from "../../view/hero-side-cards.js";
import type { CountedCard } from "../../view/counted-cards.js";
import { flashStruck, shakeStruck } from "./loose/struck-card.js";
import { pileKey, type BoardDrawContext } from "./context.js";
import { characterCardSpot } from "../../view/character-card.js";
import { steadyLabelRoom, type VillainLabels } from "../../view/villain-labels.js";
import { drawCharacterCard } from "./character-card.js";
import { drawDealtParts } from "./dealt-pile.js";
import { boardTokenSize } from "./first-player-token.js";
import { statIconsHere } from "./printed-stats.js";
import { edgeState, focusKey } from "./selection.js";
import { addTapTarget } from "./tap-target.js";
import { AT_REST } from "../../view/side-picture.js";
import { poseSidePicture, type SidePicture } from "./side-picture.js";
import { drawTeamUpBlurb, drawTeamUpRing } from "./team-up-badge.js";
import { drawStatChip } from "./stat-chip.js";
import { drawTuckedRow, openTuckedCards } from "./tucked-row.js";
import { villainLeadChips } from "./zones.js";
import { SIDE_ART, SIDE_HEALTH, SIDE_STATS, slidesAs } from "./slide-tag.js";

/** A phone held sideways: a side lower than this has no height to spare. */
const SHORT_SIDE = 420;

export interface DrawSideOptions {
  readonly kind: "hero" | "villain";
  /** The seat this side is the identity of: its Team-Up rings and blurb. */
  readonly playerId?: PlayerId;
  /** The hero's stats (THW, ATK, REC and DEF) are drawn somewhere else: the side draws none. */
  readonly statsElsewhere?: boolean;
  /** The height of picture kept free under the corner tag, for what the board lays there. */
  readonly keepPicture?: number;
  /** Word chips among several villains ("ACTIVE", "ORDER 2"), shown with the status pills. */
  readonly leadChips?: readonly LeadChip[];
  /** The facedown encounter cards dealt to this seat, piled in the side's top inner corner. */
  readonly dealt?: readonly InstanceId[];
  /** The cards that lie in the play area beside this side, each with its own place and press there. */
  readonly inPlay?: ReadonlySet<InstanceId>;
  /** The small cards that lie over the name where there is room. */
  readonly aside?: HeroSideCards;
  /** What is attached to a villain is told on his side: he has no row of his own for it (`view/shared-side.ts`). */
  readonly holdsAttached?: boolean;
  /** What the layout paints over the sides' feet (its bars): the side takes no press or ring there. */
  readonly covers?: readonly Rect[];
}

type Attachment = CharacterPanel["attachments"][number];
type Tap = () => void;

/** One thing over the picture, placed by the plan and then drawn. */
interface Block extends SideBlock {
  readonly draw: (rect: Rect) => void;
  /** The attachments it stands for, so a fold can still open them. */
  readonly attachments?: readonly InstanceId[];
  /** It says something can be used now, so the "+N" it folds into says so too. */
  readonly ready?: boolean;
  /** One of the villain's labels, which the player may have over his card (`Settings.villainLabels`). */
  readonly label?: true;
}

interface Pill {
  readonly words: string;
  readonly fill: number;
  readonly color: number;
  /** The status the pill is, for a two-color card's own line (`statusTrimOf`). */
  readonly status?: PipStatus;
  /** Drawn at full strength on a side that is otherwise dimmed. */
  readonly full?: boolean;
  /** Runs once the pill is drawn, with the index of its first object. */
  readonly settle?: (firstDrawn: number, at: Rect) => void;
}

/** A tucked row's height at most, and under an attachment's strip. */
const TUCKED_ROOM = 70;
const ATTACHED_TUCKED_ROOM = TUCKED_HEADER_HEIGHT + 3 + 36;
/** The pill's slant. */
const SKEW = 5;

/** Phaser types a path as `Vector2[]` and reads only `x` and `y`. */
const vectors = (points: readonly Point[]): Phaser.Math.Vector2[] => points as unknown as Phaser.Math.Vector2[];

export function drawSide(
  ctx: BoardDrawContext,
  side: TableSide,
  panel: CharacterPanel,
  options: DrawSideOptions,
): void {
  const { scene, controller } = ctx;
  const { kind } = options;
  const { rect } = side;
  const info = side.lifted ?? side.info;
  const id = panel.instanceId;
  const hit = clearOfFoot(visibleSideRect(side), options.covers ?? []);
  ctx.frame.hitRects.set(id, hit);
  // The hover popover grows from a card of the side's own middle, never from the whole tall side.
  const cardHeight = Math.min(240, rect.height - 8);
  ctx.frame.hoverSizeRects.set(id, {
    x: hit.x + (hit.width - cardHeight * CARD_ASPECT) / 2,
    y: rect.y + (rect.height - cardHeight) / 2,
    width: cardHeight * CARD_ASPECT,
    height: cardHeight,
  });
  const dim = panel.defeat ? 0.5 : 1;
  const align = side.lean.edge === "right" ? "left" : "right";
  const outline = sidePolygon(side);
  ctx.frame.sideShapes.set(id, sideRingShape(side));

  // One opaque color, which a picture that ends early fades into with no edge.
  const groundColor = blend(surface.void.hex, kind === "hero" ? signal.cost.hex : accent.redDeep.hex, 0.45 * dim);
  const painted = sidePolygon(paintedSide(side));
  const artFrom = scene.children?.list.length ?? 0;
  const ground = scene.add.graphics().fillStyle(groundColor, 1).fillPoints(vectors(painted), true);
  const pictureFoot = drawPicture(ctx, side, panel, kind, dim);
  // Painted once the stack is planned, and under it in draw order.
  const shade = scene.add.graphics();
  const edges = scene.add.graphics();
  const [topLeft, topRight, footRight, footLeft] = painted;
  const [from, to] = side.lean.edge === "right" ? [topRight!, footRight!] : [topLeft!, footLeft!];
  edges.lineStyle(3, surface.ink.hex, 1).lineBetween(from.x, from.y, to.x, to.y);
  slidesAs(scene, artFrom, SIDE_ART);

  // The hero's corner is where the first player token is set down (`first-player-token.ts`).
  const tokenRoom = kind === "hero" ? Math.round(boardTokenSize(hit) * 0.92) : 0;
  const low = isLowSide(side);
  const pills = pillsOf(ctx, panel, options.leadChips ?? []);
  // The statuses of a low side reach up level with the pile in its inner corner.
  const pillRoom =
    low && options.dealt?.length ? Math.min(info.width, sidePileParts(side).rect.x - 6 - info.x) : info.width;
  // Two rows of statuses on a low side need the tag's place, and matter more.
  // On the hero's they stand clear of the first player token, which reaches down beside them.
  const besideToken = pillRoom - (low ? Math.max(0, tokenRoom - (info.x - rect.x)) : 0);
  const crowded = low && pills.reduce((sum, pill) => sum + pill.words.length * 8 + 23, 0) > besideToken;
  const listed = options.statsElsewhere ? [] : panel.stats.filter((tile) => tile.label !== "HP");
  // The panels every table shares keep their own order.
  const tiles = ctx.looseCards ? schemeFirst(listed) : listed;
  const chipStats = low ? tiles.map(chipStat) : [];
  const chips = low
    ? chipRow(
        { ...info, height: CHIP_ROW.height },
        chipStats.map((stat) => chipWidth(stat, true)),
        align,
      )
    : null;

  // A low villain's only card, or the one to use now, is named in what his chips leave of their row, or else over it.
  const chipsRow: Rect = { ...info, height: CHIP_ROW.height };
  const named = options.holdsAttached && chips ? toName(ctx, panel) : null;
  const namedInRow = named !== null && chips !== null && nameInRow(chipsRow, chips, true) !== null;

  const tagWords = kind === "hero" && !ctx.cardLabels ? "" : sideTagOf(panel.subtitle, kind);
  // The top of a low side is its hero's face: the tag goes beside the name, or beside a
  // short row of stats, where there is room for it.
  const nameTag = low && kind === "hero" ? nameTagOf(scene, tagWords, dim) : null;
  const nameRoom = nameTag ? info.width - nameTag.width - NAME_TAG_GAP : 0;
  const tagPlace =
    nameTag && chips
      ? heroTagPlace(info, nameTag.width, leastNameWidth(scene, sideName(ctx.game, panel, kind)), chips)
      : null;
  const besideNameFits = tagPlace?.at === "name";
  const besideChips = tagPlace?.at === "chips";
  if (!besideNameFits && !besideChips) nameTag?.destroy();
  // A side with little height has its hero's face up in that corner: the words go with the notes over the name.
  const formInStack = !low && kind === "hero" && rect.height < SHORT_SIDE && tagWords !== "";
  const tag =
    crowded || besideNameFits || besideChips || formInStack
      ? null
      : drawCornerTag(ctx, side, tagWords, dim, tokenRoom, low);
  const pile = sidePileParts(side, tag);
  // Nothing is written beside the pile: it would run under it, and lose its presses to it.
  const pileFoot = options.dealt?.length ? pile.rect.y + pile.rect.height : 0;
  // Over a low side the notes reach the corner where the first player token lies; its few statuses stand beside it.
  const tokenFoot = low && !crowded ? rect.y + tokenRoom : 0;
  // With no tag in the corner the notes may rise to it, but not under the token.
  const tagFoot = tag ? tag.y + tag.height : rect.y + (formInStack || (!low && tagWords === "") ? tokenRoom : 0);
  ctx.frame.sideTagFeet.set(id, tagFoot);
  const ceiling = Math.max(tagFoot + (options.keepPicture ?? 0), pileFoot, tokenFoot) + TAG_ROOM;

  const usual = sideSizes(
    info,
    low ? ceiling + CHIP_ROW.height + STACK_GAP : ceiling,
    low ? 0 : tiles.length,
    align === "right" ? (burst) => lastHangs(tiles, burst) : undefined,
  );
  const sizes = low ? { ...usual, statHeight: CHIP_ROW.height } : usual;

  // A hero's tag was drawn already and moves up over his name later, which shifts everything after it down by one.
  const firstInfo = scene.children.list.length - (besideNameFits || besideChips ? 1 : 0);
  const name = label(
    scene,
    0,
    0,
    sideName(ctx.game, panel, kind),
    { ...typeRole.villainTitle, size: sizes.nameSize },
    surface.paper.hex,
    dim,
  );
  name.setStroke(cssOf(surface.ink.hex), 4);
  // Shrunk to the width, then wrapped: a name is never cut.
  let nameSize = sizes.nameSize;
  if (besideNameFits) while (name.width > nameRoom && nameSize > NAME_TAG_LEAST) name.setFontSize((nameSize -= 1));
  while (name.width > info.width && nameSize > 18) name.setFontSize((nameSize -= 2));
  if (name.width > info.width) name.setWordWrapWidth(info.width).setAlign(align);

  const rings = ctx.teamUpRings;
  const seatBadges = (options.playerId && rings?.byPlayer.get(options.playerId)) || [];

  // Three statuses at full size would take the picture that is kept free.
  const size =
    crowded || (options.keepPicture && pills.length > 2 && rect.height < SHORT_SIDE) ? SMALL_PILL : PILL_SIZE;
  // Beside a pile more than two would each take a row, and there is no height for three.
  const pillWidth = pillRoom < info.width && pills.length > 2 ? Math.floor((besideToken - size.gap) / 2) : besideToken;
  const captions = pills.map((pill) => {
    const role = { ...typeRole.rowTitle, size: size.font ?? typeRole.rowTitle.size };
    const caption = label(scene, 0, 0, pill.words, role, pill.color, pill.full ? 1 : dim);
    fitText(caption, pillWidth - size.pad, role.size);
    return caption;
  });
  const flow = flowPills(
    captions.map((caption) => Math.ceil(caption.width) + size.pad),
    besideToken,
    // On a low side they reach up beside the first player token in the hero's outer corner.
    low ? "right" : align,
    size,
  );

  const taps: Tap[] = [];
  const notesCeiling = seatBadges.length > 0 ? ceiling + MIN_RING + 4 : ceiling;
  /** The words over the name, and the small cards over them; `counted` lie there as cards and are not said in words. */
  const stackWith = (counted: readonly CountedCard[], labelsAt: VillainLabels = "health") => {
    const asCards = new Set(counted.map(({ chip }) => chip.instanceId));
    const said = blocksOf(
      ctx,
      panel,
      {
        ...options,
        asCards,
        named,
        namedInRow,
        labelsOff: labelsAt !== "health",
        ...(formInStack ? { form: tagWords } : {}),
      },
      info.width,
      dim,
      taps,
    );
    const over = labelsAt === "above" ? said.filter((block) => block.label) : [];
    const blocks = labelsAt === "above" ? said.filter((block) => !block.label) : said;
    const plan = planSideStack({
      info,
      // The notes fold sooner where Team-Up rings need the room over them.
      ceiling: low ? lowCeiling(rect, notesCeiling) : notesCeiling,
      statHeight: sizes.statHeight,
      hpHeight: panel.hp ? sizes.hpHeight : 0,
      nameHeight: Math.ceil(name.height),
      pillsHeight: flow.height,
      blocks,
      statsOverName: low,
      moreAt: chips?.more ?? null,
    });
    const room = { stackTop: plan.top, tagFoot };
    const aside =
      low || !options.aside ? null : heroAsideOf(ctx, side, options.aside, room, { host: id, cards: counted });
    const overHeight = over.reduce((sum, { height }) => sum + height + STACK_GAP, 0);
    const spare = steadyLabelRoom(
      said.flatMap(({ label, height }) => (label ? [height + STACK_GAP] : [])),
      FOOT_STRIP_HEIGHT + STACK_GAP,
    );
    return { labelsAt, blocks, plan, aside, over, overHeight, spare };
  };
  const counted = low || kind !== "hero" ? [] : countedOf(ctx, panel.attachments);
  const cardsToo = counted.length > 0 ? stackWith(counted) : null;
  // A villain's labels stand off his card only while it is drawn large enough to be read beside them.
  const labelled =
    kind === "villain" && !low && ctx.villainLabels !== "health" && side.card && side.card.under !== "foot"
      ? stackWith([], ctx.villainLabels)
      : null;
  const labelsFit =
    labelled !== null &&
    characterCardSpot(side, side.card!, {
      stackTop: labelled.plan.top,
      tagFoot: tagFoot + labelled.overHeight + labelled.spare,
    }).mode === "shown";
  const { labelsAt, blocks, plan, aside, over, overHeight } = labelsFit
    ? labelled
    : cardsToo?.aside
      ? cardsToo
      : stackWith([]);

  // What the name's line holds: the name, and the tag at its end.
  const nameReach = besideNameFits && nameTag ? name.width + NAME_TAG_GAP + nameTag.width : name.width;
  // What stands in the corners over a low side's picture: a word about him goes between them.
  const corners = [
    ...(tokenRoom > 0 ? [{ x: rect.x, y: rect.y, width: tokenRoom, height: tokenRoom }] : []),
    ...(tag ? [tag] : []),
    ...(options.dealt?.length ? [pile.rect] : []),
  ];
  const stackTop = aside?.top ?? plan.top;
  ctx.frame.sideStackTops.set(id, stackTop);
  ctx.frame.sideWords.push({ x: info.x, y: stackTop, width: info.width, height: info.y + info.height - stackTop });
  ctx.frame.tagRooms.set(
    id,
    sideTagRoom(hit, info, low ? rect.y : tagFoot, { ...plan, top: stackTop }, nameReach, align, low, corners),
  );
  paintShade(shade, side, stackTop, pictureFoot, groundColor);

  name.setPosition(align === "left" ? info.x : info.x + info.width - name.width, plan.name.y);
  scene.children.bringToTop(name);
  if (besideNameFits && nameTag) {
    nameTag.setPosition(info.x + name.width + NAME_TAG_GAP, plan.name.y + (plan.name.height - nameTag.height) / 2);
    scene.children.bringToTop(nameTag);
  } else if (tagPlace?.at === "chips" && nameTag && plan.stat) {
    nameTag.setPosition(tagPlace.x, plan.stat.y + (plan.stat.height - nameTag.height) / 2);
    scene.children.bringToTop(nameTag);
  }

  pills.forEach((pill, index) => {
    const place = flow.places[index]!;
    const at: Rect = {
      // The width given up to the token is at the outer edge, where it lies.
      x: plan.pills!.x + (pillRoom - besideToken) + place.x,
      y: plan.pills!.y + place.row * (size.height + size.gap),
      width: place.width,
      height: size.height,
    };
    const plate = slanted(scene, at, pill.fill, pill.full ? 1 : dim);
    if (pill.status) trimSlanted(plate, at, pill.status, pill.full ? 1 : dim);
    const caption = captions[index]!;
    scene.children.bringToTop(caption);
    caption.setPosition(at.x + (at.width - caption.width) / 2, at.y + (at.height - caption.height) / 2);
    // Read now: raising the words from under the plate moved it down by one.
    pill.settle?.(scene.children.list.indexOf(plate), at);
  });

  for (const block of blocks) {
    const at = plan.blocks.get(block.key);
    if (at) block.draw(at);
  }

  let moreTap: Tap | null = null;
  if (plan.more) {
    const inRow = chips?.more != null;
    const chip: Rect = inRow
      ? plan.more.rect
      : { ...plan.more.rect, x: align === "left" ? info.x : info.x + info.width - 48, width: 48 };
    // What is ready to use is never only a number among the notes.
    const ready = blocks.some((block) => block.ready && plan.folded.includes(block.key));
    drawMoreBox(scene, chip, plan.more.count, dim, ready);
    // Taller to a finger than it is drawn: a low side's row of chips is no height for a press.
    const press = inRow ? morePress(chip) : chip;
    moreTap = moreTarget(ctx, press, id, plan.folded, blocks, options.inPlay);
  }

  if (plan.hp) ctx.frame.sideHealth.set(id, plan.hp);
  const healthFrom = scene.children?.list.length ?? 0;
  const healthOf = labelsAt === "health" ? panel : { ...panel, unhurtable: false };
  if (plan.hp && panel.hp) drawHealth(ctx, plan.hp, healthOf, kind, dim, low && isPhoneBar(ctx.formFactor));
  slidesAs(scene, healthFrom, SIDE_HEALTH);
  const statsFrom = scene.children?.list.length ?? 0;
  // After the bar: a bonus chip on a large burst reaches up to its foot.
  if (chips && plan.stat) {
    const { y } = plan.stat;
    const slots = chips.chips.map((chip) => ({ ...chip, y }));
    drawChips(ctx, panel, chipStats, slots, dim);
  } else if (!chips && plan.stat) drawBursts(ctx, plan.stat, panel, tiles, sizes.burst, align, dim);
  slidesAs(scene, statsFrom, SIDE_STATS);
  if (named && namedInRow && chips && plan.stat) {
    const at = nameInRow({ ...chipsRow, y: plan.stat.y }, chips, plan.more !== null)!;
    drawAttachmentStrip(ctx, at, named, dim);
    taps.push(attachedTarget(ctx, at, named.instanceId, id));
  }

  const edge = edgeState(controller.selection, id);
  if (edge === "selected" || edge === "aimed") {
    const ring = skin("card", edge);
    const g = scene.add.graphics();
    const shown = sideBand(side, rect.y, hit.y + hit.height);
    g.lineStyle(ring.strokeWidth + 1, ring.stroke, 1).strokePoints(vectors(shown), true, true);
    if (plan.hp) g.strokeRect(plan.hp.x - 3, plan.hp.y - 3, plan.hp.width + 6, plan.hp.height + 6);
  }

  if (!shakeStruck(ctx, id, firstInfo)) nudge(scene, firstInfo, ctx.motion.nudgeMs(id));
  const firstCard = scene.children?.list.length ?? 0;
  drawCharacterCard(ctx, side, panel, {
    stackTop,
    tagFoot: tagFoot + overHeight,
    ...(aside ? { keeps: aside.keeps } : {}),
    dim,
    under: ground,
    covered: options.covers ?? [],
  });
  // His labels, stacked on the top edge of his card.
  const firstLabel = scene.children?.list.length ?? 0;
  let overY = (ctx.frame.characterCards.get(id)?.rest.y ?? stackTop) - overHeight;
  for (const block of over) {
    block.draw({ x: info.x, y: overY, width: info.width, height: block.height });
    overY += block.height + STACK_GAP;
  }
  // They leave with the card when he attacks.
  if (over.length > 0) ownArt(ctx.frame, scene, id, firstLabel);
  // The card travels with its side.
  slidesAs(scene, firstCard, SIDE_ART);
  shakeStruck(ctx, id, firstCard);
  // Where a story line may stand over this side; a card tucked under its foot is behind the picture. The villain who
  // speaks from a side is the active one (`talkSideOf`), never the one who has the top of it.
  const onPicture = side.card && side.card.under !== "foot" ? ctx.frame.characterCards.get(id) : undefined;
  if (!options.holdsAttached)
    ctx.frame.sideHeads.set(
      kind,
      sideHeadroom(rect, { tagFoot, cardTop: onPicture ? onPicture.rest.y - overHeight : null, stackTop }),
    );
  // The flash is a card: the one shown on the side, else a card's shape in its middle.
  const held = ctx.frame.characterCards.get(id);
  flashStruck(ctx, id, (held?.mode === "unseen" ? undefined : held?.rest) ?? ctx.frame.hoverSizeRects.get(id) ?? hit);
  drawStatusClearFlash(scene, hit, ctx.motion.statusClearFlash(id));
  drawDefeatFlash(scene, hit, ctx.motion.defeatFlash(id));

  // A press counts on the slanted shape itself, so along the edge each side answers for its own picture.
  const bounds = clearOfFoot(rect, options.covers ?? []);
  ctx.makeTapTarget(bounds, id, () => controller.onCharacterTap(id), undefined, undefined, outline);
  ctx.frame.focusRects.set(focusKey({ kind: "card", instanceId: id }), hit);
  // Everything with a press of its own comes after the side's, so it wins the pointer over it.
  if (rings && seatBadges.length > 0) {
    const gap = Math.max(0, stackTop - 4 - ceiling);
    // A low side with no gap between the corner and the words has them beside its name or the pile dealt there, or not
    // at all: everything else on it is something to read.
    const lowRoom = (): Rect | null => {
      const inner = rect.x + tokenRoom;
      if (crowded) return null;
      if (pileFoot > 0) return besidePile(info, pile.rect, tag, inner, MIN_RING);
      const reach = besideChips
        ? info.width
        : Math.max(nameReach, ...chips!.chips.map((at) => at.x + at.width - info.x));
      return lowRingRoom(info, plan, reach, tagFoot, inner, MIN_RING);
    };
    const over: Rect = { x: info.x, y: ceiling, width: info.width, height: gap };
    const free = low && gap < MIN_RING ? lowRoom() : over;
    const keys = seatBadges.map((badge) => `${badge.key}@${id}`);
    const slots = free ? panelRings(free, hit, keys, Math.min(ringDiameterFor(rings.smallScreen), free.width)) : [];
    for (const slot of slots) {
      const badge = seatBadges.find((candidate) => slot.key === `${candidate.key}@${id}`);
      if (badge) drawTeamUpRing(scene, slot, badge, rings);
    }
  }
  aside?.draw();
  for (const tap of taps) tap();
  moreTap?.();
  if (options.playerId) {
    // Where a dealt card's flight lands, pile drawn or not (`motion.ts#pileAnchor` reads this first).
    ctx.frame.pileRects.set(pileKey("dealt", options.playerId), pile.rect);
    drawDealtParts(ctx, pile, options.playerId, options.dealt ?? []);
  }
}

/** The active villain on his side, and the one who has the top of it (`view/shared-side.ts`). */
export function drawVillainSides(
  ctx: BoardDrawContext,
  { main, other }: Pick<VillainSides<BoardModel>, "main" | "other">,
  { villain, villains }: BoardModel,
  options: Pick<DrawSideOptions, "covers" | "keepPicture">,
): void {
  if (!villain) return;
  // One of several says which it is, as his panel does.
  const among = villains.length > 1 && villains.find((one) => one.panel.instanceId === villain.instanceId);
  drawSide(ctx, main, villain, {
    kind: "villain",
    ...options,
    ...(among ? { leadChips: villainLeadChips(among) } : {}),
  });
  if (!other) return;
  const from = ctx.scene.children?.list.length ?? 0;
  drawSide(ctx, other.side, other.villain.panel, {
    kind: "villain",
    holdsAttached: true,
    leadChips: villainLeadChips(other.villain),
  });
  // A slide brings him in whole.
  slidesAs(ctx.scene, from, SIDE_ART);
}

/** A side has room for one name: the hero's face alone, without the other face's in brackets. */
function sideName(game: GameState | null, panel: CharacterPanel, kind: "hero" | "villain"): string {
  if (kind !== "hero") return panel.name;
  const player = game?.players.find((seat) => seat.identity.instanceId === panel.instanceId);
  return game && player ? identityFace(game, player).face.faceName : panel.name;
}

/** `over` laid on `base` at `alpha`, as one color. */
function blend(base: number, over: number, alpha: number): number {
  const mix = (shift: number): number => {
    const from = (base >> shift) & 0xff;
    return Math.round(from + (((over >> shift) & 0xff) - from) * alpha) << shift;
  };
  return mix(16) | mix(8) | mix(0);
}

/** The full picture for the face in play, or null when the scan stands in for it. */
function fullPictureOf(game: GameState | null, panel: CharacterPanel, kind: "hero" | "villain"): Picture | null {
  const session = appSession();
  const cardId = game?.instances[panel.instanceId]?.cardId as string | undefined;
  if (!game || !cardId) return null;
  if (kind === "hero") {
    const player = game.players.find((seat) => seat.identity.instanceId === panel.instanceId);
    // The painting is of the printed hero face: an alter-ego, another hero form or another printing shows its own scan.
    if (!player || player.identity.form !== "hero" || (player.identity.heroFormIndex ?? 0) > 0) return null;
    if (player.identityPrinting || session.settings.heroArt !== "game") return null;
    return packPictureFor("hero", cardId) ?? heroArtForIdentity(HERO_ART, cardId, POOL_CARDS, () => 0);
  }
  // A painting is of one face: flipped to another (Green Goblin), the side shows that face's own scan.
  const card = CARDS_BY_ID.get(cardId);
  const villain = game.villains.find((candidate) => candidate.instanceId === panel.instanceId);
  if (card?.type === "villain" && villain && !paintingShowsSide(card.sides, card.startingSide, villain.side))
    return null;
  const own = packPictureFor("villain", cardId);
  if (own) return own;
  // A scenario's one painting is of one villain: with several, each shows its own card.
  const scenarioId = session.store.state.config?.scenarioId;
  return scenarioId && game.villains.length === 1 ? villainPicture(scenarioId) : null;
}

/**
 * The picture in the slanted shape: the full painting, else the scan's picture area, else nothing (the tinted ground).
 * Returns where it ends.
 */
function drawPicture(
  ctx: BoardDrawContext,
  tableSide: TableSide,
  panel: CharacterPanel,
  kind: "hero" | "villain",
  dim: number,
): number {
  const { scene } = ctx;
  const side = paintedSide(tableSide);
  const { rect } = side;
  // The face stays where the side itself has it: only what is over it goes behind the bar.
  const faceY = faceTargetY(tableSide) + tableSide.rect.y - rect.y;
  const keep = (key: string, region: Rect, strips: readonly Rect[], crop: Crop): void => {
    const away = side.lean.edge === "right" ? -1 : 1;
    const picture = drawStrips(scene, key, region, strips, crop, dim);
    // It stands over its name and stats, or a small one would stand behind them.
    ctx.frame.sidePictures.set(panel.instanceId, {
      ...picture,
      away,
      foot: Math.min(region.y + region.height, side.info.y),
    });
  };
  const full = fullPictureOf(ctx.game, panel, kind);
  const fullKey = full ? ensurePictureLoaded(scene, full, () => ctx.requestDraw()) : null;
  if (full && fullKey) {
    const source = scene.textures.get(fullKey).getSourceImage();
    // A villain's painting with no focus of its own has its head lower down than a hero's.
    const face = { x: full.focus?.x ?? 0.5, y: full.focus?.y ?? (kind === "hero" ? SCAN_FACE.y : 0.4) };
    keep(fullKey, rect, pictureStrips(side), aimCrop(source, rect, face, faceY));
    return rect.y + rect.height;
  }
  const region: Rect = { ...rect, height: scanRegionHeight(side) };
  const asked = ctx.art.request(scene, panel.art);
  if (!asked) return rect.y;
  const key = ctx.art.upgrade(scene, asked, region.height / SCAN_PICTURE_WINDOW.height);
  const crop = scanCrop(scene.textures.get(key).getSourceImage(), region, faceY);
  keep(key, region, pictureStrips(side, region.height), crop);
  return region.y + region.height;
}

function drawStrips(
  scene: Phaser.Scene,
  key: string,
  region: Rect,
  strips: readonly Rect[],
  { scale, cropX, cropY }: Crop,
  dim: number,
): Omit<SidePicture, "away" | "foot"> {
  const at = { x: region.x - cropX * scale, y: region.y - cropY * scale, scale };
  // Darkened rather than faded: the strips lie a hair over each other, and faded ones would show a line at each seam.
  // The Canvas renderer has no tint, so there they fade.
  const fades = !("gl" in scene.sys.renderer);
  const gray = Math.round(255 * dim);
  const tint = (gray << 16) | (gray << 8) | gray;
  const picture = {
    region,
    at,
    alpha: fades ? dim : 1,
    strips: strips.map((rect) => ({ image: scene.add.image(at.x, at.y, key).setOrigin(0, 0).setTint(tint), rect })),
  };
  poseSidePicture(picture, AT_REST);
  return picture;
}

/**
 * The fade of a picture that ends short of the foot into the side's ground, and the dark foot under the white words.
 * Two-pixel bands eased at both ends, so neither shows a step or an edge.
 */
function paintShade(
  g: Phaser.GameObjects.Graphics,
  side: TableSide,
  stackTop: number,
  pictureFoot: number,
  groundColor: number,
): void {
  const { rect } = side;
  const foot = rect.y + rect.height;
  const step = 2;
  const fade = (from: number, to: number, color: number, last: number): void => {
    for (let y = from; y < to; y += step) {
      const share = Math.min(1, (y - from + step) / (to - from));
      const eased = share * share * (3 - 2 * share);
      g.fillStyle(color, last * eased).fillPoints(vectors(sideBand(side, y, Math.min(to, y + step))), true);
    }
  };
  if (pictureFoot > rect.y && pictureFoot < foot) {
    const length = Math.min(170, (pictureFoot - rect.y) * 0.4);
    fade(pictureFoot - length, pictureFoot, groundColor, 1);
    // Over the strips' last hair past the picture's foot.
    g.fillStyle(groundColor, 1).fillPoints(vectors(sideBand(side, pictureFoot, pictureFoot + 2)), true);
  }
  const from = Math.max(rect.y, stackTop - 70);
  const solid = Math.min(foot, from + 120);
  fade(from, solid, surface.void.hex, 0.9);
  g.fillStyle(surface.void.hex, 0.9).fillPoints(vectors(sideBand(side, solid, foot)), true);
}

const slantedPoints = (at: Rect) => [
  { x: at.x + SKEW, y: at.y },
  { x: at.x + at.width, y: at.y },
  { x: at.x + at.width - SKEW, y: at.y + at.height },
  { x: at.x, y: at.y + at.height },
];

function trimSlanted(g: Phaser.GameObjects.Graphics, at: Rect, status: PipStatus, dim: number): void {
  const trim = statusTrimOf(status, at, 2);
  if (trim) g.lineStyle(1.5, trim.color, dim).strokePoints(vectors(slantedPoints(trim.rect)), true, true);
}

function slanted(scene: Phaser.Scene, at: Rect, fill: number, dim: number): Phaser.GameObjects.Graphics {
  const points = slantedPoints(at);
  const g = scene.add.graphics();
  g.fillStyle(fill, dim).fillPoints(vectors(points), true);
  g.lineStyle(2, surface.ink.hex, dim).strokePoints(vectors(points), true, true);
  return g;
}

/** The smallest the name is drawn to make room for it. */
const NAME_TAG_LEAST = 18;

function nameTagOf(scene: Phaser.Scene, words: string, dim: number): Phaser.GameObjects.Text | null {
  if (words === "") return null;
  const caption = label(scene, 0, 0, twoLineTag(words), { ...typeRole.rowTitle, size: 10 }, surface.paper.hex, dim);
  return caption.setLineSpacing(-1).setStroke(cssOf(surface.ink.hex), 3);
}

/** How wide a name is at `NAME_TAG_LEAST`. */
function leastNameWidth(scene: Phaser.Scene, name: string): number {
  const measure = label(scene, 0, 0, name, { ...typeRole.villainTitle, size: NAME_TAG_LEAST }, surface.paper.hex, 1);
  const { width } = measure.setStroke(cssOf(surface.ink.hex), 4);
  measure.destroy();
  return width;
}

/** "Stage II", or the hero's aspect, at the outer top corner, `inset` further in. Returns where, or null with no words. */
function drawCornerTag(
  ctx: BoardDrawContext,
  side: TableSide,
  words: string,
  dim: number,
  inset: number,
  /** One line, smaller if need be: a low side has no height for a second. */
  oneLine: boolean,
): Rect | null {
  const { scene } = ctx;
  const { rect } = side;
  if (words === "") return null;
  const caption = label(scene, 0, 0, words, typeRole.rowTitle, surface.paper.hex, dim);
  // The slant takes little of the hero's side this high up, and nearly all of its reach from the villain's.
  const slant = side.lean.edge === "right" ? rect.width - (innerEdgeAt(side, rect.y + 48) - rect.x) : side.lean.by;
  const room = rect.width - slant - 16 - inset;
  // Two lines before anything is cut: what the tag says is said nowhere else on the side.
  if (oneLine) fitText(caption, room - 18, typeRole.rowTitle.size);
  else if (caption.width > room - 18) {
    caption.setText(twoLineTag(caption.text)).setAlign(side.lean.edge === "right" ? "left" : "right");
    fitWrapped(caption, room - 18, 2, typeRole.rowTitle.size);
  }
  const width = Math.ceil(caption.width) + 18;
  const at: Rect = {
    x: side.lean.edge === "right" ? rect.x + 8 + inset : rect.x + rect.width - 8 - inset - width,
    y: rect.y + (oneLine ? 4 : TAG_DROP),
    width,
    height: Math.max(PILL_HEIGHT, Math.ceil(caption.height) + 4),
  };
  slanted(scene, at, surface.ink.hex, dim);
  scene.children.bringToTop(caption);
  caption.setPosition(at.x + 9, at.y + (at.height - caption.height) / 2);
  return at;
}

function pillsOf(ctx: BoardDrawContext, panel: CharacterPanel, leadChips: readonly LeadChip[]): readonly Pill[] {
  const { scene, motion } = ctx;
  const id = panel.instanceId;
  const pills: Pill[] = [];
  if (panel.defeat) {
    const words = t(panel.defeat === "sittingOut" ? "board.seat.sittingOutPanel" : "board.seat.defeatedPanel");
    pills.push({ words, fill: accent.heroRed.hex, color: surface.paper.hex, full: true });
  }
  pills.push(...leadChips);
  if (panel.exhausted) {
    pills.push({
      words: t("board.chip.exhausted"),
      fill: signal.spent.hex,
      color: surface.paper.hex,
      settle: (firstDrawn) => {
        const turn = motion.exhaustMotion(id);
        if (turn?.direction === "exhausting") animateAlphaFrom(scene, scene.children.list.slice(firstDrawn), turn);
      },
    });
  }
  for (const { status, count, ghost } of statusEntries(ctx, panel)) {
    const word = t(`choice.status.${status}`).toUpperCase();
    pills.push({
      words: count > 1 ? `${word} ×${count}` : word,
      fill: statusHue[status].hex,
      color: statusInk[status],
      status,
      settle: (firstDrawn, at) => {
        if (ghost) return stampFade(scene, firstDrawn, at, ghost, "out");
        const stamp = status === "exposed" ? null : motion.statusStamp(id, status);
        if (stamp) stampFade(scene, firstDrawn, at, stamp, "in");
      },
    });
  }
  const retaliate = retaliateBadge(panel, false);
  if (retaliate) pills.push({ words: retaliate.toUpperCase(), fill: accent.heroRed.hex, color: surface.paper.hex });
  return pills;
}

/** Everything over the name, in reading order. */
function blocksOf(
  ctx: BoardDrawContext,
  panel: CharacterPanel,
  /**
   * `form`: the hero's form and aspect, where no corner of the picture is free for them. `asCards`: the attached cards
   * that lie on the side as cards.
   */
  options: DrawSideOptions & {
    readonly form?: string;
    readonly asCards: ReadonlySet<InstanceId>;
    /** The attached card a low side gives by name, and whether the name stands in the row of chips. */
    readonly named: Attachment | null;
    readonly namedInRow: boolean;
    /** The villain's labels stand off his card, "Can't be hurt" among them (`Settings.villainLabels`). */
    readonly labelsOff?: boolean;
  },
  width: number,
  dim: number,
  taps: Tap[],
): readonly Block[] {
  const { scene, controller } = ctx;
  const id = panel.instanceId;
  const blocks: Block[] = [];
  const note = (
    key: string,
    priority: number,
    text: string,
    tone: "note" | "threat" | "damage" | "ability" = "note",
    alpha = 1,
    isLabel = false,
  ): void => {
    blocks.push({
      ...(isLabel ? { label: true as const } : {}),
      key,
      priority,
      count: 1,
      height: Math.max(FOOT_STRIP_HEIGHT, measuredFootStripHeight(scene, text, width)),
      ready: tone === "ability",
      draw: (at) => drawFootStrip(scene, at, text, tone, dim * alpha),
    });
  };

  // His health bar says it wherever he has one.
  if (panel.unhurtable && (!panel.hp || options.labelsOff))
    note("unhurtable", 1, t("board.tag.unhurtable"), "damage", 1, true);
  (panel.traitNotes ?? []).forEach((words, index) => note(`trait${index}`, 12, words));
  if (options.form) note("form", 2, options.form);
  const handSize = changedHandSizeText(panel.handSize);
  if (handSize) note("hand", 11, handSize);
  if (panel.countNote) note("count", 10, panel.countNote);
  panel.effects.forEach((words, index) => note(`effect${index}`, 7, words, "note", 1, true));
  controller.refusedAbilityLines(id).forEach((words, index) => note(`refused${index}`, 2, words));
  // What hangs on this character and is one step from going off, by name, where it has no strip or card here to say it.
  const attachedHere = options.kind === "hero" || options.holdsAttached === true;
  urgentMarks(ctx, [id])
    .filter((mark) => !mark.of || !attachedHere)
    .forEach((mark, index) => note(`mark${index}`, 1, mark.words, "damage"));
  const counters = counterNote(panel.counters);
  if (counters) note("counters", 5, counters);
  if (panel.boostCount > 0) note("boost", 5, t("board.side.boost", { count: panel.boostCount }), "note", 1, true);
  if (panel.damageNote) note("damage", 3, panel.damageNote, "damage");
  if (panel.threat > 0) note("threat", 3, threatNote(panel.threat)!, "threat");
  const keyword = activeKeywordTag(panel.grantedKeywords, panel.inactiveKeywords, tagCapacity(width));
  if (keyword) note("keyword", 4, keyword);
  const off = inactiveKeywordNote(panel.inactiveKeywords);
  if (off) note("keywordOff", 6, off, "note", ink.meta, true);
  const waiting = options.playerId ? ctx.teamUpRings?.waiting.get(options.playerId) : undefined;
  if (waiting) {
    blocks.push({
      key: "teamUp",
      priority: 4,
      count: 1,
      height: 34,
      draw: (at) => void drawTeamUpBlurb(scene, at.x, at.y, at.width, waiting.form, dim),
    });
  }

  if (panel.tuckedCount > 0) {
    const row = tuckedRowLayout({ x: 0, y: 0, width, height: TUCKED_ROOM }, panel.tuckedCount, CARD_ASPECT);
    blocks.push({
      key: "tucked",
      priority: 8,
      count: panel.tuckedCount,
      height: row?.height ?? FOOT_STRIP_HEIGHT,
      draw: (at) => {
        if (row) {
          const drawn = drawTuckedRow(ctx, { ...at, height: TUCKED_ROOM }, panel, dim);
          taps.push(drawn.addTapTargets);
          return;
        }
        drawFootStrip(scene, at, tuckedLine(panel, false), "note", dim);
        const ids = panel.tucked.map((card) => card.instanceId);
        taps.push(() => openTucked(ctx, at, ids, id));
      },
    });
  }

  // The active villain's attachments lie on the table as cards of their own (`drawEnemies` with `villainAside`).
  if (attachedHere) {
    const attachments = panel.attachments.filter(
      ({ instanceId }) => !options.asCards.has(instanceId) && instanceId !== options.named?.instanceId,
    );
    attachmentBlocks(ctx, { ...panel, attachments }, width, dim, taps, blocks);
    if (options.named && !options.namedInRow) blocks.push(namedBlock(ctx, options.named, id, dim, taps));
  }

  const line = readyAbilityLine(controller, id);
  if (line) note("ability", 0, line, "ability");
  return blocks;
}

/** A tap on an attachment's strip or picture, and its mouseover (the card hover rule). */
function attachedTarget(ctx: BoardDrawContext, at: Rect, attachment: InstanceId, host: InstanceId): Tap {
  return () => {
    if (!ctx.frame.hitRects.has(attachment)) ctx.frame.hitRects.set(attachment, at);
    makeAttachedTap(ctx, at, attachment, host, () => ctx.controller.onCharacterTap(attachment));
  };
}

/** The attachment a low side gives by name: its only one, or the one that can or must be used. */
function toName(ctx: BoardDrawContext, { attachments }: CharacterPanel): Attachment | null {
  const [first] = urgentFirst(ctx, attachments);
  // Cards tucked under one have a row of their own with it.
  if (!first || first.tuckedCount > 0) return null;
  return attachments.length === 1 || isUsable(ctx, first) || isOwed(ctx, first) ? first : null;
}

const stripWords = (ctx: BoardDrawContext, attachment: Attachment): string =>
  `${isUsable(ctx, attachment) ? "▶ " : ""}${chipText(ctx, attachment)}`;

/** One step from going off. */
const isClose = (ctx: BoardDrawContext, attachment: Attachment): boolean =>
  urgentMarks(ctx, [attachment.instanceId]).length > 0;

function drawAttachmentStrip(ctx: BoardDrawContext, at: Rect, attachment: Attachment, dim: number): void {
  drawFootStrip(
    ctx.scene,
    at,
    stripWords(ctx, attachment),
    isClose(ctx, attachment) ? "damage" : isUsable(ctx, attachment) || isOwed(ctx, attachment) ? "ability" : "note",
    dim * (attachment.dormant ? ink.secondary : 1),
    attachmentChipDamageTag(attachment),
  );
}

/** Its name on one line, where the strip in full would find no room and be counted. */
const namedBlock = (ctx: BoardDrawContext, attachment: Attachment, host: InstanceId, dim: number, taps: Tap[]) => ({
  key: `attached:${attachment.instanceId as string}`,
  priority: 1,
  count: 1,
  height: FOOT_STRIP_HEIGHT,
  attachments: [attachment.instanceId],
  ready: isUsable(ctx, attachment) || isOwed(ctx, attachment),
  draw: (at: Rect) => {
    drawAttachmentStrip(ctx, at, attachment, dim);
    taps.push(attachedTarget(ctx, at, attachment.instanceId, host));
  },
});

/** The attachments that have something to say as strips, the rest as one row of small cards. */
function attachmentBlocks(
  ctx: BoardDrawContext,
  panel: CharacterPanel,
  width: number,
  dim: number,
  taps: Tap[],
  blocks: Block[],
): void {
  const { scene } = ctx;
  const host = panel.instanceId;
  const pictured = watchedFirst(panel.attachments.filter((attachment) => !needsWords(ctx, attachment)));
  const worded = urgentFirst(
    ctx,
    panel.attachments.filter((attachment) => !pictured.includes(attachment)),
  );
  if (pictured.length > 0) {
    const height = CHIP_THUMB_HEIGHTS[0]!;
    const thumb = Math.round(height * CARD_ASPECT);
    const fit = Math.max(1, Math.floor((width + 4) / (thumb + 4)));
    const shown = pictured.length > fit ? fit - 1 : pictured.length;
    blocks.push({
      key: "attached",
      priority: 8,
      count: pictured.length,
      height,
      attachments: pictured.map((attachment) => attachment.instanceId),
      draw: (at) => {
        pictured.slice(0, shown).forEach((attachment, index) => {
          const slot: Rect = { x: at.x + index * (thumb + 4), y: at.y, width: thumb, height };
          drawAttachmentThumb(ctx, slot, attachment, dim, true);
          // An exhausted attachment is turned, as its card is on the table.
          const spot = attachment.exhausted ? turnedRect(slot, slot) : slot;
          taps.push(attachedTarget(ctx, spot, attachment.instanceId, host));
        });
        const hidden = pictured.slice(shown).map((attachment) => attachment.instanceId);
        if (hidden.length === 0) return;
        const box: Rect = { x: at.x + shown * (thumb + 4), y: at.y, width: thumb, height };
        drawMoreBox(scene, box, hidden.length, dim);
        taps.push(() => {
          if (!ctx.frame.hitRects.has(hidden[0]!)) ctx.frame.hitRects.set(hidden[0]!, box);
          openTucked(ctx, box, hidden, host, t("attached.pile"));
        });
      },
    });
  }
  for (const attachment of worded) blocks.push(wordedBlock(ctx, attachment, host, width, dim, taps));
}

function wordedBlock(
  ctx: BoardDrawContext,
  attachment: Attachment,
  host: InstanceId,
  width: number,
  dim: number,
  taps: Tap[],
): Block {
  const { scene } = ctx;
  const urgent = isUsable(ctx, attachment) || isOwed(ctx, attachment);
  const damage = attachmentChipDamageTag(attachment);
  const words = stripWords(ctx, attachment);
  const strip = Math.max(FOOT_STRIP_HEIGHT, measuredFootStripHeight(scene, words, width, damage ? 50 : 0));
  const tucked = attachment.tuckedCount > 0 ? ATTACHED_TUCKED_ROOM + 3 : 0;
  const watched = damage !== null || (attachment.removalCost ?? null) !== null;
  return {
    key: `attached:${attachment.instanceId as string}`,
    priority: urgent || isClose(ctx, attachment) ? 1 : watched ? 3 : 8,
    count: 1,
    height: strip + tucked,
    attachments: [attachment.instanceId],
    ready: urgent,
    draw: (at) => {
      const own: Rect = { ...at, height: strip };
      drawAttachmentStrip(ctx, own, attachment, dim);
      taps.push(attachedTarget(ctx, own, attachment.instanceId, host));
      if (tucked === 0) return;
      const room: Rect = { x: at.x, y: own.y + strip + 3, width: at.width, height: ATTACHED_TUCKED_ROOM };
      taps.push(drawTuckedRow(ctx, room, attachment, dim).addTapTargets);
    },
  };
}

/**
 * What a press on the "+N" chip opens: the attachments it stands for, or the character's Inspect when it folds notes
 * alone (the side's own press shows the notes too).
 */
function moreTarget(
  ctx: BoardDrawContext,
  at: Rect,
  host: InstanceId,
  folded: readonly string[],
  blocks: readonly Block[],
  inPlay: ReadonlySet<InstanceId> = new Set(),
): Tap {
  const attached = blocks.filter((block) => folded.includes(block.key)).flatMap((block) => block.attachments ?? []);
  return () => {
    if (attached.length === 0) {
      // The side's own stop already opens the character, and a stop keyed by it would take that place.
      const open = (): void => ctx.inspect(host);
      addTapTarget(ctx.scene, at, { onTap: open, onInspect: open, key: `side-more:${host as string}` });
      return;
    }
    // The chip is a stop under its first card. One that also lies in the play area has a place and a press of its own
    // there, which the chip must not take, so it only leads when they all do.
    const ids = [...attached].sort((a, b) => Number(inPlay.has(a)) - Number(inPlay.has(b)));
    const first = ids[0]!;
    if (!inPlay.has(first)) {
      if (!ctx.frame.hitRects.has(first)) ctx.frame.hitRects.set(first, at);
      if (ids.length > 1) ctx.frame.cardActivate.set(first, () => openTuckedCards(ctx, ids, t("attached.pile")));
    }
    openTucked(ctx, at, ids, host, t("attached.pile"));
  };
}

/** What reaches past the last burst of a row: its bonus chip, or its printed star. */
function lastHangs(tiles: CharacterPanel["stats"], size: number): number {
  const last = tiles[tiles.length - 1];
  return last ? Math.max(6, badgeOverhang(size, last.label, last.bonus, last.star ?? false)) : 0;
}

/** A stat in a tile's words: "ATK 2★▲". */
const chipStat = (tile: CharacterPanel["stats"][number]) => ({
  label: tile.label,
  value: tile.value,
  extra: statMarks(tile),
});

function drawChips(
  ctx: BoardDrawContext,
  panel: CharacterPanel,
  stats: readonly ReturnType<typeof chipStat>[],
  slots: readonly Rect[],
  dim: number,
): void {
  stats.forEach(({ label: name, value, extra }, index) => {
    if (name === "HP") return;
    const at = slots[index]!;
    ctx.frame.statRects.set(`${panel.instanceId}:${name}`, at);
    drawStatChip(
      ctx.scene,
      at,
      `${name} ${value}${extra}`,
      (ctx.looseCards ? looseStatHue : statHue)[BADGE_STAT[name]].hex,
      dim,
      {
        square: !ctx.looseCards,
      },
    );
    hatchCancelled(ctx, panel, name, at, dim);
  });
}

/** A status hatches the number it takes away (Components.dc.html section 05). */
function hatchCancelled(ctx: BoardDrawContext, panel: CharacterPanel, stat: string, at: Rect, dim: number): void {
  const cancelled = stat === "ATK" ? "attack" : stat === "THW" ? "thwart" : null;
  if (!cancelled || !panel.disabledActions.includes(cancelled)) return;
  const hue = statusHue[cancelled === "attack" ? "stunned" : "confused"].hex;
  hatchRect(ctx.scene.add.graphics(), at, hue, 0.85 * dim);
}

function drawBursts(
  ctx: BoardDrawContext,
  row: Rect,
  panel: CharacterPanel,
  tiles: CharacterPanel["stats"],
  size: number,
  align: "left" | "right",
  dim: number,
): void {
  const { scene } = ctx;
  const total = tiles.length * size + (tiles.length - 1) * BURST_GAP;
  // Set in from the right edge by what hangs off the last burst: its bonus chip, or its printed star.
  const left = align === "left" ? row.x : Math.max(row.x, row.x + row.width - total - lastHangs(tiles, size));
  tiles.forEach((tile, index) => {
    if (tile.label === "HP") return;
    const box: Rect = { x: left + index * (size + BURST_GAP), y: row.y, width: size, height: size };
    ctx.frame.statRects.set(`${panel.instanceId}:${tile.label}`, box);
    new McStatBadge(scene, {
      cx: box.x + size / 2,
      cy: box.y + size / 2,
      size,
      stat: BADGE_STAT[tile.label],
      value: tile.value,
      bonus: tile.bonus,
      ...(tile.star ? { star: true } : {}),
      pictured: statIconsHere(ctx),
      alpha: dim,
    });
    const inset = size * 0.15;
    const middle = { x: box.x + inset, y: box.y + inset, width: size - inset * 2, height: size - inset * 2 };
    hatchCancelled(ctx, panel, tile.label, middle, dim);
  });
}

/** The shield of a character nothing can hurt, after the numbers on its bar, and its words where they have room. */
function shieldBeside(
  scene: Phaser.Scene,
  at: Rect,
  dim: number,
): { readonly fit: (room: number) => number; readonly put: (x: number) => void } {
  const GAP = 6;
  const height = Math.round(at.height * 0.66);
  const width = Math.round(height * 0.86);
  const size = Math.max(11, Math.round(at.height * 0.5));
  const g = scene.add.graphics();
  const words = t("board.tag.unhurtable").toLocaleUpperCase();
  const text = label(scene, 0, 0, words, { ...typeRole.rowTitle, size }, surface.paper.hex, dim);
  text.setStroke(cssOf(surface.ink.hex), 3);
  const whole = text.width;
  let scale: number | null = null;
  return {
    fit: (room) => {
      scale = shieldWordsScale(room - width - GAP * 2, whole, size);
      return GAP + width + (scale === null ? 0 : GAP + whole * scale);
    },
    put: (x) => {
      const middle = at.y + at.height / 2;
      drawShield(g.clear(), { x: x + GAP, y: middle - height / 2, width, height }, dim);
      text.setVisible(scale !== null).setScale(scale ?? 1);
      text.setPosition(x + GAP * 2 + width, middle - text.displayHeight / 2);
    },
  };
}

/** The slanted health bar: green for a hero, red for a villain, "7 / 10 health" across it. */
function drawHealth(
  ctx: BoardDrawContext,
  at: Rect,
  panel: CharacterPanel,
  kind: "hero" | "villain",
  dim: number,
  short: boolean,
): void {
  const { scene } = ctx;
  const hp = panel.hp!;
  const skew = Math.round(at.height * 0.25);
  const bar = (width: number): { x: number; y: number }[] => [
    { x: at.x + skew, y: at.y },
    { x: at.x + skew + width, y: at.y },
    { x: at.x + width, y: at.y + at.height },
    { x: at.x, y: at.y + at.height },
  ];
  const full = at.width - skew;
  const g = scene.add.graphics();
  const color = kind === "hero" ? signal.heal.hex : accent.heroRed.hex;
  const paint = (current: number): void => {
    g.clear();
    g.fillStyle(surface.ink.hex, 0.9 * dim).fillPoints(vectors(bar(full)), true);
    const filled = full * hpRatio(current, hp.max);
    if (filled > 0) g.fillStyle(color, dim).fillPoints(vectors(bar(filled)), true);
    // Tough is armor over the bar, never a wound beside it.
    if (panel.statuses.some(({ status }) => status === "tough"))
      hatchRect(g, { x: at.x + skew, y: at.y, width: full - skew, height: at.height }, statusHue.tough.hex, 0.9 * dim);
    g.lineStyle(2, surface.ink.hex, dim).strokePoints(vectors(bar(full)), true, true);
  };
  const big = Math.round(at.height * 0.95);
  const number = label(scene, 0, 0, "", { ...typeRole.stat, size: big }, surface.paper.hex, dim);
  const bonus = panel.stats.find((tile) => tile.label === "HP")?.bonus ?? 0;
  const rest = label(
    scene,
    0,
    0,
    ` / ${hpNumber(hp.max)}${short || panel.unhurtable ? "" : ` ${t("board.side.health")}`}${bonus === 0 ? "" : ` (${bonus > 0 ? "+" : ""}${bonus})`}`,
    { ...typeRole.rowTitle, size: Math.max(11, Math.round(big * 0.55)) },
    surface.paper.hex,
    dim,
  );
  for (const text of [number, rest]) text.setStroke(cssOf(surface.ink.hex), 3);
  const shield = panel.unhurtable ? shieldBeside(scene, at, dim) : null;
  fitText(rest, at.width - big * 1.6 - (shield?.fit(0) ?? 0), Math.max(11, Math.round(big * 0.55)));
  // Both stand on one baseline, low enough that the big digits sit in the middle of the bar.
  const baseline = at.y + at.height / 2 + big * 0.35;
  const stand = (text: Phaser.GameObjects.Text, x: number): void => {
    text.setPosition(x, Math.round(baseline - text.getTextMetrics().ascent - Number(text.style.strokeThickness) / 2));
  };
  const show = (current: number): void => {
    paint(current);
    number.setText(hpNumber(current));
    const read = number.width + rest.width;
    const x = at.x + (at.width - read - (shield?.fit(at.width - skew * 2 - read) ?? 0)) / 2;
    stand(number, x);
    stand(rest, x + number.width);
    shield?.put(x + read);
  };
  show(hp.current);
  const tick = ctx.motion.hpTick(panel.instanceId);
  if (tick && tick.tick.kind !== "set") {
    countTween(scene, number, {
      from: hpFromValue(hp.current, tick.tick),
      to: hp.current,
      durationMs: tick.remainingMs,
      onStep: (value) => show(Math.round(value)),
    });
  }
}
