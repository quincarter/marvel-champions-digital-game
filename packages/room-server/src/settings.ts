/**
 * What an owner can set in the admin panel: the server's name, where its players are and the address they use, the
 * players' password, and what else is asked of them, whether hosts may list their rooms in Live now, and whether the server
 * sits behind a proxy that says who is connecting (`TRUST_PROXY`, which locks that one). The environment wins: what it sets is shown in the panel and can't be changed there.
 *
 * The password is in `access.json` with its key (`access.ts`), the rest in `settings.json`. Both are in the data folder
 * rather than in `admin.sqlite`, since they count without an admin port too.
 */
import { randomBytes } from "node:crypto";
import { join as pathOf } from "node:path";
import type { AdminReach, AdminSettings, AdminSettingsChange, AdminSettingsProblem } from "@mc/room-admin/api";
import { isWhoCanJoin, SERVER_ID_PATTERN, WHO_CAN_JOIN, type WhoCanJoin } from "@mc/sync-worker/server-pass-protocol";
import { MAX_SERVER_NAME_LENGTH, normalizeRoomServer } from "@mc/sync-worker/room-server-address";
import { choosePassword, type ServerPassword, serverPassword, serverPasswordProblem } from "./access.js";
import { hostReach } from "./host-reach.js";
import { readKept, writeKept } from "./kept-file.js";
import { DEFAULT_SERVER_NAME } from "./server.js";

interface Kept {
  readonly name?: string;
  readonly reach?: AdminReach;
  readonly address?: string;
  readonly join?: WhoCanJoin;
  /** The server's id, made at its first start: players' passes are for it (`server-passes.ts`). */
  readonly id?: string;
  /** An owner went through the setup, or skipped it. */
  readonly setUp?: boolean;
  /** Hosts can list their rooms under Live now; on unless an owner turned it off. */
  readonly liveList?: boolean;
  /** Every new lobby room needs a password its host chooses (#1454); off unless an owner turned it on. */
  readonly roomsNeedPassword?: boolean;
  /** Players' addresses are read from `X-Forwarded-For`; off unless an owner turned it on. */
  readonly proxy?: boolean;
}

export const isReach = (value: unknown): value is AdminReach => value === "internet" || value === "home";

/** Only what is as expected: a damaged file costs the settings in it, never the server's start. */
function keptFrom(value: unknown): Kept {
  const { name, reach, address, join, id, setUp, liveList, roomsNeedPassword, proxy } = (value ?? {}) as {
    readonly [K in keyof Kept]: unknown;
  };
  return {
    ...(typeof name === "string" ? { name } : {}),
    ...(isReach(reach) ? { reach } : {}),
    ...(typeof address === "string" ? { address } : {}),
    ...(isWhoCanJoin(join) ? { join } : {}),
    ...(typeof id === "string" && SERVER_ID_PATTERN.test(id) ? { id } : {}),
    ...(setUp === true ? { setUp } : {}),
    ...(typeof liveList === "boolean" ? { liveList } : {}),
    ...(typeof roomsNeedPassword === "boolean" ? { roomsNeedPassword } : {}),
    ...(typeof proxy === "boolean" ? { proxy } : {}),
  };
}

/** What `WHO_CAN_JOIN` says, or undefined when it is not set. */
function joinFrom(set: string | undefined, service: string | null): WhoCanJoin | undefined {
  const value = set?.trim().toLowerCase();
  if (!value) return undefined;
  if (!isWhoCanJoin(value)) throw new Error(`WHO_CAN_JOIN must be one of: ${WHO_CAN_JOIN.join(", ")}.`);
  if (value !== "name" && !service) throw new Error(`WHO_CAN_JOIN=${value} needs OFFICIAL_SERVICE_URL.`);
  return value;
}

/**
 * What `TRUST_PROXY` says: "true" or "false" (exactly: today only "true" counts, and anything else leaves it to the panel,
 * as unset does). Undefined when it does not say.
 */
