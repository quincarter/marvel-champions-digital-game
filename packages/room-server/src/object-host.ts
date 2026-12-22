/**
 * Hosts the Worker's Durable Object classes in one Node process, the way Cloudflare's runtime does for each object:
 *
 * - **One instance per name**, made on first use and kept while it has open sockets, a pending alarm, or was used in
 *   the last few minutes (so in-memory state such as a limiter's lookup counts lasts about as long as on Cloudflare).
 * - **One event at a time** per instance (the input gate): a fetch, a socket message or close, and an alarm all queue
 *   behind the one before, so the room logic sees the same ordering it does on Cloudflare.
 * - **Alarms** are rows in the store, armed as timers, and armed again from the store when the server restarts.
 * - **Sockets** go through the Hibernation API's shape (`acceptWebSocket`, `getWebSockets`, attachments), so the
 *   unchanged `GameRoom` and `RoomDirectory` wrappers drive them. Nothing hibernates here: an instance with sockets
 *   simply stays in memory.
 *
 * The namespace satisfies `DurableObjectNamespaceLike`, so the Worker's own request handlers call it unchanged.
 */

import type { DurableObjectNamespaceLike, DurableObjectStubLike, WebSocketLike } from "@mc/sync-worker/env";
import type { KnownPlayer } from "./access.js";
import { SqliteStorage, type SqliteStore } from "./sqlite-store.js";

/** What a hosted class must offer: the legacy Durable Object shape, with the optional handlers the runtime calls. */
export interface HostedObject {
  fetch(request: Request): Promise<Response>;
  alarm?(): Promise<unknown>;
  webSocketMessage?(ws: WebSocketLike, message: string | ArrayBuffer): Promise<void>;
  webSocketClose?(ws: WebSocketLike, code?: number, reason?: string): Promise<void>;
  webSocketError?(ws: WebSocketLike, error?: unknown): Promise<void>;
}

/** The state a hosted class's constructor receives: storage plus the Hibernation API's socket calls. */
export interface HostedState {
  readonly storage: SqliteStorage;
  acceptWebSocket(ws: WebSocketLike): void;
  getWebSockets(): WebSocketLike[];
  setWebSocketAutoResponse(pair: unknown): void;
}

/** Another kind of object, as the object of `state` may call it: not once that one was replaced, from a timer, say. */
export const stubsFor = (state: HostedState, ns: DurableObjectNamespaceLike): DurableObjectNamespaceLike => ({
  idFromName: (name) => ns.idFromName(name),
  get: (id) => {
    const stub = ns.get(id);
    return {
      fetch: async (request) => {
        if (state.storage.retired) throw new Error("this object was replaced");
        return stub.fetch(request);
      },
    };
  },
});

/** A real socket's slice the host needs: send, close, and a way to hear its events. */
export interface RawSocket {
  send(text: string): void;
  close(code?: number, reason?: string): void;
}

/** A socket as a hosted object sees it: the raw socket plus the attachment the Hibernation API keeps for it. */
export class HostedSocket implements WebSocketLike {
  private attachment: unknown = null;
  open = true;
  /** Cut off by the server (a flood): what it sent and is still waiting in the queue is dropped. */
  cutOff = false;
  /** Its object was replaced (`ObjectNamespace.startOver`): the one there now never knew it, so hears nothing of it. */
  detached = false;

  constructor(
    private readonly raw: RawSocket,
    /** Where it came from, as the server reads that now (`RoomServer.configure` can change how). */
    private readonly from?: () => string,
    /** Who the official service says it is, when the server asks for that. */
    readonly player?: KnownPlayer,
  ) {}

  /** The network address it came from, for the server's admins; kept only as long as the socket. */
  get address(): string | undefined {
    return this.from?.();
  }

  send(message: string): void {
    if (!this.open) throw new Error("socket closed");
    this.raw.send(message);
  }

  close(code?: number, reason?: string): void {
    if (!this.open) return;
    this.open = false;
    this.raw.close(code, reason);
  }

  serializeAttachment(value: unknown): void {
    this.attachment = value === undefined ? null : structuredClone(value);
  }

  deserializeAttachment(): unknown {
    return this.attachment === null ? null : structuredClone(this.attachment);
  }
}

/** An instance with no socket, no alarm and nothing queued is dropped from memory this long after its last event. */
export const IDLE_EVICT_MS = 5 * 60_000;

/** A failed alarm is tried again this many times, after 2 s, 4 s, 8 s and so on, as Cloudflare does. */
export const ALARM_RETRIES = 6;
const ALARM_RETRY_BASE_MS = 2_000;

/** The longest a timer can wait in Node (about 24.8 days); a later alarm re-arms when this one wakes. */
const MAX_TIMER_MS = 2 ** 31 - 1;

interface Instance<T extends HostedObject> {
  readonly object: T;
  readonly storage: SqliteStorage;
  readonly sockets: Set<HostedSocket>;
  queue: Promise<unknown>;
  /** Events queued or running. */
  pending: number;
  lastUsed: number;
  timer: ReturnType<typeof setTimeout> | null;
  /** Retries of a failing alarm so far. */
  alarmRetries: number;
  alarmAt: number | null;
}

