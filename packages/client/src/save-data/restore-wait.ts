/**
 * What a starting page shows while it restores save data, or while an import in another tab keeps it waiting
 * (`session-gate.ts`): one line in place of the first-load loader's own (`index.html`), and buttons where the player has a
 * choice. Plain DOM: it runs before the game opens anything, the settings included, so the language is the one the loader
 * picked.
 */
import { APP_LANGUAGES, t, type MessageKey } from "../i18n/translate.js";
import { BOOT_LOADER_ID } from "../ui/boot-loader.js";
import type { RestoreWait } from "./session-gate.js";

const WAITS = {
  here: "saveData.restoringHere",
  elsewhere: "saveData.restoringElsewhere",
  unfinished: "saveData.restoreUnknown",
} as const satisfies Readonly<Record<Parameters<RestoreWait["show"]>[0], MessageKey>>;

interface WaitingWindow {
  __mcBoot?: { holding?: boolean };
}

export function bootRestoreWait(doc: Document = document): RestoreWait {
  let line: HTMLElement | null = null;
  let before: Element | null = null;
  let buttons: HTMLButtonElement[] = [];
  let shown = "";
  /** What each button does now. One that stays as it is may belong to a later question than the one it was drawn for. */
  let presses: readonly (() => void)[] = [];
  // The start-up watchdog (`index.html`) does not count this wait as a failed start.
  const hold = (holding: boolean): void => {
    const boot = (doc.defaultView as WaitingWindow | null)?.__mcBoot;
    if (boot) boot.holding = holding;
  };
  /** The line and its buttons; false where there is no loader to draw them in. */
  const draw = (text: MessageKey, ...choices: readonly (readonly [MessageKey, () => void])[]): boolean => {
    const loader = doc.getElementById(BOOT_LOADER_ID);
    if (!loader) return false;
    // Asked again and again while it waits: a screen reader hears a line once, and a button keeps its focus.
    const asked = [text, ...choices.map(([label]) => label)].join();
    presses = choices.map(([, press]) => press);
    if (line && asked === shown) return true;
    shown = asked;
    const lang = APP_LANGUAGES.find((one) => one === loader.lang) ?? "en";
    if (!line) {
      hold(true);
      // A new element: the loader's script goes on changing the one it knows.
      line = doc.createElement("p");
      line.className = "mc-boot-line";
      line.setAttribute("role", "status");
      before = loader.querySelector(".mc-boot-line");
      if (before) before.replaceWith(line);
      else loader.append(line);
    }
    const said = t(text, undefined, lang);
    if (line.textContent !== said) line.textContent = said;
    for (const button of buttons) button.remove();
    buttons = choices.map(([label], index) => {
      const button = doc.createElement("button");
      button.type = "button";
      button.textContent = t(label, undefined, lang);
      // The loader takes no presses; this does.
      button.style.cssText = "pointer-events:auto;min-height:44px;padding:10px 20px;font:inherit";
      button.addEventListener("click", () => presses[index]?.());
      loader.append(button);
      return button;
    });
    return true;
  };
  return {
    show(where, reload) {
      const text = WAITS[where];
      if (reload) draw(text, ["title.savesStuckReload", reload]);
      else draw(text);
    },
    ask: () =>
      new Promise((resolve) => {
        const drawn = draw(
          "saveData.importUnfinished",
          ["saveData.mods.retry", () => resolve(true)],
          ["saveData.importUnfinished.start", () => resolve(false)],
        );
        // Nowhere to ask: the game starts, and says it there.
        if (!drawn) resolve(false);
      }),
    hide() {
      if (!line) return;
      hold(false);
      for (const button of buttons) button.remove();
      if (before) line.replaceWith(before);
      else line.remove();
      line = before = null;
      buttons = [];
    },
  };
}
