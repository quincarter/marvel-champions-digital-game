/**
 * The clocks of a watch link's opening (#1454), in one small module both the page's replay host and the worker's watcher
 * import, so the host's deadline is built from the very numbers the opening is bounded by and cannot drift from them.
 */

/** A server's `/health` read, made before a watch's hello when room passwords may be in play. */
export const ROOM_HEALTH_MS = 5_000;
/** A door that does not answer by then is taken as down: the door is the first call of a join, so it is kept short. */
export const DOOR_CALL_TIMEOUT_MS = 8_000;
/** The whole of a door's busy waiting: the join ends busy rather than wait past this. */
export const DOOR_BUDGET_MS = 30_000;
/** A room that has not sent its game by then is closed, unknown, or unreachable. */
export const WATCH_OPEN_TIMEOUT_MS = 15_000;
/** A room that exists but whose host has not started the game yet is waited for this long instead. */
export const WATCH_WAIT_TIMEOUT_MS = 45_000;
/** Slack over the sum below for the worker's own start and the game's rebuild. */
export const WATCH_DEADLINE_MARGIN_MS = 10_000;

/**
 * How long the page lets a `watch` request run before it stops the worker: the health read, the door's busy waiting and
 * the call that ends it (the budget is checked between calls), then the opening and the waiting for a host that has not
 * started, and a margin. A request is only cut off once every clock inside it has had its say.
 */
export const WATCH_REQUEST_DEADLINE_MS =
  ROOM_HEALTH_MS +
  DOOR_BUDGET_MS +
  DOOR_CALL_TIMEOUT_MS +
  WATCH_OPEN_TIMEOUT_MS +
  WATCH_WAIT_TIMEOUT_MS +
  WATCH_DEADLINE_MARGIN_MS;
