import { describe, expect, it } from "vitest";
import {
  NO_ROOM,
  type ReadyCheckState,
  type RoomParticipant,
  type RoomSeat,
  type RoomState,
} from "../live/room-state.js";
import { GAMEPAD_BUTTON } from "./gamepad.js";
import { KEYBOARD_HAND_VALUES, SHORTCUTS, shortcutKeys, type KeyboardHand } from "./input-shortcuts.js";
import { readyCheckView } from "./ready-check-model.js";
import {
  READY_LINGER_CANCELLED_MS,
  READY_LINGER_GUEST_MS,
  READY_LINGER_HOST_MS,
  ReadyCheckSoundGate,
  ReadyToastTracker,
  readyFoldStep,
  READY_FOLD_MS,
  NO_GLYPHS,
  READY_PAD_BUTTON,
  readyKeyGlyph,
  readyKeySlot,
  readyStatusBox,
  readyStatusContent,
  READY_STATUS_PAD_BUTTON,
  readyPadAction,
  readyPadActionOf,
  readyPadClaims,
  readyToastBox,
  readyToastContent,
  readyToastFrame,
  readyToastPlace,
  type Say,
} from "./ready-toast-model.js";
import { ROOM_TOAST_HEIGHT, roomToastRects } from "./room-toast.js";

/** Words as `key` or `key{params}`, so a test reads which message and which values. */
const say: Say = (key, params) => (params ? `${key}${JSON.stringify(params)}` : key);

const person = (id: string, over: Partial<RoomParticipant> = {}): RoomParticipant => ({
  id,
  name: id.toUpperCase(),
  role: "watcher",
  me: false,
  buildMatches: true,
  seats: [],
  readyCheck: true,
  ...over,
});
const seat = (id: string, holder: string | null): RoomSeat =>
  ({ id, holder, holderName: holder?.toUpperCase() ?? null }) as RoomSeat;
const check = (over: Partial<ReadyCheckState> = {}): ReadyCheckState => ({
  id: 1,
  durationMs: 30_000,
  leftMs: 30_000,
  answers: {},
  ...over,
});

/** Host `h` and guests `a`, `b`, one seat each; `me` is who this device is. */
const room = (me: string, got: ReadyCheckState | null, over: Partial<RoomState> = {}): RoomState => ({
  ...NO_ROOM,
  role: me === "h" ? "host" : "guest",
  connection: "connected",
  readyCheckOffered: true,
  participants: [
    person("h", { role: "host", me: me === "h" }),
    person("a", { me: me === "a" }),
    person("b", { me: me === "b" }),
    person("w", { me: me === "w" }),
  ],
  seats: [seat("s1", "h"), seat("s2", "a"), seat("s3", "b"), seat("s4", null)],
  readyCheck: got ? { check: got, receivedAt: 1000 } : null,
  ...over,
});
const view = (me: string, got: ReadyCheckState | null, now = 1000, over: Partial<RoomState> = {}) =>
  readyCheckView(room(me, got, over), now)!;

