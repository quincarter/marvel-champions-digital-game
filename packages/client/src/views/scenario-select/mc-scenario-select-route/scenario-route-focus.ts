/**
 * Choose a scenario's focus: its stops (read off the page's own `data-stop` parts, in viewport pixels, leaving out the list a
 * phone's open stages sheet covers) in reading order, and the rules the old scene route carried, now the `FocusService`'s
 * handlers: B from the list returns to the filters, from an open box backs out of it, else leaves; Y is the filters' fold
 * while a controller is in use (else a tile's Inspect, or the jump between the filters and the list); View inspects; LT / RT
 * page the focused row; Start is "Choose heroes"; the right stick, PageUp / PageDown and Home / End scroll the shelves.
 */
import { collectStops, deepActiveElement, focusStopsOf } from "../../../dom/element-stops.js";
import { appRouter } from "../../../router/app-router.js";
import { SCENES } from "../../../scenes/keys.js";
import type { ScenarioFocus } from "../../../scenes/scenario-select/focus.js";
import type { FocusHandlers, FocusStop } from "../../../services/focus/focus-service.js";
import { viewportBox } from "../../../services/focus/focus-hooks.js";
import { pageInputOwnedElsewhere } from "../../../services/input-owner.js";
import type { ScreenHost } from "../../../services/screen-host.js";
import { areaOf } from "../../../view/focus-areas.js";
import { isTextEntry } from "../../../view/keyboard-intent.js";

/** A page of the shelves, as a share of their height. */
const PAGE = 0.85;

/**
 * Whether a part is under a covered section (`data-covered`: a phone's open stages sheet hides the list), so it is not
 * walked.
 */
function covered(element: HTMLElement, root: ParentNode): boolean {
  let node: Node | null = element;
  while (node && node !== root) {
    if (node instanceof HTMLElement && node.hasAttribute("data-covered")) return true;
    node = node instanceof ShadowRoot ? node.host : (node.parentNode ?? null);
  }
  return false;
}

export interface ScenarioStopsHooks {
  /** Whether a controller is the input in use: Y is then the filters' fold. */
  readonly padMode: () => boolean;
  readonly focus: ScenarioFocus;
}

export interface ScenarioStops {
  readonly stops: readonly FocusStop[];
  /** Each stop's own Inspect (a villain tile's), by key: what View opens while Y is the filters' fold. */
  readonly inspects: ReadonlyMap<string, () => void>;
}

/** The page's stops in reading order; Y on a stop with no Inspect of its own jumps between the filters and the list. */
export function scenarioStopsOf(page: ParentNode, hooks: ScenarioStopsHooks): ScenarioStops {
  const inspects = new Map<string, () => void>();
  const shown = new Set<string>();
  for (const stop of collectStops(page)) if (!covered(stop.element, page)) shown.add(stop.key);
  const stops: FocusStop[] = [];
  for (const [id, stop] of focusStopsOf(page, viewportBox)) {
    if (!stop.element || !shown.has(id)) continue;
    const element = stop.element;
    const own = stop.inspect;
    if (own) inspects.set(id, own);
    stops.push({
      id,
      element,
      activate: () => stop.activate(),
      ...(stop.disabled ? { disabled: true } : {}),
      inspect: () => {
        if (hooks.padMode()) hooks.focus.toggleFilters();
        else if (own) own();
        else hooks.focus.jump(false);
      },
      view: () => {
        const view = typeof stop.view === "function" ? stop.view() : stop.view;
        return view ?? viewportBox(element);
      },
    });
  }
  return { stops, inspects };
}

export interface ScenarioFocusHooks {
  readonly host: ScreenHost;
  readonly focus: ScenarioFocus;
  readonly padMode: () => boolean;
  readonly focused: () => string | null;
  readonly canContinue: () => boolean;
  readonly drilledPack: () => string | null;
  readonly drillOut: () => void;
  readonly back: () => void;
  /** The focused tile's own Inspect (View on a pad), or nothing. */
  readonly inspectFocused: () => void;
  readonly scroller: () => HTMLElement | null;
}

export function scenarioFocusHandlers(order: readonly string[], hooks: ScenarioFocusHooks): FocusHandlers {
  const { focus } = hooks;
  return {
    order,
    // B from the list returns to the filters (scrolled back to the top); from an open box it backs out; else it leaves.
    onCancel: () => {
      if (areaOf(hooks.focused(), focus.areas) === "list") focus.jump(true);
      else if (hooks.drilledPack() !== null) hooks.drillOut();
      else hooks.back();
    },
    // Start / Menu (and A with nothing focused) is "Choose heroes ▸".
    primary: () => (hooks.canContinue() ? "next" : null),
    // View inspects the focused villain while a controller is in use (Y is the filters' fold then).
    onView: () => {
      if (hooks.padMode() && hooks.focused()?.startsWith("scenario:")) hooks.inspectFocused();
    },
    // Y with nothing focused is still the filters' fold while a controller is in use.
    onInspect: () => {
      if (!hooks.padMode()) return false;
      focus.toggleFilters();
      return true;
    },
    // LT / RT page the focused row, like its chevrons.
    onTrigger: (trigger) => focus.pageRow(trigger === "lt" ? -1 : 1),
    // A field with the caret keeps the stick's scroll to itself, as it keeps the keys.
    onScroll: (_dx, dy) => {
      if (!isTextEntry(deepActiveElement())) hooks.scroller()?.scrollBy({ top: dy });
    },
    onPage: (direction) => {
      const scroller = hooks.scroller();
      scroller?.scrollBy({ top: direction * scroller.clientHeight * PAGE });
    },
    onHomeEnd: (edge) => hooks.scroller()?.scrollTo({ top: edge === "home" ? 0 : Number.MAX_SAFE_INTEGER }),
    // Inspect, the unlock confirm and the filters' sheets are overlays over this page: the page is held while they are up.
    blocked: () =>
      pageInputOwnedElsewhere({
        runningKeys: hooks.host.runningKeys(),
        screenKey: appRouter().current.scene,
        listHeld: (hooks.host.getScene(SCENES.achievementToast) as { listHeld?: boolean } | null)?.listHeld === true,
      }),
  };
}
