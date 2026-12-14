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
import { deviceRoomAccess, noRoomAccess } from "./room-access.js";
import { DoorTicket, knockAtDoor, passDoor, type DoorOutcome } from "./room-door.js";
import { RoomSocket, type RoomSocketDeps } from "./room-socket.js";
import { WATCH_OPEN_TIMEOUT_MS, WATCH_WAIT_TIMEOUT_MS } from "./watch-deadlines.js";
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
  /**
   * What the viewer typed for a locked room (#1454). It goes only to the room's door (`live/room-door.ts`), which answers a
   * ticket that the hello of this watcher's own socket carries; the password is never said in a hello, and never stored.
   */
  readonly roomPassword?: string;
  /**
   * The hello also says `room-password`: set by the replay worker unless the server answered its `/health` without
   * `roomPasswords` (a failed read or a proxy's error sends it; the official server is never asked). Deployed servers take a nameless hello as an anonymous watcher only when every capability is `watch`.
   */
  readonly roomPasswords?: true;
  /**
   * The room's door said everyone's tries at its password together are spent (`room-busy`, #1454): told true while the
   * watcher waits to ask the door again, false once it stops. The wait is bounded, and past it the opening says it is busy.
   */
  readonly onBusy?: (busy: boolean) => void;
  /** `fetch` for the door; the global one when absent. */
  readonly fetch?: typeof fetch;
  /** Wall clock in ms, for the door's ticket and budget; `Date.now` when absent. */
  readonly now?: () => number;
  /** How long to wait for the room to answer with the game before calling it gone. */
  readonly openTimeoutMs?: number;
  /** How long to wait for a host that has not started the game yet. */
  readonly waitTimeoutMs?: number;
}

