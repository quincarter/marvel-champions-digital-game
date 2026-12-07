import { describe, expect, it } from "vitest";
import type { PackState } from "../packs/pack-state.js";
import type { ModStoreTile } from "./mod-store-model.js";
import {
  allShownPicked,
  bulkBarOf,
  installableOf,
  pruneSelection,
  selectNoneShown,
  selectShown,
  selectedQueueOf,
  skipCurrent,
  toggleSelected,
  type BulkBarInput,
  type BulkItem,
} from "./mod-store-bulk-install.js";
import { resultOf, startRun, stepRun } from "./mod-store-update-all.js";

const tile = (id: string, state: PackState, sizeBytes = 1_048_576): ModStoreTile =>
  ({ id, name: `Pack ${id}`, state, sizeBytes }) as ModStoreTile;
const item = (id: string, bytes = 1_048_576): BulkItem => ({ id, name: `Pack ${id}`, bytes });
const items = (...ids: string[]) => ids.map((id) => item(id));

const bar = (over: Partial<BulkBarInput>) =>
  bulkBarOf({
    update: null,
    shown: [],
    installable: over.shown ?? [],
    shownIds: new Set((over.shown ?? []).map((one) => one.id)),
    selecting: false,
    selection: new Set(),
    run: null,
    progress: null,
    result: null,
    busy: false,
    lang: "en",
    ...over,
  });

describe("installableOf", () => {
  it("takes the packs that offer Install, in the grid's order, with their sizes", () => {
    const shown = installableOf([
      tile("b", "install", 2048),
      tile("a", "installed"),
      tile("u", "update"),
      tile("n", "needs-app-update"),
      tile("c", "install"),
    ]);
    expect(shown).toEqual([
      { id: "b", name: "Pack b", bytes: 2048 },
      { id: "c", name: "Pack c", bytes: 1_048_576 },
    ]);
  });
});

describe("picks", () => {
  it("toggle in and out, select every pack shown on top of the hidden picks, and clear", () => {
    let picks = toggleSelected(new Set(), "a");
    picks = toggleSelected(picks, "b");
    picks = toggleSelected(picks, "a");
    expect([...picks]).toEqual(["b"]);
    expect([...selectShown(picks, items("a", "c"))].sort()).toEqual(["a", "b", "c"]);
    // Select none takes only the packs shown; a pick another tab or search hides stays.
    expect([...selectNoneShown(new Set(["a", "b", "z"]), items("a", "b"))]).toEqual(["z"]);
    expect(allShownPicked(new Set(["a"]), items("a", "c"))).toBe(false);
    expect(allShownPicked(new Set(["a", "c"]), items("a", "c"))).toBe(true);
    expect(allShownPicked(new Set(["a"]), [])).toBe(false);
  });

  it("drops a pick that can no longer be installed, and queues the rest in the store's order", () => {
    const picks = pruneSelection(new Set(["z", "b", "a"]), items("a", "b", "c"));
    expect([...picks].sort()).toEqual(["a", "b"]);
    expect(selectedQueueOf(new Set(["c", "a"]), items("a", "b", "c")).map((one) => one.id)).toEqual(["a", "c"]);
  });
});

describe("skipCurrent", () => {
  it("takes the pack the run is on out of it, neither done nor failed", () => {
    let run = stepRun(startRun(items("a", "b", "c")), true);
    run = skipCurrent(run);
    expect(run.queue.map((one) => one.id)).toEqual(["a", "c"]);
    expect(run.done).toBe(1);
    expect(resultOf(stepRun(run, true))).toEqual({ updated: 2, failed: [], stopped: false });
  });
});

