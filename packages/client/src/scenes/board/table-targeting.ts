/**
 * A target picked on the table itself (`view/table-targeting.ts`): the rest of the table dims, the target pointed at or
 * focused shows its outcome on the card, and the layout's prompt box asks, says what would happen and holds Cancel.
 * The legal targets' rings are the board's own (`BoardScene#drawTargetRings`), which also calls `place` here, so the
 * dim and the burst follow a row that scrolls.
 */

import type { InstanceId } from "@mc/engine";
import { aimLabelPlace, aimWordsOf, type LabelRoom } from "../../view/drag-aim.js";
import type { PowerKind } from "../../view/attacker-choice.js";
import { accent, surface, typeRole } from "../../tokens.js";
import { textStyle } from "../../ui/theme.js";
import { t } from "../../i18n/translate.js";
import { rectsOverlap, type PromptRect, type Rect } from "../../view/layout.js";
import { spreadBox } from "../../view/prompt-box-layout.js";
import { cutToFit, dimRects, tableTargetWords } from "../../view/table-targeting.js";
import { HeldRoom, panelKey } from "../../view/pending-room.js";
import { appSession } from "../../session.js";
import type { TargetingPanel } from "../../view/targeting-panel.js";
import type { BoardDrawContext } from "./context.js";
import { aimLabelWidth, buildAimLabel, paintAimArrow } from "./drag-aim.js";
import { registerPickGlyph, registerPickMore } from "./pick-hints.js";
import { drawPromptBox, measurePromptBox, type BoxPrompt } from "./prompt-box.js";
import { focusKey } from "./selection.js";

/** How far the light around a legal target reaches: its ring and the health plate hung under it. */
const HOLE_MARGIN = 4;
const DIM_ALPHA = 0.55;
const GLYPH_HEIGHT = 22;
/** Room for the key or button glyph beside "Cancel" in any language; hung over the button it lies on the last line. */
const CANCEL_WIDTH = 144;
const BURST_SPIKES = 12;

export interface TableTargetMarks {
  /** Puts the dim and the burst where the cards are now. */
  place(): void;
  /** Where the arrow's label stands, for what must keep off it; null when there is none. */
  label(): Rect | null;
  /** The target the arrow is on and what it says, for the browser tests; null with no arrow. */
  debug(): object | null;
}

/** By scene: the box's held room, and whether the question under `key` was first put on the table or the panel. */
const asked = new WeakMap<object, { readonly room: HeldRoom; key: string; onTable: boolean }>();

/** Targeting ended: nothing about the last question is kept for the next. */
export const forgetTableTargeting = (scene: object): void => void asked.delete(scene);

/** One question's box, sized once for everything it may have to say, so it does not move under the pointer. */
export interface TableTargetPlan {
  readonly panel: TargetingPanel;
  readonly rect: Rect;
  promptFor(active: InstanceId | null): BoxPrompt;
}

/**
 * The box for `panel`'s question, `box` grown upward as far as `cap` for the tallest thing it says. Null when the
 * question and some card's own answer do not fit under the cap: the panel asks it. A question already on the table stays
 * there, and its box is as tall as its words need, past the cap: the plan's rect is always the box that is drawn, so the
 * sides stand clear of it and a target under it counts as covered.
 */
export function planTableTargeting(
  ctx: BoardDrawContext,
  corner: PromptRect,
  cap: number,
  panel: TargetingPanel,
  question: string,
): TableTargetPlan | null {
  const prompt = (title: string, lines: readonly string[]): BoxPrompt => ({
    title,
    lines: lines.map((text) => ({ text })),
    // The panel's source card: a press reads it in full.
    onTitle: () => ctx.inspect(panel.source.instanceId),
    cancel: { label: t("common.cancel"), onClick: () => ctx.controller.cancel(), width: CANCEL_WIDTH },
  });
  // The box as the layout gives it, or spread over the hand when some answer is taller than that.
  let box: Rect = corner;
  const heightOf = (title: string, lines: readonly string[]): number =>
    measurePromptBox(ctx, box, prompt(title, lines));
  // Answers arriving redraw this: the surface chosen first stands, or the question would jump between the two.
  const key = JSON.stringify([panelKey(panel, appSession().store.state.version), question, box.width, cap]);
  let memo = asked.get(ctx.scene);
  if (!memo) asked.set(ctx.scene, (memo = { room: new HeldRoom(), key: "", onTable: false }));
  const chosen = memo.key === key ? memo.onTable : null;
  if (chosen === false) return null;
  memo.key = key;
  const states = [null, ...panel.options, ...(panel.refusals ?? [])].map((entry) => entry?.instanceId ?? null);
  const tallest = Math.max(
    ...states.map((state) => {
      const words = tableTargetWords(panel, question, state);
      const coming = panel.options.find((option) => option.instanceId === state)?.pendingLines ?? 0;
      return heightOf(words.title, [...words.lines, ...Array<string>(coming).fill(" ")]);
    }),
  );
  box = spreadBox(corner, tallest) ?? corner;
  let height = box.height;
  let pending = false;
  for (const state of states) {
    const words = tableTargetWords(panel, question, state);
    // Blank lines under a card whose outcome is still coming: the box must not grow when it does.
    const coming = panel.options.find((option) => option.instanceId === state)?.pendingLines;
    pending ||= coming !== undefined;
    const lines = [...words.lines, ...Array<string>(coming ?? 0).fill(" ")];
    // What is always said whole (`drawPromptBox` grows to it); why the others cannot be chosen is cut at the cap.
    const whole = heightOf(words.title, lines);
    if (chosen === null && whole > cap) {
      memo.onTable = false;
      return null;
    }
    height = Math.max(height, whole, Math.min(cap, heightOf(words.title, [...lines, ...words.whyNot])));
  }
  memo.onTable = true;
  const failed = panel.options.some((option) => option.unavailable);
  height = memo.room.of(key, height, pending, failed);
  return {
    panel,
    rect: { x: box.x, y: box.y + box.height - height, width: box.width, height },
    promptFor(active) {
      const words = tableTargetWords(panel, question, active);
      const kept = cutToFit(words.whyNot, (lines) => heightOf(words.title, [...words.lines, ...lines]) <= height);
      return prompt(words.title, [...words.lines, ...kept]);
    },
  };
}

