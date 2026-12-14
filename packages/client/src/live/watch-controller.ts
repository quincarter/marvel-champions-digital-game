/**
 * Follows a live game room for the replay worker (issue #876, docs/live-game-rooms.md section 5, item 4). The worker owns
 * the socket and the rebuilding, so the main thread never parses a room message or applies a command: it receives
 * `LiveWatchEvent`s. A `WatchFeed` turns room messages into actions, applied here in order to a `ReplayCore`.
 */
import type { Command, GameOutcome } from "@mc/engine";
import type { RoomCapability, RoomDevice, ServerMessage } from "@mc/sync-worker/room-protocol";
import type { PackRuntime } from "../packs/pack-runtime.js";
import { ReplayOpenError, type ReplayOpened, type ReplayOpenSource } from "../replay/replay-core.js";
import type { ReplayInfo } from "../replay/replay-session.js";
import type { RoomFeedIn, RoomFeedOut } from "./live-room-protocol.js";
import { RoomSocket, type RoomSocketDeps } from "./room-socket.js";
import type { LiveWatchEvent } from "./watch-events.js";
import { WatchFeed, type WatchAction } from "./watch-feed.js";

/** The slice of `ReplayCore` a live watch drives. */
export interface LiveWatchCore {
  open(source: ReplayOpenSource): Promise<ReplayOpened>;
  liveAppend(commands: readonly Command[], checksums?: Readonly<Record<string, string>>): ReplayInfo;
  liveRewind(to: number, adjusted?: boolean): ReplayInfo;
  liveEnd(outcome: GameOutcome | null, adjusted?: boolean): ReplayInfo;
}

/**
 * A guest's feed from the room worker (issue #880), in place of a socket of its own: the same room messages, relayed
 * over a `MessagePort`. The worker answers `{ kind: "resync" }` with the whole game again.
 */
export interface LiveFeedPort {
  onmessage: ((event: { readonly data: unknown }) => void) | null;
  postMessage(message: RoomFeedIn): void;
  start?(): void;
  close(): void;
}

export interface LiveWatcherOptions {
  readonly core: LiveWatchCore;
  /** The room's socket address and id, for a watcher that opens its own socket (a `#watch=` link). */
  readonly baseUrl: string;
  readonly roomId: string;
  /** Set for a guest of a lobby room: the room worker's feed is used and no socket is opened. */
  readonly feed?: LiveFeedPort;
  readonly packs: readonly PackRuntime[];
  readonly emit: (event: LiveWatchEvent) => void;
  readonly deps?: RoomSocketDeps;
  /** This device's platform and form, said in the watcher's own hello. */
  readonly device?: RoomDevice;
  /**
   * The viewer's online name, said in a watch link's hello: a room game's lobby lists everyone by name (#1021). Rooms
   * give a nameless watch-only hello a stand-in name, so this may be absent.
   */
  readonly name?: string;
  /**
   * The table a watch link names (an Epic room's, #1021): its log is the one followed, and the hello asks for it alone.
   * Absent: the first table, and every table's log is sent as before.
   */
  readonly table?: string;
  /** What the viewer typed for a locked room (#1454), said in the hello of this watcher's own socket; never stored. */
  readonly roomPassword?: string;
  /**
   * The hello also says `room-password`: set by the replay worker unless the server answered its `/health` without
   * `roomPasswords` (a failed read or a proxy's error sends it; the official server is never asked). Deployed servers take a nameless hello as an anonymous watcher only when every capability is `watch`.
   */
  readonly roomPasswords?: true;
  /**
   * The room refused a try at its password because everyone's tries together are spent (`room-busy`, #1454): told true as
   * it says so (the opening goes on trying by itself, with the socket's backoff), false once it stops saying it.
   */
  readonly onBusy?: (busy: boolean) => void;
  /** How long to wait for the room to answer with the game before calling it gone. */
  readonly openTimeoutMs?: number;
  /** How long to wait for a host that has not started the game yet. */
  readonly waitTimeoutMs?: number;
}

/** A room that has not sent its game by then is closed, unknown, or unreachable. */
export const WATCH_OPEN_TIMEOUT_MS = 15_000;
/** A room that exists but whose host has not started the game yet is waited for this long instead. */
export const WATCH_WAIT_TIMEOUT_MS = 45_000;
/** A busy room is retried every 10 to 15 s, so its wait covers several tries before the opening says it is busy. */
export const WATCH_BUSY_TIMEOUT_MS = 75_000;
const WATCH_CAPS: readonly RoomCapability[] = ["watch"];
const SELF_HOSTED_CAPS: readonly RoomCapability[] = ["watch", "room-password"];

