import { describe, expect, it } from "vitest";
import {
  barHoldsRoom,
  barNoticeOf,
  barRowFit,
  barStripRect,
  isPhoneBar,
  noticeLayout,
  phoneStripRect,
  pressArmed,
  QuestionFocus,
  roomPromptKey,
  shortTurnKey,
  turnAndPhaseFit,
  turnRingOn,
  upReachesQuestion,
  type BarNotice,
} from "./loose-online.js";
import { formFactorFor } from "./layout.js";

const notice = (key: string, urgent = false): BarNotice => ({
  key,
  text: key,
  detail: null,
  actions: [],
  asks: true,
  urgent,
});

describe("what the title bar tells", () => {
  it("holds a question and a chat line back behind a ready check, but not a host to be claimed", () => {
    const input = { room: notice("undo"), chat: notice("chat"), readyCheck: true };
    expect(barNoticeOf(input)).toBeNull();
    expect(barNoticeOf({ ...input, room: notice("host", true) })?.key).toBe("host");
    expect(barNoticeOf({ ...input, readyCheck: false })?.key).toBe("undo");
    expect(barNoticeOf({ ...input, readyCheck: false, room: null })?.key).toBe("chat");
  });
});

describe("the strip's geometry", () => {
  const within = (inner: { x: number; y: number; width: number; height: number }, outer: typeof inner): void => {
    expect(inner.x).toBeGreaterThanOrEqual(outer.x);
    expect(inner.y).toBeGreaterThanOrEqual(outer.y);
    expect(inner.x + inner.width).toBeLessThanOrEqual(outer.x + outer.width);
    expect(inner.y + inner.height).toBeLessThanOrEqual(outer.y + outer.height);
  };

  it("keeps every button whole, inside the strip and apart, at narrow and wide bars", () => {
    for (const barWidth of [760, 820, 1024, 1180, 1440]) {
      const bar = { x: 0, y: 0, width: barWidth, height: 44 };
      const bounds = { x: 70, right: barWidth - 350 };
      // Spanish's longest labels, four of them.
      const ticker = { x: 300, right: 300 + Math.max(90, barWidth - 660) };
      for (const widths of [[80], [80, 80], [130, 110, 90, 90]]) {
        for (const textWidth of [120, 420, 900]) {
          const strip = barStripRect(bar, ticker, bounds);
          // Beside Chat where there is room; over the whole row, never half of it, where there is not.
          const over = ticker.right - ticker.x >= 260 ? ticker : bounds;
          expect([strip.x, strip.x + strip.width]).toEqual([over.x, over.right]);
          expect(strip.x).toBeGreaterThanOrEqual(bounds.x);
          expect(strip.x + strip.width).toBeLessThanOrEqual(bounds.right);
          const laid = noticeLayout(strip, textWidth, widths);
          expect(laid.buttons).toHaveLength(widths.length);
          laid.buttons.forEach((button, i) => {
            within(button, laid.box);
            expect(button.width).toBe(widths[i]);
            for (const other of laid.buttons.slice(i + 1)) {
              const apart = other.x >= button.x + button.width || other.y >= button.y + button.height;
              expect(apart).toBe(true);
            }
            const overlapsText = button.y < laid.text.y + laid.text.height && button.x < laid.text.x + laid.text.width;
            expect(overlapsText).toBe(false);
          });
          within(laid.text, laid.box);
        }
      }
    }
  });
});

describe("focus and questions", () => {
  const prompt = { kind: "prompt" };
  const hand = { kind: "card" };

  it("never moves focus to a question by itself", () => {
    const focus = new QuestionFocus<{ kind: string }>();
    expect(focus.next("undo", hand, prompt)).toBeUndefined();
    expect(focus.next("host", null, prompt)).toBeUndefined();
  });

  it("goes back where the player came from once the question is answered or replaced", () => {
    const focus = new QuestionFocus<{ kind: string }>();
    focus.entered("undo", hand);
    expect(focus.next("undo", prompt, prompt)).toBeUndefined();
    expect(focus.next(null, prompt, prompt)).toBe(hand);
    focus.entered("undo", hand);
    expect(focus.next("host", prompt, prompt)).toBe(hand);
  });

  it("forgets where they came from once they leave, or on a new board", () => {
    const focus = new QuestionFocus<{ kind: string }>();
    focus.entered("undo", hand);
    expect(focus.next("undo", { kind: "pile" }, prompt)).toBeUndefined();
    expect(focus.next(null, prompt, prompt)).toBeNull();
    focus.entered("undo", hand);
    focus.reset();
    expect(focus.next(null, prompt, prompt)).toBeNull();
  });

  it("takes an Up press that leaves the table", () => {
    const tableCard = { x: 0, y: 200, width: 80, height: 110 };
    const barButton = { x: 900, y: 5, width: 40, height: 34 };
    expect(upReachesQuestion(null, 44, false, false)).toBe(true);
    expect(upReachesQuestion(barButton, 44, false, false)).toBe(true);
    expect(upReachesQuestion(tableCard, 44, true, false)).toBe(true);
    expect(upReachesQuestion(tableCard, 44, false, true)).toBe(false);
    // A card scrolled up past the title bar is gone to before the question.
    expect(upReachesQuestion({ ...tableCard, y: -90 }, 44, false, true)).toBe(false);
  });
});

it("holds pointer presses off a new question while it slides in", () => {
  expect(pressArmed(1000, 1449)).toBe(false);
  expect(pressArmed(1000, 1450)).toBe(true);
});