export { WATCH_OPEN_TIMEOUT_MS, WATCH_WAIT_TIMEOUT_MS };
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
  /** The ticket the room's door gave for the typed password (#1454): kept in memory, sent in each hello until it lapses. */
  readonly #ticket: DoorTicket;
  /** The ticket was got for the connection being made and no welcome has come since: a refusal now is a wrong password. */
  #ticketFresh = false;
  /** Counts the door walks, so one that was overtaken (the watcher closed) ends without effect. */
  #doorWalk = 0;
  #stopDoorWait: (() => void) | null = null;
  /** The newest presence the room reported, held while the game is still being opened. */
  #presence: LiveWatchEvent | null = null;

  constructor(options: LiveWatcherOptions) {
    this.#o = options;
    this.#feed = new WatchFeed(options.table);
    this.#ticket = new DoorTicket(options.now ?? (() => Date.now()));
  }

  /** Connects and settles once the game has arrived and is open; rejects with `missing` when the room is not there, `unreachable` when nothing answered. */
  open(): Promise<ReplayOpened> {
    return new Promise((resolve, reject) => {
      this.#opening = { resolve, reject };
      // A password in hand (a retry after the viewer typed it) goes to the door first, so the room is not asked twice.
      if (this.#o.roomPassword && this.#o.roomPasswords && !this.#o.feed) {
        void this.#goThroughDoor();
        return;
      }
      this.#arm(this.#o.openTimeoutMs ?? WATCH_OPEN_TIMEOUT_MS);
      this.#connect();
    });
  }

  dispose(): void {
    this.#disposed = true;
    this.#doorWalk++;
    this.#stopDoorWait?.();
    this.#ticket.clear();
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
    this.#timer = setTimer(() => this.#failOpening(this.#unopened()), ms);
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
      roomTicket: () => {
        const ticket = this.#ticket.current();
        // A hello that carries no ticket cannot have its ticket refused: its refusal is not a wrong password.
        if (ticket === null) this.#ticketFresh = false;
        return ticket;
      },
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
        if (connected) {
          this.#answered = true;
          this.#ticketFresh = false;
        } else this.#queue(this.#feed.onDisconnected());
      },
      onMessage: (message: ServerMessage) => {
        if (message.ch === "room" && message.kind === "refused" && message.reason === "room-password") {
          this.#locked();
          return;
        }
        this.#queue(this.#feed.onMessage(message));
      },
    });
    this.#socket = socket;
    socket.connect();
  }

  /**
   * The room is locked (#1454) and the hello brought no ticket, or one it no longer takes (it lapsed, or the password
   * changed). With the viewer's password in hand the door is gone through again; without it, or when a ticket got for this
   * very connection is refused, the opener is told (`room-password`) and asks the viewer, who is told if it was wrong.
   */
  #locked(): void {
    const refusedFresh = this.#ticketFresh;
    this.#ticketFresh = false;
    this.#ticket.clear();
    // The room closes this socket next, which would retry the same hello: it is closed here first.
    this.#socket?.close();
    if (this.#o.roomPassword && this.#o.roomPasswords && !refusedFresh) {
      void this.#goThroughDoor();
      return;
    }
    this.#fail(new ReplayOpenError("room-password"));
  }

  /** Fails the opening with `error`, or, once the game is open, ends the following. */
  #fail(error: ReplayOpenError): void {
    if (this.#opening) this.#failOpening(error);
    else this.#failFollowing();
  }

  /** Gives the viewer's password to the room's door and connects with the ticket it answers. */
  async #goThroughDoor(): Promise<void> {
    const password = this.#o.roomPassword;
    if (!password || this.#disposed) return;
    const walk = ++this.#doorWalk;
    const current = (): boolean => walk === this.#doorWalk && !this.#disposed;
    const deps = {
      fetch: this.#o.fetch ?? ((...args: Parameters<typeof fetch>) => globalThis.fetch(...args)),
      // The socket's own rule: a watcher given its own deps (a test's) has the access they name, else none.
      access: this.#o.deps ? (this.#o.deps.access ?? noRoomAccess) : deviceRoomAccess,
    };
    const setTimer = this.#o.deps?.setTimer ?? ((run: () => void, ms: number) => setTimeout(run, ms));
    const clearTimer = this.#o.deps?.clearTimer ?? ((handle: unknown) => clearTimeout(handle as ReplayHandle));
    const outcome = await passDoor({
      knock: () => knockAtDoor(deps, this.#o.baseUrl, this.#o.roomId, password),
      wait: (ms) =>
        new Promise<void>((resolve) => {
          const timer = setTimer(resolve, ms);
          this.#stopDoorWait = () => {
            clearTimer(timer);
            resolve();
          };
        }),
      alive: current,
      random: this.#o.deps?.random ?? Math.random,
      now: this.#o.now ?? (() => Date.now()),
      ...(this.#o.onBusy ? { onBusy: this.#o.onBusy } : {}),
    });
    this.#stopDoorWait = null;
    if (!current()) return;
    const failure = doorFailure(outcome);
    if (failure) {
      this.#fail(failure);
      return;
    }
    if (outcome.kind !== "ticket") return;
    this.#ticket.hold(outcome.ticket);
    this.#ticketFresh = true;
    // Time to open starts now that the door is passed: the door has its own bounds.
    if (this.#opening) this.#arm(this.#o.openTimeoutMs ?? WATCH_OPEN_TIMEOUT_MS);
    this.#connect();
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

/** How a door that was not passed ends an opening: the line the viewer reads follows from the code. Null: it was passed. */
function doorFailure(outcome: DoorOutcome): ReplayOpenError | null {
  switch (outcome.kind) {
    case "ticket":
    case "cancelled":
      return null;
    // The opener asks the viewer for the password again, and says the last was not right.
    case "wrong-password":
      return new ReplayOpenError("room-password");
    // The server's own password: the opener asks for it as it does for a socket the server turned away.
    case "server-password":
      return new ReplayOpenError("password");
    case "blocked":
      return new ReplayOpenError("blocked");
    case "rate-limited":
      return new ReplayOpenError("rate-limited");
    case "room-busy":
      return new ReplayOpenError("room-busy");
    case "not-found":
      return new ReplayOpenError("missing");
    case "disabled":
    case "unavailable":
      return new ReplayOpenError("unreachable");
  }
}