describe("a seated guest's toast", () => {
  it("asks with the host's name, the time left and Ready / Not yet, neither picked", () => {
    const content = readyToastContent(view("a", check({ leftMs: 18_000 }), 1000), say)!;
    expect(content.heading).toBe("room.ready.heading");
    expect(content.detail).toBe('room.ready.ask{"name":"H"}');
    expect(content.time).toBe('room.ready.left{"seconds":18}');
    expect(content.fraction).toBeCloseTo(18 / 30);
    // The same status box the host sees: everyone asked, the asker as asking, and the count.
    expect(content.count).toBe('room.ready.count{"ready":1,"asked":3}');
    expect(content.rows.map((r) => [r.name, r.status, r.tone])).toEqual([
      ["H", "room.ready.status.asking", "ready"],
      ["A", "room.ready.status.waiting", "waiting"],
      ["B", "room.ready.status.waiting", "waiting"],
    ]);
    expect(content.buttons.map((b) => [b.action, b.label, b.primary, b.selected])).toEqual([
      ["ready", "room.ready.yes", true, false],
      ["not-yet", "room.ready.notYet", false, false],
    ]);
    // Not answered yet: nothing to put away.
    expect(content.closeName).toBeNull();
  });

  it("marks the answer given, and says it in words", () => {
    const ready = readyToastContent(view("a", check({ answers: { s2: "ready" } })), say)!;
    expect(ready.buttons.map((b) => b.selected)).toEqual([true, false]);
    expect(ready.detail).toContain('room.ready.yourAnswer{"answer":"room.ready.status.ready"}');
    const notYet = readyToastContent(view("a", check({ answers: { s2: "not-yet" } })), say)!;
    expect(notYet.buttons.map((b) => b.selected)).toEqual([false, true]);
    expect(notYet.detail).toContain("room.ready.status.notYet");
  });

  it("keeps the box, and updates it, after the guest has answered and as others answer", () => {
    const content = readyToastContent(view("a", check({ answers: { s2: "ready", s3: "not-yet" } })), say)!;
    expect(content.count).toBe('room.ready.count{"ready":2,"asked":3}');
    expect(content.rows.map((r) => r.status)).toEqual([
      "room.ready.status.asking",
      "room.ready.status.ready",
      "room.ready.status.notYet",
    ]);
    expect(content.buttons.map((b) => b.selected)).toEqual([true, false]);
  });

  it("puts the glyphs on the first and second button", () => {
    const content = readyToastContent(view("a", check()), say, { first: "Y", second: "N" })!;
    expect(content.buttons.map((b) => b.glyph)).toEqual(["Y", "N"]);
  });

  it("counts the time down from when it arrived, rounding up", () => {
    const content = readyToastContent(view("a", check({ leftMs: 30_000 }), 1000 + 10_500), say)!;
    expect(content.time).toBe('room.ready.left{"seconds":20}');
  });

  it("is hidden from a spectator, a watch-only viewer and a build that cannot answer", () => {
    expect(readyToastContent(view("w", check()), say)).toBeNull();
    const withMe = (over: Partial<RoomParticipant>): RoomState => {
      const base = room("a", check());
      return { ...base, participants: base.participants.map((p) => (p.me ? { ...p, ...over } : p)) };
    };
    expect(readyToastContent(readyCheckView(withMe({ watchOnly: true }), 1000)!, say)).toBeNull();
    const { readyCheck: _dropped, ...older } = person("a", { me: true });
    const base = room("a", check());
    const old: RoomState = {
      ...base,
      participants: base.participants.map((p) => (p.id === "a" ? (older as RoomParticipant) : p)),
    };
    expect(readyToastContent(readyCheckView(old, 1000)!, say)).toBeNull();
  });

  it("ends with 'Everyone is ready' for four seconds, and any other end closes it", () => {
    const done = view("a", check({ ended: "all-ready", leftMs: 0, answers: { s2: "ready", s3: "ready" } }));
    const content = readyToastContent(done, say)!;
    expect(content.heading).toBe("room.ready.everyone");
    expect(content.buttons).toEqual([]);
    expect(content.closeName).toBe("room.ready.close");
    expect(content.count).toBe('room.ready.count{"ready":3,"asked":3}');
    expect(content.rows).toHaveLength(3);
    expect(READY_LINGER_GUEST_MS).toBe(4000);
    for (const ended of ["timeout", "cancelled", "started", "host-changed"] as const) {
      expect(readyToastContent(view("a", check({ ended, leftMs: 0 })), say)).toBeNull();
    }
  });

  it("closes when time runs out on this device before the room says so", () => {
    expect(readyToastContent(view("a", check({ leftMs: 5000 }), 1000 + 6000), say)).toBeNull();
  });
});

