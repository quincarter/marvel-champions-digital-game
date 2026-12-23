/** What every model builder shares: the context it reads and the one way it makes a button. */
import type { PackLeases } from "../../art/pack-art.js";
import type { LobbyButtonKind, LobbyButtonModel, LobbyEvent } from "../../components/room-lobby/room-lobby.types.js";
import type { TeamId } from "../../live/room-state.js";
import type { CompetitivePlan } from "../../view/competitive-lobby-model.js";
import type { EpicPlan } from "../../view/epic-lobby-model.js";
import type { RoomModeId } from "../../view/room-mode-picker.js";
import type { EpicSheetData } from "../epic-sheet.js";
import type { RoomApi } from "./lobby-api.js";
import type { LobbyState } from "./lobby-state.js";

/** What a model builder's buttons do that needs the scene: sending a plan, opening another screen or sheet. */
export interface LobbyOps {
  /** A line in the footer for a few seconds: why a press did nothing. */
  say(text: string): void;
  sendPlan(plan: EpicPlan): void;
  sendCompetitive(plan: CompetitivePlan): void;
  epicSheet(data: EpicSheetData): void;
  openSeal(team: TeamId): void;
  watchTable(table: string): void;
  dropTable(table: string): void;
  retryStart(): void;
  /** The host types a room name or password in the small dialog over the lobby (#1454); an empty name takes the name away. */
  askRoomText(mode: "name" | "change", value: string, done: (text: string) => void): void;
  confirm(
    title: string,
    body: string,
    confirm: string,
    run: () => void,
    alt?: { readonly label: string; readonly run: () => void },
  ): void;
  openModePicker(current: RoomModeId, choose: (mode: RoomModeId) => void): void;
  pickHostSide(team: TeamId): void;
  /** Campaign mode: the host's run picker over the lobby. */
  openRunPicker(): void;
  /** The player's own seat: the sheet that moves it to another device opens over the lobby (#886). */
  openSeatMove(): void;
  /** A LAN room: the sheet with its room code and a QR code of its link opens over the lobby (#956). */
  openLanQr(): void;
  /** The host turns "List this room in Live now" on in a room that asks for an account to list it (#1598). */
  listRoom(): void;
  /** The host stops the room's campaign (the room plays no run again). */
  stopCampaign(): Promise<boolean>;
}

export interface ModelCtx {
  readonly st: LobbyState;
  readonly leases: PackLeases;
  readonly installed: readonly { id: string; version: string; name: string }[];
  readonly phone: boolean;
  /** The design gutter beside the page (the header strip's room is what is left of the width). */
  readonly gutter: number;
  /** What a press on a keyed button does (settings, Epic and Competitive buttons), rebuilt every draw. */
  readonly actions: Map<string, () => void>;
  readonly ops: LobbyOps;
  readonly api: RoomApi;
}

export interface ButtonExtras {
  readonly selected?: boolean;
  readonly enabled?: boolean;
  readonly reason?: string;
  readonly aria?: string;
  readonly display?: boolean;
}

export function button(
  stop: string,
  label: string,
  kind: LobbyButtonKind,
  command: LobbyEvent,
  extras: ButtonExtras = {},
): LobbyButtonModel {
  return {
    stop,
    label,
    kind,
    command,
    ...(extras.selected ? { selected: true } : {}),
    ...(extras.enabled === false ? { enabled: false } : {}),
    ...(extras.reason ? { reason: extras.reason } : {}),
    ...(extras.aria ? { aria: extras.aria } : {}),
    ...(extras.display ? { display: true } : {}),
  };
}

/**
 * A keyed button of the settings, Epic or Competitive panel: its stop key is its command's key, and what it does is
 * registered in `ctx.actions` for the scene to run when the event arrives.
 */
export function keyed(
  ctx: ModelCtx,
  type: "setting" | "epic" | "competitive",
  key: string,
  label: string,
  kind: LobbyButtonKind,
  run: () => void,
  extras: ButtonExtras = {},
): LobbyButtonModel {
  ctx.actions.set(key, run);
  return button(key, label, kind, { type, key }, extras);
}
