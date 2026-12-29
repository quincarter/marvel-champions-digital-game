/**
 * The yellow box that asks beside the asking card (#659): the card's picture and name at its head, what is asked, and
 * the answers as buttons. It draws what `view/asked-box.ts` says, where `view/asked-box-layout.ts` puts it; the
 * decision sheet (`scenes/choice.ts`) keeps the picks, the focus route and the sending.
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
import { fitWrapped, McButton } from "../../ui/widgets.js";
import { onTap } from "../../ui/tap.js";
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
import { paintYellowBox, YELLOW_TINT } from "../yellow-box.js";
import { drawHeldCard } from "../setup-table/held-card.js";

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
  readonly inspect: (card: ChoiceSourcePanel) => void;
  /** The forward button, filled red. */
  readonly primary: AskedButton | null;
  readonly decline: AskedButton | null;
  readonly back: AskedButton | null;
  readonly peek: AskedButton;
  readonly onScroll: () => void;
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
  /** Each answer's button, with its row in the scrolling part. */
  readonly options: readonly { readonly optionId: string; readonly rect: Rect; readonly row: number }[];
  readonly region: McScrollRegion | null;
  /** Cards whose pictures move with the scrolling part. */
  readonly scrolledCards: readonly InstanceId[];
}

const ink = surface.inkOnHue.hex;
const THUMB = { width: 40, height: 56 } as const;
const lineStyle = () => textStyle({ ...typeRole.body, size: 13, weight: 700 }, ink);
const noteStyle = () => textStyle({ ...typeRole.body, size: 12 }, ink);
const labelStyle = () => textStyle({ ...typeRole.rowTitle, size: 14 }, ink);

function clampLines(text: Phaser.GameObjects.Text, most: number): void {
  const lines = text.getWrappedText(text.text);
  if (lines.length > most)
    text.setText([...lines.slice(0, most - 1), `${lines[most - 1]!.replace(/[\s,.:;]+$/, "")}…`]);
}

