import type { RoomModeInfoModel } from "../../../components/room-mode/mc-room-mode-info/mc-room-mode-info.types.js";
import type { RoomModeTileModel } from "../../../components/room-mode/mc-room-mode-tile/mc-room-mode-tile.types.js";

/** Everything the picker shows, already translated. */
export interface RoomModePickerModel {
  /** "Choose a game mode". */
  readonly title: string;
  /** The three boxes, in order. */
  readonly tiles: readonly RoomModeTileModel[];
  /** The mode in focus: what the pointer or the ring is over, else the pick. */
  readonly info: RoomModeInfoModel;
  readonly cancelLabel: string;
  /** "Play Epic", or "Now: Standard" while the pick is the room's mode. */
  readonly playLabel: string;
  /** Why Play does nothing (the pick is the room's mode), or undefined. */
  readonly playDisabled: string | undefined;
}
