/**
 * The other heroes as tags past the player's own cards, each in its hero's colour: portrait, name, hit points, what is
 * engaged with them and on them, and the team rail's View and Act. Pressing a tag shows that hero's side of the table;
 * hold or right-click reads their identity. Geometry is `view/loose-team.ts`'s.
 */

import { cardOf, type InstanceId } from "@mc/engine";
import { drawArt } from "../../../art/card-art.js";
import { heroFocusOf, heroSourceOf } from "../../../art/matchup-pictures.js";
import { gameDeps } from "../../../content/game-deps.js";
import { t, tPlural } from "../../../i18n/translate.js";
import { loadedPacks } from "../../../packs/pack-registry.js";
import { appSession } from "../../../session.js";
import { accent, signal, status, surface, typeRole } from "../../../tokens.js";
import { skin, textStyle } from "../../../ui/theme.js";
import { fitText, hatchRect } from "../../../ui/widgets.js";
import { pipLabel, type BoardModel, type SeatRow } from "../../../view/board-model.js";
import { dealtPileParts, dealtWords } from "../../../view/dealt-pile.js";
import { heroTagColour } from "../../../view/hero-hues.js";
import type { Rect } from "../../../view/layout.js";
import type { TagRoom } from "../../../view/picture-tile.js";
import {
  looseTeamTags,
  pictureTagParts,
  stackedTeamTags,
  tagWords,
  tallTagParts,
  wideTagParts,
  type TagNeeds,
  type TagParts,
} from "../../../view/loose-team.js";
import { otherSeatAbilityCards, type OtherSeatAbilityCard } from "../../../view/other-seat-abilities.js";
import { seatContext } from "../../../view/seat-context.js";
import { seatsHere } from "../../../view/seat-gate.js";
import { seatPeekSlot } from "../../../view/seat-peek.js";
import { seatRailGlyphSpecs } from "../../../view/input-glyph-model.js";
import type { GlyphSize } from "../../../view/seat-chip-fit.js";
import { CARD_BACKS } from "../../../art/art-source.js";
import { drawAttachmentThumb, drawStatusClearFlash, hasPicture, makeAttachedTap } from "../character-panel.js";
import { pileKey, type BoardDrawContext } from "../context.js";
import { drawDealtPile } from "../dealt-pile.js";
import { looseDim, edgeState } from "../selection.js";
import { drawTeamUpRing } from "../team-up-badge.js";
import { drawSeatAct, drawSeatChips, drawSeatView, seatGlyphMeasure } from "../zones.js";
import { addTapTarget } from "../tap-target.js";
import { roomState } from "../../../platform/room.js";
import { barHoldsRoom, turnRingOn } from "../../../view/loose-online.js";
import { inRoomGame } from "../../../view/whose-turn.js";
import { seatOfPlayerIn } from "../../../live/room-state.js";
import { drawTurnOutline, drawTurnRing } from "./turn-ring.js";
import { skewPath } from "./comic-bar.js";
import { shownName } from "../../../view/shown-name.js";

const LIGHT = surface.paperOnInk.hex;
const NEUTRAL = 0x39332b;
/** A glyph's base height before the hint size scales it, largest first (the panel rail's own steps). */
const GLYPH_HEIGHTS = [16, 14, 12, 11];
/** The tallest and widest a glyph may draw: a button's height, and on a wide tag the room kept beside one. */
const GLYPH_MAX = { height: 24, width: 60 };

/** Tall tags side by side, a low row, or picture tiles one under another. */
type TagShape = "tall" | "wide" | "picture";
const PARTS_OF = { tall: tallTagParts, wide: wideTagParts, picture: pictureTagParts };

