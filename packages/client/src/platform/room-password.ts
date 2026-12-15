/**
 * A self-hosted room server that wants a password while something on this device waits for it: the room this device is in
 * (or on its way into), a single-player game streaming to watchers, a game being watched, or a watch link being opened.
 * Two kinds of password wait here (#1454). The server's own: each waiter goes on by itself once the player has entered it
 * (`live/room-access.ts`). A room's own, which only the room can check: the answer goes back to whoever asked (the room
 * session, which keeps it in memory only, or the watch link). So this only says who waits, for which server and for which
 * password; `scenes/room-password.ts` asks, one question at a time, over whatever screen is up.
 */
import { onLiveStatus } from "./live-watch.js";
import { answerRoomPassword, onRoomState } from "./room.js";

/**
 * Who waits: the room this device is in, a game's stream, a game being watched, or a watch link being opened (`open`,
 * which can only wait for a room's own password).
 */
export type PasswordWaiter = "room" | "stream" | "watch" | "open";

/**
 * A room's own password question (#1454): asked of a guest (`ask`; `wrong`: the one typed was refused) or of a host
 * choosing the password its server asks for in every room (`create`).
 */
export type RoomPasswordQuestion = "ask" | "wrong" | "create";

export interface PasswordWait {
  readonly who: PasswordWaiter;
  readonly server: string;
  /**
   * Absent: the server's own password (the dialog that gets a token for it). Present: the room's own password. Cancel on
   * that one ends the join, so unlike the server's it is never offered again from a lobby, Pause or a watch bar.
   */
  readonly room?: RoomPasswordQuestion;
  /** Which room a room question is about (its code or id): two rooms on one server are two questions. */
  readonly roomRef?: string;
}

const ORDER: readonly PasswordWaiter[] = ["room", "open", "stream", "watch"];
const waits = new Map<PasswordWaiter, { server: string; room?: RoomPasswordQuestion; roomRef?: string }>();
const changed = new Set<() => void>();
const declined = new Set<(wait: PasswordWait) => void>();
/** Who takes a room question's answer when it is not the room session: a watch link being opened. */
const answerers = new Map<PasswordWaiter, (password: string | null) => void>();

/** `who` waits for `server`'s password (or, with `room`, a room's own), or (null) no longer does. */
export function setPasswordWait(
  who: PasswordWaiter,
  server: string | null,
  room?: RoomPasswordQuestion,
  roomRef?: string,
): void {
  const before = waits.get(who);
  if (
    server === null
      ? before === undefined
      : before?.server === server && before.room === room && before.roomRef === roomRef
  )
    return;
  if (server === null) waits.delete(who);
  else waits.set(who, { server, ...(room ? { room } : {}), ...(room && roomRef ? { roomRef } : {}) });
  for (const listener of [...changed]) listener();
}

/** Everything that waits, the room first. */
export const passwordWaits = (): PasswordWait[] =>
  ORDER.flatMap((who) => {
    const wait = waits.get(who);
    return wait === undefined ? [] : [{ who, ...wait }];
  });

/**
 * What one question stands for: the same server and the same password. The server's covers everyone who waits for it; a
 * room's own answer goes only to the waiter the dialog opened for (`answerRoomQuestion`), so each waiter's is its own.
 */
export const passwordWaitKey = (wait: PasswordWait): string =>
  `${wait.server}|${wait.room ?? ""}|${wait.roomRef ?? ""}|${wait.room ? wait.who : ""}`;

/** The server passwords that wait: the questions Cancel leaves open to be offered again. */
const serverWaits = (): PasswordWait[] => passwordWaits().filter((wait) => wait.room === undefined);

/** What holds up a game being watched: its own connection, or the room's for a guest without a seat. Not a stream. */
export const watchPasswordWait = (): PasswordWait | null => serverWaits().find(({ who }) => who !== "stream") ?? null;

/** The server password to offer now (a lobby, Pause or a watch bar after a Cancel); null when nothing waits for one. */
export const passwordWait = (): PasswordWait | null => serverWaits()[0] ?? null;

export function onPasswordWait(listener: () => void): () => void {
  changed.add(listener);
  return () => void changed.delete(listener);
}

/** Runs `run` once nothing waits for `server`'s own password any more: at once when that is so already. */
export function oncePasswordSettled(server: string, run: () => void): () => void {
  const settled = (): boolean => ![...waits.values()].some((wait) => wait.server === server && wait.room === undefined);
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

/** One question stands for everything that waits for `server`'s password, and so does backing out of it. */
export function declinePassword(server: string): void {
  for (const wait of serverWaits()) if (wait.server === server) for (const listener of [...declined]) listener(wait);
}

/**
 * A watch link's room is locked: asks for its password and resolves with what the player typed, or null when they back
 * out. It waits as `open`, so the same watch (`scenes/room-password.ts`) opens the dialog.
 */
export function askLinkRoomPassword(server: string, wrong: boolean, roomRef?: string): Promise<string | null> {
  return new Promise((resolve) => {
    answerers.set("open", (password) => {
      answerers.delete("open");
      setPasswordWait("open", null);
      resolve(password);
    });
    setPasswordWait("open", server, wrong ? "wrong" : "ask", roomRef);
  });
}

/**
 * The player's answer to a room's own question: what they typed, or null when they backed out. It goes to whoever asked:
 * a watch link being opened, or the room session (which keeps it in memory for its own life and never stores it).
 */
export function answerRoomQuestion(wait: PasswordWait, password: string | null): void {
  const answerer = answerers.get(wait.who);
  if (answerer) answerer(password);
  else answerRoomPassword(password);
}

/** The room and the stream say it in their state (a watched game's own screen reports for itself). */
export function watchPasswordWaits(): () => void {
  const stops = [
    onRoomState((state) => {
      if (state.locked) setPasswordWait("room", state.server ?? null);
      // The room's own password: only a self-hosted server has one, and it always has an address.
      else if (state.roomPasswordAsk)
        setPasswordWait("room", state.server ?? "", state.roomPasswordAsk, state.code ?? state.roomId ?? undefined);
      else setPasswordWait("room", null);
    }),
    onLiveStatus((status) => setPasswordWait("stream", status.locked)),
  ];
  return () => stops.forEach((stop) => stop());
}
