import { describe, expect, it } from "vitest";
import { NO_ROOM, NO_SEAT_MOVE, type RoomState } from "../../../live/room-state.js";
import { quickEntriesOf, type QuickHost } from "../pause-quick-rows.js";
import { seatMoveLabelOf, seatMoveSheetOf } from "../pause-room.js";

const room = (over: Partial<RoomState>): RoomState => ({ ...NO_ROOM, ...over }) as RoomState;
const movable = { ...NO_SEAT_MOVE, available: true };

describe("Pause's Move to another device", () => {
  it("is offered to a guest holding a seat and to a host holding a hero", () => {
    expect(seatMoveLabelOf(room({ role: "guest", mySeats: ["s1"], seatMove: movable }))).toBe("Move to another device");
    expect(seatMoveLabelOf(room({ role: "host", mySeats: ["s2"], seatMove: movable }))).toBe("Move to another device");
  });

  it("is never offered in single player, with no seat, or in a room that cannot move one", () => {
    expect(seatMoveLabelOf(room({}))).toBeNull();
    expect(seatMoveLabelOf(room({ role: "guest", mySeats: [], seatMove: movable }))).toBeNull();
    expect(seatMoveLabelOf(room({ role: "guest", mySeats: ["s1"] }))).toBeNull();
  });

  it("is Continue here where the player's seat is on another device", () => {
    const away = room({ role: "guest", seatMove: { ...movable, elsewhere: { seats: ["s1"] } } });
    expect(seatMoveSheetOf(away)).toBe("notice");
    expect(seatMoveLabelOf(away)).toBe("Continue here");
  });

  it("is a Reference row on the phone that opens the sheet, and only when offered", () => {
    let opened = 0;
    const host = (label: string | null) =>
      ({
        roomChat: () => false,
        showHandLabel: () => null,
        manualAdjustOn: () => false,
        watchLinkShown: () => false,
        logExpanded: () => false,
        seatMoveLabel: () => label,
        missionGuide: () => null,
        darkModeLabel: () => "",
        languageLabel: () => "",
        openSeatMove: () => (opened += 1),
      }) as unknown as QuickHost;
    expect(quickEntriesOf(host(null), null).some((row) => row.id === "seat-move")).toBe(false);
    const row = quickEntriesOf(host("Move to another device"), null).find((entry) => entry.id === "seat-move");
    expect(row?.title).toBe("Move to another device");
    row?.open?.();
    expect(opened).toBe(1);
  });
});

describe("Pause on a phone, whose table has no room for these buttons", () => {
  it("has dark mode, language, music and report in reach without opening Reference", () => {
    const asked: string[] = [];
    const host = {
      roomChat: () => false,
      showHandLabel: () => null,
      manualAdjustOn: () => false,
      watchLinkShown: () => false,
      logExpanded: () => false,
      seatMoveLabel: () => null,
      missionGuide: () => null,
      darkModeLabel: () => "Dark: off",
      flipDarkMode: () => asked.push("dark"),
      languageLabel: () => "Language: EN",
      openLanguage: () => asked.push("language"),
      openLauncher: () => asked.push("launcher"),
    } as unknown as QuickHost;
    const rows = quickEntriesOf(host, null).filter((row) => row.compact);
    for (const id of ["darkMode", "language", "music", "report"]) rows.find((row) => row.id === id)?.open?.();
    expect(asked).toEqual(["dark", "language", "launcher", "launcher"]);
  });
});
