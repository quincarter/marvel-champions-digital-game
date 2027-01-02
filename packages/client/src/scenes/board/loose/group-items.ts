/** How each kind of card is drawn in a group (`card-group.ts`): whole, as a tile of its picture, or as a strip. */

import type { InstanceId } from "@mc/engine";
import { statHue } from "../../../tokens.js";
import type { ArtSource } from "../../../art/art-source.js";
import { pipLabel, type CharacterPanel, type SchemePanel } from "../../../view/board-model.js";
import { retaliateBadge } from "../../../view/combat-badges.js";
import { engagedChipRows } from "../../../view/engaged-chips.js";
import { footPlateRects, guardWord, withoutGuard } from "../../../view/foot-plates.js";
import type { Rect } from "../../../view/layout.js";
import { t } from "../../../i18n/translate.js";
import { plateWidth } from "../../../view/picture-tile.js";
import { schemePlates } from "../../../view/scheme-plates.js";
import { attachmentPanel } from "../../../view/tile-panels.js";
import type { PlateTone } from "../../../view/tile-plates.js";
import type { PaymentSourceView } from "../../../view/payment-model.js";
import { ATTACHMENTS_FROM, drawCharacter, isOwed, needsWords, STATS_ABOVE, STRIPS_FROM } from "../character-panel.js";
import type { BoardDrawContext } from "../context.js";
import { drawPayMark } from "../hand.js";
import { drawStatChip } from "../stat-chip.js";
import { drawAttachedCard } from "../zones.js";
import type { GroupItem } from "./card-group.js";
import { drawHealthBar } from "./health-bar.js";
import { drawCardMarks } from "./marks.js";
import { drawCounterBadges } from "./play-area.js";
import {
  drawThreatBarIn,
  drawTilePicture,
  paintSchemeTile,
  paintWholeScheme,
  saysMore,
  TILE_BAR_EDGE,
} from "./scheme-tile.js";
import { paintStrip } from "./stacks.js";
import { drawPictureTile, type PictureTileOptions } from "./tiles/picture-tile.js";
import { counterKey, drawnSoFar, plateSince } from "./card-parts.js";
import { drawTilePlate } from "./tiles/tile-parts.js";

const PLATE = 17;
const MARK = { width: 19, height: 16, step: 20 };
/** A scheme's card is read whole from here; narrower, its picture with its name and threat says more. */
export const SCHEME_READ = 170;
/** What its threat takes of a whole scheme's foot. */
const THREAT_FOOT = 22;

const covered = (rect: Rect, shown: Rect): boolean => shown.width < rect.width - 1;
const footOf = (rect: Rect, shown: Rect): Rect => ({
  x: shown.x,
  y: rect.y + rect.height - PLATE,
  width: shown.width,
  height: PLATE,
});

/** A whole card this low has no room for its health, or for any words (that it can be used), which its tile always shows. */
const hidesMuch = (ctx: BoardDrawContext, panel: CharacterPanel, rect: Rect): boolean =>
  rect.height < STRIPS_FROM ||
  (panel.hp !== null && rect.height <= STATS_ABOVE) ||
  (rect.height < ATTACHMENTS_FROM && hasNotes(ctx, panel));

/** Its counters' badges, down from its top corner, reach the sign at its foot that it can be used. */
const badgesCover = ({ counters }: CharacterPanel, rect: Rect): boolean =>
  counters.length > 0 && rect.height < Math.min(ATTACHMENTS_FROM, 3 + counters.length * 31 + 19);

/** What a whole card says in strips of words, which would cover a small one. */
const hasNotes = (ctx: BoardDrawContext, panel: CharacterPanel): boolean =>
  panel.tuckedCount > 0 ||
  panel.threat > 0 ||
  [panel.ownerName, panel.ownedBy, panel.countNote, panel.damageNote].some((note) => note) ||
  ctx.controller.refusedAbilityLines(panel.instanceId).length > 0;

const usableNow = (ctx: BoardDrawContext, id: InstanceId): boolean =>
  ctx.controller.selection.kind === "idle" && (ctx.marks?.usableAbilities.has(id) ?? false);

/** A character's attack and health on the part of it that shows. */
function drawNumbers(ctx: BoardDrawContext, rect: Rect, shown: Rect, panel: CharacterPanel): void {
  const attack = panel.stats.find((stat) => stat.label === "ATK");
  if (attack)
    drawStatChip(
      ctx.scene,
      { x: shown.x + 1, y: rect.y + 3, width: Math.min(40, shown.width - 2), height: 16 },
      `ATK ${attack.value}`,
      statHue.atk.hex,
    );
  if (panel.hp) drawHealthBar(ctx, footOf(rect, shown), panel);
}

