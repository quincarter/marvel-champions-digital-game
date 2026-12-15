/**
 * The host's between-scenarios driver, wired to the real room (docs/online-campaigns.md section 5.6 task 4). While this
 * device hosts a room bound to a campaign run, `campaign/room-binding.ts` carries a starter the Aftermath calls with its
 * `BetweenSession`; the driver it starts publishes `campaign-between`, answers each guest request with a `campaign-result`
 * and feeds accepted ones into the same service calls and fold the Aftermath uses offline. `live/campaign-between-room.ts`
 * holds the logic; this module supplies the room, service, content and clock. Only `platform/campaign-room.ts` loads it, and
 * that module is itself imported lazily by room-bound paths, so single player and offline play never load the driver.
 *
 * The driver runs on the main thread on purpose, not in the room worker: it holds the Aftermath's `BetweenSession` (the host's
 * screen state) and the main-thread `campaignService()`, and the offline Aftermath already judges decks on main. The room
 * worker only relays (`live-room-protocol.ts`). Moving it would split the fold across threads for no gain.
 */
import { campaignDefinitionIn, campaignRecordOf } from "../campaign/pack-campaigns.js";
import type { BetweenHostControls, BetweenHostStarter } from "../campaign/between-session.js";
import { setBetweenHostControls, setBetweenHostStarter } from "../campaign/room-binding.js";
import { campaignPool } from "../content/campaign-pool.js";
import { startBetweenHost, type BetweenHost, type BetweenWireRequest } from "../live/campaign-between-host.js";
import { createBetweenRoomWiring, firstPlayerSeatOf, type BetweenRoomWiring } from "../live/campaign-between-room.js";
import { optionalFreezeEligibleOf } from "../live/campaign-between.js";
import { campaignDeckJudgeOf, type BetweenDeckJudge } from "../live/campaign-between-validate.js";
import type { RoomState } from "../live/room-state.js";
import { appSession, campaignService } from "../session.js";
import type { BetweenSession } from "../campaign/between-session.js";
import { assignCandidates } from "../view/room-lobby-model.js";
import { campaignSeatId } from "../live/campaign-room.js";
import { loadedPacks } from "../packs/pack-registry.js";
import { openRunPacksNow } from "../campaign/run-packs.js";
import {
  assignSeat,
  onCampaignBetweenAck,
  onCampaignRequest,
  onRoomState,
  roomState,
  sendCampaignBetween,
  sendCampaignResult,
} from "./room.js";

const NOT_PLAYABLE = "This campaign cannot be edited here.";
const refusingJudge: BetweenDeckJudge = { deck: () => NOT_PLAYABLE, switched: () => NOT_PLAYABLE };

let wiring: BetweenRoomWiring | null = null;
/** The run the driver was started for: a different bound run (the host switched runs) stops the old one. */
let boundRun: string | null = null;
/** The Aftermath's session the running driver reads: the record's seats say which campaign seat the first player is. */
let activeSession: BetweenSession | null = null;

function wiringOf(): BetweenRoomWiring {
  wiring ??= createBetweenRoomWiring({
    start: startBetweenHost,
    room: roomState,
    deps: {
      service: campaignService(),
      send: (msg) => {
        if (msg.kind === "campaign-between") {
          const { kind: _kind, ...state } = msg;
          return sendCampaignBetween(state);
        }
        const { kind: _kind, ...result } = msg;
        return sendCampaignResult(result);
      },
      // The room stamped `seat` from the sender's seats and `from` with who sent it (the driver reads `msg.from`, so the
      // authorisation and the reply stay with the requester even if the seat changed hands); a relay without `from` is refused.
      // An edit without a payload (a freeze) simply lacks the key, which the driver reads as undefined.
      onRequest: (handler) =>
        onCampaignRequest((msg) => handler(msg as BetweenWireRequest, (msg as { from?: string }).from)),
      onPublishAcked: onCampaignBetweenAck,
      // The room's kept state (it sends it to a joiner and on a reconnect): a new driver numbers its publishes above its `seq`.
      kept: () => roomState().campaignBetween,
      judge: (record) => {
        const definition = campaignDefinitionIn(record.campaignId as string, record);
        const content = campaignRecordOf(record.campaignId as string, record);
        return definition && content
          ? campaignDeckJudgeOf({
              record,
              definition,
              content,
              pool: campaignPool(),
              liftPacks: [...loadedPacks(), ...openRunPacksNow()],
            })
          : refusingJudge;
      },
      pool: campaignPool,
      // The first-player token's holder in the finished game answers a first-player question, as the one player at the offline
      // table does; the host answers it when the game is not on the table.
      firstPlayerSeat: () =>
        firstPlayerSeatOf(activeSession?.view().record?.seats, appSession().store.state.game?.firstPlayerId),
      freezeEligible: (record) =>
        optionalFreezeEligibleOf(campaignDefinitionIn(record.campaignId as string, record), record),
      // A publish the room refused as over its limit is lost: the driver sends the newest state again. The room's refusal does
      // not say which message it was, so any new `rate-limited` refusal triggers a (harmless, deduplicated) resend.
      onPublishRefused: (handler) => {
        let seen = roomState().refusal?.seq ?? null;
        return onRoomState((state) => {
          const next = state.refusal?.seq ?? null;
          if (next === seen) return;
          seen = next;
          if (state.refusal?.reason === "rate-limited") handler();
        });
      },
      now: () => Date.now(),
      after: (ms, run) => {
        const timer = setTimeout(run, ms);
        return () => clearTimeout(timer);
      },
    },
  });
  return wiring;
}

