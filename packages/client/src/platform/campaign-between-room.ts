/**
 * The host's between-scenarios driver, wired to the real room (docs/online-campaigns.md section 5.6 task 4). While this
 * device hosts a room bound to a campaign run, `campaign/room-binding.ts` carries a starter the Aftermath calls with its
 * `BetweenSession`; the driver it starts publishes `campaign-between`, answers each guest request with a `campaign-result`
 * and feeds accepted ones into the same service calls and fold the Aftermath uses offline. `live/campaign-between-room.ts`
 * holds the logic; this module supplies the room, service, content and clock. Only `platform/campaign-room.ts` loads it, and
 * that module is itself imported lazily by room-bound paths, so single player and offline play never load the driver.
 */
import { campaignDefinitionIn, campaignRecordOf } from "../campaign/pack-campaigns.js";
import { setBetweenHostStarter } from "../campaign/room-binding.js";
import { campaignPool } from "../content/campaign-pool.js";
import { startBetweenHost, type BetweenHost } from "../live/campaign-between-host.js";
import { createBetweenRoomWiring, type BetweenRoomWiring } from "../live/campaign-between-room.js";
import { optionalFreezeEligibleOf } from "../live/campaign-between.js";
import { campaignDeckJudgeOf, type BetweenDeckJudge } from "../live/campaign-between-validate.js";
import type { RoomState } from "../live/room-state.js";
import { campaignService } from "../session.js";
import { onCampaignRequest, onRoomState, roomState, sendCampaignBetween, sendCampaignResult } from "./room.js";

const NOT_PLAYABLE = "This campaign cannot be edited here.";
const refusingJudge: BetweenDeckJudge = { deck: () => NOT_PLAYABLE, switched: () => NOT_PLAYABLE };

let wiring: BetweenRoomWiring | null = null;

function wiringOf(): BetweenRoomWiring {
  wiring ??= createBetweenRoomWiring({
    start: startBetweenHost,
    room: roomState,
    deps: {
      service: campaignService(),
      send: (msg) => {
        if (msg.kind === "campaign-between") {
          const { kind: _kind, ...state } = msg;
          sendCampaignBetween(state);
        } else {
          const { kind: _kind, ...result } = msg;
          sendCampaignResult(result);
        }
      },
      // The room stamped `seat` from the sender's seats; it does not say who sent it, so the driver reads the seat's holder.
      onRequest: (handler) =>
        onCampaignRequest((msg) => handler(msg.kind === "campaign-edit" ? { ...msg, payload: msg.payload } : msg)),
      judge: (record) => {
        const definition = campaignDefinitionIn(record.campaignId as string, record);
        const content = campaignRecordOf(record.campaignId as string, record);
        return definition && content
          ? campaignDeckJudgeOf({ record, definition, content, pool: campaignPool() })
          : refusingJudge;
      },
      pool: campaignPool,
      freezeEligible: (record) =>
        optionalFreezeEligibleOf(campaignDefinitionIn(record.campaignId as string, record), record),
      // A publish the room refused as over its limit is lost: the driver sends the newest state again.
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

/**
 * Keeps the driver's starter in step with the room: registered while this device is the host of a room bound to a run
 * (`bound` is the run id the campaign screens see, null once there is none), cleared and the running driver stopped
 * otherwise. Also tells a running driver when the seats' holders changed.
 */
export function syncBetweenHost(state: RoomState, bound: string | null): void {
  if (state.role === "host" && bound !== null) {
    const one = wiringOf();
    setBetweenHostStarter(one.starter);
    one.roomChanged(state);
    return;
  }
  setBetweenHostStarter(null);
  wiring?.release();
}

/** The driver running now (the Aftermath's visit is open on a room-bound run), or null: for the host's propose, lock and submitAsHost. */
export const currentBetweenHost = (): BetweenHost | null => wiring?.current() ?? null;