/** Tough, stunned, confused and retaliate on a covered minion, under its attack: what an attack on it has to know. */
function drawMarks(ctx: BoardDrawContext, rect: Rect, shown: Rect, panel: CharacterPanel): void {
  const retaliate = retaliateBadge(panel, true);
  const marks: { readonly words: string; readonly tone: PlateTone; readonly about?: string }[] = [
    ...panel.statuses.map((pip) => ({ words: pipLabel(pip), tone: pip.status })),
    ...(retaliate ? [{ words: retaliate, tone: "danger" as const, about: "retaliate" }] : []),
  ];
  const across = Math.max(1, Math.floor((shown.width - 2) / MARK.step));
  marks.forEach(({ words, tone, about }, index) => {
    const x = shown.x + 1 + (index % across) * MARK.step;
    const y = rect.y + 21 + Math.floor(index / across) * (MARK.height + 2);
    drawTilePlate(ctx.scene, { x, y, width: MARK.width, height: MARK.height }, words, tone, 1, undefined, about);
  });
}

const unguarded = (panel: CharacterPanel): CharacterPanel => ({
  ...panel,
  keywords: withoutGuard(panel.keywords),
  grantedKeywords: withoutGuard(panel.grantedKeywords),
});

/**
 * Guard over the health of a covered minion, on the part of it that shows; its Tough is among its marks. Drawn before
 * the health, whose hanging shield reaches up over it.
 */
function drawGuard(ctx: BoardDrawContext, rect: Rect, shown: Rect, panel: CharacterPanel): void {
  const said = guardWord(panel);
  if (!said) return;
  const [at] = footPlateRects([said], shown, footOf(rect, shown).y);
  drawTilePlate(ctx.scene, at!, said, "keyword");
}

function drawCardStrip(
  ctx: BoardDrawContext,
  rect: Rect,
  shown: Rect,
  id: InstanceId,
  art: ArtSource | null,
  dark: boolean,
  host?: InstanceId,
  holdsUsable = false,
): void {
  paintStrip(ctx, rect, shown, { id, art, dark, usable: holdsUsable || usableNow(ctx, id), ...(host ? { host } : {}) });
}

/** What is attached to `panel`, as its badge: `group` is where it fans out. */
export const heldBy = (ctx: BoardDrawContext, panel: CharacterPanel): GroupItem["held"] =>
  panel.attachments.length === 0
    ? undefined
    : {
        group: panel.cardType === "villain" ? "attached" : `on:${panel.instanceId}`,
        ids: panel.attachments.map((each) => each.instanceId),
        usable: panel.attachments.some((each) => usableNow(ctx, each.instanceId)),
      };

export interface MinionOptions extends PictureTileOptions {
  /** What it holds lies fanned out beside it. */
  readonly bare?: boolean;
}

export function minionItem(
  ctx: BoardDrawContext,
  panel: CharacterPanel,
  { bare, ...options }: MinionOptions = {},
): GroupItem {
  const id = panel.instanceId;
  const held = bare ? undefined : heldBy(ctx, panel);
  const alone: CharacterPanel = { ...panel, attachments: [] };
  return {
    id,
    hasCard: () => true,
    // Its counters are words on the whole card, and a badge on the tile.
    cramped: (rect, at) => hidesMuch(at, panel, rect) || (panel.counters.length > 0 && rect.height < ATTACHMENTS_FROM),
    ...(held ? { held } : {}),
    whole: (at, rect, shown) => {
      const said: string[] = [];
      const under = covered(rect, shown);
      // Its corner with the marks may be under a neighbor: they go on the part that shows.
      const face = under ? unguarded({ ...alone, statuses: [], retaliate: 0 }) : alone;
      drawCharacter(at, rect, face, { shape: "card", exhaustTilt: true, onTagDropped: (tag) => said.push(tag) });
      if (under) {
        drawGuard(at, rect, shown, panel);
        drawNumbers(at, rect, shown, panel);
        drawMarks(at, rect, shown, panel);
      }
      for (const row of engagedChipRows(panel, 2, shown.width)) said.unshift(row.words);
      drawSaid(at, rect, shown, id, said);
    },
    tile: (at, rect) => drawPictureTile(at, rect, alone, options),
    strip: (at, rect, shown) => {
      drawCardStrip(at, rect, shown, id, panel.art, panel.exhausted);
      drawGuard(at, rect, shown, panel);
      drawNumbers(at, rect, shown, panel);
      drawMarks(at, rect, shown, panel);
      // A strip has room for the name alone: "S.-Man", not "vs S.-Man".
      const engaged = engagedChipRows(panel, 2, shown.width).map((row) => row.words.replace(/^vs /, ""));
      drawSaid(at, rect, shown, id, engaged);
    },
  };
}

