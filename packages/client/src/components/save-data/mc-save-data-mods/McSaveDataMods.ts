import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { saveDataEvent, type SaveDataModsInput } from "../save-data.types.js";
import { McSaveDataModsStyles } from "./mc-save-data-mods.styles.js";

/**
 * # Save data missing mods
 * After an import whose file lists mods this device lacks (issue #1424): a title and a line, the mods as a list (name,
 * version and where each stands, in words), then Reinstall missing mods (stop `reinstall`, while any can be) and Done
 * (stop `done`). The list is plain text, never a control, so no press lands on it.
 *
 * @element mc-save-data-mods
 * @prop input - `SaveDataModsInput`.
 * @fires mc-save-data - `{ type: "reinstall" }` from Reinstall, `{ type: "done" }` from Done.
 */
export class McSaveDataMods extends LitElement {
  static override styles = [McSaveDataModsStyles];

  static override properties: PropertyDeclarations = {
    input: { attribute: false },
  };

  declare input: SaveDataModsInput | null;

  constructor() {
    super();
    this.input = null;
  }

  #say(type: "reinstall" | "done") {
    return (event: Event): void => {
      event.stopPropagation();
      if (this.input?.busy) return;
      this.dispatchEvent(saveDataEvent({ type }));
    };
  }

  override render() {
    const input = this.input;
    if (!input) return nothing;
    return html`<h3 class="title">${input.title}</h3>
      <p class="body">${input.body}</p>
      ${input.note ? html`<p class="note">${input.note}</p>` : nothing}
      <ul class="mods">
        ${input.rows.map(
          (row) =>
            html`<li class="mod" data-id=${row.id} data-state=${row.state}>
              <span class="name">${row.name}</span>
              <span class="version">${row.version}</span>
              <span class="state">${row.stateLabel}</span>
            </li>`,
        )}
      </ul>
      <div class="buttons">
        ${
          input.reinstallLabel
            ? html`<mc-hint-button
                kind="primary"
                wrap
                data-stop="reinstall"
                .label=${input.reinstallLabel}
                ?disabled=${input.busy}
                @mc-press=${this.#say("reinstall")}
              ></mc-hint-button>`
            : nothing
        }
        <mc-hint-button
          kind="secondary"
          data-stop="done"
          .label=${input.doneLabel}
          ?disabled=${input.busy}
          @mc-press=${this.#say("done")}
        ></mc-hint-button>
      </div>`;
  }
}
