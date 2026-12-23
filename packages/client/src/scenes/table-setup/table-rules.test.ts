/**
 * Set up the table says which table rules the game will have: this device's settings for its own game, the room's house
 * rules for a room's (issue #1655).
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { NO_ROOM, type RoomState } from "../../live/room-state.js";
import { setSeatContextSource } from "../../view/seat-context.js";
import { clearRoomTable, enterRoomSetup } from "../../view/room-table-setup.js";
import { initialSetupDraft } from "../../view/setup-draft.js";
import { deckOptionsOf, tableModelOf } from "./model.js";

vi.mock("../../session.js", async () => {
  const { defaultSettings } = await import("../../settings.js");
  const settings = { ...defaultSettings(), damageCostBeforeEncounterCard: true };
  return { appSession: () => ({ settings }) };
});
const seatDeckId = deckOptionsOf([])[0]!.deck.id as string;
const ruleRows = () =>
  tableModelOf(initialSetupDraft({ scenarioId: "rhino", seatDeckId, seed: 1 }), [])
    .summaryRows.filter((row) => row.label === "Table rule")
    .map((row) => row.value);

afterEach(() => {
  clearRoomTable();
  setSeatContextSource(null);
});

describe("the table rules in the summary", () => {
  it("are the settings' for a game on this device, all in one row", () => {
    expect(ruleRows()).toEqual(["Hero and ally of one name · Cost damage first"]);
  });

  it("are the room's for a room's table, whatever this device's settings say", () => {
    const room = { ...NO_ROOM, role: "host", settings: { tableRules: {} } } as unknown as RoomState;
    let rules: Record<string, unknown> = {};
    setSeatContextSource(() => ({ ...room, settings: { ...room.settings!, tableRules: rules } }));
    enterRoomSetup(2);
    expect(ruleRows()).toEqual([]);
    rules = { damageCostBeforeEncounterCard: true };
    expect(ruleRows()).toEqual(["Cost damage first"]);
  });
});