/** Whom it is engaged with, and any keyword its card had no room for, under the middle of its picture. */
function drawSaid(ctx: BoardDrawContext, rect: Rect, shown: Rect, id: InstanceId, said: readonly string[]): void {
  said.forEach((words, index) => {
    const at = { x: shown.x + 3, y: rect.y + rect.height * 0.5 - (index + 1) * 16, width: shown.width - 6, height: 15 };
    drawTilePlate(ctx.scene, at, words, "note");
  });
}

/** What lies on each scheme and is pressed there: its attachments. */
export const schemeHolders = (schemes: readonly SchemePanel[]) =>
  schemes.map((scheme) => ({ id: scheme.instanceId, holds: scheme.attachments.map((chip) => chip.instanceId) }));

export function schemeItem(scheme: SchemePanel): GroupItem {
  const id = scheme.instanceId;
  return {
    id,
    whole: (ctx, rect, shown) => paintScheme(ctx, rect, shown, scheme),
    hasCard: (ctx, rect) => showsWhole(ctx, rect, scheme),
    tile: (ctx, rect) => paintSchemeTile(ctx, rect, scheme),
    strip: (ctx, rect, shown) => {
      paintStrip(ctx, rect, shown, { id, art: scheme.art, dark: false, usable: usableNow(ctx, id) }, () => {
        drawTilePicture(ctx, rect, scheme);
        return null;
      });
      drawUrgent(ctx, rect, shown, scheme);
      drawThreatBarIn(ctx, footOf(rect, shown), scheme, "outline");
    },
  };
}

/** Whether `scheme` is drawn as its whole card there, not as the tile that says more: at any size in front of a stack
 * whose player asked for the full card. */
export const showsWhole = (ctx: BoardDrawContext, rect: Rect, scheme: SchemePanel): boolean =>
  rect.width / rect.height < 2 &&
  // A small one has no room for the line that only the other form can use it.
  (rect.width >= SCHEME_READ || (ctx.stackFront === "card" && !lockedToForm(ctx, scheme.instanceId))) &&
  !saysMore(ctx, scheme);

const lockedToForm = ({ controller }: BoardDrawContext, id: InstanceId): boolean =>
  controller.abilityLine(id) === null && Boolean(controller.formLockedAbilityLine(id));

const urgentPlates = (scheme: SchemePanel) => schemePlates(scheme, { usable: false, locked: null, marks: [] });
const URGENT = { top: 4, height: 15, step: 17 };
const USABLE_SIGN = 18;

/** The most urgent thing a scheme says (Crisis, Hazard), at the top of what shows of its strip. */
function drawUrgent(ctx: BoardDrawContext, rect: Rect, shown: Rect, scheme: SchemePanel): void {
  const said = urgentPlates(scheme)[0];
  if (!said) return;
  const at = { x: shown.x + 2, y: rect.y + URGENT.top, width: shown.width - 4, height: URGENT.height };
  drawTilePlate(ctx.scene, at, said.short ?? said.words, said.tone);
}

/**
 * All of that on a whole card too small to read its icons off the print, as far as there is room over its threat. Each
 * only as wide as its words, down from the corner a tile has them in: the card is what its player asked for.
 */
function drawIcons(ctx: BoardDrawContext, rect: Rect, shown: Rect, scheme: SchemePanel): void {
  // The whole card says on its own that it is about to be completed.
  const plates = urgentPlates(scheme).filter(({ words }) => words !== t("scheme.tile.danger"));
  const usable = ctx.controller.abilityLine(scheme.instanceId) !== null;
  // In the other corner, so a low card still says its icons.
  if (usable) {
    const at = { x: shown.x + 2, y: rect.y + URGENT.top, width: USABLE_SIGN, height: URGENT.height };
    drawTilePlate(ctx.scene, at, "▶", "ability");
  }
  const room = shown.width - 4;
  const foot = rect.height - THREAT_FOOT;
  plates.forEach((said, index) => {
    const top = URGENT.top + index * URGENT.step;
    if (index > 0 && top + URGENT.height > foot) return;
    const words = said.short ?? said.words;
    const width = Math.min(room - (usable && index === 0 ? USABLE_SIGN + 2 : 0), plateWidth(words));
    const at = { x: shown.x + 2 + room - width, y: rect.y + top, width, height: URGENT.height };
    drawTilePlate(ctx.scene, at, words, said.tone);
  });
}

/** A scheme's whole card, or its tile where that says more. */
export function paintScheme(ctx: BoardDrawContext, rect: Rect, shown: Rect, scheme: SchemePanel): void {
  if (showsWhole(ctx, rect, scheme)) {
    paintWholeScheme(ctx, rect, scheme, shown);
    if (rect.width < SCHEME_READ) drawIcons(ctx, rect, shown, scheme);
    return;
  }
  paintSchemeTile(ctx, rect, scheme);
  if (!covered(rect, shown)) return;
  const meter = { ...footOf(rect, shown), y: rect.y + rect.height - 22, height: 18 };
  drawThreatBarIn(ctx, meter, scheme, "outline", TILE_BAR_EDGE);
}