export function drawLooseTeam(ctx: BoardDrawContext, rect: Rect, model: BoardModel, stacked = false): void {
  const { game, legal } = appSession().store.state;
  if (!game) return;
  const usable = otherSeatAbilityCards(game, legal?.actions ?? null, model.perspectiveId, gameDeps()).filter(
    (card) => ctx.controller.abilityLine(card.instanceId) !== null,
  );
  const count = model.team.length;
  const { orientation, tags } = stacked
    ? { orientation: "picture" as const, tags: stackedTeamTags(rect, count) }
    : looseTeamTags(rect, count);
  const online = barHoldsRoom({ looseCards: true }, inRoomGame(roomState()));
  const turnOf = online && game.step.phase === "player" && game.step.kind === "turn" ? game.step.activePlayerId : null;
  // The table follows whoever acts, so a teammate's side is usually the one shown: their hero card takes the ring.
  const theirs = turnOf !== null && seatOfPlayerIn(roomState(), turnOf)?.mine === false;
  const ring = turnRingOn({ turnOf, team: model.team, theirs });
  model.team.forEach((seat, index) => {
    const from = ctx.scene.children.list.length;
    drawTag(ctx, tags[index]!, seat, orientation, usable);
    if (ring !== "card" && ring?.tag === index) drawTurnRing(ctx.scene, tags[index]!, turnOf, from);
  });
  if (ring !== "card" && ring !== null) return;
  const card = ring === "card" ? ctx.frame.hitRects.get(model.me.instanceId) : undefined;
  const side = card && ctx.frame.sideShapes.get(model.me.instanceId);
  if (side) drawTurnOutline(ctx.scene, side, turnOf);
  else drawTurnRing(ctx.scene, card ?? null, card ? turnOf : null, ctx.scene.children.list.length);
}

/** Where what a press does to this hero may be written: clear of all the tag says, but for its last line. */
function seatTagRoom(tag: Rect, parts: TagParts, nameWidth: number): TagRoom {
  const { name, hp, form, minions, statuses, view, act, usable, ringMark, thumb, dealt, hand, turn, more, info } =
    parts;
  const held = [
    hp,
    form,
    minions,
    statuses,
    view,
    act,
    usable,
    ringMark,
    thumb,
    dealt,
    hand,
    turn,
    more,
    ...parts.rings,
  ];
  const own = (at: Rect): Rect => ({ ...at, x: at.x - tag.x, y: at.y - tag.y });
  const shown = [...held, name && { ...name, width: nameWidth }].filter((at) => at !== null);
  return {
    area: { x: 2, y: 2, width: tag.width - 4, height: tag.height - 4 },
    avoid: shown.map(own),
    stats: info ? [own(info)] : [],
    saysAll: true,
  };
}

