/**
 * What an owner can set in the admin panel: the server's name, where its players are and the address they use, and the
 * players' password. The environment wins: what it sets is shown in the panel and can't be changed there.
 *
 * The password is in `access.json` with its key (`access.ts`), the rest in `settings.json`. Both are in the data folder
 * rather than in `admin.sqlite`, since they count without an admin port too.
 */
import { join } from "node:path";
import type { AdminReach, AdminSettings, AdminSettingsChange, AdminSettingsProblem } from "@mc/room-admin/api";
import { MAX_SERVER_NAME_LENGTH, normalizeRoomServer } from "@mc/sync-worker/room-server-address";
import { choosePassword, type ServerPassword, serverPassword, serverPasswordProblem } from "./access.js";
import { hostReach } from "./host-reach.js";
import { readKept, writeKept } from "./kept-file.js";
import { DEFAULT_SERVER_NAME } from "./server.js";

interface Kept {
  readonly name?: string;
  readonly reach?: AdminReach;
  readonly address?: string;
  /** An owner went through the setup, or skipped it. */
  readonly setUp?: boolean;
}

export const isReach = (value: unknown): value is AdminReach => value === "internet" || value === "home";

/** Only what is as expected: a damaged file costs the settings in it, never the server's start. */
function keptFrom(value: unknown): Kept {
  const { name, reach, address, setUp } = (value ?? {}) as { readonly [K in keyof Kept]: unknown };
  return {
    ...(typeof name === "string" ? { name } : {}),
    ...(isReach(reach) ? { reach } : {}),
    ...(typeof address === "string" ? { address } : {}),
    ...(setUp === true ? { setUp } : {}),
  };
}

/** A change that was refused; nothing of it was kept. */
export class SettingRefused extends Error {
  constructor(readonly reason: AdminSettingsProblem) {
    super(reason);
  }
}

/**
 * The address as the game takes it. Over the internet only HTTPS works, on a host that is there. At home a bare
 * machine's name or number means this server on it, so it gets the port players use, or is refused when that is not
 * known; with a path it is a proxy's, which has its own.
 */
function addressFor(typed: string, reach: AdminReach, port: number | null): string {
  const bare = reach === "home" && !typed.includes("://");
  const address = normalizeRoomServer(bare ? `http://${typed}` : typed);
  if (address === null) throw new SettingRefused("bad-address");
  const url = new URL(address);
  const host = hostReach(url.hostname);
  if (host === "machine") throw new SettingRefused("own-address");
  if (reach === "internet") {
    if (url.protocol !== "https:" || host === "home") throw new SettingRefused("bad-address");
    return address;
  }
  // A URL leaves out `:80`, its scheme's own port, so what was typed says whether there was one.
  const named = url.port !== "" || /^[^/]*:80(\/|$)/.test(typed);
  if (!bare || named || url.pathname !== "/") return address;
  if (port === null) throw new SettingRefused("no-port");
  return `${address}:${port}`;
}

export class ServerSettings {
  readonly #file: string;
  readonly #accessFile: string;
  readonly #setName: string | undefined;
  readonly #setPassword: string | undefined;
  #kept: Kept;
  #access: ServerPassword;

  /**
   * Throws when `SERVER_PASSWORD` can't be used, or the kept password can't be read. `port`: the one players use, null
   * when the server can't know it.
   */
  constructor(
    dataDir: string,
    env: { readonly SERVER_NAME?: string; readonly SERVER_PASSWORD?: string } = {},
    private readonly port: number | null = 8787,
  ) {
    this.#file = join(dataDir, "settings.json");
    this.#accessFile = join(dataDir, "access.json");
    this.#setName = env.SERVER_NAME?.trim() || undefined;
    this.#setPassword = env.SERVER_PASSWORD?.trim() || undefined;
    this.#kept = keptFrom(readKept(this.#file));
    this.#access = serverPassword(this.#accessFile, this.#setPassword);
  }

  get name(): string {
    return this.#setName ?? this.#kept.name ?? DEFAULT_SERVER_NAME;
  }

  get access(): ServerPassword {
    return this.#access;
  }

  get setUp(): boolean {
    return this.#kept.setUp === true;
  }

  view(): Omit<AdminSettings, "homeAddresses" | "inContainer"> {
    return {
      name: this.name,
      reach: this.#kept.reach ?? null,
      address: this.#kept.address ?? "",
      password: this.#access.password,
      locked: {
        ...(this.#setName ? { name: "SERVER_NAME" } : {}),
        ...(this.#setPassword ? { password: "SERVER_PASSWORD" } : {}),
      },
    };
  }

  /** Keeps a change, all of it or (throwing `SettingRefused`) none, and returns the settings that are now different. */
  change(change: AdminSettingsChange): (keyof AdminSettingsChange)[] {
    const { password, setUp } = change;
    const before = this.view();
    const lockedOut = (["name", "password"] as const).some((key) => change[key] !== undefined && before.locked[key]);
    if (lockedOut) throw new SettingRefused("locked");

    const name = change.name?.trim();
    if (name === "") throw new SettingRefused("name-empty");
    if (name && [...name].length > MAX_SERVER_NAME_LENGTH) throw new SettingRefused("name-long");
    const reach = change.reach ?? this.#kept.reach;
    let address = before.address;
    // Checked with a new answer to who connects too: an address that was fine at home may not be for the internet.
    if (change.address !== undefined || change.reach !== undefined) {
      const given = (change.address ?? before.address).trim();
      // The same words mean another address at home than over the internet, so nothing is guessed.
      if (given !== "" && !reach) throw new SettingRefused("no-reach");
      address = given !== "" && reach ? addressFor(given, reach, this.port) : "";
    }
    const problem = password === undefined ? null : serverPasswordProblem(password);
    if (problem) throw new SettingRefused(problem);

    const kept = keptFrom({ ...this.#kept, address, reach, ...(name ? { name } : {}), ...(setUp ? { setUp } : {}) });
    if (JSON.stringify(kept) !== JSON.stringify(this.#kept)) {
      writeKept(this.#file, kept);
      this.#kept = kept;
    }
    if (password !== undefined) this.#access = choosePassword(this.#accessFile, password);

    const after = this.view();
    return (["name", "reach", "address", "password"] as const).filter((key) => after[key] !== before[key]);
  }
}
