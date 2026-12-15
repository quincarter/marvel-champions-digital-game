/**
 * The host's own name and password for its room (#1454): one group of the lobby settings, only on a server that has room
 * passwords (a self-hosted one; the official server and a LAN game never show it). Each row opens the small text dialog
 * over the lobby (`scenes/room-text.ts`); the answer is sent as a `room-set`. Who is allowed, and the server's rule that
 * every room has a password, are the room's call: a refusal comes back as the usual line under the lobby.
 */
import type { LobbySettingsGroup, LobbySettingsItem } from "../../components/room-lobby/room-lobby.types.js";
import { t } from "../../i18n/translate.js";
import { roomTitleOf } from "../../view/room-lobby-model.js";
import { cleanRoomName } from "@mc/sync-worker/room-protocol";
import { keyed, type ModelCtx } from "./lobby-buttons.js";

export const ROOM_NAME_KEY = "room:name";
export const ROOM_PASSWORD_KEY = "room:password";
export const ROOM_PASSWORD_REMOVE_KEY = "room:password-remove";

/** The host's "Room" group, or none for a guest or a server without room passwords. */
export function roomDetailsGroups(ctx: ModelCtx): LobbySettingsGroup[] {
  const { st, api, ops } = ctx;
  const room = st.room;
  if (!st.isHost() || !room.roomPasswords) return [];

  const named = room.roomName ?? "";
  ctx.actions.set(ROOM_NAME_KEY, () =>
    ops.askRoomText("name", named, (text) => api.setRoomDetails({ name: cleanRoomName(text) })),
  );
  ctx.actions.set(ROOM_PASSWORD_KEY, () =>
    ops.askRoomText("change", "", (text) => api.setRoomDetails({ password: text })),
  );

  const items: LobbySettingsItem[] = [
    {
      kind: "choice",
      stop: ROOM_NAME_KEY,
      title: t("room.name.title"),
      detail: named ? named : (roomTitleOf(room) ?? t("room.name.none")),
      selected: false,
      pressable: true,
      command: { type: "setting", key: ROOM_NAME_KEY },
    },
    {
      kind: "choice",
      stop: ROOM_PASSWORD_KEY,
      title: t("room.password.title"),
      detail: t(room.roomHasPassword ? "room.password.on" : "room.password.off"),
      selected: false,
      pressable: true,
      command: { type: "setting", key: ROOM_PASSWORD_KEY },
    },
  ];
  // A server that asks for a password in every room would refuse it: the button is not offered.
  if (room.roomHasPassword && !room.roomPasswordRequired) {
    items.push({
      kind: "action",
      button: keyed(ctx, "setting", ROOM_PASSWORD_REMOVE_KEY, t("room.password.remove"), "secondary", () =>
        api.setRoomDetails({ password: null }),
      ),
    });
  }
  return [{ id: "room", heading: t("room.name.heading"), items }];
}
