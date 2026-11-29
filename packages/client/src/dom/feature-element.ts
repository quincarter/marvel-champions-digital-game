import { bindActivation } from "@mc/ui/tap";
import { LitElement, type PropertyValues } from "lit";
import { registerFeatureHost } from "./feature-owner.js";
import { FeatureRelay, type FeatureRelayOptions } from "./feature-relay.js";
import { isFeatureDetail, type FeatureDescriptor, type FeatureDetail } from "./feature-schema.js";

/**
 * The one base of a screen's elements: a way to speak to the scene (`emit` raises the screen's typed event, e.g.
 * `mc-pause`), one place that wraps the tap rule, and, where the screen asks for it, the one `FeatureRelay` that turns the
 * generic controls' `mc-pressed` into that event. A screen's own base only says which feature it is, by its descriptor
 * (`pause-events.feature.ts`: the event name and the payload schema, tied to the detail union by the compiler):
 *
 * ```ts
 * export abstract class PauseElement extends FeatureElement<PauseEventDetail> {
 *   protected override readonly feature = PAUSE_FEATURE;
 *   protected override readonly pressRelay = { keepUnknown: true };
 * }
 * ```
 *
 * A part marked `data-action` is pressed through the shared activation path (`bindActivation` in `@mc/ui`: the lift that
 * ends a swipe is not a press; Enter on a focused stop is the part's `click()` with no pointer, `detail` 0; the nearest
 * actionable part takes the press): all run `act(action, part)`. Presses on `mc-button`,
 * `mc-chip` and other `McPress` controls already answer the route's `click()` and need none of this.
 *
 * Every tap binding belongs to this element's current render: on each update a part that left the tree, was moved to
 * another host, lost its `data-action` or is otherwise no longer one of this element's parts is unbound, and a part that
 * stays takes the new handler (a reused node never keeps the first one). All are released when the element is
 * disconnected (and bound again when it renders), so no detached node or stale closure stays in the tap registry.
 */
export abstract class FeatureElement<D extends FeatureDetail> extends LitElement {
  /** The screen's one event: its registered name (which the panel region guards) and its payload schema. */
  protected abstract readonly feature: FeatureDescriptor<D>;
  /** Set to relay the generic controls' `mc-pressed` into the screen's event on every element of the screen. */
  protected readonly pressRelay: FeatureRelayOptions<D> | null = null;

  /** Each bound part: its undo (the activation's disposer), its handler, and whether it is a `data-action` part. */
  readonly #bound = new Map<Element, { undo: () => void; press: () => void; action: boolean }>();
  #relay: FeatureRelay<D> | null = null;

  override connectedCallback(): void {
    // Made once, here and not in the constructor, so a subclass's own `feature` and `pressRelay` are set when it reads them.
    registerFeatureHost(this, this.feature.event, { lightDom: this.pressRelay?.lightDom });
    if (!this.#relay && this.pressRelay) this.#relay = new FeatureRelay<D>(this, this.feature, this.pressRelay);
    super.connectedCallback();
    // Bindings were released at the disconnect: draw again so the parts are bound afresh.
    if (this.hasUpdated && this.#bound.size === 0) this.requestUpdate();
  }

  override disconnectedCallback(): void {
    this.#unbindAll();
    super.disconnectedCallback();
  }

  /** What a press on the part named `action` does (only elements with a `data-action` part override it). */
  protected act(_action: string, _part: HTMLElement): void {}

  /** Raises the screen's event with `detail`. */
  protected emit(detail: D): void {
    this.dispatchEvent(new CustomEvent<D>(this.feature.event, { detail, bubbles: true, composed: true }));
  }

  /**
   * Raises the screen's event with `value` when it is one of the feature's payloads (its `type`, every field of the kind
   * the schema says); anything else is not raised. Returns whether it was.
   */
  protected emitChecked(value: unknown): boolean {
    if (!isFeatureDetail(this.feature, value)) return false;
    this.emit(value);
    return true;
  }

  /** Tells the scene the focus stops may have changed (it reads them again a frame later). */
  protected emitRendered(): void {
    this.dispatchEvent(new CustomEvent(`${this.feature.event}-rendered`, { bubbles: true, composed: true }));
  }

  /**
   * Makes `part` a tap target: a pointer tap (never the lift that ends a swipe) and the route's `click()` (no pointer
   * behind it, `detail` 0) both run `press`, through the shared activation path, so a press on a part inside another part
   * runs the inner one only. Bound once per part (asking again gives the part the new `press`), and
   * released when the part is no longer one of this element's own or this element is disconnected.
   */
  protected tapPart(part: Element, press: () => void, action = false): void {
    // The lifecycle is enforced here, so a subclass cannot bypass `updated()`'s reconciliation: nothing binds while this
    // element is disconnected, or for a part outside its current render root (a detached or foreign node).
    if (!this.isConnected || !this.renderRoot?.contains(part)) return;
    const bound = this.#bound.get(part);
    if (bound) {
      bound.press = press;
      return;
    }
    const entry: { undo: () => void; press: () => void; action: boolean } = { undo: () => undefined, press, action };
    // The one activation path (`@mc/ui`'s `bindActivation`): a pointer tap and a click with no pointer behind it (the route's
    // `click()`, assistive technology, a native control's Enter), each run by the nearest actionable part only.
    const activation = bindActivation(part as HTMLElement, { onPress: () => entry.press(), keyboard: false });
    entry.undo = () => activation.dispose();
    this.#bound.set(part, entry);
  }

  #unbindAll(): void {
    for (const { undo } of this.#bound.values()) undo();
    this.#bound.clear();
  }

  protected override updated(_changed?: PropertyValues): void {
    // A scheduled update can finish after the disconnect: bind nothing then (the reconnect draws again and binds afresh).
    if (!this.isConnected) {
      this.#unbindAll();
      return;
    }
    const current = new Set(this.renderRoot.querySelectorAll<HTMLElement>("[data-action]"));
    for (const [part, entry] of [...this.#bound]) {
      // An action part must still be one of the current `data-action` parts; any part must still be in this render root.
      const ours = entry.action ? current.has(part as HTMLElement) : this.renderRoot.contains(part);
      if (part.isConnected && ours) continue;
      entry.undo();
      this.#bound.delete(part);
    }
    for (const part of current) this.tapPart(part, () => this.act(part.dataset.action ?? "", part), true);
  }
}