describe("the host's toast", () => {
  it("shows the count, each person's answer in words and Cancel while it runs", () => {
    const content = readyToastContent(view("h", check({ answers: { s2: "ready", s3: "not-yet" } })), say)!;
    expect(content.heading).toBe("room.ready.heading");
    expect(content.detail).toBe('room.ready.count{"ready":2,"asked":3}');
    expect(content.rows.map((r) => [r.name, r.status, r.tone])).toEqual([
      ["H", "room.ready.status.asking", "ready"],
      ["A", "room.ready.status.ready", "ready"],
      ["B", "room.ready.status.notYet", "not-yet"],
    ]);
    expect(content.buttons.map((b) => b.action)).toEqual(["cancel"]);
    expect(content.time).toBe('room.ready.left{"seconds":30}');
  });

  it("shows to a host who holds no seat, with only the seated people as rows", () => {
    const seats = [seat("s1", "a"), seat("s2", "b")];
    const content = readyToastContent(view("h", check({ answers: { s1: "ready" } }), 1000, { seats }), say)!;
    expect(content.detail).toBe('room.ready.count{"ready":1,"asked":2}');
    expect(content.rows.map((r) => r.name)).toEqual(["A", "B"]);
    expect(content.buttons.map((b) => b.action)).toEqual(["cancel"]);
  });

  it("an empty seat adds no row", () => {
    expect(readyToastContent(view("h", check()), say)!.rows).toHaveLength(3);
  });

  it("when everyone is ready, says so and offers Ask again and Close", () => {
    const content = readyToastContent(
      view("h", check({ ended: "all-ready", leftMs: 0, answers: { s2: "ready", s3: "ready" } })),
      say,
      { first: "Y", second: "N" },
    )!;
    expect(content.heading).toBe("room.ready.everyone");
    expect(content.detail).toBe('room.ready.count{"ready":3,"asked":3}');
    expect(content.buttons.map((b) => [b.action, b.primary, b.glyph])).toEqual([
      ["ask-again", true, "Y"],
      ["close", false, "N"],
    ]);
    expect(content.time).toBeNull();
  });

  it("when time is up, names who did not answer", () => {
    const content = readyToastContent(
      view("h", check({ ended: "timeout", leftMs: 0, answers: { s2: "ready" } })),
      say,
    )!;
    expect(content.heading).toBe("room.ready.timeUp");
    expect(content.detail).toBe('room.ready.noAnswerFrom{"names":"B"}');
    expect(content.rows.find((r) => r.name === "B")!.status).toBe("room.ready.status.noAnswer");
    expect(content.buttons.map((b) => b.action)).toEqual(["ask-again", "close"]);
  });

  it("a check that ran out on this device reads as time's up before the room says so", () => {
    const content = readyToastContent(view("h", check({ leftMs: 1000 }), 1000 + 2000), say)!;
    expect(content.heading).toBe("room.ready.timeUp");
  });

  it("a cancelled check leaves a brief note with no buttons", () => {
    const cancelled = view("h", check({ ended: "cancelled", leftMs: 0 }));
    const content = readyToastContent(cancelled, say)!;
    expect(content.heading).toBe("room.ready.cancelled");
    expect(content.buttons).toEqual([]);
    expect(READY_LINGER_CANCELLED_MS).toBeLessThan(READY_LINGER_HOST_MS);
  });

  it("closes at once when a game started or the host role moved", () => {
    for (const ended of ["started", "host-changed"] as const) {
      expect(readyToastContent(view("h", check({ ended, leftMs: 0 })), say)).toBeNull();
    }
  });
});

describe("keys", () => {
  const press = (code: string) => ({ code, shiftKey: false, ctrlKey: false });
  const CODES: Record<KeyboardHand, readonly [string, string, string]> = {
    left: ["KeyY", "KeyN", "KeyH"],
    right: ["KeyR", "KeyT", "KeyV"],
  };

  it("each hand answers with its own physical keys, by position and never by the printed letter", () => {
    for (const hand of KEYBOARD_HAND_VALUES) {
      CODES[hand].forEach((code, slot) => expect(readyKeySlot(press(code), hand)).toBe(slot));
    }
    // A key printed Y on a QWERTZ board is the physical KeyZ: the left hand's Attack, never an answer.
    expect(readyKeySlot({ ...press("KeyZ"), key: "y" }, "left")).toBeNull();
    // The other hand's keys are the board's.
    expect(readyKeySlot(press("KeyY"), "right")).toBeNull();
    expect(readyKeySlot(press("KeyR"), "left")).toBeNull();
    expect(readyKeySlot(press("KeyX"), "right")).toBeNull();
    expect(readyKeySlot({ ...press("KeyY"), shiftKey: true }, "left")).toBeNull();
  });

  it("draws the key's cap beside the buttons", () => {
    expect([readyKeyGlyph(0, "left"), readyKeyGlyph(1, "left")]).toEqual(["Y", "N"]);
    expect([readyKeyGlyph(0, "right"), readyKeyGlyph(1, "right")]).toEqual(["R", "T"]);
  });

  it("every ready key is unique against every other shortcut of its hand, and is not the joined / left toast's X", () => {
    const ready = new Set(["readyFirst", "readySecond", "readyClose"]);
    for (const hand of KEYBOARD_HAND_VALUES) {
      const taken = new Map<string, string>();
      for (const { id } of SHORTCUTS) {
        if (ready.has(id)) continue;
        for (const chord of shortcutKeys(id, hand)) taken.set(chord.code, id);
      }
      for (const id of ready) {
        for (const chord of shortcutKeys(id as never, hand)) {
          expect(
            taken.get(chord.code),
            `${hand}: ${id} shares ${chord.code} with ${taken.get(chord.code)}`,
          ).toBeUndefined();
          expect(chord.code).not.toBe("KeyX");
        }
      }
    }
  });
});

