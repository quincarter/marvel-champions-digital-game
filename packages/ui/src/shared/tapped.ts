import { nothing } from "lit";
import { AsyncDirective, directive, PartType, type ElementPart, type PartInfo } from "lit/async-directive.js";
import { bindActivation, type Activation } from "./press/activation.js";

/** What `tapped()` takes besides the handlers. */
export interface TappedOptions {
  /** Also press on a click with no pointer behind it (`detail` 0: the focus route's `click()`, assistive technology). */
  readonly click?: boolean;
  /** Also press on Enter or Space while the element has focus (a `role="button"` span in running text). */
  readonly keyboard?: boolean;
  /** Whether the part takes a press now; read at the event. Default: always. */
  readonly enabled?: () => boolean;
}

/**
 * `<div ${tapped(fn)}>`: `fn` runs on a tap on the element (`shared/tap.ts`), never on the lift that ends a swipe.
 * `<div ${tapped(fn, hold)}>` also runs `hold` for a press-and-hold or a right-click (`onHold`), and the release that
 * ended a hold is then not a tap. `{ click: true }` also runs `fn` for a synthesized click (a `data-stop` part the route
 * presses with `click()`, a screen reader's activation), so a template never writes its own `@click` with a `detail`
 * check. It is the same activation path `McPress` uses (`shared/press/activation.ts`): the nearest actionable element
 * takes a press, and the listeners go when the element leaves the page and return when it is attached again.
 */
class TappedDirective extends AsyncDirective {
  #activation: Activation | null = null;
  #element: HTMLElement | null = null;
  #handler: () => void = () => undefined;
  #hold: (() => void) | undefined;
  #options: TappedOptions = {};

  constructor(part: PartInfo) {
    super(part);
    if (part.type !== PartType.ELEMENT) throw new Error("tapped() goes on an element");
  }

  render(_handler: () => void, _hold?: () => void, _options?: TappedOptions) {
    return nothing;
  }

  override update(
    part: ElementPart,
    [handler, hold, options]: [() => void, (() => void) | undefined, TappedOptions | undefined],
  ) {
    this.#handler = handler;
    this.#hold = hold;
    this.#options = options ?? {};
    this.#element = part.element as HTMLElement;
    this.#listen();
    return nothing;
  }

  #listen(): void {
    const element = this.#element;
    if (!element) return;
    this.#activation ??= bindActivation(element, {
      enabled: () => this.#options.enabled?.() ?? true,
      onPress: () => this.#handler(),
      onHold: () => this.#hold?.(),
      wantsHold: () => this.#hold !== undefined,
      clicks: this.#options.click === true,
      keyboard: this.#options.keyboard === true,
    });
    this.#activation.sync();
  }

  protected override disconnected(): void {
    this.#activation?.dispose();
    this.#activation = null;
  }

  protected override reconnected(): void {
    this.#listen();
  }
}

export const tapped = directive(TappedDirective);
