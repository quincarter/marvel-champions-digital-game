import { describe, expect, it } from "vitest";
import { runPickerModelOf } from "./room-run-picker-model.js";

const rows = [
  { id: "a", name: "A", detail: "d", heroes: "h" },
  { id: "b", name: "B", detail: "d", heroes: "h" },
];

describe("the run picker's model", () => {
  it("says it is reading, then that there is nothing, then lists the runs", () => {
    const base = { current: null, busy: false, failure: null } as const;
    expect(runPickerModelOf({ ...base, runs: null }).status).toMatch(/Reading/);
    expect(runPickerModelOf({ ...base, runs: [] }).status).toMatch(/no campaign in progress/i);
    expect(runPickerModelOf({ ...base, runs: "error" }).status).toMatch(/could not be read/);
    const listed = runPickerModelOf({ ...base, runs: rows });
    expect(listed.status).toBeNull();
    expect(listed.rows.map((r) => r.disabled)).toEqual([undefined, undefined]);
  });

  it("turns off the run the room plays, and every run while a choice is being made", () => {
    const here = runPickerModelOf({ runs: rows, current: "b", busy: false, failure: null });
    expect(here.rows.map((r) => r.chooseLabel)).toEqual(["Choose", "In this room"]);
    expect(here.rows[1]!.disabled).toBe("In this room");
    const busy = runPickerModelOf({ runs: rows, current: null, busy: true, failure: null });
    expect(busy.rows.every((r) => r.disabled !== undefined)).toBe(true);
    expect(busy.note).toMatch(/Opening/);
  });

  it("gives a stored copy the Online copy chip, and a run of the device's own none", () => {
    const m = runPickerModelOf({
      runs: [{ ...rows[0]!, copy: true }, rows[1]!],
      current: null,
      busy: false,
      failure: null,
    });
    expect(m.rows.map((r) => r.copyChip)).toEqual(["Online copy", null]);
  });

  it("puts a failure in words", () => {
    const m = runPickerModelOf({ runs: rows, current: null, busy: false, failure: "mods" });
    expect(m.note).toMatch(/pack that is not installed/);
  });
});
