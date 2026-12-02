import { describe, expect, it } from "vitest";
import { pageAndBufferOf } from "./display-diagnostics.js";

describe("pageAndBufferOf (#1112)", () => {
  it("names the page zoom and the real drawing buffer", () => {
    expect(pageAndBufferOf(1.1, { width: 1173, height: 2542 })).toBe(", page zoom 1.1, buffer 1173x2542");
    expect(pageAndBufferOf(1.23456, null)).toBe(", page zoom 1.235");
  });

  it("is empty when neither is known", () => {
    expect(pageAndBufferOf(undefined, null)).toBe("");
  });
});
