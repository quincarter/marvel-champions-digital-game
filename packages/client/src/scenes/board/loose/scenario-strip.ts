/**
 * The scenario strip of a loose-cards table (`view/scenario-strip.ts`): scenario decks and areas, the victory display,
 * set-aside cards, evidence, and the neutral or mission areas' own cards, each tapped and read as anywhere else.
 */

import type Phaser from "phaser";
import { cardOf, type InstanceId } from "@mc/engine";
import { artFor, CARD_BACKS, type ArtSource } from "../../../art/art-source.js";
import { drawArt } from "../../../art/card-art.js";
import { t } from "../../../i18n/translate.js";
import { appSession } from "../../../session.js";
import { ink, signal, surface, typeRole } from "../../../tokens.js";
import { fillCardShape, paintLooseCard, strokeCardShape } from "../../../ui/card-frame.js";
import { textStyle } from "../../../ui/theme.js";
import { fitText, fitTight, fitWrapped, label } from "../../../ui/widgets.js";
import { counterNote, faceOf, type ScenarioPlayAreaCard, type SchemePanel } from "../../../view/board-model.js";
import { environmentAttachmentStrips } from "../../../view/environment-layout.js";
import { SCHEME_ATTACHMENT_ROWS, schemeAttachmentStripsHeight } from "../../../view/scheme-attachment-layout.js";
import { setAsideLines } from "../../../view/encounter-pile-layout.js";
import type { Rect } from "../../../view/layout.js";
import { foldLayout, stripLayout, type StripPlace } from "../../../view/scenario-strip.js";
import { schemeCounterWords } from "../../../view/scheme-token-strips.js";
import { foldedChips, type StripItem, type StripItems, type stripItems } from "../../../view/loose-strip-items.js";
import { bindPile } from "../bind-pile.js";
import { drawCharacter, drawFootStrip } from "../character-panel.js";
import type { BoardDrawContext } from "../context.js";
import { shownName } from "../../../view/shown-name.js";
import { LOOSE_STRENGTH, edgeState, focusKey } from "../selection.js";
import type { AreaFanEntry } from "../../scheme-fan.js";
import { drawSchemeAttachments } from "../schemes.js";
import { addTapTarget } from "../tap-target.js";
import { fanPick } from "./fan-pick.js";
import { drawBarePile } from "./piles.js";
import { paintSchemeTile } from "./scheme-tile.js";
import { drawPictureTile } from "./tiles/picture-tile.js";

/** One card of an area as the fan shows it: its picture, its numbers and notes, and what its press does. */
function fanEntry(ctx: BoardDrawContext, item: StripItem): AreaFanEntry | null {
  if (item.kind === "reference") {
    const { reference } = item;
    const open = (): void => ctx.inspectReference(reference);
    return {
      key: `ref:${reference.id}`,
      art: reference.art,
      name: reference.title,
      lines: [],
      press: open,
      inspect: open,
    };
  }
  if (item.kind !== "card" && item.kind !== "scheme") return null;
  const { card } = item;
  const { panel } = card;
  const pick = fanPick(ctx, card.instanceId);
  const lines = [
    panel.hp ? t("board.note.hp", { current: panel.hp.current, max: panel.hp.max }) : "",
    card.scheme ? t("board.strip.threat", { count: card.scheme.threat }) : "",
    ...(card.scheme
      ? card.scheme.counters.map((counter) => schemeCounterWords(counter).words)
      : [counterNote(panel.counters) ?? ""]),
    card.note ?? "",
    ctx.controller.abilityLine(card.instanceId) ?? "",
    ...(ctx.tableMarks?.byCard.get(card.instanceId) ?? []).map((mark) => mark.words),
    ...pick.lines,
  ].filter(Boolean);
  return {
    ...pick,
    key: card.instanceId,
    id: card.instanceId,
    sideways: card.scheme !== null,
    art: card.scheme?.art ?? panel.art,
    name: shownName(appSession().store.state.game, card.instanceId, card.name),
    lines,
    inspect: () => ctx.inspect(card.instanceId),
  };
}

