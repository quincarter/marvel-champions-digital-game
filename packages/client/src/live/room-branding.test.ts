import { ROOM_PICTURE_BYTES } from "@mc/sync-worker/room-branding";
import { describe, expect, it, vi } from "vitest";
import { loadRoomBranding, type RoomBrandingDeps } from "./room-branding.js";

const LOGO = "a".repeat(32);
const BACKGROUND = "b".repeat(32);

/** The start of a PNG: its signature and IHDR, which is all `readRoomPicture` reads. */
function png(width: number, height: number, size = 40): Uint8Array<ArrayBuffer> {
  const bytes = new Uint8Array(new ArrayBuffer(size));
  const view = new DataView(bytes.buffer);
  view.setUint32(0, 0x89504e47);
  view.setUint32(4, 0x0d0a1a0a);
  bytes.set([0x49, 0x48, 0x44, 0x52], 12);
  view.setUint32(16, width);
  view.setUint32(20, height);
  return bytes;
}

const json = (value: unknown): Response => new Response(JSON.stringify(value));

function deps(routes: Record<string, () => Response | Promise<Response>>): RoomBrandingDeps & {
  readonly asked: string[];
} {
  const asked: string[] = [];
  return {
    asked,
    timeout: () => new AbortController().signal,
    fetch: vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      asked.push(url);
      const route = routes[url.replace("https://rooms.example.com", "")];
      if (!route) throw new TypeError("no route");
      return route();
    }) as unknown as typeof fetch,
  };
}

describe("loadRoomBranding", () => {
  it("reads the name and both pictures, each typed from its own bytes", async () => {
    const d = deps({
      "/health": () => json({ name: "Quin's rooms", branding: { logo: LOGO, background: BACKGROUND } }),
      [`/branding/logo/${LOGO}`]: () => new Response(png(64, 64), { headers: { "content-type": "text/html" } }),
      [`/branding/background/${BACKGROUND}`]: () => new Response(png(1920, 1080)),
    });
    const found = await loadRoomBranding("https://rooms.example.com", d);
    expect(found?.name).toBe("Quin's rooms");
    expect(found?.logo?.type).toBe("image/png");
    expect(found?.background?.type).toBe("image/png");
  });

  it("is nothing when the server has no branding, and asks for no picture", async () => {
    const d = deps({ "/health": () => json({ name: "Plain", branding: {} }) });
    expect(await loadRoomBranding("https://rooms.example.com", d)).toBeNull();
    expect(d.asked).toEqual(["https://rooms.example.com/health"]);
  });

  it("ignores ids that are not as the contract says", async () => {
    const d = deps({ "/health": () => json({ name: "x", branding: { logo: "../../etc", background: 5 } }) });
    expect(await loadRoomBranding("https://rooms.example.com", d)).toBeNull();
    expect(d.asked).toHaveLength(1);
  });

  it("keeps the picture that came when the other did not", async () => {
    const d = deps({
      "/health": () => json({ name: "Half", branding: { logo: LOGO, background: BACKGROUND } }),
      [`/branding/logo/${LOGO}`]: () => new Response(png(64, 64)),
      [`/branding/background/${BACKGROUND}`]: () => new Response("nope", { status: 404 }),
    });
    const found = await loadRoomBranding("https://rooms.example.com", d);
    expect(found?.logo).not.toBeNull();
    expect(found?.background).toBeNull();
  });

  it("drops a picture that is not a picture, one too large for its kind, and one with a side beyond the limit", async () => {
    const d = deps({
      "/health": () => json({ name: "Bad", branding: { logo: LOGO, background: BACKGROUND } }),
      [`/branding/logo/${LOGO}`]: () => new Response(new Uint8Array(100).fill(7)),
      [`/branding/background/${BACKGROUND}`]: () => new Response(png(5000, 100)),
    });
    expect(await loadRoomBranding("https://rooms.example.com", d)).toBeNull();
  });

  it("stops reading a picture past its cap, whatever the server says its size is", async () => {
    const big = new Uint8Array(ROOM_PICTURE_BYTES.logo + 10);
    big.set(png(10, 10, 40));
    const pulled = vi.fn();
    const stream = new ReadableStream<Uint8Array>({
      pull(controller) {
        pulled();
        controller.enqueue(big.subarray(0, 256 * 1024));
      },
    });
    const d = deps({
      "/health": () => json({ name: "Big", branding: { logo: LOGO } }),
      [`/branding/logo/${LOGO}`]: () => new Response(stream),
    });
    expect(await loadRoomBranding("https://rooms.example.com", d)).toBeNull();
    expect(pulled.mock.calls.length).toBeLessThan(12);
  });

  it("refuses a picture whose announced size is already over the cap", async () => {
    const d = deps({
      "/health": () => json({ name: "Big", branding: { logo: LOGO } }),
      [`/branding/logo/${LOGO}`]: () =>
        new Response(png(10, 10), { headers: { "content-length": String(ROOM_PICTURE_BYTES.logo + 1) } }),
    });
    expect(await loadRoomBranding("https://rooms.example.com", d)).toBeNull();
  });

  it("clips the name to a line of the length server names have", async () => {
    const d = deps({
      "/health": () => json({ name: `  ${"N".repeat(80)}\n\u0007tail`, branding: { logo: LOGO } }),
      [`/branding/logo/${LOGO}`]: () => new Response(png(8, 8)),
    });
    const found = await loadRoomBranding("https://rooms.example.com", d);
    expect(found?.name).toBe("N".repeat(40));
  });

  it("is nothing, never an error, when the server is down, answers badly or says something else", async () => {
    expect(await loadRoomBranding("https://rooms.example.com", deps({}))).toBeNull();
    expect(
      await loadRoomBranding(
        "https://rooms.example.com",
        deps({ "/health": () => new Response("x", { status: 500 }) }),
      ),
    ).toBeNull();
    expect(
      await loadRoomBranding("https://rooms.example.com", deps({ "/health": () => new Response("<html>") })),
    ).toBeNull();
    expect(
      await loadRoomBranding("https://rooms.example.com", deps({ "/health": () => new Response("x".repeat(20000)) })),
    ).toBeNull();
  });

  it("asks for each picture with its own cap, for a fetch that can stop reading there", async () => {
    const d = deps({
      "/health": () => json({ name: "x", branding: { logo: LOGO, background: BACKGROUND } }),
      [`/branding/logo/${LOGO}`]: () => new Response(png(8, 8)),
      [`/branding/background/${BACKGROUND}`]: () => new Response(png(8, 8)),
    });
    await loadRoomBranding("https://rooms.example.com", d);
    const caps = (d.fetch as unknown as { mock: { calls: [string, { maxBytes: number }][] } }).mock.calls.map(
      ([url, init]) => [url.split("/").slice(3, 5).join("/"), init.maxBytes],
    );
    expect(caps).toContainEqual(["branding/logo", ROOM_PICTURE_BYTES.logo]);
    expect(caps).toContainEqual(["branding/background", ROOM_PICTURE_BYTES.background]);
  });

  it("asks without credentials and with the time limit", async () => {
    const d = deps({ "/health": () => json({}) });
    const signal = new AbortController().signal;
    const timeout = vi.fn(() => signal);
    await loadRoomBranding("https://rooms.example.com", { ...d, timeout });
    expect(timeout).toHaveBeenCalledOnce();
    expect(d.fetch).toHaveBeenCalledWith("https://rooms.example.com/health", {
      signal,
      credentials: "omit",
      redirect: "error",
      maxBytes: 16 * 1024,
    });
  });
});
