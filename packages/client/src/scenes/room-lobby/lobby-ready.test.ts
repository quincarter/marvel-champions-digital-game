import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  NO_ROOM,
  type ReadyCheckState,
  type RoomParticipant,
  type RoomSeat,
  type RoomState,
} from "../../live/room-state.js";
import { footerModel } from "./lobby-chrome-model.js";
import { LobbyActions, type LobbyActionDeps } from "./lobby-actions.js";
import { peopleModel, seatRowModel } from "./lobby-seats-model.js";
import { readyAnswerForSeat, readyButtonModel } from "./lobby-ready.js";
import type { ModelCtx } from "./lobby-buttons.js";
import type { LobbyTable } from "./lobby-table.js";

const person = (id: string, over: Partial<RoomParticipant> = {}): RoomParticipant => ({
  id,
  name: id.toUpperCase(),
  role: "watcher",
  me: false,
  buildMatches: true,
  seats: [],
  readyCheck: true,
  ...over,
});
const seat = (id: string, holder: string | null): RoomSeat =>
  ({
    id,
    name: id,
    holder,
    holderName: holder?.toUpperCase() ?? null,
    holderConnected: true,
    mine: false,
  }) as unknown as RoomSeat;
const check = (over: Partial<ReadyCheckState> = {}): ReadyCheckState => ({
  id: 1,
  durationMs: 30_000,
  leftMs: 20_000,
  answers: { s2: "ready" },
  ...over,
});

function room(over: Partial<RoomState> = {}, got: ReadyCheckState | null = null): RoomState {
  return {
    ...NO_ROOM,
    role: "host",
    connection: "connected",
    readyCheckOffered: true,
    participants: [person("h", { role: "host", me: true }), person("a"), person("b")],
    seats: [seat("s1", "h"), seat("s2", "a"), seat("s3", "b"), seat("s4", null)],
    readyCheck: got ? { check: got, receivedAt: Date.now() } : null,
    ...over,
  } as RoomState;
}

const table = { startWords: () => null } as unknown as LobbyTable;
function ctxOf(r: RoomState): ModelCtx {
  return {
    st: { room: r, isHost: () => r.role === "host", startResult: null, note: null },
    actions: new Map(),
  } as unknown as ModelCtx;
}
const footer = (r: RoomState) => footerModel(ctxOf(r), table, 0, false);
const readyButton = (r: RoomState) => footer(r).buttons.find((b) => b.stop === "ready-check");

describe("the lobby footer's Ready check", () => {
  it("is offered to the host of a room that offers it, beside Start, and sends nothing but the footer action", () => {
    const b = readyButton(room())!;
    expect(b.label).toBe("Ready check");
    expect(b.command).toEqual({ type: "footer", action: "ready-check" });
    expect(b.enabled).not.toBe(false);
    expect(footer(room()).buttons.map((x) => x.stop)).toEqual(["ready-check", "start"]);
  });

  it("wears Start's display label, on the ink fill, so the pair matches and Start stays the call to action (#1544)", () => {
    const [ready, start] = footer(room()).buttons;
    expect(ready!.display).toBe(true);
    expect(start!.display).toBe(true);
    expect(ready!.kind).toBe("onInk");
    expect(start!.kind).toBe("primary");
  });

  it("is absent when the room does not offer it, for a guest, and for an Epic host who is not the organizer", () => {
    expect(readyButton(room({ readyCheckOffered: false }))).toBeUndefined();
    expect(
      readyButtonModel(room({ role: "guest", participants: [person("h", { role: "watcher", me: true })] })),
    ).toBeNull();
    const epic = room({
      mode: "epic",
      participants: [person("h", { role: "host", me: true }), person("a")],
    });
    expect(readyButton(epic)).toBeUndefined();
    const organizer = room({
      mode: "epic",
      participants: [person("h", { role: "host", me: true, organizer: true }), person("a")],
    });
    expect(readyButton(organizer)).toBeDefined();
  });

  it("is off, with its reason, when nobody else holds a seat", () => {
    const b = readyButton(room({ seats: [seat("s1", "h"), seat("s2", null)] }))!;
    expect(b.enabled).toBe(false);
    expect(b.reason).toBe("Nobody else is seated to ask.");
  });

  it("reads Ask again with the count and seconds left while a check runs", () => {
    const r = room({}, check());
    expect(readyButton(r)!.label).toBe("Ask again");
    expect(footer(r).words).toBe("2 of 3 ready · 20 s left");
  });

  it("explains in Competitive that it is not the team Ready", () => {
    const r = room({ competitive: {} as RoomState["competitive"] });
    expect(footer(r).words).toContain("Each team's Ready for its sealed scenario stays separate.");
  });
});

describe("the answers on seat rows and the people list", () => {
  it("names each holder's answer in words and the asker as Ready", () => {
    const r = room({}, check({ answers: { s2: "not-yet" } }));
    expect(readyAnswerForSeat(r, "s1")).toBe("Ready");
    expect(readyAnswerForSeat(r, "s2")).toBe("Not yet");
    expect(readyAnswerForSeat(r, "s3")).toBe("Waiting");
    expect(readyAnswerForSeat(r, "s4")).toBeNull();
    expect(readyAnswerForSeat(room(), "s2")).toBeNull();
  });

  it("shows it on a seat row", () => {
    const r = room({}, check());
    const ctx = ctxOf(r);
    const view = {
      id: "s2",
      mine: false,
      name: "Seat 2",
      deck: null,
      holderName: "A",
      holderConnected: true,
      candidates: [],
      requests: [],
      missingMods: [],
    };
    expect(seatRowModel(view as never, ctx).ready).toBe("Ready");
    expect(seatRowModel({ ...view, id: "s3" } as never, ctx).ready).toBe("Waiting");
  });

  it("shows it on the full and the compact people list, by who is asked", () => {
    const r = room({}, check({ answers: { s2: "ready" }, ended: "timeout" as never }));
    const full = peopleModel(ctxOf(r), false).rows;
    expect(full.find((p) => p.id === "a")?.ready).toBe("Ready");
    expect(full.find((p) => p.id === "b")?.ready).toBe("No answer");
    const compact = peopleModel(ctxOf(r), true).rows.find((p) => p.id === "b")!;
    expect(compact.line).toMatch(/ · No answer$/);
    expect(peopleModel(ctxOf(room()), false).rows.every((p) => !p.ready)).toBe(true);
  });
});

describe("pressing the footer's Ready check", () => {
  beforeEach(() => vi.clearAllMocks());
  it("asks the room", () => {
    const startReadyCheck = vi.fn();
    const actions = new LobbyActions({ st: {}, api: { startReadyCheck } } as unknown as LobbyActionDeps);
    actions.on({ type: "footer", action: "ready-check" });
    expect(startReadyCheck).toHaveBeenCalledOnce();
  });
});