function proxyFrom(set: string | undefined): boolean | undefined {
  return set === "true" ? true : set === "false" ? false : undefined;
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
  readonly #setJoin: WhoCanJoin | undefined;
  readonly #setProxy: boolean | undefined;
  readonly #origins: string | null;
  #kept: Kept;
  #access: ServerPassword;

  /**
   * Throws when `SERVER_PASSWORD` or `WHO_CAN_JOIN` can't be used, or the kept password can't be read. `port`: the one
   * players use, null when the server can't know it. `service`: the official one, null when its address is not known.
   * `listening`: the port the server itself listens on, which the panel shows.
   */
  constructor(
    dataDir: string,
    env: {
      readonly SERVER_NAME?: string;
      readonly SERVER_PASSWORD?: string;
      readonly WHO_CAN_JOIN?: string;
      readonly TRUST_PROXY?: string;
      readonly ALLOWED_ORIGINS?: string;
    } = {},
    private readonly port: number | null = 8787,
    private readonly service: string | null = null,
    private readonly listening: number = port ?? 8787,
  ) {
    this.#file = pathOf(dataDir, "settings.json");
    this.#accessFile = pathOf(dataDir, "access.json");
    this.#setName = env.SERVER_NAME?.trim() || undefined;
    this.#setPassword = env.SERVER_PASSWORD?.trim() || undefined;
    this.#setJoin = joinFrom(env.WHO_CAN_JOIN, service);
    this.#setProxy = proxyFrom(env.TRUST_PROXY);
    this.#origins = env.ALLOWED_ORIGINS ? env.ALLOWED_ORIGINS : null;
    this.#kept = keptFrom(readKept(this.#file));
    if (!this.#kept.id) this.#keep({ ...this.#kept, id: randomBytes(16).toString("hex") });
    this.#access = serverPassword(this.#accessFile, this.#setPassword);
  }

  get name(): string {
    return this.#setName ?? this.#kept.name ?? DEFAULT_SERVER_NAME;
  }

  get id(): string {
    return this.#kept.id!;
  }

  get join(): WhoCanJoin {
    return this.#setJoin ?? this.#kept.join ?? "name";
  }

  /** Hosts can list their rooms in Live now. */
  get liveList(): boolean {
    return this.#kept.liveList ?? true;
  }

  /** New lobby rooms need a password their host chooses. */
  get roomsNeedPassword(): boolean {
    return this.#kept.roomsNeedPassword ?? false;
  }

  /** The client's address is read from `X-Forwarded-For`: `TRUST_PROXY` says, else the owner. */
  get proxy(): boolean {
    return this.#setProxy ?? this.#kept.proxy ?? false;
  }

  get access(): ServerPassword {
    return this.#access;
  }

  get setUp(): boolean {
    return this.#kept.setUp === true;
  }

  #keep(kept: Kept): void {
    if (JSON.stringify(kept) === JSON.stringify(this.#kept)) return;
    writeKept(this.#file, kept);
    this.#kept = kept;
  }

  view(): Omit<AdminSettings, "homeAddresses" | "inContainer"> {
    return {
      name: this.name,
      reach: this.#kept.reach ?? null,
      address: this.#kept.address ?? "",
      password: this.#access.password,
      join: this.join,
      canConfirm: this.service !== null,
      locked: {
        ...(this.#setName ? { name: "SERVER_NAME" } : {}),
        ...(this.#setPassword ? { password: "SERVER_PASSWORD" } : {}),
        ...(this.#setJoin ? { join: "WHO_CAN_JOIN" } : {}),
        ...(this.#setProxy !== undefined ? { proxy: "TRUST_PROXY" } : {}),
      },
      liveList: this.liveList,
      proxy: this.proxy,
      roomsNeedPassword: this.roomsNeedPassword,
      origins: this.#origins,
      port: this.listening,
    };
  }

  /** Keeps a change, all of it or (throwing `SettingRefused`) none, and returns the settings that are now different. */
  change(change: AdminSettingsChange): (keyof AdminSettingsChange)[] {
    const { password, join, setUp, liveList, roomsNeedPassword, proxy } = change;
    const before = this.view();
    const lockedOut = (["name", "password", "join"] as const).some(
      (key) => change[key] !== undefined && before.locked[key],
    );
    // Saying again what `TRUST_PROXY` set is no change, so a panel that sends everything it shows is not refused.
    if (lockedOut || (proxy !== undefined && before.locked.proxy && proxy !== before.proxy)) {
      throw new SettingRefused("locked");
    }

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
    // What is kept already may stay: the panel sends it along with any other change.
    if (join !== undefined && join !== "name" && join !== before.join && this.service === null)
      throw new SettingRefused("no-service");

    this.#keep(
      keptFrom({
        ...this.#kept,
        address,
        reach,
        ...(name ? { name } : {}),
        ...(join ? { join } : {}),
        ...(setUp ? { setUp } : {}),
        // Kept even while `TRUST_PROXY` locks it: it counts again once that is taken out.
        ...(liveList !== undefined ? { liveList } : {}),
        ...(roomsNeedPassword !== undefined ? { roomsNeedPassword } : {}),
        ...(proxy !== undefined && !before.locked.proxy ? { proxy } : {}),
      }),
    );
    if (password !== undefined) this.#access = choosePassword(this.#accessFile, password);

    const after = this.view();
    return (["name", "reach", "address", "password", "join", "liveList", "roomsNeedPassword", "proxy"] as const).filter(
      (key) => after[key] !== before[key],
    );
  }
}
