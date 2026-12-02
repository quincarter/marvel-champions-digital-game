/**
 * Takes away the first-load loader `index.html` draws from the very first frame ("Assembling the cards…", in the
 * player's language), once the first screen is really on screen, so the start never shows a black page.
 *
 * "On screen" is the start-up watchdog's `screen` stage (`ui/startup-watchdog.ts`: a scene past Boot is up) and then:
 *  - a route drawn by a Lit page (`router/mc-app.ts`): its page has drawn something, so the loader never gives way to
 *    an empty outlet while the page's visit starts;
 *  - a screen drawn on the canvas (the Board from a `?game=` link, the Opener): at once.
 * Boot's own link screens (a shared replay, a watch or join link) draw on the canvas while Boot is up: Boot takes the
 * loader away itself as it shows one. And whatever happens, the loader goes `PAGE_WAIT_MS` after the first screen is up.
 * A start that never gets that far keeps it, under the watchdog's failure panel.
 */
export const BOOT_LOADER_ID = "mc-boot-loader";

/** The loader's fade out (index.html's `transition`). */
export const BOOT_LOADER_FADE_MS = 180;

/** The longest the loader waits for a routed page to draw once the first screen is up. */
export const PAGE_WAIT_MS = 4000;

/** What the start looks like right now, as far as the loader cares. */
export interface FirstScreenState {
  /** `window.__mcBoot.stage`. */
  readonly stage: string | undefined;
  /** Whether the route shown is drawn by a Lit page. */
  readonly routedPage: boolean;
  /** The routed page's element in the outlet, if it is there yet. */
  readonly page: Element | null;
}

/** Whether the first screen is on screen: the loader can go. */
export function firstScreenShown(state: FirstScreenState): boolean {
  if (state.stage !== "screen") return false;
  if (!state.routedPage) return true;
  const page = state.page;
  return page !== null && (page.firstElementChild !== null || (page.shadowRoot?.firstElementChild ?? null) !== null);
}

/** Fades the loader out and removes it (at once under reduced motion). Does nothing once it is gone or going. */
export function dismissBootLoader(doc: Document = document): void {
  const loader = doc.getElementById(BOOT_LOADER_ID);
  if (!loader || loader.hasAttribute("data-leaving")) return;
  const view = doc.defaultView;
  const reduced =
    loader.hasAttribute("data-reduced") || view?.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;
  if (reduced || !view) {
    loader.remove();
    return;
  }
  loader.setAttribute("data-leaving", "");
  view.setTimeout(() => loader.remove(), BOOT_LOADER_FADE_MS);
}

interface ShellLike extends HTMLElement {
  readonly routeId: string;
  hasPage(route: { readonly id: string }): boolean;
}

/** The start as the page shows it now. */
function readState(doc: Document): FirstScreenState {
  const stage = (doc.defaultView as { __mcBoot?: { stage?: string } } | null)?.__mcBoot?.stage;
  const app = doc.querySelector<ShellLike>("mc-app");
  const routedPage = !!app && typeof app.hasPage === "function" && app.hasPage({ id: app.routeId });
  return { stage, routedPage, page: routedPage ? (doc.getElementById("mc-outlet")?.firstElementChild ?? null) : null };
}

/**
 * Watches the start once a frame and takes the loader away when the first screen is shown (two frames later, so the
 * page's own first render has landed under it). Stops by itself; returns the way to stop sooner.
 */
export function dismissBootLoaderOnFirstScreen(
  doc: Document = document,
  now: () => number = () => performance.now(),
): () => void {
  const view = doc.defaultView;
  if (!view || !doc.getElementById(BOOT_LOADER_ID)) return () => {};
  let frame = 0;
  let screenAt: number | null = null;
  let stopped = false;
  const stop = (): void => {
    stopped = true;
    view.cancelAnimationFrame(frame);
  };
  const tick = (): void => {
    if (stopped) return;
    if (!doc.getElementById(BOOT_LOADER_ID)) return stop();
    const state = readState(doc);
    if (state.stage === "screen") screenAt ??= now();
    const timedOut = screenAt !== null && now() - screenAt >= PAGE_WAIT_MS;
    if (firstScreenShown(state) || timedOut) {
      stop();
      view.requestAnimationFrame(() => view.requestAnimationFrame(() => dismissBootLoader(doc)));
      return;
    }
    frame = view.requestAnimationFrame(tick);
  };
  frame = view.requestAnimationFrame(tick);
  return stop;
}
