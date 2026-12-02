import { beforeEach, describe, expect, it, vi } from "vitest";
import { startTutorialGame } from "../../guide/start-tutorial.js";
import { HowToPlayState, HowToPlayStore } from "../../shared/stores/how-to-play.store.js";
import type { HowToPlayModules } from "../../view/how-to-play-model.js";
import { SCENES } from "../keys.js";
import { HowToPlayFlow } from "./flow.js";

// The page model reads the saved guide prefs and the unlocks; nothing here draws.
vi.mock("./how-to-play-page-model.js", () => ({ buildHowToPlayPage: vi.fn() }));
vi.mock("../../guide/start-tutorial.js", () => ({ startTutorialGame: vi.fn() }));

const lesson = (id: string, index: number) => ({ id, index, title: id, done: false, recommended: false });

const MODULES = {
  lessons: [lesson("how-to-win", 1), lesson("your-turn", 2), lesson("villain-phase", 3)],
  recommendedLessonIndex: 1,
  aspects: [{ aspect: "aggression", name: "Aggression", tagline: "", done: false }],
  reference: { title: "Rules & glossary", detail: "" },
  boxes: [{ id: "cycle6", title: "Cycle 6", summary: "" }],
} as unknown as HowToPlayModules;

function setup(modules: HowToPlayModules | null = MODULES) {
  const st = new HowToPlayState();
  st.modules = modules;
  const store = new HowToPlayStore(st);
  const changed = vi.spyOn(store, "changed");
  let alive = true;
  const leave = vi.fn();
  const launch = vi.fn();
  const flow = new HowToPlayFlow({ host: { leave, launch, alive: () => alive } as never, store });
  return { flow, st, changed, leave, launch, gone: () => (alive = false) };
}

const flush = async (): Promise<void> => {
  for (let i = 0; i < 3; i++) await Promise.resolve();
};

let finishSetup: (opened?: boolean) => void = () => undefined;
beforeEach(() => {
  vi.mocked(startTutorialGame).mockReset();
  vi.mocked(startTutorialGame).mockImplementation(
    () => new Promise<boolean>((resolve) => (finishSetup = (opened = true) => resolve(opened))),
  );
});

describe("HowToPlayFlow", () => {
  it("the close and B leave for the Title, once each", () => {
    const s = setup();
    s.flow.heard({ type: "close" });
    expect(s.leave).toHaveBeenCalledTimes(1);
    expect(s.leave).toHaveBeenCalledWith(SCENES.title);
    s.flow.leave();
    expect(s.leave).toHaveBeenCalledTimes(2);
  });

  it("lesson 1 opens How to win, which comes back here", () => {
    const s = setup();
    s.flow.heard({ type: "lesson", id: "how-to-win" });
    expect(s.leave).toHaveBeenCalledWith(SCENES.howToWin, { backTo: "howToPlay" });
    expect(startTutorialGame).not.toHaveBeenCalled();
  });

  it("a later lesson starts the tutorial game at its checkpoint, says so, and goes to the Board once it is set up", async () => {
    const s = setup();
    s.flow.heard({ type: "lesson", id: "villain-phase" });
    expect(startTutorialGame).toHaveBeenCalledWith({ startAtLesson: "villain-phase" });
    expect(s.st.starting).toBe(true);
    expect(s.changed).toHaveBeenCalledTimes(1);
    expect(s.leave).not.toHaveBeenCalled();
    // A second press while the game is set up starts nothing more.
    s.flow.heard({ type: "lesson", id: "your-turn" });
    s.flow.heard({ type: "continue" });
    expect(startTutorialGame).toHaveBeenCalledTimes(1);
    finishSetup();
    await flush();
    expect(s.leave).toHaveBeenCalledWith(SCENES.board);
  });

  it("a lesson's game finishing its setup after the player left goes nowhere", async () => {
    const s = setup();
    s.flow.heard({ type: "lesson", id: "your-turn" });
    s.gone();
    finishSetup();
    await flush();
    expect(s.leave).not.toHaveBeenCalled();
  });

  it("a lesson's game superseded by a newer open navigates nowhere, and the lesson can start again", async () => {
    const s = setup();
    s.flow.heard({ type: "lesson", id: "your-turn" });
    finishSetup(false);
    await flush();
    expect(s.leave).not.toHaveBeenCalled();
    expect(s.st.starting).toBe(false);
    s.flow.heard({ type: "lesson", id: "your-turn" });
    expect(startTutorialGame).toHaveBeenCalledTimes(2);
  });

  it("a lesson started under the visit's signal hands it to the tutorial start, and an aborted visit navigates nowhere", async () => {
    const st = new HowToPlayState();
    st.modules = MODULES;
    const leave = vi.fn();
    const abort = new AbortController();
    const flow = new HowToPlayFlow({
      host: { leave, launch: vi.fn(), alive: () => true } as never,
      store: new HowToPlayStore(st),
      signal: abort.signal,
    });
    flow.heard({ type: "lesson", id: "your-turn" });
    expect(startTutorialGame).toHaveBeenCalledWith({ startAtLesson: "your-turn", signal: abort.signal });
    // The visit ended before the import and the open resolved: the start gives up (false) and nothing navigates.
    abort.abort();
    finishSetup(false);
    await flush();
    expect(leave).not.toHaveBeenCalled();
  });

  it("Continue learning starts the recommended lesson", async () => {
    const s = setup();
    s.flow.heard({ type: "continue" });
    await flush();
    expect(startTutorialGame).toHaveBeenCalledWith({ startAtLesson: "your-turn" });
  });

  it("an aspect opens its lesson page, Rules & glossary opens the Rules reference over the hub, a box opens its page", () => {
    const s = setup();
    s.flow.heard({ type: "aspect", aspect: "aggression" } as never);
    expect(s.leave).toHaveBeenCalledWith(SCENES.aspectLesson, { aspect: "aggression", backTo: "howToPlay" });
    s.flow.heard({ type: "reference" });
    expect(s.launch).toHaveBeenCalledWith(SCENES.rules, { initialTab: "glossary" });
    s.flow.heard({ type: "box", id: "cycle6" } as never);
    expect(s.leave).toHaveBeenCalledWith(SCENES.newInBox, { boxId: "cycle6" });
  });

  it("a press on a row the hub does not show, or before the first draw, opens nothing", () => {
    const s = setup();
    s.flow.heard({ type: "lesson", id: "no-such-lesson" });
    s.flow.heard({ type: "box", id: "nope" } as never);
    const empty = setup(null);
    empty.flow.heard({ type: "continue" });
    expect(s.leave).not.toHaveBeenCalled();
    expect(empty.leave).not.toHaveBeenCalled();
    expect(startTutorialGame).not.toHaveBeenCalled();
  });
});
