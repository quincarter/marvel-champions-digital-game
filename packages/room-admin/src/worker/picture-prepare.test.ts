import { type DrawnPicture, PICK_BYTES, PictureRefused, preparePicture } from "./picture-prepare.js";

function png(width: number, height: number): Uint8Array {
  const bytes = new Uint8Array(33);
  const view = new DataView(bytes.buffer);
  bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  view.setUint32(8, 13);
  bytes.set([0x49, 0x48, 0x44, 0x52], 12);
  view.setUint32(16, width);
  view.setUint32(20, height);
  return bytes;
}

const file = (width: number, height: number) => new Blob([png(width, height) as BlobPart], { type: "image/png" });

/** A drawing that makes blobs of the sizes it is told, and notes what it was asked. */
function drawing(width: number, height: number, sizes: number[] = [10], over: Partial<DrawnPicture> = {}) {
  const asked: [number, number, string, number][] = [];
  let closed = 0;
  let tries = 0;
  return {
    asked,
    closed: () => closed,
    open: async (): Promise<DrawnPicture> => ({
      width,
      height,
      transparent: () => false,
      encode: async (w, h, type, quality) => {
        asked.push([w, h, type, quality]);
        const size = sizes[Math.min(tries++, sizes.length - 1)]!;
        return new Blob([new Uint8Array(size)], { type });
      },
      close: () => void (closed += 1),
      ...over,
    }),
  };
}

const problem = async (promise: Promise<unknown>) => {
  try {
    await promise;
  } catch (error) {
    return error instanceof PictureRefused ? error.problem : String(error);
  }
  return null;
};

describe("preparePicture", () => {
  it("fits a logo in 512 by 512 and a background in 1920 by 1080, keeping proportions", async () => {
    const logo = drawing(2000, 1000);
    await preparePicture("logo", file(2000, 1000), logo);
    expect(logo.asked[0]!.slice(0, 2)).toEqual([512, 256]);
    const background = drawing(4000, 3000);
    await preparePicture("background", file(4000, 3000), background);
    expect(background.asked[0]!.slice(0, 2)).toEqual([1440, 1080]);
  });

  it("never enlarges, and uses the drawn size, which is turned for a sideways photo", async () => {
    const small = drawing(300, 200);
    await preparePicture("logo", file(300, 200), small);
    expect(small.asked[0]!.slice(0, 2)).toEqual([300, 200]);
    const turned = drawing(3000, 4000);
    await preparePicture("background", file(4000, 3000), turned);
    expect(turned.asked[0]!.slice(0, 2)).toEqual([810, 1080]);
  });

  it("makes JPEG of what is opaque and WebP of what has holes, and closes the picture", async () => {
    const opaque = drawing(100, 100);
    expect((await preparePicture("background", file(100, 100), opaque)).type).toBe("image/jpeg");
    expect(opaque.closed()).toBe(1);
    const holes = drawing(100, 100, [10], { transparent: () => true });
    expect((await preparePicture("logo", file(100, 100), holes)).type).toBe("image/webp");
  });

  it("tries smaller until it is under the limit, and says so when it never is", async () => {
    const over = 2 * 1024 * 1024;
    const steps = drawing(1000, 1000, [over, 500]);
    const done = await preparePicture("logo", file(1000, 1000), steps);
    expect(done.bytes).toHaveLength(500);
    expect(steps.asked.map(([, , , quality]) => quality)).toEqual([0.9, 0.75]);
    expect(await problem(preparePicture("logo", file(1000, 1000), drawing(1000, 1000, [over])))).toBe(
      "still-too-large",
    );
  });

  it("takes the PNG a browser makes when it can't make the type asked for, if small enough", async () => {
    const safari = drawing(100, 100, [10], { transparent: () => true });
    const open = safari.open;
    safari.open = async () => ({
      ...(await open()),
      encode: async () => new Blob([new Uint8Array(10)], { type: "image/png" }),
    });
    expect((await preparePicture("logo", file(100, 100), safari)).type).toBe("image/png");
  });

  it("refuses what is not a picture, too heavy, too many pixels, or can't be read, before or without drawing", async () => {
    const never = drawing(1, 1);
    expect(await problem(preparePicture("logo", new Blob(["hello"]), never))).toBe("not-picture");
    expect(await problem(preparePicture("logo", new Blob([new Uint8Array(PICK_BYTES + 1)]), never))).toBe("too-big");
    expect(await problem(preparePicture("logo", file(9000, 9000), never))).toBe("too-big");
    const broken = { open: async () => Promise.reject(new Error("decode")) };
    expect(await problem(preparePicture("logo", file(10, 10), broken))).toBe("unreadable");
    const old = { open: async () => Promise.reject(new PictureRefused("unsupported")) };
    expect(await problem(preparePicture("logo", file(10, 10), old))).toBe("unsupported");
  });
});
