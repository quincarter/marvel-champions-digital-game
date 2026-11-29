/**
 * Turns what the generic controls raise (`mc-pressed` from an `@mc/ui` chip, card or row, or from a screen's own
 * `McPress` element) into the screen's one typed event, once per section: the control knows nothing of the screen, and
 * the scene hears a single name (`mc-past-games`, `mc-trophy-room`) the panel region can guard (`GUARDED_EVENTS`).
 * A press is the screen's only when its own feature authored the control (`dom/feature-owner.ts`: the nearest feature host
 * whose shadow tree holds it, so a parent's control slotted into a child feature is the parent's), and, for an `action`
 * that is an object with a string `type`, when the feature owns that `type` and every field is of the kind the feature's
 * schema says (`dom/feature-schema.ts`): a foreign `type` (a nested feature's, a
 * control's of another screen) or a malformed payload is never translated or stopped, it bubbles to whoever owns it. Any
 * other action means nothing here, unless the screen reads its actions another way (`detailOf`); what `detailOf`,
 * `button` and `also` return is validated the same way. The original `mc-pressed` stops at the section, so nothing above
 * hears two. `say(detail)` raises the same event for a part that is not a press control (an `mc-hint-button` or
 * `mc-button`, whose `mc-press` the section turns into its action).
 *
 * This is the one relay every screen uses (through `FeatureElement` or as a controller on its own element); the options
 * are the few ways screens differ, never a second relay.
 */
import type { PressEvent } from "@mc/ui";
import { isAuthoredBy, registerFeatureHost } from "./feature-owner.js";
import { isFeatureDetail, ownsType, type FeatureDescriptor, type FeatureDetail } from "./feature-schema.js";
import type { ReactiveController, ReactiveControllerHost } from "lit";

export type { FeatureDetail } from "./feature-schema.js";

export interface FeatureRelayOptions<D extends FeatureDetail> {
  /** What a pressed `action` means to the screen (null: nothing). Default: an object with a string `type`. */
  readonly detailOf?: (action: unknown) => D | null;
  /** A press the screen does not read is left to bubble (the default stops every press). */
  readonly keepUnknown?: boolean;
  /** Also relay an `mc-button`'s `mc-press`, keyed by the button's own `data-stop`. */
  readonly button?: (key: string) => D | null;
  /** Also relay other events (by name) a generic control raises (`mc-term-glossary`): each is stopped and read here. */
  /** The screen authors the controls in its own light DOM (slotted children it put there): they are its to take. Default: only what its shadow tree holds. */
  readonly lightDom?: boolean;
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
  readonly #feature: FeatureDescriptor<D>;
  readonly #options: FeatureRelayOptions<D>;

  constructor(
    host: ReactiveControllerHost & HTMLElement,
    feature: FeatureDescriptor<D>,
    options: FeatureRelayOptions<D> = {},
  ) {
    this.#host = host;
    this.#feature = feature;
    this.#options = options;
    registerFeatureHost(host, feature.event, { lightDom: options.lightDom });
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
    this.#host.dispatchEvent(new CustomEvent<D>(this.#feature.event, { detail, bubbles: true, composed: true }));
  }

  /** The detail if it is the feature's (owned `type`, well-formed); a malformed one of an owned `type` is reported. */
  #owned(detail: D | null): D | null {
    if (!detail) return null;
    if (isFeatureDetail(this.#feature, detail)) return detail;
    if (ownsType(this.#feature, (detail as { type?: unknown }).type)) {
      console.warn(
        `${this.#feature.event}: a malformed \`${(detail as FeatureDetail).type}\` payload was ignored`,
        detail,
      );
    }
    return null;
  }

  /** Whether this feature authored the control that raised `event`: another feature's control is never taken, whatever its payload says. */
  #mine(event: Event): boolean {
    return isAuthoredBy(event.composedPath()[0], this.#host);
  }

  readonly #pressed = (event: PressEvent): void => {
    if (!this.#mine(event)) return;
    const read = this.#options.detailOf ?? typedDetailOf<D>;
    const named = read(event.detail.action);
    const detail = this.#owned(named);
    // A typed action that is not this feature's is somebody else's: leave it, whatever the options say.
    if (named && !detail) return;
    if (!detail && this.#options.keepUnknown) return;
    event.stopPropagation();
    if (detail) this.say(detail);
  };

  /** Only a press this screen maps to one of its own events is consumed; any other reaches whoever owns it, unread. */
  readonly #button = (event: Event): void => {
    if (!this.#mine(event)) return;
    const origin = event.composedPath()[0];
    const key = origin instanceof HTMLElement ? origin.dataset.stop : undefined;
    const detail = this.#owned(key ? (this.#options.button?.(key) ?? null) : null);
    if (!detail) return;
    event.stopPropagation();
    this.say(detail);
  };

  readonly #other = (event: Event): void => {
    if (!this.#mine(event)) return;
    const detail = this.#owned(this.#options.also?.[event.type]?.(event) ?? null);
    if (!detail) return;
    event.stopPropagation();
    this.say(detail);
  };
}
