/** The host's table as the lobby reads it: the game the kept draft makes, the packs it uses, the words Start answers with. */
import { currentScenarios } from "../../content/pool.js";
import type { SessionConfig } from "../../engine/host.js";
import type { RoomGameBase } from "../../live/room-start.js";
import { loadedPacks } from "../../packs/pack-registry.js";
import { withLoadedPacks } from "../../packs/game-packs.js";
import { tableRulesOf, type Settings } from "../../settings.js";
import { competitiveStartBlock } from "../../view/competitive-lobby-model.js";
import { epicStartBlock } from "../../view/epic-lobby-model.js";
import { roomBaseConfig, roomDraft } from "../../view/room-table-setup.js";
import { startBlock, type Words } from "../../view/room-lobby-model.js";
import type { LobbyState } from "./lobby-state.js";
import { campaignFinished } from "./lobby-campaign-model.js";
import { hostStampOf } from "../../live/campaign-host-stamp.js";
import { resumeOfRoom } from "../../live/campaign-resume-room.js";

export const installedPacks = (): readonly { id: string; version: string; name: string }[] =>
  loadedPacks().map((p) => ({ id: p.id, version: p.version, name: p.name }));

export class LobbyTable {
  #cache: {
    readonly draft: string;
    readonly rule: boolean;
    readonly packs: string;
    readonly seats: number;
    readonly base: RoomGameBase;
  } | null = null;

  readonly #st: LobbyState;

  constructor(st: LobbyState) {
    this.#st = st;
  }

  /** The game the kept draft makes without its players, with the lobby's house rules, or null while the table is not set up. */
  base(): RoomGameBase | null {
    const draft = roomDraft();
    if (!draft) return null;
    // Built again only when the draft, the seat count, the loaded packs or the house rule change (every draw asks).
    const rule = this.#st.room.settings?.tableRules.sameNameHeroAllyConflict === true;
    const seats = this.#st.room.seats.length;
    const packs = loadedPacks()
      .map((p) => `${p.id}@${p.version}`)
      .join(",");
    // The draft is compared by value: Table setup may edit the kept object in place.
    const draftKey = JSON.stringify(draft);
    const cached = this.#cache;
    if (cached && cached.draft === draftKey && cached.rule === rule && cached.packs === packs && cached.seats === seats)
      return cached.base;
    const scenario = currentScenarios().find((sc) => (sc.id as string) === draft.scenarioId);
    const settings = { sameNameHeroAllyConflict: rule } as Pick<Settings, "sameNameHeroAllyConflict">;
    const base = roomBaseConfig(draft, Math.max(1, seats), scenario, tableRulesOf(settings));
    this.#cache = { draft: draftKey, rule, packs, seats, base };
    return base;
  }

  packsUsed(base: RoomGameBase | null): readonly { id: string; version: string }[] {
    if (!base) return [];
    const config: SessionConfig = { ...base, players: [] };
    return withLoadedPacks(config).packs?.map((p) => ({ id: p.id, version: p.version })) ?? [];
  }

  /** Why Start is off, or null when it can be pressed. */
  startWords(): Words | null {
    const room = this.#st.room;
    if (room.epic) return epicStartBlock(room);
    if (room.competitive) return competitiveStartBlock(room);
    // A campaign room opens the run's Briefing: the table is the run's, so only the seats and the build can stop it.
    if (room.settings?.campaign) {
      if (campaignFinished(room.settings.campaign)) return { key: "room.campaign.finished" };
      // A seat holder's copy is newer than the table's or another line: the host chooses before the run goes on.
      // The host's own newest stamp (as the hard gate reads it), once the campaign room module has registered it.
      const hostStamp = room.role === "host" ? hostStampOf(room.settings.campaign.runId) : undefined;
      const resume = resumeOfRoom(room, hostStamp);
      if (resume?.blocked) {
        // Only holders that have not answered yet: nothing differs, the host just waits for their copies.
        return {
          key: resume.blocks.every((b) => b.reason === "waiting")
            ? "room.start.resumeWaiting"
            : "room.start.resumeBlocked",
        };
      }
      // The last issue's game being over does not refuse the next: only a game still running does.
      return startBlock({ ...room, started: room.started && !room.gameOver }, { tableReady: true, packsUsed: [] });
    }
    const base = this.base();
    return startBlock(room, { tableReady: base !== null, packsUsed: this.packsUsed(base) });
  }
}
