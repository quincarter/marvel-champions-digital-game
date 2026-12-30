// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TABLE_LAYOUTS } from "../../table-layouts/index.js";
import { SHOWN_TABLES, fileOf, tableClips } from "./table-clips.js";

const root = document.createElement("div");
const say = (key: string): string => key;
let seen: (entries: { target: Element; isIntersecting: boolean }[]) => void;
let quiet = false;
const fetched = vi.fn<(address: string, options: RequestInit) => Promise<Response>>();

const frame = (): Element => root.querySelector(".table-clip")!;
const button = (): HTMLButtonElement => frame().querySelector("button")!;
const show = (isIntersecting: boolean): void => seen([{ target: frame(), isIntersecting }]);

beforeEach(() => {
  quiet = false;
  fetched.mockReset().mockImplementation(async () => new Response("clip"));
  vi.stubGlobal("fetch", fetched);
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: quiet && query.includes("reduced-motion"),
    addEventListener: () => {},
  }));
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(callback: typeof seen) {
        seen = callback;
      }
      observe(): void {}
      disconnect(): void {}
    },
  );
  vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue();
  vi.spyOn(HTMLMediaElement.prototype, "pause").mockReturnValue();
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("the landing page's tables", () => {
  it("are all of the game's in its own order, each with a picture and a clip for a wide and an upright screen in both languages", () => {
    expect(SHOWN_TABLES.map(({ id }) => id)).toEqual(TABLE_LAYOUTS.map(({ id }) => id));
    for (const { id } of SHOWN_TABLES)
      for (const shape of ["wide", "tall"] as const)
        for (const language of ["en", "es"] as const)
          for (const kind of ["webp", "mp4"] as const)
            expect(fileOf(id, shape, language, kind), `${id} ${shape} ${language} ${kind}`).toBeTruthy();
  });

  it("fetches a clip once, as it comes on screen, and stops it as it leaves", async () => {
    tableClips(root)(say, "en");
    expect(fetched).not.toHaveBeenCalled();
    show(true);
    await vi.waitFor(() => expect(HTMLMediaElement.prototype.play).toHaveBeenCalledTimes(1));
    vi.mocked(HTMLMediaElement.prototype.pause).mockClear();
    show(false);
    expect(HTMLMediaElement.prototype.pause).toHaveBeenCalled();
    show(true);
    await vi.waitFor(() => expect(HTMLMediaElement.prototype.play).toHaveBeenCalledTimes(2));
    expect(fetched).toHaveBeenCalledTimes(1);
  });

  it("fetches nothing with reduced motion until the visitor presses Play", async () => {
    quiet = true;
    tableClips(root)(say, "en");
    show(true);
    expect(button().getAttribute("aria-label")).toBe("tables.play");
    expect(fetched).not.toHaveBeenCalled();
    button().click();
    await vi.waitFor(() => expect(HTMLMediaElement.prototype.play).toHaveBeenCalledTimes(1));
  });

  it("offers Play when a clip can't be had, and asks for it again on the press", async () => {
    fetched.mockRejectedValueOnce(new TypeError("offline"));
    tableClips(root)(say, "en");
    show(true);
    await vi.waitFor(() => expect(button().getAttribute("aria-label")).toBe("tables.play"));
    button().click();
    await vi.waitFor(() => expect(HTMLMediaElement.prototype.play).toHaveBeenCalledTimes(1));
    expect(fetched).toHaveBeenCalledTimes(2);
  });

  it("lets a language switch drop a clip on its way without stopping the new one", async () => {
    fetched.mockImplementationOnce(
      (_address, { signal }) =>
        new Promise((_, reject) => signal!.addEventListener("abort", () => reject(signal!.reason as Error))),
    );
    const draw = tableClips(root);
    draw(say, "en");
    show(true);
    draw(say, "es");
    show(true);
    await vi.waitFor(() => expect(HTMLMediaElement.prototype.play).toHaveBeenCalledTimes(1));
    expect(button().getAttribute("aria-label")).toBe("tables.pause");
  });
});
