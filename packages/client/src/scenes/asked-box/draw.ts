/**
 * The yellow box that asks beside the asking card (#659): the card's picture and name at its head, what is asked, and
 * the answers as buttons. It draws what `view/asked-box.ts` says, where `view/asked-box-layout.ts` puts it; the
 * decision sheet (`scenes/choice.ts`) keeps the picks, the focus route and the sending.
 *
 * The title and its buttons stay put; what is said and the answers scroll under them where the box cannot hold all.
 */

import type Phaser from "phaser";
import { hit, surface, typeRole } from "../../tokens.js";
import type { InstanceId } from "@mc/engine";
import { cardArt } from "../../art/card-art.js";
import { noteHoverCard } from "../../ui/card-hover-preview.js";
import { addPressShield } from "../../ui/press-shield.js";
import { McScrollRegion } from "../../ui/scroll-region.js";
import { bindHoldTarget } from "../../ui/hold-target.js";
import { textStyle } from "../../ui/theme.js";
import { fitWrapped, label, McButton } from "../../ui/widgets.js";
import type { Rect } from "../../view/layout.js";
import type { VariableListScroll } from "../../view/variable-list-scroll.js";
import type { AskedBox, BoxRow } from "../../view/asked-box.js";
import {
  ASKED_GAP,
  ASKED_PAD,
  askedBoxRect,
  askedFoot,
  askedFrame,
  type AskedAnchor,
} from "../../view/asked-box-layout.js";
import type { ChoiceSourcePanel } from "../../view/choice-source-panel.js";
import type { ReportNumberEntry } from "../../view/report-fact-entry.js";
import { reportStepperHeight } from "../../view/report-stepper-layout.js";
import { paintYellowBox, YELLOW_TINT } from "../yellow-box.js";
import { drawHeldCard } from "../setup-table/held-card.js";
import { paintAsker } from "./asker.js";

/** A button at the foot of the box, or the small one beside its title. */
export interface AskedButton {
  readonly label: string;
  readonly enabled?: boolean;
  readonly reason?: string;
  readonly onClick: () => void;
}

export interface AskedDrawInput {
  readonly scene: Phaser.Scene;
  readonly box: AskedBox;
  readonly anchor: AskedAnchor;
  readonly selected: readonly string[];
  readonly scroll: VariableListScroll;
  readonly press: (optionId: string) => void;
  /** Draws the number stepper at `area` and returns what it drew; its stops are its own. */
  readonly stepper: (area: Rect, entry: ReportNumberEntry) => Phaser.GameObjects.GameObject[];
  readonly inspect: (card: ChoiceSourcePanel) => void;
  /** The forward button, filled red. */
  readonly primary: AskedButton | null;
  readonly decline: AskedButton | null;
  readonly back: AskedButton | null;
  readonly peek: AskedButton;
  readonly onScroll: () => void;
  /** Room each answer's words leave at their right end for the pad's pick glyph; 0 with none. */
  readonly glyphRoom: number;
  /** The printed card behind `id`, for a second picture of the same card. */
  readonly cardIdOf: (id: InstanceId) => string | undefined;
}

export interface AskedDrawn {
  readonly rect: Rect;
  readonly buttons: readonly McButton[];
  readonly primary: McButton | null;
  readonly decline: McButton | null;
  readonly back: McButton | null;
  readonly peek: McButton;
  /** Where the asking card's picture lies; null with no card. */
  readonly asker: Rect | null;
  /** The asking card's picture moves with the answers. */
  readonly askerScrolls: boolean;
  /** Each answer's button, with its row in the scrolling part. */
  readonly options: readonly { readonly optionId: string; readonly rect: Rect; readonly row: number }[];
  /** How far down the stepper moved once the box had its height. */
  readonly numberOffset: number;
  readonly region: McScrollRegion | null;
  /** Cards whose pictures move with the scrolling part. */
  readonly scrolledCards: readonly InstanceId[];
  /** Further pictures of a card already noted: the popover knows each by its place (`noteHoverCard` keeps one). */
  readonly spareCards: readonly { readonly cardId: string; readonly rect: Rect }[];
}