export class LiveWatcher {
  readonly #o: LiveWatcherOptions;
  readonly #feed: WatchFeed;
  #socket: RoomSocket | null = null;
  #chain: Promise<void> = Promise.resolve();
  #info: ReplayInfo | null = null;
  #opening: { resolve: (opened: ReplayOpened) => void; reject: (error: Error) => void } | null = null;
  #timer: unknown = null;
  #disposed = false;
  /** The room has answered: an open that fails from then on is not the server's silence. */
  #answered = false;
  /** The room's last answer to the hello was `room-busy`. */
  #busy = false;
  /** This opening has met `room-busy`: its busy wait is measured from the first one, however often the room answers in between. */
  #busyWait = false;
  /** The newest presence the room reported, held while the game is still being opened. */
  #presence: LiveWatchEvent | null = null;

  constructor(options: LiveWatcherOptions) {
    this.#o = options;
    this.#feed = new WatchFeed(options.table);
  }

  /** Connects and settles once the game has arrived and is open; rejects with `missing` when the room is not there, `unreachable` when nothing answered. */
  open(): Promise<ReplayOpened> {
    return new Promise((resolve, reject) => {
      this.#opening = { resolve, reject };
      this.#arm(this.#o.openTimeoutMs ?? WATCH_OPEN_TIMEOUT_MS);
      this.#connect();
    });
  }

  dispose(): void {
    this.#disposed = true;
    if (this.#o.feed) {
      this.#o.feed.onmessage = null;
      this.#o.feed.close();
    }
    this.#socket?.close();
    this.#socket = null;
    this.#clearTimer();
    // A watcher closed while still opening settles its open, so nothing waits on it.
    const opening = this.#opening;
    this.#opening = null;
    opening?.reject(new ReplayOpenError("missing"));
  }