function drawTag(
  ctx: BoardDrawContext,
  tag: Rect,
  seat: SeatRow,
  orientation: TagShape,
  allUsable: readonly OtherSeatAbilityCard[],
): void {
  const { scene } = ctx;
  const { store } = appSession();
  const game = store.state.game!;
  const id = seat.identityInstanceId;
  const out = seat.eliminated;
  const room = seatContext();
  // The same two gates as the panel rail's chips (`zones.ts#drawTeam`).
  const acts =
    !out && seatsHere(store.state.offTurnSeats, room?.room ?? null, room?.seatGame ?? false).includes(seat.playerId);
  const views = !out && ctx.controller.selection.kind === "idle" && store.state.offTurnSeat === null;
  const usable = out ? [] : allUsable.filter((card) => card.seatId === seat.playerId);
  const seatIndex = game.players.findIndex((p) => p.playerId === seat.playerId);

  const rings = ctx.teamUpRings;
  const badges = (!out && rings?.byPlayer.get(seat.playerId)) || [];
  const waiting = !out && rings?.waiting.has(seat.playerId) === true;
  const theirTurn =
    !out && game.step.phase === "player" && game.step.kind === "turn" && game.step.activePlayerId === seat.playerId;
  const turn = out ? null : seat.done ? t("board.seatTag.turnDone") : theirTurn ? t("board.seatTag.theirTurn") : null;
  const thumb = out ? undefined : seat.attachments.find((one) => hasPicture(ctx, one));
  const dealt = seat.dealtFacedown.length;
  const statuses = out ? [] : seat.statuses.map((pip) => t(`choice.status.${pip.status}`));
  const handWords = tPlural("board.seatTag.cards", seat.handCount, { n: seat.handCount });
  const facts = {
    turn,
    hand: handWords,
    minions:
      !out && seat.minionCount > 0 ? `${seat.minionCount} ${tPlural("board.seatTag.minions", seat.minionCount)}` : null,
    statuses,
    dealt: !out && dealt > 0 ? dealtWords(dealt) : null,
    rest: out
      ? []
      : [
          ...seat.attachments.map((one) => shownName(game, one.instanceId, one.name)),
          ...seat.effects,
          ...seat.borrowed,
          ...(seat.shownTop
            ? [t("board.seatTag.top", { name: shownName(game, seat.shownTop.instanceId, seat.shownTop.name) })]
            : []),
          ...(waiting ? [t("board.seatTag.teamUp")] : []),
        ],
  };

  const glyphRoom = orientation === "tall" ? tag.width : GLYPH_MAX.width;
  const glyph = fittingGlyph(ctx, seatIndex, glyphRoom, views, acts);
  const needs: TagNeeds = {
    view: views,
    act: acts,
    usable: usable.length > 0,
    minions: facts.minions !== null,
    statuses: statuses.length > 0,
    thumb: thumb !== undefined,
    turn: turn !== null,
    rings: badges.length,
    dealt: facts.dealt !== null,
    glyph: glyph && { ...glyph.size, view: glyph.view, act: glyph.act },
    firstPlayer: seat.isFirstPlayer,
  };
  const parts = PARTS_OF[orientation](tag, needs);
  const words = out ? [] : tagWords(parts, facts);
  const dim = looseDim(ctx, id);

  paintTag(ctx, tag, seat, dim);
  drawStatusClearFlash(scene, tag, ctx.motion.statusClearFlash(id));
  drawPortrait(ctx, parts.portrait, seat, dim, parts.shade ? parts.shade.y - parts.portrait.y : undefined);
  if (parts.shade) {
    const { x, y, width, height } = parts.shade;
    scene.add
      .graphics()
      .fillStyle(surface.ink.hex, 0.72 * dim)
      .fillRect(x, y, width, height);
  }
  // A hero who is out has no side up to name.
  if (!out) drawForm(ctx, parts.form, seat, dim);
  const pictures: { rect: Rect; id: InstanceId }[] = [];
  let nameWidth = 0;
  if (parts.name) {
    // Across the portrait the name wants a ground of its own.
    const onArt = orientation !== "tall" && parts.name.y < parts.portrait.y + parts.portrait.height;
    if (onArt)
      scene.add
        .graphics()
        .fillStyle(surface.ink.hex, 0.8 * dim)
        .fillRect(parts.name.x, parts.name.y, parts.name.width, parts.name.height);
    nameWidth = drawName(ctx, parts.name, seat, orientation, orientation === "tall" ? words : [], dim);
  }
  drawHp(ctx, parts.hp, seat, dim);

  if (out) {
    const stamped = t(seat.sittingOut ? "board.seat.sittingOut" : "board.seat.eliminated");
    stamp(ctx, orientation === "tall" ? parts.portrait : (parts.name ?? parts.hp), stamped);
  }
  const small = (at: Rect, words: string, color: number = LIGHT): void => {
    const text = scene.add
      .text(at.x + at.width / 2, at.y + at.height / 2, words.toUpperCase(), textStyle(typeRole.label, color, dim))
      .setOrigin(0.5)
      .setLetterSpacing(0);
    fitText(text, at.width, typeRole.label.size);
  };
  if (parts.hand && !out) {
    // Over the portrait it is a bare number on a card shape, with the turn's tick where the word has no place.
    if (parts.hand.y >= parts.portrait.y + parts.portrait.height) small(parts.hand, handWords);
    else {
      const mark = parts.turnOnHand ? (seat.done ? "\u2713" : theirTurn ? "\u25b6" : "") : "";
      badge(ctx, parts.hand, `${mark}${seat.handCount}`, surface.paperOnInk.hex, dim);
    }
  }
  if (parts.turn && turn) plate(ctx, parts.turn, turn, signal.caution.hex, surface.inkOnHue.hex, dim);
  if (parts.minions) {
    const word = tPlural("board.seatTag.minions", seat.minionCount);
    drawCount(ctx, parts.minions, seat.minionCount, word, dim);
  }
  if (parts.info && !out) {
    const text = scene.add
      .text(parts.info.x, parts.info.y, words.join(" · ").toUpperCase(), textStyle(typeRole.label, LIGHT, dim))
      .setLetterSpacing(0);
    fitText(text, parts.info.width, typeRole.label.size);
  }
  if (parts.statuses) drawPips(ctx, parts.statuses, seat, dim);
  const onHero = facts.rest.length;
  if (parts.more && onHero > 0) badge(ctx, parts.more, `+${onHero}`, signal.caution.hex, dim);
  if (parts.thumb && thumb) {
    const width = Math.min(parts.thumb.width, Math.round(parts.thumb.height * 0.72));
    const at = { ...parts.thumb, x: parts.thumb.x + Math.round((parts.thumb.width - width) / 2), width };
    drawAttachmentThumb(ctx, at, thumb, dim, true);
    pictures.push({ rect: at, id: thumb.instanceId });
  }

  ctx.frame.hitRects.set(id, tag);
  if (orientation !== "tall") ctx.frame.tagRooms.set(id, seatTagRoom(tag, parts, nameWidth));
  const look = (): void => {
    if (store.state.peekSeat !== null && store.state.perspectiveId === seat.playerId) store.endSeatPeek();
    else ctx.opensTeammate(() => store.peekAtSeat(seat.playerId));
  };
  ctx.makeTapTarget(tag, id, () => (views ? look() : ctx.inspect(id)));
  for (const { rect: at, id: card } of pictures) {
    if (!ctx.frame.hitRects.has(card)) ctx.frame.hitRects.set(card, at);
    makeAttachedTap(ctx, at, card, id, () => ctx.inspect(card));
  }
  if (!out) {
    if (parts.pile) drawDealtPile(ctx, parts.pile, "card", seat.playerId, seat.dealtFacedown);
    else {
      // Where a dealt card's flight lands (`motion.ts#pileAnchor` reads this first), pile drawn or not.
      ctx.frame.pileRects.set(
        pileKey("dealt", seat.playerId),
        dealtPileParts(parts.portrait, "card")?.rect ?? parts.portrait,
      );
      if (parts.dealt && dealt > 0) drawDealtBadge(ctx, parts.dealt, dealt, dim);
    }
  }

  // Touch areas larger than the two smallest controls, under what is drawn and over the tag's own.
  if (parts.actHit && acts) {
    const act = (): void => void store.takeOffTurnSeat(seat.playerId);
    addTapTarget(scene, parts.actHit, { onTap: act, onInspect: () => ctx.inspect(id) });
  }
  if (parts.usableHit && usable.length > 0) {
    const width = parts.usableHit.width / usable.length;
    usable.forEach((card, index) => {
      const at = { ...parts.usableHit!, x: parts.usableHit!.x + index * width, width };
      ctx.makeTapTarget(at, card.instanceId, () => ctx.inspect(card.instanceId));
    });
  }
  if (parts.view) drawSeatView(ctx, parts.view, seat.playerId, null);
  else if (views) {
    // No room for the button: the tag itself is View, and the seat's pad combo and key still do it.
    ctx.frame.seatViewRects.set(seat.playerId, tag);
    const slot = seatPeekSlot(seatIndex);
    if (slot !== null) ctx.frame.seatViews.set(slot, look);
  }
  if (parts.act) drawSeatAct(ctx, parts.act, seat.playerId, null);
  if (parts.glyphs && glyph) {
    for (const [button, at] of [
      ["view", parts.view],
      ["act", parts.act],
    ] as const) {
      const room = orientation === "tall" ? tag.width : Math.ceil(glyph.size.width);
      if (at && glyph[button]) drawGlyph(ctx, at, button, seatIndex, glyph.base, orientation, room);
    }
  }
  if (parts.usable && usable.length > 0) drawSeatChips(ctx, parts.usable, usable);
  if (rings)
    badges.forEach((one, index) => {
      const at = parts.rings[index];
      if (!at) return;
      const slot = {
        key: `${one.key}@${id}`,
        cx: at.x + at.width / 2,
        cy: at.y + at.height / 2,
        radius: Math.max(4, Math.min(at.width, at.height) / 2 - 1),
      };
      drawTeamUpRing(scene, slot, one, rings);
    });
  const first = badges[0];
  if (parts.ringMark && rings && first) {
    drawRingMark(ctx, parts.ringMark, badges.length, dim);
    rings.onFocusRect?.(first.key, parts.ringMark);
    const open = (): void => rings.onOpen(first.key);
    addTapTarget(scene, parts.ringMark, { onTap: open, onInspect: open });
  }
}

