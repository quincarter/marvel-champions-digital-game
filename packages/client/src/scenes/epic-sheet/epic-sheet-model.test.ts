import { describe, expect, it, vi } from "vitest";
import { NO_ROOM, type RoomState } from "../../live/room-state.js";

vi.mock("../../replay/replay-mode.js", () => ({ activeReplay: () => ({}) }));
const { epicSheetModelOf } = await import("./epic-sheet-model.js");

const table = (id: string) => ({
  id,
  name: id,
  pod: "a",
  difficulty: null,
  status: "player",
  round: 1,
  watching: 0,
  seats: [],
});
const watcher = (tableId: string, following: "all" | readonly string[]): RoomState => ({
  ...NO_ROOM,
  role: "guest",
  tableId,
  epic: {
    organizer: false,
    hostsTable: null,
    myTable: null,
    tables: [table("t1"), table("t2")],
    pods: [{ id: "a", name: "a", tables: ["t1", "t2"] }],
    remoteTargets: [],
    following,
  } as unknown as RoomState["epic"],
});

describe("the tables a watcher can switch between", () => {
  it.each(["all", ["t1", "t2"], ["t2"]] as const)(
    "only the one on screen is the one being watched (%j)",
    (following) => {
      const { model } = epicSheetModelOf({
        data: { kind: "tables" },
        state: watcher("t2", following),
        leases: {} as never,
        note: null,
        value: "",
      });
      const buttons = model.tables.map((each) => each.buttons.map((button) => button.disabled === true));
      expect(buttons).toEqual([[false], [true]]);
    },
  );
});