export function drawAskedBox(input: AskedDrawInput): AskedDrawn {
  const { scene, box, anchor, selected, scroll } = input;
  const frame = askedFrame(anchor, scene.scale.gameSize);
  const inner = frame.width - ASKED_PAD * 2;
  const art = cardArt(scene);
  const shield = addPressShield(scene, { x: frame.x, y: frame.bottom - 1, width: frame.width, height: 1 });
  const ground = scene.add.graphics();

  const buttons: McButton[] = [];
  const made = (button: McButton): McButton => {
    buttons.push(button);
    return button;
  };

  // The scrolling part is drawn from 0 down and moved to its place once the box's height is known.
  const parts: Phaser.GameObjects.GameObject[] = [];
  const movers: ((top: number) => void)[] = [];
  const picture = box.asker ? frame.picture : null;
  const beside = picture ? picture.width + ASKED_PAD : 0;
  const textX = frame.x + ASKED_PAD + (picture ? beside : 0);
  const textWidth = inner - beside;
  const column = frame.column && picture !== null;

  const peekWidth = 96;
  const title = scene.add.text(textX, 0, box.title, textStyle(typeRole.barTitle, ink)).setLetterSpacing(0.6);
  fitWrapped(title, textWidth - peekWidth - ASKED_GAP, 3, typeRole.barTitle.size);
  parts.push(title);
  let y = Math.max(title.height, hit.target - ASKED_PAD) + 4;
  for (const words of box.lines) {
    const line = scene.add.text(textX, y, words, lineStyle()).setWordWrapWidth(textWidth, true);
    // The card's printed words are cut short: the whole card is read from its picture.
    if (words === box.words) clampLines(line, anchor.foot ? 2 : 3);
    parts.push(line);
    y += line.height + 3;
  }
  // Beside the picture the answers may start where the words end; under it they run the box's whole width.
  let top = column ? y + ASKED_GAP : Math.max(y, picture ? picture.height : 0) + ASKED_GAP;
  const rowX = column ? textX : frame.x + ASKED_PAD;
  const rowWidth = column ? textWidth : inner;

  const rows: { row: BoxRow; rect: Rect; index: number }[] = [];
  const heights: number[] = [top];
  const scrolledCards: InstanceId[] = [];
  let index = 0;
  for (const row of box.rows) {
    index += 1;
    const card = row.kind === "option" ? row.card : null;
    const lead = card ? THUMB.width + 8 : 0;
    const order = row.kind === "option" ? selected.indexOf(row.optionId) : -1;
    const picked = order >= 0;
    const mark = picked && !box.direct ? (box.rows.length > 1 ? `${order + 1}. ` : "✓ ") : "";
    const words = [
      { text: `${mark}${row.label}`, style: labelStyle() },
      ...(row.kind === "barred" ? [row.why] : row.notes).map((text) => ({ text, style: noteStyle() })),
    ];
    const texts = words.map(({ text, style }) =>
      scene.add.text(0, 0, text, style).setWordWrapWidth(rowWidth - lead - 16, true),
    );
    const said = texts.reduce((sum, text) => sum + text.height + 2, -2);
    const height = Math.max(hit.target, said + 14, card ? THUMB.height + 10 : 0);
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
    let at = rect.y + (height - said) / 2;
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
      // A press on the picture reads the card; a swipe over it reads nothing.
      bindHoldTarget(scene, zone, {
        key: `asked-card:${row.kind === "option" ? row.optionId : index}`,
        onTap: () => input.inspect(card),
        onInspect: () => input.inspect(card),
      });
      parts.push(zone);
      scrolledCards.push(card.instanceId);
      movers.push((offset) => noteHoverCard(scene, card.instanceId, { ...slot, y: slot.y + offset }));
    }
    rows.push({ row, rect, index });
    heights.push(height + ASKED_GAP);
    top += height + ASKED_GAP;
  }

  let askerRect: Rect | null = null;
  const asker = box.asker;
  if (asker && picture) {
    const slot: Rect = { x: frame.x + ASKED_PAD, y: 0, ...picture };
    const from = scene.children.list.length;
    drawHeldCard(scene, art, slot, asker, null);
    parts.push(...scene.children.list.slice(from));
    const zone = scene.add.zone(slot.x, slot.y, slot.width, slot.height).setOrigin(0, 0).setInteractive();
    onTap(zone, () => input.inspect(asker), "asked-box:asker");
    parts.push(zone);
    askerRect = slot;
    scrolledCards.push(asker.instanceId);
    movers.push((offset) => noteHoverCard(scene, asker.instanceId, { ...slot, y: slot.y + offset }));
  }
  const content = Math.max(top - ASKED_GAP, picture ? picture.height : 0);

  const foot = [input.primary, input.decline, input.back].filter((button) => button !== null);
  const placed = askedFoot(frame.x, frame.width, foot.length);
  const { rect, scroll: viewport } = askedBoxRect(frame, content, placed.height);
  paintYellowBox(ground, rect, anchor.foot ? 0 : 3);
  if (anchor.foot) ground.fillStyle(ink, 1).fillRect(rect.x, rect.y - 3, rect.width, 3);
  shield.setPosition(rect.x, rect.y).setSize(rect.width, rect.height);
  shield.input?.hitArea.setSize(rect.width, rect.height);

  // Everything of the scrolling part moves down to its place.
  for (const part of parts) {
    const object = part as unknown as { y: number; setY?: (y: number) => void };
    if (object.setY) object.setY(object.y + viewport.y);
    else object.y += viewport.y;
  }
  const shift = (from: Rect): Rect => ({ ...from, y: from.y + viewport.y });
  for (const note of movers) note(viewport.y);

  const peekRect: Rect = {
    x: rect.x + rect.width - ASKED_PAD - peekWidth,
    y: viewport.y,
    width: peekWidth,
    height: hit.target - ASKED_PAD,
  };
  const peek = made(
    new McButton(scene, {
      kind: "secondary",
      label: input.peek.label,
      type: { ...typeRole.label, size: 10, letterSpacing: 0.6 },
      rect: peekRect,
      hit: { ...peekRect, y: peekRect.y - ASKED_PAD, height: hit.target },
      tint: YELLOW_TINT.outlined,
      wrap: true,
      wrapFit: true,
      onClick: input.peek.onClick,
    }),
  );
  parts.push(peek.container);

  const footTop = rect.y + rect.height - ASKED_PAD - placed.height;
  const drawnFoot = foot.map((button, i) => {
    const at = placed.rects[i]!;
    const tint = button === input.primary && button.enabled !== false ? YELLOW_TINT.filled : YELLOW_TINT.outlined;
    return made(
      new McButton(scene, {
        kind: button === input.primary ? "primary" : "secondary",
        label: button.label,
        type: typeRole.label,
        rect: { ...at, y: footTop + at.y },
        tint,
        wrap: true,
        wrapFit: true,
        ...(button.enabled === false ? { enabled: false } : {}),
        ...(button.reason ? { reason: button.reason } : {}),
        onClick: button.onClick,
      }),
    );
  });
  const of = (button: AskedButton | null): McButton | null => (button ? drawnFoot[foot.indexOf(button)]! : null);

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
    peek,
    asker: askerRect ? shift(askerRect) : null,
    options: rows.flatMap(({ row, rect: at, index: rowIndex }) =>
      row.kind === "option" ? [{ optionId: row.optionId, rect: shift(at), row: rowIndex }] : [],
    ),
    region,
    scrolledCards,
  };
}
