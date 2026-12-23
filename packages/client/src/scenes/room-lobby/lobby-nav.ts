/**
 * Where the lobby's buttons go that leave it or open something over it: Set up the table, a seat's deck picker, the Mod
 * Store, the Civil War builder, the mode picker and the Epic sheets; and leaving the room (a host confirms first).
 * Also the scene-side operations the model builders' buttons call (`LobbyOps`).
 */
import { tableRulesOn } from "@mc/engine";
import { civilWarSidesOffer } from "@mc/cards";
import type { CampaignStamp } from "../../campaign/campaign-stamp.js";
import { t } from "../../i18n/translate.js";
import type { RoomProblem, TeamId } from "../../live/room-state.js";
import {
  clearRoomTable,
  enterRoomSetup,
  placeholderSeats,
  ROOM_SEATS_DEFAULT,
  roomDraft,
} from "../../view/room-table-setup.js";
import { clampSeatCount, withSeatCount } from "../../view/room-table-setup.js";
import { dropTable, leaveEndedRoom, leaveRoom, setEpic } from "../../platform/room.js";
import { keepClosedRoomGame } from "../../platform/room-continue.js";
import { startSealing } from "../../view/competitive-seal.js";
import { openBuilderOn } from "../../view/civil-war-builder-model.js";
import type { CompetitivePlan } from "../../view/competitive-lobby-model.js";
import type { EpicPlan } from "../../view/epic-lobby-model.js";
import { tieBreaksOn } from "../../view/competitive-lobby-model.js";
import type { RoomModeId } from "../../view/room-mode-picker.js";
import type { ScreenHost } from "../../services/screen-host.js";
import { askToConfirm } from "../end-turn-confirm.js";
import type { EpicSheetData } from "../epic-sheet.js";
import { roomPasswordDialog } from "../room-password.js";
import type { RoomTextData } from "../room-text.js";
import { SCENES } from "../keys.js";
import type { ModStoreSceneData } from "../mod-store.js";
import type { OnlineData } from "../online.js";
import type { AccountSceneData } from "../account.js";
import type { RoomDeckPickerData } from "../room-deck-picker.js";
import type { RoomModePickerData } from "../room-mode-picker.js";
import type { RoomRunPickerData } from "../room-run-picker.js";
import type { SeatMoveSheetData } from "../../view/seat-move-model.js";
import type { CampaignDossierData } from "../campaign/routes.js";
import type { ScenarioSelectData } from "../scenario-select.js";
import type { TableSetupData } from "../table-setup.js";
import { newGameDraft } from "../title.js";
import { recordCall } from "./lobby-api.js";
import { loadCampaignBinding } from "./lobby-campaign-binding.js";
import type { LobbyOps } from "./lobby-buttons.js";
import { listRoomOn } from "./lobby-listing.js";
import type { LobbyFlows } from "./lobby-start.js";
import type { LobbyHost } from "./lobby-state.js";

