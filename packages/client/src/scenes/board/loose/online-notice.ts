/**
 * The title bar's strip for a question or a piece of news (`view/loose-online.ts`): amber with ink words and its buttons
 * on it, dropped into the log's place in 260 ms and lifted out the same way, so the log comes back under it. Under
 * reduced motion it only fades. Depth keeps a strip that grew over the mat above the cards drawn after the bar.
 */

import type Phaser from "phaser";
import { appSession } from "../../../session.js";
import { signal, surface, typeRole, type TypeSpec } from "../../../tokens.js";
import { textStyle } from "../../../ui/theme.js";
import { McButton, clipLine } from "../../../ui/widgets.js";
import type { Rect } from "../../../view/layout.js";
import { noticeLayout, pressArmed, type BarNotice } from "../../../view/loose-online.js";

export const NOTICE_MS = 260;
/** Over the cards and their marks, under the scenes drawn over the board. */
const NOTICE_DEPTH = 950;
const TITLE_TYPE: TypeSpec = { ...typeRole.emphasis, size: 13 };
const DETAIL_TYPE: TypeSpec = { ...typeRole.emphasis, size: 12, weight: 400 };
const BUTTON_TYPE: TypeSpec = { ...typeRole.label, size: 11 };
/** For a strip that would otherwise grow over the table. */
const TIGHT_TITLE_TYPE: TypeSpec = { ...TITLE_TYPE, size: 11 };
const TIGHT_DETAIL_TYPE: TypeSpec = { ...DETAIL_TYPE, size: 10 };

interface Shown {
  notice: BarNotice | null;
  /** When it dropped in, or began to leave (`scene.time.now`). */
  since: number;
  leaving: BarNotice | null;
  leftAt: number;
}

const shown = new WeakMap<Phaser.Scene, Shown>();