export interface NamespaceOptions {
  /** The clock alarms are measured against; tests pass their own. */
  readonly now?: () => number;
  /** Called with any error an event handler throws (the runtime would log it); defaults to `console.error`. */
  readonly onError?: (error: unknown, where: string) => void;
}

export class ObjectNamespace<T extends HostedObject> implements DurableObjectNamespaceLike {
  private readonly instances = new Map<string, Instance<T>>();
  private readonly now: () => number;
  private readonly onError: (error: unknown, where: string) => void;
  private closed = false;

  constructor(
    private readonly store: SqliteStore,
    readonly kind: string,
    private readonly make: (state: HostedState) => T,
    options: NamespaceOptions = {},
  ) {
    this.now = options.now ?? Date.now;
    this.onError = options.onError ?? ((error, where) => console.error(`[${kind}] ${where}:`, error));
  }

  idFromName(name: string): object {
    return { name };
  }

  get(id: object): DurableObjectStubLike {
    const name = (id as { name: string }).name;
    return { fetch: (request: Request) => this.run(name, "fetch", (object) => object.fetch(request)) };
  }

  /** Arms the timers for every alarm the store holds for this kind: a restarted server picks up where it stopped. */
  restoreAlarms(): void {
    for (const row of this.store.alarms()) {
      if (row.ns === this.kind) this.instance(row.name);
    }
  }

  /** The instance for a name, made (and its alarm armed) on first use. */
  instance(name: string): Instance<T> {
    let entry = this.instances.get(name);
    if (entry) return entry;
    const sockets = new Set<HostedSocket>();
    const storage = new SqliteStorage(this.store, this.kind, name, (at) => this.arm(name, at));
    const state: HostedState = {
      storage,
      acceptWebSocket: (ws) => {
        if (ws instanceof HostedSocket) sockets.add(ws);
      },
      getWebSockets: () => [...sockets].filter((ws) => ws.open),
      // The host answers the live list's ping itself (`server.ts`), as the runtime's auto-response does.
      setWebSocketAutoResponse: () => {},
    };
    entry = {
      object: undefined as unknown as T,
      storage,
      sockets,
      queue: Promise.resolve(),
      pending: 0,
      lastUsed: this.now(),
      timer: null,
      alarmAt: null,
      alarmRetries: 0,
    };
    this.instances.set(name, entry);
    // The constructor runs once the entry exists, so an alarm it sets finds it.
    (entry as { object: T }).object = this.make(state);
    this.arm(name, this.store.pendingAlarm(this.kind, name));
    return entry;
  }

  /**
   * Runs one event on an instance, after every event queued before it (the input gate). The returned promise rejects
   * when the event throws (the error is also logged); callers that do not wait for it use `post`, so one failed event
   * never becomes an unhandled rejection that stops the whole server.
   */
  run<R>(name: string, where: string, event: (object: T, entry: Instance<T>) => Promise<R> | R): Promise<R> {
    return this.enqueue(this.instance(name), where, event, true);
  }

  /**
   * As `run`, for a question about an instance that is not a use of it: it doesn't keep the instance in memory any
   * longer, and one made only to answer goes again right after.
   */
  look<R>(name: string, where: string, event: (object: T, entry: Instance<T>) => Promise<R> | R): Promise<R> {
    const known = this.instances.has(name);
    const entry = this.instance(name);
    if (!known) entry.lastUsed = Number.NEGATIVE_INFINITY;
    const answer = this.enqueue(entry, where, event, false);
    if (!known) void entry.queue.then(() => this.dropIfIdle(name, entry, this.now()));
    return answer;
  }

  private enqueue<R>(
    entry: Instance<T>,
    where: string,
    event: (object: T, entry: Instance<T>) => Promise<R> | R,
    isUse: boolean,
  ): Promise<R> {
    entry.pending += 1;
    const result = entry.queue.then(() => {
      if (entry.storage.retired) throw new Error("this object was replaced");
      return event(entry.object, entry);
    });
    const settle = () => {
      entry.pending -= 1;
      if (isUse) entry.lastUsed = this.now();
    };
    entry.queue = result.then(settle, (error: unknown) => {
      settle();
      // What an object that was replaced could not finish is no fault of anything.
      if (!entry.storage.retired) this.onError(error, where);
    });
    return result;
  }

  /** Runs an event nobody waits for: a failure is logged and ends there, as a failed event does on Cloudflare. */
  post(
    name: string,
    where: string,
    event: (object: T, entry: Instance<T>) => Promise<unknown> | unknown,
  ): Promise<void> {
    if (this.closed) return Promise.resolve();
    return this.run(name, where, event).then(
      () => {},
      () => {},
    );
  }

  /** Posts an event to every instance somebody is connected to. */
  postOpen(where: string, event: (object: T) => Promise<unknown> | unknown): void {
    for (const [name, { sockets }] of this.instances)
      if ([...sockets].some((ws) => ws.open)) void this.post(name, where, event);
  }

  /** Registers a socket with an instance, as `acceptWebSocket` does, without running anything on it. */
  adopt(name: string, ws: HostedSocket): void {
    this.instance(name).sockets.add(ws);
  }

