/**
 * "Which form?" in the yellow box: a hero's forms as panels of art, as the cards themselves, or as buttons with a
 * portrait (`Settings.formPicker`). One press picks a form, as on the plain buttons; a hold, a right-click or the
 * Inspect key reads its card, and a mouse resting on it shows the card large.
 */
import type { CardId } from "@mc/content";
import type { InstanceId } from "@mc/engine";
import Phaser from "phaser";
import { artFor, artLanguageNow, type ArtSource } from "../../art/art-source.js";
import { drawArt } from "../../art/card-art.js";
import { isPackArtKey } from "../../art/pack-art.js";
import { PROMO_ART } from "../../art/promo-art.js";
import { addStatIcon, burstIcon, numberIcon } from "../../art/stat-icons/stat-icons.js";
import { t } from "../../i18n/translate.js";
import { appSession } from "../../session.js";
import { accent, font, surface, typeRole } from "../../tokens.js";
import { drawArtWindow } from "../../ui/card-art-crop.js";
import { bindHoldTarget } from "../../ui/hold-target.js";
import { addPressShield } from "../../ui/press-shield.js";
import { cssOf, textStyle } from "../../ui/theme.js";
import { fitText } from "../../ui/widgets.js";
import { hoverSlotOf } from "../../view/card-hover.js";
import { needsFormChoice } from "../../view/change-form-choice.js";
import {
  formBoxLayout,
  formStatPlaces,
  formStatWord,
  type FormBoxLayout,
  type FormSlot,
} from "../../view/form-box-layout.js";
import { formPanels, type FormPanel } from "../../view/form-panels.js";
import { rectsOverlap, type PromptRect, type Rect, type TableSides } from "../../view/layout.js";
import { isSidewaysScan, type ArtWindow } from "../../view/loose-scheme-tiles.js";
import { highestOver } from "../../view/side-panel-layout.js";
import { SCENES } from "../keys.js";
import { drawHeldCard } from "../setup-table/held-card.js";
import { paintYellowBox, YELLOW_TINT } from "../yellow-box.js";
import { addBarCancel, addBarStop } from "./bar-stops.js";
import type { BoardDrawContext } from "./context.js";
import { statIconsHere } from "./printed-stats.js";

/** Where the art is on an identity card, right of its column of stats, and how far down it the face is. */
const UPRIGHT_ART: ArtWindow = { x: 0.225, y: 0.122, width: 0.73, height: 0.45 };
const UPRIGHT_FOCUS = 0;
/** On a fold-out card's wide inside (Archangel), and the part of it round the figure for an upright picture. */
const WIDE_ART: ArtWindow = { x: 0.13, y: 0.17, width: 0.72, height: 0.53 };
const WIDE_FIGURE: ArtWindow = { x: 0.1, y: 0.2, width: 0.6, height: 0.55 };
/** His face, for a portrait too small for the figure. */
const WIDE_FACE: ArtWindow = { x: 0.2, y: 0.42, width: 0.38, height: 0.26 };
const WIDE_FOCUS = 0.75;
/** A promo's art fills its card, with the face near the middle, under the hero's logo (Angel's and Archangel's). */
const PROMO_ART_ROOM: ArtWindow = { x: 0.22, y: 0.12, width: 0.76, height: 0.66 };
const PROMO_WIDE_ART: ArtWindow = { x: 0.13, y: 0.12, width: 0.42, height: 0.62 };
const PROMO_FOCUS = 0.45;

/** The name's outline on a picture, and the edge round each form. */
const NAME_STROKE = 5;
const EDGE = 3;
const FADE = 26;

interface Drawn {
  readonly form: FormPanel;
  readonly slot: FormSlot;
  readonly art: ArtSource | null;
  /** Its texture, once it is in. */
  readonly key: string | null;
  readonly wide: boolean;
}

function askArt(
  ctx: BoardDrawContext,
  form: FormPanel,
): { readonly art: ArtSource | null; readonly asked: string | null } {
  const card = ctx.game?.cardPool[form.cardId as CardId];
  const art = card ? artFor(card, form.face) : null;
  return { art, asked: ctx.art.request(ctx.scene, art) };
}

/**
 * Loads the forms' pictures while the question can still be asked, so that the box opens with them: a wide card
 * (Archangel's) that came in later would move the forms under the player's finger.
 */
export function readyFormBox(ctx: BoardDrawContext): void {
  if (ctx.controller.selection.kind !== "idle") return;
  const sources = ctx.controller.formSourcesFor();
  if (!ctx.game || !needsFormChoice(sources.map((source) => source.entry))) return;
  for (const form of formPanels(ctx.game, sources, artLanguageNow()) ?? []) askArt(ctx, form);
}

/** The open question's forms with their pictures and places. */
export interface FormBoxPlan {
  readonly layout: FormBoxLayout;
  readonly pictures: readonly Omit<Drawn, "slot">[];
}