/** Team-Up pairs on a tag with no room for their rings: two linked circles and how many. */
function drawRingMark(ctx: BoardDrawContext, at: Rect, count: number, dim: number): void {
  badge(ctx, at, "", signal.caution.hex, dim);
  const radius = Math.max(2, Math.min(at.height / 2 - 2, at.width / 7));
  const y = at.y + at.height / 2;
  const x = at.x + radius + 2;
  const g = ctx.scene.add.graphics().lineStyle(1.5, surface.inkOnHue.hex, dim);
  g.strokeCircle(x, y, radius).strokeCircle(x + radius * 1.2, y, radius);
  if (count < 2) return;
  ctx.scene.add
    .text(at.x + at.width - 2, y, `${count}`, textStyle(typeRole.label, surface.inkOnHue.hex, dim))
    .setOrigin(1, 0.5);
}

interface FittingGlyph {
  readonly base: number;
  readonly size: GlyphSize;
  readonly view: boolean;
  readonly act: boolean;
}

/**
 * The largest glyph step that fits every button shown and `maxWidth`, measured as it will draw; failing that, one
 * button's (Act's chord is the longer one), as the panel rail gives way. Null where none fits: nothing is kept for it.
 */
function fittingGlyph(
  ctx: BoardDrawContext,
  seatIndex: number,
  maxWidth: number,
  views: boolean,
  acts: boolean,
): FittingGlyph | null {
  const measure = (views || acts) && ctx.glyphsFit ? seatGlyphMeasure(ctx) : null;
  if (!measure) return null;
  const shown = [...(views ? (["view"] as const) : []), ...(acts ? (["act"] as const) : [])];
  for (const wanted of [shown.length, 1]) {
    for (const base of GLYPH_HEIGHTS) {
      const fitting = shown.flatMap((button) => {
        const size = measure(button, seatIndex, base);
        return size && size.height <= GLYPH_MAX.height && size.width <= maxWidth ? [{ button, size }] : [];
      });
      if (fitting.length < wanted) continue;
      return {
        base,
        size: {
          width: Math.max(...fitting.map((one) => one.size.width)),
          height: Math.max(...fitting.map((one) => one.size.height)),
        },
        view: fitting.some((one) => one.button === "view"),
        act: fitting.some((one) => one.button === "act"),
      };
    }
  }
  return null;
}

