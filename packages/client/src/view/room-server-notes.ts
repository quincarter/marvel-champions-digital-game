import { t } from "../i18n/translate.js";
import { sameVersion, type RoomServerCheck } from "../live/room-server.js";
import type { RoomServerNote } from "../views/online/mc-room-server-dialog/mc-room-server-dialog.types.js";

/** The check of one typed text: still running (`result` null) or answered. */
export interface CheckedRoomServer {
  readonly text: string;
  readonly result: RoomServerCheck | null;
}

/** The lines under the field for the last check: what was found, or why the address can't be used. */
export function roomServerNotesOf(checked: CheckedRoomServer | null, gameVersion: string): RoomServerNote[] {
  if (!checked) return [];
  const { result } = checked;
  if (!result) return [{ tone: "info", text: t("online.roomServerChecking") }];
  if (!result.ok) return [{ tone: "error", text: t(`online.roomServerError.${result.reason}`) }];
  const notes: RoomServerNote[] = [
    {
      tone: "ok",
      text: t("online.roomServerFound", { name: result.info.name, version: result.info.version }),
    },
  ];
  if (!sameVersion(result.info.version, gameVersion)) {
    notes.push({
      tone: "warn",
      text: t("online.roomServerVersionDiffers", { game: gameVersion, version: result.info.version }),
    });
  }
  return notes;
}