const middleOf = (rect: Rect): { x: number; y: number } => ({
  x: rect.x + rect.width / 2,
  y: rect.y + rect.height / 2,
});

export function drawTableTargeting(
  ctx: BoardDrawContext,
  table: Rect,
  plan: TableTargetPlan,
  active: InstanceId | null,
  rectOf: (id: InstanceId) => Rect | undefined,
  /** A basic attack or thwart shows the arrow a drag has (`drag-aim.ts`), from its character to the active target. */
  aimed: { readonly power: PowerKind; readonly room: LabelRoom } | null = null,
): TableTargetMarks {
  const { scene } = ctx;
  const { panel } = plan;
  const dim = scene.add.graphics();
  const burst = scene.add.container(0, 0);
  const words = aimed && active !== null ? aimWordsOf(panel, aimed.power, active) : null;
  const arrow = words ? scene.add.graphics() : null;
  const label = words
    ? buildAimLabel(scene, words.title, words.lines, words.allowed ? words.power : null, aimLabelWidth(table))
    : null;
  // The arrow's label says the number.
  const amount = words ? undefined : panel.options.find((option) => option.instanceId === active)?.burst;
  if (amount !== undefined) {
    const star = scene.add.graphics();
    const points = Array.from({ length: BURST_SPIKES * 2 }, (_, index) => {
      const radius = index % 2 === 0 ? 1 : 0.68;
      const angle = (Math.PI * index) / BURST_SPIKES;
      return { x: Math.sin(angle) * radius * 56, y: -Math.cos(angle) * radius * 40 };
    });
    star.fillStyle(accent.heroRed.hex, 1).fillPoints(points as never, true);
    star.lineStyle(2, surface.ink.hex, 1).strokePoints(points as never, true, true);
    const text = scene.add.text(0, 0, `-${amount}`, textStyle(typeRole.villainTitle, surface.paper.hex)).setOrigin(0.5);
    burst.add([star, text]);
  }

  const { rect } = drawPromptBox(ctx, plan.rect, plan.promptFor(active));
  // A box spread over the hand's caption column takes its Sort button's stop with it.
  const sort = focusKey({ kind: "handSort" });
  const chip = ctx.frame.focusRects.get(sort);
  if (chip && rectsOverlap(chip, rect)) ctx.frame.focusRects.delete(sort);

  for (const option of panel.options) {
    registerPickGlyph(ctx, option.instanceId, GLYPH_HEIGHT, ({ width, height }) => {
      const at = rectOf(option.instanceId);
      return at ? { x: at.x + at.width - width - 6, y: at.y + height / 2 + 6 } : null;
    });
  }
  registerPickMore(ctx, GLYPH_HEIGHT - 4, () => ({ x: rect.x + 12, y: rect.y - 14 }));

  const place = (): void => {
    const lit = panel.options.map((option) => option.instanceId);
    const holes = (aimed ? [...lit, panel.source.instanceId] : lit).flatMap((id) => {
      const at = rectOf(id);
      return at
        ? [
            {
              x: at.x - HOLE_MARGIN,
              y: at.y - HOLE_MARGIN,
              width: at.width + HOLE_MARGIN * 2,
              height: at.height + HOLE_MARGIN * 2,
            },
          ]
        : [];
    });
    dim.clear().fillStyle(surface.ink.hex, DIM_ALPHA);
    for (const part of dimRects(table, [...holes, rect])) dim.fillRect(part.x, part.y, part.width, part.height);
    const at = active === null ? undefined : rectOf(active);
    const from = rectOf(panel.source.instanceId);
    arrow?.setVisible(at !== undefined && from !== undefined);
    label?.box.setVisible(at !== undefined);
    if (at && from && arrow) paintAimArrow(arrow, middleOf(from), middleOf(at), words, table);
    if (at && label && aimed) {
      const place = aimLabelPlace(at, label, aimed.room);
      label.box.setPosition(place.x, place.y);
    }
    burst.setVisible(at !== undefined);
    if (at) {
      const scale = Math.min(1, at.width / 130, at.height / 110);
      burst.setPosition(at.x + at.width / 2, at.y + Math.min(at.height / 2, 80)).setScale(scale);
    }
  };
  place();
  return {
    place,
    label: () =>
      label?.box.visible ? { x: label.box.x, y: label.box.y, width: label.width, height: label.height } : null,
    debug: () => (words && arrow?.visible ? { over: active, title: words.title, lines: words.lines } : null),
  };
}
