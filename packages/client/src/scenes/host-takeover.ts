/**
 * A guest's board when the room makes this device its host (#884, docs/host-migration.md 2.8): the room worker has
 * swapped the session and written the claimed game as a local save (`LiveRoomController.#becomeHost`), and names it
 * (`room-resume-game`). The board is still showing the guest's view (the seat host, or the watch), which follows a log
 * this device no longer reads, so it puts that view away, resumes the save as a reloading host does (it reattaches to the
 * room) and opens the board on it. Without this the new host kept the mirror: hand face down, nothing to press.
 */
/** What the takeover needs from the table, so the order of the steps can be tested without Phaser. */
export interface HostTakeoverDeps {
  /** The table takes no more input (nothing may reach the device's own store while the view is put away). */
  hold(): void;
  /** Puts the guest's view (seat or watch) away and the device's own host and store back. */
  leaveGuestView(): void;
  /** `resumeLocalSave`: the screen the save opens on, null when it could not be resumed, false when another open won. */
  resume(gameId: string): Promise<string | null | false>;
  /** The scene is still the one on screen. */
  alive(): boolean;
  /** Opens `screen` (this very board restarts on its own key). */
  open(screen: string | null): void;
}

/** Runs the takeover; the outcome is for tests: "opened", "failed" (the Title) or "skipped" (nothing was opened). */
export async function resumeAsHost(gameId: string, deps: HostTakeoverDeps): Promise<"opened" | "failed" | "skipped"> {
  if (!deps.alive()) return "skipped";
  deps.hold();
  deps.leaveGuestView();
  const screen = await deps.resume(gameId);
  if (screen === false || !deps.alive()) return "skipped";
  deps.open(screen);
  return screen === null ? "failed" : "opened";
}

/**
 * Whether a board that plays its own host game must now follow the room as a guest: the room made another device its
 * host (this session was swapped for a guest one), so the game this board runs is a fork (#884, 2.8 point 8, 2.10).
 * An Epic table's host is its own flow, and a game that is over or not started has nothing to follow. The new guest
 * session's first started states carry no seats yet (its seat tokens come with the welcome): the seat roster must be there,
 * or the board would open the room's game as a watch, seatless.
 */
export function mustFollowAsGuest(
  room: {
    readonly role: string;
    readonly started: boolean;
    readonly gameOver: boolean;
    readonly seats: readonly unknown[];
    readonly epic?: unknown;
  },
  runsOwnHostGame: boolean,
): boolean {
  return (
    runsOwnHostGame && room.role === "guest" && room.started && !room.gameOver && !room.epic && room.seats.length > 0
  );
}

/** What the demoted host's board needs, so the steps can be tested without Phaser. */
export interface FollowAsGuestDeps {
  hold(): void;
  /** Opens the room's game for this device: a seat to play from (entered, ready) or a watch, or null when it cannot. */
  openRoomGame(): Promise<"seat" | "watch" | null>;
  alive(): boolean;
  /** The board shows the seat afresh; a watch was already handed over by `openRoomGame`. */
  restart(): void;
  toTitle(): void;
}

export async function followAsGuest(deps: FollowAsGuestDeps): Promise<"seat" | "watch" | "failed" | "skipped"> {
  if (!deps.alive()) return "skipped";
  deps.hold();
  const opened = await deps.openRoomGame();
  if (!deps.alive()) return "skipped";
  if (opened === null) {
    deps.toTitle();
    return "failed";
  }
  if (opened === "seat") deps.restart();
  return opened;
}
