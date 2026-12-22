import { describe, expect, it } from "vitest";
import { loadMediaStore, mediaStoreNow, setMediaStoreForTests } from "./media-store-loader.js";

describe("media store loader", () => {
  it("never loads the store on the web", async () => {
    setMediaStoreForTests(null);
    expect(await loadMediaStore("web")).toBeNull();
    expect(mediaStoreNow()).toBeNull();
  });

  it("answers null off the web when the app has no downloader", async () => {
    setMediaStoreForTests(null);
    // Under Vitest there is no native bridge, so the store loads but is not available.
    expect(await loadMediaStore("windows")).toBeNull();
  });
});
