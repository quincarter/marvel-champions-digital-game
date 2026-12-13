import { BlockStyles } from "@mc/ui/panel";
import { html, LitElement, type PropertyDeclarations, type PropertyValues } from "lit";
import { WHO_CAN_JOIN, type WhoCanJoin } from "@mc/sync-worker/server-pass-protocol";
import type { AdminReach, AdminSettings } from "../../api/admin-api.types.js";
import { type FormState, NO_FORM } from "../../protocol/admin-protocol.js";
import { text } from "../../store/admin.store.js";
import type { AdminChooseDetail } from "../mc-admin-choice/mc-admin-choice.types.js";
import "../mc-admin-form/mc-admin-form.js";
import type { AdminFormField, AdminSubmitDetail, AdminTextField } from "../mc-admin-form/mc-admin-form.types.js";
import type { AdminSaveDetail, AdminSettingsPart } from "./mc-admin-settings-form.types.js";

const t = text.settings;
const REACHES = (["internet", "home"] as const).map((key) => ({ key, ...t.reaches[key] }));

/**
 * # Admin settings form
 * The server's settings, or the `parts` of them a step of the setup asks for. One the server's environment sets is
 * shown, with where to change it.
 *
 * @element mc-admin-settings-form
 * @attr label - What the form is for, for a screen reader.
 * @attr button - The button's words.
 * @attr caret - It starts with the caret in its first field.
 * @slot start - Other buttons, before the form's own.
 * @fires mc-admin-save - `AdminSaveDetail`.
 */
export class McAdminSettingsForm extends LitElement {
  static override styles = [BlockStyles];

  static override properties: PropertyDeclarations = {
    settings: { attribute: false },
    parts: { attribute: false },
    label: { type: String },
    button: { type: String },
    state: { attribute: false },
    caret: { type: Boolean },
    reach: { state: true },
  };

  declare settings: AdminSettings;
  declare parts: readonly AdminSettingsPart[];
  declare label: string;
  declare button: string;
  declare state: FormState;
  declare caret: boolean;
  /** As chosen here, saved or not: the question about the address depends on it. */
  declare reach: AdminReach | null;

  constructor() {
    super();
    this.parts = [];
    this.label = "";
    this.button = "";
    this.state = NO_FORM;
    this.caret = false;
    this.reach = null;
  }

  protected override willUpdate(changed: PropertyValues): void {
    if (!changed.has("settings")) return;
    const before = changed.get("settings") as AdminSettings | undefined;
    if (before?.reach !== this.settings.reach) this.reach = this.settings.reach;
  }

  /** A field for a setting the environment may hold. */
  #lockable(key: "name" | "password", help: string): AdminTextField {
    const variable = this.settings.locked[key];
    return {
      key,
      label: t[key],
      type: "text",
      autocomplete: "off",
      value: this.settings[key],
      help: variable ? t.locked(variable) : help,
      locked: variable !== undefined,
    };
  }

  /** Asking for a code or an account needs the official service; one already in force still shows as chosen. */
  #joinField(): AdminFormField {
    const { join, canConfirm, locked } = this.settings;
    const variable = locked.join;
    return {
      key: "join",
      label: t.join.label,
      type: "choice",
      intro: t.join.intro,
      options: WHO_CAN_JOIN.map((key) => ({
        key,
        ...t.join.options[key],
        disabled: variable !== undefined || (key !== "name" && !canConfirm),
      })),
      value: join,
      help: variable ? t.locked(variable) : canConfirm ? t.join.help : `${t.join.help} ${t.join.noService}`,
      locked: variable !== undefined,
    };
  }

  #fieldsOf(part: AdminSettingsPart): readonly AdminFormField[] {
    if (part === "name") return [this.#lockable("name", t.nameHelp)];
    if (part === "password") return [this.#lockable("password", t.passwordHelp)];
    if (part === "join") return [this.#joinField()];
    const { address, homeAddresses, inContainer } = this.settings;
    const reach = this.reach ?? "internet";
    const atHome = inContainer
      ? t.addressContainer
      : homeAddresses.length > 0
        ? t.addressFound(homeAddresses.join(", "))
        : t.addressHelp.home;
    return [
      {
        key: "reach",
        label: t.reach,
        type: "choice",
        options: REACHES,
        value: this.reach ?? "",
        help: t.reachHelp,
      },
      {
        key: "address",
        label: t.address[reach],
        type: "text",
        autocomplete: "off",
        value: address,
        help: reach === "home" ? atHome : t.addressHelp.internet,
      },
    ];
  }

  #choose = ({ detail }: CustomEvent<AdminChooseDetail>): void => {
    this.reach = detail.value as AdminReach;
  };

  #submit = (event: CustomEvent<AdminSubmitDetail>): void => {
    event.stopPropagation();
    const { reach, join, ...typed } = event.detail.values;
    const detail: AdminSaveDetail = {
      ...typed,
      ...(reach ? { reach: reach as AdminReach } : {}),
      ...(join ? { join: join as WhoCanJoin } : {}),
    };
    this.dispatchEvent(new CustomEvent("mc-admin-save", { detail, bubbles: true, composed: true }));
  };

  override render() {
    return html`<mc-admin-form
      .fields=${this.parts.flatMap((part) => this.#fieldsOf(part))}
      .label=${this.label}
      .button=${this.button}
      .state=${this.state}
      .caret=${this.caret}
      @mc-admin-choose=${this.#choose}
      @mc-admin-submit=${this.#submit}
      ><slot name="start" slot="start"></slot
    ></mc-admin-form>`;
  }
}
