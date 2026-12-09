/**
 * No browser context menu in the native apps (#1351). A packaged app's webview still answers a right-click (or a long
 * press) with the browser's own menu, offering Back, Refresh, Save as and Print, none of which belong in a game. The
 * table already keeps it away (`main.ts` and `dom/ui-layer.ts`, since right-click there is Inspect), but the routed Lit
 * pages over it, the lobby and the room among them, did not.
 *
 * A text field keeps its menu, for Cut, Copy and Paste. The listener only cancels the browser's default and never
 * stops the event, so a page's own right-click handling (a card's Inspect) still runs. On the web the browser's menu
 * stays wherever the table does not take the right-click.
 */
import { detectPlatform, isNativeShell, type Platform } from "./platform.js";

/** Whether the event's target, through any shadow roots, is somewhere text is typed. */
export function inTextField(path: readonly EventTarget[]): boolean {
  for (const target of path) {
    const element = target as Partial<HTMLElement> & { readonly tagName?: string; readonly type?: string };
    const tag = element.tagName?.toLowerCase();
    if (tag === "textarea") return true;
    if (tag === "input") return !NON_TEXT_INPUTS.has((element.type ?? "text").toLowerCase());
    if (element.isContentEditable === true) return true;
  }
  return false;
}

const NON_TEXT_INPUTS = new Set(["button", "checkbox", "color", "file", "image", "radio", "range", "reset", "submit"]);

/** Turns the browser's context menu off for the whole page in a native shell; does nothing on the web. */
export function installNativeContextMenuBlock(
  target: Pick<Window, "addEventListener"> = window,
  platform: Platform = detectPlatform(),
): boolean {
  if (!isNativeShell(platform)) return false;
  target.addEventListener(
    "contextmenu",
    (event) => {
      if (!inTextField(event.composedPath())) event.preventDefault();
    },
    { capture: true },
  );
  return true;
}
