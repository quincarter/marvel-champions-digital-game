/**
 * How the first person gets in. A fixed default such as admin/admin would be open to whoever finds the server first, so
 * a new server makes the user `admin` with a random one-time password and prints it where only the machine's owner
 * looks: the server's log. `reset-admin` does the same for a lost password, from the command line.
 */

import { oneTimePassword } from "../one-time-password.js";
import { hashPassword } from "./passwords.js";
import type { AdminStore } from "./store.js";

export const FIRST_ADMIN = "admin";

/** Nobody has a password of their own yet: there are no users, or only the first one with a one-time password. */
const unclaimed = (store: AdminStore): boolean =>
  store.users().every(({ name, mustChange }) => name === FIRST_ADMIN && mustChange);

/**
 * Makes the first owner, and returns their one-time password. Every start does it again until they have chosen their
 * own: only the password's hash is kept, so whoever missed it the first time is shown a new one. Null after that.
 */
export async function ensureFirstAdmin(store: AdminStore, now: number): Promise<string | null> {
  if (!unclaimed(store)) return null;
  const password = oneTimePassword();
  const hash = await hashPassword(password);
  return store.atomically(() => {
    if (!unclaimed(store)) return null;
    if (!store.addUser(FIRST_ADMIN, "owner", hash, now)) store.setPassword(FIRST_ADMIN, hash, true);
    return password;
  });
}

/**
 * Gives an owner a new one-time password, turns them back on and signs them out everywhere. Without a name it picks the
 * oldest owner who can sign in, then the oldest who can't. Null when there is no such owner.
 */
export async function resetAdmin(
  store: AdminStore,
  now: number,
  name?: string,
): Promise<{ readonly name: string; readonly password: string } | null> {
  const password = oneTimePassword();
  const hash = await hashPassword(password);
  return store.atomically(() => {
    const owners = store.users().filter((user) => user.role === "owner");
    const owner =
      name === undefined
        ? (owners.find((user) => !user.disabled) ?? owners[0])
        : owners.find((user) => user.name === name.toLowerCase());
    if (!owner) return null;
    store.setPassword(owner.name, hash, true);
    store.updateUser(owner.name, { disabled: false });
    store.log("server", "reset-password", now, owner.name);
    return { name: owner.name, password };
  });
}
