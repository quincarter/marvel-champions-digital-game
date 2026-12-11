import { ThemeStyles, type McTextField } from "@mc/ui";
import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import "../../../components/settings-shell/mc-settings-shell/mc-settings-shell.js";
import "../../../components/save-data/mc-save-data-actions/mc-save-data-actions.js";
import "../../../components/save-data/mc-save-data-confirm/mc-save-data-confirm.js";
import "../../../components/save-data/mc-save-data-mods/mc-save-data-mods.js";
import "../../../components/save-data/mc-save-data-receive/mc-save-data-receive.js";
import "../../../components/save-data/mc-save-data-send/mc-save-data-send.js";
import "../../../components/save-data/mc-save-data-status/mc-save-data-status.js";
import type { McSaveDataReceive } from "../../../components/save-data/mc-save-data-receive/McSaveDataReceive.js";
import type { McSaveDataStatus } from "../../../components/save-data/mc-save-data-status/McSaveDataStatus.js";
import { saveDataEvent, type SaveDataPageModel } from "../../../components/save-data/save-data.types.js";
import { McSaveDataPageStyles } from "./mc-save-data-page.styles.js";

/**
 * # Save data (page)
 * Settings ▸ Save data as one element that composes sections and holds no state: the ink `mc-top-bar`, then the step
 * (the seven action rows, the replace confirm, Send or Receive, or the mods an import found missing) and the status line
 * under it. The body scrolls natively, so
 * a short screen (a phone held sideways) never draws one control over another. The scene mounts it, sets `model` and
 * hears `mc-save-data`.
 *
 * Needs `@mc/ui` defined (`mc-top-bar`, `mc-hint-button`, `mc-stamp`, `mc-qr-code`, `mc-text-field`).
 *
 * @element mc-save-data-page
 * @prop model - `SaveDataPageModel`.
 * @attr phone - Set from the model.
 * @fires mc-save-data - Any section's `SaveDataEventDetail`.
 */
export class McSaveDataPage extends LitElement {
  static override styles = [ThemeStyles, McSaveDataPageStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
    phone: { type: Boolean, reflect: true },
  };

  declare model: SaveDataPageModel | null;
  declare phone: boolean;

  /** The status event last scrolled to, so a redraw (the countdown, the Sync row) never scrolls again. */
  #shownEvent: number | null = null;

  constructor() {
    super();
    this.model = null;
    this.phone = false;
  }

  protected override willUpdate(): void {
    this.phone = this.model?.phone ?? false;
  }

  /**
   * A status line set anew (even with the same words) scrolls into view: on the menu it sits under all seven rows, below
   * the fold of a desktop window, so a Send that failed would otherwise say nothing the player can see.
   */
  protected override updated(): void {
    const m = this.model;
    if (m?.status && m.statusEvent !== this.#shownEvent) {
      this.#shownEvent = m.statusEvent;
      // Once the line has drawn: before that it has no height yet, and "nearest" would leave it under the fold.
      const status = this.renderRoot.querySelector<McSaveDataStatus>("mc-save-data-status");
      void status?.updateComplete.then(() => status.scrollIntoView?.({ block: "nearest" }));
    }
  }

  /** The code field on the Receive step, for the scene's caret rules. */
  get codeField(): McTextField | null {
    return this.renderRoot.querySelector<McSaveDataReceive>("mc-save-data-receive")?.field ?? null;
  }

  #step(m: SaveDataPageModel) {
    const step = m.step;
    switch (step.kind) {
      case "menu":
        return html`<mc-save-data-actions .input=${step.actions}></mc-save-data-actions>`;
      case "confirm":
        return html`<mc-save-data-confirm .input=${step.confirm}></mc-save-data-confirm>`;
      case "send":
        return html`<mc-save-data-send .input=${step.send}></mc-save-data-send>`;
      case "receive":
        return html`<mc-save-data-receive .input=${step.receive}></mc-save-data-receive>`;
      case "mods":
        return html`<mc-save-data-mods .input=${step.mods}></mc-save-data-mods>`;
      case "busy":
        return nothing;
    }
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    return html`<mc-settings-shell
      .heading=${m.bar.title}
      .backLabel=${m.bar.backLabel}
      .backGlyph=${m.bar.backGlyph}
      ?compact=${m.phone}
      body-key="body"
      @mc-shell-back=${(event: Event) => {
        event.stopPropagation();
        this.dispatchEvent(saveDataEvent({ type: "back" }));
      }}
    >
      ${this.#step(m)} ${m.status ? html`<mc-save-data-status .input=${m.status}></mc-save-data-status>` : nothing}
    </mc-settings-shell>`;
  }
}