describe("putting the bar away during a game", () => {
  it("is offered to the host while the check runs, and to a guest only once they have answered", () => {
    const host = readyToastContent(view("h", check()), say, undefined, true)!;
    expect(host.closeName).toBe("room.ready.close");
    expect(host.buttons.map((b) => b.action)).toEqual(["cancel"]);
    const open = readyToastContent(view("a", check()), say, undefined, true)!;
    expect(open.closeName).toBeNull();
    const answered = readyToastContent(view("a", check({ answers: { s2: "ready" } })), say, undefined, true)!;
    expect(answered.closeName).toBe("room.ready.close");
    // The column (lobby, deck picker) puts it away the same way.
    expect(readyToastContent(view("h", check()), say)!.closeName).toBe("room.ready.close");
    expect(readyToastContent(view("a", check()), say)!.closeName).toBeNull();
    expect(readyToastContent(view("a", check({ answers: { s2: "ready" } })), say)!.closeName).toBe("room.ready.close");
  });

  it("takes R3 for the host, whose bar has no Not yet, and leaves a guest's R3 to Not yet", () => {
    const host = readyToastContent(view("h", check()), say, undefined, true)!;
    expect(readyPadActionOf("expand", host)).toBe("close");
    expect(readyPadActionOf("toggleGuide", host)).toBeNull();
    expect(readyPadClaims(host)).toEqual([GAMEPAD_BUTTON.r3]);
    const answered = readyToastContent(view("a", check({ answers: { s2: "ready" } })), say, undefined, true)!;
    expect(readyPadActionOf("expand", answered)).toBe("not-yet");
    expect(readyPadActionOf("toggleGuide", answered)).toBe("ready");
  });
});

describe("the box outside a game", () => {
  it("stands in the room toasts' column on a desktop, 340 wide at the right", () => {
    const box = readyToastBox(1280, 800, 0);
    const slot = roomToastRects(1280, 1)[0]!;
    expect([box.x, box.y, box.width]).toEqual([slot.x, slot.y, slot.width]);
    expect(box.width).toBe(340);
  });

  it("is full width less the gutters on a phone", () => {
    const box = readyToastBox(375, 667, 0);
    expect(box.x).toBe(8);
    expect(box.width).toBe(375 - 16);
  });

  it("never takes more than 80% of the screen's height", () => {
    expect(readyToastBox(375, 667, 0).height).toBeLessThanOrEqual(Math.round(667 * 0.8));
    expect(readyToastBox(1440, 900, 0).height).toBeLessThanOrEqual(720);
  });

  it("sits under the room toasts without overlapping them", () => {
    for (const stacked of [1, 2, 3]) {
      const rects = roomToastRects(1280, stacked);
      const last = rects[stacked - 1]!;
      const box = readyToastBox(1280, 900, stacked);
      expect(box.y).toBeGreaterThanOrEqual(last.y + ROOM_TOAST_HEIGHT);
    }
  });

  it("is given the room down to the foot of the screen as its most, the panel being as tall as its words", () => {
    const box = readyToastBox(375, 300, 0);
    expect(box.y + box.height).toBe(300 - 8);
    expect(readyToastPlace(375, 300, 0, null)).toEqual({ anchor: "top", box, compact: false });
  });
});