export interface LobbyNavDeps extends LobbyHost {
  readonly host: ScreenHost;
  readonly flows: () => LobbyFlows;
  /** The screen stops drawing (the room closed under the player). */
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
    const { st, host } = this.#d;
    this.#d.die();
    // A seated guest whose game was running keeps it (the log is taken before the room is left): the notice offers it.
    const kept = keepClosedRoomGame(st.room, problem);
    leaveEndedRoom(problem);
    clearRoomTable();
    void kept.then((continueGameId) =>
      host.leave(SCENES.online, {
        closedNotice: problem,
        ...(continueGameId ? { continueGameId } : {}),
      } satisfies OnlineData),
    );
  }

  /** Asks for the server's password again, after a Cancel. */
  enterPassword(): void {
    const data = roomPasswordDialog("room");
    if (data) this.#d.host.launch(SCENES.roomServer, data);
  }

  goTitle(): void {
    // A host who got here confirmed "close room": the room closes for everyone, not just this socket.
    leaveRoom({ closeRoom: this.#d.st.isHost() });
    clearRoomTable();
    this.#d.host.leave(SCENES.title);
  }

  // ---- Opening other screens ---------------------------------------------------------------------------------------

  setUpTable(): void {
    const { st, host } = this.#d;
    if (!st.isHost()) return;
    enterRoomSetup(st.room.seats.length || ROOM_SEATS_DEFAULT, tableRulesOn(st.room.settings?.tableRules));
    const draft = roomDraft();
    // No heroes here: every player brings their own deck, so the table has one placeholder per lobby seat.
    if (draft) {
      const seated = { ...draft, seats: placeholderSeats(st.room.seats.length || ROOM_SEATS_DEFAULT) };
      host.leave(SCENES.setup, { draft: seated } satisfies TableSetupData);
    } else host.leave(SCENES.scenarioSelect, { draft: newGameDraft() } satisfies ScenarioSelectData);
  }

  /** The host changes the number of seats (one to four); a seat someone holds is not dropped by accident. */
  setSeatCount(count: number): void {
    const { st, api } = this.#d;
    const next = clampSeatCount(count);
    if (next === st.room.seats.length) return;
    api.setLobby({ seats: withSeatCount(st.room.seats, next) });
  }

  /** Opens the deck picker for a seat: mine ("Choose your deck") or, for the host, any seat ("Set deck"). */
  pickDeck(seat: string, preset: boolean): void {
    const { st, host } = this.#d;
    host.leave(SCENES.roomDeckPicker, {
      seat,
      preset,
      ...(st.preview ? { preview: st.room } : {}),
    } satisfies RoomDeckPickerData);
  }

  /** The Mod Store, opened on a pack; its Back returns here (the room stays joined). */
  modStore(mod: string): void {
    this.#d.host.leave(SCENES.modStore, { packId: mod, returnTo: SCENES.roomLobby } satisfies ModStoreSceneData);
  }

  /** The host's seat for this team: the other team's scenario is sealed in the Civil War builder. */
  openSeal(team: TeamId): void {
    if (this.#d.st.preview) return recordCall(`openSeal(${team})`);
    const first = civilWarSidesOffer().find((side) => side.side === team)?.leaders[0]?.scenarioId;
    if (!first) return;
    startSealing(team);
    const entry = openBuilderOn(newGameDraft(), first);
    this.#d.host.leave(SCENES.civilWarBuilder, { draft: entry.draft, step: 1 });
  }

  /** The host's game mode picker: the boxes choose, and `choose` is the lobby's own (a mode already in force does nothing). */
  openModePicker(current: RoomModeId, choose: (mode: RoomModeId) => void): void {
    const { host, st } = this.#d;
    if (host.isActive(SCENES.roomModePicker)) return;
    host.launch(SCENES.roomModePicker, {
      current,
      onChoose: choose,
      watch: !st.preview,
    } satisfies RoomModePickerData);
  }

  /** Campaign mode: the host chooses which of their runs the room plays (the picker binds it). */
  openRunPicker(): void {
    const { host, st } = this.#d;
    if (host.isActive(SCENES.roomRunPicker)) return;
    host.launch(SCENES.roomRunPicker, { watch: !st.preview } satisfies RoomRunPickerData);
  }

  /** "Move to another device": the claim code sheet over the lobby. The dev preview has no room to ask, so it only records. */
  openSeatMove(): void {
    const { host, st } = this.#d;
    if (st.preview) return recordCall("openSeatMove()");
    if (host.isActive(SCENES.seatMove)) return;
    host.launch(SCENES.seatMove, { sheet: "code" } satisfies SeatMoveSheetData);
  }

  /** A LAN room's "QR code": the room code and a QR code of its link, over the lobby. The dev preview records it too (`&lan=1` gives the preview room a LAN server, so the sheet stays up). */
  openLanQr(): void {
    const { host, st } = this.#d;
    if (st.preview) recordCall("openLanQr()");
    if (host.isActive(SCENES.seatMove)) return;
    host.launch(SCENES.seatMove, { sheet: "lan" } satisfies SeatMoveSheetData);
  }

  /** The host stops the campaign: the room plays no run, with the seats and mods a plain host lobby has. */
  /** True once the room is told to stop; false when the code did not load (the player is told and may try again). */
  async stopCampaign(): Promise<boolean> {
    if (this.#d.st.preview) {
      recordCall("clearCampaignRun()");
      return true;
    }
    // Loaded here: a room that never plays a campaign never loads the campaign room's code.
    try {
      (await loadCampaignBinding()).clearCampaignRun();
      return true;
    } catch {
      this.#d.say(t("room.campaign.fail.lobby"));
      this.#d.redraw();
      return false;
    }
  }

  /**
   * The conflict prompt's Replace: swaps this device's diverged copy for the table's (guest). `expected` is the stamp the
   * prompt was computed from, so only that copy is discarded. Loaded here, like Stop: a room that never plays a campaign
   * never loads the campaign room's code.
   */
  async replaceCopy(expected?: CampaignStamp): Promise<void> {
    const { st } = this.#d;
    const runId = st.room.settings?.campaign?.runId;
    if (!runId) return;
    if (st.preview) return recordCall(`replaceCopyWithTable(${runId})`);
    let replaced = false;
    try {
      replaced = await (await loadCampaignBinding()).replaceCopyWithTable(runId, expected);
    } catch {
      replaced = false;
    }
    if (!replaced && this.#d.alive()) this.#d.say(t("room.resume.replaceFailed"));
    this.#d.redraw();
  }

  /** The conflict prompt's Keep mine: leaves the room; this device's copy is not touched. */
  keepMine(): void {
    if (this.#d.st.preview) return recordCall("keepMine()");
    this.goTitle();
  }

  /** The campaign log, read from the copy the host sent (no run of this device's own is opened or stored). */
  openCampaignLog(): void {
    const { st, host } = this.#d;
    const copy = st.room.campaignCopy;
    if (!copy) return;
    if (st.preview) return recordCall("openCampaignLog()");
    host.leave(SCENES.campaignDossier, {
      runId: copy.runId,
      tab: "log",
      fromRoom: true,
    } satisfies CampaignDossierData);
  }

  epicSheet(data: EpicSheetData): void {
    const { host, st } = this.#d;
    const given = st.preview ? ({ ...data, preview: st.room } as EpicSheetData) : data;
    if (!host.isActive(SCENES.epicSheet)) host.launch(SCENES.epicSheet, given);
  }

  // ---- What the host's buttons send --------------------------------------------------------------------------------

  say(text: string): void {
    this.#d.say(text);
    this.#d.redraw();
  }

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

  askRoomText(mode: "name" | "change", value: string, done: (text: string) => void): void {
    const { st, host } = this.#d;
    if (st.preview) return recordCall(`askRoomText(${mode})`);
    if (host.isActive(SCENES.roomText)) return;
    host.launch(SCENES.roomText, {
      wrong: false,
      mode,
      value,
      ...(mode === "name" && st.room.me ? { placeholder: t("online.livePublic", { host: st.room.me.name }) } : {}),
      onDone: done,
      onCancel: () => {},
    } satisfies RoomTextData);
  }

  confirm(
    title: string,
    body: string,
    confirm: string,
    run: () => void,
    alt?: { readonly label: string; readonly run: () => void },
  ): void {
    askToConfirm(this.#d.host, title, body, confirm, run, undefined, alt);
  }

  /** Listing needs an account (#1598): the host is told, and Open Account leaves for the Account page, whose Back returns here. */
  listRoom(): void {
    const d = this.#d;
    void listRoomOn({
      st: d.st,
      api: d.api,
      alive: () => d.alive(),
      say: (text) => d.say(text),
      redraw: () => d.redraw(),
      askAccount: () =>
        this.confirm(
          t("room.listed.needsAccountTitle"),
          t("room.listed.needsAccount"),
          t("room.listed.openAccount"),
          () => d.host.leave(SCENES.account, { from: SCENES.roomLobby } satisfies AccountSceneData),
        ),
    });
  }

  pickHostSide(team: TeamId): void {
    this.#d.st.hostPick = team;
    this.#d.redraw();
  }

  /** What Take over asks before the host acts for someone (or a vacant seat). */
  confirmTakeOver(hero: string, name: string, vacant: boolean, run: () => void): void {
    askToConfirm(
      this.#d.host,
      t(vacant ? "takeover.vacantTitle" : "takeover.title", { name, hero }),
      t(vacant ? "takeover.vacantBody" : "takeover.body", { name, hero }),
      t("takeover.confirm"),
      run,
    );
  }
}
