/**
 * The group of cards opened out into a row of its own on a table that has room for one (`BoardLayout.opened`), as large
 * whole cards. This says which group that can be; `stack-state.ts` holds which one the player opened, and the layout
 * finds it a place.
 */

import type { BoardModel } from "./board-model.js";
import { playGroupFor } from "./play-sheet-cards.js";
import { hostOfGroup, type StackGroup } from "./stack-state.js";

export interface OpenGroup {
  readonly group: StackGroup;
  /** Nothing else lies in the group's row but the piles at its end, so the opened cards take that row's place. */
  readonly alone: boolean;
  /** Its cards all lie sideways (side schemes), so the row can be lower. */
  readonly sideways: boolean;
}

/** `group` as the layout is asked for it, or null once it is too small to open. */
export function openGroupOf(model: BoardModel, group: StackGroup | null): OpenGroup | null {
  if (group === null) return null;
  const host = hostOfGroup(group);
  if (host !== null || group === "attached") {
    const holder = host === null ? model.villain : model.minions.find((minion) => minion.instanceId === host);
    return holder && holder.attachments.length > 0 ? { group, alone: false, sideways: false } : null;
  }
  if (group === "schemes") return model.sideSchemes.length < 2 ? null : { group, alone: false, sideways: true };
  if (group === "enemies") {
    const others = model.villains.filter((one) => one.panel.instanceId !== model.villain?.instanceId);
    if (model.minions.length + others.length < 2) return null;
    // What is his but no enemy lies in the minions' row too, and stays in it.
    const alone = model.environments.length + (model.villain?.attachments.length ?? 0) === 0;
    return { group, alone, sideways: false };
  }
  const kinds = model.myPlayArea.map((panel) => playGroupFor(panel.cardType, panel.hp));
  if (kinds.filter((kind) => kind === group).length < 2) return null;
  const alone =
    group !== "ally" &&
    model.formCards.length + model.separateDecks.length === 0 &&
    kinds.every((kind) => kind === group || kind === "ally");
  return { group, alone, sideways: false };
}
