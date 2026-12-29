/**
 * A hero's forms in the yellow box: as panels of art, as the cards themselves, or as buttons with a portrait
 * (`Settings.formPicker`). Drawn alike for a change the player presses (`scenes/board/form-box.ts`) and for one a card
 * asks for (`scenes/choice.ts`): who draws it adds the ways out, and says what a press does.
 */
import type { CardId } from "@mc/content";
import type { GameState } from "@mc/engine";
import Phaser from "phaser";
import { artFor, type ArtSource } from "../../art/art-source.js";
import { drawArt, type cardArt } from "../../art/card-art.js";
import { isPackArtKey } from "../../art/pack-art.js";
import { PROMO_ART } from "../../art/promo-art.js";
import { addStatIcon, burstIcon, numberIcon } from "../../art/stat-icons/stat-icons.js";
import type { StatIconFrame } from "../../art/stat-icons/frames.js";
import { t } from "../../i18n/translate.js";
import { appSession } from "../../session.js";
import { accent, font, surface, typeRole } from "../../tokens.js";
import { drawArtWindow } from "../../ui/card-art-crop.js";
import { bindHoldTarget } from "../../ui/hold-target.js";
import { addPressShield } from "../../ui/press-shield.js";
import { cssOf, textStyle } from "../../ui/theme.js";
import { fitText } from "../../ui/widgets.js";
import {
  formBoxLayout,
  formStatPlaces,
  formStatWord,
  type FormBoxLayout,
  type FormSlot,
} from "../../view/form-box-layout.js";
import type { FormPanel } from "../../view/form-panels.js";
import type { FormPicker } from "../../view/form-picker.js";
import { rectsOverlap, type PromptRect, type Rect } from "../../view/layout.js";
import { isSidewaysScan, type ArtWindow } from "../../view/loose-scheme-tiles.js";
import { INLINE_ARM_MS } from "../../view/villain-walkthrough.js";
import { SCENES } from "../keys.js";
import { drawHeldCard } from "../setup-table/held-card.js";
import { paintYellowBox } from "../yellow-box.js";

/** Where the art is on an identity card, right of its column of stats, and how far down it the face is. */
const UPRIGHT_ART: ArtWindow = { x: 0.225, y: 0.122, width: 0.73, height: 0.45 };
const UPRIGHT_FOCUS = 0;
/** On a fold-out card's wide inside (Archangel), and the part of it round the figure for an upright picture. */
const WIDE_ART: ArtWindow = { x: 0.13, y: 0.17, width: 0.72, height: 0.53 };
const WIDE_FIGURE: ArtWindow = { x: 0.1, y: 0.2, width: 0.6, height: 0.55 };
/** His face, for a portrait too small for the figure. */
const WIDE_FACE: ArtWindow = { x: 0.2, y: 0.42, width: 0.38, height: 0.26 };
const WIDE_FOCUS = 0.75;
/** On an upgrade that is a form of its own (Spectrum's), whose art runs the card's width under its name. */
const UPGRADE_ART: ArtWindow = { x: 0.2, y: 0.13, width: 0.75, height: 0.42 };
const UPGRADE_FOCUS = 0.3;
/** A promo's art fills its card, with the face near the middle, under the hero's logo (Angel's and Archangel's). */
const PROMO_ART_ROOM: ArtWindow = { x: 0.22, y: 0.12, width: 0.76, height: 0.66 };
const PROMO_WIDE_ART: ArtWindow = { x: 0.13, y: 0.12, width: 0.42, height: 0.62 };
const PROMO_FOCUS = 0.45;

/** The name's outline on a picture, and the edge round each form. */
const NAME_STROKE = 5;
const EDGE = 3;
const FADE = 26;

const signed = (value: number): string => (value < 0 ? String(value) : `+${value}`);

export interface FormBoxTable {
  readonly scene: Phaser.Scene;
  readonly art: ReturnType<typeof cardArt>;
  /** The stat icons' pictures are in. */
  readonly icons: boolean;
}

interface Pictured<Form extends FormPanel> {
  readonly form: Form;
  readonly art: ArtSource | null;
  /** Its texture, once it is in. */
  readonly key: string | null;
  readonly wide: boolean;
}
type Drawn = Pictured<FormPanel> & { readonly slot: FormSlot };

/** The forms asked of, with their pictures and places. */
export interface FormBoxPlan<Form extends FormPanel = FormPanel> {
  readonly question: object;
  readonly layout: FormBoxLayout;
  readonly note: string | null;
  readonly pictures: readonly Pictured<Form>[];
}

