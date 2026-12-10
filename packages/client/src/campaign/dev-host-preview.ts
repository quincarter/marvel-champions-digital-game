/**
 * Dev-only (`?screen=aftermath-host`, `__MC_TEST_HOOKS__`): the host's Aftermath as it looks in an online room, over a real fold
 * and a made-up roster, so the host's seat strip can be screenshotted without a second device. It registers the same two seams the
 * room wiring does (`campaign/room-binding.ts`): a starter for the visit's session and the host's between-scenarios controls, the
 * latter answering from `live/campaign-between.ts`'s own builder. Nothing is sent anywhere; Lock and "Answer for" apply to the
 * visit's own fold. Never imported by production code.
 */
import { setBetweenHostControls, setBetweenHostStarter, setRoomBoundRunId } from "./room-binding.js";
import type { BetweenSession } from "./between-session.js";
import { campaignService, appSession } from "../session.js";
import { IdbGameStorage } from "../engine/idb-game-storage.js";
import { SAVE_SCHEMA } from "../engine/game-storage.js";
import {
  buildBetweenState,
  EMPTY_BETWEEN_LOCAL,
  withMark,
  withProposed,
  type BetweenLocal,
  type BetweenSeatHolder,
} from "../live/campaign-between.js";
import { campaignChoiceKey } from "@mc/engine";
import * as fixtures from "./dev-fixtures.js";

/** `guest`: Ana plays hero 2 and has not answered. `away`: Ana left. `group`: the question as a group one, with marks from the guests. */
export type HostPreviewVariant = "guest" | "away" | "group";

export async function startHostPreview(variant: HostPreviewVariant): Promise<{ readonly runId: string }> {
  const service = campaignService();
  // No shipped Aftermath asks a group question of a fixture a screenshot can reach, so `group` shows the S.H.I.E.L.D. Tech question
  // of the same fold as if the whole table chose it (the starter below changes what the screen reads; the fold itself is untouched).
  const { record, won } = await fixtures.seedSmWonGame(service, "fresh");
  const gameId = crypto.randomUUID();
  const at = Date.now();
  const { cardPool: _cardPool, ...withoutPool } = won;
  await new IdbGameStorage().create(
    {
      id: gameId,
      schema: SAVE_SCHEMA,
      config: service.launchConfig(record),
      createdAt: at,
      updatedAt: at,
      status: "won",
      round: won.round,
      commandCount: 0,
      outcome: won.outcome,
      campaignId: record.campaignId,
      campaignNodeId: record.attempt?.nodeId ?? null,
    },
    withoutPool,
  );
  await appSession().store.resume(gameId);

  let session: BetweenSession | null = null;
  let local: BetweenLocal = EMPTY_BETWEEN_LOCAL;
  const listeners = new Set<() => void>();
  const changed = (): void => listeners.forEach((listener) => listener());
  const names = ["You", "Ana", "Ben", "Cy"];
  const holders = (seatNumbers: readonly number[]): BetweenSeatHolder[] =>
    seatNumbers.map((seatNumber, index) => {
      // `away`: Ana holds the first hero (the one being asked) and has left; the host plays the second.
      const person = variant === "away" ? (index === 0 ? 1 : index === 1 ? 0 : index) : index;
      return {
        seatNumber,
        holder: person === 0 ? "host" : `p${person}`,
        holderName: names[person] ?? "Guest",
        away: variant === "away" && person === 1,
      };
    });
  setRoomBoundRunId(record.id as string);
  setBetweenHostStarter((next) => {
    session = next;
    if (variant === "group") {
      const real = next.view.bind(next);
      next.view = () => {
        const view = real();
        return view.pending ? { ...view, pending: { ...view.pending, chooser: "group", seatNumber: null } } : view;
      };
    }
    const off = next.onChange(changed);
    return () => off();
  });
  setBetweenHostControls({
    state: () => {
      const view = session?.view();
      if (!view?.record) return null;
      // Marks as the guests would have sent them (the first guest asks to wait), once the question is open.
      if (variant === "group" && view.pending) {
        const key = campaignChoiceKey(view.pending);
        if (local.marks[key] === undefined) local = withMark(withMark(local, key, 2, "wait"), key, 3, "fine");
      }
      return buildBetweenState({
        record: view.record,
        step: "aftermath",
        pending: view.pending ? [{ choice: view.pending }] : [],
        holders: holders(view.record.seats.map((seat) => seat.seatNumber)),
        local,
      });
    },
    hostId: () => "host",
    propose: (key, picked) => {
      local = withProposed(local, key, picked);
      changed();
      return { ok: true };
    },
    lock: async (key) => {
      const pending = session?.view().pending;
      const picked = local.proposed[key];
      if (!session || !pending || !picked) return { ok: false, refused: "illegal", reason: "Nothing proposed." };
      const took = await session.answer({
        instructionId: pending.instructionId,
        slot: pending.slot,
        seatNumber: pending.seatNumber,
        picked: [...picked],
      });
      return took ? { ok: true } : { ok: false, refused: "stale", reason: "Busy." };
    },
    submitAsHost: async (request) => {
      const pending = session?.view().pending;
      if (!session || !pending || request.kind !== "campaign-answer") {
        return { ok: false, refused: "illegal", reason: "Not an answer." };
      }
      const took = await session.answer({
        instructionId: pending.instructionId,
        slot: pending.slot,
        seatNumber: pending.seatNumber,
        picked: (request.picked as string[]) ?? [],
      });
      return took ? { ok: true } : { ok: false, refused: "stale", reason: "Busy." };
    },
    candidates: () => [
      { id: "p8", name: "Dee" },
      { id: "p9", name: "Eli" },
    ],
    handTo: () => undefined,
    onChange: (listener) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  });
  return { runId: record.id as string };
}