/** A button's pad combo or key: over it on a standing tag, left of it on a row. Placed by the size it really draws at. */
function drawGlyph(
  ctx: BoardDrawContext,
  button: Rect,
  kind: "view" | "act",
  seatIndex: number,
  base: number,
  orientation: TagShape,
  room: number,
): void {
  ctx.hints.custom(
    // As the panel rail's: a hold layer or an open direct pick owns the combos.
    (_set, snapshot, layer, held) =>
      layer === null && ctx.controller.pickIds() === null
        ? seatRailGlyphSpecs(kind, seatIndex, snapshot.state, snapshot.settings, held)
        : null,
    base,
    ({ width, full, height }) => {
      // A glyph that grew after it was measured (a font or a pad picture arriving) is left off rather than overlap.
      if (full > room || height > GLYPH_MAX.height) return null;
      return orientation === "tall"
        ? { x: button.x + (button.width - width) / 2, y: button.y - height / 2 - 1 }
        : { x: button.x - width - 3, y: button.y + button.height / 2 };
    },
    { ground: "ink" },
  );
}

/** Hero or alter-ego in words, on a ground of its own for each: ink for a hero, paper for an alter-ego. */
function drawForm(ctx: BoardDrawContext, at: Rect, seat: SeatRow, dim: number): void {
  const hero = seat.form === "hero";
  ctx.scene.add
    .graphics()
    .fillStyle(hero ? surface.ink.hex : surface.paperOnInk.hex, dim)
    .fillRect(at.x, at.y, at.width, at.height);
  const words = t(hero ? "board.subtitle.hero" : "board.subtitle.alterEgo").toUpperCase();
  const text = ctx.scene.add
    .text(
      at.x + at.width / 2,
      at.y + at.height / 2,
      words,
      textStyle(typeRole.label, hero ? LIGHT : surface.inkOnHue.hex, dim),
    )
    .setOrigin(0.5)
    .setFontSize(9)
    .setLetterSpacing(0);
  // Narrowed, never cut: half a word would not say which side is up.
  if (text.width > at.width - 2) text.setScale((at.width - 2) / text.width, 1);
}

