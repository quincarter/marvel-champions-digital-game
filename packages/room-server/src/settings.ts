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

/**
 * The address as the game takes it, or null. Away from home only HTTPS works, so nothing else is taken. At home a bare
 * machine's name or number means this server on it, so it gets the server's port.
 */
function addressFor(typed: string, reach: AdminReach | undefined, port: number): string | null {
  if (typed.trim() === "") return "";
  const bare = reach === "home" && !typed.includes("://");
  const portless = bare && !/:\d+\/*$/.test(typed.trim());
  const given = portless ? `${typed.trim().replace(/\/+$/, "")}:${port}` : typed.trim();
  const address = normalizeRoomServer(bare ? `http://${given}` : given);
  return address !== null && (reach === "home" || address.startsWith("https://")) ? address : null;
}

/** A change that was refused; nothing of it was kept. */
export class SettingRefused extends Error {
  constructor(readonly reason: AdminSettingsProblem) {
    super(reason);
  }
}

export class ServerSettings {
  readonly #file: string;
  readonly #accessFile: string;
  readonly #setName: string | undefined;
  readonly #setPassword: string | undefined;
  #kept: Kept;
  #access: ServerPassword;

  /** Throws when `SERVER_PASSWORD` can't be used, or the kept password can't be read. `port`: the players'. */
  constructor(
    dataDir: string,
    env: { readonly SERVER_NAME?: string; readonly SERVER_PASSWORD?: string } = {},
    private readonly port = 8787,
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
    // Checked with a new answer to who connects too: an address that was fine at home may not be for the internet.
    const address = addressFor(change.address ?? before.address, reach, this.port);
    if (address === null) throw new SettingRefused("bad-address");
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
