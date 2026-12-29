import type { GameState } from "@mc/engine";
import { describe, expect, it, vi } from "vitest";
import { defaultSettings } from "../settings.js";
import { NO_ROOM, type RoomState } from "../live/room-state.js";
import {
  chooseTableLayout,
  currentTableLayout,
  DEFAULT_TABLE_LAYOUT_ID,
  TABLE_LAYOUTS,
  watchTableLayout,
} from "../table-layouts/index.js";
import { devTableLayout } from "../table-layouts/dev-table-layout.js";
import { keyboardGroupsOf, padLayerSectionsOf } from "./controls-rows.js";
import { tableDensityRowInfoOf } from "./settings-rows.js";
import { settingsTabsOf } from "./settings-sections.js";
import {
  layoutChoicesOf,
  layoutNoteOf,
  nextSettingsAfterTableLayout,
  tableDensityOffered,
  tableLayoutFor,
  tableViewOffered,
} from "./table-view-model.js";

it("offers Table density on every layout with two looks, and says so where the table has one", () => {
  expect(tableDensityOffered(null)).toBe(false);
  for (const { id } of TABLE_LAYOUTS.slice(1, 3)) expect(tableDensityOffered(id), id).toBe(true);
  const said = [true, false].map((offered) => tableDensityRowInfoOf(defaultSettings(), offered).detail);
  expect(said[0]).not.toContain("Classic");
  expect(said[1]).toContain("Classic");
});

const one = TABLE_LAYOUTS.slice(0, 1);
const two = [...one, devTableLayout(currentTableLayout())];
const picked = (saved: string | null) =>
  layoutChoicesOf({ tableLayout: saved }, two)
    .filter((choice) => choice.selected)
    .map((choice) => choice.id);

describe("Table view's choices", () => {
  it("is offered only once there is a second layout to pick", () => {
    expect(tableViewOffered(one)).toBe(false);
    expect(tableViewOffered(two)).toBe(true);
  });

  it("marks the saved layout, and the first one for none saved or one since removed", () => {
    expect(picked("dev-mirror")).toEqual(["dev-mirror"]);
    expect(picked(null)).toEqual([TABLE_LAYOUTS[0]!.id]);
    expect(picked("a layout since removed")).toEqual([TABLE_LAYOUTS[0]!.id]);
  });

  it("marks what is really on the table when the saved layout cannot be fetched here, and says why", async () => {
    const offline = [...TABLE_LAYOUTS, { ...two.at(-1)!, load: () => Promise.reject(new Error("offline")) }];
    const saved = { tableLayout: "dev-mirror" };
    const changed = vi.fn();
    const stop = watchTableLayout(changed);
    await chooseTableLayout(saved.tableLayout, offline);
    await Promise.resolve();
    // Whatever shows the choice draws again, though nobody picked anything on this device.
    expect(changed).toHaveBeenCalled();
    stop();
    const marked = () => layoutChoicesOf(saved, two).filter(({ selected }) => selected);
    expect(marked().map(({ id }) => id)).toEqual([TABLE_LAYOUTS[0]!.id]);
    expect(layoutNoteOf(saved.tableLayout)).toBeTruthy();
    await chooseTableLayout(saved.tableLayout, two);
    expect(marked().map(({ id }) => id)).toEqual(["dev-mirror"]);
    expect(layoutNoteOf(saved.tableLayout)).toBeNull();
    await chooseTableLayout(null);
  });

  it("words each layout from its own entry, in the player's language", () => {
    expect(layoutChoicesOf({ tableLayout: null }, two, "es")[1]).toMatchObject({
      name: "Espejo",
      about: "Izquierda y derecha cambiadas",
    });
  });

  it("changes nothing but the layout", () => {
    expect(nextSettingsAfterTableLayout(defaultSettings(), "dev-mirror")).toEqual({
      ...defaultSettings(),
      tableLayout: "dev-mirror",
    });
  });
});

describe("Table view's way in", () => {
  it("is a shortcut in Controls, for keys or pad, only while there is a choice", () => {
    const rows = [
      ...keyboardGroupsOf("left").flatMap((section) => section.rows),
      ...padLayerSectionsOf("xbox", false).flatMap((section) => section.rows),
    ];
    expect(rows.length).toBeGreaterThan(10);
    expect(rows.some((row) => row.id === "tableView")).toBe(tableViewOffered());
  });

  it("is the first section of Display in Settings when it is offered, and not there otherwise", () => {
    const display = (tableView: boolean) =>
      settingsTabsOf({ guideRowIds: [], cardHover: true, tableView })
        .find((tab) => tab.id === "display")!
        .sections.map((section) => section.id);
    expect(display(false)).not.toContain("table-view");
    expect(display(true)[0]).toBe("table-view");
  });
});

describe("the layout a game's table is drawn with", () => {
  const saved = { tableLayout: "dev-mirror" };
  const teams = [{}, {}] as unknown as NonNullable<GameState["teams"]>;
  const playing: RoomState = {
    ...NO_ROOM,
    role: "guest",
    seats: [{ id: "s1", player: "p1" } as unknown as RoomState["seats"][number]],
  };
  const epic = {} as unknown as NonNullable<RoomState["epic"]>;

  it("is the one picked, alone or in a room", () => {
    expect(tableLayoutFor(saved, { teams: [] }, NO_ROOM)).toBe("dev-mirror");
    expect(tableLayoutFor(saved, { teams: [] }, playing)).toBe("dev-mirror");
  });

  it("is Classic for two teams, and for a table of an Epic game", () => {
    expect(tableLayoutFor(saved, { teams }, NO_ROOM)).toBe(DEFAULT_TABLE_LAYOUT_ID);
    expect(tableLayoutFor(saved, { teams: [] }, { ...playing, epic })).toBe(DEFAULT_TABLE_LAYOUT_ID);
  });
});
