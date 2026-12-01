/**
 * The room lobby page's focus handlers: what the old scene route carried (B leaves the room, Start is the primary stop, LB / RB
 * step the tabs, the right stick and Page Up / Down scroll the list the focus is in), now the `FocusService`'s. The stops
 * themselves are read off the page by `scenes/room-lobby/lobby-stops.ts`. A field with the caret keeps the keys, and Escape or
 * B takes the caret out first: the service does both.
 */
import { deepActiveElement } from "../../../dom/element-stops.js";
import { SCENES } from "../../../scenes/keys.js";
import type { FocusHandlers } from "../../../services/focus/focus-service.js";
import { appRouter } from "../../../router/app-router.js";
import { pageInputOwnedElsewhere } from "../../../services/input-owner.js";
import type { ScreenHost } from "../../../services/screen-host.js";
import { isTextEntry } from "../../../view/keyboard-intent.js";

/** The least a Page Up / Down moves the list (px), and its share of the screen's height. */
const PAGE_MIN = 80;
const PAGE_SHARE = 0.6;

export interface LobbyFocusHooks {
  readonly host: ScreenHost;
  /** Leave the room (a host confirms first). */
  readonly leave: () => void;
  /** The host's Start is on screen. */
  readonly hasStart: () => boolean;
  readonly stepTab: (direction: 1 | -1) => void;
  /** Scrolls the list the focus is in. */
  readonly scrollList: (pixels: number) => void;
  /** The page's height, for a Page Up / Down. */
  readonly height: () => number;
}

export function lobbyFocusHandlers(order: readonly string[], hooks: LobbyFocusHooks): FocusHandlers {
  const { host } = hooks;
  return {
    order,
    onCancel: hooks.leave,
    primary: () => (hooks.hasStart() ? "start" : null),
    // LB / RB step through the tabs; the right stick and Page Up / Down scroll the list the focus is in.
    onTab: hooks.stepTab,
    onScroll: (_dx, dy) => {
      if (!isTextEntry(deepActiveElement())) hooks.scrollList(dy);
    },
    onPage: (direction) => hooks.scrollList(direction * Math.max(PAGE_MIN, hooks.height() * PAGE_SHARE)),
    blocked: () =>
      pageInputOwnedElsewhere({
        runningKeys: host.runningKeys(),
        screenKey: appRouter().current.scene,
        listHeld: (host.getScene(SCENES.achievementToast) as { listHeld?: boolean } | null)?.listHeld === true,
      }),
  };
}
