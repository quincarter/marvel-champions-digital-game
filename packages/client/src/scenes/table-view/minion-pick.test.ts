import { expect, it, vi } from "vitest";
import { defaultSettings } from "../../settings.js";
import { appSession } from "../../session.js";
import { TABLE_LAYOUTS } from "../../table-layouts/index.js";
import { minionChoice, pickMinionLayout } from "./minion-pick.js";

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
