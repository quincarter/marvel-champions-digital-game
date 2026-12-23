/**
 * Minimal Worker types, written here instead of pulling in `@cloudflare/workers-types`: the logic modules run in plain
 * Node under Vitest, so they depend only on these small interfaces, and the real Cloudflare objects satisfy them.
 */

/** The slice of `DurableObjectStorage` the logic uses; tests back it with a Map. */
export interface KeyValueStorage {
  get<T>(key: string): Promise<T | undefined>;
  /** Up to 128 keys per call on the real storage; the result holds only the keys that exist. */
  get<T>(keys: string[]): Promise<Map<string, T>>;
  put(key: string, value: unknown): Promise<void>;
  /** Up to 128 entries per call on the real storage. */
  put(entries: Record<string, unknown>): Promise<void>;
  delete(key: string): Promise<unknown>;
  /** Up to 128 keys per call on the real storage. */
  delete(keys: string[]): Promise<unknown>;
  /** Keys in ascending order; `start` is inclusive. */
  list<T>(options: { prefix?: string; start?: string; limit?: number }): Promise<Map<string, T>>;
  deleteAll(): Promise<void>;
  getAlarm(): Promise<number | null>;
  setAlarm(scheduledTime: number): Promise<void>;
  deleteAlarm(): Promise<void>;
}

export interface DurableObjectStubLike {
  fetch(request: Request): Promise<Response>;
}

export interface DurableObjectNamespaceLike {
  idFromName(name: string): object;
  get(id: object): DurableObjectStubLike;
}

/** What a Durable Object's legacy constructor receives. */
export interface DurableObjectStateLike {
  readonly storage: KeyValueStorage;
}

/** The slice of a server-side WebSocket the game room uses (Hibernation API). */
export interface WebSocketLike {
  send(message: string): void;
  close(code?: number, reason?: string): void;
  serializeAttachment(value: unknown): void;
  deserializeAttachment(): unknown;
}

/** What the game room's constructor receives: the usual state plus the WebSocket Hibernation API. */
export interface GameRoomStateLike extends DurableObjectStateLike {
  /** `tags` outlive hibernation; the room keeps the client's address in one (see `GameRoom.fetch`). */
  acceptWebSocket(ws: WebSocketLike, tags?: string[]): void;
  /** The tags a socket was accepted with; optional so test doubles need not have it. */
  getTags?(ws: WebSocketLike): string[];
  getWebSockets(): WebSocketLike[];
  /** The keepalive's auto-response (#1419); optional so test doubles need not have it. */
  setWebSocketAutoResponse?(pair: unknown): void;
}

/** What the room directory's constructor receives: the Hibernation API plus the keep-alive auto-response. */
export interface DirectoryStateLike extends DurableObjectStateLike {
  acceptWebSocket?(ws: WebSocketLike): void;
  getWebSockets?(): WebSocketLike[];
  setWebSocketAutoResponse?(pair: unknown): void;
}

/** The slice of an R2 object read back that the replay routes use. */
export interface R2ObjectBodyLike {
  readonly body: ReadableStream<Uint8Array>;
  text(): Promise<string>;
}

export interface R2PutOptionsLike {
  /** `{ etagDoesNotMatch: "*" }` writes only when the key is free; `put` then answers null when it is taken. */
  onlyIf?: { etagDoesNotMatch?: string };
  httpMetadata?: { contentType?: string };
  customMetadata?: Record<string, string>;
}

/** The slice of `R2Bucket` the replay routes use; tests back it with a Map. */
export interface R2BucketLike {
  get(key: string): Promise<R2ObjectBodyLike | null>;
  /** Null when an `onlyIf` condition fails. */
  put(key: string, value: string, options?: R2PutOptionsLike): Promise<object | null>;
}