/** The cards on or under a scheme of an area, each answering in the fan as it does on the table. */
function heldEntries(ctx: BoardDrawContext, item: StripItem): readonly AreaFanEntry[] {
  const game = appSession().store.state.game;
  if (!game || item.kind !== "scheme" || !item.card.scheme) return [];
  const { scheme } = item.card;
  return [...scheme.attachments, ...scheme.tucked].map(({ instanceId, name }) => {
    const pick = fanPick(ctx, instanceId);
    return {
      ...pick,
      key: instanceId,
      id: instanceId,
      art: artFor(cardOf(game, instanceId), faceOf(game, instanceId)),
      name: shownName(game, instanceId, name),
      lines: [ctx.controller.abilityLine(instanceId) ?? "", ...pick.lines].filter(Boolean),
      inspect: () => ctx.inspect(instanceId),
    };
  });
}

/** Group `group`'s cards as the fan lays them. */
const groupEntries = (ctx: BoardDrawContext, strip: StripItems, group: number): readonly AreaFanEntry[] =>
  strip.items.flatMap((item, index) => {
    if (strip.entries[index]!.group !== group) return [];
    const entry = fanEntry(ctx, item);
    return entry ? [entry, ...heldEntries(ctx, item)] : [];
  });

/** Opens group `group`'s cards large over the table. */
function openGroup(ctx: BoardDrawContext, strip: StripItems, group: number): void {
  ctx.openAreaFan?.(strip.areas.get(group)?.full ?? "", groupEntries(ctx, strip, group));
}

/** A press that is no card: tappable, and a focus stop. */
function pressable(ctx: BoardDrawContext, key: string, rect: Rect, activate: () => void): void {
  addTapTarget(ctx.scene, rect, { onTap: activate, onInspect: activate, key: `strip:${key}` });
  ctx.frame.focusRects.set(focusKey({ kind: "strip", key }), rect);
  ctx.frame.stripStops.set(key, { activate });
}

/** The popover for a picture that is no card in play. */
const hoverPicture = (ctx: BoardDrawContext, key: string, rect: Rect, caption: string, art: ArtSource | null): void => {
  ctx.frame.facedownHovers.push({ key: `strip:${key}`, rect, caption, art });
};

export function drawScenarioStrip(
  ctx: BoardDrawContext,
  rect: Rect,
  strip: StripItems,
  { folded = false, tallest }: Partial<Pick<StripPlace, "folded" | "tallest">> = {},
): void {
  const { scene } = ctx;
  if (folded) return drawFolded(ctx, rect, strip);
  const layout = stripLayout(rect, strip.entries, new Set(strip.headings.keys()), tallest);
  ctx.frame.taken.push(...layout.slots);
  for (const [group, at] of layout.headings) {
    const plate = scene.add.graphics().fillStyle(surface.ink.hex, 0.8);
    const words = label(scene, at.x + 4, at.y + 2, strip.headings.get(group)!, typeRole.label, surface.paper.hex, 1);
    fitText(words, at.width - 8, typeRole.label.size);
    const box: Rect = { x: at.x, y: at.y, width: words.displayWidth + 8, height: at.height - 1 };
    plate.fillRect(box.x, box.y, box.width, box.height);
    // Added before the cards, so a card over the group's ground still answers for itself.
    const slots = layout.slots.filter((_slot, index) => strip.entries[index]!.group === group);
    const ground: Rect = {
      x: at.x,
      y: at.y,
      width: Math.max(box.width, ...slots.map((slot) => slot.x + slot.width - at.x)),
      height: Math.max(box.height, ...slots.map((slot) => slot.y + slot.height - at.y)),
    };
    // An area with no card has nothing to open: its heading is a title, not a stop.
    if (groupEntries(ctx, strip, group).length > 0) {
      const open = (): void => openGroup(ctx, strip, group);
      addTapTarget(scene, ground, { onTap: open, onInspect: open, key: `strip:ground:${group}` });
      pressable(ctx, `area:${group}`, box, open);
    }
    ctx.frame.taken.push(ground);
  }
  strip.items.forEach((item, index) => drawItem(ctx, layout.slots[index]!, item, index));
}