describe("the one-line bar during a game", () => {
  const slot = { x: 70, y: 2, width: 900, height: 40 };

  it("stands exactly in the Board's slot, fixed, and is compact", () => {
    expect(readyToastPlace(1440, 900, 2, slot)).toEqual({ anchor: "box", box: slot, compact: true });
  });

  it("is a guest's heading, time, the count and the two buttons, with no sentence and no rows", () => {
    const content = readyToastContent(view("a", check({ leftMs: 18_000 })), say, NO_GLYPHS, true)!;
    expect(content.heading).toBe("room.ready.heading");
    expect(content.detail).toBe('room.ready.count{"ready":1,"asked":3}');
    expect(content.count).toBeNull();
    expect(content.rows).toEqual([]);
    expect(content.time).toBe('room.ready.left{"seconds":18}');
    expect(content.buttons.map((b) => b.action)).toEqual(["ready", "not-yet"]);
  });

  it("tells the host's answers in words in its detail: the count, then who said Not yet", () => {
    const running = readyToastContent(
      view("h", check({ answers: { s2: "ready", s3: "not-yet" } })),
      say,
      NO_GLYPHS,
      true,
    )!;
    expect(running.rows).toEqual([]);
    expect(running.detail).toBe('room.ready.count{"ready":2,"asked":3} · B: room.ready.status.notYet');
    expect(running.buttons.map((b) => b.action)).toEqual(["cancel"]);
  });

  it("names who did not answer when time is up, and has no detail for a cancelled check", () => {
    const up = readyToastContent(
      view("h", check({ ended: "timeout", leftMs: 0, answers: { s2: "ready" } })),
      say,
      NO_GLYPHS,
      true,
    )!;
    expect(up.detail).toBe('room.ready.noAnswerFrom{"names":"B"}');
    const cancelled = readyToastContent(view("h", check({ ended: "cancelled", leftMs: 0 })), say, NO_GLYPHS, true)!;
    expect(cancelled.detail).toBeNull();
  });
});

describe("the pad", () => {
  const guestButtons = readyToastContent(view("a", check()), say)!.buttons;
  const hostRunning = readyToastContent(view("h", check()), say)!.buttons;
  const hostEnded = readyToastContent(view("h", check({ ended: "all-ready", leftMs: 0 })), say)!.buttons;

  it("answers Ready with X and Not yet with R3", () => {
    expect(readyPadAction("toggleGuide", guestButtons)).toBe("ready");
    expect(readyPadAction("expand", guestButtons)).toBe("not-yet");
  });

  it("never reaches the host's Cancel or Ask again: those are a tap or a key", () => {
    for (const intent of ["toggleGuide", "expand", "activate", "cancel", "inspect", "discard"] as const) {
      expect(readyPadAction(intent, hostRunning)).toBeNull();
    }
    expect(readyPadAction("toggleGuide", hostEnded)).toBeNull();
    expect(readyPadAction("expand", hostEnded)).toBe("close");
    expect(Object.keys(READY_PAD_BUTTON)).not.toContain("cancel");
    expect(Object.keys(READY_PAD_BUTTON)).not.toContain("ask-again");
  });
});

describe("the frame", () => {
  it("slides and fades in, then fades out over the end of its linger", () => {
    expect(readyToastFrame(0, null, false)).toEqual({ alpha: 0, slide: 1 });
    expect(readyToastFrame(1000, null, false)).toEqual({ alpha: 1, slide: 0 });
    expect(readyToastFrame(1000, 130, false).alpha).toBeCloseTo(0.5);
    expect(readyToastFrame(1000, 0, false).alpha).toBe(0);
  });
  it("does neither under reduced motion", () => {
    expect(readyToastFrame(0, 0, true)).toEqual({ alpha: 1, slide: 0 });
  });
});

