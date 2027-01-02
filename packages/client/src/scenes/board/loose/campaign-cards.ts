/**
 * The cards a campaign gave the player, apart from the ones they played (#659): tiles in a row under those on a mat
 * (`play-area.ts`), and small whole cards over the hero's name where the hero is a side of the table
 * (`hero-aside.ts`). Without the room for either they are one more group of the play area. The cards on the hero that
 * only count toward something lie with them; without the row they lie with the upgrades, and where picture tiles leave
 * them no room they are said in words on the hero.
 */
import { drawArt } from "../../../art/card-art.js";
import type { InstanceId } from "@mc/engine";
import type { CharacterPanel } from "../../../view/board-model.js";
import { shortCount, type CountedCard } from "../../../view/counted-cards.js";
import type { Rect } from "../../../view/layout.js";
import type { CardMark } from "../../../view/loose-marks.js";
import { payingCards } from "../../../view/pay-on-table.js";
import type { PaymentSourceView } from "../../../view/payment-model.js";
import { plateWidth } from "../../../view/picture-tile.js";
import type { PlateTone } from "../../../view/tile-plates.js";
import { turnSideways } from "../character-panel.js";
import type { BoardDrawContext } from "../context.js";
import { drawPayMark } from "../hand.js";
import { slidesAs } from "../slide-tag.js";
import { looseLook, type GroupItem } from "./card-group.js";
import { playItem } from "./group-items.js";
import { paintStrip } from "./stacks.js";
import { tagPlate } from "./card-parts.js";
import { drawTileArt, drawTileCounter, drawTileName, drawTilePlate, shadeUnderName } from "./tiles/tile-parts.js";

type Pays = PaymentSourceView | undefined;

/** What `draw` draws is the card `id`: it slides to its next place, and is hidden while the card flies there. */
function asCard(
  ctx: BoardDrawContext,
  id: InstanceId,
  rect: Rect,
  look: "tile" | "small",
  draw: (ctx: BoardDrawContext) => void,
): void {
  const { list } = ctx.scene.children;
  const from = list.length;
  draw(ctx);
  // Before its drawing is noted: what it still shows of its old look leaves the table with it.
  looseLook(ctx, id, { look, cut: true, rect, draw });
  slidesAs(ctx.scene, from, id);
  ctx.frame.inPlay.set(id, list.slice(from));
}

function drawEach(
  ctx: BoardDrawContext,
  places: readonly Rect[],
  panels: readonly CharacterPanel[],
  look: "tile" | "small",
  draw: (ctx: BoardDrawContext, panel: CharacterPanel, at: Rect, pays: Pays) => void,
): void {
  const paying = payingCards((ctx.handAsk?.hand?.payment ?? ctx.controller.paymentView())?.tableSources ?? []);
  panels.forEach((panel, index) => {
    const id = panel.instanceId;
    const at = places[index]!;
    asCard(ctx, id, at, look, (again) => draw(again, panel, at, paying.get(id)));
  });
}

export const drawCampaignTiles = (
  ctx: BoardDrawContext,
  tiles: readonly Rect[],
  panels: readonly CharacterPanel[],
): void => drawEach(ctx, tiles, panels, "tile", (again, panel, at, pays) => playItem(panel, pays).tile(again, at, at));

const COUNTER = 20;

/** The whole card, too small for words: gold while it can be used, dark and leaning once exhausted, its uses in a badge. */
function drawSmallCard(ctx: BoardDrawContext, panel: CharacterPanel, at: Rect, pays: Pays): void {
  const { scene } = ctx;
  const id = panel.instanceId;
  const from = scene.children.list.length;
  const usable = ctx.controller.selection.kind === "idle" && ctx.controller.abilityLine(id) !== null;
  paintStrip(ctx, at, at, { id, art: panel.art, dark: panel.exhausted, usable }, () => {
    const picture = drawArt(scene, ctx.art.request(scene, panel.art), at, { fit: "cover" });
    if (picture) return picture;
    const words = { x: at.x + 3, y: at.y, width: at.width - 6, height: at.height - 4 };
    drawTileName(scene, { rect: words, lines: 2 }, panel.name, false);
    return null;
  });
  const uses = ctx.tableMarks?.byCard.get(id)?.find((mark) => mark.kind === "campaign")?.left;
  if (uses !== undefined) {
    const badge = { x: at.x + at.width - COUNTER + 4, y: at.y - 4, width: COUNTER, height: COUNTER };
    drawTileCounter(scene, badge, uses, "uses");
  }
  if (pays) {
    drawPayMark(ctx, at, pays, 0);
    ctx.frame.paysInRow.add(pays.instanceId);
  }
  const turning = ctx.motion.exhaustMotion(id);
  if (panel.exhausted || turning)
    turnSideways(scene, at, scene.children.list.slice(from), panel.exhausted, turning, true);
}