describe("bulkBarOf", () => {
  it("shows nothing with nothing to install and no news", () => {
    expect(bar({})).toBeNull();
  });

  it("says how many shown packs are not installed and how much they download, and offers Install all and Select", () => {
    const shown = [item("a", 1_048_576), item("b", 2_097_152)];
    expect(bar({ shown })).toEqual({
      text: "2 packs shown are not installed (3.0 MB to download).",
      fraction: null,
      action: null,
      show: null,
      bulk: [
        { id: "install-all", label: "Install all (2)", enabled: true },
        { id: "select", label: "Select", enabled: true },
      ],
    });
    expect(bar({ shown: [item("a")] })?.text).toMatch(/^1 pack shown is not installed/);
  });

  it("names a failed pack the store dropped on its own line, with no failure count and no Show failed button", () => {
    const failed = [{ id: "gone", name: "Pack gone", error: "x" }];
    const run = { ...startRun(items("gone")), failed };
    const result = resultOf(stepRun(startRun(items("gone")), false, "x"));
    expect(run.failed).toHaveLength(1);
    const dropped = bar({ result, unavailable: [{ id: "gone", name: "Pack gone" }], stillFailing: [] });
    expect(dropped?.text).toBe("No longer in the store: Pack gone.");
    expect(dropped?.bulk ?? []).toEqual([]);
    const mixed = bar({
      result: resultOf({
        ...startRun(items("gone", "b")),
        done: 2,
        failed: [...failed, { id: "b", name: "Pack b", error: null }],
      }),
      shown: items("a"),
      shownIds: new Set(["a"]),
      stillFailing: [{ id: "b" }],
      unavailable: [{ id: "gone", name: "Pack gone" }],
    });
    expect(mixed?.text).toContain("1 pack could not be installed");
    expect(mixed?.text).toContain("No longer in the store: Pack gone.");
    expect(mixed?.bulk?.map((one) => one.id)).toEqual(["show-failed-installs", "install-all", "select"]);
  });

  it("holds its buttons while another install runs", () => {
    const buttons = bar({ shown: items("a"), busy: true })?.bulk;
    expect(buttons?.map((one) => one.enabled)).toEqual([false, false]);
  });

  it("joins the update words and buttons, which lead", () => {
    const update = {
      text: "2 installed packs have updates.",
      fraction: null,
      action: { id: "update-all" as const, label: "Update all", enabled: true },
      show: null,
    };
    const joined = bar({ update, shown: items("a") });
    expect(joined?.text).toBe("2 installed packs have updates. 1 pack shown is not installed (1.0 MB to download).");
    expect(joined?.action?.id).toBe("update-all");
    expect(joined?.bulk?.map((one) => one.id)).toEqual(["install-all", "select"]);
  });

  it("shows only an Update all run's own words while it goes", () => {
    const update = {
      text: "Updating 1 of 2: Wolverine",
      fraction: 0.25,
      action: { id: "stop" as const, label: "Stop", enabled: true },
      show: null,
    };
    expect(bar({ update, shown: items("a") })).toBe(update);
  });

  it("names the pack installing now, fills across the run and offers Stop, then Stopping", () => {
    const run = stepRun(startRun(items("a", "b", "c", "d")), true);
    const going = bar({ run, shown: items("a") });
    expect(going).toMatchObject({
      text: "Installing 2 of 4: Pack b",
      fraction: 0.25,
      action: { id: "stop", label: "Stop", enabled: true },
    });
    expect(going?.bulk).toBeUndefined();
    const stopping = bar({ run: { ...run, stopping: true } });
    expect(stopping?.action).toEqual({ id: "stop", label: "Stopping after this one", enabled: false });
  });

  it("reports how the last run ended, with what failed still to install", () => {
    const result = resultOf(stepRun(stepRun(startRun(items("a", "b", "c")), true), false, "boom"));
    const ended = bar({ result: { ...result, stopped: false }, shown: items("b"), installable: items("b") });
    expect(ended?.text).toBe(
      "Installed 1 pack. 1 pack could not be installed. It is marked ! below: open it to try again.",
    );
    expect(ended?.bulk?.map((one) => one.id)).toEqual(["install-all", "select"]);
  });

  it("still reports a box set that installed but left part of its set out, though it no longer offers Install", () => {
    const failed = resultOf(stepRun(startRun(items("box")), false, "Part of the set did not install."));
    const partial = bar({ result: failed, installable: [], stillFailing: [{ id: "box" }] });
    expect(partial?.text).toBe("1 pack could not be installed. It is marked ! below: open it to try again.");
    expect(partial?.bulk?.map((one) => one.id)).toEqual(["show-failed-installs"]);
    // Repaired since: nothing left to say.
    expect(bar({ result: failed, installable: [], stillFailing: [] })).toBeNull();
  });

  it("offers Show them for a failed pack the tab or search hides, and says Stopped for the rest", () => {
    const failed = resultOf(stepRun(startRun(items("a", "b")), false, "boom"));
    const hidden = bar({ result: failed, shown: items("c"), installable: items("a", "b", "c") });
    expect(hidden?.bulk?.map((one) => one.id)).toEqual(["show-failed-installs", "install-all", "select"]);
    const stopped = bar({
      result: resultOf({ ...stepRun(startRun(items("a", "b")), true), stopping: true }),
      shown: items("b"),
    });
    expect(stopped?.text).toBe("Installed 1 pack. Stopped. The rest can still be installed.");
  });

  it("in Select mode asks for picks, then counts them with their size, and offers the select buttons", () => {
    const shown = items("a", "b");
    const empty = bar({ shown, selecting: true });
    expect(empty).toMatchObject({ text: "Pick the packs you want, then install them.", action: null });
    expect(empty?.bulk).toEqual([
      { id: "install-selected", label: "Install selected (0)", enabled: false },
      { id: "select-all", label: "Select all", enabled: true },
      { id: "select-cancel", label: "Cancel", enabled: true },
    ]);
    const one = bar({ shown, selecting: true, selection: new Set(["a"]) });
    expect(one?.text).toBe("1 pack selected (1.0 MB).");
    expect(one?.bulk?.[0]).toEqual({ id: "install-selected", label: "Install selected (1)", enabled: true });
    const all = bar({ shown, selecting: true, selection: new Set(["a", "b"]) });
    expect(all?.text).toBe("2 packs selected (2.0 MB).");
    expect(all?.bulk?.[1]).toEqual({ id: "select-none", label: "Select none", enabled: true });
  });

  it("counts picks hidden by another tab, holds Install selected while busy, and speaks Spanish", () => {
    const picks = new Set(["a", "z"]);
    const hiddenPick = bar({ shown: items("b"), installable: items("a", "b", "z"), selecting: true, selection: picks });
    expect(hiddenPick?.text).toBe("2 packs selected (2.0 MB).");
    expect(bar({ shown: items("a"), selecting: true, selection: picks, busy: true })?.bulk?.[0]?.enabled).toBe(false);
    const es = bar({ shown: items("a"), lang: "es" });
    expect(es?.bulk?.[0]?.label).toBe("Instalar todo (1)");
    expect(es?.text).toContain("no está instalado");
  });
});
