import { IDBFactory, IDBObjectStore } from "fake-indexeddb";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_FIT, OwnPictureStore } from "./own-picture.js";

const picture = { blob: new Blob(["webp"], { type: "image/webp" }), width: 20, height: 10 };
const decodes = async () => ({ picture });
const file = new Blob(["file"]);

afterEach(() => void vi.restoreAllMocks());

describe("the player's own picture", () => {
  it("is kept, replaced and removed", async () => {
    const store = new OwnPictureStore(new IDBFactory(), decodes);
    await store.save(file, 1);
    await store.save(file, 2);
    expect(await store.read()).toMatchObject({ version: 2, width: 20 });
    await store.remove();
    expect(await store.read()).toBeNull();
  });

  it("keeps the fit with the picture, and starts a new picture on the default", async () => {
    const store = new OwnPictureStore(new IDBFactory(), decodes);
    expect(await store.setFit(DEFAULT_FIT)).toBeNull();
    await store.save(file, 1);
    await store.setFit({ focus: { x: 2, y: 0 }, zoom: 9, darken: 0.5 });
    expect((await store.read())?.fit).toEqual({ focus: { x: 1, y: 0 }, zoom: 4, darken: 0.5 });
    await store.save(file, 2);
    expect((await store.read())?.fit).toEqual(DEFAULT_FIT);
  });

  it("reads a damaged record as no picture", async () => {
    const damaged = async () => ({ picture: { ...picture, blob: "gone" as unknown as Blob } });
    const store = new OwnPictureStore(new IDBFactory(), damaged);
    await store.save(file, 1);
    expect(await store.read()).toBeNull();
  });

  it("says a huge picture that will not decode is too large", async () => {
    const png = new DataView(new ArrayBuffer(24));
    png.setUint32(0, 0x89504e47);
    png.setUint32(16, 20_000);
    png.setUint32(20, 20_000);
    const store = new OwnPictureStore(new IDBFactory(), async () => ({ picture: null }));
    await expect(store.save(new Blob([png.buffer]))).rejects.toMatchObject({ reason: "too-large" });
  });

  it("refuses a file that is no picture and keeps the one it had", async () => {
    const factory = new IDBFactory();
    await new OwnPictureStore(factory, decodes).save(file, 1);
    const store = new OwnPictureStore(factory, async () => ({ picture: null }));
    await expect(store.save(file)).rejects.toMatchObject({ reason: "not-a-picture" });
    expect(await store.read()).toMatchObject({ version: 1 });
  });

  it("says when storage is full", async () => {
    vi.spyOn(IDBObjectStore.prototype, "put").mockImplementation(() => {
      throw new DOMException("full", "QuotaExceededError");
    });
    const store = new OwnPictureStore(new IDBFactory(), decodes);
    await expect(store.save(file)).rejects.toMatchObject({ reason: "storage-full" });
  });

  it("reads as no picture where the database cannot be used", async () => {
    const refuses = {
      open: () => {
        throw new DOMException("private browsing", "SecurityError");
      },
    } as unknown as IDBFactory;
    for (const factory of [null, refuses]) {
      const store = new OwnPictureStore(factory, decodes);
      expect(await store.read()).toBeNull();
      await expect(store.save(file)).rejects.toMatchObject({ reason: "unavailable" });
    }
  });
});
