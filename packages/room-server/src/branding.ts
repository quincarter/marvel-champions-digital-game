/** The logo and the background of this server (#1454), kept in the data folder and served as they are. */
import { readFileSync, rmSync, statSync } from "node:fs";
import { createHash } from "node:crypto";
import { join } from "node:path";
import type { AdminPictureProblem } from "@mc/room-admin/api";
import {
  fitsRoomPicture,
  readRoomPicture,
  ROOM_PICTURE_BYTES,
  ROOM_PICTURES,
  type RoomBranding,
  type RoomPicture,
  type RoomPictureType,
} from "@mc/sync-worker/room-branding";
import { writeKeptBytes } from "./kept-file.js";

export interface KeptPicture {
  readonly id: string;
  readonly type: RoomPictureType;
  readonly bytes: Buffer;
}

const idOf = (bytes: Uint8Array): string => createHash("sha256").update(bytes).digest("hex").slice(0, 32);

/** A file that is no picture, moves or is too large for its place is left alone. */
function checked(picture: RoomPicture, bytes: Buffer): KeptPicture | null {
  const facts = readRoomPicture(bytes);
  return facts && fitsRoomPicture(picture, facts, bytes.length) ? { id: idOf(bytes), type: facts.type, bytes } : null;
}

/** The pictures a server has. With no folder (a LAN game, the official service, tests) it keeps them only while it runs. */
export class Branding {
  readonly #pictures = new Map<RoomPicture, KeptPicture>();

  constructor(private readonly folder: string | null = null) {
    if (folder === null) return;
    for (const picture of ROOM_PICTURES) {
      try {
        const file = this.#file(picture, folder);
        // A foreign file is not read into memory when it is far larger than a picture may be.
        if (statSync(file).size > ROOM_PICTURE_BYTES[picture]) continue;
        const kept = checked(picture, readFileSync(file));
        if (kept) this.#pictures.set(picture, kept);
      } catch {
        // No file, or one that can't be read: the server starts without that picture.
      }
    }
  }

  /** What `/health` says. */
  get ids(): RoomBranding {
    return Object.fromEntries([...this.#pictures].map(([picture, { id }]) => [picture, id]));
  }

  /** The picture, if `id` is the one it is now. */
  get(picture: RoomPicture, id: string): KeptPicture | null {
    const kept = this.#pictures.get(picture);
    return kept?.id === id ? kept : null;
  }

  /** Keeps the picture in place of the one there was; the reason it can't be, or null. */
  set(picture: RoomPicture, bytes: Buffer): AdminPictureProblem | null {
    if (bytes.length > ROOM_PICTURE_BYTES[picture]) return "too-large";
    const facts = readRoomPicture(bytes);
    if (!facts || facts.moves) return "bad-picture";
    if (!fitsRoomPicture(picture, facts, bytes.length)) return "too-large";
    if (this.folder !== null) writeKeptBytes(this.#file(picture, this.folder), bytes);
    this.#pictures.set(picture, { id: idOf(bytes), type: facts.type, bytes });
    return null;
  }

  remove(picture: RoomPicture): void {
    if (this.folder !== null) rmSync(this.#file(picture, this.folder), { force: true });
    this.#pictures.delete(picture);
  }

  #file(picture: RoomPicture, folder: string): string {
    return join(folder, `branding-${picture}`);
  }
}
