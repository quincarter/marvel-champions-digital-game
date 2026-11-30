// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { find, findAll, mount, wordsOf } from "../../test-support.js";
import type { RunEvent, RunIssueCardModel } from "../../run.types.js";
import "../mc-run-issue.js";

afterEach(() => document.body.replaceChildren());

const crop = { file: "02", width: 1000, height: 500, rect: { x: 0, y: 0, w: 500, h: 500 }, beats: [] };

const card = (over: Partial<RunIssueCardModel>): RunIssueCardModel => ({
  nodeId: "crossbones",
  status: "finished",
  kicker: "#1 · CROSSBONES",
  title: "Cold Open",
  blurb: null,
  teaser: null,
  progress: null,
  result: "Won · 2nd try",
  art: { kind: "villain", picture: null, gray: true },
  sealedWord: "Sealed",
  readLabel: "Read ▸",
  readName: "Read issue 1 in the reader",
  openName: "Issue 1 details",
  ...over,
});

describe("mc-run-issue", () => {
  it("makes a finished issue one press that opens it, with the result in its footer", async () => {
    const el = await mount("mc-run-issue", { model: card({}) });
    expect(wordsOf(el)).toContain("Won · 2nd try");
    expect(findAll(el, "[data-stop]").map((node) => node.getAttribute("data-stop"))).toEqual(["issue:crossbones"]);
    const seen: RunEvent[] = [];
    el.addEventListener("mc-run", (e) => seen.push((e as CustomEvent<RunEvent>).detail));
    find(el, "[data-stop='issue:crossbones']")!.click();
    expect(seen).toEqual([{ type: "open", nodeId: "crossbones" }]);
  });

  it("adds a READ chip to a finished page-based issue, a separate press from the card", async () => {
    const el = await mount("mc-run-issue", {
      model: card({ art: { kind: "page", src: "p.jpg", crop, pixelSrc: null } }),
    });
    expect(
      findAll(el, "[data-stop]")
        .map((node) => node.getAttribute("data-stop"))
        .sort(),
    ).toEqual(["issue:crossbones", "read:crossbones"]);
    const seen: RunEvent[] = [];
    el.addEventListener("mc-run", (e) => seen.push((e as CustomEvent<RunEvent>).detail));
    find(el, "[data-stop='read:crossbones']")!.click();
    expect(seen).toEqual([{ type: "read", nodeId: "crossbones" }]);
  });

  it("shows a sealed page only as pixels under SEALED, and none before the bake is ready; it has no stop", async () => {
    const sealed = card({
      status: "sealed",
      kicker: "#3 · SEALED",
      title: "",
      result: null,
      art: { kind: "page", src: "p.jpg", crop, pixelSrc: null },
    });
    const waiting = await mount("mc-run-issue", { model: sealed });
    expect(find(waiting, "img")).toBeNull();
    expect(find(waiting, "mc-page-crop")).toBeNull();
    expect(wordsOf(waiting)).toContain("SEALED");
    const ready = await mount("mc-run-issue", {
      model: { ...sealed, art: { kind: "page", src: "p.jpg", crop, pixelSrc: "data:image/png;base64,AA" } },
    });
    expect(find(ready, "img.pixels")).not.toBeNull();
    expect(find(ready, "mc-page-crop")).toBeNull();
    expect(findAll(ready, "[data-stop]")).toHaveLength(0);
  });

  it("shows a question mark for a sealed issue with no page, and the teaser for the current one", async () => {
    const mark = await mount("mc-run-issue", {
      model: card({ status: "sealed", kicker: "#4 · SEALED", title: "", result: null, art: { kind: "mark" } }),
    });
    expect(wordsOf(mark)).toContain("?");
    const current = await mount("mc-run-issue", {
      model: card({ status: "current", teaser: "Come and get it.", result: null, blurb: "A pitch." }),
    });
    expect(wordsOf(current)).toContain("Come and get it.");
    expect(wordsOf(current)).toContain("A pitch.");
  });
});
