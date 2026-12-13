import { describe, expect, it, vi } from "vitest";
import { shareableJoinLink } from "../live/join-link.js";
import { NO_ROOM, NO_SEAT_MOVE, type RoomState } from "../live/room-state.js";
import { qrRowsOf, seatMoveLinkOf, seatMovePageOf, type SeatMovePageInput } from "./seat-move-page-model.js";

vi.mock("../platform/room-server.js", () => ({ roomServiceUrl: () => "https://rooms.example.com" }));

const NOW = 1_000_000;
const holder = (seatMove: Partial<RoomState["seatMove"]> = {}): RoomState => ({
  ...NO_ROOM,
  role: "guest",
  roomId: "room-1",
  code: "ABC234",
  mySeats: ["s1"],
  seatMove: { ...NO_SEAT_MOVE, available: true, ...seatMove },
});
const input = (room: RoomState, rest: Partial<SeatMovePageInput> = {}): SeatMovePageInput => ({
  sheet: "code",
  room,
  now: NOW,
  synced: false,
  official: "https://sync.test",
  copy: "idle",
  hadCode: false,
  ...rest,
});
const keys = (page: ReturnType<typeof seatMovePageOf>) =>
  page.kind === "page" ? page.model.buttons.map((b) => b.key) : [];
const code = (until: number) => ({ code: "XK7Q2M", until, link: "https://x.test/#join=ABC234" });

