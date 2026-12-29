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
  /** Its cards all lie sideways (side schemes), so the row can be lower. */
  readonly sideways: boolean;
}

/** `group` as the layout is asked for it, or null once it is too small to open. */
export function openGroupOf(model: BoardModel, group: StackGroup | null): OpenGroup | null {
  if (group === null) return null;
  const host = hostOfGroup(group);
  if (host !== null || group === "attached") {
    const holder = host === null ? model.villain : model.minions.find((minion) => minion.instanceId === host);
    return holder && holder.attachments.length > 0 ? { group, sideways: false } : null;
  }
  if (group === "schemes") return model.sideSchemes.length < 2 ? null : { group, sideways: true };
  if (group === "enemies") {
    const others = model.villains.filter((one) => one.panel.instanceId !== model.villain?.instanceId);
    return model.minions.length + others.length < 2 ? null : { group, sideways: false };
  }
  if (group === "environments") return model.environments.length < 2 ? null : { group, sideways: false };
  const kinds = model.myPlayArea.map((panel) => playGroupFor(panel.cardType, panel.hp));
  return kinds.filter((kind) => kind === group).length < 2 ? null : { group, sideways: false };
}