  /** (Re)starts the clock after which an open that has no game is called gone. */
  #arm(ms: number): void {
    this.#clearTimer();
    const setTimer = this.#o.deps?.setTimer ?? ((run, ms) => setTimeout(run, ms));
    // An opening that ran out of time while the room kept saying it was busy is that, not a room that is gone.
    this.#timer = setTimer(
      () => this.#failOpening(this.#busy || this.#busyWait ? new ReplayOpenError("room-busy") : this.#unopened()),
      ms,
    );
  }

  #unopened(): ReplayOpenError {
    return new ReplayOpenError(this.#answered ? "missing" : "unreachable");
  }

  #connect(): void {
    const feed = this.#o.feed;
    if (feed) {
      // Already listening on a resync: the worker sends the game again over the same port.
      if (feed.onmessage) {
        feed.postMessage({ kind: "resync" });
        return;
      }
      feed.onmessage = (event) => {
        const data = event.data as RoomFeedOut;
        this.#answered = true;
        if (data.kind === "server") this.#queue(this.#feed.onMessage(data.message));
        else if (data.kind === "gone") this.#failFollowing();
        else if (!data.connected) this.#queue(this.#feed.onDisconnected());
      };
      feed.start?.();
      return;
    }
    this.#socket?.close();
    const socket = new RoomSocket({
      baseUrl: this.#o.baseUrl,
      roomId: this.#o.roomId,
      caps: this.#o.roomPasswords ? SELF_HOSTED_CAPS : WATCH_CAPS,
      ...(this.#o.device ? { device: this.#o.device } : {}),
      ...(this.#o.name ? { name: this.#o.name } : {}),
      ...(this.#o.table ? { follow: [this.#o.table] } : {}),
      ...(this.#o.roomPassword ? { roomPassword: () => this.#o.roomPassword ?? null } : {}),
      ...(this.#o.deps ? { deps: this.#o.deps } : {}),
      onGone: (why) => {
        // The room cannot be reached for good: before the game opened the open fails, after it the feed is lost.
        if (this.#opening) this.#failOpening(why === "no-room" ? new ReplayOpenError("missing") : this.#unopened());
        else this.#failFollowing();
      },
      onBlocked: () => {
        if (this.#opening) this.#failOpening(new ReplayOpenError("blocked"));
        else this.#failFollowing();
      },
      onLocked: (locked) => {
        if (this.#opening) this.#failOpening(new ReplayOpenError("password"));
        else this.#o.emit({ type: "locked", locked });
      },
      onConnection: (connected) => {
        if (connected) this.#answered = true;
        else this.#queue(this.#feed.onDisconnected());
      },
      onMessage: (message: ServerMessage) => {
        if (message.ch === "room" && message.kind === "refused" && message.reason === "room-password") {
          // The room is locked and this hello brought no password, or a wrong one: asking for it is the opener's.
          if (this.#opening) this.#failOpening(new ReplayOpenError("room-password"));
          else this.#failFollowing();
          return;
        }
        if (message.ch === "room" && message.kind === "refused" && message.reason === "room-busy") {
          // The next try waits for the address's password tries to refill, or it would spend the ones a right guess needs.
          this.#socket?.delayAfterRoomBusy();
          // The room's own tries are spent by everyone's guesses: it closes the socket, which tries again with its backoff,
          // and the line says why it takes a while. The wait is the longer one, and past it the opening says the room is busy.
          // A watcher already following only waits: its socket's next try is the room's to take.
          if (this.#opening && !this.#busy) {
            this.#busy = true;
            this.#answered = true;
            // Armed once per opening: a room alternating busy with other answers cannot keep the opening waiting.
            if (!this.#busyWait) {
              this.#busyWait = true;
              this.#arm(this.#o.waitTimeoutMs ?? WATCH_BUSY_TIMEOUT_MS);
            }
            this.#o.onBusy?.(true);
          }
          return;
        }
        if (this.#busy) {
          this.#busy = false;
          this.#o.onBusy?.(false);
        }
        if (message.ch === "room" && message.kind === "refused" && message.reason === "rate-limited" && this.#opening) {
          // Too many tries at the room's password: the room closes the socket, and a retry would only try again.
          this.#failOpening(new ReplayOpenError("rate-limited"));
          return;
        }
        this.#queue(this.#feed.onMessage(message));
      },
    });
    this.#socket = socket;
    socket.connect();
  }

  #queue(actions: readonly WatchAction[]): void {
    if (actions.length === 0 || this.#disposed) return;
    this.#chain = this.#chain.then(async () => {
      for (const action of actions) {
        if (this.#disposed) return;
        try {
          await this.#apply(action);
        } catch (cause) {
          const error = cause instanceof Error ? cause : new Error(String(cause));
          if (this.#opening) this.#failOpening(error);
          else this.#failFollowing();
        }
      }
    });
  }

  async #apply(action: WatchAction): Promise<void> {
    const { core, emit } = this.#o;
    switch (action.kind) {
      case "open":
      case "reset": {
        const opened = await core.open({
          kind: "live",
          header: action.header,
          commands: action.commands,
          checksums: action.checksums,
          outcome: (action.outcome ?? null) as GameOutcome | null,
          packs: this.#o.packs,
        });
        this.#info = opened.info;
        this.#clearTimer();
        if (action.kind === "open") {
          this.#opening?.resolve(opened);
          this.#opening = null;
          if (this.#presence) emit(this.#presence);
        } else emit({ type: "info", info: opened.info, change: "reset", added: 0 });
        return;
      }
      case "append": {
        if (!this.#info) return;
        const before = this.#info.length;
        this.#info = core.liveAppend(action.commands, action.checksums);
        emit({ type: "info", info: this.#info, change: "append", added: this.#info.length - before });
        return;
      }
      case "rewind":
        if (!this.#info) return;
        this.#info = core.liveRewind(action.to, action.adjusted === true);
        emit({ type: "info", info: this.#info, change: "rewind", added: 0 });
        return;
      case "end":
        if (!this.#info) return;
        this.#info = core.liveEnd((action.outcome ?? null) as GameOutcome | null, action.adjusted === true);
        emit({ type: "info", info: this.#info, change: "end", added: 0 });
        return;
      case "resync":
        // A gap in the log: reconnecting makes the room send the whole log again.
        this.#connect();
        return;
      case "waiting":
        // The room is there but the host has not started the game: wait longer before calling it gone.
        if (this.#opening) this.#arm(this.#o.waitTimeoutMs ?? WATCH_WAIT_TIMEOUT_MS);
        return;
      case "refused":
        if (this.#opening) this.#failOpening(new ReplayOpenError("full"));
        else this.#failFollowing();
        return;
      case "missing":
        // The room says the linked table is not there: it is gone now, not a host still to start (#1021).
        if (this.#opening) this.#failOpening(new ReplayOpenError("missing"));
        else this.#failFollowing();
        return;
      case "presence":
        this.#presence = { type: "presence", hostConnected: action.hostConnected, watchers: action.watchers };
        if (!this.#opening) emit(this.#presence);
        return;
      case "closed":
        if (this.#opening) return this.#failOpening(new ReplayOpenError("missing"));
        emit({ type: "closed", reason: action.reason });
        return;
    }
  }

  /** Following broke after the game was open (a reset that could not be read, a log past the cap): say so and stop. */
  #failFollowing(): void {
    if (this.#disposed) return;
    this.dispose();
    this.#o.emit({ type: "failed" });
  }

  #failOpening(error: Error): void {
    const opening = this.#opening;
    if (!opening) return;
    this.#opening = null;
    this.#clearTimer();
    this.dispose();
    opening.reject(error);
  }

  #clearTimer(): void {
    if (this.#timer === null) return;
    (this.#o.deps?.clearTimer ?? ((handle) => clearTimeout(handle as ReplayHandle)))(this.#timer);
    this.#timer = null;
  }
}

type ReplayHandle = ReturnType<typeof setTimeout>;
