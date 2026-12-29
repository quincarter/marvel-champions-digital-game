/**
 * The live-room worker (issue #876, docs/live-game-rooms.md section 5): owns the room's WebSocket and the publisher.
 * The engine worker streams the game to it over a port; the main thread only posts events (`init`, `enabled`) and
 * reads the status the worker posts back. Nothing here touches rendering.
 */
import { syncServiceUrl } from "../save-data/transfer-config.js";
import { IdbRoomStore } from "../live/live-room-store.js";
import { IdbSeatTokenStore } from "../live/room-seat-store.js";
import { IdbEpicLogStore } from "../live/epic-coordinator.js";
import { LiveRoomController } from "../live/live-room-controller.js";
import { ChatPopoutRelay } from "../live/chat-popout-protocol.js";
import { IdbGameStorage } from "../engine/idb-game-storage.js";
import { TakeoverPacks, importTakeoverGame } from "../live/room-takeover-deps.js";
import { PageFetch } from "../live/page-fetch.js";
import { CampaignPreflightBridge } from "../live/campaign-preflight-bridge.js";
import { lastFinishedResult } from "../engine/previous-game-facts.js";
import type {
  LiveControlMessage,
  LiveGameMessage,
  LiveRoomIn,
  LiveRoomOut,
  LiveStatusMessage,
} from "../live/live-room-protocol.js";

/** The client compiles with the DOM lib only, so this names the members of the worker global that are used. */
interface WorkerGlobal {
  postMessage(message: LiveRoomOut): void;
  addEventListener(type: "message", listener: (event: MessageEvent<LiveRoomIn>) => void): void;
}
const worker = self as unknown as WorkerGlobal;

let controller: LiveRoomController | null = null;
/** The packs main sent for a takeover (only while the room has `succession`); empty until then. */
const takeoverPacks = new TakeoverPacks();
/** The campaign preflight a claim runs first is main's to do (it holds the campaign store and the packs). */
const campaignPreflight = new CampaignPreflightBridge(({ id, state }) =>
  worker.postMessage({ kind: "room-campaign-preflight", id, state } satisfies LiveRoomOut),
);

/** A LAN game's server (#956) answers the page alone, where the page is an https one. */
const pageFetch = new PageFetch(
  (request) => worker.postMessage(request satisfies LiveRoomOut),
  self.origin.startsWith("https:"),
);

/** The chat's pop-out window talks to this worker over a BroadcastChannel; main only hears whether one is open. */
const popout = new ChatPopoutRelay({
  open: (name) =>
    new BroadcastChannel(name) as unknown as ReturnType<ConstructorParameters<typeof ChatPopoutRelay>[0]["open"]>,
  say: (text) => {
    const cid = crypto.randomUUID();
    controller?.onRoomCommand({ kind: "room-say", text, cid });
    // The Merc with the Mouth (Q50): main reads the table's phase, so it learns of a line the pop-out sent, by its id.
    if (text.trim() !== "") worker.postMessage({ kind: "chat-sent", cid });
  },
  onOpenChange: (open) => worker.postMessage({ kind: "chat-popout", open }),
  onDraft: (text) => worker.postMessage({ kind: "chat-popout-draft", text }),
  now: () => Date.now(),
  every: (fn, ms) => {
    const id = setInterval(fn, ms);
    return () => clearInterval(id);
  },
});

