import { ThemeStyles } from "@mc/ui";
import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import "../../../components/account/mc-account-data/mc-account-data.js";
import type { McAccountData } from "../../../components/account/mc-account-data/McAccountData.js";
import "../../../components/account/mc-account-devices/mc-account-devices.js";
import "../../../components/account/mc-account-existing-saves/mc-account-existing-saves.js";
import "../../../components/account/mc-account-game-pick/mc-account-game-pick.js";
import type { McAccountGamePick } from "../../../components/account/mc-account-game-pick/McAccountGamePick.js";
import "../../../components/account/mc-account-import/mc-account-import.js";
import "../../../components/account/mc-account-methods/mc-account-methods.js";
import type { McAccountMethods } from "../../../components/account/mc-account-methods/McAccountMethods.js";
import "../../../components/account/mc-account-move-panel/mc-account-move-panel.js";
import "../../../components/account/mc-account-move-pick/mc-account-move-pick.js";
import "../../../components/account/mc-account-profile-links/mc-account-profile-links.js";
import "../../../components/account/mc-account-replace/mc-account-replace.js";
import "../../../components/account/mc-account-sign-in/mc-account-sign-in.js";
import "../../../components/account/mc-account-space/mc-account-space.js";
import { accountEvent } from "../../../components/account/shared/account-events.types.js";
import { hintGlyphOf } from "../../../dom/hint-glyph.js";
import { McAccountPageStyles } from "./mc-account-page.styles.js";
import type { AccountPageModel } from "./mc-account-page.types.js";

/**
 * # Account (page)
 * The whole screen as one element that only composes: the ink top bar (Back and the title), the one line saying an
 * account is optional, then what the state needs: a notice (accounts unavailable, offline, an error with Try again), the
 * sign-in section (`mc-account-sign-in`), the devices (`mc-account-devices`) or "This device already has saves"
 * (`mc-account-existing-saves`), "Your profile"
 * (`mc-account-profile-links`, in every state but the website's sign-in for an app: the hub's links, above "Delete my account" when signed in), and, over
 * everything while it is asked,
 * "Keep this device's saves?". It holds no state; the route sets `model` and hears `mc-account` (`AccountEventDetail`).
 *
 * Needs `@mc/ui` defined (`mc-top-bar`, `mc-button`, `mc-confirm-prompt`).
 *
 * @element mc-account-page
 * @prop model - `AccountPageModel`.
 * @attr phone - Set from the model: the phone's bar and gutters.
 * @fires mc-account - Any section's `AccountEventDetail`.
 */
export class McAccountPage extends LitElement {
  static override styles = [ThemeStyles, McAccountPageStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
    phone: { type: Boolean, reflect: true },
  };

  declare model: AccountPageModel | null;
  declare phone: boolean;

  constructor() {
    super();
    this.model = null;
    this.phone = false;
  }

  protected override willUpdate(): void {
    this.phone = this.model?.phone ?? false;
  }

  /** Scrolls "Your data"'s result into view. */
  revealResult(): void {
    this.renderRoot.querySelector<McAccountData>("mc-account-data")?.reveal();
  }

  /** Scrolls the add step under way, or "Ways to sign in" itself, into view. */
  revealMethods(): void {
    const methods = this.renderRoot.querySelector<McAccountMethods>("mc-account-methods");
    (methods?.step ?? methods)?.scrollIntoView?.({ block: "nearest" });
  }

  /** Scrolls the move under way, or its step, into view. */
  revealMove(): void {
    this.renderRoot
      .querySelector("mc-account-move-pick, mc-account-move-panel")
      ?.scrollIntoView?.({ block: "nearest" });
  }