export function attachmentItem(attachment: CharacterPanel["attachments"][number], host: InstanceId): GroupItem {
  const id = attachment.instanceId;
  const paint = (ctx: BoardDrawContext, rect: Rect): void => {
    drawAttachedCard(ctx, rect, attachment, host);
    drawCardMarks(ctx, rect, id);
  };
  return {
    id,
    hasCard: () => true,
    cramped: (rect, ctx) =>
      rect.height < ATTACHMENTS_FROM && (attachment.tuckedCount > 0 || needsWords(ctx, attachment)),
    whole: paint,
    wholeAsTile: (ctx) => ctx.stackFront !== "art",
    tile: (ctx, rect) => {
      if (ctx.stackFront !== "art") return paint(ctx, rect);
      const { panel, lead, losing } = attachmentPanel(attachment, isOwed(ctx, attachment));
      drawPictureTile(ctx, rect, panel, { lead, ...(losing ? { losing } : {}), host });
    },
    strip: (ctx, rect, shown) =>
      drawCardStrip(ctx, rect, shown, id, attachment.art, attachment.exhausted === true, host),
  };
}

/** A campaign card's own tag says it stays with the player: its Setup and Permanent would only cover its picture. */
const permanentUnsaid = (panel: CharacterPanel): CharacterPanel =>
  panel.campaign ? { ...panel, keywords: panel.keywords.filter((word) => !/^(setup|permanent)$/i.test(word)) } : panel;

export function playItem(panel: CharacterPanel, pays: PaymentSourceView | undefined): GroupItem {
  const id = panel.instanceId;
  const footed = panel.hp === null ? 0 : PLATE + 3;
  const pay = (ctx: BoardDrawContext, at: Rect, foot = footed): void => {
    if (!pays) return;
    drawPayMark(ctx, at, pays, foot);
    ctx.frame.paysInRow.add(pays.instanceId);
  };
  const holds = panel.attachments.map((each) => each.instanceId);
  /** "+1" at the top of a covered card: its attachments are pressed once it is in front. */
  const drawHolds = (ctx: BoardDrawContext, rect: Rect, shown: Rect): void => {
    if (holds.length === 0) return;
    const at = { x: shown.x + shown.width - 21, y: rect.y + 21, width: 20, height: 15 };
    drawTilePlate(ctx.scene, at, `+${holds.length}`, "ability");
  };
  return {
    id,
    hasCard: () => true,
    // What is attached to a card this low is not drawn on it, and could not be pressed either.
    cramped: (rect, at) =>
      hidesMuch(at, panel, rect) || badgesCover(panel, rect) || (holds.length > 0 && rect.height < ATTACHMENTS_FROM),
    ...(holds.length > 0 ? { holds } : {}),
    whole: (ctx, rect, shown) => {
      let foot = footed;
      const onStatBlock = (top: number | null): void => {
        // Over its Tough plate too.
        if (top !== null) foot = Math.max(foot, rect.y + rect.height - top);
      };
      drawCharacter(ctx, rect, { ...panel, counters: [] }, { shape: "card", exhaustTilt: true, onStatBlock });
      drawCounterBadges(ctx, covered(rect, shown) ? { ...rect, x: shown.x, width: shown.width } : rect, panel);
      if (covered(rect, shown)) {
        drawNumbers(ctx, rect, shown, { ...panel, stats: [] });
        drawHolds(ctx, rect, shown);
      }
      pay(ctx, shown, foot);
    },
    tile: (ctx, rect) => {
      drawPictureTile(ctx, rect, permanentUnsaid(panel));
      pay(ctx, rect);
    },
    strip: (ctx, rect, shown) => {
      // Marked usable for what is on it too: it comes to the front to be pressed.
      const usable = holds.some((each) => usableNow(ctx, each));
      drawCardStrip(ctx, rect, shown, id, panel.art, panel.exhausted, undefined, usable);
      drawNumbers(ctx, rect, shown, { ...panel, stats: [] });
      drawHolds(ctx, rect, shown);
      const count = panel.counters[0]?.count;
      if (count !== undefined) {
        const at = { x: shown.x + 1, y: rect.y + 4, width: 16, height: 15 };
        const from = drawnSoFar(ctx.scene);
        drawTilePlate(ctx.scene, at, `${count}`, "ability");
        // The counter the whole card shows, so it slides from one to the other.
        plateSince(ctx.scene, from, counterKey(panel.counters[0]!.name), at);
      }
      pay(ctx, shown);
    },
  };
}