it("tells two questions apart, and not two ticks of one countdown", () => {
  const request = (id: string) => ({ kind: "request", id, name: "Ben", what: "undo", note: "" }) as const;
  expect(roomPromptKey(request("a"))).not.toBe(roomPromptKey(request("b")));
  const host = (detail: string, gen: number) =>
    ({
      kind: "host",
      host: { kind: "vacant", text: "The host left.", detail, claim: { slot: "s", gen }, decline: null },
    }) as never;
  expect(roomPromptKey(host("in 4 s", 1))).toBe(roomPromptKey(host("in 3 s", 1)));
  expect(roomPromptKey(host("", 1))).not.toBe(roomPromptKey(host("", 2)));
});

it("is for loose cards online, never the other tables or a game played alone", () => {
  expect(barHoldsRoom({ looseCards: true }, true)).toBe(true);
  expect(barHoldsRoom({ looseCards: true }, false)).toBe(false);
  expect(barHoldsRoom({}, true)).toBe(false);
});

it("on a phone the strip runs from the row's start to Chat, a thumb tall, whatever the row's own height", () => {
  expect(phoneStripRect({ x: 6, y: 36, width: 309, height: 24 }, 315)).toEqual({ x: 6, y: 36, width: 309, height: 42 });
  expect(
    [
      [375, 667],
      [667, 375],
      [744, 1133],
      [860, 360],
      [956, 440],
      [768, 1024],
      [1024, 768],
      [1440, 900],
    ].map(([w, h]) => isPhoneBar(formFactorFor(w!, h!))),
  ).toEqual([true, true, true, true, true, false, false, false]);
});

it("says whose turn without the hero, which the ringed tag shows", () => {
  expect(shortTurnKey("turn.theirTurn")).toBe("turn.short.theirTurn");
  expect(shortTurnKey("turn.waiting")).toBe("turn.short.waiting");
  expect(shortTurnKey("turn.away")).toBe("turn.short.away");
  expect(shortTurnKey("turn.yours" as never)).toBe("turn.yours");
});

it("rings the tag of whoever has the turn, or their hero card when their side is shown", () => {
  const team = [{ playerId: "p2" }, { playerId: "p3", eliminated: true }];
  expect(turnRingOn({ turnOf: "p2", team, theirs: true })).toEqual({ tag: 0 });
  expect(turnRingOn({ turnOf: "p3", team, theirs: true })).toBeNull();
  expect(turnRingOn({ turnOf: "p1", team, theirs: true })).toBe("card");
  expect(turnRingOn({ turnOf: "p1", team, theirs: false })).toBeNull();
  expect(turnRingOn({ turnOf: null, team, theirs: true })).toBeNull();
});

describe("what the title bar keeps at a narrow width", () => {
  // Measured widths (px): the turn's words, Chat, the eye with its count, the first-player words.
  const words = {
    en: { turn: 74, chat: 96, watch: 42, firstPlayer: 88 },
    es: { turn: 108, chat: 96, watch: 42, firstPlayer: 118 },
  };
  // The bar after the round chip, up to the standing buttons with Evidence among them.
  const screens = [
    [768, 308],
    [820, 360],
    [1024, 564],
  ] as const;

  it.each(screens)("keeps the log's line at %i wide in both languages", (_width, to) => {
    for (const widths of Object.values(words)) {
      const fit = barRowFit({ from: 72, to, ...widths });
      expect(fit.log).toBeGreaterThanOrEqual(90);
    }
  });

  it("gives up the first-player words, then the eye, then the turn's words", () => {
    const widths = { turn: 108, chat: 96, watch: 42, firstPlayer: 118 };
    const at = (to: number) => barRowFit({ from: 0, to, ...widths });
    expect(at(600)).toMatchObject({ firstPlayer: true, watch: true, turn: 108 });
    expect(at(460)).toMatchObject({ firstPlayer: false, watch: true, turn: 108 });
    expect(at(360)).toMatchObject({ firstPlayer: false, watch: false, turn: 108 });
    expect(at(290).turn).toBeGreaterThan(0);
    expect(at(290).turn).toBeLessThan(108);
    expect(at(230).turn).toBe(0);
  });
});

describe("the phase beside whose turn it is", () => {
  const row = { from: 0, turn: 100, chat: 96, watch: 42, firstPlayer: 118 };
  const at = (to: number) => turnAndPhaseFit({ ...row, to }, 260);

  it("is said where the log keeps a line and nothing else gives way for it", () => {
    expect(at(1000)).toMatchObject({ phase: true, fit: { turn: 260, firstPlayer: true, watch: true } });
    expect(at(700).phase).toBe(false);
  });

  it("leaves the bar as it was where there is no room", () => {
    for (const to of [300, 460, 600, 700]) expect(at(to).fit).toEqual(barRowFit({ ...row, to }));
  });
});

describe("a question on a narrow title bar", () => {
  const strip = { x: 70, y: 2, width: 345, height: 40 };
  const small = { textWidth: 200, buttonWidths: [70, 66] };

  it("takes the smaller type and stays on the bar rather than hang over the table", () => {
    const laid = noticeLayout(strip, 300, [95, 90], small);
    expect(laid.tight).toBe(true);
    expect(laid.box).toEqual(strip);
    for (const button of laid.buttons) expect(button.y + button.height).toBeLessThanOrEqual(strip.y + strip.height);
    expect(noticeLayout(strip, 300, [95, 90]).box.height).toBeGreaterThan(strip.height);
  });

  it("gets the room of the watchers and the first-player words", () => {
    const row = { from: 100, to: 700, turn: 80, chat: 90, watch: 40, firstPlayer: 80 };
    const fit = barRowFit({ ...row, asking: true });
    expect(fit).toMatchObject({ firstPlayer: false, watch: false });
    expect(fit.log).toBeGreaterThan(barRowFit(row).log + 100);
  });
});
