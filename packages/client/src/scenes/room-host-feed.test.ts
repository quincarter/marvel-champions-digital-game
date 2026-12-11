import { describe, expect, it } from "vitest";
import { NO_ROOM, type HostSlotView, type RoomSeat, type RoomState } from "../live/room-state.js";
import { hostPromptEntryOf } from "./room-host-feed.js";

const seat = (id: string, over: Partial<RoomSeat> = {}): RoomSeat =>
  ({ id, label: "", holder: `p-${id}`, holderName: id, holderConnected: true, mine: false, ...over }) as RoomSeat;
const slot = (over: Partial<HostSlotView> = {}): HostSlotView => ({
  state: "present",
  gen: 4,
  tried: [],
  order: [],
  ...over,
});
const room = (over: Partial<RoomState> = {}): RoomState =>
  ({
    ...NO_ROOM,
    role: "guest",
    connection: "connected",
    succession: true,
    seats: [seat("s1", { mine: true })],
    ...over,
  }) as RoomState;

describe("the host prompt feed's entry", () => {
  it("counts down while claims are closed, then offers Host this game", () => {
    const r = room({ hostSlots: { t1: slot({ state: "vacant", claimsFrom: 5000 }) } });
    const waiting = hostPromptEntryOf(r, null, 1000)!;
    expect(waiting).toMatchObject({
      kind: "vacant",
      text: "The host left.",
      detail: "Anyone seated can take over in 4 s.",
      claim: null,
    });
    const open = hostPromptEntryOf(r, null, 5000)!;
    expect(open.claim).toEqual({ slot: "t1", gen: 4 });
    expect(open.detail).toBe("Nobody is hosting. Anyone seated can take over.");
  });

  it("is there for a room entered with the slot already vacant, and gone outside a room or once the note ends", () => {
    expect(
      hostPromptEntryOf(room({ hostSlots: { t1: slot({ state: "vacant", claimsFrom: 0 }) } }), null, 9),
    ).not.toBeNull();
    expect(hostPromptEntryOf({ ...NO_ROOM }, null, 0)).toBeNull();
    const present = room({ hostSlots: { t1: slot() } });
    expect(hostPromptEntryOf(present, { text: "Ana is hosting now.", until: 10 }, 5)?.kind).toBe("changed");
    expect(hostPromptEntryOf(present, { text: "Ana is hosting now.", until: 10 }, 10)).toBeNull();
  });
});
