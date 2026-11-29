// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import "@mc/ui";
import { findAll, mount, wordsOf } from "../../../../components/campaign/test-support.js";
import type { IssueEvent, IssuePageModel } from "../../../../components/issue/issue.types.js";
import "../mc-issue-page.js";

afterEach(() => document.body.replaceChildren());

const model: IssuePageModel = {
  phone: false,
  bar: { backLabel: "◂ The run", backName: "The run", title: "Issue #2", right: "FINISHED", backGlyph: null },
  art: null,
  status: null,
  villain: { picture: null, stamp: "WON", won: true, recap: "Recap." },
  detail: {
    kicker: "#2 · TASKMASTER",
    title: "Cold Open",
    attemptsHeading: "Attempts",
    attempts: [],
    writesHeading: "Wrote to the log",
    writes: [],
  },
  switcher: {
    prev: { label: "◂ #1", name: "Previous issue", enabled: true },
    next: { label: "▸", name: "Next issue", enabled: false },
  },
  reread: { label: "Reread issue #2 ▸", glyph: null },
};

const stops = (el: Element): string[] =>
  findAll(el, "[data-stop]")
    .map((node) => node.getAttribute("data-stop") ?? "")
    .sort();

describe("mc-issue-page", () => {
  it("composes the bar, the villain, the detail and the action bar, a switcher side with nothing past it not a stop", async () => {
    const el = await mount("mc-issue-page", { model });
    expect(wordsOf(el)).toContain("Cold Open");
    expect(stops(el)).toEqual(["back", "prev", "reread"]);
  });

  it("raises one typed event per control", async () => {
    const el = await mount("mc-issue-page", { model });
    const seen: IssueEvent[] = [];
    el.addEventListener("mc-issue", (event) => seen.push((event as CustomEvent<IssueEvent>).detail));
    for (const stop of ["back", "prev", "reread"]) findAll(el, `[data-stop='${stop}']`)[0]!.click();
    expect(seen.map((event) => event.type)).toEqual(["back", "prev", "reread"]);
  });

  it("shows a failure with Back and Try again in place of the issue", async () => {
    const el = await mount("mc-issue-page", {
      model: {
        ...model,
        status: { message: "This run could not be found.", busy: false, retryLabel: "Try again" },
        villain: null,
        detail: null,
        switcher: null,
        reread: null,
      },
    });
    expect(stops(el)).toEqual(["back", "retry"]);
    expect(wordsOf(el)).toContain("This run could not be found.");
  });
});