export function drawBarNotice(
  scene: Phaser.Scene,
  strip: Rect,
  notice: BarNotice | null,
  buttons: McButton[],
  onRect: (index: number, rect: Rect) => void,
): void {
  const now = scene.time.now;
  let state = shown.get(scene);
  if (!state) {
    state = { notice: null, since: 0, leaving: null, leftAt: 0 };
    shown.set(scene, state);
    // A scene is reused from game to game: the next one starts with a bare bar.
    scene.events.once("shutdown", () => shown.delete(scene));
  }
  if (notice) {
    // A new one drops in; the one it replaces is simply gone from under it.
    if (state.notice?.key !== notice.key) state.since = now;
    state.notice = notice;
    state.leaving = null;
  } else if (state.notice) {
    state.leaving = state.notice;
    state.leftAt = now;
    state.notice = null;
  }
  const leaving = state.leaving !== null && now - state.leftAt < NOTICE_MS;
  const draw = notice ?? (leaving ? state.leaving : null);
  if (!draw) return;

  const from = scene.children.list.length;
  const made: McButton[] = [];
  const measure = (text: string, type: TypeSpec): number => {
    const probe = scene.add.text(0, 0, text, textStyle(type, surface.ink.hex));
    const width = Math.ceil(probe.width);
    probe.destroy();
    return width;
  };
  const widths = draw.actions.map((action) => Math.max(76, measure(action.label.toUpperCase(), BUTTON_TYPE) + 28));
  // With a note under them the words have one line in the larger type; the note is clipped to its own.
  const textWidth = measure(draw.text, TITLE_TYPE) * (draw.detail ? 2 : 1);
  const small = {
    // The note is clipped to its line; only the words have to fit.
    textWidth: measure(draw.text, TIGHT_TITLE_TYPE),
    buttonWidths: draw.actions.map((action) => Math.max(60, measure(action.label.toUpperCase(), BUTTON_TYPE) + 14)),
  };
  // A width says how long the words are, not where they break: a line more than there is room for takes the grown strip.
  const breaksInto = (width: number, type: TypeSpec): number => {
    const probe = scene.add.text(0, 0, draw.text, textStyle(type, surface.ink.hex)).setWordWrapWidth(width, true);
    const lines = probe.getWrappedText().length;
    probe.destroy();
    return lines;
  };
  let laid = noticeLayout(strip, textWidth, widths, small);
  const room = draw.detail && !laid.tight ? 1 : laid.lines;
  if (
    laid.box.height === strip.height &&
    breaksInto(laid.text.width, laid.tight ? TIGHT_TITLE_TYPE : TITLE_TYPE) > room
  )
    laid = noticeLayout(strip, Math.max(textWidth, strip.width * 2), widths);
  const titleType = laid.tight ? TIGHT_TITLE_TYPE : TITLE_TYPE;
  const detailType = laid.tight ? TIGHT_DETAIL_TYPE : DETAIL_TYPE;
  const { box } = laid;
  const g = scene.add.graphics();
  g.fillStyle(signal.caution.hex, 1).fillRect(box.x, box.y, box.width, box.height);
  g.lineStyle(2, surface.ink.hex, 1).strokeRect(box.x + 1, box.y + 1, box.width - 2, box.height - 2);
  // A press on the strip is the strip's: never the log or a card under it.
  scene.add.zone(box.x, box.y, box.width, box.height).setOrigin(0, 0).setName(draw.text).setInteractive();
  const shownAt = state.since;

  const title = scene.add
    .text(laid.text.x, 0, draw.text, textStyle(titleType, surface.ink.hex))
    .setOrigin(0, 0)
    .setWordWrapWidth(laid.text.width, true)
    .setMaxLines(draw.detail && !laid.tight ? Math.max(1, laid.lines - 1) : laid.lines);
  const detail = draw.detail
    ? scene.add.text(laid.text.x, 0, draw.detail, textStyle(detailType, surface.ink.hex)).setOrigin(0, 0)
    : null;
  if (detail) clipLine(detail, laid.text.width);
  const height = title.height + (detail ? detail.height : 0);
  const top = laid.text.y + Math.max(0, (laid.text.height - height) / 2);
  title.setY(Math.round(top));
  detail?.setY(Math.round(top + title.height));

  draw.actions.forEach((action, index) => {
    const rect = laid.buttons[index]!;
    const button = new McButton(scene, {
      kind: action.primary ? "primary" : "secondary",
      label: action.label,
      type: BUTTON_TYPE,
      rect,
      enabled: true,
      onClick: () => {
        if (notice && pressArmed(shownAt, scene.time.now)) action.onPress();
      },
    });
    made.push(button);
    if (notice) onRect(index, rect);
  });
  buttons.push(...made);

  const drawn = scene.children.list.slice(from) as (Phaser.GameObjects.GameObject & {
    y: number;
    setDepth(depth: number): unknown;
    setAlpha?(alpha: number): unknown;
  })[];
  for (const object of drawn) object.setDepth(NOTICE_DEPTH);
  // What is leaving takes no press: a faded or lifted zone would still lie over the log (a zone has no alpha).
  if (!notice) for (const object of drawn) object.disableInteractive();

  const started = notice ? state.since : state.leftAt;
  const progress = Math.min(1, (now - started) / NOTICE_MS);
  if (progress >= 1) return;
  const remaining = NOTICE_MS * (1 - progress);
  // How far up takes it off the top of the screen.
  const rise = box.y + box.height;
  if (appSession().settings.reducedMotion) {
    const fading = drawn.filter((object) => object.setAlpha);
    for (const object of fading) object.setAlpha?.(notice ? progress : 1 - progress);
    scene.tweens.add({ targets: fading, alpha: notice ? 1 : 0, duration: remaining });
    return;
  }
  for (const object of drawn) {
    const rest = object.y;
    object.y = rest - rise * (notice ? 1 - progress : progress);
    scene.tweens.add({ targets: object, y: notice ? rest : rest - rise, duration: remaining, ease: "Cubic.easeOut" });
  }
}
