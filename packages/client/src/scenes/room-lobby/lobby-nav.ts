/**
 * Where the lobby's buttons go that leave it or open something over it: Set up the table, a seat's deck picker, the Mod
 * Store, the Civil War builder, the mode picker and the Epic sheets; and leaving the room (a host confirms first).
 * Also the scene-side operations the model builders' buttons call (`LobbyOps`).
 */
import type Phaser from "phaser";
import { civilWarSidesOffer } from "@mc/cards";
import { t } from "../../i18n/translate.js";
import type { RoomProblem, TeamId } from "../../live/room-state.js";
import {
  clearRoomTable,
  enterRoomSetup,
  placeholderSeats,
  ROOM_SEATS_DEFAULT,
  roomDraft,
} from "../../view/room-table-setup.js";
import { clampSeatCount, seatSpecsOf } from "../../view/room-table-setup.js";
import { dropTable, leaveRoom, setEpic } from "../../platform/room.js";
import { keepClosedRoomGame } from "../../platform/room-continue.js";
import { startSealing } from "../../view/competitive-seal.js";
import { openBuilderOn } from "../../view/civil-war-builder-model.js";
import type { CompetitivePlan } from "../../view/competitive-lobby-model.js";
import type { EpicPlan } from "../../view/epic-lobby-model.js";
import { tieBreaksOn } from "../../view/competitive-lobby-model.js";
import type { RoomModeId } from "../../view/room-mode-picker.js";
import { goToScreen } from "../../ui/transitions.js";
import { askToConfirm } from "../end-turn-confirm.js";
import type { EpicSheetData } from "../epic-sheet.js";
import { SCENES } from "../keys.js";
import type { ModStoreSceneData } from "../mod-store.js";
import type { OnlineData } from "../online.js";
import type { RoomDeckPickerData } from "../room-deck-picker.js";
import type { RoomModePickerData } from "../room-mode-picker.js";
import type { ScenarioSelectData } from "../scenario-select.js";
import type { TableSetupData } from "../table-setup.js";
import { newGameDraft } from "../title.js";
import { recordCall } from "./lobby-api.js";
import type { LobbyOps } from "./lobby-buttons.js";
import type { LobbyFlows } from "./lobby-start.js";
import type { LobbyHost } from "./lobby-state.js";

export interface LobbyNavDeps extends LobbyHost {
  readonly scene: Phaser.Scene;
  readonly flows: () => LobbyFlows;
  /** The screen is going: a resize no longer redraws it. */
  stopRedraw(): void;
  /** The scene's own `alive` flag goes false (the room closed under the player). */
  die(): void;
}

export class LobbyNav implements LobbyOps {
  readonly #d: LobbyNavDeps;

  constructor(deps: LobbyNavDeps) {
    this.#d = deps;
  }

  // ---- Leaving -----------------------------------------------------------------------------------------------------

  leave(): void {
    const { st } = this.#d;
    if (st.isHost() && st.room.connection !== "ended" && !st.confirmLeave) {
      st.confirmLeave = true;
      this.#d.redraw();
      return;
    }
    this.goTitle();
  }

  /** The room is gone (platform/room.ts already forgot it from recent rooms): drop the connection, show Play online's notice. */
  leaveClosed(problem: RoomProblem): void {
    const { st, scene } = this.#d;
    this.#d.die();
    // A seated guest whose game was running keeps it (the log is taken before the room is left): the notice offers it.
    const kept = keepClosedRoomGame(st.room, problem);
    leaveRoom();
    clearRoomTable();
    this.#d.stopRedraw();
    void kept.then((continueGameId) =>
      goToScreen(scene, SCENES.online, {
        closedNotice: problem,
        ...(continueGameId ? { continueGameId } : {}),
      } satisfies OnlineData),
    );
  }

