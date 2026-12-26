// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import {
  briefingEvents,
  find,
  mount,
  press,
  settle,
  stopsOf,
  wordsOf,
} from "../../../../components/briefing/test-support.js";
import "../mc-briefing-page.js";

afterEach(() => document.body.replaceChildren());

const base = {
  phone: false,
  topBar: {
    backLabel: "◂ Issues",
    title: "Briefing · Issue #2",
    right: "",
    backGlyph: null,
  },
  art: { picture: null, paneGround: "#3b3d42" },
  plan: { hasPool: false, seatCall: false, callOwnsScroll: false },
  speaker: { portrait: { picture: null, initial: "n" }, speaker: null, text: "Welcome back." },
  pool: null,
  handled: { rows: [{ key: "a", status: "done", title: "Villain set", detail: "" }], waiting: null },
  decks: {
    rows: [{ seat: 1, title: "COLOSSUS · PRO", count: "40", problem: null }],
    note: "Rewards do not count.",
    waiting: null,
  },
  sections: { scheme: null, mission: null, shield: null, easier: { on: false }, modes: [] },
  call: null,
  composing: null,
  actionBar: {
    editLabel: "EDIT DECKS",
    openLabel: "OPEN ISSUE #2 ▸",
    canOpen: true,
    openGlyph: null,
    reason: null,
    watch: { label: "Let people watch this game", on: false },
  },
  strip: null,
  error: null,
  seatPicker: null,
};

