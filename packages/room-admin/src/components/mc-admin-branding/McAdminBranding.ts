import { BaseStyles, BlockStyles, InkTextStyles } from "@mc/ui/panel";
import { ROOM_PICTURES, type RoomBranding } from "@mc/sync-worker/room-branding";
import { html, LitElement, type PropertyDeclarations } from "lit";
import type { PictureResult, PictureWork } from "../../protocol/admin-protocol.js";
import { text } from "../../store/admin.store.js";
import "../mc-admin-picture/mc-admin-picture.js";
import { McAdminBrandingStyles } from "./mc-admin-branding.styles.js";

/**
 * # Admin branding
 * The server's logo and background, one row each, with what players should know before uploading. Used on the settings
 * page and as a step of the setup.
 *
 * @element mc-admin-branding
 * @fires mc-admin-picture-pick - From a row: `AdminPicturePickDetail`.
 * @fires mc-admin-picture-remove - From a row: `AdminPictureRemoveDetail`.
 */
export class McAdminBranding extends LitElement {
  static override styles = [BaseStyles, BlockStyles, InkTextStyles, McAdminBrandingStyles];

  static override properties: PropertyDeclarations = {
    branding: { attribute: false },
    name: { type: String },
    result: { attribute: false },
    work: { attribute: false },
  };

  declare branding: RoomBranding;
  /** The server's name. */
  declare name: string;
  declare result: PictureResult | null;
  declare work: PictureWork | null;

  constructor() {
    super();
    this.branding = {};
    this.name = "";
    this.result = null;
    this.work = null;
  }

  override render() {
    return html`${ROOM_PICTURES.map(
        (picture) =>
          html`<mc-admin-picture
            .picture=${picture}
            .pictureId=${this.branding[picture] ?? ""}
            .name=${this.name}
            .result=${this.result}
            .work=${this.work}
          ></mc-admin-picture>`,
      )}
      <p>${text.branding.note}</p>`;
  }
}