/** The screens' change listeners and the running driver's unsubscribe for each: a driver that restarts is listened to again. */
const driverListeners = new Map<() => void, (() => void) | undefined>();
function reattachDriverListeners(): void {
  for (const [listener, off] of [...driverListeners]) {
    off?.();
    driverListeners.set(listener, currentBetweenHost()?.onChange(listener));
  }
}

let wrappedStarter: BetweenHostStarter | null = null;
/** The wiring's starter, plus re-attaching the screens' listeners to the driver it starts (a new run starts a new driver). */
function starterOf(one: BetweenRoomWiring): BetweenHostStarter {
  wrappedStarter ??= (session) => {
    activeSession = session;
    const stop = one.starter(session);
    reattachDriverListeners();
    return () => {
      stop();
      if (activeSession === session) activeSession = null;
    };
  };
  return wrappedStarter;
}

/** What the host's Aftermath reaches: the running driver and the room's seat hand-over (`BetweenHostControls`). */
const controls: BetweenHostControls = {
  state: () => currentBetweenHost()?.state() ?? null,
  hostId: () => roomState().me?.id ?? null,
  propose: (key, picked) =>
    currentBetweenHost()?.propose(key, picked) ?? { ok: false, refused: "stale", reason: "No campaign step is open." },
  lock: async (key) =>
    (await currentBetweenHost()?.lock(key)) ?? { ok: false, refused: "stale", reason: "No campaign step is open." },
  submitAsHost: async (request) =>
    (await currentBetweenHost()?.submitAsHost(request)) ?? {
      ok: false,
      refused: "stale",
      reason: "No campaign step is open.",
    },
  candidates: () => assignCandidates(roomState()),
  handTo: (seatNumber, participant) => assignSeat(campaignSeatId(seatNumber), participant),
  onChange: (listener) => {
    driverListeners.set(listener, currentBetweenHost()?.onChange(listener));
    const offRoom = onRoomState(listener);
    return () => {
      driverListeners.get(listener)?.();
      driverListeners.delete(listener);
      offRoom();
    };
  },
};

/**
 * Keeps the driver's starter in step with the room: registered while this device is the host of a room bound to a run
 * (`bound` is the run id the campaign screens see, null once there is none), cleared and the running driver stopped
 * otherwise. Also tells a running driver when the seats' holders changed.
 */
export function syncBetweenHost(state: RoomState, bound: string | null): void {
  if (state.role === "host" && bound !== null) {
    const one = wiringOf();
    if (boundRun !== null && boundRun !== bound) one.release();
    boundRun = bound;
    setBetweenHostStarter(starterOf(one));
    setBetweenHostControls(controls);
    one.roomChanged(state);
    return;
  }
  boundRun = null;
  setBetweenHostStarter(null);
  setBetweenHostControls(null);
  wiring?.release();
}

/** The driver running now (the Aftermath's visit is open on a room-bound run), or null: for the host's propose, lock and submitAsHost. */
export const currentBetweenHost = (): BetweenHost | null => wiring?.current() ?? null;