describe("the tracker", () => {
  it("lingers an ended check for its time from when it was first seen ended, then drops it", () => {
    const tracker = new ReadyToastTracker();
    const running = view("a", check());
    tracker.update(running, 0);
    expect(tracker.shows(running, 100, say)).toBe(true);
    const done = view("a", check({ ended: "all-ready", leftMs: 0 }));
    tracker.update(done, 5000);
    expect(tracker.shows(done, 5000 + READY_LINGER_GUEST_MS - 1, say)).toBe(true);
    expect(tracker.shows(done, 5000 + READY_LINGER_GUEST_MS, say)).toBe(false);
  });

  it("stays closed once its outcome is closed, until a new check id arrives", () => {
    const tracker = new ReadyToastTracker();
    const ended = view("h", check({ ended: "timeout", leftMs: 0 }));
    tracker.update(ended, 0);
    expect(tracker.shows(ended, 10, say)).toBe(true);
    tracker.close();
    expect(tracker.shows(ended, 20, say)).toBe(false);
    const next = view("h", check({ id: 2 }));
    tracker.update(next, 30);
    expect(tracker.shows(next, 40, say)).toBe(true);
    expect(tracker.shownMs(70)).toBe(40);
  });

  it("comes back for a guest who put it away after answering, once a deck change clears their answer", () => {
    const tracker = new ReadyToastTracker();
    const answered = view("a", check({ answers: { s2: "ready" } }));
    tracker.update(answered, 0, "ROOM");
    tracker.close();
    expect(tracker.shows(answered, 10, say)).toBe(false);
    const cleared = view("a", check());
    tracker.update(cleared, 20, "ROOM");
    expect(tracker.shows(cleared, 30, say)).toBe(true);
  });

  it("a bar put away still shows the outcome when the check ends", () => {
    const tracker = new ReadyToastTracker();
    const running = view("h", check());
    tracker.update(running, 0, "ROOM");
    tracker.close();
    expect(tracker.shows(running, 10, say)).toBe(false);
    const done = view("h", check({ ended: "all-ready", leftMs: 0 }));
    tracker.update(done, 20, "ROOM");
    expect(tracker.shows(done, 30, say)).toBe(true);
    tracker.close();
    expect(tracker.shows(done, 40, say)).toBe(false);
  });

  it("a reconnect that resends the same running check keeps it put away; a new id or another room brings it back", () => {
    const tracker = new ReadyToastTracker();
    const running = view("h", check());
    tracker.update(running, 0, "ROOM");
    tracker.close();
    tracker.update(null, 10, "ROOM");
    tracker.update(running, 20, "ROOM");
    expect(tracker.shows(running, 30, say)).toBe(false);
    const other = view("h", check({ id: 2 }));
    tracker.update(other, 40, "ROOM");
    expect(tracker.shows(other, 50, say)).toBe(true);
    tracker.close();
    tracker.update(other, 60, "OTHER");
    expect(tracker.shows(other, 70, say)).toBe(true);
    tracker.close();
    tracker.reset();
    tracker.update(other, 80, "OTHER");
    expect(tracker.shows(other, 90, say)).toBe(true);
  });

  it("shows nothing for a view it has not been told about", () => {
    const tracker = new ReadyToastTracker();
    expect(tracker.shows(view("a", check()), 0, say)).toBe(false);
    expect(tracker.shows(null, 0, say)).toBe(false);
  });
});

describe("the sound", () => {
  it("plays once for a guest asked, again only for the next check", () => {
    const gate = new ReadyCheckSoundGate();
    expect(gate.take(room("a", null), 1000)).toBe(false);
    expect(gate.take(room("a", check()), 1000)).toBe(true);
    expect(gate.take(room("a", check({ answers: { s2: "ready" } })), 1000)).toBe(false);
    expect(gate.take(room("a", check({ id: 2 })), 1000)).toBe(true);
  });

  it("is silent for a spectator and for the host while the check runs", () => {
    const gate = new ReadyCheckSoundGate();
    expect(gate.take(room("w", check()), 1000)).toBe(false);
    expect(gate.take(room("h", check()), 1000)).toBe(false);
  });

  it("plays once for the host when everyone is ready", () => {
    const gate = new ReadyCheckSoundGate();
    const all = check({ ended: "all-ready", leftMs: 0, answers: { s2: "ready", s3: "ready" } });
    expect(gate.take(room("h", all), 1000)).toBe(true);
    expect(gate.take(room("h", all), 1000)).toBe(false);
    expect(gate.take(room("h", check({ id: 2, ended: "timeout", leftMs: 0 })), 1000)).toBe(false);
  });
});