/** A short count on a small chip over the portrait. */
function badge(ctx: BoardDrawContext, at: Rect, words: string, fill: number, dim: number): void {
  ctx.scene.add.graphics().fillStyle(fill, dim).fillRect(at.x, at.y, at.width, at.height);
  const text = ctx.scene.add
    .text(at.x + at.width / 2, at.y + at.height / 2, words, textStyle(typeRole.label, surface.inkOnHue.hex, dim))
    .setOrigin(0.5)
    .setLetterSpacing(0);
  fitText(text, at.width - 1, typeRole.label.size);
}

/** Dealt cards on a tag with no room for their pile: a small card back and how many. */
function drawDealtBadge(ctx: BoardDrawContext, at: Rect, count: number, dim: number): void {
  badge(ctx, at, "", surface.paperOnInk.hex, dim);
  const back = { x: at.x + 1, y: at.y + 1, width: Math.round((at.height - 2) * 0.72), height: at.height - 2 };
  ctx.scene.add.graphics().fillStyle(surface.ink.hex, dim).fillRect(back.x, back.y, back.width, back.height);
  drawArt(ctx.scene, ctx.art.request(ctx.scene, CARD_BACKS.encounter), back, { fit: "cover", alpha: dim });
  const text = ctx.scene.add
    .text(
      back.x + back.width + (at.width - back.width - 1) / 2,
      at.y + at.height / 2,
      `\u00d7${count}`,
      textStyle(typeRole.label, surface.inkOnHue.hex, dim),
    )
    .setOrigin(0.5)
    .setLetterSpacing(0);
  fitText(text, at.width - back.width - 2, typeRole.label.size);
}

/** The tag's own face: the hero's colour, ink edged, ringed like any card while a choice is open. */
function paintTag(ctx: BoardDrawContext, tag: Rect, seat: SeatRow, dim: number): void {
  const card = cardOf(appSession().store.state.game!, seat.identityInstanceId);
  const colour = seat.eliminated ? surface.ink.hex : ((card && heroTagColour(card.name)) ?? NEUTRAL);
  const g = ctx.scene.add.graphics();
  g.fillStyle(colour, dim).fillRoundedRect(tag.x, tag.y, tag.width, tag.height, 6);
  if (seat.eliminated) hatchRect(g, tag, accent.heroRed.hex, 0.3, 12, 3);
  const state = edgeState(ctx.controller.selection, seat.identityInstanceId);
  const ring = skin("card", state);
  if (state === "rest" || state === "unavailable") g.lineStyle(3, surface.ink.hex, 1);
  else g.lineStyle(Math.max(4, ring.strokeWidth), ring.stroke, 1);
  g.strokeRoundedRect(tag.x, tag.y, tag.width, tag.height, 6);
}

/**
 * The hero's picture, cropped about its subject; their initial until it is loaded, or with none. `clear` is how much
 * of its top is left to see: the face goes there.
 */
