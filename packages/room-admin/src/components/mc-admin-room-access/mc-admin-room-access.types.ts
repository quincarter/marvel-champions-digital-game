import type { AdminRoomChange } from "../../api/admin-api.types.js";

/** What `mc-admin-room-change` carries: the one change asked for, as `PATCH /api/rooms/<id>` takes it. */
export type AdminRoomChangeDetail = AdminRoomChange;

declare global {
  interface HTMLElementEventMap {
    "mc-admin-room-change": CustomEvent<AdminRoomChangeDetail>;
  }
}
