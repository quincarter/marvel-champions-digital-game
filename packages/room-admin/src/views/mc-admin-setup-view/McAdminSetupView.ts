import { html, LitElement, nothing, type PropertyDeclarations, type PropertyValues } from "lit";
import { keyed } from "lit/directives/keyed.js";
import type { AdminSaveDetail } from "../../components/mc-admin-settings-form/mc-admin-settings-form.types.js";
import type { RoomBranding } from "@mc/sync-worker/room-branding";
import {
  type FormState,
  NO_FORM,
  type PictureResult,
  type PictureWork,
  SETUP_STEPS,
  type SetupView,
} from "../../protocol/admin-protocol.js";
import { sendPick, sendRemove } from "../../shared/picture-events.js";
import { send, text } from "../../store/admin.store.js";
import { setupSteps } from "../setup-steps.js";
import { McAdminSetupViewStyles } from "./mc-admin-setup-view.styles.js";

const t = text.setup;
const NO_FIELDS: readonly never[] = [];

/**
 * # Setup
 * What a new server's owner is taken through once they have their own password, a step at a time. Each can be left as it
 * is, or the rest skipped: the settings page has them all.
 *
 * @element mc-admin-setup-view
 */
export class McAdminSetupView extends LitElement {
  static override styles = [McAdminSetupViewStyles];
  static override properties: PropertyDeclarations = {
    view: { attribute: false },
    state: { attribute: false },
    branding: { attribute: false },
    work: { attribute: false },
    result: { attribute: false },
  };

  declare view: SetupView;
  declare state: FormState;
  declare branding: RoomBranding;
  declare work: PictureWork | null;
  declare result: PictureResult | null;

  constructor() {
    super();
    this.state = NO_FORM;
    this.branding = {};
    this.work = null;
    this.result = null;
  }

  /** Each step starts at its heading, unless its form puts the caret in a field. */
  protected override async updated(changed: PropertyValues): Promise<void> {
    const before = changed.get("view") as SetupView | undefined;
    if (!changed.has("view") || before?.step === this.view.step) return;
    const gate = this.renderRoot.querySelector("mc-admin-gate")!;
    await gate.updateComplete;
    if (!this.shadowRoot?.activeElement) gate.focus();
  }

  #save = ({ detail }: CustomEvent<AdminSaveDetail>): void => send({ type: "save-settings", change: detail });
  /** A step holds still while a picture is on its way, so that what it came to is said there. */
  #leave(command: Parameters<typeof send>[0]): void {
    if (this.work === null) send(command);
  }
  #back = (): void => this.#leave({ type: "setup-back" });
  #finish = (): void => this.#leave({ type: "finish-setup" });
  /** Nothing to save: the pictures went as they were picked. */
  #next = (): void => this.#leave({ type: "save-settings", change: {} });

  #button(label: string, press: () => void, disabled = false) {
    return html`<mc-button
      slot="start"
      hug
      tabbable
      .label=${label}
      .disabled=${disabled}
      @mc-press=${press}
    ></mc-button>`;
  }

  #step() {
    const { step, settings, invitation } = this.view;
    const holding = step === "branding" && this.work !== null;
    const back = step === SETUP_STEPS[0] ? nothing : this.#button(t.back, this.#back, holding);
    if (step === "branding") {
      return html`<div class="stack">
        <mc-admin-branding
          .branding=${this.branding}
          .name=${settings.name}
          .result=${this.result}
          .work=${this.work}
          @mc-admin-picture-pick=${sendPick}
          @mc-admin-picture-remove=${sendRemove}
        ></mc-admin-branding>
        <mc-admin-form
          .fields=${NO_FIELDS}
          .label=${t.branding.title}
          .button=${t.next}
          .state=${holding ? { ...this.state, busy: true } : this.state}
          @mc-admin-submit=${this.#next}
          >${back}${this.#button(t.skip, this.#finish, holding)}</mc-admin-form
        >
      </div>`;
    }
    if (step === "invite") {
      return html`<div class="invite">
        <mc-admin-invitation .invitation=${invitation}></mc-admin-invitation>
        <mc-admin-form
          .fields=${NO_FIELDS}
          .label=${t.invite.title}
          .button=${t.finish}
          .state=${this.state}
          @mc-admin-submit=${this.#finish}
          >${back}</mc-admin-form
        >
      </div>`;
    }
    return html`<mc-admin-settings-form
      caret
      .settings=${settings}
      .parts=${[step]}
      .label=${t[step].title}
      .button=${t.next}
      .state=${this.state}
      @mc-admin-save=${this.#save}
      >${back}${this.#button(t.skip, this.#finish)}</mc-admin-settings-form
    >`;
  }

  override render() {
    const { step } = this.view;
    return html`<mc-admin-gate wide .heading=${t[step].title} .intro=${t[step].intro}>
      ${setupSteps(step)} ${keyed(step, this.#step())}
    </mc-admin-gate>`;
  }
}
