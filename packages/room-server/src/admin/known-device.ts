/**
 * A browser an admin has signed in with before, known by a cookie only this server can have made. Its wrong passwords are
 * counted on their own, so whoever uses up the tries of an address others share (a proxy, Docker) does not lock out the
 * admins who are already known. It lets nobody in and proves one name with one password only: a device is no help in
 * guessing another user's, and a new password ends every device, so nobody can save them up against the next one.
 */
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

/** Whose device it is: the user, and their password's hash as the store has it. */
export interface DeviceUser {
  readonly name: string;
  readonly stored: string;
}

/** The end of the cookie's name: a browser two people use keeps a device for each. */
export const deviceSuffixOf = (name: string): string => createHash("sha256").update(name).digest("hex").slice(0, 12);

const signed = (key: string, { name, stored }: DeviceUser, id: string): Buffer =>
  createHmac("sha256", key)
    .update(JSON.stringify([name, stored, id]))
    .digest();

export function makeDevice(key: string, user: DeviceUser): string {
  const id = randomBytes(12).toString("base64url");
  return `${id}.${signed(key, user, id).toString("base64url")}`;
}

/** The device's id when `cookie` was made for `user`, else null. */
export function knownDevice(key: string, user: DeviceUser, cookie: string | null): string | null {
  const [id = "", mac = ""] = (cookie ?? "").split(".");
  const given = Buffer.from(mac, "base64url");
  const right = signed(key, user, id);
  return given.length === right.length && timingSafeEqual(given, right) ? id : null;
}
