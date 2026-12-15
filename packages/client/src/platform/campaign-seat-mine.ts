/**
 * Which campaign seats this device plays (issue #1443 §1): the room's seat the device holds for each campaign seat, or
 * every seat when no room is open (an offline run, one person at one table). `CampaignService.launchConfig` reads it so
 * the deck builder lifts of this device never land on another player's seat, in the game and in the Briefing's own
 * deck check alike.
 */
import { campaignSeatId } from "../live/campaign-room.js";
import type { RoomState } from "../live/room-state.js";
import { roomState } from "./room.js";

export function campaignSeatsHeldHere(state: Pick<RoomState, "seats"> = roomState()): (seatNumber: number) => boolean {
  if (state.seats.length === 0) return () => true;
  return (seatNumber) => state.seats.find((seat) => seat.id === campaignSeatId(seatNumber))?.mine === true;
}
