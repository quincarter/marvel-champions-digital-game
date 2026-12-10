/**
 * When a guest in a room's lobby is taken to the Between scenarios page, and when Back from it keeps them in the lobby. The host
 * runs the steps (docs/online-campaigns.md section 5): while its between state is in the aftermath or edit step, a guest's
 * lobby opens the page once. Back from the page is the guest's choice to stay in the lobby, so it is not opened again until the
 * run's between state has ended (`done`) or been cleared and a new one begins.
 */
import type { RoomState } from "../../platform/room.js";
import { nodeOfCopy } from "./copy-rewards.js";

/** The phases (run and the issue it stands at) whose page the guest closed with Back. */
const dismissed = new Set<string>();

/** One between phase: the run, and the issue its copy stands at (a new issue's aftermath is a new phase). */
const phaseOf = (state: RoomState): string => `${state.campaignBetween?.runId ?? ""}:${nodeOfCopy(state.campaignCopy)}`;

/** The between state the page is shown for: the aftermath or edit step of the bound run. */
export const betweenStepOpen = (state: RoomState): boolean => {
  const step = state.campaignBetween?.step;
  return step === "aftermath" || step === "edit";
};

/** A guest's lobby should open the page now. */
export function lobbyOpensBetween(state: RoomState): boolean {
  const between = state.campaignBetween;
  if (!between) {
    dismissed.clear();
    return false;
  }
  // A phase that is over (done, or the briefing that follows the edits) frees the run: the next aftermath opens again.
  if (between.step === "done" || between.step === "briefing")
    for (const key of [...dismissed]) if (key.startsWith(`${between.runId}:`)) dismissed.delete(key);
  if (state.role !== "guest" || state.connection !== "connected") return false;
  return betweenStepOpen(state) && !dismissed.has(phaseOf(state)) && state.seats.some((seat) => seat.mine);
}

/** Back from the page: the lobby stays until this phase ends. */
export function dismissBetween(state: RoomState): void {
  if (state.campaignBetween) dismissed.add(phaseOf(state));
}

/** Forgets every dismissal (tests). */
export const resetBetweenEntry = (): void => dismissed.clear();
