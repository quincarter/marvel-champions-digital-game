// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import "@mc/ui";
import { findAll, mount, wordsOf } from "../../../../components/campaign/test-support.js";
import type { RunEvent, RunIssueCardModel, RunPageModel } from "../../../../components/run/run.types.js";
import "../mc-run-page.js";

afterEach(() => document.body.replaceChildren());

const card = (nodeId: string, status: RunIssueCardModel["status"]): RunIssueCardModel => ({
  nodeId,
  status,
  kicker: `#1 · ${nodeId}`,
  title: status === "sealed" ? "" : nodeId,
  blurb: null,
  teaser: null,
  progress: null,
  result: null,
  art: status === "sealed" ? { kind: "mark" } : { kind: "villain", picture: null, gray: status === "finished" },
  sealedWord: "Sealed",
  readLabel: "Read ▸",
  readName: "Read",
  openName: "Open",
});

const model: RunPageModel = {
  phone: false,
  art: null,
  bar: { title: "The Rise of Red Skull", right: "Issue 2 of 3", backLabel: "◂ Cover", backGlyph: null },
  status: null,
  issues: [card("a", "finished"), card("b", "current"), card("c", "sealed")],
  map: null,
  note: "Future villains stay sealed.",
  action: { kind: "briefing", label: "Briefing ▸", glyph: null },
};

const stops = (el: Element): string[] =>
  findAll(el, "[data-stop]")
    .map((node) => node.getAttribute("data-stop") ?? "")
    .sort();

describe("mc-run-page", () => {
  it("composes the issues, the note and the big button, a finished issue a stop and a sealed one none", async () => {
    const el = await mount("mc-run-page", { model });
    expect(wordsOf(el)).toContain("Future villains stay sealed.");
    expect(stops(el)).toEqual(["back", "briefing", "issue:a"]);
  });

  it("raises one typed event for the button and for a finished issue", async () => {
    const el = await mount("mc-run-page", { model });
    const seen: RunEvent[] = [];
    el.addEventListener("mc-run", (e) => seen.push((e as CustomEvent<RunEvent>).detail));
    findAll(el, "[data-stop='briefing']")[0]!.click();
    findAll(el, "[data-stop='issue:a']")[0]!.click();
    expect(seen).toEqual([{ type: "briefing" }, { type: "open", nodeId: "a" }]);
  });

  it("says a won run's message with Finale, and a lost run's with no button", async () => {
    const won = await mount("mc-run-page", {
      model: { ...model, action: { kind: "finale", message: "This run is won.", label: "Finale ▸", glyph: null } },
    });
    expect(stops(won)).toContain("finale");
    const over = await mount("mc-run-page", {
      model: { ...model, action: { kind: "over", message: "This run is over." } },
    });
    expect(wordsOf(over)).toContain("This run is over.");
    expect(stops(over)).not.toContain("briefing");
  });

  it("shows a failure with Try again in place of the list, and a phone as a scrolling list", async () => {
    const failed = await mount("mc-run-page", {
      model: {
        ...model,
        issues: [],
        action: null,
        status: { message: "Could not be found.", busy: false, retryLabel: "Try again" },
      },
    });
    expect(stops(failed)).toContain("retry");
    const phone = await mount("mc-run-page", { model: { ...model, phone: true } });
    expect(phone.hasAttribute("phone")).toBe(true);
  });
});
