/**
 * The chrome toasts up now (`@mc/ui` `mc-toast`, drawn by the chrome layer, `dom/chrome-layer.ts`). Each toast scene
 * (`scenes/achievement-toast.ts`, `pad-toast.ts`, `room-toast.ts`, `backfill-toast.ts`, `power-saving-notice.ts`,
 * `sync-prompt.ts`, `sync-setup-prompt.ts` and the music button's "Now playing") keeps its own timing, placement and
 * input, and publishes what it shows here, frame by frame while it moves; nothing here paints. A press on a toast comes
 * back to the scene that published it, through the handler it registered.
 */
import type { ChromeToast } from "@mc/ui";

/** What a scene does with a press on one of its toasts: the toast's key and the action (`tap`, `dismiss`, ...). */
export type ToastHandler = (key: string, action: string) => void;

interface Source {
  toasts: readonly ChromeToast[];
  handler: ToastHandler | null;
  /** The toasts as text, so a frame that changes nothing says nothing. */
  json: string;
}

/** In the order the sources first published: a source's toasts stay where they were while it shows others. */
const sources = new Map<string, Source>();
const listeners = new Set<() => void>();

const notify = (): void => {
  for (const listener of [...listeners]) listener();
};

/** Publishes the toasts `source` shows now (none: it shows nothing). `handler` takes the presses on them. */
export function setToasts(source: string, toasts: readonly ChromeToast[], handler?: ToastHandler): void {
  const was = sources.get(source);
  if (toasts.length === 0 && (!was || was.toasts.length === 0)) return;
  const json = JSON.stringify(toasts);
  if (was && was.json === json) {
    if (handler) was.handler = handler;
    return;
  }
  sources.set(source, { toasts, handler: handler ?? was?.handler ?? null, json });
  notify();
}

/** Every toast up, bottom first. */
export function allToasts(): readonly ChromeToast[] {
  return [...sources.values()].flatMap((source) => source.toasts);
}

/** Hands a press on the toast `key` to the scene that published it. */
export function pressToast(key: string, action: string): void {
  for (const source of sources.values()) {
    if (source.toasts.some((toast) => toast.key === key)) {
      source.handler?.(key, action);
      return;
    }
  }
}

/** Calls `listener` whenever the toasts change; returns the function that stops listening. */
export function onToastsChange(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