/** The form's picture, and its texture's key once it has been asked for. */
export function askFormArt(
  { scene, art }: Pick<FormBoxTable, "scene" | "art">,
  game: GameState,
  form: FormPanel,
): { readonly art: ArtSource | null; readonly asked: string | null } {
  const card = game.cardPool[form.cardId as CardId];
  const source = card ? artFor(card, form.face) : null;
  return { art: source, asked: art.request(scene, source) };
}

/** Where the box stands: the place the table asks at, what it may not reach over, and its buttons beside the forms. */
export interface FormBoxPlace {
  /** The question being asked: the same object for as long as it is open, a new one each time. */
  readonly question: object;
  readonly prompt: PromptRect;
  readonly highest: number;
  readonly outs: number;
  /** Whose question it is, where that has to be said. */
  readonly note?: string | null;
}

/** `FormBoxPlan`, or null where the forms cannot be shown this way. */
export function planForms<Form extends FormPanel>(
  table: Pick<FormBoxTable, "scene" | "art">,
  game: GameState,
  forms: readonly Form[],
  { question, prompt, highest, outs, note = null }: FormBoxPlace,
): FormBoxPlan<Form> | null {
  const { scene } = table;
  const pictures = forms.map((form) => {
    const { art, asked } = askFormArt(table, game, form);
    const key = asked && scene.textures.exists(asked) ? asked : null;
    const size = key ? scene.textures.get(key).getSourceImage() : null;
    return { form, art, key, wide: size !== null && isSidewaysScan(size.width, size.height) };
  });
  // A card says no name but the one in its picture, which has to be that form's.
  const { formPicker } = appSession().settings;
  const look = formPicker === "cards" && !forms.every((form) => form.ownPicture) ? "buttons" : formPicker;
  const shapes = pictures.map(({ form, wide }) => ({
    size: form.size,
    wide,
    stats: form.stats.length,
    hand: form.handSize !== null,
  }));
  const layout = formBoxLayout(look, prompt, scene.scale.gameSize, shapes, highest, outs, note !== null);
  return layout && { question, layout, note, pictures };
}

/** What a form answers: a press takes it, a hold or a right-click reads its card. */
export interface FormPress<Form extends FormPanel> {
  choose(form: Form): void;
  /** Called with each form's place once it is drawn, to make it a stop of the keys, the pad and the card popover. */
  placed(form: Form, rect: Rect, read: () => void): void;
}

/** Opens a form's card to be read. */
export function readForm(scene: Phaser.Scene, { cardId, face }: FormPanel): void {
  if (scene.scene.isActive(SCENES.inspect)) return;
  scene.scene.launch(SCENES.inspect, { card: { cardId: cardId as CardId, face } });
  scene.scene.bringToTop(SCENES.inspect);
}

/** Where each question's forms were last drawn, and when they last moved under the player. */
const drawnAt = new WeakMap<object, { readonly slots: string; readonly moved: number }>();

/**
 * Whether the forms have stood where they are for a moment. A wide card that comes in late (Archangel's) moves them, and
 * no press meant for one may take the other.
 */
function settledForms({ question, layout }: FormBoxPlan): () => boolean {
  const slots = JSON.stringify(layout.slots.map(({ rect }) => rect));
  const last = drawnAt.get(question);
  const moved = !last ? 0 : last.slots === slots ? last.moved : Date.now();
  drawnAt.set(question, { slots, moved });
  return () => Date.now() - moved >= INLINE_ARM_MS;
}

/** Draws the box, its title and the forms. */
export function drawForms<Form extends FormPanel>(
  table: FormBoxTable,
  plan: FormBoxPlan<Form>,
  press: FormPress<Form>,
): void {
  const { scene } = table;
  const { layout, note, pictures } = plan;
  const settled = settledForms(plan);
  const choose = (form: Form): void => void (settled() && press.choose(form));
  const { box, title, slots, picker } = layout;
  // Under everything the box holds: a press between the forms reaches no card below.
  addPressShield(scene, box);
  paintYellowBox(scene.add.graphics(), box);
  const words = scene.add
    .text(title.x, title.y, t("board.bar.whichForm"), textStyle(typeRole.barTitle, surface.inkOnHue.hex))
    .setLetterSpacing(1);
  fitText(words, title.width, typeRole.barTitle.size);
  if (note && layout.note) drawNote(scene, note, layout.note);
  pictures.forEach((picture, index) => {
    const slot = slots[index]!;
    drawForm(table, picker, { ...picture, slot });
    pressForm(scene, picture.form, slot.rect, { ...press, choose });
  });
}

