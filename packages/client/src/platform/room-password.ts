/**
 * A self-hosted room server that wants its (new) password while something on this device waits for it: the room this
 * device is in (or on its way into), a single-player game streaming to watchers, or a game being watched. Each of them
 * goes on by itself once the player has entered it (`live/room-access.ts`), so this only says who waits and for which
 * server. `scenes/room-password.ts` asks.
 */
import { onLiveStatus } from "./live-watch.js";
import { onRoomState } from "./room.js";

export type PasswordWaiter = "room" | "stream" | "watch";

export interface PasswordWait {
  readonly who: PasswordWaiter;
  readonly server: string;
}

const waits = new Map<PasswordWaiter, string>();
const changed = new Set<() => void>();
const declined = new Set<(wait: PasswordWait) => void>();

/** `who` waits for `server`'s password, or (null) no longer does. */
export function setPasswordWait(who: PasswordWaiter, server: string | null): void {
  if ((waits.get(who) ?? null) === server) return;
  if (server === null) waits.delete(who);
  else waits.set(who, server);
  for (const listener of [...changed]) listener();
}

/** Everything that waits, the room first. */
export const passwordWaits = (): PasswordWait[] =>
  (["room", "stream", "watch"] as const).flatMap((who) => {
    const server = waits.get(who);
    return server === undefined ? [] : [{ who, server }];
  });

/** What holds up a game being watched: its own connection, or the room's for a guest without a seat. Not a stream. */
export const watchPasswordWait = (): PasswordWait | null => passwordWaits().find(({ who }) => who !== "stream") ?? null;

/** What to ask for now; null when nothing waits. */
export const passwordWait = (): PasswordWait | null => passwordWaits()[0] ?? null;

export function onPasswordWait(listener: () => void): () => void {
  changed.add(listener);
  return () => void changed.delete(listener);
}

/** Runs `run` once nothing waits for `server` any more: at once when that is so already. */
export function oncePasswordSettled(server: string, run: () => void): () => void {
  const settled = (): boolean => ![...waits.values()].includes(server);
  if (settled()) {
    run();
    return () => undefined;
  }
  const off = onPasswordWait(() => {
    if (!settled()) return;
    off();
    run();
  });
  return off;
}

/** The player backed out of typing it. Whoever can't go on without it gives up; a game plays on and keeps waiting. */
export function onPasswordDeclined(listener: (wait: PasswordWait) => void): () => void {
  declined.add(listener);
  return () => void declined.delete(listener);
}

/** One question stands for everything that waits for `server`, and so does backing out of it. */
export function declinePassword(server: string): void {
  for (const wait of passwordWaits()) if (wait.server === server) for (const listener of [...declined]) listener(wait);
}

/** The room and the stream say it in their state (a watched game's own screen reports for itself). */
export function watchPasswordWaits(): () => void {
  const stops = [
    onRoomState((state) => setPasswordWait("room", state.locked ? (state.server ?? null) : null)),
    onLiveStatus((status) => setPasswordWait("stream", status.locked)),
  ];
  return () => stops.forEach((stop) => stop());
}