  /** The box that scrolls: the body, or the games checklist's own list. */
  get scroller(): HTMLElement | null {
    const pick = this.renderRoot.querySelector<McAccountGamePick>("mc-account-game-pick");
    if (pick) return pick.scroller;
    return this.renderRoot.querySelector<HTMLElement>(".body");
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    const notice = m.notice;
    // "Your profile" (null on the website's sign-in for an app): under the devices (above "Delete my account") when signed in, else last.
    const profile = m.profile
      ? html`<mc-account-profile-links .model=${m.profile}></mc-account-profile-links>`
      : nothing;
    const data = m.data ? html`<mc-account-data .model=${m.data}></mc-account-data>` : nothing;
    const methods = m.methods ? html`<mc-account-methods .model=${m.methods}></mc-account-methods>` : nothing;
    const space = m.space ? html`<mc-account-space .model=${m.space}></mc-account-space>` : nothing;
    const panel = (model: typeof m.move) =>
      model ? html`<mc-account-move-panel .model=${model}></mc-account-move-panel>` : nothing;
    return html`<mc-top-bar
        class="bar"
        .heading=${m.bar.title}
        .backLabel=${m.bar.backLabel}
        .backGlyph=${hintGlyphOf(m.bar.backGlyph)}
        ?compact=${m.phone}
        @mc-press=${() => this.dispatchEvent(accountEvent({ type: "back" }))}
      ></mc-top-bar>
      <div class="body" ?data-fill=${m.picking !== null}>
        ${m.importing || m.picking || m.replacing || m.movePick || m.moveReview ? nothing : html`<p class="optional">${m.optional}</p>`}
        ${m.importing ? html`<mc-account-import .model=${m.importing}></mc-account-import>` : nothing}
        ${m.picking ? html`<mc-account-game-pick .model=${m.picking}></mc-account-game-pick>` : nothing}
        ${m.replacing ? html`<mc-account-replace .model=${m.replacing}></mc-account-replace>` : nothing}
        ${
          notice
            ? html`<div class="notice" data-tone=${notice.tone} role=${notice.tone === "error" ? "alert" : "status"}>
                <p>${notice.text}</p>
                ${notice.code ? html`<p class="code">${notice.code}</p>` : nothing}
                ${notice.detail ? html`<p class="detail">${notice.detail}</p>` : nothing}
                ${
                  notice.choices
                    ? html`<div class="choices">
                        <mc-button
                          data-stop="recovery-use"
                          kind="primary"
                          .label=${notice.choices.use}
                          @mc-press=${() => this.dispatchEvent(accountEvent({ type: "recovery", replace: true }))}
                        ></mc-button>
                        <mc-button
                          data-stop="recovery-keep"
                          kind="secondary"
                          .label=${notice.choices.keep}
                          @mc-press=${() => this.dispatchEvent(accountEvent({ type: "recovery", replace: false }))}
                        ></mc-button>
                        ${
                          notice.choices.show
                            ? html`<mc-button
                                data-stop="recovery-show"
                                kind="secondary"
                                .label=${notice.choices.show}
                                @mc-press=${() => this.dispatchEvent(accountEvent({ type: "recovery-show" }))}
                              ></mc-button>`
                            : nothing
                        }
                      </div>`
                    : nothing
                }
                ${
                  notice.finish
                    ? html`<mc-button
                        data-stop="delete-finish"
                        kind="primary"
                        ?disabled=${notice.finish.busy}
                        .label=${notice.finish.label}
                        @mc-press=${() => this.dispatchEvent(accountEvent({ type: "delete-finish" }))}
                      ></mc-button>`
                    : nothing
                }
                ${
                  notice.action
                    ? html`<mc-button
                        data-stop="retry"
                        kind="secondary"
                        .label=${notice.action}
                        @mc-press=${() => this.dispatchEvent(accountEvent({ type: "retry" }))}
                      ></mc-button>`
                    : nothing
                }
              </div>`
            : nothing
        }
        ${panel(m.move)} ${panel(m.moveReview)}
        ${m.movePick ? html`<mc-account-move-pick .model=${m.movePick}></mc-account-move-pick>` : nothing}
        ${m.signIn ? html`<mc-account-sign-in .model=${m.signIn}></mc-account-sign-in>` : nothing}
        ${m.existing ? html`<mc-account-existing-saves .model=${m.existing}></mc-account-existing-saves>` : nothing}
        ${
          m.devices
            ? html`<mc-account-devices .model=${m.devices}
                >${profile}${methods}${space}${data}${panel(m.moveEntry)}</mc-account-devices
              >`
            : html`${profile}`
        }
      </div>
      ${
        m.confirm
          ? html`<div class="over">
              <mc-confirm-prompt
                alert
                .tone=${m.confirm.tone ?? "paper"}
                ?plain=${m.confirm.tone === "ink"}
                .heading=${m.confirm.heading}
                .body=${m.confirm.body}
                .buttons=${m.confirm.buttons}
                @mc-activate=${(event: CustomEvent<{ key: string }>) => {
                  event.stopPropagation();
                  // "Export a backup first" on the move's removal question: the question stays up.
                  if (event.detail.key === "backup") {
                    this.dispatchEvent(accountEvent({ type: "move", action: "backup" }));
                    return;
                  }
                  this.dispatchEvent(
                    accountEvent({ type: "confirm", answer: event.detail.key === "ok" ? "ok" : "cancel" }),
                  );
                }}
                @mc-dialog-dismiss=${(event: Event) => {
                  event.stopPropagation();
                  this.dispatchEvent(accountEvent({ type: "confirm", answer: "cancel" }));
                }}
              ></mc-confirm-prompt>
            </div>`
          : nothing
      }`;
  }
}