/** The line over the box, on a plate as wide as its words. */
function drawNote(scene: Phaser.Scene, note: string, at: Rect): void {
  const plate = scene.add.graphics();
  const words = scene.add.text(at.x + 10, 0, note.toUpperCase(), textStyle(typeRole.label, surface.paperOnInk.hex));
  fitText(words, at.width - 20, typeRole.label.size);
  words.setY(at.y + (at.height - words.height) / 2);
  plate.fillStyle(surface.inkOnHue.hex, 1).fillRect(at.x, at.y, words.width + 20, at.height);
}

function pressForm<Form extends FormPanel>(scene: Phaser.Scene, form: Form, rect: Rect, press: FormPress<Form>): void {
  const read = (): void => readForm(scene, form);
  const edge = scene.add.graphics().setVisible(false);
  edge.lineStyle(4, accent.heroRed.hex, 1).strokeRect(rect.x, rect.y, rect.width, rect.height);
  const zone = scene.add
    .zone(rect.x, rect.y, rect.width, rect.height)
    .setOrigin(0, 0)
    .setInteractive({ useHandCursor: true });
  zone.on("pointerover", (pointer: Phaser.Input.Pointer) => edge.setVisible(!pointer.wasTouch));
  zone.on("pointerout", () => edge.setVisible(false));
  bindHoldTarget(scene, zone, { key: `form-box:${form.id}`, onTap: () => press.choose(form), onInspect: read });
  press.placed(form, rect, read);
}

function drawForm({ scene, art, icons }: FormBoxTable, picker: FormPicker, drawn: Drawn): void {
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
    drawStats(scene, icons, form, slot, onInk);
  }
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

function drawFormArt(scene: Phaser.Scene, { form, art, wide }: Drawn, key: string, at: Rect, large: boolean): void {
  // A pack's upright hero card is laid out as the printed ones are; its other cards may be anything.
  if (isPackArtKey(key) && (wide || form.face.kind === "front")) drawArt(scene, key, at, { fit: "cover", focusY: 0.2 });
  else if (PROMO_ART.some((promo) => promo.key === art?.key))
    drawArtWindow(scene, key, wide ? PROMO_WIDE_ART : PROMO_ART_ROOM, at, PROMO_FOCUS);
  else if (form.face.kind === "front") drawArtWindow(scene, key, UPGRADE_ART, at, UPGRADE_FOCUS);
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

/** The stats in their bursts, as the hero's basic buttons have them, and any hand size after them. */
function drawStats(scene: Phaser.Scene, icons: boolean, form: FormPanel, { stats }: FormSlot, onInk: boolean): void {
  if (!stats) return;
  const { y, icon } = stats;
  const places = formStatPlaces(stats);
  const color = onInk ? surface.paperOnInk.hex : surface.inkOnHue.hex;
  const put = (words: string, middle: number, top: number, size: number): Phaser.GameObjects.Text => {
    const role = { ...typeRole.barTitle, size, letterSpacing: 0 };
    return scene.add.text(middle, top, words, textStyle(role, color)).setOrigin(0.5, 0);
  };
  const picture = (frame: StatIconFrame, x: number): void => {
    const image = addStatIcon(scene, frame);
    image.setPosition(x, y).setScale(icon / image.width);
  };
  const say = (word: string, middle: number): void => {
    const role = { ...typeRole.label, size: formStatWord(icon), letterSpacing: 0.2 };
    const text = scene.add.text(middle, places.words, word, textStyle(role, color)).setOrigin(0.5, 0);
    if (onInk) text.setStroke(cssOf(surface.inkOnHue.hex), 3);
  };
  for (const [index, { stat, value, star, added }] of form.stats.entries()) {
    const x = places.burst(index);
    const number = icons && !added ? numberIcon(String(value), star) : null;
    // A pack's starred number past 9 has no picture with its star.
    if (number && number.star === star) {
      picture(burstIcon(stat), x);
      picture(number.frame, x);
    } else if (added && icons) {
      picture(burstIcon(stat), x);
      put(signed(value), x + icon / 2, y + icon * 0.14, Math.round(icon * 0.5))
        .setColor(cssOf(surface.paperOnInk.hex))
        .setStroke(cssOf(surface.inkOnHue.hex), 4);
    } else put(`${added ? signed(value) : value}${star ? "★" : ""}`, x + icon / 2, y, Math.round(icon * 0.6));
    say(t(`cardIcons.stat.${stat}`), x + icon / 2);
  }
  if (form.handSize === null) return;
  const middle = places.hand(form.stats.length);
  put(String(form.handSize), middle, y + icon * 0.04, Math.round(icon * 0.6));
  say(t("board.form.hand"), middle);
}
