import { afterEach, describe, expect, test, vi } from "vitest";
import { base64Of } from "../platform/android-save-file.js";
import { canSharePictures, sharePicture, sharesLikeAPhone } from "./picture-out.js";

describe("which devices share like a phone", () => {
  test("the desktop app never does, whatever its window", () => {
    expect(sharesLikeAPhone("tauri", true)).toBe(false);
  });
  test("the phone apps always do", () => {
    expect(sharesLikeAPhone("capacitor", false)).toBe(true);
  });
  test("a browser does when its main pointer is a finger, not by its width", () => {
    expect(sharesLikeAPhone("web", true)).toBe(true);
    expect(sharesLikeAPhone("web", false)).toBe(false);
  });
});

describe("the share sheet", () => {
  const file = new File(["png"], "deck-showcase.png", { type: "image/png" });
  const withShare = (share: () => Promise<void>): void => {
    vi.stubGlobal("navigator", { ...globalThis.navigator, share, canShare: () => true });
  };
  afterEach(() => vi.unstubAllGlobals());

  test("shared", async () => {
    withShare(() => Promise.resolve());
    expect(await sharePicture(file)).toBe("shared");
  });
  test("closed by the player", async () => {
    withShare(() => Promise.reject(new DOMException("closed", "AbortError")));
    expect(await sharePicture(file)).toBe("closed");
  });
  test("refused without a press it counts, so the caller saves instead", async () => {
    withShare(() => Promise.reject(new DOMException("no press", "NotAllowedError")));
    expect(await sharePicture(file)).toBe("refused");
  });
  test("a picture can be shared only where the sheet takes files", () => {
    withShare(() => Promise.resolve());
    expect(canSharePictures()).toBe(true);
    vi.stubGlobal("navigator", { ...globalThis.navigator, share: () => Promise.resolve(), canShare: () => false });
    expect(canSharePictures()).toBe(false);
    vi.stubGlobal("navigator", { ...globalThis.navigator, share: undefined, canShare: undefined });
    expect(canSharePictures()).toBe(false);
  });
  test("refused where the sheet takes no files", async () => {
    vi.stubGlobal("navigator", { ...globalThis.navigator, share: () => Promise.resolve(), canShare: () => false });
    expect(await sharePicture(file)).toBe("refused");
  });
});

test("base64 of a picture bigger than one chunk matches the whole", () => {
  const bytes = new Uint8Array(0x8000 * 2 + 17).map((_, i) => (i * 31) % 256);
  expect(base64Of(bytes)).toBe(Buffer.from(bytes).toString("base64"));
});
