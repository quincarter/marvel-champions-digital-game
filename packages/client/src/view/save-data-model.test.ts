import { describe, expect, test } from "vitest";
import { SAVE_FILE_FORMAT, SAVE_FILE_VERSION, type SaveFile } from "../save-data/save-file.js";
import {
  badFileStatusOf,
  exportStatusOf,
  importFailedStatusOf,
  isCancelledShare,
  modListStatusOf,
  modsInputOf,
  NO_STATUS,
  replaceConfirmOf,
  restoreFailedStatusOf,
  type ModsStep,
} from "./save-data-model.js";

const FILE: SaveFile = {
  format: SAVE_FILE_FORMAT,
  version: SAVE_FILE_VERSION,
  exportedAt: 0,
  appVersion: "test",
  databases: {},
  localStorage: { "mc-unlocks": "{}" },
};

describe("save data status", () => {
  test("a finished export says so", () => {
    expect(exportStatusOf()).toEqual({ tone: "ok", text: "Exported." });
    expect(exportStatusOf(undefined, { packs: [] })).toEqual({ tone: "ok", text: "Exported." });
  });

  test("a file without its list of mods, which could not be read, is not passed off as whole (PR #1447 review)", () => {
    expect(exportStatusOf(undefined, {})).toEqual(modListStatusOf({}));
    expect(modListStatusOf({}).tone).toBe("error");
    expect(modListStatusOf({ packs: [] })).toBe(NO_STATUS);
    expect(modListStatusOf({}).text).toMatch(/list of mods couldn't be read/);
  });

  test("closing the share sheet is a cancel, not an error", () => {
    const abort = Object.assign(new Error("Share canceled"), { name: "AbortError" });
    expect(isCancelledShare(abort)).toBe(true);
    expect(exportStatusOf(abort)).toEqual(NO_STATUS);
  });

  test("any other export failure is an error carrying its message", () => {
    expect(exportStatusOf(new Error("disk full"))).toEqual({ tone: "error", text: "Couldn't export: disk full" });
    expect(exportStatusOf("nope").tone).toBe("error");
  });

  test("import failures and bad files are errors", () => {
    expect(importFailedStatusOf(new Error("quota"))).toEqual({ tone: "error", text: "Couldn't import: quota" });
    expect(badFileStatusOf("That isn't a save file.")).toEqual({ tone: "error", text: "That isn't a save file." });
    expect(restoreFailedStatusOf("other-tabs").text).toMatch(/^Couldn't import: the game is still open/);
  });
});

describe("replace confirm", () => {
  test("names what the file holds and that it can't be undone", () => {
    const confirm = replaceConfirmOf(FILE);
    expect(confirm.title).toBe("Replace everything on this device?");
    expect(confirm.body).toContain("This file has unlocks and points");
    expect(confirm.body).toContain("overwritten. This can't be undone.");
    expect([confirm.confirmLabel, confirm.cancelLabel]).toEqual(["Replace", "Cancel"]);
    expect(confirm.body).not.toContain("Sync is on");
  });

  test("with sync on, says the other devices keep their saves", () => {
    expect(replaceConfirmOf(FILE, true).body).toContain(
      "Sync is on: your other devices keep their saves, and anything only there comes back here.",
    );
  });
});

describe("modsInputOf (issue #1424)", () => {
  const pack = (id: string) => ({ id, version: "1.0.0", name: `Pack ${id}`, kind: "hero", fromStore: true });
  const step: ModsStep = {
    kind: "mods",
    available: [
      { pack: pack("a"), entry: {} as never, steps: [] },
      { pack: pack("b"), entry: {} as never, steps: [] },
    ],
    unavailable: [pack("c")],
    offline: null,
    outcomes: new Map(),
    running: false,
    progress: null,
    index: null,
  };

  test("lists the catalog's mods, then the ones it lacks, and offers Reinstall", () => {
    const input = modsInputOf(step);
    expect(input.rows.map((row) => [row.id, row.version, row.state])).toEqual([
      ["a", "v1.0.0", "missing"],
      ["b", "v1.0.0", "missing"],
      ["c", "v1.0.0", "unavailable"],
    ]);
    expect(input.rows[2]!.stateLabel).toBe("Can't be reinstalled");
    expect(input.reinstallLabel).toBe("Reinstall missing mods");
    expect(input.note).toBeNull();
    expect(input.busy).toBe(false);
  });

  test("while running it counts the plan's packs, never past the total", () => {
    const running = modsInputOf({ ...step, running: true, progress: { done: 1, total: 3 } });
    expect(running.rows.map((row) => row.state)).toEqual(["installing", "installing", "unavailable"]);
    expect(running.body).toBe("Installing 2 of 3…");
    expect(running.busy).toBe(true);
    expect(modsInputOf({ ...step, running: true, progress: { done: 3, total: 3 } }).body).toBe("Installing 3 of 3…");
  });

  test("after a run with failures it offers Try again; a retry leaves the installed ones as they are", () => {
    const outcomes = new Map([
      ["a", "failed"],
      ["b", "installed"],
    ] as const);
    const done = modsInputOf({ ...step, outcomes });
    expect(done.rows.map((row) => row.state)).toEqual(["failed", "installed", "unavailable"]);
    expect(done.reinstallLabel).toBe("Try again");
    const retrying = modsInputOf({ ...step, outcomes, running: true });
    expect(retrying.rows.map((row) => row.state)).toEqual(["installing", "installed", "unavailable"]);
    const all = modsInputOf({
      ...step,
      outcomes: new Map([
        ["a", "installed"],
        ["b", "installed"],
      ] as const),
    });
    expect(all.reinstallLabel).toBeNull();
  });

  test("a mod not known to come from the store says the player has to add it, and why", () => {
    const input = modsInputOf({ ...step, unavailable: [pack("c"), { ...pack("d"), fromStore: false }] });
    expect(input.rows.slice(2).map((row) => [row.state, row.stateLabel])).toEqual([
      ["unavailable", "Can't be reinstalled"],
      ["unavailable", "Add it again yourself"],
    ]);
    expect(input.note).toContain("Add your own file again");
  });

  test("offline: with nothing cached nothing can be reinstalled; a cached catalog says so", () => {
    const input = modsInputOf({ ...step, available: [], unavailable: [pack("a")], offline: "unreachable" });
    expect(input.note).toContain("none can be reinstalled");
    expect(input.reinstallLabel).toBeNull();
    expect(modsInputOf({ ...step, offline: "cached" }).note).toContain("last saved copy");
  });
});