worker.addEventListener("message", (event) => {
  const message = event.data;
  if (message.kind === "init") {
    const { gamePort, presencePort, build, onlineName, device, lang, deviceSecret } = message;
    controller = new LiveRoomController({
      syncUrl: message.syncUrl,
      officialUrl: syncServiceUrl(),
      fetch: pageFetch.fetch,
      watchBase: message.watchBase,
      store: new IdbRoomStore(),
      onStatus: (status) => {
        worker.postMessage({ kind: "status", status });
        presencePort?.postMessage({ kind: "live", status } satisfies LiveStatusMessage);
      },
      // Tells the engine worker whether to stream at all (nothing is read or sent while off).
      onEnabledChange: (on) => gamePort?.postMessage({ kind: "enabled", on } satisfies LiveControlMessage),
      onStartRefused: (gid) => worker.postMessage({ kind: "room-start-refused", gid } satisfies LiveRoomOut),
      onGameNotAdmitted: (gid) => worker.postMessage({ kind: "room-game-not-admitted", gid } satisfies LiveRoomOut),
      onResync: () => gamePort?.postMessage({ kind: "resync" } satisfies LiveControlMessage),
      onProposal: (proposal) => gamePort?.postMessage(proposal satisfies LiveControlMessage),
      // Epic Multiplayer: the pod coordinator's inbound events go to the engine worker as commands.
      onPodInbound: (inbound) => gamePort?.postMessage(inbound satisfies LiveControlMessage),
      // Rooms and the lobby (issue #880): the seat tokens live in this worker's IndexedDB, never on the main thread.
      ...(build
        ? {
            room: {
              build,
              ...(device ? { device } : {}),
              ...(lang ? { lang } : {}),
              ...(deviceSecret ? { deviceSecret } : {}),
              onlineName: onlineName ?? "",
              ...(message.seatMasterComing ? { seatMasterComing: true } : {}),
              seatStore: new IdbSeatTokenStore(),
              epicStore: new IdbEpicLogStore(),
              // Git Gud (wave 7 Q48): this device's own last finished game, read from its saves in this worker.
              previousGameWon: async () => lastFinishedResult(await new IdbGameStorage(indexedDB).list()) === "won",
              onBranding: (branding) => worker.postMessage(branding satisfies LiveRoomOut),
              onState: (state) => {
                popout.onState(state);
                worker.postMessage({ kind: "room", state });
              },
              onResumeGame: (gameId) => worker.postMessage({ kind: "room-resume-game", gameId } satisfies LiveRoomOut),
              onDecks: (id, decks) => worker.postMessage({ kind: "room-decks", id, decks }),
              onSalvage: (game) => worker.postMessage({ kind: "room-salvage", ...game } satisfies LiveRoomOut),
              onCampaign: (message) => worker.postMessage({ kind: "room-campaign", message } satisfies LiveRoomOut),
              // Host hand-over (#884): the event for main, its token already redacted by the controller.
              onHostEvent: (event) => worker.postMessage(event satisfies LiveRoomOut),
              takeover: {
                save: () => takeoverPacks.save(),
                importGame: (save) => importTakeoverGame(new IdbGameStorage(indexedDB), save),
                campaignPreflight: (state) => campaignPreflight.request(state),
              },
              onSealed: (sealed, rev) => worker.postMessage({ kind: "sealed", ...sealed, rev } satisfies LiveRoomOut),
            },
          }
        : {}),
    });
    gamePort?.addEventListener("message", (e: MessageEvent<LiveGameMessage>) => controller?.onGameMessage(e.data));
    gamePort?.start();
    controller.setEnabled(message.enabled);
  } else if (message.kind === "enabled") {
    controller?.setEnabled(message.on);
  } else if (message.kind === "server") {
    controller?.setSyncUrl(message.syncUrl);
  } else if (message.kind === "room-branding") {
    controller?.setBrandingWanted(message.on, message.forget === true);
  } else if (message.kind === "room-packs") {
    takeoverPacks.set(message.packs);
  } else if (message.kind === "room-campaign-preflight-result") {
    campaignPreflight.answer(message.id, message.check);
  } else if (message.kind === "page-fetch-answer") {
    pageFetch.answer(message);
  } else if (message.kind === "chat-popout-recall") {
    popout.recall();
  } else if (message.kind === "chat-popout-arm") {
    popout.arm(message.token, message.draft);
  } else {
    if (message.kind === "room-say") popout.forgetDraft();
    controller?.onRoomCommand(message);
  }
});
