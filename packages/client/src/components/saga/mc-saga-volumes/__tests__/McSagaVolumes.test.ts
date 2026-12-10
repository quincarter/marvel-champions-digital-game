// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { findAll, mount, volume } from "../../test-support.js";
import type { SagaEvent, SagaVolumesModel } from "../../saga.types.js";
import type { McSagaVolumes } from "../McSagaVolumes.js";
import "../mc-saga-volumes.js";

afterEach(() => document.body.replaceChildren());

const two = (n: number) => ({ ...volume, number: n, stop: `vol-${n}`, name: `Box ${n}` });
const model = (view: "grid" | "list", custom = false): SagaVolumesModel => ({
  view,
  columns: 4,
  fit: false,
  volumes: [two(1), two(2)],
  custom: custom ? [two(20)] : [],
  customHeading: "Custom campaigns",
  more: "Scroll for more volumes",
});

describe("mc-saga-volumes", () => {
  it("draws a tile per volume in the grid view and a row per volume in the list view", async () => {
    const el = await mount<McSagaVolumes>("mc-saga-volumes", { model: model("grid") });
    expect(findAll(el, "mc-saga-tile")).toHaveLength(2);
    expect(findAll(el, "mc-saga-row")).toHaveLength(0);
    el.model = model("list");
    await el.updateComplete;
    await Promise.resolve();
    expect(findAll(el, "mc-saga-row")).toHaveLength(2);
  });

  it("puts a pack's campaigns under their own heading, and each volume is a stop", async () => {
    const el = await mount("mc-saga-volumes", { model: model("grid", true) });
    expect(findAll(el, "mc-section-header")).toHaveLength(1);
    expect(findAll(el, "mc-saga-tile")).toHaveLength(3);
    expect(findAll(el, "[data-stop]").map((node) => node.getAttribute("data-stop"))).toEqual([
      "vol-1",
      "vol-2",
      "vol-20",
    ]);
  });

  it("raises the volume event for a tap on a volume", async () => {
    const el = await mount("mc-saga-volumes", { model: model("grid") });
    const seen: SagaEvent[] = [];
    el.addEventListener("mc-saga", (event) => seen.push((event as CustomEvent<SagaEvent>).detail));
    findAll(el, "mc-saga-tile")[1]!.click();
    expect(seen).toEqual([{ type: "volume", number: 2 }]);
  });

  it("lists the online copies last, under their own heading, as rows in either view", async () => {
    const copy = {
      runId: "run-9",
      stop: "copy:run-9",
      deleteStop: "copy-delete:run-9",
      name: "Run",
      chip: "Online copy",
      detail: "MC10 · Scenario 2 of 5",
      who: "Table of Olga",
      openLabel: "Open",
      deleteLabel: "Delete",
      confirming: false,
      label: "Run, online copy",
      deleteName: "Delete the online copy of Run",
    };
    const el = await mount<McSagaVolumes>("mc-saga-volumes", {
      model: { ...model("grid", true), copies: [copy], copiesHeading: "Online copies" },
    });
    expect(findAll(el, "mc-section-header")).toHaveLength(2);
    expect(findAll(el, "mc-saga-copy-row")).toHaveLength(1);
    expect(findAll(el, "mc-saga-tile")).toHaveLength(3);
    el.model = { ...model("list"), copies: [copy], copiesHeading: "Online copies" };
    await el.updateComplete;
    await Promise.resolve();
    expect(findAll(el, "mc-saga-copy-row")).toHaveLength(1);
  });

  it("draws no copies heading when there are none", async () => {
    const el = await mount("mc-saga-volumes", {
      model: { ...model("grid"), copies: [], copiesHeading: "Online copies" },
    });
    expect(findAll(el, "mc-section-header")).toHaveLength(0);
  });
});
