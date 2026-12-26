// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import "@mc/ui";
import type { ShardsMomentModel } from "../../../../../view/campaign-moment/moment.types.js";
import { ENTERING_ATTRIBUTE } from "../../../shared/entrance.controller.js";
import type { McMomentShards } from "../McMomentShards.js";
import "../mc-moment-shards.js";

const model: ShardsMomentModel = {
  kind: "shards",
  key: "moment:shards:0",
  covers: "resultFind",
  reducedMotion: false,
  heading: "The M'Kraan shards",
  summary: "Mission lost: Find Lost Mutants.",
  pictureLabel: "A crystal.",
  shards: (["won", "lost", "unplayed", "unplayed"] as const).map((state, index) => ({
    id: `s${index}`,
    name: `Mission ${index}`,
    state,
    stateText: state,
    newest: index === 1,
  })),
  overseer: "Abyss was not defeated.",
  earlierOverseers: null,
  note: null,
};

afterEach(() => document.body.replaceChildren());

async function mount(over: Partial<ShardsMomentModel> = {}): Promise<McMomentShards> {
  const el = document.createElement("mc-moment-shards") as McMomentShards;
  el.model = { ...model, ...over };
  document.body.append(el);
  await el.updateComplete;
  return el;
}
const all = (el: McMomentShards, selector: string) => [...el.renderRoot.querySelectorAll<HTMLElement>(selector)];
const words = (el: Element) => el.textContent!.replace(/\s+/g, " ").trim();

describe("mc-moment-shards", () => {
  it("cuts a shard a mission, cracks the lost one and marks the newest, each named in words", async () => {
    const el = await mount({ key: "shards-picture" });
    expect(all(el, ".shard").map((shard) => shard.dataset["state"])).toEqual(["won", "lost", "unplayed", "unplayed"]);
    expect(all(el, ".shard[data-newest]")).toHaveLength(1);
    expect(all(el, ".crack")).toHaveLength(1);
    expect(all(el, ".facet")).toHaveLength(2);
    expect(all(el, ".missions li").map(words)[1]).toBe("Mission 1 lost");
    expect(el.renderRoot.querySelector('[role="img"]')!.getAttribute("aria-label")).toBe(model.pictureLabel);
    expect(words(el.renderRoot.querySelector(".overseer")!)).toBe(model.overseer);
  });

  it("has nothing to focus, and plays its entrance once unless less motion is asked for", async () => {
    const el = await mount({ key: "mc-moment-shards-enter" });
    expect(all(el, "button, a, input, [tabindex]")).toHaveLength(0);
    expect(el.hasAttribute(ENTERING_ATTRIBUTE)).toBe(true);
    window.dispatchEvent(new KeyboardEvent("keydown", { code: "Space" }));
    expect(el.hasAttribute(ENTERING_ATTRIBUTE)).toBe(false);
    expect((await mount({ key: "mc-moment-shards-still", reducedMotion: true })).hasAttribute(ENTERING_ATTRIBUTE)).toBe(
      false,
    );
  });
});
