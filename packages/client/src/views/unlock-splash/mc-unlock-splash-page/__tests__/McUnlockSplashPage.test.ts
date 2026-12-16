// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { findAll, mount, stopsOf, wordsOf } from "../../../../components/campaign/test-support.js";
import {
  UNLOCK_STAGE,
  type UnlockSplashEvent,
  type UnlockSplashPageModel,
} from "../../../../components/unlock-splash/unlock-splash.types.js";
import type { McUnlockSplashPage } from "../mc-unlock-splash-page.js";
import "../mc-unlock-splash-page.js";

afterEach(() => document.body.replaceChildren());

const model = (stage: number, over: Partial<UnlockSplashPageModel> = {}): UnlockSplashPageModel => ({
  phone: false,
  reduced: false,
  stage,
  title: "Unlocked!",
  boxKicker: "New campaign",
  boxes: [{ key: "aoa", name: "Age of Apocalypse", volume: "Vol. 8", picture: null }],
  heroesLabel: "Heroes",
  heroes: [
    { key: "bishop", cardId: "b", name: "Bishop", picture: null, open: true, hint: "" },
    { key: "iceman", cardId: "", name: "Iceman", picture: null, open: false, hint: "Beat Unus" },
  ],
  scenariosLabel: "Scenarios",
  scenarios: [{ key: "unus", name: "Unus", picture: null }],
  rewards: { expert: "Expert campaign unlocked", points: "+500 champion points" },
  actions: {
    skip: "Press to skip",
    continueLabel: "Continue to Age of Apocalypse ▸",
    back: "Back to the saga",
    glyph: null,
  },
  ...over,
});

const heard = (el: Element): UnlockSplashEvent[] => {
  const seen: UnlockSplashEvent[] = [];
  el.addEventListener("mc-unlock-splash", (event) => seen.push((event as CustomEvent<UnlockSplashEvent>).detail));
  return seen;
};

const shown = (el: Element, selector: string): boolean => findAll(el, selector)[0]?.hasAttribute("shown") ?? false;

describe("mc-unlock-splash-page", () => {
  it("composes the title, the box, both shelves, the rewards and the foot", async () => {
    const el = await mount<McUnlockSplashPage>("mc-unlock-splash-page", { model: model(UNLOCK_STAGE.done) });
    expect(findAll(el, "mc-unlock-box")).toHaveLength(1);
    expect(findAll(el, "mc-unlock-hero")).toHaveLength(2);
    expect(findAll(el, "mc-unlock-scenario")).toHaveLength(1);
    expect(findAll(el, "mc-unlock-badge")).toHaveLength(2);
    const words = wordsOf(el);
    expect(words).toContain("UNLOCKED!");
    expect(words).toContain("Expert campaign unlocked");
    expect(words).toContain("+500 champion points");
  });

  it("reveals one part per stage: the heroes, then the scenarios, then the rewards", async () => {
    const el = await mount<McUnlockSplashPage>("mc-unlock-splash-page", { model: model(UNLOCK_STAGE.open) });
    expect(shown(el, ".heroes")).toBe(false);
    el.model = model(UNLOCK_STAGE.heroes);
    await el.updateComplete;
    expect(shown(el, ".heroes")).toBe(true);
    expect(shown(el, ".scenarios")).toBe(false);
    el.model = model(UNLOCK_STAGE.scenarios);
    await el.updateComplete;
    expect(shown(el, ".scenarios")).toBe(true);
    expect(findAll(el, "mc-unlock-badge")[0]!.hasAttribute("shown")).toBe(false);
    el.model = model(UNLOCK_STAGE.rewards);
    await el.updateComplete;
    expect(findAll(el, "mc-unlock-badge")[0]!.hasAttribute("shown")).toBe(true);
  });

  it("has one stop, skip, while it plays, and Continue and Back at the end", async () => {
    const el = await mount<McUnlockSplashPage>("mc-unlock-splash-page", { model: model(UNLOCK_STAGE.heroes) });
    expect(stopsOf(el)).toEqual(["skip"]);
    el.model = model(UNLOCK_STAGE.done);
    await el.updateComplete;
    await el.updateComplete;
    expect(stopsOf(el)).toEqual(["continue", "back"]);
  });

  it("says skip for a click anywhere while it plays, and nothing once it is over", async () => {
    const el = await mount<McUnlockSplashPage>("mc-unlock-splash-page", { model: model(UNLOCK_STAGE.cracked) });
    const seen = heard(el);
    findAll(el, ".title")[0]!.click();
    expect(seen).toEqual([{ type: "skip" }]);
    el.model = model(UNLOCK_STAGE.done);
    await el.updateComplete;
    findAll(el, ".title")[0]!.click();
    expect(seen).toHaveLength(1);
  });

  it("leaves out the shelves, rewards and Continue that have nothing to show", async () => {
    const el = await mount<McUnlockSplashPage>("mc-unlock-splash-page", {
      model: model(UNLOCK_STAGE.done, {
        heroes: [],
        scenarios: [],
        rewards: { expert: null, points: null },
        actions: { skip: "Press to skip", continueLabel: null, back: "Back to the saga", glyph: null },
      }),
    });
    expect(findAll(el, "mc-unlock-shelf")).toHaveLength(0);
    expect(findAll(el, "mc-unlock-badge")).toHaveLength(0);
    expect(stopsOf(el)).toEqual(["back"]);
  });

  it("shows only the points stamp when Expert was already open", async () => {
    const el = await mount<McUnlockSplashPage>("mc-unlock-splash-page", {
      model: model(UNLOCK_STAGE.done, { rewards: { expert: null, points: "+500 champion points" } }),
    });
    expect(findAll(el, "mc-unlock-badge")).toHaveLength(1);
    expect(wordsOf(el)).not.toContain("Expert campaign unlocked");
  });
});
