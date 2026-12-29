/**
 * Pulling a card up out of the hand and letting go over the table to play it (issue #1800): what the card says while it
 * is held, which cards on the table it can be dropped on, and when a release is a play. Pure; whether the card can be
 * played, what it can go on and every reason come from the engine through the board's own models.
 */

import type { InstanceId } from "@mc/engine";
import { t } from "../i18n/translate.js";
import { rectContains } from "./card-hover.js";
import type { Rect } from "./layout.js";
import type { Point } from "./side-panel-layout.js";
import type { TargetingPanel } from "./targeting-panel.js";

export interface PullWords {
  /** False: letting go here plays nothing, and `lines` say why. */
  readonly allowed: boolean;
  readonly title: string;
  readonly lines: readonly string[];
}

export interface HandPull {
  readonly source: InstanceId;
  /** What letting go over the table does. */
  readonly words: PullWords;
  /** The cards it asks about before it is paid for (an upgrade's hosts): dropped on one, that one is picked. */
  readonly targets: ReadonlyMap<InstanceId, PullWords>;
}

/** A card that can be played now; `panel` is its question of where it goes, when it has one. */
export function playablePull(source: InstanceId, name: string, panel: TargetingPanel | null): HandPull {
  const targets = new Map<InstanceId, PullWords>();
  for (const each of panel?.refusals ?? [])
    targets.set(each.instanceId, {
      allowed: false,
      title: t("drag.cantPlayOn", { name: each.name }),
      lines: [each.label],
    });
  for (const each of panel?.options ?? [])
    targets.set(each.instanceId, {
      allowed: true,
      title: t("drag.playOn", { name: each.name }),
      lines: [...each.lines, ...(each.warning ? [`! ${each.warning}`] : [])],
    });
  return { source, words: { allowed: true, title: t("drag.play", { name }), lines: [] }, targets };
}

/** A card with only an Action to use from the hand (Slingshot). */
export const usablePull = (source: InstanceId, name: string): HandPull => ({
  source,
  words: { allowed: true, title: t("drag.use", { name }), lines: [] },
  targets: new Map(),
});

/** A card that cannot be played now, and the engine's reason. */
export const refusedPull = (source: InstanceId, name: string, why: string): HandPull => ({
  source,
  words: { allowed: false, title: t("drag.cantPlay", { name }), lines: [why] },
  targets: new Map(),
});

/** How far a card has to come before letting go plays it: a lifted card's top already stands over the hand. */
export const LEAST_PULL_PX = 48;

/** Whether it has come far enough, to any side, to be dropped on a card: a raised one can already lie over some. */
export const pulledClear = (from: Point, at: Point): boolean =>
  Math.hypot(at.x - from.x, at.y - from.y) >= LEAST_PULL_PX;

/** Whether a card pulled from `from` to `at` is out over the table, clear of the hand it came from. */
export const outOfHand = (from: Point, at: Point, hand: Rect, table: Rect | null): boolean =>
  at.y < hand.y && from.y - at.y >= LEAST_PULL_PX && table !== null && rectContains(table, at.x, at.y);

/** A held card's size over `target`, against its size in the hand: small enough to see the card under it. */
const OVER_TARGET = 0.6;
/** Of its height, how far a card stands over the finger that would hide it. */
const OVER_FINGER = 0.42;

/** Where a held card is drawn: its middle on a mouse, and clear above a finger; always wholly in `view`. */
export function heldCardRect(at: Point, card: Rect, view: Rect, touch: boolean, onTarget: boolean): Rect {
  const scale = onTarget ? OVER_TARGET : 1;
  const [width, height] = [card.width * scale, card.height * scale];
  const inside = (value: number, low: number, high: number): number => Math.max(low, Math.min(value, high));
  return {
    x: inside(at.x - width / 2, view.x, view.x + view.width - width),
    y: inside(at.y - height * (touch ? 0.5 + OVER_FINGER : 0.5), view.y, view.y + view.height - height),
    width,
    height,
  };
}
