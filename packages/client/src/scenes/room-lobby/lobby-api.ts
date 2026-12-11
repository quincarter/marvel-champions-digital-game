/**
 * The calls a seat, setting or chat press makes. The dev preview (`?screen=room-lobby`) swaps in a recorder: nothing is sent,
 * and each call is appended to `globalThis.__mcRoomCalls` for the e2e specs to read.
 */
import {
  assignSeat,
  claimHost,
  declineHost,
  denySeat,
  giveBackSeat,
  handOffHost,
  orderHosts,
  releaseSeat,
  requestSeat,
  say,
  setCompetitive,
  setLobby,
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
  readonly setCompetitive: typeof setCompetitive;
  readonly setTeam: typeof setTeam;
  readonly setTeamReady: typeof setTeamReady;
  /** Host hand-over (#884). */
  readonly orderHosts: typeof orderHosts;
  readonly handOffHost: typeof handOffHost;
  readonly claimHost: typeof claimHost;
  readonly declineHost: typeof declineHost;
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
  setCompetitive,
  setTeam,
  setTeamReady,
  orderHosts,
  handOffHost,
  claimHost,
  declineHost,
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