function drawPortrait(ctx: BoardDrawContext, at: Rect, seat: SeatRow, dim: number, clear = at.height): void {
  const { scene } = ctx;
  const card = cardOf(appSession().store.state.game!, seat.identityInstanceId);
  const source = card ? heroSourceOf(card.id, loadedPacks()) : null;
  const key = source ? ctx.art.request(scene, source) : null;
  const g = scene.add.graphics();
  g.fillStyle(surface.ink.hex, dim).fillRect(at.x, at.y, at.width, at.height);
  const image = drawArt(scene, key, at, { fit: "cover", focusY: 0.2, alpha: seat.eliminated ? 0.45 : dim });
  if (image) {
    const focus = card ? heroFocusOf(card.id) : null;
    const scale = image.scaleX;
    const seenWidth = at.width / scale;
    const seenHeight = at.height / scale;
    const clamp = (value: number, max: number): number => Math.max(0, Math.min(max, value));
    const x = clamp((focus?.x ?? 0.5) * image.width - seenWidth / 2, image.width - seenWidth);
    const y = clamp((focus?.y ?? 0.25) * image.height - clear / scale / 2, image.height - seenHeight);
    image.setCrop(x, y, seenWidth, seenHeight).setPosition(at.x - x * scale, at.y - y * scale);
  } else {
    scene.add
      .text(at.x + at.width / 2, at.y + at.height / 2, seat.name.charAt(0), textStyle(typeRole.barTitle, LIGHT, dim))
      .setOrigin(0.5);
  }
  scene.add.graphics().lineStyle(2, surface.ink.hex, 1).strokeRect(at.x, at.y, at.width, at.height);
}

/** The name, read bottom to top down a standing tag with what is on the hero beside it; across a wide one. */
function drawName(
  ctx: BoardDrawContext,
  at: Rect,
  seat: SeatRow,
  orientation: TagShape,
  notes: readonly string[],
  dim: number,
): number {
  const { scene } = ctx;
  const style = textStyle(typeRole.rowTitle, LIGHT, dim);
  if (orientation !== "tall") {
    const text = scene.add.text(at.x, at.y, seat.name, style);
    fitText(text, at.width, typeRole.rowTitle.size);
    return text.displayWidth;
  }
  const noted = notes.length > 0;
  const name = scene.add
    .text(at.x + at.width * (noted ? 0.3 : 0.5), at.y + at.height / 2, seat.name, style)
    .setOrigin(0.5)
    .setAngle(-90);
  // A long name in a short column reads as two lines beside each other rather than cut off; the notes then keep to
  // the column's edge.
  const two = name.width > at.height - 4;
  if (two) {
    const form = seat.name.includes(" (");
    name.setText(seat.name.replace(form ? " (" : / (?=[^ ]*$)/, form ? "\n(" : "\n")).setAlign("center");
    if (noted) name.setX(at.x + at.width * 0.36);
  }
  fitText(name, at.height - 4, typeRole.rowTitle.size);
  if (!noted) return at.width;
  const beside = scene.add
    .text(
      at.x + at.width * (two ? 0.86 : 0.78),
      at.y + at.height / 2,
      notes.join(" · ").toUpperCase(),
      textStyle(typeRole.label, signal.caution.hex, dim),
    )
    .setOrigin(0.5)
    .setAngle(-90)
    .setLetterSpacing(0);
  fitText(beside, at.height - 4, typeRole.label.size);
  return at.width;
}

function drawHp(ctx: BoardDrawContext, at: Rect, seat: SeatRow, dim: number): void {
  const { scene } = ctx;
  const g = scene.add.graphics();
  const middle = at.y + at.height / 2;
  const bar = { x: at.x + 2, y: at.y, width: at.width - 4, height: at.height };
  skewPath(g.fillStyle(surface.ink.hex, dim), bar, middle).fillPath();
  const hp = seat.hp;
  if (hp && hp.max > 0 && !seat.eliminated) {
    const ratio = Math.max(0, Math.min(1, hp.current / hp.max));
    const fill = { ...bar, width: bar.width * ratio };
    if (ratio > 0) skewPath(g.fillStyle(accent.redDeep.hex, dim), fill, middle).fillPath();
  }
  // "HP" goes under the number where both have room, as on a standing tag; else beside it.
  const two = at.height >= 32;
  const words = hp ? `${hp.current}/${hp.max}${two ? "" : ` ${t("board.note.hpUnit")}`}` : "—";
  const number = scene.add
    .text(at.x + at.width / 2, two ? at.y + 13 : middle, words, textStyle(typeRole.statSmall, LIGHT, dim))
    .setOrigin(0.5);
  const size = Math.min(typeRole.statSmall.size, at.height - 1);
  fitText(number, at.width - 6, size);
  // A narrow plate gives up the letters before a digit: "10/1…" would be a wrong number.
  if (hp && number.text !== words) fitText(number.setText(`${hp.current}/${hp.max}`), at.width - 6, size);
  // Narrower still (four heroes beside a docked phase), the current hit points alone, whole.
  if (hp && number.text.endsWith("…")) fitText(number.setText(String(hp.current)), at.width - 6, size);
  if (two)
    scene.add
      .text(at.x + at.width / 2, at.y + at.height - 5, t("board.note.hpUnit"), textStyle(typeRole.label, LIGHT, dim))
      .setOrigin(0.5)
      .setFontSize(9);
}

