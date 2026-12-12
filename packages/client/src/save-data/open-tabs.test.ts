import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, test, vi } from "vitest";
import { isGamePage, openGamePages } from "./open-tabs.js";

const AT = "https://game.example";

/** The real worker script, over a browser with these pages open, as `navigator.serviceWorker` has it. */
function containerWith(urls: () => readonly { url: string; frameType?: string }[], answers = true) {
  const on = new Map<string, (event: unknown) => void>();
  const matchAll = vi.fn(async (_: unknown) => urls());
  const self = {
    skipWaiting: () => undefined,
    clients: { matchAll },
    addEventListener: (type: string, listener: (event: unknown) => void) => void on.set(type, listener),
  };
  runInNewContext(readFileSync(new URL("../../public/session-tabs.js", import.meta.url), "utf8"), { self });
  const worker = Object.assign(new EventTarget(), {
    state: "installing",
    postMessage: (data: unknown, ports: readonly MessagePort[]) => {
      if (answers) on.get("message")!({ data, ports, waitUntil: () => undefined });
    },
  });
  setTimeout(() => {
    worker.state = "activated";
    worker.dispatchEvent(new Event("statechange"));
  }, 5);
  const register = vi.fn(async () => ({ installing: worker, waiting: null, active: null }));
  return { container: { register } as unknown as ServiceWorkerContainer, register, matchAll };
}

describe("openGamePages", () => {
  test("counts the pages that have the game, whatever version, and not the others of this origin", async () => {
    const pages = [
      { url: `${AT}/`, frameType: "top-level" },
      { url: `${AT}/decks?x=1`, frameType: "top-level" },
      { url: `${AT}/index.html`, frameType: "top-level" },
      { url: "about:blank", frameType: "nested" },
      { url: `${AT}/chat-popout.html#a`, frameType: "auxiliary" },
      { url: `${AT}/releases/v0.45.0/`, frameType: "top-level" },
    ];
    const { container, register, matchAll } = containerWith(() => pages);
    expect(await openGamePages(container)).toBe(3);
    // It stands in the way of nothing: no page is in its scope. And it sees the pages it does not control.
    expect(register).toHaveBeenCalledWith("/session-tabs.js", { scope: "/session-tabs/" });
    expect(matchAll).toHaveBeenCalledWith({ includeUncontrolled: true, type: "window" });
  });

  test("null where nothing can tell: no service workers, one refused, or one that does not answer", async () => {
    expect(await openGamePages(undefined)).toBeNull();
    const refused = { register: () => Promise.reject(new Error("SecurityError")) } as unknown as ServiceWorkerContainer;
    expect(await openGamePages(refused)).toBeNull();
    expect(await openGamePages(containerWith(() => [], false).container, 40)).toBeNull();
  });

  test("the game's side pages are told by their address, with the .html the live site drops or without", () => {
    const others = ["/sync-info.html", "/sync-info?x=1", "/chat-popout", "/releases", "/releases/v1.6.0/index.html"];
    for (const path of [...others, "/card-art-es/01001.webp", "/assets/a.js"]) {
      expect([path, isGamePage(AT + path)]).toEqual([path, false]);
    }
    for (const path of ["/", "/index.html", "/table", "/decks", "/online/ABC123"]) {
      expect([path, isGamePage(AT + path)]).toEqual([path, true]);
    }
  });
});
