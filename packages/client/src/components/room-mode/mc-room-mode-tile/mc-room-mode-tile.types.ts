import type { RoomModeId } from "../../../view/room-mode-picker.js";

/** One box of the game mode picker. */
export interface RoomModeTileModel {
  readonly mode: RoomModeId;
  /** "Standard", already translated. */
  readonly title: string;
  readonly tagline: string;
  /** The villain pictures that front the box: one, or two split across its middle ("VS"). Null is a plain ink slot. */
  readonly art: readonly (string | null)[];
  /** This is the pick: a red frame and a check flag, so it reads without colour. */
  readonly picked: boolean;
  /** The flag's mark. */
  readonly flag: string;
}
