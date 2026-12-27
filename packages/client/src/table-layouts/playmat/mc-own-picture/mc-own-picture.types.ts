import type { OwnPictureFit } from "../own-picture.js";

export interface OwnPictureFileDetail {
  readonly file: File;
}

export interface OwnPictureFitDetail {
  readonly fit: OwnPictureFit;
}

declare global {
  interface HTMLElementEventMap {
    "mc-own-file": CustomEvent<OwnPictureFileDetail>;
    "mc-own-fit": CustomEvent<OwnPictureFitDetail>;
    "mc-own-use": CustomEvent<null>;
    "mc-own-remove": CustomEvent<null>;
  }
}
