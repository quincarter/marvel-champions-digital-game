import { describe, expect, test } from "vitest";
import { ADMISSION_TIMEOUT_MS, admissionAnswer, watchAdmissionWith, type AdmissionView } from "./campaign-admission.js";

const view = (gid: string | null, refusal: AdmissionView["refusal"] = null, roomId = "room-1"): AdmissionView => ({
  roomId,
  gid,
  refusal,
});

describe("admissionAnswer", () => {
  test("says nothing until the room shows the game's own id or a start refusal", () => {
    expect(admissionAnswer(2, view("g-old", { seq: 2, reason: "lobby-changed" }), "g-new")).toBeNull();
    // Another game's id (a late header write of the previous game) is not this game's admission.
    expect(admissionAnswer(null, view("g-other"), "g-new")).toBeNull();
  });

  test("the game's own id is the admission, whatever else came", () => {
    expect(admissionAnswer(2, view("g-new"), "g-new")).toBe("accepted");
    expect(admissionAnswer(2, view("g-new", { seq: 3, reason: "lobby-changed" }), "g-new")).toBe("accepted");
  });

  test("with no id to expect, no id the room shows is the admission, however it changed", () => {
    expect(admissionAnswer(null, view("g-old"), null)).toBeNull();
    expect(admissionAnswer(null, view(null), null)).toBeNull();
    expect(admissionAnswer(null, view("g-unrelated"), null)).toBeNull();
    // Nothing ties a refusal to a game that has no id: only the timeout answers.
    expect(admissionAnswer(2, view("g-unrelated", { seq: 3, reason: "lobby-changed", gid: "g-new" }), null)).toBeNull();
  });

  test("only a definitive refusal naming this game refuses; others are waited past", () => {
    for (const reason of ["lobby-changed", "not-allowed"]) {
      expect(admissionAnswer(2, view("g-old", { seq: 3, reason, gid: "g-new" }), "g-new")).toBe("refused");
      // No id, or another game's: not this start's.
      expect(admissionAnswer(2, view("g-old", { seq: 3, reason }), "g-new")).toBeNull();
      expect(admissionAnswer(2, view("g-old", { seq: 3, reason, gid: "g-other" }), "g-new")).toBeNull();
    }
    // A storage failure is retried by the publisher; the game can still be admitted after it.
    expect(admissionAnswer(2, view("g-old", { seq: 3, reason: "not-saved", gid: "g-new" }), "g-new")).toBeNull();
    for (const reason of ["out-of-order", "rate-limited", "too-large"]) {
      expect(admissionAnswer(2, view("g-old", { seq: 3, reason, gid: "g-new" }), "g-new")).toBeNull();
    }
  });
});

describe("watchAdmissionWith", () => {
  function room(initial: AdmissionView) {
    let state = initial;
    const listeners = new Set<(s: AdmissionView) => void>();
    const timers = new Map<number, () => void>();
    let nextTimer = 1;
    const deps = {
      roomState: () => state,
      onRoomState: (listener: (s: AdmissionView) => void) => {
        listeners.add(listener);
        listener(state);
        return () => listeners.delete(listener);
      },
      setTimeout: (run: () => void) => {
        timers.set(nextTimer, run);
        return nextTimer++;
      },
      clearTimeout: (timer: unknown) => void timers.delete(timer as number),
    };
    return {
      deps,
      listeners,
      timers,
      set(next: AdmissionView) {
        state = next;
        for (const l of [...listeners]) l(state);
      },
    };
  }

  test("a state of another room aborts the wait, and an id changing unrelatedly never admits an unidentified game", async () => {
    const r = room(view("g-old"));
    const wait = watchAdmissionWith(r.deps, "room-1")("g-new");
    r.set(view("g-new", null, "room-2"));
    expect(await wait).toBe("aborted");
    const r2 = room(view("g-old"));
    const unknown = watchAdmissionWith(r2.deps, "room-1")(null);
    r2.set(view("g-unrelated"));
    for (const timer of [...r2.timers.values()]) timer();
    expect(await unknown).toBe("timeout");
  });

  test("a waiter is scoped to the room it is handed, not the one showing when it is built", async () => {
    // The host switched rooms before the waiter was made: the new room's game must not be validated as the old room's.
    const r = room(view("g-new", null, "room-2"));
    expect(await watchAdmissionWith(r.deps, "room-1")("g-new")).toBe("aborted");
    expect(r.listeners.size).toBe(0);
    expect(r.timers.size).toBe(0);
  });

  test("accepts when the room shows the game's id later, and leaves no listener or timer", async () => {
    const r = room(view("g-old"));
    const wait = watchAdmissionWith(r.deps, "room-1")("g-new");
    expect(r.listeners.size).toBe(1);
    r.set(view("g-new"));
    expect(await wait).toBe("accepted");
    expect(r.listeners.size).toBe(0);
    expect(r.timers.size).toBe(0);
  });

  test("a room that already shows the id answers at once and unsubscribes though it answered while subscribing", async () => {
    const r = room(view("g-new"));
    expect(await watchAdmissionWith(r.deps, "room-1")("g-new")).toBe("accepted");
    expect(r.listeners.size).toBe(0);
    expect(r.timers.size).toBe(0);
  });

  test("a refusal after the snapshot refuses; one from before it, or an unrelated one, does not", async () => {
    const r = room(view("g-old", { seq: 4, reason: "lobby-changed" }));
    const watch = watchAdmissionWith(r.deps, "room-1");
    const wait = watch("g-new");
    r.set(view("g-old", { seq: 5, reason: "rate-limited" }));
    r.set(view("g-old", { seq: 6, reason: "out-of-order" }));
    let settled = false;
    void wait.then(() => (settled = true));
    await Promise.resolve();
    expect(settled).toBe(false);
    r.set(view("g-old", { seq: 7, reason: "lobby-changed", gid: "g-new" }));
    expect(await wait).toBe("refused");
    expect(r.listeners.size).toBe(0);
  });

  test("a failed storage write followed by the admission is accepted, not refused", async () => {
    const r = room(view("g-old"));
    const wait = watchAdmissionWith(r.deps, "room-1")("g-new");
    r.set(view("g-old", { seq: 1, reason: "not-saved", gid: "g-new" }));
    r.set(view("g-new", { seq: 1, reason: "not-saved", gid: "g-new" }));
    expect(await wait).toBe("accepted");
  });

  test("a resume ignoring refusals is only accepted or timed out", async () => {
    const r = room(view("g-old"));
    const wait = watchAdmissionWith(r.deps, "room-1")("g-mine", undefined, { ignoreRefusals: true });
    r.set(view("g-old", { seq: 1, reason: "not-allowed" }));
    r.set(view("g-mine", { seq: 2, reason: "lobby-changed" }));
    expect(await wait).toBe("accepted");
  });

  test("times out after the window, and aborts with the visit", async () => {
    const r = room(view("g-old"));
    const wait = watchAdmissionWith(r.deps, "room-1")("g-new");
    expect(ADMISSION_TIMEOUT_MS).toBeGreaterThan(0);
    [...r.timers.values()][0]!();
    expect(await wait).toBe("timeout");
    expect(r.listeners.size).toBe(0);

    const visit = new AbortController();
    const second = watchAdmissionWith(r.deps, "room-1")("g-new", visit.signal);
    visit.abort();
    expect(await second).toBe("aborted");
    expect(r.listeners.size).toBe(0);
    expect(r.timers.size).toBe(0);
    visit.abort();
    expect(await watchAdmissionWith(r.deps, "room-1")("g-new", visit.signal)).toBe("aborted");
  });
});
