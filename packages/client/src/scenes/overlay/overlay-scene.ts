/**
 * The base of every pop-up scene (the confirms, notices and pickers, the deck builder's sheets, the room dialogs, the
 * language, music and report panels, the card inspector): a scene that mounts one custom element as an overlay region
 * over the screen under it, and keeps everything a pop-up has in common so a scene only says what its element shows and
 * what a press does.
 *
 * What the base does, for a scene that calls `openOverlay` from `create`:
 *  - mounts the element (`mountElement`, `overlay: true`) with a press shield over the canvas, so a press that lands on
 *    no control of the pop-up's own never reaches the screen under;
 *  - switches the opener's input off while it is up and back on after (`silence`, `silenced-input.ts`);
 *  - lets one activation through a frame (`ActivationGate`): the element's `mc-activate` reaches `onPress` once, and a
 *    typed event of the scene's own asks `takePress()`;
 *  - routes the pad and keyboard over the element's `data-stop` parts (`focusStopsOf`, `bindStopFocus`, a `FocusRoute`
 *    with B and Escape closing it and the right stick scrolling the element's `scroller`), standing aside while the caret
 *    is in a text field (`mc-field-focus`) or the pop-up is leaving;
 *  - closes on `mc-dialog-dismiss` (the scrim tap and the grab handle), through `close`;
 *  - owns the `ControlGlyphs` the hints are drawn from, redrawn on a pad or keyboard change and on resize;
 *  - optionally slides the box in and out (`motion`, `overlay-slide.ts`).
 *
 * `present` is the one draw: it sets the region's size, lets the scene put its model on the element, waits for the
 * element tree to render and hands the route its stops.
 */
import Phaser from "phaser";
import type { FocusStop } from "../focus-route.js";
import { FocusRoute, type FocusRouteOptions } from "../focus-route.js";
import { bindTextFieldEscape } from "../text-field-escape.js";
import { ActivationGate } from "../../dom/activation-gate.js";
import { ControlGlyphs } from "../../dom/control-glyphs.js";
import { domFocusRing } from "../../dom/dom-ring.js";
import { renderNow, sceneInputCovered } from "../../dom/dom-region.js";
import { mountElement, type MountedElement } from "../../dom/element-region.js";
import { SceneRender } from "../../dom/scene-render.js";
import { bindStopFocus, collectStops, focusStopsOf } from "../../dom/element-stops.js";
import { onTap } from "../../ui/tap.js";
import type { Rect } from "../../view/layout.js";
import { OverlayClose } from "./overlay-close.js";
import { focusableByRoute, takeFirstFocus } from "./overlay-focus.js";
import { overlayRouteOptions } from "./overlay-route.js";
import { OverlaySlide } from "./overlay-slide.js";
import { inputLocked, releaseInput, silenceInput, type SilencedInput, type SilenceSpec } from "./silenced-input.js";

/** What a pop-up's first stop can be: a text field that takes the caret. */
export interface OverlayFocusable {
  focusInput(): void;
}

/** A text field the pad can take the caret out of. */
export interface OverlayField {
  readonly isFocused?: boolean;
  blurInput(): void;
}

export interface OverlayOptions<K extends keyof HTMLElementTagNameMap> {
  /** The element mounted as the overlay. */
  readonly tag: K;
  /** What the scene draws again (a resize, a pad or keyboard change that rewords a hint). */
  readonly redraw: () => void;
  /** The scenes whose input is off while this is up: the opener's key, several keys, or `{ where }` over every active scene. */
  readonly silence?: SilenceSpec;
  /** Give the input back only once no pad button is held (a pop-up closed by a pad press). */
  readonly holdForPad?: boolean;
  /**
   * The press shield over the canvas (default on). A function is called with the pointer on a tap of the shield: the
   * language popup answers a tap on its own button, which is a hole in the panel, as "close".
   */
  readonly shield?: boolean | ((pointer: Phaser.Input.Pointer) => void);
  /** The box slides in and out (a small pop-up); a function is called each frame it moves, for a canvas picture that follows. */
  readonly motion?: boolean | (() => void);
  /** The scene draws control glyphs (`glyphs`). */
  readonly glyphs?: boolean;
  /** A button was pressed (the element's `mc-activate`, or `pressEvent`): at most one a frame, none while leaving. */
  readonly onPress?: (key: string) => void;
  /** The event `onPress` listens to, when the element speaks its own (the room dialogs' `mc-room-dialog`); both carry `detail.key`. */
  readonly pressEvent?: string;
  /** The scrim was tapped (`mc-dialog-dismiss`): the pop-up's back-out path. Defaults to `close`; `null` for a pop-up with no back-out path (its dialog offers no grab handle). */
  readonly onDismiss?: (() => void) | null;
  /** The focus route's options, laid over the shared ones; `null` for a pop-up with no focus route of its own. */
  readonly route?: FocusRouteOptions | null;
  /** The text field the pad can leave (B, A or Start takes the caret out). */
  readonly field?: () => OverlayField | null;
  /** Mount at once (default). `false` for a pop-up that shows later (`mountOverlay`). */
  readonly mount?: boolean;
}

