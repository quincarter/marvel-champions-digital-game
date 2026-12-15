/**
 * Which campaign seats this device plays (issue #1443 §1): for a run hosted in the open campaign room, the room seats this
 * device holds (`holdsSeat`: a seat settling after a reconnect counts); for every other run, every seat. An offline run, a
 * room that is not a campaign room and a campaign room for another run therefore all read the player's own setting on every
 * seat. `CampaignService.launchConfig` reads it so the deck builder lifts of this device never land on another player's seat,
 * in the game and in the Briefing's own deck check alike.
 */
import { boundCampaignRunOf } from "../live/campaign-room-host.js";
import { campaignSeatId } from "../live/campaign-room.js";
import { holdsSeat, type RoomState } from "../live/room-state.js";
import { roomState } from "./room.js";

type HeldView = Pick<RoomState, "seats" | "seatMove" | "role" | "connection" | "settings">;

export function campaignSeatsHeldHere(runId: string, state: HeldView = roomState()): (seatNumber: number) => boolean {
  if (boundCampaignRunOf(state) !== runId) return () => true;
  return (seatNumber) => {
    const seat = state.seats.find((one) => one.id === campaignSeatId(seatNumber));
    return seat !== undefined && holdsSeat(state, seat);
  };
}
