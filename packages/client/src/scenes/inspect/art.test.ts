import { describe, expect, it, vi } from "vitest";
import { PictureLeases } from "../../dom/picture-leases.js";
import { ScanSizes, scanPictureOf, type ImageProbe } from "./art.js";

describe("scanPictureOf", () => {
  it("hands the page the scan's URL, with what to say if it does not load", () => {
    const leases = new PictureLeases();
    leases.begin();
    expect(scanPictureOf(leases, { key: "card-01001a", url: "/art/01001a.webp" }, "no scan")).toEqual({
      src: "/art/01001a.webp",
      missing: "no scan",
    });
    leases.end();
    leases.dispose();
  });

  it("gives no picture for a card with no scan", () => {
    const leases = new PictureLeases();
    leases.begin();
    expect(scanPictureOf(leases, null, "facedown")).toBeNull();
    leases.end();
    leases.dispose();
  });
});

describe("ScanSizes", () => {
  /** A probe the test answers by hand: each read waits in `pending` until its `done` is called. */
  const manual = (): {
    probe: ImageProbe;
    pending: Map<string, (size: { width: number; height: number } | null) => void>;
  } => {
    const pending = new Map<string, (size: { width: number; height: number } | null) => void>();
    return { probe: (src, done) => void pending.set(src, done), pending };
  };

  it("reads the scan's size from the image itself and redraws when it arrives, with no texture (#1148)", () => {
    const { probe, pending } = manual();
    const onSize = vi.fn();
    const sizes = new ScanSizes(onSize, probe);
    expect(sizes.sizeOf("/art/scheme.webp")).toBeNull();
    pending.get("/art/scheme.webp")!({ width: 1050, height: 750 });
    expect(onSize).toHaveBeenCalledTimes(1);
    expect(sizes.sizeOf("/art/scheme.webp")).toEqual({ width: 1050, height: 750 });
    expect(pending.size).toBe(1);
  });

  it("lays out by a texture's size meanwhile, and does not redraw for the same answer", () => {
    const { probe, pending } = manual();
    const onSize = vi.fn();
    const sizes = new ScanSizes(onSize, probe);
    expect(sizes.sizeOf("/art/a.webp", { width: 750, height: 1050 })).toEqual({ width: 750, height: 1050 });
    pending.get("/art/a.webp")!({ width: 750, height: 1050 });
    expect(onSize).not.toHaveBeenCalled();
  });

  it("redraws when the image's own shape is not the texture hint's", () => {
    const { probe, pending } = manual();
    const onSize = vi.fn();
    const sizes = new ScanSizes(onSize, probe);
    expect(sizes.sizeOf("/art/b.webp", { width: 750, height: 1050 })).toEqual({ width: 750, height: 1050 });
    pending.get("/art/b.webp")!({ width: 1050, height: 750 });
    expect(onSize).toHaveBeenCalledTimes(1);
    expect(sizes.sizeOf("/art/b.webp", { width: 750, height: 1050 })).toEqual({ width: 1050, height: 750 });
  });

  it("asks once per image, keeps the card shape for one that fails, and stays quiet once disposed", () => {
    const { probe, pending } = manual();
    const onSize = vi.fn();
    const sizes = new ScanSizes(onSize, probe);
    sizes.sizeOf("/art/broken.webp");
    sizes.sizeOf("/art/broken.webp");
    pending.get("/art/broken.webp")!(null);
    expect(sizes.sizeOf("/art/broken.webp")).toBeNull();
    expect(pending.size).toBe(1);
    sizes.sizeOf("/art/late.webp");
    sizes.dispose();
    pending.get("/art/late.webp")!({ width: 1, height: 1 });
    expect(onSize).not.toHaveBeenCalled();
  });

  it("gives the hint alone when there is no picture", () => {
    const sizes = new ScanSizes(
      () => undefined,
      () => undefined,
    );
    expect(sizes.sizeOf(null, null)).toBeNull();
  });
});
