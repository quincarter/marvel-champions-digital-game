import { describe, expect, test } from "vitest";
import { SAVE_FILE_FORMAT, SAVE_FILE_VERSION, type SaveFile } from "../save-data/save-file.js";
import {
  badFileStatusOf,
  exportStatusOf,
  importFailedStatusOf,
  isCancelledShare,
  modsInputOf,
  NO_STATUS,
  replaceConfirmOf,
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
      { pack: pack("a"), entry: {} as never },
      { pack: pack("b"), entry: {} as never },
    ],
    unavailable: [pack("c")],
    offline: false,
    outcomes: new Map(),
    running: false,
    ran: false,
  };

  test("lists the catalog's mods, then the ones it lacks, and offers Reinstall", () => {
    const input = modsInputOf(step);
    expect(input.rows.map((row) => [row.id, row.version, row.state])).toEqual([
      ["a", "v1.0.0", "missing"],
      ["b", "v1.0.0", "missing"],
      ["c", "v1.0.0", "unavailable"],
    ]);
    expect(input.rows[2]!.stateLabel).toBe("Not in the Mod Store");
    expect(input.reinstallLabel).toBe("Reinstall missing mods");
    expect(input.note).toBeNull();
    expect(input.busy).toBe(false);
  });

  test("while running it marks the one installing and counts; once run, Reinstall goes", () => {
    const running = modsInputOf({ ...step, running: true, outcomes: new Map([["a", "failed"]]) });
    expect(running.rows.map((row) => row.state)).toEqual(["failed", "installing", "unavailable"]);
    expect(running.body).toBe("Installing 2 of 2…");
    expect(running.busy).toBe(true);
    const done = modsInputOf({
      ...step,
      ran: true,
      outcomes: new Map([
        ["a", "failed"],
        ["b", "installed"],
      ]),
    });
    expect(done.rows.map((row) => row.state)).toEqual(["failed", "installed", "unavailable"]);
    expect(done.reinstallLabel).toBeNull();
  });

  test("offline: a note, and nothing to reinstall", () => {
    const input = modsInputOf({ ...step, available: [], unavailable: [pack("a")], offline: true });
    expect(input.note).toContain("couldn't be reached");
    expect(input.reinstallLabel).toBeNull();
  });
});