describe("mc-briefing-page", () => {
  it("puts the campaign's moment above the speaker, and leaves it out under a seat call", async () => {
    const moment = {
      kind: "photograph",
      key: "page-order",
      reducedMotion: true,
      heading: "Hope's photograph",
      summary: "",
      pictureLabel: "",
      notes: [],
      name: "Hope Summers",
      cardId: "40130",
      picture: { src: null },
      scratches: { total: 0, old: 0 },
      morlocks: { count: 0, text: "" },
    };
    const el = await mount("mc-briefing-page", { model: { ...base, moment } });
    const story = [...find(el, ".story")!.children].map((child) => child.localName);
    expect(story.slice(0, 2)).toEqual(["mc-moment-photograph", "mc-briefing-speaker"]);
    document.body.replaceChildren();
    const seat = await mount("mc-briefing-page", {
      model: { ...base, moment, plan: { ...base.plan, seatCall: true } },
    });
    expect(find(seat, "mc-moment-photograph")).toBeNull();
  });

  it("composes the wide layout: the story and Handled for you on the left, the decks and the easier start on the right", async () => {
    const el = await mount("mc-briefing-page", { model: base });
    const stops = stopsOf(el);
    for (const key of ["back", "deck-seat-1", "easier-start", "edit-decks", "open", "watch"])
      expect(stops, key).toContain(key);
    expect(wordsOf(el)).toContain("HANDLED FOR YOU");
    expect(wordsOf(el)).toContain("Welcome back.");
    expect(find(el, ".columns")).not.toBeNull();
  });

  it("a phone is one scrolling page with the strip above the bar, and the bar has no toggle", async () => {
    const el = await mount("mc-briefing-page", {
      model: { ...base, phone: true, strip: { reason: "", watch: { label: "Let people watch this game", on: false } } },
    });
    expect(find(el, ".page")).not.toBeNull();
    expect(find(el, ".columns")).toBeNull();
    const stops = stopsOf(el);
    expect(stops.filter((key) => key === "watch")).toHaveLength(1);
  });

  it("offers the Mission guide in the top bar only when the issue has a scenario (#1678)", async () => {
    const without = await mount("mc-briefing-page", { model: base });
    expect(stopsOf(without)).not.toContain("mission-guide");
    document.body.replaceChildren();
    const el = await mount("mc-briefing-page", {
      model: { ...base, topBar: { ...base.topBar, guideLabel: "Mission guide" } },
    });
    const seen = briefingEvents(el);
    press(find(el, '[data-stop="mission-guide"]')!);
    expect(seen).toEqual([{ type: "mission-guide" }]);
  });

  it("a phone with the Mission guide button moves the sealed caption under the bar", async () => {
    const topBar = { ...base.topBar, right: "Envelope · sealed · 3 cards", guideLabel: "Mission guide" };
    const phone = await mount("mc-briefing-page", { model: { ...base, phone: true, topBar } });
    expect(find(phone, ".marker")?.textContent).toBe(topBar.right);
    document.body.replaceChildren();
    const wide = await mount("mc-briefing-page", { model: { ...base, topBar } });
    expect(find(wide, ".marker")).toBeNull();
  });

  it("every control raises one mc-briefing the scene hears", async () => {
    const el = await mount("mc-briefing-page", { model: base });
    const seen = briefingEvents(el);
    press(find(el, '[data-stop="back"]')!);
    press(find(el, '[data-stop="deck-seat-1"]')!);
    press(find(el, '[data-stop="easier-start"]')!);
    press(find(el, '[data-stop="open"]')!);
    expect(seen).toEqual([
      { type: "back" },
      { type: "edit-decks", seat: 1 },
      { type: "toggle-easier" },
      { type: "open" },
    ]);
  });

  it("while a call scrolls itself the phone has no Decks panel", async () => {
    const el = await mount("mc-briefing-page", {
      model: { ...base, phone: true, plan: { hasPool: false, seatCall: true, callOwnsScroll: true } },
    });
    expect(stopsOf(el)).not.toContain("deck-seat-1");
  });

  it("the chooser is the page overlay while the model has one", async () => {
    const el = await mount("mc-briefing-page", {
      model: {
        ...base,
        seatPicker: { title: "Edit which deck?", seats: [{ seat: 1, label: "Colossus" }], cancel: "Cancel" },
      },
    });
    expect(stopsOf(el)).toContain("pick-seat-1");
  });

  it("keeps a half-made multi pick when the window crosses the phone breakpoint", async () => {
    const option = (id: string) => ({ id, label: `Label ${id}`, card: null });
    const call = {
      key: "pick-two",
      head: { hint: null, seat: null, phone: false },
      prompt: null,
      body: {
        kind: "options",
        model: {
          random: false,
          acceptValue: "",
          count: 2,
          optional: false,
          confirmGlyph: null,
          options: [option("a"), option("b"), option("c")],
        },
      },
      glyph: null,
      ownsScroll: false,
    };
    const el = await mount<HTMLElement & { model: unknown; updateComplete: Promise<boolean> }>("mc-briefing-page", {
      model: { ...base, call },
    });
    const before = find(el, "mc-briefing-call")!;
    press(find(find(before, "mc-briefing-options")!, '[data-stop="call-option:a"]')!);
    (el as HTMLElement & { model: unknown }).model = {
      ...base,
      phone: true,
      call: { ...call, head: { ...call.head, phone: true } },
    };
    await el.updateComplete;
    await settle(el);
    expect(find(el, "mc-briefing-call")).toBe(before);
    const options = find(before, "mc-briefing-options") as unknown as { picking: string[] };
    expect(options.picking).toEqual(["a"]);
  });

  it("the chooser is a modal dialog and everything behind it is inert until it closes", async () => {
    const picker = { title: "Edit which deck?", seats: [{ seat: 1, label: "Colossus" }], cancel: "Cancel" };
    const el = await mount<HTMLElement & { model: unknown; updateComplete: Promise<boolean> }>("mc-briefing-page", {
      model: { ...base, seatPicker: picker },
    });
    const dialog = find(el, "mc-briefing-seat-picker")!;
    expect(dialog.getAttribute("role")).toBe("dialog");
    expect(dialog.getAttribute("aria-modal")).toBe("true");
    expect(dialog.getAttribute("aria-label")).toBe("Edit which deck?");
    await settle(el);
    await new Promise((resolve) => setTimeout(resolve, 0));
    const frame = find(el, "mc-campaign-page") as unknown as { background: HTMLElement[] };
    expect(frame.background).toHaveLength(3);
    expect(frame.background.every((part) => part.hasAttribute("inert"))).toBe(true);
    expect(dialog.hasAttribute("inert")).toBe(false);
    (el as HTMLElement & { model: unknown }).model = base;
    await el.updateComplete;
    await settle(el);
    expect(find(el, "mc-briefing-seat-picker")).toBeNull();
    expect(frame.background.some((part) => part.hasAttribute("inert"))).toBe(false);
  });

  it("scrolls the column that holds the focused control, not always the first", async () => {
    const el = await mount<HTMLElement & { scrollerFor(target: Element | null): HTMLElement | null }>(
      "mc-briefing-page",
      { model: base },
    );
    const left = find(el, ".left")!;
    const right = find(el, ".right .panel")!;
    const inLeft = find(left, "mc-briefing-handled") ?? left;
    const inRight = find(right, "mc-briefing-decks")!;
    expect(el.scrollerFor(inLeft)).toBe(left);
    expect(el.scrollerFor(inRight)).toBe(right);
    expect(el.scrollerFor(null)).toBe(left);
  });

  it("a rejected compose shows its error with a Try again that raises retry", async () => {
    const el = await mount("mc-briefing-page", {
      model: { ...base, error: "Could not set up this issue: storage failed", retry: "Try again" },
    });
    expect(wordsOf(el)).toContain("Could not set up this issue: storage failed");
    const seen = briefingEvents(el);
    press(find(el, '[data-stop="retry"]')!);
    expect(seen).toEqual([{ type: "retry" }]);
  });

  it("a run that would not load shows the error with Back and Try again, never a blank page", async () => {
    const el = await mount("mc-briefing-page", {
      model: {
        ...base,
        fault: { message: "Could not open this run: storage unavailable", retry: "Try again" },
      },
    });
    expect(wordsOf(el)).toContain("Could not open this run: storage unavailable");
    expect(stopsOf(el)).toEqual(expect.arrayContaining(["back", "retry"]));
    const seen = briefingEvents(el);
    press(find(el, '[data-stop="retry"]')!);
    press(find(el, '[data-stop="back"]')!);
    expect(seen).toEqual([{ type: "retry" }, { type: "back" }]);
  });
});

