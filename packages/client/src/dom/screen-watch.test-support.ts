import { vi } from "vitest";

/** A `#mc-ui` host of a set layout size in the body, for a test of an element that watches its screen. */
export function fakeScreen(width: number, height: number, id = "mc-ui") {
  const observers = new Set<{ target: Element | null; run: () => void }>();
  vi.stubGlobal(
    "ResizeObserver",
    class {
      readonly #entry: { target: Element | null; run: () => void };
      constructor(run: () => void) {
        this.#entry = { target: null, run };
      }
      observe(target: Element): void {
        this.#entry.target = target;
        observers.add(this.#entry);
      }
      unobserve(): void {}
      disconnect(): void {
        observers.delete(this.#entry);
      }
    },
  );
  const host = document.createElement("div");
  host.id = id;
  const size = { width, height };
  Object.defineProperty(host, "clientWidth", { get: () => size.width });
  Object.defineProperty(host, "clientHeight", { get: () => size.height });
  document.body.append(host);
  const watching = () => [...observers].filter((o) => o.target === host);
  return {
    host,
    /** Lays the host out at a new size and tells its observers, as the browser would. */
    resize(nextWidth: number, nextHeight: number): void {
      Object.assign(size, { width: nextWidth, height: nextHeight });
      for (const observer of watching()) observer.run();
    },
    /** How many observers are on the host now: 0 once every element has let go. */
    watchers: (): number => watching().length,
  };
}
