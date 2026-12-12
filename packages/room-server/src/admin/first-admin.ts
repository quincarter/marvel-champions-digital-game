/**
 * How the first person gets in. A fixed default such as admin/admin would be open to whoever finds the server first, so
 * a new server makes the user `admin` with a random one-time password and prints it where only the machine's owner
 * looks: the server's log. `reset-admin` does the same for a lost password, from the command line.
 */

import { oneTimePassword } from "../one-time-password.js";
import { hashPassword } from "./passwords.js";
import type { AdminStore } from "./store.js";

export const FIRST_ADMIN = "admin";

/** Makes the first owner when there are no users yet, and returns their one-time password; else null. */
export async function ensureFirstAdmin(store: AdminStore, now: number): Promise<string | null> {
  if (store.users().length > 0) return null;
  const password = oneTimePassword();
  return store.addUser(FIRST_ADMIN, "owner", await hashPassword(password), now) ? password : null;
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