export const drawSmallCampaignCards = (
  ctx: BoardDrawContext,
  places: readonly Rect[],
  panels: readonly CharacterPanel[],
): void => drawEach(ctx, places, panels, "small", (again, panel, at, pays) => drawSmallCard(again, panel, at, pays));

const COUNT_HEIGHT = 15;
const toneOf = (mark: CardMark): PlateTone => (mark.tone === "danger" ? "danger" : "ability");

/** A card that counts toward something, its count along the foot of what shows of it. */
function paintCounted(
  ctx: BoardDrawContext,
  { chip, mark }: CountedCard,
  at: Rect,
  shown: Rect,
  look: { readonly host?: InstanceId; readonly usable: boolean; readonly strip?: boolean },
): void {
  const { scene } = ctx;
  const { instanceId: id, art } = chip;
  const { strip = false, ...edge } = look;
  paintStrip(ctx, at, shown, { id, art, dark: false, ...edge }, () => {
    const picture = strip
      ? drawTileArt(ctx, at, art)
      : drawArt(scene, ctx.art.request(scene, art), at, { fit: "cover" });
    const y = at.y + at.height - COUNT_HEIGHT - 4;
    const plate = { x: shown.x + 3, y, width: shown.width - 6, height: COUNT_HEIGHT };
    const words = strip && plateWidth(mark.words) > plate.width ? shortCount(chip) : mark.words;
    drawTilePlate(scene, plate, words, toneOf(mark), 1, undefined, COUNT);
    return picture;
  });
}

/** Small on the side of the hero it hangs on (`host`). */
export const drawCountedCard = (ctx: BoardDrawContext, card: CountedCard, at: Rect, host: InstanceId): void =>
  paintCounted(ctx, card, at, at, { host, usable: false });

/** In a group of the play area. */
export const countedItem = (card: CountedCard): GroupItem => ({
  id: card.chip.instanceId,
  hasCard: () => true,
  whole: (ctx, at, shown) => paintCounted(ctx, card, at, shown, { usable: true }),
  tile: (ctx, at) => drawCountedTile(ctx, card, at),
  strip: (ctx, at, shown) => paintCounted(ctx, card, at, shown, { usable: true, strip: true }),
});

/** The plate with its count, in as many words as there is room for. */
const COUNT = "count";

/** The narrowest a tile's name goes on one line. */
const ONE_LINE = 90;
const NAME_LINE = 14;
const EDGE = 4;

/**
 * The same as a tile of its picture in the play area: its name, and its count in the top right corner. Its edge is gold
 * though there is nothing to use on it: the design draws it so on every table.
 */
function drawCountedTile(ctx: BoardDrawContext, { chip, mark }: CountedCard, at: Rect): void {
  const { scene } = ctx;
  const { instanceId: id, art, name } = chip;
  const lines = at.width < ONE_LINE ? 2 : 1;
  const height = lines * NAME_LINE + 2;
  const words = { x: at.x + EDGE, y: at.y + at.height - EDGE - height, width: at.width - EDGE * 2, height };
  paintStrip(ctx, at, at, { id, art, dark: false, usable: true }, () => {
    const picture = drawTileArt(ctx, at, art);
    // A high tile cuts these cards down to the first line of their text box, which has to stay unread under the name.
    const shade = scene.add.graphics();
    for (let line = 0; line < lines; line += 1) shadeUnderName(shade, at, words.y, at.y + at.height);
    const shaded = Math.max(at.y, words.y - 18);
    tagPlate([shade], "shade", { ...at, y: shaded, height: at.y + at.height - shaded });
    drawTileName(scene, { rect: words, lines }, name, false);
    const width = Math.min(words.width, plateWidth(mark.words) + 4);
    const plate = { x: at.x + at.width - EDGE - width, y: at.y + EDGE, width, height: COUNT_HEIGHT };
    drawTilePlate(scene, plate, mark.words, toneOf(mark), 1, undefined, COUNT);
    return picture;
  });
}

export const drawCountedTiles = (
  ctx: BoardDrawContext,
  places: readonly Rect[],
  counted: readonly CountedCard[],
): void =>
  counted.forEach((card, index) => {
    const at = places[index]!;
    asCard(ctx, card.chip.instanceId, at, "tile", (again) => drawCountedTile(again, card, at));
  });
