// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { findAll, mount, wordsOf } from "../../test-support.js";
import type { IssueDetailModel } from "../../issue.types.js";
import "../mc-issue-detail.js";

afterEach(() => document.body.replaceChildren());

const model: IssueDetailModel = {
  kicker: "#2 · TASKMASTER",
  title: "Cold Open",
  attemptsHeading: "Attempts",
  attempts: [
    { key: "a1", index: 1, headline: "Lost", detail: "Log restored.", tag: "REWIND", kept: false },
    { key: "a2", index: 2, headline: "Won", detail: "Completed.", tag: "KEPT", kept: true },
  ],
  writesHeading: "Wrote to the log",
  writes: [
    {
      key: "w1",
      headline: "Shock Knuckles → Rocket",
      detail: "Added.",
      citation: "MC27 p. 6",
      kind: "grant",
      kindLabel: "Card granted",
    },
  ],
};

describe("mc-issue-detail", () => {
  it("lists the kicker, the title, each attempt with its tag and each write with its kind in words", async () => {
    const el = await mount("mc-issue-detail", { model });
    const words = wordsOf(el);
    expect(words).toContain("#2 · TASKMASTER");
    expect(words).toContain("Cold Open");
    expect(findAll(el, ".tag").map((tag) => tag.textContent)).toEqual(["REWIND", "KEPT"]);
    expect(findAll(el, ".tag[data-kept]")).toHaveLength(1);
    expect(findAll(el, ".writes li .sr")[0]!.textContent).toBe("Card granted");
    expect(findAll(el, ".mark.grant")).toHaveLength(1);
  });

  it("leaves a list out when it is empty", async () => {
    const el = await mount("mc-issue-detail", { model: { ...model, attempts: [], writes: [] } });
    expect(findAll(el, "ul")).toHaveLength(0);
  });
});