  goTitle(): void {
    // A host who got here confirmed "close room": the room closes for everyone, not just this socket.
    leaveRoom({ closeRoom: this.#d.st.isHost() });
    clearRoomTable();
    this.#d.stopRedraw();
    goToScreen(this.#d.scene, SCENES.title);
  }

  // ---- Opening other screens ---------------------------------------------------------------------------------------

  setUpTable(): void {
    const { st, scene } = this.#d;
    if (!st.isHost()) return;
    enterRoomSetup(st.room.seats.length || ROOM_SEATS_DEFAULT);
    this.#d.stopRedraw();
    const draft = roomDraft();
    // No heroes here: every player brings their own deck, so the table has one placeholder per lobby seat.
    if (draft) {
      const seated = { ...draft, seats: placeholderSeats(st.room.seats.length || ROOM_SEATS_DEFAULT) };
      goToScreen(scene, SCENES.setup, { draft: seated } satisfies TableSetupData);
    } else goToScreen(scene, SCENES.scenarioSelect, { draft: newGameDraft() } satisfies ScenarioSelectData);
  }

  /** The host changes the number of seats (one to four); a seat someone holds is not dropped by accident. */
  setSeatCount(count: number): void {
    const { st, api } = this.#d;
    const next = clampSeatCount(count);
    if (next === st.room.seats.length) return;
    api.setLobby({ seats: seatSpecsOf(next) });
  }

  /** Opens the deck picker for a seat: mine ("Choose your deck") or, for the host, any seat ("Set deck"). */
  pickDeck(seat: string, preset: boolean): void {
    const { st, scene } = this.#d;
    this.#d.stopRedraw();
    goToScreen(scene, SCENES.roomDeckPicker, {
      seat,
      preset,
      ...(st.preview ? { preview: st.room } : {}),
    } satisfies RoomDeckPickerData);
  }

  /** The Mod Store, opened on a pack; its Back returns here (the room stays joined). */
  modStore(mod: string): void {
    this.#d.stopRedraw();
    goToScreen(this.#d.scene, SCENES.modStore, { packId: mod, returnTo: SCENES.roomLobby } satisfies ModStoreSceneData);
  }

  /** The host's seat for this team: the other team's scenario is sealed in the Civil War builder. */
  openSeal(team: TeamId): void {
    if (this.#d.st.preview) return recordCall(`openSeal(${team})`);
    const first = civilWarSidesOffer().find((side) => side.side === team)?.leaders[0]?.scenarioId;
    if (!first) return;
    startSealing(team);
    const entry = openBuilderOn(newGameDraft(), first);
    this.#d.stopRedraw();
    goToScreen(this.#d.scene, SCENES.civilWarBuilder, { draft: entry.draft, step: 1 });
  }

  /** The host's game mode picker: the boxes choose, and `choose` is the lobby's own (a mode already in force does nothing). */
  openModePicker(current: RoomModeId, choose: (mode: RoomModeId) => void): void {
    const { scene, st } = this.#d;
    if (scene.scene.isActive(SCENES.roomModePicker)) return;
    scene.scene.launch(SCENES.roomModePicker, {
      current,
      onChoose: choose,
      watch: !st.preview,
    } satisfies RoomModePickerData);
  }

  epicSheet(data: EpicSheetData): void {
    const { scene, st } = this.#d;
    const given = st.preview ? ({ ...data, preview: st.room } as EpicSheetData) : data;
    if (!scene.scene.isActive(SCENES.epicSheet)) scene.scene.launch(SCENES.epicSheet, given);
  }

  // ---- What the host's buttons send --------------------------------------------------------------------------------

  sendPlan(plan: EpicPlan): void {
    if (this.#d.st.preview) recordCall(`setEpic(${plan.tables.length}t)`);
    else setEpic(plan.tables, plan.pods, plan.seats);
  }

  sendCompetitive(plan: CompetitivePlan): void {
    const { st, api } = this.#d;
    if (st.preview) recordCall(`setCompetitive(${plan.length}s)`);
    else api.setCompetitive(plan, tieBreaksOn(st.room));
  }

  watchTable(table: string): void {
    void this.#d.flows().watchTableFromLobby(table);
  }

  dropTable(table: string): void {
    if (!this.#d.st.preview) dropTable(table);
  }

  retryStart(): void {
    this.#d.flows().retryTableStart();
  }

  confirm(title: string, body: string, confirm: string, run: () => void): void {
    askToConfirm(this.#d.scene, title, body, confirm, run);
  }

  pickHostSide(team: TeamId): void {
    this.#d.st.hostPick = team;
    this.#d.redraw();
  }

  /** What Take over asks before the host acts for someone (or a vacant seat). */
  confirmTakeOver(hero: string, name: string, vacant: boolean, run: () => void): void {
    askToConfirm(
      this.#d.scene,
      t(vacant ? "takeover.vacantTitle" : "takeover.title", { name, hero }),
      t(vacant ? "takeover.vacantBody" : "takeover.body", { name, hero }),
      t("takeover.confirm"),
      run,
    );
  }
}
