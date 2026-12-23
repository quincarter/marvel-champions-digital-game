// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { roomLobbyFixture } from "../../view/room-lobby-fixture.js";
import { clearRoomTable, keepRoomDraft } from "../../view/room-table-setup.js";
import { initialSetupDraft } from "../../view/setup-draft.js";
import type { ModelCtx } from "./lobby-buttons.js";
import { settingsModel } from "./lobby-settings-model.js";
import type { LobbyState } from "./lobby-state.js";
import { LobbyTable } from "./lobby-table.js";

vi.mock("../../ui/campaign-chrome.js", () => ({ villainPicture: () => null }));
vi.mock("../../session.js", () => ({ appSession: () => ({ settings: { reducedMotion: false } }) }));

/** The house rules the host switched on in the lobby are the ones the room's game is made with (issue #1655). */
describe("a room's house rules", () => {
  afterEach(() => clearRoomTable());

  it("go into the game the table makes, and changing one builds it again", () => {
    keepRoomDraft(initialSetupDraft({ scenarioId: "rhino", seatDeckId: null, seed: 1 }));
    const room = { settings: { tableRules: {} as Record<string, unknown> }, seats: [{}, {}] };
    const table = new LobbyTable({ room } as unknown as LobbyState);
    expect(table.base()?.tableRules).toBeUndefined();
    room.settings.tableRules = { damageCostBeforeEncounterCard: true, epic: { start: null } };
    expect(table.base()?.tableRules).toEqual({ damageCostBeforeEncounterCard: true });
    room.settings.tableRules = { damageCostBeforeEncounterCard: true, sameNameHeroAllyConflict: true };
    expect(table.base()?.tableRules).toEqual({ sameNameHeroAllyConflict: true, damageCostBeforeEncounterCard: true });
  });

  it("are the host's to press, but not offered in a campaign room: a run keeps the ones it was signed with", () => {
    const rulesOf = (campaign?: object, game: object = {}) => {
      const base = roomLobbyFixture("host");
      const room = { ...base, ...game, settings: { ...base.settings!, ...(campaign ? { campaign } : {}) } };
      const st = { room, linkCopied: false, isHost: () => true };
      const ctx = { st, ops: {}, actions: new Map(), api: {}, installed: [], phone: false, gutter: 0 };
      return settingsModel(ctx as unknown as ModelCtx, true, false).groups.find((group) => group.id === "rules")?.items;
    };
    expect(rulesOf()).toMatchObject([
      { stop: "rule:sameNameHeroAllyConflict", pressable: true },
      { stop: "rule:damageCostBeforeEncounterCard", on: false, pressable: true },
    ]);
    // A running game keeps the rules it was made with; the next one may change them.
    expect(rulesOf(undefined, { started: true, gameOver: false })).toMatchObject([
      { pressable: false },
      { pressable: false },
    ]);
    expect(rulesOf(undefined, { started: true, gameOver: true })).toMatchObject([
      { pressable: true },
      { pressable: true },
    ]);
    // An Epic room fixes them for every table once it starts, even when this one is done.
    expect(rulesOf(undefined, { started: true, gameOver: true, epic: { start: { id: "g", seed: 1 } } })).toMatchObject([
      { pressable: false },
      { pressable: false },
    ]);
    expect(rulesOf({ runId: "r", campaignId: "gmw", name: "N", heroes: ["A"] })).toBeUndefined();
  });
});