/** `FormBoxPlan`, or null while the question is not open and where the forms cannot be shown this way. */
export function planFormBox(
  ctx: BoardDrawContext,
  prompt: PromptRect,
  sides: TableSides | undefined,
): FormBoxPlan | null {
  const { scene, game } = ctx;
  const choice = ctx.controller.formChoice();
  const forms = game && choice && formPanels(game, choice.sources, artLanguageNow());
  if (!forms) return null;
  const pictures = forms.map((form) => {
    const { art, asked } = askArt(ctx, form);
    const key = asked && scene.textures.exists(asked) ? asked : null;
    const size = key ? scene.textures.get(key).getSourceImage() : null;
    return { form, art, key, wide: size !== null && isSidewaysScan(size.width, size.height) };
  });
  // A card says no name but the one in its picture, which has to be that form's.
  const { formPicker } = appSession().settings;
  const look = formPicker === "cards" && !forms.every((form) => form.ownPicture) ? "buttons" : formPicker;
  const layout = formBoxLayout(
    look,
    prompt,
    scene.scale.gameSize,
    pictures.map(({ form, wide }) => ({ size: form.size, wide, stats: form.stats.length })),
    sides ? Math.max(highestOver(sides.hero), highestOver(sides.villain)) : 0,
  );
  return layout && { layout, pictures };
}

/** Draws the question as it was planned. */
export function drawFormBox(ctx: BoardDrawContext, { layout, pictures }: FormBoxPlan): void {
  drawGround(ctx, layout);
  pictures.forEach((picture, index) => drawForm(ctx, layout, { ...picture, slot: layout.slots[index]! }));
  addBarCancel(ctx, {
    kind: "secondary",
    type: typeRole.label,
    tint: YELLOW_TINT.outlined,
    label: t("common.cancel"),
    rect: layout.cancel,
    onClick: () => ctx.controller.cancel(),
  });
}

function drawGround(ctx: BoardDrawContext, { box, title, slots }: FormBoxLayout): void {
  const { scene, frame } = ctx;
  // Under everything the box holds: a press between the forms reaches no card below.
  addPressShield(scene, box);
  paintYellowBox(scene.add.graphics(), box);
  frame.promptBox = box;
  // The largest panel stands out over the box.
  frame.promptBoxes.push(box, ...slots.map(({ rect }) => rect));
  frame.promptOverHand = true;
  const words = scene.add
    .text(title.x, title.y, t("board.bar.whichForm"), textStyle(typeRole.barTitle, surface.inkOnHue.hex))
    .setLetterSpacing(1);
  fitText(words, title.width, typeRole.barTitle.size);
}

function drawForm(ctx: BoardDrawContext, { picker }: FormBoxLayout, drawn: Drawn): void {
  const { scene, art } = ctx;
  const { form, slot, key } = drawn;
  const { rect } = slot;
  if (picker === "cards") {
    drawHeldCard(scene, art, rect, { art: drawn.art, name: form.name }, null);
  } else {
    const onInk = picker === "panels";
    const ground = scene.add.graphics();
    ground.fillStyle(surface.inkOnHue.hex, 1);
    ground.fillRect(rect.x - EDGE, rect.y - EDGE, rect.width + EDGE * 2, rect.height + EDGE * 2);
    ground.fillStyle(onInk ? surface.paperOnInk.hex : surface.inkOnHue.hex, 1);
    ground.fillRect(rect.x, rect.y, rect.width, rect.height);
    ground.fillStyle(onInk ? surface.inkOnHue.hex : surface.paperOnInk.hex, 1);
    ground.fillRect(rect.x + 2, rect.y + 2, rect.width - 4, rect.height - 4);
    const inside = insetIn(slot.picture, rect);
    if (key) drawFormArt(scene, drawn, key, inside, onInk);
    if (onInk && slot.name && rectsOverlap(slot.name, inside)) fadeFoot(scene, inside);
    drawName(scene, form, slot, onInk);
    drawStats(ctx, form, slot, onInk);
  }
  pressForm(ctx, drawn);
}

/** `picture` within `rect`'s edge. */
function insetIn(picture: Rect, rect: Rect): Rect {
  const x = Math.max(picture.x, rect.x + 2);
  const y = Math.max(picture.y, rect.y + 2);
  return {
    x,
    y,
    width: Math.min(picture.x + picture.width, rect.x + rect.width - 2) - x,
    height: Math.min(picture.y + picture.height, rect.y + rect.height - 2) - y,
  };
}

function drawFormArt(scene: Phaser.Scene, { art, wide }: Drawn, key: string, at: Rect, large: boolean): void {
  // A pack's own card has no printed template to go by.
  if (isPackArtKey(key)) drawArt(scene, key, at, { fit: "cover", focusY: 0.2 });
  else if (PROMO_ART.some((promo) => promo.key === art?.key))
    drawArtWindow(scene, key, wide ? PROMO_WIDE_ART : PROMO_ART_ROOM, at, PROMO_FOCUS);
  else if (!wide) drawArtWindow(scene, key, UPRIGHT_ART, at, UPRIGHT_FOCUS);
  else {
    const window = !large ? WIDE_FACE : at.width < at.height * 1.5 ? WIDE_FIGURE : WIDE_ART;
    drawArtWindow(scene, key, window, at, WIDE_FOCUS);
  }
}

