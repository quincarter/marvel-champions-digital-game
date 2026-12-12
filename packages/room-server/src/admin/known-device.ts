/**
 * A browser an admin has signed in with before, known by a cookie only this server can have made. Its wrong passwords are
 * counted on their own, so whoever uses up the tries of an address others share (a proxy, Docker) does not lock out the
 * admins who are already known. It lets nobody in and proves one name only: a device is no help in guessing another's
 * password, and a stolen one is worth no more than one more address would be.
 */
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

const signed = (key: string, name: string, id: string): Buffer =>
  createHmac("sha256", key).update(`${name}\n${id}`).digest();

export function makeDevice(key: string, name: string): string {
  const id = randomBytes(12).toString("base64url");
  return `${id}.${signed(key, name, id).toString("base64url")}`;
}

/** The device's id when `cookie` was made for `name`, else null. */
export function knownDevice(key: string, name: string, cookie: string | null): string | null {
  const [id = "", mac = ""] = (cookie ?? "").split(".");
  const given = Buffer.from(mac, "base64url");
  const right = signed(key, name, id);
  return given.length === right.length && timingSafeEqual(given, right) ? id : null;
}