export interface PresentOptions<K extends keyof HTMLElementTagNameMap = keyof HTMLElementTagNameMap> {
  /** The route's focus order: a list, or computed from the stops read; default is the order they are in the page. */
  readonly order?: readonly string[] | ((stops: ReadonlyMap<string, FocusStop>) => readonly string[]);
  /** The ring's colour on a paper ground. */
  readonly color?: number;
  /** Runs once the page has rendered, before its stops are read. */
  readonly before?: () => void;
  /**
   * The pop-up's first stop, for one that opens with the caret in a field: the element's field, or null. Passed on every
   * draw is fine, the base focuses it once: after the whole tree has rendered, for the current draw, and only while the
   * scene is still open and takes input (a pop-up opened over it, or a close under way, gets no late focus).
   */
  readonly focus?: (element: HTMLElementTagNameMap[K]) => OverlayFocusable | null | undefined;
  /** Runs once the route has its stops. */
  readonly then?: (stops: ReadonlyMap<string, FocusStop>) => void;
}

export abstract class OverlayScene<K extends keyof HTMLElementTagNameMap> extends Phaser.Scene {
  #options: OverlayOptions<K> | null = null;
  #mounted: MountedElement<HTMLElementTagNameMap[K]> | null = null;
  #route: FocusRoute | null = null;
  #glyphs: ControlGlyphs | null = null;
  #gate: ActivationGate | null = null;
  #slide: OverlaySlide | null = null;
  #silenced: readonly SilencedInput[] = [];
  #unbind: (() => void) | null = null;
  #typing = false;
  #focused = false;
  /**
   * The one render lifecycle (`dom/scene-render.ts`): a draw ends the one before it, a closed or shut-down scene runs
   * nothing, and a throwing `before` / `then` / focus is reported, never an unhandled rejection. It is alive only while
   * an element is mounted, so a draw from a previous mount finishes nothing.
   */
  readonly #turns = new SceneRender(() => this.#mounted !== null, {
    onWiringError: (error) => console.error("overlay wiring:", error),
  });
  readonly #closer = new OverlayClose(this as unknown as ConstructorParameters<typeof OverlayClose>[0]);

  /** Whether the scene with this key is a pop-up playing its exit (it is still active, but takes no answer). */
  static isLeaving(key: string): boolean {
    return OverlaySlide.isLeaving(key);
  }

  /** The mounted element and its region, or null before `openOverlay` and after the scene shuts down. */
  protected get overlay(): MountedElement<HTMLElementTagNameMap[K]> | null {
    return this.#mounted;
  }

  protected get route(): FocusRoute | null {
    return this.#route;
  }

  protected get glyphs(): ControlGlyphs | null {
    return this.#glyphs;
  }

  /** The caret is in one of the pop-up's text fields: the route stands aside. */
  protected get typing(): boolean {
    return this.#typing;
  }

  /** True from the moment `close` is called on a sliding pop-up: it takes no answer. */
  protected get leaving(): boolean {
    return (this.#slide?.leaving ?? false) || this.#closer.closing;
  }

  /** The box's slide (game px below its place) and fade, for a canvas picture shown through the panel. */
  protected get slide(): number {
    return this.#slide?.slide ?? 0;
  }

  protected get alpha(): number {
    return this.#slide?.alpha ?? 1;
  }

  /** The element's own scroller (a page that scrolls), or null. */
  protected get scroller(): HTMLElement | null {
    const element = this.#mounted?.element as { scroller?: HTMLElement | null } | undefined;
    return element?.scroller ?? null;
  }

  /**
   * Sets the pop-up up: input, gate, glyphs, route, resize and shutdown, then mounts the element (`mount: false` leaves
   * that to `mountOverlay`). Call it from `create`; it returns the mounted element when it mounted.
   */
  protected openOverlay(options: OverlayOptions<K>): MountedElement<HTMLElementTagNameMap[K]> | null {
    this.#options = options;
    this.#typing = false;
    this.#slide = null;
    this.#closer.reset();
    this.#focused = false;
    this.#turns.reopen();
    if (options.silence !== undefined) this.#silenced = silenceInput(this, options.silence);
    // The pop-up's own input is on even when the scene that opened it was the one holding it off.
    // (Unless another modal still holds it: input comes back only through the leases.)
    if (!inputLocked(this)) {
      this.input.enabled = true;
      if (this.input.keyboard) this.input.keyboard.enabled = true;
    }
    const gate = new ActivationGate(this);
    this.#gate = gate;
    if (options.glyphs) this.#glyphs = new ControlGlyphs(this, () => options.redraw());
    if (options.route !== null) {
      // A pad that put the caret in a field can take it out again (B, A or Start), bound before the route: the press that
      // puts the caret in is the route's, and bound after it this would see the field already focused and take it back.
      const field = options.field;
      if (field) {
        bindTextFieldEscape(this, () => {
          const found = field();
          return found ? { focused: found.isFocused ?? this.#typing, blur: () => found.blurInput() } : null;
        });
      }
      this.#route = new FocusRoute(
        this,
        overlayRouteOptions(options.route ?? {}, {
          leaving: () => this.leaving,
          typing: () => this.#typing,
          scroller: () => this.scroller,
          close: () => this.close(),
          follow: (key) => this.#nativeFocus(key),
          ring: domFocusRing,
        }),
      );
    }
    const onResize = (): void => options.redraw();
    this.scale.on("resize", onResize, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.#turns.close();
      gate.destroy();
      this.#unbind?.();
      this.#unbind = null;
      this.#glyphs?.dispose();
      this.#glyphs = null;
      this.scale.off("resize", onResize, this);
      this.#mounted = null;
      this.#route = null;
      this.#gate = null;
      releaseInput(this.#silenced, options.holdForPad ?? false);
      this.#silenced = [];
    });
    return options.mount === false ? null : this.mountOverlay();
  }

  /** Mounts the element over the screen, with its shield and the events every pop-up listens for. */
  protected mountOverlay(): MountedElement<HTMLElementTagNameMap[K]> {
    const options = this.#options;
    if (!options) throw new Error("openOverlay first");
    if (this.#mounted) return this.#mounted;
    const { width, height } = this.scale.gameSize;
    const shield = options.shield ?? true;
    if (shield) {
      // Under the pop-up Phaser still hit-tests a press: this zone keeps it from reaching the screen under.
      const zone = this.add.zone(0, 0, width, height).setOrigin(0, 0).setInteractive();
      if (typeof shield === "function") onTap(zone, shield, "overlay-shield");
    }
    const mounted = mountElement(this, options.tag, { x: 0, y: 0, width, height }, { overlay: true });
    this.#mounted = mounted;
    const { element } = mounted;
    if (options.motion) {
      this.#slide = new OverlaySlide(
        this,
        mounted.region,
        element,
        this.#closer,
        options.motion === true ? undefined : options.motion,
      );
    }
    const onPress = options.onPress;
    if (onPress) {
      element.addEventListener(options.pressEvent ?? "mc-activate", (event) => {
        const { key } = (event as CustomEvent<{ key: string }>).detail;
        if (this.takePress()) onPress(key);
      });
    }
    // A pop-up that must be answered has no back-out path, so its dialog offers no grab handle.
    element.addEventListener("mc-dialog-grab", (event) => {
      if (options.onDismiss === null) event.preventDefault();
    });
    element.addEventListener("mc-dialog-dismiss", () => {
      // The same synchronous gate as a button: one answer or dismissal a frame, none while leaving or covered.
      if (options.onDismiss === null || !this.takePress()) return;
      if (options.onDismiss) options.onDismiss();
      else this.close();
    });
    element.addEventListener("mc-field-focus", (event) => {
      this.#typing = (event as CustomEvent<{ focused: boolean }>).detail.focused;
    });
    this.#unbind = bindStopFocus(element, (key) => this.#route?.focusKey(key));
    return mounted;
  }

  /** Whether a press of the scene's own typed event counts now: once a frame, and never while leaving. */
  protected takePress(): boolean {
    return !this.leaving && (this.#gate?.take() ?? false);
  }

  /**
   * Closes the pop-up: stops the scene, or, for a sliding box, plays the exit first, with the scene's input off from this
   * call either way. A second call does nothing. `after` runs once the scene has stopped (what the answer did).
   */
  close(after?: () => void): void {
    if (this.#slide) {
      this.#slide.close(after);
      return;
    }
    // Once only, with input off from this call and `after` run after the shutdown (`overlay-close.ts`).
    this.#closer.close(after);
  }

  /**
   * Takes back an exit still playing (a notice arrived for a pop-up that was closing): the box comes back and the scene
   * takes input again. Returns the pending `after` for the caller to run, or null when it is not leaving.
   */
  protected cancelExit(): (() => void) | null {
    return this.#slide?.cancelExit() ?? null;
  }

  /**
   * Draws the pop-up: sizes the region to the screen, lets `apply` put the model on the element, waits for the page to
   * render and gives the route its stops. A draw that a later draw has overtaken sets nothing.
   */
  protected present(apply: (element: HTMLElementTagNameMap[K]) => void, options: PresentOptions<K> = {}): void {
    const mounted = this.#mounted;
    if (!mounted) return;
    const { region, element } = mounted;
    const { width, height } = this.scale.gameSize;
    region.setRect({ x: 0, y: 0, width, height });
    apply(element);
    // A sliding box renders now, so its stops can be read this frame.
    if (this.#slide) {
      this.#slide.refit();
      renderNow(element);
    }
    this.#turns.render(
      element,
      () => {
        options.before?.();
        const stops = focusStopsOf(element, (target) => region.rectOf(target));
        const order = typeof options.order === "function" ? options.order(stops) : (options.order ?? [...stops.keys()]);
        this.#route?.set([...order], stops, options.color);
        options.then?.(stops);
        this.#focusFirst(element, options.focus);
      },
      // A tree still updating after the budget is not read as if it were stable: its stops would be partial.
      () => console.warn(`${this.sys.settings.key}: the pop-up kept re-rendering, so its stops were not read`),
    );
  }

  /** The route moved: the browser's real focus goes to the same stop (never into a text field: a field takes the caret on Enter). */
  #nativeFocus(key: string | null): void {
    const mounted = this.#mounted;
    if (key === null || !mounted || this.leaving) return;
    const stop = collectStops(mounted.element).find((entry) => entry.key === key);
    if (stop && focusableByRoute(stop.element)) stop.element.focus({ preventScroll: true });
  }

  /** The pop-up's first-stop caret, once, if the scene still owns input. */
  #focusFirst(element: HTMLElementTagNameMap[K], pick: PresentOptions<K>["focus"]): void {
    if (!pick || this.#focused) return;
    const owns = (): boolean => this.sys.isActive() && !this.leaving && this.input.enabled && !sceneInputCovered(this);
    if (takeFirstFocus(owns, () => pick(element))) this.#focused = true;
  }

  /** A stop's box in game coordinates, or null while it is not drawn (the dev click-through hooks read it). */
  protected rectOfStop(key: string): Rect | null {
    const mounted = this.#mounted;
    if (!mounted) return null;
    const stop = collectStops(mounted.element).find((entry) => entry.key === key);
    return stop ? mounted.region.rectOf(stop.element) : null;
  }
}