function plate(ctx: BoardDrawContext, at: Rect, words: string, fill: number, color: number, dim: number): void {
  const g = ctx.scene.add.graphics();
  skewPath(g.fillStyle(fill, dim), { ...at, x: at.x + 1, width: at.width - 2 }, at.y + at.height / 2).fillPath();
  const text = ctx.scene.add
    .text(at.x + at.width / 2, at.y + at.height / 2, words.toUpperCase(), textStyle(typeRole.label, color, dim))
    .setOrigin(0.5)
    .setLetterSpacing(0);
  fitText(text, at.width - 4, typeRole.label.size);
}

/** How many minions are engaged with this hero: the number, then the word, on one plate. */
function drawCount(ctx: BoardDrawContext, at: Rect, count: number, words: string, dim: number): void {
  const { scene } = ctx;
  const g = scene.add.graphics();
  g.fillStyle(accent.heroRed.hex, dim).fillRoundedRect(at.x, at.y, at.width, at.height, 4);
  g.lineStyle(2, surface.ink.hex, dim).strokeRoundedRect(at.x, at.y, at.width, at.height, 4);
  const tall = at.height >= 24;
  const x = at.x + at.width / 2;
  // A narrow short plate holds the number alone; its red says minions, as on every other tag.
  const short = at.width >= 44 ? `${count} ${words}`.toUpperCase() : `${count}`;
  const number = scene.add
    .text(x, at.y + (tall ? 9 : at.height / 2), tall ? `${count}` : short, {
      ...textStyle(tall ? typeRole.statSmall : typeRole.label, LIGHT, dim),
    })
    .setOrigin(0.5);
  fitText(number, at.width - 4, (tall ? typeRole.statSmall : typeRole.label).size);
  if (!tall && number.text !== short) fitText(number.setText(`${count}`), at.width - 4, typeRole.label.size);
  if (!tall) return;
  const word = scene.add
    .text(x, at.y + at.height - 6, words.toUpperCase(), textStyle(typeRole.label, LIGHT, dim))
    .setOrigin(0.5)
    .setFontSize(9)
    .setLetterSpacing(0);
  fitText(word, at.width - 4, 9);
}

/** Each status as its hue and its letter (never the hue alone), with a count past one. */
function drawPips(ctx: BoardDrawContext, at: Rect, seat: SeatRow, dim: number): void {
  const size = Math.min(at.height, (at.width - 2 * (seat.statuses.length - 1)) / seat.statuses.length);
  const total = seat.statuses.length * (size + 2) - 2;
  seat.statuses.forEach(({ status: name, count }, index) => {
    const x = at.x + (at.width - total) / 2 + index * (size + 2);
    const g = ctx.scene.add.graphics();
    g.fillStyle(status[name].hex, dim).fillRect(x, at.y, size, size);
    g.lineStyle(2, surface.inkOnHue.hex, dim).strokeRect(x, at.y, size, size);
    ctx.scene.add
      .text(x + size / 2, at.y + size / 2, pipLabel({ status: name, count }), {
        ...textStyle(typeRole.statSmall, name === "confused" ? surface.paper.hex : surface.inkOnHue.hex, dim),
        fontSize: "11px",
      })
      .setOrigin(0.5);
  });
}

function stamp(ctx: BoardDrawContext, at: Rect, words: string): void {
  const text = ctx.scene.add
    .text(at.x + at.width / 2, at.y + at.height / 2, words, {
      ...textStyle(typeRole.barTitle, accent.heroRed.hex),
      backgroundColor: "#14110e",
    })
    .setOrigin(0.5)
    .setAngle(-8);
  fitText(text, at.width + 6, typeRole.barTitle.size);
}
