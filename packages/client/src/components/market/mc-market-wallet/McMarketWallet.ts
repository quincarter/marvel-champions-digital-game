import { html, LitElement, nothing, type PropertyDeclarations, type PropertyValues } from "lit";
import { MarketTextStyles } from "../shared/market.styles.js";
import type { MarketWalletModel } from "../market.types.js";
import { countAt } from "./count.js";
import { McMarketWalletStyles } from "./mc-market-wallet.styles.js";

/** How long a wallet takes to count to its new balance. */
const COUNT_MS = 400;

/**
 * # Market wallet
 * One seat's wallet: the hero's name and what its units go from and to ("6 → 4U"). The seat that is shopping has a heavy frame and a
 * card ground and is marked as current (a word for assistive technology as well); the others are dim. A long name goes on its own
 * line over the balance rather than being cut. When the balance changes it counts to the new one (at once with less motion).
 *
 * @element mc-market-wallet
 * @prop model - `MarketWalletModel`.
 */
export class McMarketWallet extends LitElement {
  static override styles = [MarketTextStyles, McMarketWalletStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
    active: { type: Boolean, reflect: true },
    shown: { state: true },
  };

  declare model: MarketWalletModel | null;
  declare active: boolean;
  /** The balance on screen, on its way to the model's. */
  declare shown: number | null;
  #frame: number | null = null;
  #target: number | null = null;

  constructor() {
    super();
    this.model = null;
    this.active = false;
    this.shown = null;
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.#stop();
    this.shown = this.#target;
  }

  protected override willUpdate(changed: PropertyValues): void {
    this.active = this.model?.active ?? false;
    if (!changed.has("model") || !this.model) return;
    const { after, still } = this.model;
    if (after === this.#target) return;
    this.#target = after;
    this.#stop();
    const from = this.shown;
    if (from === null || still || globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches)
      this.shown = after;
    else this.#count(from, after);
  }

  #count(from: number, to: number): void {
    let started: number | null = null;
    const step = (now: number): void => {
      started ??= now;
      const progress = (now - started) / COUNT_MS;
      this.shown = countAt(from, to, progress);
      this.#frame = progress < 1 ? requestAnimationFrame(step) : null;
    };
    this.#frame = requestAnimationFrame(step);
  }

  #stop(): void {
    if (this.#frame !== null) cancelAnimationFrame(this.#frame);
    this.#frame = null;
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    return html`<span class="row-title name">${m.name.toLocaleUpperCase()}</span> ${
        this.shown === m.after
          ? html`<span class="display balance">${`${m.before} → ${m.after}U`}</span>`
          : html`<span class="display balance" aria-hidden="true">${`${m.before} → ${this.shown}U`}</span
              ><span class="final">${`${m.before} → ${m.after}U`}</span>`
      }`;
  }
}