function drawItem(ctx: BoardDrawContext, box: Rect, item: StripItem, index: number): void {
  const { scene } = ctx;
  switch (item.kind) {
    case "pile": {
      const { pile } = item;
      drawStripPile(ctx, box, pile.name, pile.count, pile.art, pile.countLabel);
      bindPile(ctx, box, pile);
      return;
    }
    case "evidence": {
      drawStripPile(ctx, box, t("board.strip.evidence"), item.count, CARD_BACKS.encounter);
      pressable(ctx, "evidence", box, () => ctx.openEvidence?.());
      hoverPicture(ctx, "evidence", box, t("board.strip.hidden", { count: item.count }), null);
      return;
    }
    case "setAside":
      drawSetAside(ctx, box, item.count, item.names);
      // It takes no press, as on the usual table; a mouse resting on it reads the whole list.
      hoverPicture(ctx, "setAside", box, setAsideLines(item.count, item.names, 320).join("\n"), null);
      return;
    case "card":
      return drawAreaCard(ctx, box, item.card);
    case "scheme":
      return drawAreaScheme(ctx, box, item.card);
    case "reference": {
      const { reference } = item;
      drawPlate(ctx, box);
      drawArt(scene, ctx.art.request(scene, reference.art), { ...box, height: box.height - 18 }, { fit: "cover" });
      const title = label(
        scene,
        box.x + 4,
        box.y + box.height - 16,
        reference.title,
        typeRole.label,
        surface.paper.hex,
        1,
      );
      fitText(title, box.width - 8, typeRole.label.size);
      pressable(ctx, `ref:${index}`, box, () => ctx.inspectReference(reference));
      hoverPicture(ctx, `ref:${index}`, box, reference.title, reference.art);
      return;
    }
    case "empty": {
      strokeCardShape(scene.add.graphics().lineStyle(2, surface.paper.hex, 0.35), box);
      const none = label(scene, 0, 0, t("board.strip.area.empty"), typeRole.label, surface.paper.hex, ink.meta);
      fitWrapped(none, box.width - 6, 2, typeRole.label.size);
      none.setOrigin(0.5).setPosition(box.x + box.width / 2, box.y + box.height / 2);
    }
  }
}

/** A pile of the strip: the count at its foot, its whole name over the card on up to two lines. */
function drawStripPile(
  ctx: BoardDrawContext,
  box: Rect,
  name: string,
  count: number,
  art: ArtSource | null,
  countLabel = String(count),
): void {
  const { scene } = ctx;
  drawBarePile(ctx, box, "", count, art, "foot", false, countLabel);
  const g = scene.add.graphics();
  const words = label(scene, 0, 0, name.toUpperCase(), typeRole.label, surface.paper.hex, 1).setAlign("center");
  // Broken between words only; a single word wider than the pile is drawn smaller rather than cut.
  words.setLetterSpacing(0).setWordWrapWidth(box.width - 3);
  words.setScale(Math.min(1, (box.width - 3) / words.width));
  words.setOrigin(0.5, 0).setPosition(box.x + box.width / 2, box.y + 3);
  g.fillStyle(surface.ink.hex, 0.85).fillRect(box.x + 1, box.y + 1, box.width - 2, words.displayHeight + 4);
  scene.children.bringToTop(words);
}

/** What the table knows of for the strip that is not in its model (`stripItems`). */
export const stripExtra = (ctx: BoardDrawContext): Parameters<typeof stripItems>[1] => ({
  evidence: ctx.tableMarks?.evidence ?? null,
  referenceCards: ctx.referenceCards ?? [],
});