export interface Env {
  TRANSFER_ROOM: DurableObjectNamespaceLike;
  RATE_LIMITER: DurableObjectNamespaceLike;
  SYNC_SPACE: DurableObjectNamespaceLike;
  GLOBAL_STATS: DurableObjectNamespaceLike;
  /** One instance per live game room, named by the room id. */
  GAME_ROOM: DurableObjectNamespaceLike;
  /** One instance per lobby room code, named by the code: it maps the code to the room id. */
  ROOM_CODE: DurableObjectNamespaceLike;
  /** One instance, "live": the opt-in "Live now" list of rooms (`GET /rooms/live`). Absent: nothing is listed. */
  ROOM_DIRECTORY?: DurableObjectNamespaceLike;
  /** One instance per account, named by its account id (GitHub issue #1159). Absent: accounts are off. */
  ACCOUNT?: DurableObjectNamespaceLike;
  /** One instance per sign-in identity, named by it (`clerk:<user id>`): maps it to an account id. */
  ACCOUNT_DIRECTORY?: DurableObjectNamespaceLike;
  /** One instance per app sign-in, named by its challenge (issue #1482). Absent: the installed apps can't sign in. */
  APP_GRANT?: DurableObjectNamespaceLike;
  /** Anything other than "true" turns every /auth route and every account session on /sync off. */
  ACCOUNTS_ENABLED?: string;
  /**
   * A secret, not a var, at least 32 characters: seals each account's data key and its space's bearer token.
   * Rotation: `wrangler secret put ACCOUNT_KEY_SECRET_PREVIOUS` with the old value, then `ACCOUNT_KEY_SECRET` with the
   * new one; each account re-seals its two values under the new secret the next time it is used (a sign-in or a
   * sync). Delete the previous secret only once every account that matters has been used since.
   */
  ACCOUNT_KEY_SECRET?: string;
  /** A secret, not a var: the secret before a rotation, tried when ACCOUNT_KEY_SECRET cannot open an account. */
  ACCOUNT_KEY_SECRET_PREVIOUS?: string;
  /** The Clerk Frontend API URL the session tokens' `iss` must equal, such as `https://clerk.example.com`. */
  CLERK_ISSUER?: string;
  /**
   * Comma list of origins a Clerk token's `azp` may be, with `*` wildcards as in ALLOWED_ORIGINS (so a Netlify preview
   * can be listed by pattern). Required: empty turns accounts off.
   */
  CLERK_AUTHORIZED_PARTIES?: string;
  /**
   * A secret, not a var: Clerk's Backend API key for the instance (`sk_live_...`, or `sk_test_...` on staging).
   * `wrangler secret put CLERK_SECRET_KEY` (and `--env staging`). Required for deleting accounts: `DELETE /auth/account`
   * deletes the Clerk user (`DELETE https://api.clerk.com/v1/users/<id>`), and answers 503 `delete-unavailable`
   * without it. Also required to list and remove sign-in methods (`/auth/methods`, 503 `methods-unavailable` without
   * it). Everything else works without it.
   */
  CLERK_SECRET_KEY?: string;
  /** The R2 bucket replay share links are stored in. */
  REPLAYS: R2BucketLike;
  /** One instance, "replays": the account-wide daily cap on replay uploads. */
  REPLAY_QUOTA: DurableObjectNamespaceLike;
  /** Anything other than "true" is the kill switch. */
  TRANSFERS_ENABLED?: string;
  MAX_UPLOAD_BYTES?: string;
  /** Anything other than "true" turns every /sync route off. */
  SYNC_ENABLED?: string;
  /** Anything other than "true" turns every /global route off. */
  GLOBAL_STATS_ENABLED?: string;
  /** Live bytes one sync space may hold; defaults to DEFAULT_MAX_SPACE_BYTES. */
  MAX_SPACE_BYTES?: string;
  /** Anything other than "true" turns every /replay route off. */
  REPLAYS_ENABLED?: string;
  /** The largest replay upload in bytes; defaults to DEFAULT_MAX_REPLAY_BYTES. */
  MAX_REPLAY_BYTES?: string;
  /** Replay uploads the whole account takes per UTC day; defaults to DEFAULT_MAX_REPLAYS_PER_DAY. */
  MAX_REPLAYS_PER_DAY?: string;
  /** Anything other than "true" turns every /room route off. */
  ROOMS_ENABLED?: string;
  /** Participants (host and watchers) one room holds; defaults to DEFAULT_MAX_ROOM_PARTICIPANTS. */
  MAX_ROOM_PARTICIPANTS?: string;
  /** Bytes in one room message other than a start or log; defaults to DEFAULT_MAX_ROOM_MESSAGE_BYTES. */
  MAX_ROOM_MESSAGE_BYTES?: string;
  /** Bytes of commands one room table may hold; defaults to DEFAULT_MAX_ROOM_LOG_BYTES. */
  MAX_ROOM_LOG_BYTES?: string;
  /** Host migration (#884): rooms offer the `succession` capability unless this is "false". The LAN server sets "false". */
  HOST_MIGRATION?: string;
  /** "true" lists every room in "Live now", whatever its host chose: a LAN game's server (#956). Off by default. */
  LIST_ALL_ROOMS?: string;
  /** "true" tells players that this server's admins can read the chat: a self-hosted server (#1454). Off by default. */
  ADMIN_READS_CHAT?: string;
  /** "true" lets a self-hosted server's admins name rooms and lock them with a password (#1454). Off by default. */
  ROOM_PASSWORDS?: string;
  /** "true" asks a password of every lobby room, chosen by its host as it opens (needs ROOM_PASSWORDS, #1454). Off by default. */
  ROOMS_NEED_PASSWORD?: string;
  /** What everyone who joins a lobby is welcomed with in its chat (a self-hosted server, #1454). Unset or "" for nothing. */
  WELCOME_MESSAGE?: string;
  /** The ids of the mods rooms may use, comma-separated (a self-hosted server, #1454); "" for none. Unset for any. */
  ROOM_MODS?: string;
  /** "false" means this server does not list rooms in "Live now": the list is empty and rooms say so (a self-hosted server, #1454). */
  LIVE_LIST?: string;
  ALLOWED_ORIGINS?: string;
  /** A secret, not a var. When set, uploads must carry a valid Turnstile token. */
  TURNSTILE_SECRET?: string;
  /** "true" makes POST /room require the Turnstile token too (with TURNSTILE_SECRET set); off by default. */
  ROOMS_TURNSTILE?: string;
}
