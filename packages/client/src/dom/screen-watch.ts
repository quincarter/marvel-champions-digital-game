/**
 * What `matchMedia` is to the window, for the screen a Lit element is drawn in. Couch mode lays `#mc-outlet` and `#mc-ui`
 * out smaller than the window and scales them up, so the size a page has to fit is the host's, not the window's. Styles
 * ask with `@container mc-screen (...)`; this is the same question for the few elements that change their markup.
 *
 * The host is the nearest `#mc-outlet` or `#mc-ui` above the element, through shadow roots; outside both (the chat
 * pop-out) it is the window. Its layout size is read (`clientWidth` / `clientHeight`): a bounding rect would include the
 * scale. A host not laid out yet (0 by 0) reads as the window.
 */
export interface ScreenSize {
  readonly width: number;
  readonly height: number;
}

export interface ScreenWatch {
  /** Whether the screen passes the test now. */
  readonly matches: boolean;
  stop(): void;
}

const HOST_IDS: ReadonlySet<string> = new Set(["mc-outlet", "mc-ui"]);

function screenHostOf(element: Element): HTMLElement | null {
  let node: Node | null = element;
  while (node) {
    if (node instanceof HTMLElement && HOST_IDS.has(node.id)) return node;
    node = node instanceof ShadowRoot ? node.host : node.parentNode;
  }
  return null;
}

/** The layout size of `host`, or the window's outside a host and while the host is not laid out. */
function sizeOf(host: HTMLElement | null): ScreenSize {
  return host && (host.clientWidth > 0 || host.clientHeight > 0)
    ? { width: host.clientWidth, height: host.clientHeight }
    : { width: window.innerWidth, height: window.innerHeight };
}

/** The size of the screen `element` is in, now: for a choice made once, as a menu opens. */
export function screenSizeOf(element: Element): ScreenSize {
  return sizeOf(screenHostOf(element));
}

/**
 * Watches the screen `element` is in (call once it is connected). `onChange` runs when the answer of `test` flips, as a
 * media query's "change" does.
 */
export function watchScreen(element: Element, test: (size: ScreenSize) => boolean, onChange: () => void): ScreenWatch {
  const host = screenHostOf(element);
  const matches = (): boolean => test(sizeOf(host));
  let last = matches();
  const check = (): void => {
    const now = matches();
    if (now === last) return;
    last = now;
    onChange();
  };
  const observer = host && typeof ResizeObserver === "function" ? new ResizeObserver(check) : null;
  if (host) observer?.observe(host);
  else window.addEventListener("resize", check);
  return {
    get matches() {
      return matches();
    },
    stop() {
      observer?.disconnect();
      window.removeEventListener("resize", check);
    },
  };
}
