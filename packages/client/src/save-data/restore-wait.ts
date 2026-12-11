/**
 * What a starting page shows while it restores save data, or while an import in another tab keeps it waiting
 * (`session-gate.ts`): one line in place of the first-load loader's own (`index.html`), and a button to start anyway once the
 * other tab has been silent, or simply taken, too long. Plain DOM: it runs before the game opens anything, the settings
 * included, so the language is the one the loader picked.
 */
import { APP_LANGUAGES, t } from "../i18n/translate.js";
import { BOOT_LOADER_ID } from "../ui/boot-loader.js";
import type { RestoreWait } from "./session-gate.js";

interface WaitingWindow {
  __mcBoot?: { holding?: boolean };
}

export function bootRestoreWait(doc: Document = document): RestoreWait {
  let line: HTMLElement | null = null;
  let before: Element | null = null;
  let button: HTMLButtonElement | null = null;
  // The start-up watchdog (`index.html`) does not count this wait as a failed start.
  const hold = (holding: boolean): void => {
    const boot = (doc.defaultView as WaitingWindow | null)?.__mcBoot;
    if (boot) boot.holding = holding;
  };
  return {
    show(where, skip) {
      const loader = doc.getElementById(BOOT_LOADER_ID);
      if (!loader) return;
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
      const text = t(where === "here" ? "saveData.restoringHere" : "saveData.restoringElsewhere", undefined, lang);
      // Asked again and again while it waits: a screen reader hears a line once.
      if (line.textContent !== text) line.textContent = text;
      if (!skip) {
        button?.remove();
        button = null;
      } else if (!button) {
        button = doc.createElement("button");
        button.type = "button";
        button.textContent = t("saveData.restoringElsewhere.start", undefined, lang);
        // The loader takes no presses; this does.
        button.style.cssText = "pointer-events:auto;min-height:44px;padding:10px 20px;font:inherit";
        button.addEventListener("click", skip, { once: true });
        loader.append(button);
      }
    },
    hide() {
      if (!line) return;
      hold(false);
      button?.remove();
      if (before) line.replaceWith(before);
      else line.remove();
      line = button = before = null;
    },
  };
}
