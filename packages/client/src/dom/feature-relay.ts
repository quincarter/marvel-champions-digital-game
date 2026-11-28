/**
 * Turns what the generic controls raise (`mc-pressed` from an `@mc/ui` chip, card or row, or from a screen's own
 * `McPress` element) into the screen's one typed event, once per section: the control knows nothing of the screen, and
 * the scene hears a single name (`mc-past-games`, `mc-trophy-room`) the panel region can guard (`GUARDED_EVENTS`).
 * A press whose `action` is an object with a string `type` passes as it is; anything else means nothing here, unless the
 * screen reads its actions another way (`detailOf`). The original `mc-pressed` stops at the section, so nothing above
 * hears two. `say(detail)` raises the same event for a part that is not a press control (an `mc-hint-button` or
 * `mc-button`, whose `mc-press` the section turns into its action).
 *
 * This is the one relay every screen uses (through `FeatureElement` or as a controller on its own element); the options
 * are the few ways screens differ, never a second relay.
 */
import type { PressEvent } from "@mc/ui";
import type { FeatureEventName } from "./feature-events.js";
import type { ReactiveController, ReactiveControllerHost } from "lit";

/** What every screen's event carries: a `type` naming what happened. */
export interface FeatureDetail {
  readonly type: string;
}

export interface FeatureRelayOptions<D extends FeatureDetail> {
  /** What a pressed `action` means to the screen (null: nothing). Default: an object with a string `type`. */
  readonly detailOf?: (action: unknown) => D | null;
  /**
   * The `type`s this screen raises. An action whose `type` is not listed is not this screen's (a nested feature's, a
   * foreign control's): it is not translated and always bubbles to whoever owns it. Without a list any string `type`
   * passes.
   */
  readonly accepts?: readonly D["type"][];
  /** A press the screen does not read is left to bubble (the default stops every press). */
  readonly keepUnknown?: boolean;
  /** Also relay an `mc-button`'s `mc-press`, keyed by the button's own `data-stop`. */
  readonly button?: (key: string) => D | null;
  /** Also relay other events (by name) a generic control raises (`mc-term-glossary`): each is stopped and read here. */
  readonly also?: Readonly<Record<string, (event: Event) => D | null>>;
}

/** An object with a string `type`: an action that already is the screen's detail. */
export function typedDetailOf<D extends FeatureDetail>(action: unknown): D | null {
  return typeof action === "object" && action !== null && typeof (action as { type?: unknown }).type === "string"
    ? (action as D)
    : null;
}

export class FeatureRelay<D extends FeatureDetail> implements ReactiveController {
  readonly #host: ReactiveControllerHost & HTMLElement;
  readonly #name: string;
  readonly #options: FeatureRelayOptions<D>;

  constructor(
    host: ReactiveControllerHost & HTMLElement,
    eventName: FeatureEventName<D>,
    options: FeatureRelayOptions<D> = {},
  ) {
    this.#host = host;
    this.#name = eventName;
    this.#options = options;
    host.addController(this);
  }

  hostConnected(): void {
    this.#host.addEventListener("mc-pressed", this.#pressed);
    if (this.#options.button) this.#host.addEventListener("mc-press", this.#button);
    for (const name of Object.keys(this.#options.also ?? {})) this.#host.addEventListener(name, this.#other);
  }

  hostDisconnected(): void {
    this.#host.removeEventListener("mc-pressed", this.#pressed);
    this.#host.removeEventListener("mc-press", this.#button);
    for (const name of Object.keys(this.#options.also ?? {})) this.#host.removeEventListener(name, this.#other);
  }

  /** Raises the screen's event with `detail`. */
  say(detail: D): void {
    this.#host.dispatchEvent(new CustomEvent<D>(this.#name, { detail, bubbles: true, composed: true }));
  }

  readonly #pressed = (event: PressEvent): void => {
    const read = this.#options.detailOf ?? typedDetailOf<D>;
    const detail = read(event.detail.action);
    const accepts = this.#options.accepts;
    if (detail && accepts && !accepts.includes(detail.type)) return;
    if (!detail && (this.#options.keepUnknown || accepts)) return;
    event.stopPropagation();
    if (detail) this.say(detail);
  };

  readonly #button = (event: Event): void => {
    event.stopPropagation();
    const origin = event.composedPath()[0];
    const key = origin instanceof HTMLElement ? origin.dataset.stop : undefined;
    const detail = key ? this.#options.button?.(key) : null;
    if (detail) this.say(detail);
  };

  readonly #other = (event: Event): void => {
    event.stopPropagation();
    const detail = this.#options.also?.[event.type]?.(event);
    if (detail) this.say(detail);
  };
}
