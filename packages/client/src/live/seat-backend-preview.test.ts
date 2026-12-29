/** A preview the seat worker never answers costs the guest nothing but that preview (`WorkerSeatBackend.preview`). */
import { afterEach, expect, test, vi } from "vitest";
import type { Command, LegalActions, PlayerId } from "@mc/engine";
import type { SeatEvent, SeatRequest, SeatResponse } from "./seat-protocol.js";
import { SEAT_PREVIEW_DEADLINE_MS, WorkerSeatBackend } from "./seat-host.js";

afterEach(() => vi.useRealTimers());

/** A worker that only records what it is sent; the test speaks for it. */
function fakeWorker() {
  const sent: SeatRequest[] = [];
  let listener: ((event: { data: SeatResponse }) => void) | null = null;
  const terminate = vi.fn();
  const worker = {
    addEventListener: (type: string, added: (event: { data: SeatResponse }) => void) => {
      if (type === "message") listener = added;
    },
    postMessage: (request: SeatRequest) => void sent.push(request),
    terminate,
  } as unknown as Worker;
  const say = (response: SeatResponse): void => listener!({ data: response });
  return { worker, sent, say, terminate };
}

test("an unanswered preview is null, the seat stays up, and what is sent next still works", async () => {
  vi.useFakeTimers();
  const { worker, sent, say, terminate } = fakeWorker();
  const backend = new WorkerSeatBackend({} as MessagePort, [], () => worker);
  const events: SeatEvent[] = [];
  backend.onEvent((event) => events.push(event));
  const player = "p1" as PlayerId;
  const command: Command = { type: "endTurn", playerId: player };

  const preview = backend.preview(command, 1);
  await vi.advanceTimersByTimeAsync(SEAT_PREVIEW_DEADLINE_MS + 1);
  await expect(preview).resolves.toBeNull();
  expect(terminate).not.toHaveBeenCalled();
  expect(events).toEqual([]);

  // The reply arrives after all: nobody is waiting for it.
  say({ kind: "previewed", id: sent[0]!.id, preview: null });
  backend.propose(command, 1, 1);
  expect(sent.at(-1)).toMatchObject({ kind: "propose", command });
  const actions = { kind: "waiting" } as unknown as LegalActions;
  const legal = backend.legalActions(player);
  say({ kind: "legalActions", id: sent.at(-1)!.id, actions });
  await expect(legal).resolves.toBe(actions);
  expect(terminate).not.toHaveBeenCalled();
  expect(events).toEqual([]);
});

test("an answered preview leaves no deadline behind", async () => {
  vi.useFakeTimers();
  const { worker, sent, say } = fakeWorker();
  const backend = new WorkerSeatBackend({} as MessagePort, [], () => worker);
  const preview = backend.preview({ type: "endTurn", playerId: "p1" as PlayerId }, 1);
  say({ kind: "previewed", id: sent[0]!.id, preview: null });
  await expect(preview).resolves.toBeNull();
  expect(vi.getTimerCount()).toBe(0);
});

test("the targets answered ahead reach the seat worker", () => {
  const { worker, sent } = fakeWorker();
  const backend = new WorkerSeatBackend({} as MessagePort, [], () => worker);
  void backend.preview({ type: "endTurn", playerId: "p1" as PlayerId }, 1, [["enemy" as never]]);
  expect(sent.at(-1)).toMatchObject({ kind: "preview", version: 1, answers: [["enemy"]] });
});

test("what a play may be paid with comes back from the seat worker", async () => {
  const { worker, sent, say } = fakeWorker();
  const backend = new WorkerSeatBackend({} as MessagePort, [], () => worker);
  const asked = backend.playPayment({ playerId: "p1" as PlayerId, cardInstanceId: "c1" as never }, 3);
  expect(sent.at(-1)).toMatchObject({ kind: "playPayment", version: 3 });
  const read = { sources: [], amountDependsOnPayment: true };
  say({ kind: "playPaymentRead", id: sent.at(-1)!.id, read });
  await expect(asked).resolves.toEqual(read);
});
