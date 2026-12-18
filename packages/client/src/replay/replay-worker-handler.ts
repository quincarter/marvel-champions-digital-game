/**
 * The replay worker's answer to each request (`workers/replay.worker.ts`), apart from the worker global so a test can
 * drive the same code with a core and a `post` of its own.
 */
import type { ReplayCore } from "./replay-core.js";
import { ReplayOpenError } from "./replay-core.js";
import type { ReplayRequest, ReplayResponse } from "./replay-protocol.js";
import { roomPasswordsDecision } from "../live/room-health.js";
import { LiveWatcher, type LiveFeedPort } from "../live/watch-controller.js";

/** Handles the worker's requests against `core`, answering through `post`; it keeps the live watcher between them. */
export function replayRequestHandler(
  core: ReplayCore,
  post: (message: ReplayResponse, transfer?: Transferable[]) => void,
): (request: ReplayRequest) => Promise<void> {
  let watcher: LiveWatcher | null = null;
  return async function handle(request: ReplayRequest): Promise<void> {
    try {
      switch (request.kind) {
        case "open": {
          // An ordinary open ends any live follow: nothing from a room may reach the replay now on show.
          watcher?.dispose();
          watcher = null;
          const { cardPool, info } = await core.open(request.source);
          post({ kind: "opened", id: request.id, cardPool, info });
          return;
        }
        case "watch": {
          // The server's health is read here, off the main thread, once for a link's opening: what it said goes back to
          // main, which hands it to the retries (`roomPasswords: "yes" | "no"`).
          const passwords = await roomPasswordsDecision(request.roomPasswords, request.syncUrl);
          if (passwords.learned) post({ kind: "health", id: request.id, answer: passwords.learned });
          watcher?.dispose();
          // The socket lives here, in the worker that rebuilds the game: the main thread only gets the events.
          watcher = new LiveWatcher({
            core,
            baseUrl: request.syncUrl,
            roomId: request.roomId,
            ...(request.device ? { device: request.device } : {}),
            ...(request.name ? { name: request.name } : {}),
            ...(request.table ? { table: request.table } : {}),
            ...(request.roomPassword ? { roomPassword: request.roomPassword } : {}),
            ...(passwords.cap ? { roomPasswords: true as const } : {}),
            onBusy: (busy) => post({ kind: "busy", id: request.id, busy }),
            packs: request.packs,
            // The browser's MessagePort, narrowed to the few members the watcher uses.
            ...(request.feed ? { feed: request.feed as unknown as LiveFeedPort } : {}),
            emit: (event) => post({ kind: "live", event }),
          });
          const { cardPool, info } = await watcher.open();
          post({ kind: "opened", id: request.id, cardPool, info });
          return;
        }
        case "snapshot":
          post({ kind: "snapshot", id: request.id, snapshot: core.snapshot(request.n, request.played) });
          return;
        case "export": {
          const { bytes, name } = await core.exportFile();
          post({ kind: "exported", id: request.id, bytes, name }, [bytes.buffer]);
          return;
        }
        case "exportLog":
          post({ kind: "exportedLog", id: request.id, ...(await core.exportLog(request.lang)) });
          return;
      }
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : String(cause);
      post({
        kind: "failed",
        id: request.id,
        message,
        ...(cause instanceof ReplayOpenError ? { code: cause.code } : {}),
      });
    }
  };
}
