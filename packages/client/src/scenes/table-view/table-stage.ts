/**
 * Holds the whole live table smaller, beside Table view's panel, and gives it back. Only drawn smaller: the game keeps
 * its size and its layout, so nothing on the table is laid out twice, and it goes on running. What is moved is the
 * canvas (and a fading picture of it, `scenes/board/table-swap.ts`) and every panel over it, all moved and scaled
 * alike; none of them takes a press or focus meanwhile. The toasts stay as they are: a question for a player in a
 * room has to be answered wherever they are.
 *
 * Phaser looks every half second whether its canvas has moved on the page and takes that for a resize, which every
 * scene answers by drawing itself again. This moves it on purpose, so that look is off while the table is held; a real
 * resize still comes, from the window.
 */
import type Phaser from "phaser";
import { uiLayer } from "../../dom/ui-layer.js";
import type { TableViewFit } from "../../view/table-view-fit.js";
import { TABLE_PICTURE } from "../board/table-swap.js";

const MOVE = "translate 320ms cubic-bezier(.3, .8, .3, 1), scale 320ms cubic-bezier(.3, .8, .3, 1)";
/**
 * What this writes on each element, put back as it was. `translate` and `scale` and not `transform`, which a panel's
 * own slide goes on writing meanwhile (`dom/dom-region.ts`).
 */
const HELD = ["translate", "scale", "transform-origin", "transition", "outline"] as const;

interface Before {
  readonly style: readonly string[];
  readonly inert: boolean;
}

export class TableStage {
  readonly #game: Phaser.Game;
  /** The scene whose own panel stands beside the table and is never moved. */
  readonly #panelScene: string;
  readonly #reduced: () => boolean;
  readonly #was = new Map<HTMLElement, Before>();
  #fit: TableViewFit | null = null;
  #resized = false;
  readonly #resizeInterval: number;
  readonly #onResize = (): void => {
    this.#resized = true;
    this.#centre();
  };

  constructor(game: Phaser.Game, panelScene: string, reduced: () => boolean) {
    this.#game = game;
    this.#panelScene = panelScene;
    this.#reduced = reduced;
    game.scale.on("resize", this.#onResize);
    this.#resizeInterval = game.scale.resizeInterval;
    game.scale.resizeInterval = Infinity;
  }

  /** Moves the table to where `fit` puts it. */
  hold(fit: TableViewFit): void {
    this.#fit = fit;
    for (const element of this.#parts()) this.#place(element, fit);
  }

  /** Once a frame while held: takes in a panel that has just opened, and one the table has moved. */
  follow(): void {
    if (!this.#fit) return;
    for (const element of this.#parts())
      if (!this.#was.has(element)) this.#place(element, this.#fit);
      else if (!this.#ofCanvas(element)) this.#pin(element);
  }

  /** Brings the table back to the whole screen; resolves once it is there. */
  async release(): Promise<void> {
    this.#fit = null;
    // Not a panel that has only just opened, which was never moved.
    const moving = this.#parts().filter((element) => this.#was.has(element));
    for (const { style } of moving) Object.assign(style, { translate: "0px 0px", scale: "1" });
    await Promise.all(
      moving.flatMap((element) => element.getAnimations()).map((move) => move.finished.catch(() => {})),
    );
  }

  /** Lets go of everything at once, as it was before. */
  drop(): void {
    this.#fit = null;
    this.#game.scale.off("resize", this.#onResize);
    for (const [element, { style, inert }] of this.#was) {
      HELD.forEach((name, index) => element.style.setProperty(name, style[index]!));
      element.inert = inert;
    }
    this.#was.clear();
    this.#game.scale.resizeInterval = this.#resizeInterval;
    // Phaser measured the smaller canvas if the window changed meanwhile, and would read every press through it.
    if (this.#resized) this.#game.scale.refresh();
  }

  #place(element: HTMLElement, { table }: TableViewFit): void {
    this.#keep(element);
    const ofCanvas = this.#ofCanvas(element);
    // The canvas may be drawn scaled already (couch mode, a fixed resolution); the panels are scaled by their layer.
    const unit = ofCanvas ? this.#game.canvas.offsetWidth / this.#game.scale.gameSize.width || 1 : 1;
    if (ofCanvas) element.style.transformOrigin = "0 0";
    else this.#pin(element);
    element.style.transition = this.#reduced() ? "none" : MOVE;
    if (element === this.#game.canvas) element.style.outline = "4px solid var(--mc-fill-paper)";
    element.inert = true;
    // The transition runs from where the element is drawn now.
    element.getBoundingClientRect();
    element.style.translate = `${table.x * unit}px ${table.y * unit}px`;
    element.style.scale = String(table.scale);
  }

  /**
   * Couch mode and a fixed resolution centre the canvas and the panels' layer in the window with margins, which Phaser
   * works out from how large the canvas looks: here, smaller than it is. They are worked out again with the canvas
   * whole.
   */
  #centre(): void {
    const { canvas, scale, domContainer } = this.#game;
    const { style } = canvas;
    const { translate, scale: drawn, transition } = style;
    Object.assign(style, { transition: "none", translate: "none", scale: "none" });
    scale.updateCenter();
    Object.assign(style, { translate, scale: drawn });
    // Laid out before the transition is back, so it does not glide from the whole screen.
    canvas.getBoundingClientRect();
    style.transition = transition;
    if (domContainer) Object.assign(domContainer.style, { marginLeft: style.marginLeft, marginTop: style.marginTop });
  }

  /** Scales a panel about the whole screen's corner, wherever it stands on it. */
  #pin(element: HTMLElement): void {
    const origin = `${-element.offsetLeft}px ${-element.offsetTop}px`;
    if (element.style.transformOrigin !== origin) element.style.transformOrigin = origin;
  }

  readonly #ofCanvas = (element: HTMLElement): boolean =>
    element === this.#game.canvas || TABLE_PICTURE in element.dataset;

  #parts(): HTMLElement[] {
    const table = [...(this.#game.canvas.parentElement?.children ?? [])].filter(
      (element): element is HTMLElement => element instanceof HTMLElement && this.#ofCanvas(element),
    );
    const panels = [...uiLayer(this.#game).children].filter(
      (element): element is HTMLElement =>
        element instanceof HTMLElement &&
        element.dataset["scene"] !== this.#panelScene &&
        element.localName !== "mc-chrome-layer" &&
        !element.classList.contains("mc-focus-ring"),
    );
    return [...table, ...panels];
  }

  #keep(element: HTMLElement): void {
    if (this.#was.has(element)) return;
    // A picture of the table made while it is held was laid out held: it goes back where the canvas does.
    const canvas = this.#ofCanvas(element) ? this.#was.get(this.#game.canvas) : undefined;
    this.#was.set(
      element,
      canvas ?? { style: HELD.map((name) => element.style.getPropertyValue(name)), inert: element.inert },
    );
  }
}