describe("mc-briefing-page entrance (#1680)", () => {
  const entering = (el: Element): boolean => el.hasAttribute("entering");

  it("plays when first opened and not again on a model change", async () => {
    const el = await mount("mc-briefing-page", { model: base });
    expect(entering(el)).toBe(true);
    window.dispatchEvent(new Event("keydown"));
    expect(entering(el)).toBe(false);
    (el as HTMLElement & { model: unknown }).model = { ...base, composing: "Getting issue #2 ready...", phone: true };
    await settle(el);
    expect(entering(el)).toBe(false);
  });

  it("is not played again by a new page for the same run and issue", async () => {
    const model = { ...base, openingKey: "run-1:issue-2" };
    expect(entering(await mount("mc-briefing-page", { model }))).toBe(true);
    document.body.replaceChildren();
    expect(entering(await mount("mc-briefing-page", { model }))).toBe(false);
    const next = { ...base, openingKey: "run-1:issue-3" };
    expect(entering(await mount("mc-briefing-page", { model: next }))).toBe(true);
  });

  it("a press ends it and the press still lands, then the stops are read again", async () => {
    const el = await mount("mc-briefing-page", { model: base });
    const seen = briefingEvents(el);
    let reread = 0;
    el.addEventListener("mc-briefing-rendered", () => (reread += 1));
    press(find(el, '[data-stop="deck-seat-1"]')!);
    expect(entering(el)).toBe(false);
    expect(reread).toBe(1);
    expect(seen).toEqual([{ type: "edit-decks", seat: 1 }]);
  });

  it("never starts with the app's Reduced motion on", async () => {
    const el = await mount("mc-briefing-page", { model: { ...base, reducedMotion: true } });
    expect(entering(el)).toBe(false);
  });

  it("waits for a run to show: a fault is not the opening", async () => {
    const el = await mount("mc-briefing-page", { model: { ...base, fault: { message: "No", retry: "Again" } } });
    expect(entering(el)).toBe(false);
    (el as HTMLElement & { model: unknown }).model = base;
    await settle(el);
    expect(entering(el)).toBe(true);
  });

  it("lists that arrive one after another are marked for it", async () => {
    const el = await mount("mc-briefing-page", { model: base });
    const handled = find(el, "mc-briefing-handled")!;
    expect(handled.shadowRoot!.querySelector(".mc-enter-rows > mc-briefing-handled-row")).not.toBeNull();
  });
});
