// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { find, findAll, mount, press, settle, stopsOf, wordsOf } from "../../../campaign/test-support.js";
import { LOST_ISSUE_EVENT, type LostIssueEvent, type LostIssueModel } from "../../lost-issue.types.js";
import "../mc-lost-issue.js";

type LostIssue = HTMLElementTagNameMap["mc-lost-issue"];

const MODEL: LostIssueModel = {
  picture: { src: "villain.webp" },
  speaker: "The Collector",
  taunt: "Every specimen returns.",
  headline: "Rewind issue #2",
  kept: "Issue #1 is kept.",
  next: "Try it again.",
  gone: ["Laser Blaster is gone."],
  primary: { type: "again", label: "Try again" },
  glyph: undefined,
  pair: [
    { type: "edit-decks", label: "Edit deck" },
    { type: "map", label: "Back to the map" },
  ],
  more: [{ type: "result", label: "Replay and result" }],
};

afterEach(() => document.body.replaceChildren());

describe("mc-lost-issue", () => {
  it("only greys the table while the loss is being logged", async () => {
    const el = await mount<LostIssue>("mc-lost-issue");
    expect(findAll(el, ".grey")).toHaveLength(1);
    expect(stopsOf(el)).toEqual([]);
    expect(el.covered).toBe(true);
  });

  it("opens once: the choices are covered until it is over, and new words do not open it again", async () => {
    const over = vi.fn();
    const el = await mount<LostIssue>("mc-lost-issue");
    el.addEventListener("mc-lost-issue-rendered", over);
    el.model = MODEL;
    await settle(el);
    expect(el.hasAttribute("entering")).toBe(true);
    expect(el.covered).toBe(true);
    await vi.waitFor(() => expect(over).toHaveBeenCalledOnce(), { timeout: 4000 });
    expect(el.covered).toBe(false);
    el.model = { ...MODEL, headline: "Retroceder" };
    await settle(el);
    expect(el.hasAttribute("entering")).toBe(false);
    expect(wordsOf(el)).toContain("Retroceder");
  });

  it("with Reduced motion is in place at once", async () => {
    const el = await mount<LostIssue>("mc-lost-issue", { still: true, model: MODEL });
    expect(el.hasAttribute("entering")).toBe(false);
    expect(el.covered).toBe(false);
  });

  it("says each way on by the name of its stop", async () => {
    const el = await mount<LostIssue>("mc-lost-issue", { still: true, model: MODEL });
    const said: LostIssueEvent["type"][] = [];
    el.addEventListener(LOST_ISSUE_EVENT, (event) => said.push(event.detail.type));
    expect(stopsOf(el)).toEqual(["again", "edit-decks", "map", "result"]);
    for (const stop of stopsOf(el)) press(find(find(el, `[data-stop="${stop}"]`)!, "button")!);
    expect(said).toEqual(["again", "edit-decks", "map", "result"]);
  });

  it("names the cards the loss struck from the campaign", async () => {
    const el = await mount<LostIssue>("mc-lost-issue", { still: true, model: MODEL });
    expect(wordsOf(el)).toContain("Laser Blaster is gone.");
  });

  it("says one line at its foot, before there is a model too", async () => {
    const el = await mount<LostIssue>("mc-lost-issue");
    el.say("Still logging");
    await settle(el);
    expect(find(el, "[role=status]")!.textContent).toBe("Still logging");
  });

  it("draws no bubble for a villain with nothing to say", async () => {
    const el = await mount<LostIssue>("mc-lost-issue", { still: true, model: { ...MODEL, taunt: "" } });
    expect(findAll(el, ".bubble")).toHaveLength(0);
    expect(wordsOf(el)).not.toContain("The Collector");
  });
});
