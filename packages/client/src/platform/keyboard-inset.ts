/**
 * How much of the bottom of the screen the on-screen keyboard covers, in CSS px, from whichever source knows it.
 *
 * `index.html` asks for `interactive-widget=overlays-content` so typing never re-lays out the canvas (#537). Chrome on
 * Android honours that: neither the layout viewport nor the visual viewport shrinks, so `visualViewport` alone reports
 * no keyboard at all and the field the player is typing into sits hidden under it. The sources, in order of trust:
 *
 * 1. the Android app's own report (`native-keyboard.ts`: its WebView never shrinks either);
 * 2. the VirtualKeyboard API (`navigator.virtualKeyboard.boundingRect`, Chrome and Edge on Android), which is how an
 *    overlaying keyboard says where it is;
 * 3. the visual viewport (iOS Safari ignores the meta and shrinks it).
 *
 * `view/room-chat-keyboard.ts#coveredHeight` picks among them. This store is the one place that listens: a screen or a
 * controller subscribes with `onKeyboardInset`, and the number is also published as `--mc-kbd-inset` on the root.
 */
import { coveredHeight } from "../view/room-chat-keyboard.js";
import { nativeKeyboardHeight, onNativeKeyboard } from "./native-keyboard.js";

/** The slice of `navigator.virtualKeyboard` this reads. */
export interface VirtualKeyboardLike extends EventTarget {
  overlaysContent: boolean;
  readonly boundingRect: { readonly height: number };
}

/** The slice of the browser this reads, so a test can stand in for it. */
export interface KeyboardEnvironment {
  readonly innerHeight: number;
  readonly visualViewport: (EventTarget & { readonly height: number; readonly offsetTop: number }) | null;
  readonly virtualKeyboard: VirtualKeyboardLike | null;
  /** Called with the new inset (CSS px) whenever it changes. */
  readonly publish?: (px: number) => void;
}

/** The browser this page runs in. */
export function browserKeyboardEnvironment(): KeyboardEnvironment {
  const nav = globalThis.navigator as (Navigator & { virtualKeyboard?: VirtualKeyboardLike }) | undefined;
  return {
    get innerHeight() {
      return globalThis.innerHeight;
    },
    visualViewport: globalThis.visualViewport ?? null,
    virtualKeyboard: nav?.virtualKeyboard ?? null,
    publish: (px) => globalThis.document?.documentElement.style.setProperty("--mc-kbd-inset", `${px}px`),
  };
}

export interface KeyboardInset {
  /** The covered strip now (CSS px; 0 with the keyboard down). */
  current(): number;
  /** Calls `listener` with the strip whenever it changes. Returns the unsubscribe. */
  subscribe(listener: (px: number) => void): () => void;
}

/** One store over `env`: its sources are listened to only while something subscribes. */
export function createKeyboardInset(env: KeyboardEnvironment): KeyboardInset {
  const listeners = new Set<(px: number) => void>();
  let last = 0;
  let detach: (() => void) | null = null;

  const read = (): number => {
    const viewport = env.visualViewport;
    return coveredHeight({
      native: nativeKeyboardHeight(),
      virtual: env.virtualKeyboard ? env.virtualKeyboard.boundingRect.height : null,
      viewport: viewport
        ? { layoutHeight: env.innerHeight, visibleHeight: viewport.height, offsetTop: viewport.offsetTop }
        : null,
    });
  };
  const update = (): void => {
    const next = read();
    if (next === last) return;
    last = next;
    env.publish?.(next);
    for (const listener of [...listeners]) listener(next);
  };
  const attach = (): void => {
    const { visualViewport, virtualKeyboard } = env;
    // Asked for in the meta already; the API only reports geometry for a page that says it draws under the keyboard.
    if (virtualKeyboard) virtualKeyboard.overlaysContent = true;
    visualViewport?.addEventListener("resize", update);
    visualViewport?.addEventListener("scroll", update);
    virtualKeyboard?.addEventListener("geometrychange", update);
    const offNative = onNativeKeyboard(update);
    detach = () => {
      visualViewport?.removeEventListener("resize", update);
      visualViewport?.removeEventListener("scroll", update);
      virtualKeyboard?.removeEventListener("geometrychange", update);
      offNative();
    };
    // The keyboard may already be up (the app reported before this screen opened).
    update();
  };

  return {
    current: () => (detach ? last : read()),
    subscribe(listener) {
      listeners.add(listener);
      if (!detach) attach();
      return () => {
        listeners.delete(listener);
        if (listeners.size === 0 && detach) {
          detach();
          detach = null;
        }
      };
    },
  };
}

let shared: KeyboardInset | null = null;

/** The app's one store, over the real browser. */
export function keyboardInset(): KeyboardInset {
  shared ??= createKeyboardInset(browserKeyboardEnvironment());
  return shared;
}
