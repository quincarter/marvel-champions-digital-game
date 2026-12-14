import type {
  AdminPicturePickDetail,
  AdminPictureRemoveDetail,
} from "../components/mc-admin-picture/mc-admin-picture.types.js";
import { send } from "../store/admin.store.js";

/** What a page does with the events of `mc-admin-branding`: asks the worker. */
export const sendPick = ({ detail }: CustomEvent<AdminPicturePickDetail>): void =>
  send({ type: "set-picture", picture: detail.picture, file: detail.file });

export const sendRemove = ({ detail }: CustomEvent<AdminPictureRemoveDetail>): void =>
  send({ type: "remove-picture", picture: detail.picture });