describe("seat move sheet model", () => {
  it("asks for a code while there is none, with no problem", () => {
    const page = seatMovePageOf(input(holder()));
    expect(page).toMatchObject({ kind: "page", needsCode: true });
    expect(keys(page)).toEqual(["close"]);
  });

  it("shows a live code as ROOM-CLAIM with a QR code and does not ask again", () => {
    const page = seatMovePageOf(input(holder({ code: code(NOW + 60_000) })));
    if (page.kind !== "page") throw new Error("page");
    expect(page.needsCode).toBe(false);
    expect(page.model.code?.text).toBe("ABC234-XK7Q2M");
    expect(page.model.code?.qr?.length).toBeGreaterThan(0);
    expect(keys(page)).toEqual(["copy", "again", "close"]);
  });

  it("names the room's server in the link and its QR code (#1456)", () => {
    const at = (server: string) => ({ ...holder({ code: code(NOW + 60_000) }), server });
    expect(seatMoveLinkOf(at("https://sync.test"), "https://sync.test")).toBe(
      "https://x.test/#join=ABC234&server=official",
    );
    const there = at("https://rooms.example");
    const link = "https://x.test/#join=ABC234&server=rooms.example";
    expect(seatMoveLinkOf(there, "https://sync.test")).toBe(link);
    const page = seatMovePageOf(input(there));
    expect(page.kind === "page" && page.model.code?.qr).toEqual(qrRowsOf(link));
    expect(seatMoveLinkOf(holder(), "https://sync.test")).toBeNull();
  });

  it("shows a LAN room's code and a QR code of the shared link, with a Close button and no countdown (#956)", () => {
    const lan = {
      ...NO_ROOM,
      roomId: "room-1",
      code: "ABC234",
      link: "http://192.168.1.20:8787/#join=ABC234",
      server: "http://192.168.1.20:8787",
      connection: "connected",
    } as RoomState;
    const page = seatMovePageOf(input(lan, { sheet: "lan" }));
    if (page.kind !== "page") throw new Error("page");
    expect(page.model.code).toMatchObject({ text: "ABC234", until: null });
    expect(page.model.code?.qr).toEqual(qrRowsOf(shareableJoinLink(lan.link!, lan.server, "https://sync.test")));
    expect(page.model.lines).toHaveLength(1);
    expect(keys(page)).toEqual(["close"]);
    // It closes by itself when the room ends or is left.
    expect(seatMovePageOf(input({ ...lan, connection: "ended" }, { sheet: "lan" }))).toEqual({ kind: "close" });
    expect(seatMovePageOf(input(NO_ROOM, { sheet: "lan" }))).toEqual({ kind: "close" });
    expect(seatMovePageOf(input({ ...lan, server: "https://rooms.example.com" }, { sheet: "lan" }))).toEqual({
      kind: "close",
    });
  });

  it("offers New code first once the code has run out, and asks for nothing by itself", () => {
    const page = seatMovePageOf(input(holder({ code: code(NOW - 1) })));
    if (page.kind !== "page") throw new Error("page");
    expect(page.needsCode).toBe(false);
    expect(keys(page)).toEqual(["again", "close"]);
    // The element swaps the code for its own expired line.
    expect(page.model.code?.until).toBeLessThan(NOW);
  });

  it("says why no code came and offers New code", () => {
    const page = seatMovePageOf(input(holder({ problem: { what: "code", reason: "rate-limited", seq: 1 } })));
    if (page.kind !== "page") throw new Error("page");
    expect(page.needsCode).toBe(false);
    expect(page.model.status?.problem).toBe(true);
    expect(keys(page)).toEqual(["again", "close"]);
  });

  it("shows the synced note only when the device is synced, and no QR code without a room", () => {
    const room = { ...holder({ code: code(NOW + 60_000) }), roomId: null };
    const plain = seatMovePageOf(input(room));
    const synced = seatMovePageOf(input(room, { synced: true }));
    if (plain.kind !== "page" || synced.kind !== "page") throw new Error("page");
    expect(plain.model.syncedNote).toBeNull();
    expect(synced.model.syncedNote).not.toBeNull();
    expect(plain.model.code?.qr).toBeNull();
  });

  it("names the copy result on the Copy button", () => {
    const room = holder({ code: code(NOW + 60_000) });
    const copied = seatMovePageOf(input(room, { copy: "copied" }));
    if (copied.kind !== "page") throw new Error("page");
    expect(copied.model.buttons[0]!.label).toBe("Link copied");
  });

  it("turns a code sheet into the notice once the seat has moved, or closes with none", () => {
    const moved = {
      ...holder(),
      mySeats: [],
      seatMove: { ...NO_SEAT_MOVE, available: true, moved: { seats: ["s1"] } },
    };
    const page = seatMovePageOf(input(moved));
    expect(page).toMatchObject({ kind: "page", sheet: "notice" });
    expect(keys(page)).toEqual(["watch"]);
    // The room has shown who has the seat, or that nobody does, and there is nothing to say of it.
    expect(seatMovePageOf(input({ ...holder(), mySeats: [] }))).toEqual({ kind: "close" });
  });

  it("keeps a code sheet up while a reconnect has not shown the seat yet", () => {
    const back = { ...holder({ code: code(NOW + 60_000), settling: ["s1"] }), mySeats: [] };
    const page = seatMovePageOf(input(back, { hadCode: true }));
    expect(page).toMatchObject({ kind: "page", sheet: "code", needsCode: false });
    expect(keys(page)).toEqual(["copy", "again", "close"]);
  });

  it("offers the claim for an elsewhere seat, and Close (dismissing) for a problem", () => {
    const elsewhere = { ...holder(), mySeats: [], seatMove: { ...NO_SEAT_MOVE, elsewhere: { seats: ["s1"] } } };
    expect(keys(seatMovePageOf(input(elsewhere, { sheet: "notice" })))).toEqual(["claim", "watch"]);
    const problem = {
      ...elsewhere,
      seatMove: { ...elsewhere.seatMove, problem: { what: "claim" as const, reason: "mods" as const, seq: 2 } },
    };
    const page = seatMovePageOf(input(problem, { sheet: "notice" }));
    expect(page).toMatchObject({ dismissOnLeave: true });
    expect(keys(page)).toEqual(["close"]);
  });

  it("shows the moving line with no claim button, and closes when there is nothing to say", () => {
    const moving = { ...holder(), mySeats: [], seatMove: { ...NO_SEAT_MOVE, claiming: true } };
    expect(keys(seatMovePageOf(input(moving, { sheet: "notice" })))).toEqual(["close"]);
    expect(seatMovePageOf(input(holder(), { sheet: "notice" }))).toEqual({ kind: "close" });
  });
});