/** The art goes into the ground under the name. The Canvas renderer has no gradients: the name's outline does there. */
function fadeFoot(scene: Phaser.Scene, at: Rect): void {
  if (scene.sys.renderer.type !== Phaser.WEBGL) return;
  const ink = surface.inkOnHue.hex;
  scene.add
    .graphics()
    .fillGradientStyle(ink, ink, ink, ink, 0, 0, 1, 1)
    .fillRect(at.x, at.y + at.height - FADE, at.width, FADE);
}

function drawName(scene: Phaser.Scene, form: FormPanel, { name }: FormSlot, onInk: boolean): void {
  if (!name) return;
  const color = onInk ? surface.paperOnInk.hex : surface.inkOnHue.hex;
  const role = { ...typeRole.barTitle, family: font.display, size: Math.round(name.height) };
  const words = scene.add.text(name.x, 0, form.name.toUpperCase(), textStyle(role, color)).setLetterSpacing(1);
  if (onInk) words.setStroke(cssOf(surface.inkOnHue.hex), NAME_STROKE);
  fitText(words, name.width, role.size);
  words.setY(name.y + (name.height - words.height) / 2);
}

/** The printed stats in their bursts, as the hero's basic buttons have them, and the hand size after them. */
function drawStats(ctx: BoardDrawContext, form: FormPanel, { stats }: FormSlot, onInk: boolean): void {
  if (!stats) return;
  const { scene } = ctx;
  const { y, icon } = stats;
  const places = formStatPlaces(stats);
  const color = onInk ? surface.paperOnInk.hex : surface.inkOnHue.hex;
  const put = (words: string, middle: number, top: number, size: number): void => {
    const role = { ...typeRole.barTitle, size, letterSpacing: 0 };
    scene.add.text(middle, top, words, textStyle(role, color)).setOrigin(0.5, 0);
  };
  const say = (word: string, middle: number): void => {
    const role = { ...typeRole.label, size: formStatWord(icon), letterSpacing: 0.2 };
    const text = scene.add.text(middle, places.words, word, textStyle(role, color)).setOrigin(0.5, 0);
    if (onInk) text.setStroke(cssOf(surface.inkOnHue.hex), 3);
  };
  const pictured = statIconsHere(ctx);
  for (const [index, { stat, value, star }] of form.stats.entries()) {
    const x = places.burst(index);
    const number = pictured ? numberIcon(String(value), star) : null;
    // A pack's starred number past 9 has no picture with its star.
    if (number && number.star === star) {
      for (const frame of [burstIcon(stat), number.frame]) {
        const image = addStatIcon(scene, frame);
        image.setPosition(x, y).setScale(icon / image.width);
      }
    } else put(`${value}${star ? "★" : ""}`, x + icon / 2, y, Math.round(icon * 0.6));
    say(t(`cardIcons.stat.${stat}`), x + icon / 2);
  }
  const middle = places.hand(form.stats.length);
  put(String(form.handSize), middle, y + icon * 0.04, Math.round(icon * 0.6));
  say(t("board.form.hand"), middle);
}

function pressForm(ctx: BoardDrawContext, { form, slot: { rect } }: Drawn): void {
  const { scene, controller, frame } = ctx;
  const { cardId, face } = form;
  const choose = (): void => controller.chooseForm(form.source);
  const read = (): void => {
    if (scene.scene.isActive(SCENES.inspect)) return;
    scene.scene.launch(SCENES.inspect, { card: { cardId: cardId as CardId, face } });
    scene.scene.bringToTop(SCENES.inspect);
  };
  const edge = scene.add.graphics().setVisible(false);
  edge.lineStyle(4, accent.heroRed.hex, 1).strokeRect(rect.x, rect.y, rect.width, rect.height);
  const where = `form-${"index" in face ? face.index : face.kind}`;
  const zone = scene.add
    .zone(rect.x, rect.y, rect.width, rect.height)
    .setOrigin(0, 0)
    .setInteractive({ useHandCursor: true });
  zone.on("pointerover", (pointer: Phaser.Input.Pointer) => edge.setVisible(!pointer.wasTouch));
  zone.on("pointerout", () => edge.setVisible(false));
  bindHoldTarget(scene, zone, { key: `form-box:${where}`, onTap: choose, onInspect: read });
  addBarStop(ctx, rect, choose, {
    inspect: read,
    zoom: { id: cardId as InstanceId, plain: { face } },
    key: where,
  });
  frame.cardHovers.set(hoverSlotOf(cardId, where), { ...rect, cardId, face });
}