/** No room for pictures: a row of small labelled chips, each opening what its pile or group would. */
function drawFolded(ctx: BoardDrawContext, rect: Rect, strip: StripItems): void {
  const { scene } = ctx;
  const rects = foldLayout(rect, foldedChips(strip));
  ctx.frame.taken.push(...rects);
  let at = 0;
  /** The count keeps its room at the right, so a long name (a stone deck's discard) never costs it. */
  const chip = (words: string, count: string): Rect => {
    const box = rects[at++]!;
    drawPlate(ctx, box);
    const middle = box.y + box.height / 2;
    const number = label(scene, 0, 0, count, typeRole.label, surface.paper.hex, 1);
    fitText(number, box.width / 2, typeRole.label.size);
    const taken = number.width + 4;
    const text = label(scene, 0, 0, words.toUpperCase(), typeRole.label, surface.paper.hex, 1);
    fitTight(text, box.width - 8 - taken, typeRole.label.size);
    const left = box.x + (box.width - text.width - taken) / 2;
    text.setOrigin(0, 0.5).setPosition(left, middle);
    number.setOrigin(0, 0.5).setPosition(left + text.width + 4, middle);
    return box;
  };
  strip.items.forEach((item, index) => {
    if (strip.entries[index]!.group !== 0) return;
    if (item.kind === "pile") {
      const box = chip(item.pile.name, item.pile.countLabel ?? String(item.pile.count));
      bindPile(ctx, box, item.pile);
    } else if (item.kind === "evidence") {
      pressable(ctx, "evidence", chip(t("board.strip.evidence"), String(item.count)), () => ctx.openEvidence?.());
    } else if (item.kind === "setAside") {
      const box = chip(t("board.strip.setAside"), String(item.count));
      hoverPicture(ctx, "setAside", box, setAsideLines(item.count, item.names, 320).join("\n"), null);
    }
  });
  for (const [group, area] of strip.areas) {
    const count = groupEntries(ctx, strip, group).length;
    const box = chip(area.short, String(count));
    if (count > 0) pressable(ctx, `area:${group}`, box, () => openGroup(ctx, strip, group));
  }
}

function drawPlate(ctx: BoardDrawContext, box: Rect): void {
  const g = ctx.scene.add.graphics();
  fillCardShape(g.fillStyle(surface.ink.hex, 0.88), box);
  strokeCardShape(g.lineStyle(2, surface.paper.hex, 0.35), box);
}

/** "SET ASIDE", the count large, the sets' names under it. It takes no press, as on the usual table. */
function drawSetAside(ctx: BoardDrawContext, box: Rect, count: number, names: readonly string[]): void {
  const { scene } = ctx;
  drawPlate(ctx, box);
  const color = count === 0 ? signal.caution.hex : surface.paper.hex;
  const head = label(scene, box.x + 5, box.y + 4, t("board.strip.setAside"), typeRole.label, color, 1);
  fitText(head, box.width - 10, typeRole.label.size);
  const number = scene.add.text(box.x + 5, box.y + 18, String(count), textStyle(typeRole.stat, color));
  const rest = setAsideLines(count, names, box.width).slice(1).join("\n");
  if (!rest) return;
  const list = label(scene, box.x + 5, number.y + number.height + 2, rest, typeRole.label, color, 1);
  list.setWordWrapWidth(box.width - 10, true);
  if (list.y + list.height > box.y + box.height) list.setVisible(false);
}

/** A character in an area no player controls, with what its shared numbers do under it; in a wide box, its tile. */
function drawAreaCard(ctx: BoardDrawContext, box: Rect, card: ScenarioPlayAreaCard): void {
  if (box.width > box.height) {
    drawPictureTile(ctx, box, card.panel, { notes: card.note ? [card.note] : [] });
    return;
  }
  const height = card.note ? Math.max(0, box.height - 16) : box.height;
  drawCharacter(ctx, { ...box, height }, card.panel, { shape: "card" });
  if (!card.note) return;
  const note = label(ctx.scene, box.x + 2, box.y + height + 2, card.note, typeRole.label, surface.paper.hex, 1);
  fitText(note, box.width - 4, typeRole.label.size);
}

/** The words for the top of `box`, on two lines at most. */
function noteText(scene: Phaser.Scene, box: Rect, words: string, dim: number): Phaser.GameObjects.Text {
  const text = label(scene, box.x + 4, box.y + 3, words, typeRole.label, surface.paper.hex, dim);
  fitWrapped(text, box.width - 8, 2, typeRole.label.size);
  return text;
}

function drawNote(scene: Phaser.Scene, box: Rect, text: Phaser.GameObjects.Text, dim: number): void {
  const g = scene.add.graphics();
  g.fillStyle(surface.ink.hex, 0.85 * dim).fillRect(box.x + 1, box.y + 1, box.width - 2, text.height + 4);
  scene.children.bringToTop(text);
}