const ink = surface.inkOnHue.hex;
const THUMB = { width: 40, height: 56 } as const;
/** The least a title keeps beside its buttons before they take a row of their own. */
const LEAST_TITLE = 150;
const PEEK_WIDTH = 96;
const BUTTON = { least: 88, most: 200, pad: 28 } as const;
const lineStyle = () => textStyle({ ...typeRole.body, size: 13, weight: 700 }, ink);
const noteStyle = () => textStyle({ ...typeRole.body, size: 12 }, ink);
const labelStyle = () => textStyle({ ...typeRole.rowTitle, size: 14 }, ink);

export function drawAskedBox(input: AskedDrawInput): AskedDrawn {
  const { scene, box, anchor, selected, scroll } = input;
  const frame = askedFrame(anchor, scene.scale.gameSize);
  const art = cardArt(scene);
  const shield = addPressShield(scene, { x: frame.x, y: frame.bottom - 1, width: frame.width, height: 1 });
  const ground = scene.add.graphics();

  const buttons: McButton[] = [];
  const made = (button: McButton): McButton => {
    buttons.push(button);
    return button;
  };

  const picture = box.asker ? frame.picture : null;
  /** The picture stands in a column of its own beside everything else, and stays with the title. */
  const column = frame.column && picture !== null;
  const left = frame.x + ASKED_PAD;
  const right = frame.x + frame.width - ASKED_PAD;
  const textX = left + (column ? picture.width + ASKED_PAD : 0);
  const textWidth = right - textX;

  // A short screen has no height for a row of buttons at the foot: they stand beside the title.
  const asked = [input.primary, input.decline, input.back].filter((button) => button !== null);
  const foot = frame.short ? [] : asked;
  const headed = frame.short ? asked : [];
  const widthOf = (button: AskedButton): number => {
    const words = label(scene, 0, 0, button.label, typeRole.label, ink);
    const wanted = Math.ceil(words.width) + BUTTON.pad;
    words.destroy();
    return Math.min(BUTTON.most, Math.max(BUTTON.least, wanted));
  };
  const headWidths = [...headed.map(widthOf), PEEK_WIDTH];
  const headRow = headWidths.reduce((sum, width) => sum + width, 0) + ASKED_GAP * (headWidths.length - 1);
  const ownRow = textWidth - headRow - ASKED_GAP < LEAST_TITLE;

  // The title and the scrolling part are drawn from 0 down and moved into place once the box's height is known.
  const title = scene.add.text(textX, 0, box.title, textStyle(typeRole.barTitle, ink)).setLetterSpacing(0.6);
  fitWrapped(title, ownRow ? textWidth : textWidth - headRow - ASKED_GAP, frame.short ? 2 : 3, typeRole.barTitle.size);
  const buttonHeight = frame.short ? hit.target : hit.target - ASKED_PAD;
  const headTop = ownRow ? title.height + 4 : 0;
  const header = (ownRow ? headTop + buttonHeight : Math.max(title.height, buttonHeight)) + 4;

  const parts: Phaser.GameObjects.GameObject[] = [];
  const movers: ((top: number) => void)[] = [];
  const scrolledCards: InstanceId[] = [];
  const spare: { cardId: string; rect: Rect }[] = [];
  const noted = new Set<InstanceId>();
  /** Notes `card`'s picture at `slot`, in the scrolling part, for the popover. */
  const hover = (card: InstanceId, slot: Rect): void => {
    const again = noted.has(card);
    noted.add(card);
    if (!again) scrolledCards.push(card);
    movers.push((offset) => {
      const rect = { ...slot, y: slot.y + offset };
      const cardId = again ? input.cardIdOf(card) : undefined;
      if (!again) noteHoverCard(scene, card, rect);
      else if (cardId) spare.push({ cardId, rect });
    });
  };

  // Under a phone's title the picture stands beside the words; the answers run the box's whole width.
  const lineX = textX + (!column && picture ? picture.width + ASKED_PAD : 0);
  let y = 0;
  const said = frame.short && box.lines.length > 0 ? [box.lines.join("  ·  ")] : box.lines;
  for (const words of said) {
    const line = scene.add.text(lineX, y, words, lineStyle()).setWordWrapWidth(right - lineX, true);
    parts.push(line);
    y += line.height + 3;
  }
  let top = Math.max(y, !column && picture ? picture.height : 0) + ASKED_GAP;
  const rowX = textX;
  const rowWidth = textWidth;

  const rows: { row: BoxRow; rect: Rect; index: number }[] = [];
  const heights: number[] = [top];
  let index = 0;
  let number: Rect | null = null;
  if (box.number) {
    // A short screen keeps the table in view: the steps and the quick numbers share one row.
    const height = frame.short ? hit.primary : reportStepperHeight(rowWidth, box.number.quickPicks.length);
    number = { x: rowX, y: top, width: rowWidth, height };
    parts.push(...input.stepper(number, box.number));
    heights.push(number.height + ASKED_GAP);
    top += number.height + ASKED_GAP;
  }
  for (const row of box.rows) {
    index += 1;
    const card = row.kind === "option" ? row.card : null;
    const lead = card ? THUMB.width + 8 : 0;
    const order = row.kind === "option" ? selected.indexOf(row.optionId) : -1;
    const picked = order >= 0;
    const mark = picked && !box.direct ? (box.rows.length > 1 ? `${order + 1}. ` : "✓ ") : "";
    const times = row.kind === "option" && row.copies ? `  ×${row.copies}` : "";
    const words = [
      { text: `${mark}${row.label}${times}`, style: labelStyle() },
      ...(row.kind === "barred" ? [row.why] : row.notes).map((text) => ({ text, style: noteStyle() })),
    ];
    const wrap = rowWidth - lead - 16 - (row.kind === "option" ? input.glyphRoom : 0);
    const texts = words.map(({ text, style }) => scene.add.text(0, 0, text, style).setWordWrapWidth(wrap, true));
    const tall = texts.reduce((sum, text) => sum + text.height + 2, -2);
    const height = Math.max(hit.target, tall + 14, card ? THUMB.height + 10 : 0);
    const rect: Rect = { x: rowX, y: top, width: rowWidth, height };
    const g = scene.add.graphics();
    const paint = (over: boolean): void => {
      g.clear();
      const fill = row.kind === "barred" ? YELLOW_TINT.outlined.fill : YELLOW_TINT.paper.fill;
      g.fillStyle(over ? surface.card.hex : fill, 1).fillRect(rect.x, rect.y, rect.width, rect.height);
      const edge = picked && !box.direct ? 4 : 2;
      g.lineStyle(edge, ink, row.kind === "barred" ? 0.45 : 1).strokeRect(
        rect.x + edge / 2,
        rect.y + edge / 2,
        rect.width - edge,
        rect.height - edge,
      );
    };
    paint(false);
    parts.push(g);
    const button = made(
      new McButton(scene, {
        kind: "secondary",
        bare: true,
        label: "",
        type: typeRole.label,
        rect,
        ...(row.kind === "barred" ? { enabled: false, reason: row.why } : {}),
        onHover: (over) => row.kind === "option" && paint(over),
        onClick: () => row.kind === "option" && input.press(row.optionId),
      }),
    );
    parts.push(button.container);
    let at = rect.y + (height - tall) / 2;
    for (const text of texts) {
      text.setPosition(rect.x + 8 + lead, at);
      if (row.kind === "barred") text.setAlpha(0.7);
      at += text.height + 2;
      scene.children.bringToTop(text);
      parts.push(text);
    }
    if (card) {
      const slot: Rect = { x: rect.x + 5, y: rect.y + (height - THUMB.height) / 2, ...THUMB };
      const from = scene.children.list.length;
      drawHeldCard(scene, art, slot, card, null);
      parts.push(...scene.children.list.slice(from));
      const zone = scene.add.zone(slot.x, slot.y, slot.width, slot.height).setOrigin(0, 0).setInteractive();
      // As on the sheet: a press on the picture answers, a hold reads the card, and a swipe does neither.
      bindHoldTarget(scene, zone, {
        key: `asked-card:${row.kind === "option" ? row.optionId : index}`,
        onTap: () => (row.kind === "option" ? input.press(row.optionId) : input.inspect(card)),
        onInspect: () => input.inspect(card),
      });
      parts.push(zone);
      hover(card.instanceId, slot);
    }
    rows.push({ row, rect, index });
    heights.push(height + ASKED_GAP);
    top += height + ASKED_GAP;
  }

  let askerRect: Rect | null = null;
  const asker = box.asker;
  const askerParts: Phaser.GameObjects.GameObject[] = [];
  if (asker && picture) {
    const slot: Rect = { x: left, y: 0, ...picture };
    askerParts.push(...paintAsker(scene, art, slot, asker, () => input.inspect(asker), "asked-box:asker"));
    askerRect = slot;
    if (!column) {
      parts.push(...askerParts);
      hover(asker.instanceId, slot);
    }
  }
  const rowsEnd = number || box.rows.length > 0 ? top - ASKED_GAP : top - ASKED_GAP * 2;
  const content = Math.max(rowsEnd, column && picture ? picture.height - header : 0, 0);

  const placed = askedFoot(frame.x, frame.width, foot.length);
  const { rect, scroll: inside } = askedBoxRect(frame, header + content, placed.height);
  paintYellowBox(ground, rect, anchor.foot ? 0 : 2);
  if (anchor.foot) ground.fillStyle(ink, 1).fillRect(rect.x, rect.y - 3, rect.width, 3);
  shield.setPosition(rect.x, rect.y).setSize(rect.width, rect.height);
  shield.input?.hitArea.setSize(rect.width, rect.height);

  const move = (objects: readonly Phaser.GameObjects.GameObject[], by: number): void => {
    for (const part of objects) {
      const object = part as unknown as { y: number; setY?: (y: number) => void };
      if (object.setY) object.setY(object.y + by);
      else object.y += by;
    }
  };
  const viewport: Rect = {
    x: column ? textX - 2 : inside.x,
    y: inside.y + header,
    width: column ? rect.x + rect.width - textX + 2 : inside.width,
    height: Math.max(0, inside.height - header),
  };
  title.y += inside.y;
  move(parts, viewport.y);
  for (const note of movers) note(viewport.y);
  if (column && asker) {
    move(askerParts, inside.y);
    askerRect = { ...askerRect!, y: inside.y };
    noteHoverCard(scene, asker.instanceId, askerRect);
  } else if (askerRect) askerRect = { ...askerRect, y: askerRect.y + viewport.y };

  // Peek, and on a short screen the buttons of the foot, at the title's right: they never scroll away.
  let x = right;
  const headButtons: { button: AskedButton; rect: Rect }[] = [];
  for (const [i, button] of [...headed, input.peek].map((entry, at) => [at, entry] as const).reverse()) {
    const width = headWidths[i]!;
    x -= width;
    headButtons.push({ button, rect: { x, y: inside.y + headTop, width, height: buttonHeight } });
    x -= ASKED_GAP;
  }
  const drawn = new Map<AskedButton, McButton>();
  const draw = (button: AskedButton, at: Rect, small: boolean): McButton => {
    const forward = button === input.primary && button.enabled !== false;
    const tint = forward ? YELLOW_TINT.filled : YELLOW_TINT.outlined;
    const built = made(
      new McButton(scene, {
        kind: button === input.primary ? "primary" : "secondary",
        label: button.label,
        type: small ? { ...typeRole.label, size: 10, letterSpacing: 0.6 } : typeRole.label,
        rect: at,
        ...(at.height < hit.target ? { hit: { ...at, y: at.y - ASKED_PAD, height: hit.target } } : {}),
        tint,
        wrap: true,
        wrapFit: true,
        ...(button.enabled === false ? { enabled: false } : {}),
        ...(button.reason ? { reason: button.reason } : {}),
        onClick: button.onClick,
      }),
    );
    drawn.set(button, built);
    return built;
  };
  for (const { button, rect: at } of headButtons.reverse()) draw(button, at, button === input.peek);
  const footTop = rect.y + rect.height - ASKED_PAD - placed.height;
  foot.forEach((button, i) => draw(button, { ...placed.rects[i]!, y: footTop + placed.rects[i]!.y }, false));
  const of = (button: AskedButton | null): McButton | null => (button ? (drawn.get(button) ?? null) : null);

  let region: McScrollRegion | null = null;
  if (content > viewport.height + 1) {
    region = new McScrollRegion(scene, {
      rect: viewport,
      heights,
      scroll,
      clipInteractive: true,
      onScroll: input.onScroll,
    });
    region.content.add(parts);
    region.refresh();
  }

  return {
    rect,
    buttons,
    primary: of(input.primary),
    decline: of(input.decline),
    back: of(input.back),
    peek: of(input.peek)!,
    asker: askerRect,
    askerScrolls: !column,
    options: rows.flatMap(({ row, rect: at, index: rowIndex }) =>
      row.kind === "option" ? [{ optionId: row.optionId, rect: { ...at, y: at.y + viewport.y }, row: rowIndex }] : [],
    ),
    numberOffset: viewport.y,
    region,
    scrolledCards,
    spareCards: spare,
  };
}
