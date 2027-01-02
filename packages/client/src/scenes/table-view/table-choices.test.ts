import { expect, it, vi } from "vitest";
import { defaultSettings } from "../../settings.js";
import { appSession } from "../../session.js";
import { TABLE_LAYOUTS } from "../../table-layouts/index.js";
import {
  formChoice,
  labelChoice,
  minionChoice,
  pickFormPicker,
  pickMinionLayout,
  pickStackFront,
  pickVillainLabels,
  stackChoice,
} from "./table-choices.js";

const app = vi.hoisted(() => ({ settings: {} as ReturnType<typeof import("../../settings.js").defaultSettings> }));
vi.mock("../../session.js", () => ({ appSession: () => app }));

it("saves the Minions pick, and offers it only where the layout uses it", () => {
  app.settings = { ...defaultSettings(), tableLayout: TABLE_LAYOUTS.find((layout) => layout.minionLayouts)!.id };
  pickMinionLayout("stack");
  expect(appSession().settings.minionLayout).toBe("stack");
  expect(minionChoice()!.cells.find((cell) => cell.selected)!.stop).toBe("option:minions-stack");
  appSession().settings = { ...appSession().settings, tableLayout: null };
  expect(minionChoice()).toBeNull();
});

it("saves the Stacked cards pick, and offers it only where the layout stacks cards", () => {
  app.settings = { ...defaultSettings(), tableLayout: TABLE_LAYOUTS.find((layout) => layout.minionLayouts)!.id };
  expect(stackChoice()!.cells.map((cell) => [cell.stop, cell.selected])).toEqual([
    ["option:stacks-auto", true],
    ["option:stacks-art", false],
    ["option:stacks-card", false],
  ]);
  pickStackFront("card");
  expect(appSession().settings.stackFront).toBe("card");
  pickStackFront("none of them");
  expect(appSession().settings.stackFront).toBe("card");
  appSession().settings = { ...appSession().settings, tableLayout: null };
  expect(stackChoice()).toBeNull();
});

it("saves the Forms pick, and offers it only where the layout uses it", () => {
  app.settings = { ...defaultSettings(), tableLayout: TABLE_LAYOUTS.find((layout) => layout.formPickers)!.id };
  expect(formChoice()!.cells.map((cell) => [cell.stop, cell.selected])).toEqual([
    ["option:forms-panels", true],
    ["option:forms-cards", false],
    ["option:forms-buttons", false],
  ]);
  pickFormPicker("cards");
  expect(appSession().settings.formPicker).toBe("cards");
  pickFormPicker("none of them");
  expect(appSession().settings.formPicker).toBe("cards");
  appSession().settings = { ...appSession().settings, tableLayout: null };
  expect(formChoice()).toBeNull();
});

it("saves where the villain's labels stand, and offers it only where the layout moves them", () => {
  app.settings = { ...defaultSettings(), tableLayout: TABLE_LAYOUTS.find((layout) => layout.villainLabels)!.id };
  pickVillainLabels("above");
  expect(appSession().settings.villainLabels).toBe("above");
  expect(labelChoice()!.cells.find((cell) => cell.selected)!.stop).toBe("option:labels-above");
  appSession().settings = { ...appSession().settings, tableLayout: null };
  expect(labelChoice()).toBeNull();
});
