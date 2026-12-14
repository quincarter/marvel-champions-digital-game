import { html, LitElement, nothing, type PropertyDeclarations, type TemplateResult } from "lit";
import { onTap } from "../../shared/tap.js";
import { ChromeToastStyles } from "./chrome-toast.styles.js";
import { McToastStyles } from "./mc-toast.styles.js";
import { ReadyToastStyles } from "./ready.styles.js";
import type { ChromeToast, ToastActionDetail } from "./mc-toast.types.js";
import { achievementListTemplate, achievementMotionTemplate, achievementTemplate } from "./templates/achievement.js";
import { nowPlayingTemplate } from "./templates/now-playing.js";
import { readyTemplate } from "./templates/ready.js";
import {
  backfillTemplate,
  lineTemplate,
  noticeTemplate,
  padTemplate,
  roomTemplate,
  type Say,
} from "./templates/panels.js";

/**
 * # Toast
 * A short note at the foot of the screen (a link copied, why an action failed). It stands over its positioned parent,
 * takes no press and says nothing while `text` is empty; the screen decides how long it stays. Announced politely.
 *
 * With a `variant` other than `note` it is one of the chrome toasts the client lays over every screen (the achievement
 * popup, the controller, room and stats toasts, the power saving and sync notes, "Now playing"): `model` says what it
 * shows, the chrome layer says where it stands and how far its entrance has got, and a press on it (or a button of it)
 * raises `mc-toast-action`. A toast takes a press only where its model says so; elsewhere a press lands on what is
 * under it.
 *
 * @element mc-toast
 * @attr text - What it says, already translated.
 * @attr variant - note | pad | room | ready | backfill | notice | line | achievement | achievement-motion | achievement-list | now-playing.
 * @prop model - The chrome toast's content (`ChromeToast`).
 * @cssprop --mc-toast-bottom - How far it floats above the parent's bottom edge (16px).
 * @fires mc-toast-action - `ToastActionDetail`.
 */
export class McToast extends LitElement {
  static override styles = [McToastStyles, ChromeToastStyles, ReadyToastStyles];

  static override properties: PropertyDeclarations = {
    text: { type: String },
    hidden: { type: Boolean, reflect: true },
    variant: { type: String, reflect: true },
    model: { attribute: false },
  };

  declare text: string;
  declare hidden: boolean;
  declare variant: "note" | ChromeToast["variant"];
  declare model: ChromeToast | null;
  /** The elements already listening for a tap, so a redraw that keeps one does not listen twice. */
  readonly #tapped = new WeakMap<Element, () => void>();

  constructor() {
    super();
    this.text = "";
    this.hidden = true;
    this.variant = "note";
    this.model = null;
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this.setAttribute("role", "status");
    this.setAttribute("aria-live", "polite");
  }

  protected override willUpdate(): void {
    this.hidden = this.variant === "note" ? this.text === "" : this.model === null;
  }

  protected override updated(): void {
    for (const element of this.renderRoot.querySelectorAll<HTMLElement>("[data-tap]")) {
      if (this.#tapped.has(element)) continue;
      this.#tapped.set(
        element,
        onTap(element, () => this.#say(element.dataset.tap ?? "tap")),
      );
    }
  }

  override disconnectedCallback(): void {
    for (const element of this.renderRoot.querySelectorAll("[data-tap]")) this.#tapped.get(element)?.();
    super.disconnectedCallback();
  }

  #say: Say = (action) => {
    const model = this.model;
    if (!model) return;
    this.dispatchEvent(
      new CustomEvent<ToastActionDetail>("mc-toast-action", {
        detail: { key: model.key, action },
        bubbles: true,
        composed: true,
      }),
    );
  };

  #chrome(model: ChromeToast): TemplateResult {
    switch (model.variant) {
      case "ready":
        return readyTemplate(model, this.#say);
      case "pad":
        return padTemplate(model, this.#say);
      case "room":
        return roomTemplate(model, this.#say);
      case "backfill":
        return backfillTemplate(model, this.#say);
      case "notice":
        return noticeTemplate(model);
      case "line":
        return lineTemplate(model);
      case "achievement":
        return achievementTemplate(model);
      case "achievement-motion":
        return achievementMotionTemplate(model);
      case "achievement-list":
        return achievementListTemplate(model, this.#say);
      case "now-playing":
        return nowPlayingTemplate(model);
    }
  }

  override render() {
    if (this.variant === "note") {
      return this.text === "" ? nothing : html`<div class="note">${this.text}</div>`;
    }
    const model = this.model;
    if (!model) return nothing;
    // The press area goes first, so a button of the toast is over it.
    const hit = model.tap
      ? html`<div class="hit" data-tap=${model.tap}></div>`
      : model.shield
        ? html`<div class="hit"></div>`
        : nothing;
    return html`${hit}${this.#chrome(model)}`;
  }
}