describe("readyFoldStep", () => {
  it("stops at once with nothing drawn or with reduced motion", () => {
    expect(readyFoldStep(null, null, 0)).toBe("stop");
    expect(readyFoldStep({ still: true }, null, 0)).toBe("stop");
  });

  it("starts the fold, waits while it folds, and stops once READY_FOLD_MS has passed", () => {
    expect(readyFoldStep({}, null, 100)).toBe("start");
    expect(readyFoldStep({}, 100, 100 + READY_FOLD_MS - 1)).toBe("wait");
    expect(readyFoldStep({}, 100, 100 + READY_FOLD_MS)).toBe("stop");
  });
});

describe("the status box dropped under the in-game bar", () => {
  it("is the heading, the count and everyone's rows, with no buttons or clock, and a way to close it", () => {
    const box = readyStatusContent(view("a", check({ answers: { s2: "ready", s3: "not-yet" } })), say)!;
    expect(box.heading).toBe("room.ready.heading");
    expect(box.count).toBe('room.ready.count{"ready":2,"asked":3}');
    expect(box.rows.map((r) => [r.name, r.tone])).toEqual([
      ["H", "ready"],
      ["A", "ready"],
      ["B", "not-yet"],
    ]);
    expect(box.buttons).toEqual([]);
    expect(box.time).toBeNull();
    expect(box.closeName).toBe("room.ready.close");
    // The host's has the same rows.
    expect(readyStatusContent(view("h", check()), say)!.rows).toHaveLength(3);
  });

  it("is none once the check has ended, and for someone it was not asked of", () => {
    expect(readyStatusContent(view("a", check({ ended: "all-ready", leftMs: 0 })), say)).toBeNull();
    expect(readyStatusContent(view("w", check()), say)).toBeNull();
  });

  it("stands under the bar, never past the screen, at most half its height, with the rows scrolling inside", () => {
    const bar = { x: 70, y: 2, width: 280, height: 40 };
    expect(readyStatusBox(bar, 375, 667)).toEqual({ x: 67, y: 44, width: 300, height: 334 });
    expect(readyStatusBox({ ...bar, x: 20 }, 375, 667).x).toBe(20);
    expect(readyStatusBox(bar, 860, 360)).toEqual({ x: 70, y: 44, width: 300, height: 180 });
    expect(readyStatusBox({ ...bar, width: 900 }, 1440, 900).width).toBe(420);
  });

  it("uses the short count on a narrow bar and never on a wide one", () => {
    const guest = view("a", check());
    expect(readyToastContent(guest, say, NO_GLYPHS, true, true)!.detail).toBe(
      'room.ready.countShort{"ready":1,"asked":3}',
    );
    expect(readyToastContent(guest, say, NO_GLYPHS, true)!.detail).toBe('room.ready.count{"ready":1,"asked":3}');
  });

  it("opens only when asked, closes on a second ask, on put away, on a new check and when the check ends", () => {
    const tracker = new ReadyToastTracker();
    const running = view("a", check({ answers: { s2: "ready" } }));
    tracker.update(running, 0, "ROOM");
    expect(tracker.statusOpen(running)).toBe(false);
    tracker.toggleStatus();
    expect(tracker.statusOpen(running)).toBe(true);
    tracker.toggleStatus();
    expect(tracker.statusOpen(running)).toBe(false);
    tracker.toggleStatus();
    tracker.close();
    expect(tracker.statusOpen(running)).toBe(false);
    tracker.update(view("a", check({ id: 2 })), 5, "ROOM");
    expect(tracker.statusOpen(view("a", check({ id: 2 })))).toBe(false);
    tracker.toggleStatus();
    const ended = view("a", check({ id: 2, ended: "all-ready", leftMs: 0 }));
    tracker.update(ended, 10, "ROOM");
    expect(tracker.statusOpen(ended)).toBe(false);
    expect(tracker.statusOpen(null)).toBe(false);
  });

  it("claims L3 for the pad, a button the toast's own answers do not use", () => {
    expect(Object.values(READY_PAD_BUTTON)).not.toContain(READY_STATUS_PAD_BUTTON);
    expect(READY_STATUS_PAD_BUTTON).toBe(GAMEPAD_BUTTON.l3);
  });
});