/** A scheme in an area: its picture, name and threat, and what is on it. */
function drawAreaScheme(ctx: BoardDrawContext, box: Rect, card: ScenarioPlayAreaCard): void {
  const { scene } = ctx;
  const scheme = card.scheme!;
  const id: InstanceId = card.instanceId;
  const dim = LOOSE_STRENGTH;
  const attached = scheme.attachments
    .map((chip) => shownName(appSession().store.state.game, chip.instanceId, chip.name))
    .join(", ");
  const counted = scheme.counters.map((counter) => schemeCounterWords(counter).words);
  const extra = [...counted, attached, card.note].filter(Boolean).join(" · ");
  const name = shownName(appSession().store.state.game, id, card.name);
  const note = noteText(scene, box, extra ? `${name} · ${extra}` : name, dim);
  if (note.text.endsWith("…")) {
    // Too small to say it all over the card: as its tile, whose plates each keep a place for a count.
    note.destroy();
    return paintSchemeTile(ctx, box, card.note ? { ...scheme, stateNote: card.note } : scheme);
  }
  const g = scene.add.graphics();
  paintLooseCard(
    g,
    { x: box.x - 2, y: box.y - 2, width: box.width + 4, height: box.height + 4 },
    edgeState(ctx.controller.selection, id),
  );
  fillCardShape(g.fillStyle(surface.ink.hex, dim), box);
  drawArt(scene, ctx.art.request(scene, scheme.art), box, { alpha: dim, fit: "cover", focusY: 0.3 });
  drawNote(scene, box, note, dim);
  const bar: Rect = { x: box.x + 3, y: box.y + box.height - 21, width: box.width - 6, height: 18 };
  scene.add.graphics().fillStyle(signal.caution.hex, dim).fillRect(bar.x, bar.y, bar.width, bar.height);
  const count = scene.add
    .text(bar.x + bar.width / 2, bar.y + bar.height / 2, t("board.strip.threat", { count: scheme.threat }), {
      ...textStyle(typeRole.statSmall, surface.ink.hex, dim),
    })
    .setOrigin(0.5);
  fitText(count, bar.width - 6, typeRole.statSmall.size);
  ctx.frame.hitRects.set(id, box);
  ctx.frame.hoverSizeRects.set(id, box);
  ctx.frame.focusRects.set(focusKey({ kind: "card", instanceId: id }), box);
  const held = drawHeld(ctx, box, scheme, bar.y - 2, dim);
  ctx.makeTapTarget(box, id, () => ctx.controller.onCharacterTap(id));
  // After the scheme's own, so each answers for itself.
  for (const register of held) register();
}

/**
 * What a scheme row says of the cards it holds, stacked up from `bottom`: the usable ability, each attachment and the
 * tucked cards, pressed, hovered and focused as on a scheme of the main row. Returns what registers their presses.
 */
function drawHeld(
  ctx: BoardDrawContext,
  box: Rect,
  scheme: SchemePanel,
  bottom: number,
  dim: number,
): readonly (() => void)[] {
  const { scene } = ctx;
  const id = scheme.instanceId;
  const targets: (() => void)[] = [];
  let y = bottom;
  const row = (height: number): Rect | null => {
    if (y - height < box.y) return null;
    y -= height + 1;
    return { x: box.x + 2, y: y + 1, width: box.width - 4, height };
  };
  const usable = ctx.controller.abilityLine(id);
  const ability = usable ? row(18) : null;
  if (usable && ability) {
    drawFootStrip(scene, ability, usable, "ability", dim);
    targets.push(() =>
      ctx.makeTapTarget(
        ability,
        id,
        () => ctx.controller.onCharacterTap(id),
        undefined,
        undefined,
        undefined,
        "answer",
        id,
      ),
    );
  }
  if (scheme.attachments.length > 0) {
    const rect = row(schemeAttachmentStripsHeight(scheme.attachments.length));
    if (rect) {
      const strips = environmentAttachmentStrips(rect, scheme.attachments.length, SCHEME_ATTACHMENT_ROWS);
      targets.push(drawSchemeAttachments(ctx, strips, scheme.attachments, dim));
    }
  }
  const tucked = scheme.tucked.map((card) => card.instanceId);
  const first = tucked[0];
  const rect = first && scheme.tuckedLabel ? row(18) : null;
  if (first && rect) {
    drawFootStrip(scene, rect, scheme.tuckedLabel!, "note", dim);
    targets.push(() => ctx.makeTapTarget(rect, first, () => ctx.inspect(first, tucked)));
  }
  return targets;
}
