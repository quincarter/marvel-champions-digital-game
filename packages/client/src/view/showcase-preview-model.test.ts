import { describe, expect, test } from "vitest";
import { showcasePreviewOf, type ShowcaseState } from "./showcase-preview-model.js";

const state: ShowcaseState = {
  open: true,
  busy: false,
  src: "blob:picture",
  usage: false,
  phone: false,
  marks: 0,
  failed: false,
  holding: false,
  status: "",
  tone: "",
};

describe("the Showcase preview's model (#1556)", () => {
  test("nothing while it is shut", () => {
    expect(showcasePreviewOf(undefined, "Justice")).toBeNull();
    expect(showcasePreviewOf({ ...state, open: false }, "Justice")).toBeNull();
  });

  test("a computer saves and copies; a phone shares", () => {
    expect(showcasePreviewOf(state, "Justice")!.buttons.map((button) => button.id)).toEqual(["save", "copy"]);
    expect(showcasePreviewOf({ ...state, phone: true }, "Justice")!.buttons.map((button) => button.id)).toEqual([
      "share",
    ]);
  });

  test("the usage switch says its state in words, and the picture is named by the deck", () => {
    const off = showcasePreviewOf(state, "Justice")!;
    expect(off.usage).toMatchObject({ on: false, state: "OFF", title: "Show usage" });
    expect(showcasePreviewOf({ ...state, usage: true }, "Justice")!.usage).toMatchObject({ on: true, state: "ON" });
    expect(off.alt).toContain("Justice");
    expect(off.src).toBe("blob:picture");
    expect(showcasePreviewOf({ ...state, usage: true, marks: 5 }, "Justice")!.marks).toBe(5);
  });

  test("a picture that could not be made says so and offers Try again; a Copy in flight holds it", () => {
    const failed = showcasePreviewOf({ ...state, src: "", failed: true, holding: true }, "Justice")!;
    expect(failed).toMatchObject({
      failed: true,
      failedLabel: "Couldn't make the picture.",
      retryLabel: "Try again",
      holding: true,
    });
  });
});
