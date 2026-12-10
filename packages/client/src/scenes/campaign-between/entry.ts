/**
 * When a guest in a room's lobby is taken to the Between scenarios page, and when Back from it keeps them in the lobby. The host
 * runs the steps (docs/online-campaigns.md section 5): while its between state is in the aftermath or edit step, a guest's
 * lobby opens the page once. Back from the page is the guest's choice to stay in the lobby, so it is not opened again until the
 * run's between state has ended (`done`) or been cleared and a new one begins.
 */
import type { RoomState } from "../../platform/room.js";

/** The runs whose page the guest closed with Back during the current between phase. */
const dismissed = new Set<string>();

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
  if (between.step === "done") dismissed.delete(between.runId);
  if (state.role !== "guest" || state.connection !== "connected") return false;
  return betweenStepOpen(state) && !dismissed.has(between.runId) && state.seats.some((seat) => seat.mine);
}

/** Back from the page: the lobby stays until this phase ends. */
export function dismissBetween(state: RoomState): void {
  const runId = state.campaignBetween?.runId;
  if (runId) dismissed.add(runId);
}

/** Forgets every dismissal (tests). */
export const resetBetweenEntry = (): void => dismissed.clear();
