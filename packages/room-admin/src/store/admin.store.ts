/**
 * What the page knows, as one signal per part of the worker's snapshot, so an element redraws only for what it reads.
 * The signals change only here: from the worker's updates and the address bar.
 */
import { signal } from "@lit-labs/signals";
import type { RoomBlockScope } from "@mc/sync-worker/room-access-protocol";
import { languageOf, textOf } from "../i18n/index.js";
import {
  type AdminCommand,
  type AdminSnapshot,
  type AdminUpdate,
  FIRST_SNAPSHOT,
  type Gate,
} from "../protocol/admin-protocol.js";
import { type Route, routeOf } from "../shared/route.js";

/** The part of `Worker` used, so a test can stand in for it. */
export interface AdminWorkerLike {
  postMessage(message: AdminCommand): void;
  onmessage: ((event: { readonly data: AdminUpdate }) => void) | null;
  onerror: ((event: unknown) => void) | null;
  terminate(): void;
}

export const spawnAdminWorker = (): AdminWorkerLike =>
  new Worker(new URL("../worker/admin.worker.ts", import.meta.url), {
    type: "module",
    name: "mc-room-admin",
  }) as unknown as AdminWorkerLike;

const gate = signal<Gate | "broken">(FIRST_SNAPSHOT.gate);
const serverName = signal(FIRST_SNAPSHOT.serverName);
const branding = signal(FIRST_SNAPSHOT.branding);
const picturing = signal(FIRST_SNAPSHOT.picturing);
const pictured = signal(FIRST_SNAPSHOT.pictured);
const storing = signal(FIRST_SNAPSHOT.storing);
const stored = signal(FIRST_SNAPSHOT.stored);
const user = signal(FIRST_SNAPSHOT.user);
const form = signal(FIRST_SNAPSHOT.form);
const setup = signal(FIRST_SNAPSHOT.setup);
const view = signal(FIRST_SNAPSHOT.view);
const dialog = signal(FIRST_SNAPSHOT.dialog);
const offline = signal(FIRST_SNAPSHOT.offline);
const route = signal<Route>({ page: "overview" });

const parts: { readonly [K in keyof AdminSnapshot]: { set(value: AdminSnapshot[K]): void } } = {
  gate,
  serverName,
  branding,
  picturing,
  pictured,
  storing,
  stored,
  user,
  form,
  setup,
  view,
  dialog,
  offline,
};

/** Read inside a `SignalWatcher` element's render. */
export const adminStore = {
  gate: { get: () => gate.get() },
  serverName: { get: () => serverName.get() },
  branding: { get: () => branding.get() },
  picturing: { get: () => picturing.get() },
  pictured: { get: () => pictured.get() },
  storing: { get: () => storing.get() },
  stored: { get: () => stored.get() },
  user: { get: () => user.get() },
  form: { get: () => form.get() },
  setup: { get: () => setup.get() },
  view: { get: () => view.get() },
  dialog: { get: () => dialog.get() },
  offline: { get: () => offline.get() },
  route: { get: () => route.get() },
} as const;

/** The page's language never changes while it is open. */
export const language = languageOf(globalThis.navigator?.languages ?? []);
export const text = textOf(language);

let worker: AdminWorkerLike | null = null;

function take<K extends keyof AdminSnapshot>(key: K, patch: Partial<AdminSnapshot>): void {
  if (key in patch) parts[key].set(patch[key] as AdminSnapshot[K]);
}

/** Starts the worker and follows the address and the page's visibility. Returns the way to stop. */
export function startAdmin(spawn: () => AdminWorkerLike = spawnAdminWorker): () => void {
  const stop = new AbortController();
  let heard = false;
  route.set(routeOf(location.pathname));
  try {
    worker = spawn();
  } catch {
    gate.set("broken");
    return () => {};
  }
  worker.onmessage = ({ data }) => {
    heard = true;
    for (const key of Object.keys(parts) as (keyof AdminSnapshot)[]) take(key, data.patch);
  };
  // A worker that never loaded leaves nothing to show; a later error is one command's, and the worker carries on.
  worker.onerror = () => {
    if (!heard) gate.set("broken");
  };
  send({ type: "start", language, route: route.get(), visible: !document.hidden });
  const { signal: until } = stop;
  window.addEventListener("popstate", () => follow(routeOf(location.pathname)), { signal: until });
  document.addEventListener("visibilitychange", () => send({ type: "visible", visible: !document.hidden }), {
    signal: until,
  });
  return () => {
    stop.abort();
    worker?.terminate();
    worker = null;
  };
}

export function send(command: AdminCommand): void {
  worker?.postMessage(command);
}

/** Asks about the person in a row of a people table, whose key (`personKey`) says which room they are in. */
export function askToRemove(row: string, block: RoomBlockScope): void {
  const [room = "", person = ""] = row.split(":");
  send({ type: "ask", question: { kind: "remove", room, person, block } });
}

function follow(next: Route): void {
  route.set(next);
  send({ type: "route", route: next });
}

/** Goes to one of the panel's own addresses without loading the page again. */
export function goTo(pathname: string): void {
  if (pathname !== location.pathname) history.pushState(null, "", pathname);
  follow(routeOf(pathname));
}