  /**
   * Forgets every instance, once their rows in the store were replaced: what they still do reaches nothing, and their
   * sockets are closed as by a restart, so whoever was connected comes back to what is there now. Then arms the alarms.
   */
  startOver(): void {
    for (const entry of this.instances.values()) {
      entry.storage.retired = true;
      if (entry.timer) clearTimeout(entry.timer);
      entry.timer = null;
      for (const ws of entry.sockets) {
        ws.detached = true;
        ws.close(1012, "restarting");
      }
    }
    this.instances.clear();
    this.restoreAlarms();
  }

  /** A socket's message, close or error, delivered to its instance in order with everything else. */
  socketMessage(name: string, ws: HostedSocket, message: string | ArrayBuffer): Promise<void> {
    if (ws.detached) return Promise.resolve();
    // What a socket still has waiting, or sends while it closes, is dropped once the server cut it off or its object
    // closed it: someone put out of a room must not get back in by the same socket.
    return this.post(name, "webSocketMessage", (object) =>
      ws.cutOff || !ws.open ? undefined : object.webSocketMessage?.(ws, message),
    );
  }

  socketClosed(name: string, ws: HostedSocket, code?: number, reason?: string): Promise<void> {
    if (ws.detached) return Promise.resolve();
    return this.post(name, "webSocketClose", async (object, entry) => {
      ws.open = false;
      entry.sockets.delete(ws);
      await object.webSocketClose?.(ws, code, reason);
    });
  }

  socketError(name: string, ws: HostedSocket, error: unknown): Promise<void> {
    if (ws.detached) return Promise.resolve();
    return this.post(name, "webSocketError", async (object, entry) => {
      ws.open = false;
      entry.sockets.delete(ws);
      await object.webSocketError?.(ws, error);
    });
  }

  /** Instances held in memory right now (a room with sockets or a pending alarm). */
  get liveCount(): number {
    return this.instances.size;
  }

  /** Sockets open across every instance. */
  get socketCount(): number {
    let count = 0;
    for (const entry of this.instances.values()) count += entry.sockets.size;
    return count;
  }

  /** Stops every timer and closes every socket; the store keeps the alarms for the next start. */
  shutdown(): void {
    this.closed = true;
    for (const entry of this.instances.values()) {
      if (entry.timer) clearTimeout(entry.timer);
      entry.timer = null;
      for (const ws of entry.sockets) ws.close(1001, "server stopping");
    }
    this.instances.clear();
  }

  private arm(name: string, at: number | null): void {
    const entry = this.instances.get(name);
    if (!entry) return;
    if (entry.timer) clearTimeout(entry.timer);
    entry.timer = null;
    entry.alarmAt = at;
    if (at === null || this.closed) return;
    const wait = Math.min(Math.max(0, at - this.now()), MAX_TIMER_MS);
    entry.timer = setTimeout(() => this.fire(name, at), wait);
    // A pending alarm never keeps the process alive on its own.
    entry.timer.unref?.();
  }

  private fire(name: string, at: number): void {
    const entry = this.instances.get(name);
    if (!entry || entry.alarmAt !== at) return;
    entry.timer = null;
    if (at > this.now()) {
      this.arm(name, at);
      return;
    }
    // Like the runtime, the alarm row is cleared before the handler runs; the handler may set a new one. A handler
    // that throws is retried with backoff, as Cloudflare retries a failed alarm (up to ALARM_RETRIES times). An
    // in-flight row stays until the handler settles, so a process that dies inside it runs the alarm again on restart.
    void this.post(name, "alarm", async (object, current) => {
      if (current.alarmAt !== at) return;
      this.store.startAlarmRun(this.kind, name, at);
      current.alarmAt = null;
      try {
        await object.alarm?.();
        current.alarmRetries = 0;
      } catch (error) {
        if (current.alarmAt === null && current.alarmRetries < ALARM_RETRIES) {
          current.alarmRetries += 1;
          await current.storage.setAlarm(this.now() + ALARM_RETRY_BASE_MS * 2 ** (current.alarmRetries - 1));
        } else {
          current.alarmRetries = 0;
        }
        throw error;
      } finally {
        if (!this.closed && !current.storage.retired) this.store.endAlarmRun(this.kind, name);
      }
    });
  }

  /**
   * Drops instances that hold nothing live (no socket, no alarm, nothing queued) and were last used `IDLE_EVICT_MS`
   * ago or more. Their rows stay in the store; the next event makes a fresh instance over them, as a woken Durable
   * Object does. The server calls this every minute.
   */
  sweep(now: number = this.now()): number {
    let dropped = 0;
    for (const [name, entry] of this.instances) if (this.dropIfIdle(name, entry, now)) dropped += 1;
    return dropped;
  }

  private dropIfIdle(name: string, entry: Instance<T>, now: number): boolean {
    if (entry.pending > 0 || entry.sockets.size > 0 || entry.alarmAt !== null) return false;
    if (now - entry.lastUsed < IDLE_EVICT_MS || this.instances.get(name) !== entry) return false;
    return this.instances.delete(name);
  }
}
