import { describe, expect, it, vi } from "vitest";

const kept = vi.hoisted(() => ({ writes: [] as number[], open: [] as (() => void)[] }));
vi.mock("../../language-change.js", () => ({ announceArtChange: () => {} }));

const { DEFAULT_FIT, OwnPictureStore, setOwnPictureFit } = await import("./own-picture.js");

describe("setOwnPictureFit", () => {
  it("writes only the latest of the changes that come while one is being written", async () => {
    vi.spyOn(OwnPictureStore.prototype, "read").mockResolvedValue(null);
    vi.spyOn(OwnPictureStore.prototype, "setFit").mockImplementation((fit) => {
      kept.writes.push(fit.zoom);
      return new Promise((resolve) => kept.open.push(() => resolve(fit)));
    });
    const first = setOwnPictureFit({ ...DEFAULT_FIT, zoom: 2 });
    await vi.waitFor(() => expect(kept.open).toHaveLength(1));
    void setOwnPictureFit({ ...DEFAULT_FIT, zoom: 3 });
    const last = setOwnPictureFit({ ...DEFAULT_FIT, zoom: 4 });
    kept.open.shift()!();
    await vi.waitFor(() => expect(kept.open).toHaveLength(1));
    kept.open.shift()!();
    await Promise.all([first, last]);
    expect(kept.writes).toEqual([2, 4]);
  });
});
