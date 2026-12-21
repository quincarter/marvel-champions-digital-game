/**
 * The calls a seat, setting or chat press makes. The dev preview (`?screen=room-lobby`) swaps in a recorder: nothing is sent,
 * and each call is appended to `globalThis.__mcRoomCalls` for the e2e specs to read.
 */
import {
  assignSeat,
  claimHost,
  claimSeats,
  declineHost,
  dismissSeatMove,
  denySeat,
  giveBackSeat,
  handOffHost,
  orderHosts,
  releaseSeat,
  requestSeat,
  requestSeatCode,
  say,
  setCompetitive,
  setLobby,
  setRoomDetails,
  startReadyCheck,
  removeParticipant,
  unblockParticipants,
  setServerBranding,
  setTeam,
  setTeamReady,
  takeOverSeat,
} from "../../platform/room.js";

export interface RoomApi {
  readonly requestSeat: (seat: string) => void;
  readonly releaseSeat: (seat: string) => void;
  readonly assignSeat: (seat: string, participant: string) => void;
  readonly denySeat: (seat: string, participant: string) => void;
  readonly takeOverSeat: (seat: string) => void;
  readonly giveBackSeat: (seat: string) => void;
  /** Posts the line to the room worker: false when it was not even posted (local acceptance, not delivery). */
  readonly say: (text: string) => boolean | void;
  readonly setLobby: typeof setLobby;
  /** Hide or show the room server's own branding (#1454). */
  readonly setServerBranding: typeof setServerBranding;
  /** The room's own name and password (#1454). */
  readonly setRoomDetails: typeof setRoomDetails;
  readonly setCompetitive: typeof setCompetitive;
  readonly setTeam: typeof setTeam;
  readonly setTeamReady: typeof setTeamReady;
  /** The host asks the table if it is ready (#1490). */
  readonly startReadyCheck: typeof startReadyCheck;
  /** The host puts a participant out of the room, and with `block` keeps them out; or lets the kept-out back in. */
  readonly removeParticipant: typeof removeParticipant;
  readonly unblockParticipants: typeof unblockParticipants;
  /** Host hand-over (#884). */
  readonly orderHosts: typeof orderHosts;
  readonly handOffHost: typeof handOffHost;
  readonly claimHost: typeof claimHost;
  readonly declineHost: typeof declineHost;
  /** Moving the player's own seat to another device (#886). */
  readonly requestSeatCode: typeof requestSeatCode;
  readonly claimSeats: typeof claimSeats;
  readonly dismissSeatMove: typeof dismissSeatMove;
}

export const REAL_API: RoomApi = {
  requestSeat,
  releaseSeat,
  assignSeat,
  denySeat,
  takeOverSeat,
  giveBackSeat,
  say,
  setLobby,
  setServerBranding,
  setRoomDetails,
  setCompetitive,
  setTeam,
  setTeamReady,
  startReadyCheck,
  removeParticipant,
  unblockParticipants,
  orderHosts,
  handOffHost,
  claimHost,
  declineHost,
  requestSeatCode,
  claimSeats,
  dismissSeatMove,
};

/** Appends one call to the list the e2e specs read; nothing in a shipped build, which has no preview. */
export function recordCall(call: string): void {
  if (__MC_TEST_HOOKS__) ((globalThis as { __mcRoomCalls?: string[] }).__mcRoomCalls ??= []).push(call);
}

export const PREVIEW_API: RoomApi | null = __MC_TEST_HOOKS__
  ? (Object.fromEntries(
      Object.keys(REAL_API).map((name) => [name, (...args: unknown[]) => recordCall(`${name}(${args.join(",")})`)]),
    ) as unknown as RoomApi)
  : null;
