import type { RoomPicture } from "@mc/sync-worker/room-branding";

/** What `mc-admin-picture-pick` carries: the file picked, as it is. The worker checks and shrinks it. */
export interface AdminPicturePickDetail {
  readonly picture: RoomPicture;
  readonly file: File;
}

/** What `mc-admin-picture-remove` carries. */
export interface AdminPictureRemoveDetail {
  readonly picture: RoomPicture;
}

declare global {
  interface HTMLElementEventMap {
    "mc-admin-picture-pick": CustomEvent<AdminPicturePickDetail>;
    "mc-admin-picture-remove": CustomEvent<AdminPictureRemoveDetail>;
  }
}
